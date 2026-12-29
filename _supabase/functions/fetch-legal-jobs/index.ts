// Supabase Edge Function: fetch-legal-jobs
// Current legal / compliance job openings in India for the Verbatra "Legal Openings" page.
// verify_jwt OFF; the page calls it with the anon publishable key (same as the chat function).
// Source of truth for the deployed function (this folder starts with "_", so GitHub Pages does not publish it).
//
// LIVE + DAILY CACHE: the page calls this directly from the browser. Results are cached one row in
// public.legal_openings_cache and only refreshed from the source when the cache is older than ~20h, so
// the page is fast and the Adzuna free tier (~1,000 calls/month) is barely touched. Add ?force=1 to refresh now.
//
// Sources (link-out, publisher-permitted):
//  - ADZUNA: https://api.adzuna.com/v1/api/jobs/in/search/... with ADZUNA_APP_ID + ADZUNA_APP_KEY secrets.
//    Adzuna's terms permit publishing its listings with a "Jobs by Adzuna" label and a link back (redirect_url).
//  - JOOBLE (optional): POST https://jooble.org/api/<JOOBLE_KEY>, if the JOOBLE_KEY secret is set. Also link-out.
//
// Output: { generated, source, count, jobs:[{id,title,company,location,type,snippet,salary,url,source,posted}], cached }
// Verbatra never stores applicant data; the page only links out to the original listing.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const ADZUNA_APP_ID = Deno.env.get("ADZUNA_APP_ID") || "";
const ADZUNA_APP_KEY = Deno.env.get("ADZUNA_APP_KEY") || "";
const JOOBLE_KEY = Deno.env.get("JOOBLE_KEY") || "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const CACHE_URL = SUPABASE_URL + "/rest/v1/legal_openings_cache";
const MAX_AGE_MS = 20 * 3600 * 1000; // refresh at most ~once a day

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const KEYWORDS = "legal counsel,company secretary,compliance,paralegal,advocate,litigation,contract manager,legal associate,general counsel,law clerk,legal analyst";
const JOOBLE_QUERIES = ["legal counsel", "advocate lawyer", "company secretary compliance", "paralegal", "litigation", "legal manager", "contract manager legal"];
const LEGAL_RE = /\b(legal|law|lawyer|advocate|counsel|attorney|litigation|complian|paralegal|company secretary|contract|solicitor|regulatory)\b/i;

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
  const urls = [
    `https://api.adzuna.com/v1/api/jobs/in/search/1?app_id=${ADZUNA_APP_ID}&app_key=${ADZUNA_APP_KEY}&results_per_page=50&category=legal-jobs&sort_by=date&content-type=application/json`,
    `https://api.adzuna.com/v1/api/jobs/in/search/1?app_id=${ADZUNA_APP_ID}&app_key=${ADZUNA_APP_KEY}&results_per_page=50&what_or=${encodeURIComponent(KEYWORDS)}&sort_by=date&content-type=application/json`,
  ];
  for (const u of urls) {
    try {
      const r = await fetch(u);
      if (!r.ok) { console.log("adzuna status " + r.status); continue; }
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
  console.log("adzuna total " + out.length);
  return out;
}

async function fromJooble(): Promise<any[]> {
  if (!JOOBLE_KEY) return [];
  const out: any[] = [];
  for (const kw of JOOBLE_QUERIES) {
    try {
      const r = await fetch("https://jooble.org/api/" + JOOBLE_KEY, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keywords: kw, location: "India" }),
      });
      if (!r.ok) { console.log("jooble '" + kw + "' status " + r.status); continue; }
      const d = await r.json();
      for (const j of (d.jobs || [])) {
        const title = stripHtml(j.title || "");
        const company = stripHtml(j.company || "");
        const location = stripHtml(j.location || "");
        if (!title || !j.link) continue;
        out.push({
          id: "jooble-" + (j.id || title + company),
          title, company, location,
          type: classify(title, company, location, j.snippet || ""),
          snippet: clip(j.snippet || "", 170),
          salary: stripHtml(j.salary || ""),
          url: j.link,
          source: "Jooble",
          posted: (j.updated || "").slice(0, 10),
        });
      }
    } catch (_e) { console.log("jooble '" + kw + "' error"); }
  }
  console.log("jooble total " + out.length);
  return out;
}

async function readCache(): Promise<any | null> {
  if (!SERVICE_ROLE || !SUPABASE_URL) return null;
  try {
    const r = await fetch(CACHE_URL + "?id=eq.1&select=data,fetched_at", {
      headers: { apikey: SERVICE_ROLE, Authorization: "Bearer " + SERVICE_ROLE },
    });
    if (!r.ok) return null;
    const rows = await r.json();
    return rows[0] || null;
  } catch (_e) {
    return null;
  }
}
async function writeCache(data: unknown): Promise<void> {
  if (!SERVICE_ROLE || !SUPABASE_URL) return;
  try {
    await fetch(CACHE_URL + "?id=eq.1", {
      method: "PATCH",
      headers: { apikey: SERVICE_ROLE, Authorization: "Bearer " + SERVICE_ROLE, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ data, fetched_at: new Date().toISOString() }),
    });
  } catch (_e) { /* best effort */ }
}

async function refresh(): Promise<any> {
  const [adz, joo] = await Promise.all([fromAdzuna(), fromJooble()]);
  console.log("counts adz=" + adz.length + " joo=" + joo.length);
  const all = [...adz, ...joo];
  const seen = new Set<string>();
  const deduped = all.filter((j) => {
    const k = (j.title + "|" + j.company).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  // keep only roles that read as legal/compliance; fall back to all if that would empty the list
  const relevant = deduped.filter((j) => LEGAL_RE.test((j.title || "") + " " + (j.snippet || "")));
  const jobs = relevant.length ? relevant : deduped;
  jobs.sort((a, b) => (b.posted || "").localeCompare(a.posted || ""));
  const trimmed = jobs.slice(0, 60);
  const source = [adz.length ? "Adzuna" : null, joo.length ? "Jooble" : null].filter(Boolean).join(" & ") || "Adzuna";
  return { generated: new Date().toISOString(), source, count: trimmed.length, jobs: trimmed };
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const haveAdzuna = ADZUNA_APP_ID && ADZUNA_APP_KEY;
  if (!haveAdzuna && !JOOBLE_KEY) {
    return json({ error: "No job source configured: set ADZUNA_APP_ID/ADZUNA_APP_KEY and/or JOOBLE_KEY in Supabase secrets", generated: null, source: "none", count: 0, jobs: [] });
  }
  const force = new URL(req.url).searchParams.get("force") === "1";
  const cached = await readCache();
  const fresh = cached && cached.fetched_at && (Date.now() - Date.parse(cached.fetched_at) < MAX_AGE_MS);
  if (cached && fresh && !force && cached.data && Array.isArray(cached.data.jobs) && cached.data.jobs.length) {
    return json({ ...cached.data, cached: true });
  }
  const payload = await refresh();
  if (payload.jobs.length) {
    await writeCache(payload);
    return json({ ...payload, cached: false });
  }
  // refresh came back empty: keep serving the last good cache if we have one
  if (cached && cached.data && Array.isArray(cached.data.jobs) && cached.data.jobs.length) {
    return json({ ...cached.data, cached: true, note: "refresh empty; served cache" });
  }
  return json({ ...payload, cached: false });
});
