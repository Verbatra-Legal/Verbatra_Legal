"""Finds everything on the site that QA does not test yet (31 Dec 2026, Arnav: the QA prompt must never need an update).
The map of what is tested by what is _qa/coverage.json. Nothing here needs a list of pages in the QA prompt.
  python3 _qa/qc_coverage.py                   report; exits 0 (used by run_all.sh, so other tasks are not blocked)
  python3 _qa/qc_coverage.py --strict          exits 1 while a GAP, STALE or DATED line is left (the twice-daily QA run)
  python3 _qa/qc_coverage.py --supabase F.json also compares the live database and Edge Functions; F = {"rows": [rows of
                                               _qa/sql/inventory.sql], "functions": [Edge Function slugs]}
  python3 _qa/qc_coverage.py --mark COMMIT     records COMMIT as the last one fully checked (only after ALL PASSED)
GAP = no check knows this thing. CHANGED = differs since the last fully checked commit: test what is new in it.
STALE / MISSING = the Ask Verbatra knowledge base has old text / no text of the page. DATED = a date in the text has passed."""
import collections, datetime, fnmatch, glob, html, json, os, re, subprocess, sys
REPO = os.environ.get("REPO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(REPO); A = sys.argv[1:]
rd = lambda p: open(p, encoding="utf-8").read()
C = json.loads(rd("_qa/coverage.json")); MARK = "_qa/last_pass.json"
if "--mark" in A:
    c = subprocess.run(["git", "rev-parse", "--verify", A[A.index("--mark") + 1] + "^{commit}"], capture_output=True, text=True).stdout.strip()
    if not c: sys.exit("no such commit")
    json.dump({"commit": c, "date": datetime.date.today().isoformat()}, open(MARK, "w")); print("marked", c); sys.exit(0)
out = collections.defaultdict(list)
hit = lambda name, rules: next((v for k, v in rules.items() if fnmatch.fnmatchcase(name, k)), None)
pages = sorted(glob.glob("*.html")); live = [p for p in pages if 'http-equiv="refresh"' not in rd(p)]

# 1 pages, scripts, functions, tests
for p in pages:
    if not hit(p, C["pages"]): out["GAP"].append("page %s: no rule in coverage.json" % p)
for p in glob.glob("*.js"):
    if not hit(p, C["scripts"]): out["GAP"].append("script %s: no check named in coverage.json" % p)
for p in glob.glob("*.json"):
    if not hit(p, C["data"]): out["GAP"].append("data file %s: no check named in coverage.json" % p)
for d in glob.glob("_supabase/functions/*/"):
    n = d.rstrip("/").split("/")[-1]
    if n not in C["edge_functions"]: out["GAP"].append("Edge Function %s: not in coverage.json" % n)
runall = rd("_qa/run_all.sh")
for t in glob.glob("_qa/q[ac]*.py") + glob.glob("_qa/qc_*.js"):
    n = os.path.basename(t)
    if n not in runall and n not in C["manual_checks"]: out["GAP"].append("test %s is not run by run_all.sh" % n)
for kind in ("pages", "scripts", "data", "features"):
    for k, v in C[kind].items():
        for t in re.findall(r"q[ac][a-z0-9_]*\.(?:py|js)", v):
            if not os.path.exists("_qa/" + t): out["GAP"].append("%s names %s, which does not exist" % (k, t))

# 2 anything a reader can operate inside a guide or course page is a feature and needs its own test
strip = lambda s: re.sub(r"(?is)<(script|style|svg|nav|header|footer|head)\b.*?</\1>", " ", re.sub(r"(?s)<!--.*?-->", " ", s))
for p in live:
    s = rd(p)
    if re.match(r"(blog-|course-)", p) and not re.search(r"-q\d+\.html$|^course-verify", p) and re.search(r"<(input|select|textarea|button|canvas|form)\b", strip(s)) and not hit(p, C["features"]):
        out["GAP"].append("%s has an interactive part with no test (features in coverage.json)" % p)
    if 'id="calculator"' in s and p not in json.loads(rd("_qa/calculators.json")):
        out["GAP"].append("%s has a calculator with no cases in _qa/calculators.json" % p)

# 3 what changed since the last fully checked commit (menus, footers and version numbers do not count)
def core(s): return re.sub(r"\s+", " ", re.sub(r"\?v=[\w.-]+", "", re.sub(r"(?is)<(nav|footer|header)\b.*?</\1>", "", s)))
def words(s): return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", strip(s))).strip()
git = lambda *a: subprocess.run(["git"] + list(a), capture_output=True, text=True, errors="replace").stdout
base = json.loads(rd(MARK))["commit"] if os.path.exists(MARK) else ""
if base and git("cat-file", "-t", base).strip() != "commit": out["GAP"].append("last checked commit %s is not in this clone: git fetch --unshallow" % base[:8]); base = ""
shared = []
if base:
    for l in git("diff", "--name-status", "--no-renames", base).splitlines() + ["A\t" + x for x in git("ls-files", "-o", "--exclude-standard").splitlines()]:
        st, f = l.split("\t", 1)
        if f.startswith(("social/", "og/", "_content/social", "_content/video", "_qa/", "_drafts/")) or not re.search(r"\.(html|js|json|css|ts|py)$", f): continue
        if st == "D": out["CHANGED"].append("%s removed" % f); continue
        if st == "M" and f.endswith(".html"):
            was = git("show", base + ":" + f)
            if core(was) == core(rd(f)): continue
            if words(was) == words(rd(f)): shared.append(f); continue
        by = hit(f, C["features"]) or hit(f, C["pages"]) or hit(f, C["scripts"]) or hit(f, C["data"]) or (f.startswith("_content/") and "qa3.py builds in step") or (f.startswith("_supabase/") and "live checks") or (f.endswith(".css") and "qc_layout.py, qc_contrast.py, contact sheets")
        if not by: out["GAP"].append("%s is new and no rule covers it" % f)
        out["CHANGED"].append("%s %s: tested by %s" % ("new" if st == "A" else "edited", f, by or "NOTHING"))

if shared: out["CHANGED"].append("%d pages: same text, but scripts, styles or page head changed (%s). Look at the commits and test what the change does" % (len(shared), ", ".join(shared[:4])))

# 4 the chatbot's knowledge base against the pages
norm = lambda t: re.sub(r"[^a-z0-9\u0900-\u097f\u20b9]", "", html.unescape(t).lower())
kb = collections.defaultdict(list)
for x in json.loads(rd("kb-source.json")): kb[x["source_url"].split(".com/")[-1].split("#")[0] or "index.html"].append(norm(x["content"]))
for p, ch in kb.items():
    if not os.path.exists(p): out["STALE"].append("%s is in kb-source.json but the page is gone" % p)
for p in live:
    if hit(p, C["not_in_chatbot"]): continue
    if p not in kb: out["MISSING"].append("%s is not in kb-source.json" % p); continue
    t = norm(re.sub(r"<[^>]+>", " ", strip(rd(p)))); w = [c[i:i + 40] for c in kb[p] for i in range(0, max(1, len(c) - 40), 40)]
    old = sum(x in t for x in w) / max(1, len(w)); allkb = "".join(kb[p])
    body = strip(rd(p)); m = re.search(r'(?s)<div class="(?:article-body|module-body|lesson)[^"]*">.*', body); body = m.group(0) if m else body
    body = re.split(r"(?i)<h2[^>]*>\s*Sources|<ul class=\"sources", body)[0]
    par = [x for x in (norm(re.sub(r"<[^>]+>", " ", q)) for q in re.findall(r"(?is)<(?:p|li|td)\b[^>]*>(.*?)</(?:p|li|td)>", body)) if len(x) > 90]
    new = [x for x in par if not any(x[i:i + 35] in allkb for i in (5, len(x) // 2 - 17, len(x) - 40))]
    lim = .97 if re.match(r"(blog-|course-.*-(m|q)\d)", p) else .92
    if old < lim or (re.match(r"(blog-|course-.*-m\d)", p) and len(new) > C["new_paragraphs_allowed"]):
        out["STALE"].append("%s: %d%% of its chatbot text is still on the page, %d new paragraphs missing" % (p, round(old * 100), len(new)))

# 5 dates in the text that have passed
today = datetime.date.today(); MO = {m: i + 1 for i, m in enumerate("January February March April May June July August September October November December".split())}
for p in live:
    t = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", strip(rd(p))))
    for m in re.finditer(r"(?i)\b(live on|coming on|opens on|until|till|as of) (\d{1,2}) (%s)(?: (20\d\d))?" % "|".join(MO), t):
        y = int(m[4]) if m[4] else today.year; d = datetime.date(y, MO[m[3].title()], min(int(m[2]), 28) if m[3].title() == "February" else int(m[2]))
        if not m[4] and (today - d).days > 183: d = d.replace(year=y + 1)
        elif not m[4] and (d - today).days > 183: d = d.replace(year=y - 1)
        lag = (today - d).days; asof = m[1].lower().startswith("as o")
        key = "%s|%s" % (p, m[0]); reason = C["dates_ok"].get(key)
        if lag > (C["as_of_max_days"] if asof else 0) and not reason: out["DATED"].append('%s: "%s"' % (p, m[0]))

# 6 live database and Edge Functions
if "--supabase" in A:
    j = json.loads(rd(A[A.index("--supabase") + 1])); seen = set()
    for r in j["rows"]:
        k = r["k"] + ":" + r["n"]; seen.add(k); want = C["database"].get(k); got = "%s/%s/%s" % (r["rls"], r["anon_r"], r["auth_r"])
        if want is None: out["GAP"].append("database %s is new (%s): document it in STATE.md, check its protection, add it to coverage.json" % (k, got))
        elif want != got: out["GAP"].append("database %s changed protection: expected %s, found %s" % (k, want, got))
    for k in C["database"]:
        if k not in seen: out["GAP"].append("database %s is gone" % k)
    for n in set(j["functions"]) - set(C["edge_functions"]): out["GAP"].append("Edge Function %s is live but not in coverage.json" % n)
    for n in set(C["edge_functions"]) - set(j["functions"]): out["GAP"].append("Edge Function %s is not live" % n)

# 7 the page whose law was checked longest ago
log = json.loads(rd("_qa/legal_review.json")); reg = {b["file"]: b.get("date", "") for b in json.loads(rd("_content/registry.json"))["blogs"]}
cand = [p for p in live if re.match(r"blog-|course-.*-m\d", p)]
due = sorted(cand, key=lambda p: ((log.get(p) or {}).get("date") or "2000", not p.startswith("blog-"), reg.get(p, ""), p))
for k in ("GAP", "STALE", "MISSING", "DATED", "CHANGED"):
    for x in out[k]: print("%-8s %s" % (k, x))
print("LEGAL NEXT: %s (last checked: %s)" % (due[0], (log.get(due[0]) or {}).get("date") or "no record"))
print("COVERAGE: %d gaps, %d stale and %d missing in the chatbot, %d passed dates, %d changed since the last full check" % tuple(len(out[k]) for k in ("GAP", "STALE", "MISSING", "DATED", "CHANGED")))
sys.exit(1 if "--strict" in A and any(out[k] for k in ("GAP", "STALE", "MISSING", "DATED")) else 0)
