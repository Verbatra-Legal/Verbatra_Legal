// Supabase Edge Function: chat (Ask Verbatra RAG answer). verify_jwt OFF; the widget sends the anon publishable key.
// Source of truth for the deployed function (this folder starts with "_", so GitHub Pages does not publish it).
// 23 Dec 2026: Google retired gemini-2.0-flash (404), so every answer failed. The generate model is no longer hard-coded:
//   1. optional secret GEMINI_GEN_MODEL, 2. the "gemini-flash-latest" alias, 3. the other Flash models that
//   ListModels reports for generateContent, best first. A busy (503), rate-limited or retired model is skipped.
// If generation still fails, the user gets the matching Verbatra pages instead of an error (degraded:true),
// and the reason is logged; the QA probe (_qa/sql/chat_check.sql) fails on degraded:true.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PINNED_MODEL = (Deno.env.get("GEMINI_GEN_MODEL") || "").replace(/^models\//, "");

const EMBED_MODEL = "gemini-embedding-001"; // must match kb-build (768-dim vectors in kb_chunks)
const OUTPUT_DIM = 768;
const API = "https://generativelanguage.googleapis.com/v1beta";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

let cachedModel = "";

function versionOf(name: string): number {
  const m = name.match(/gemini-(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : 0;
}

let discovered: string[] = [];
let discoveredAt = 0;

// All usable Flash models, best first: stable before preview, newest version first, full Flash before Flash-Lite.
async function discoverModels(): Promise<string[]> {
  if (discovered.length && Date.now() - discoveredAt < 3600_000) return discovered;
  const r = await fetch(`${API}/models?pageSize=1000&key=${GEMINI_API_KEY}`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`ListModels failed: ${r.status} ${await r.text()}`);
  const d = await r.json();
  const names: string[] = (d.models || [])
    .filter((m: { supportedGenerationMethods?: string[] }) => (m.supportedGenerationMethods || []).includes("generateContent"))
    .map((m: { name: string }) => m.name.replace(/^models\//, ""))
    .filter((n: string) => /^gemini-[\d.]+-flash/.test(n) && !/(image|tts|audio|live|exp|thinking|embedding)/.test(n));
  if (!names.length) throw new Error("ListModels returned no Gemini Flash model for generateContent");
  names.sort((a, b) => {
    const pa = /preview/.test(a) ? 1 : 0, pb = /preview/.test(b) ? 1 : 0;
    if (pa !== pb) return pa - pb;
    const v = versionOf(b) - versionOf(a);
    if (v !== 0) return v;
    const la = /lite/.test(a) ? 1 : 0, lb = /lite/.test(b) ? 1 : 0;
    return la !== lb ? la - lb : a.length - b.length;
  });
  discovered = names; discoveredAt = Date.now();
  return names;
}

// Every outside call has a time limit, so the widget never hangs (one slow call took > 60 s on 23 Dec 2026).
const GEN_TIMEOUT_MS = 15000;
// A model that was busy (503), timed out (504), rate-limited (429) or gone (404) is skipped for a while, so the
// next visitor goes straight to a model that works instead of waiting on the busy one again.
const cooldownUntil = new Map<string, number>();
function coolDown(model: string, status: number) {
  const ms = status === 404 ? 3600_000 : status === 429 ? 120_000 : (status === 503 || status === 504 || status >= 500) ? 300_000 : 0;
  if (ms) cooldownUntil.set(model, Date.now() + ms);
}
const cooling = (m: string) => (cooldownUntil.get(m) || 0) > Date.now();
let thinkingOff = true; // ask for no/low thinking (fast answers); dropped for a model that rejects the setting

async function callModel(model: string, prompt: string, ms: number): Promise<{ ok: boolean; status: number; text: string; detail: string }> {
  const generationConfig: Record<string, unknown> = { temperature: 0.3, maxOutputTokens: 2048 };
  if (thinkingOff) generationConfig.thinkingConfig = { thinkingBudget: 0 };
  let r: Response;
  try {
    r = await fetch(`${API}/models/${model}:generateContent?key=${GEMINI_API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig }),
      signal: AbortSignal.timeout(Math.max(3000, ms)),
    });
  } catch (e) {
    return { ok: false, status: 504, text: "", detail: `timeout/network: ${(e as Error).message}` };
  }
  if (!r.ok) {
    const detail = await r.text();
    if (r.status === 400 && thinkingOff && /thinking/i.test(detail)) { thinkingOff = false; return callModel(model, prompt, ms); }
    return { ok: false, status: r.status, text: "", detail };
  }
  const d = await r.json();
  const parts = d.candidates?.[0]?.content?.parts || [];
  const text = parts.filter((p: { text?: string; thought?: boolean }) => p.text && !p.thought).map((p: { text: string }) => p.text).join("").trim();
  return { ok: !!text, status: 200, text, detail: text ? "" : `empty answer (finishReason ${d.candidates?.[0]?.finishReason || "none"})` };
}

// Tries models one after another until one answers or the time budget runs out. A busy (503), rate-limited (429)
// or retired (404) model is skipped: on 23 Dec 2026 the newest Flash model returned 503 "high demand" for minutes.
async function generate(prompt: string, deadline: number): Promise<{ text: string; model: string }> {
  const tried = new Set<string>();
  const candidates = [cachedModel, PINNED_MODEL, "gemini-flash-latest"].filter(Boolean);
  let lastErr = "";
  let addedDiscovered = false;
  for (let pass = 0; pass < 2; pass++) { // pass 0 skips cooling models; pass 1 tries them if nothing else answered
  for (let i = 0; i < candidates.length && tried.size < 6; i++) {
    const m = candidates[i];
    if (!tried.has(m) && (pass === 1 || !cooling(m))) {
      const left = deadline - Date.now();
      if (left < 4000) break;
      tried.add(m);
      const res = await callModel(m, prompt, Math.min(GEN_TIMEOUT_MS, left));
      if (res.ok) { cachedModel = m; return { text: res.text, model: m }; }
      lastErr = `${m}: ${res.status} ${res.detail.slice(0, 300)}`;
      console.error("generate failed", lastErr);
      coolDown(m, res.status);
      if (m === cachedModel) cachedModel = "";
    }
    if (i === candidates.length - 1 && !addedDiscovered) {
      addedDiscovered = true;
      try { candidates.push(...(await discoverModels()).filter((n) => !candidates.includes(n))); }
      catch (e) { lastErr = (e as Error).message; console.error(lastErr); }
    }
  }
  }
  throw new Error(lastErr || "time budget used up");
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST a JSON body {question}" }, 405);

  let question = "";
  try {
    const body = await req.json();
    question = String(body?.question || "").trim().slice(0, 1000);
  } catch { /* bad JSON */ }
  if (!question) return json({ error: "question is required" }, 400);
  const deadline = Date.now() + 45000; // whole answer within ~45 s, else the matching pages

  try {
    const embRes = await fetch(`${API}/models/${EMBED_MODEL}:embedContent?key=${GEMINI_API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: `models/${EMBED_MODEL}`, content: { parts: [{ text: question }] }, outputDimensionality: OUTPUT_DIM }),
      signal: AbortSignal.timeout(10000),
    });
    if (!embRes.ok) throw new Error(`Embed failed: ${embRes.status} ${await embRes.text()}`);
    const queryEmbedding: number[] = (await embRes.json()).embedding.values;

    const matchRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/match_kb_chunks`, {
      method: "POST",
      headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query_embedding: `[${queryEmbedding.join(",")}]`, match_count: 6 }),
      signal: AbortSignal.timeout(10000),
    });
    if (!matchRes.ok) throw new Error(`Match failed: ${matchRes.status} ${await matchRes.text()}`);
    const matches: { content: string; title: string; source_url: string; similarity: number }[] = await matchRes.json();

    // sources: up to 3 distinct pages, best match first
    const seen = new Set<string>();
    const sources = matches.filter((m) => !seen.has(m.source_url) && seen.add(m.source_url)).slice(0, 3)
      .map((m) => ({ title: m.title, url: m.source_url }));

    const context = matches.map((m) => `[${m.title}](${m.source_url})\n${m.content}`).join("\n---\n");
    const prompt = `You are "Ask Verbatra", the assistant on the Verbatra website (www.verbatra.com). Verbatra offers document tools and courses only; it does not provide legal services. Answer the user's question using ONLY the context below. If the context does not cover the question, say you do not have that information and suggest exploring the site. Be concise and helpful, in plain text (no markdown tables). Never use em dashes. This is general information, not legal advice.\n\nContext:\n${context}\n\nQuestion: ${question}`;

    try {
      const { text, model } = await generate(prompt, deadline);
      return json({ answer: text, sources, model });
    } catch (e) {
      console.error("chat degraded:", (e as Error).message);
      const answer = sources.length
        ? "I could not write a full answer right now. These Verbatra pages cover your question:"
        : "I could not write an answer right now. Please try again in a moment.";
      return json({ answer, sources, degraded: true });
    }
  } catch (err) {
    console.error("chat error:", (err as Error).message);
    return json({ error: (err as Error).message }, 500);
  }
});
