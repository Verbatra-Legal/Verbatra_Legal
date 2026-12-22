// Supabase Edge Function: chat (Ask Verbatra RAG answer). verify_jwt OFF; the widget sends the anon publishable key.
// Source of truth for the deployed function (this folder starts with "_", so GitHub Pages does not publish it).
// 23 Dec 2026: Google retired gemini-2.0-flash (404), so every answer failed. The generate model is no longer hard-coded:
//   1. optional secret GEMINI_GEN_MODEL, 2. the "gemini-flash-latest" alias, 3. the newest Flash model that
//   ListModels reports for generateContent. A 404 on the chosen model re-discovers once.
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

async function discoverModel(): Promise<string> {
  const r = await fetch(`${API}/models?pageSize=1000&key=${GEMINI_API_KEY}`);
  if (!r.ok) throw new Error(`ListModels failed: ${r.status} ${await r.text()}`);
  const d = await r.json();
  const names: string[] = (d.models || [])
    .filter((m: { supportedGenerationMethods?: string[] }) => (m.supportedGenerationMethods || []).includes("generateContent"))
    .map((m: { name: string }) => m.name.replace(/^models\//, ""))
    .filter((n: string) => /^gemini-[\d.]+-flash/.test(n) && !/(image|tts|audio|live|exp|thinking|embedding)/.test(n));
  if (!names.length) throw new Error("ListModels returned no Gemini Flash model for generateContent");
  // stable before preview, full Flash before Flash-Lite, newest version first, shortest (base) name first
  names.sort((a, b) => {
    const pa = /preview/.test(a) ? 1 : 0, pb = /preview/.test(b) ? 1 : 0;
    if (pa !== pb) return pa - pb;
    const la = /lite/.test(a) ? 1 : 0, lb = /lite/.test(b) ? 1 : 0;
    if (la !== lb) return la - lb;
    const v = versionOf(b) - versionOf(a);
    return v !== 0 ? v : a.length - b.length;
  });
  return names[0];
}

async function callModel(model: string, prompt: string): Promise<{ ok: boolean; status: number; text: string; detail: string }> {
  const r = await fetch(`${API}/models/${model}:generateContent?key=${GEMINI_API_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 2048 },
    }),
  });
  if (!r.ok) return { ok: false, status: r.status, text: "", detail: await r.text() };
  const d = await r.json();
  const parts = d.candidates?.[0]?.content?.parts || [];
  const text = parts.filter((p: { text?: string; thought?: boolean }) => p.text && !p.thought).map((p: { text: string }) => p.text).join("").trim();
  return { ok: !!text, status: 200, text, detail: text ? "" : `empty answer (finishReason ${d.candidates?.[0]?.finishReason || "none"})` };
}

async function generate(prompt: string): Promise<{ text: string; model: string }> {
  const tried = new Set<string>();
  const candidates = [cachedModel, PINNED_MODEL, "gemini-flash-latest"].filter(Boolean);
  let lastErr = "";
  for (let round = 0; round < 2; round++) {
    for (const m of candidates) {
      if (tried.has(m)) continue;
      tried.add(m);
      const res = await callModel(m, prompt);
      if (res.ok) { cachedModel = m; return { text: res.text, model: m }; }
      lastErr = `${m}: ${res.status} ${res.detail.slice(0, 300)}`;
      console.error("generate failed", lastErr);
      if (m === cachedModel) cachedModel = "";
      if (res.status === 429) throw new Error(lastErr); // rate limit: other models share the quota
    }
    if (round === 0) {
      try { candidates.push(await discoverModel()); } catch (e) { lastErr = (e as Error).message; console.error(lastErr); break; }
    }
  }
  throw new Error(lastErr || "no model answered");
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

  try {
    const embRes = await fetch(`${API}/models/${EMBED_MODEL}:embedContent?key=${GEMINI_API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: `models/${EMBED_MODEL}`, content: { parts: [{ text: question }] }, outputDimensionality: OUTPUT_DIM }),
    });
    if (!embRes.ok) throw new Error(`Embed failed: ${embRes.status} ${await embRes.text()}`);
    const queryEmbedding: number[] = (await embRes.json()).embedding.values;

    const matchRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/match_kb_chunks`, {
      method: "POST",
      headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ query_embedding: `[${queryEmbedding.join(",")}]`, match_count: 6 }),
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
      const { text, model } = await generate(prompt);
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
