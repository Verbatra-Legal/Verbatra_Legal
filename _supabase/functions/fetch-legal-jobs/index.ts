// Supabase Edge Function: fetch-legal-jobs
// Returns current legal / compliance job openings in India for the Verbatra "Legal Openings" page.
// verify_jwt OFF; the caller sends the anon publishable key (same as the chat function).
// Source of truth for the deployed function (this folder starts with "_", so GitHub Pages does not publish it).
//
// Sources (link-out, publisher-permitted):
//  - ADZUNA: https://api.adzuna.com/v1/api/jobs/in/search/... with ADZUNA_APP_ID + ADZUNA_APP_KEY secrets.
//    Adzuna's terms permit publishing its listings with a "Jobs by Adzuna" label and a link back (redirect_url).
//  - JOOBLE (optional): POST https://jooble.org/api/<JOOBLE_KEY>, if the JOOBLE_KEY secret is set. Also link-out.
//
// Output: { generated, source, count, jobs:[{id,title,company,location,type,snippet,salary,url,source,posted}] }
// Verbatra never stores applicant data; the page only links out to the original listing.
//
// The daily refresh task invokes this and commits the result to /openings.json (static, served by GitHub Pages),
// so the page stays fast and uses almost no API quota.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const ADZUNA_APP_ID = Deno.env.get("ADZUNA_APP_ID") || "";
const ADZUNA_APP_KEY = Deno.env.get("ADZUNA_APP_KEY") || "";
const JOOBLE_KEY = Deno.env.get("JOOBLE_KEY") || "";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Keywords that bring back legal / compliance roles; Adzuna's "what_or" matches any of them.
const KEYWORDS = "legal counsel,company secretary,compliance,paralegal,advocate,litigation,contract manager,legal associate,general counsel,law clerk,legal analyst";

function stripHtml(s: string): string {
  return (s || "").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ")
    .replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
}
function clip(s: string, n: number): string {
  s = stripHtml(s);
  return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s;
}
function classify(title: string, company: string, location: string, desc: string): string {
  const t = (title + " " + location + " " + desc).toLowerCase();
  const co = (company || "").toLowerCase();
  if (/\bintern(ship)?\b|\btrainee\b/.test(title.toLowerCase())) return "Internship";
  if (/\bremote\b|work from home|\bwfh\b/.test(t)) return "Remote";
  if (/\bllp\b|law firm|advocates|& associates|and associates|& co\b|chambers|solicitors|attorneys/.test(co + " " + title.toLowerCase())) return "Law Firm";
  return "In-house";
}
function money(min: number, max: number): string {
  const f = (n: number) => {
    if (n >= 10000000) return "₹" + (n / 10000000).toFixed(1).replace(/\.0$/, "") + " Cr";
    if (n >= 100000) return "₹" + (n / 100000).toFixed(1).replace(/\.0$/, "") + " L";
    if (n >= 1000) return "₹" + Math.round(n / 1000) + "k";
    return "₹" + Math.round(n);
  };
  if (min && max && max > min) return f(min) + "–" + f(max);
  if (min) return f(min) + "+";
  return "";
}

async function fromAdzuna(): Promise<any[]> {
  if (!ADZUNA_APP_ID || !ADZUNA_APP_KEY) return [];
  const out: any[] = [];
  // Two passes: the Legal category, and a keyword sweep — merged and deduped later.
  const urls = [
    `https://api.adzuna.com/v1/api/jobs/in/search/1?app_id=${ADZUNA_APP_ID}&app_key=${ADZUNA_APP_KEY}&results_per_page=50&category=legal-jobs&sort_by=date&content-type=application/json`,
    `https://api.adzuna.com/v1/api/jobs/in/search/1?app_id=${ADZUNA_APP_ID}&app_key=${ADZUNA_APP_KEY}&results_per_page=50&what_or=${encodeURIComponent(KEYWORDS)}&sort_by=date&content-type=application/json`,
  ];
  for (const u of urls) {
    try {
      const r = await fetch(u);
      if (!r.ok) continue;
      const d = await r.json();
      for (const j of (d.results || [])) {
        const title = j.title ? stripHtml(j.title) : "";
        const company = j.company?.display_name ? stripHtml(j.company.display_name) : "";
        const location = j.location?.display_name ? stripHtml(j.location.display_name) : "";
        if (!title || !j.redirect_url) continue;
        out.push({
          id: "adzuna-" + (j.id || title + company),
          title, company, location,
          type: classify(title, company, location, j.description || ""),
          snippet: clip(j.description || "", 170),
          salary: money(j.salary_min || 0, j.salary_max || 0),
          url: j.redirect_url,
          source: "Adzuna",
          posted: (j.created || "").slice(0, 10),
        });
      }
    } catch (_e) { /* skip this pass */ }
  }
  return out;
}

async function fromJooble(): Promise<any[]> {
  if (!JOOBLE_KEY) return [];
  try {
    const r = await fetch("https://jooble.org/api/" + JOOBLE_KEY, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ keywords: "legal counsel compliance advocate paralegal", location: "India" }),
    });
    if (!r.ok) return [];
    const d = await r.json();
    return (d.jobs || []).map((j: any) => {
      const title = stripHtml(j.title || "");
      const company = stripHtml(j.company || "");
      const location = stripHtml(j.location || "");
      return {
        id: "jooble-" + (j.id || title + company),
        title, company, location,
        type: classify(title, company, location, j.snippet || ""),
        snippet: clip(j.snippet || "", 170),
        salary: stripHtml(j.salary || ""),
        url: j.link || "",
        source: "Jooble",
        posted: (j.updated || "").slice(0, 10),
      };
    }).filter((j: any) => j.title && j.url);
  } catch (_e) {
    return [];
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (!ADZUNA_APP_ID || !ADZUNA_APP_KEY) {
    return json({ error: "ADZUNA_APP_ID / ADZUNA_APP_KEY not set in Supabase secrets", generated: new Date().toISOString(), source: "Adzuna", count: 0, jobs: [] }, 200);
  }

  const [adz, joo] = await Promise.all([fromAdzuna(), fromJooble()]);
  const all = [...adz, ...joo];

  // Dedupe by normalized title + company; keep the first (Adzuna-first order).
  const seen = new Set<string>();
  const jobs = all.filter((j) => {
    const k = (j.title + "|" + j.company).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  // Newest first; blanks sink to the bottom.
  jobs.sort((a, b) => (b.posted || "").localeCompare(a.posted || ""));
  const trimmed = jobs.slice(0, 60);

  const source = joo.length ? "Adzuna & Jooble" : "Adzuna";
  return json({ generated: new Date().toISOString(), source, count: trimmed.length, jobs: trimmed });
});
