"""Redlining practice in a real browser (/redline-practice.html): locks when signed out, draft kept, score, all four
exercises passed at Senior through the page itself, progress sent to learning_progress, badge, My Account, phone width."""
import base64, http.server, json, os, re, sys, threading, time
from playwright.sync_api import sync_playwright
REPO = os.environ.get("REPO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = re.search(r"https://([a-z0-9]{20})\.supabase\.co", open(REPO + "/verbatra-auth.js", encoding="utf-8").read()).group(1)
SBJS = open("/tmp/vendor/sb/package/dist/umd/supabase.js", encoding="utf-8").read()
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=REPO, **k)
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d" % srv.server_port
b64 = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
EXP = int(time.time()) + 3600; UID = "11111111-1111-1111-1111-111111111111"
JWT = b64({"alg": "HS256"}) + "." + b64({"sub": UID, "email": "qa@verbatra.com", "role": "authenticated", "exp": EXP}) + ".sig"
USER = {"id": UID, "aud": "authenticated", "role": "authenticated", "email": "qa@verbatra.com", "app_metadata": {}, "user_metadata": {}, "created_at": "2026-12-12T00:00:00Z"}
SES = {"access_token": JWT, "token_type": "bearer", "expires_in": 3600, "expires_at": EXP, "refresh_token": "r", "user": USER}
ROW = {"courses": {}, "blogs_read": []}
def router(r):
    u, m = r.request.url, r.request.method
    if u.startswith(BASE): return r.continue_()
    if "supabase-js@2" in u: return r.fulfill(body=SBJS, content_type="application/javascript")
    if REF + ".supabase.co" in u:
        c = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"}
        if m == "OPTIONS": return r.fulfill(status=200, headers=c, body="")
        if "/auth/v1/user" in u: return r.fulfill(status=200, headers=c, json=USER)
        if "/auth/v1/token" in u: return r.fulfill(status=200, headers=c, json=SES)
        if "/rest/v1/learning_progress" in u:
            if m == "GET": return r.fulfill(status=200, headers=c, json=ROW)
            b = json.loads(r.request.post_data); b = b[0] if isinstance(b, list) else b
            ROW.update(courses=b["courses"], blogs_read=b["blogs_read"]); return r.fulfill(status=201, headers=c, body="")
        return r.fulfill(status=404, headers=c, json={})
    return r.abort()
res = []
def t(n, ok, d=""): res.append(ok); print("%-66s %s %s" % (n, "PASS" if ok else "FAIL", "" if ok else str(d)[:300]))
SHOT = os.environ.get("SHOTS")
def model(p, eid, senior=True):
    p.goto(BASE + "/redline-practice.html#" + eid); p.wait_for_selector("#rp-work:not([hidden])")
    p.click("#rp-levels [data-l=%s]" % ("senior" if senior else "junior"))
    X = p.evaluate("id => { const k = Object.keys(localStorage).find(k => k.startsWith('vb_practice_') && k.endsWith(id)); const x = VBPracticeBank.build(id, JSON.parse(localStorage[k]).seed); return { c: x.clauses.map(c => [c.id, c.issue ? c.issue.model : null, c.issue ? c.issue.modelComment : null]), m: [x.missing[0].model, x.missing[0].modelComment] } }", eid)
    for cid, txt, com in X["c"]:
        if txt is None: p.click("#c-%s [data-do=accept]" % cid); continue
        p.click("#c-%s [data-do=redline]" % cid)
        if txt: p.fill("#x-" + cid, txt)
        else: p.click("#c-%s [data-do=strike]" % cid)
        p.fill("#m-" + cid, com)
    p.fill("#add-text", X["m"][0]); p.fill("#add-comment", X["m"][1])
    p.click("#rp-submit"); return p.inner_text("#rp-score")
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    def ctx(signed, w=1280, h=860):
        c = b.new_context(viewport={"width": w, "height": h}); c.route("**/*", router)
        if signed: c.add_init_script("localStorage.setItem('sb-%s-auth-token', %s);" % (REF, json.dumps(json.dumps(SES))))
        p = c.new_page(); p.errs = []; p.on("pageerror", lambda e: p.errs.append(str(e))); return c, p
    c, p = ctx(False, 390, 844)
    p.goto(BASE + "/redline-practice.html"); p.wait_for_selector(".rp-cards a")
    L = p.eval_on_selector_all(".rp-cards a", "a => a.map(x => x.getAttribute('href'))")
    t("P1. signed out: NDA open, other three go to login", len(L) == 4 and L[0].startswith("#nda") and all(x.startswith("/login.html?redirect=") for x in L[1:]), L)
    if SHOT: p.screenshot(path=SHOT + "/1.png")
    p.goto("about:blank"); p.goto(BASE + "/redline-practice.html#msa-customer-01"); p.wait_for_selector(".rp-cards a"); t("P2. signed out: a locked exercise link shows the list", p.is_visible("#rp-list") and not p.is_visible("#rp-work"))
    p.click(".rp-cards a"); p.wait_for_selector("#rp-work:not([hidden])"); CID = p.evaluate("(document.querySelector('#rp-clauses .rp-c')||{}).id").replace("c-", ""); p.click("#c-%s [data-do=redline]" % CID); p.fill("#x-" + CID, "This Agreement continues for 2 years. <img src=x onerror=window.__x=1>")
    if SHOT: p.wait_for_timeout(700); p.screenshot(path=SHOT + "/2.png")
    p.reload(); p.wait_for_selector("#x-" + CID); t("P3. draft survives a reload; typed HTML stays text", "2 years" in p.input_value("#x-" + CID) and not p.evaluate("window.__x"))
    p.click("#rp-submit"); t("P4. score shown; not saved when signed out", p.is_visible("#rp-score") and "not saved" in p.inner_text("#rp-next") and not p.evaluate("(localStorage.getItem('verbatra_courses')||'').includes('redlining')"))
    t("P5. phone width: no sideways scroll", p.evaluate("document.documentElement.scrollWidth <= innerWidth"))
    if SHOT: p.wait_for_timeout(700); p.screenshot(path=SHOT + "/3.png")
    p.click("#rp-report a[href='#']"); p.wait_for_selector("#rp-list:not([hidden])"); t("P6. no script errors signed out", not p.errs, p.errs); c.close()
    c, p = ctx(True)
    p.goto(BASE + "/redline-practice.html"); p.wait_for_selector(".rp-cards a"); ids = [x[1:] for x in p.eval_on_selector_all(".rp-cards a", "a => a.map(x => x.getAttribute('href'))")]
    t("P7. signed in: all four open", len(ids) == 4 and not any("login" in i for i in ids), ids)
    s = model(p, ids[0], False); t("P8. Junior model answer 100, does not count to the badge", s.startswith("100") and p.evaluate("!JSON.parse(localStorage.verbatra_courses)['redlining-practice'].quizzes['%s']" % ids[0]), s)
    a = p.inner_text("#rp-review"); p.click("#rp-fresh"); one = p.inner_text("#rp-clauses") + p.inner_text("#rp-parties"); p.click("#rp-swap"); two = p.inner_text("#rp-clauses") + p.inner_text("#rp-parties")
    p.reload(); p.wait_for_selector("#rp-work:not([hidden])"); three = p.inner_text("#rp-clauses") + p.inner_text("#rp-parties")
    t("P8b. every attempt is a new contract; an unfinished one is kept", one != two and two == three)
    sc = [model(p, i) for i in ids]; t("P9. model answers score 100 on all four at Senior", all(x.startswith("100") for x in sc), sc)
    if SHOT: p.wait_for_timeout(500); p.screenshot(path=SHOT + "/4.png")
    p.click("#rp-next a"); p.wait_for_selector("#rp-badge:not([hidden])"); p.wait_for_timeout(1500)
    t("P10. badge drawn", (p.get_attribute("#rp-badge-img", "src") or "").startswith("data:image/png"))
    if SHOT: p.screenshot(path=SHOT + "/5.png")
    p.wait_for_timeout(1200); mc = ROW["courses"].get("redlining-practice", {}).get("modules_completed", []); t("P10b. contracts already given are saved, none twice", len(mc) == 6 and len({x.split(":")[2] for x in mc}) == len(mc), mc)
    q = ROW["courses"].get("redlining-practice", {})
    t("P11. scores and completion saved to the account", all(q.get("quizzes", {}).get(i, {}).get("passed") for i in ids) and q.get("completed_at"), q)
    t("P12. no script errors signed in", not p.errs, p.errs); c.close()
    c, p = ctx(True); p.goto(BASE + "/redline-practice.html"); p.wait_for_timeout(2500); t("P13. another device shows the saved passes", "all four" in p.inner_text("#rp-goal"), p.inner_text("#rp-goal"))
    p.goto(BASE + "/account.html#learning"); p.wait_for_timeout(2500); h = p.content()
    t("P14. My Account lists the practice and its badge", "4 of 4 exercises passed" in h and "Contract Redlining Practice" in p.eval_on_selector("#badgeList", "e => e.textContent"))
    c.close(); b.close()
print("PRACTICE PAGE: %d/%d passed" % (sum(map(bool, res)), len(res))); sys.exit(0 if all(res) else 1)
