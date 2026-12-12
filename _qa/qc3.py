# -*- coding: utf-8 -*-
"""QC round: real supabase-js SDK + mocked Supabase network, gate/login round trip,
magic link, open-redirect, verify XSS, generator XSS, certificate auto-download,
JS errors on every page."""
import os, sys, re, json, glob, time, base64, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright

REPO = os.environ.get("REPO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 8091
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
Handler = functools.partial(H, directory=REPO)
class S(socketserver.ThreadingTCPServer): allow_reuse_address = True; daemon_threads = True
httpd = S(("127.0.0.1", PORT), Handler)
threading.Thread(target=httpd.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d" % PORT
SBJS = open("/tmp/vendor/sb/package/dist/umd/supabase.js", "rb").read()
AUTH_OFF = open(os.path.join(REPO, "verbatra-auth.js"), encoding="utf-8").read().replace("var BILLING_LIVE = true;", "var BILLING_LIVE = false;")
JSPDF = open("/tmp/vendor/package/dist/jspdf.umd.min.js", "rb").read()
REF = "cgjlfxyhyesxrqvcvlyh"
TOOLS = "consultancy dpa employment legal-notice legal-warning msa nda playbook poa redline rent saledeed section-138-notice trademark-cease-desist".split()

def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
EXP = int(time.time()) + 3600
JWT = b64({"alg":"HS256","typ":"JWT"}) + "." + b64({"sub":"11111111-1111-1111-1111-111111111111","email":"qa@verbatra.com","role":"authenticated","aud":"authenticated","exp":EXP,"iat":EXP-3600,"session_id":"s1"}) + ".sig"
USER = {"id":"11111111-1111-1111-1111-111111111111","aud":"authenticated","role":"authenticated","email":"qa@verbatra.com","app_metadata":{"provider":"email"},"user_metadata":{},"created_at":"2026-12-12T00:00:00Z"}
SESSION = {"access_token":JWT,"token_type":"bearer","expires_in":3600,"expires_at":EXP,"refresh_token":"rt-qa","user":USER}

net = {"otp":[], "verify":[], "cert_posts":[], "logout":0}
def router(route):
    u = route.request.url; m = route.request.method
    if "supabase-js@2" in u: return route.fulfill(status=200, body=SBJS, content_type="application/javascript")
    if u.endswith("/verbatra-auth.js"): return route.fulfill(body=AUTH_OFF, content_type="application/javascript")
    if "jspdf.umd.min.js" in u: return route.fulfill(status=200, body=JSPDF, content_type="application/javascript")
    if REF + ".supabase.co" in u:
        cors = {"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"*"}
        if m == "OPTIONS": return route.fulfill(status=200, headers=cors, body="")
        if "/auth/v1/otp" in u: net["otp"].append(route.request.post_data); return route.fulfill(status=200, headers=cors, json={})
        if "/auth/v1/verify" in u: net["verify"].append(route.request.post_data); return route.fulfill(status=200, headers=cors, json=SESSION)
        if "/auth/v1/user" in u: return route.fulfill(status=200, headers=cors, json=USER)
        if "/auth/v1/logout" in u: net["logout"] += 1; return route.fulfill(status=204, headers=cors, body="")
        if "/auth/v1/token" in u: return route.fulfill(status=200, headers=cors, json=SESSION)
        if "/rest/v1/certificates" in u:
            if m == "POST": net["cert_posts"].append(route.request.post_data); return route.fulfill(status=201, headers=cors, body="")
            return route.fulfill(status=200, headers=cors, json=[])
        return route.fulfill(status=404, headers=cors, body="")
    if u.startswith(BASE): return route.continue_()
    return route.abort()

results = []
def t(name, cond, detail=""):
    results.append((name, bool(cond)))
    print("%-58s %s %s" % (name, "PASS" if cond else "FAIL", "" if cond else str(detail)[:160]))

SIGNED = "localStorage.setItem('sb-%s-auth-token', JSON.stringify(%s));" % (REF, json.dumps(SESSION))
XSS = '<img src=x onerror="window.__x=1">'

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox","--disable-dev-shm-usage"])
    def ctx(signed=False, **kw):
        c = b.new_context(accept_downloads=True, **kw); c.route("**/*", router)
        if signed: c.add_init_script(SIGNED)
        return c

    # A. gate on every tool, signed out
    c = ctx(); p = c.new_page()
    bad = []
    for tl in TOOLS:
        p.goto(BASE + "/%s.html" % tl); p.wait_for_load_state("domcontentloaded"); p.wait_for_timeout(250)
        if "/login.html?redirect=%2F" + tl + ".html" not in p.url: bad.append((tl, p.url))
    t("A. all 14 tools redirect to login when signed out", not bad, bad)
    c.close()

    # B. full round trip with the REAL supabase SDK: tool -> login -> OTP -> back to tool
    c = ctx(); p = c.new_page()
    p.goto(BASE + "/nda.html"); p.wait_for_url("**/login.html**"); p.wait_for_timeout(600)
    p.fill("#emailInput", "QA@Verbatra.com "); p.click("#sendBtn"); p.wait_for_timeout(1200)
    t("B1. code pane shown after send", p.is_visible("#paneCode"))
    otp = json.loads(net["otp"][-1]) if net["otp"] else {}
    t("B2. OTP request sent with email", otp.get("email","").lower() == "qa@verbatra.com", otp)
    t("B3. create_user true (new visitors become leads)", otp.get("create_user") is True, otp)
    p.fill("#codeInput", "123456"); p.click("#verifyBtn")
    try: p.wait_for_url("**/nda.html", timeout=6000)
    except Exception: pass
    t("B4. after OTP, user lands back on the tool", p.url.endswith("/nda.html"), p.url)
    stored = p.evaluate("() => localStorage.getItem('sb-%s-auth-token')" % REF)
    t("B5. session stored under key the gate reads", bool(stored) and "access_token" in stored)
    p.reload(); p.wait_for_timeout(800)
    t("B6. reload keeps user on tool (no loop)", p.url.endswith("/nda.html"), p.url)
    t("B7. tool content rendered", p.locator("#doc").count() == 1)
    # logout
    p.goto(BASE + "/account.html"); p.wait_for_timeout(1200)
    t("B8. account shows signed-in email", "qa@verbatra.com" in p.content().lower())
    if p.is_visible("#signOutBtn"): p.click("#signOutBtn"); p.wait_for_timeout(1500)
    p.goto(BASE + "/msa.html"); p.wait_for_timeout(600)
    t("B9. after logout, tools are locked again", "/login.html" in p.url, p.url)
    c.close()

    # C. open-redirect attempts end on account page
    for evil in ["%2F%5Cevil.com", "%2F%2Fevil.com", "https%3A%2F%2Fevil.com", "javascript%3Aalert(1)", "%252F%252Fevil.com"]:
        c = ctx(); p = c.new_page()
        p.goto(BASE + "/login.html?redirect=" + evil); p.wait_for_timeout(700)
        p.fill("#emailInput", "a@b.com"); p.click("#sendBtn"); p.wait_for_timeout(900)
        p.fill("#codeInput", "123456"); p.click("#verifyBtn"); p.wait_for_timeout(2500)
        t("C. redirect=%s stays on site" % evil, p.url.startswith(BASE) and "evil" not in p.url and p.url.endswith("/account.html"), p.url)
        c.close()

    # D. magic link click (token in URL hash) returns to the tool
    c = ctx(); p = c.new_page()
    p.goto(BASE + "/login.html?redirect=%2Fmsa.html#access_token=" + JWT + "&expires_at=" + str(EXP) + "&expires_in=3600&refresh_token=rt-qa&token_type=bearer&type=magiclink")
    try: p.wait_for_url("**/msa.html", timeout=7000)
    except Exception: pass
    t("D. magic link signs in and returns to tool", p.url.endswith("/msa.html"), p.url)
    c.close()

    # E. certificate verification + XSS
    c = ctx(); p = c.new_page()
    p.goto(BASE + "/course-verify.html?id=vbt-2026-dc-i7s85n"); p.wait_for_timeout(1500)
    body = p.inner_text("body")
    t("E1. Anusha's certificate verifies (lowercase id)", "Anusha Ajith" in body and "DPDP" in body)
    p.goto(BASE + "/course-verify.html?id=" + XSS.replace(" ", "%20").replace('"', "%22")); p.wait_for_timeout(1200)
    t("E2. XSS in ?id= not executed", p.evaluate("() => window.__x") is None)
    p.fill("#certIdInput", XSS); p.click("button:text-is('Verify')"); p.wait_for_timeout(1200)
    t("E3. XSS typed in box not executed", p.evaluate("() => window.__x") is None)
    p.goto(BASE + "/verify.html?id=VBT-2026-DC-I7S85N"); p.wait_for_timeout(1500)
    t("E4. legacy verify page works", "Anusha Ajith" in p.inner_text("body"))
    p.goto(BASE + "/course-verify.html?id=VBT-2026-S1-ABC123"); p.wait_for_timeout(1500)
    st = p.evaluate("() => window.VBVerify.lookup('VBT-2026-S1-ABC123').then(r=>r.status)")
    t("E5. Section 138 style id (digit in code) accepted", st == "notfound", st)
    c.close()

    # F. generators: escaping of user input in the document preview
    c = ctx(signed=True)
    badx, badlit = [], []
    for tl in [x for x in TOOLS if x != "redline"]:
        p = c.new_page(); p.goto(BASE + "/%s.html" % tl); p.wait_for_timeout(700)
        n = p.evaluate("""(x) => { let n=0; document.querySelectorAll('input[type=text],input:not([type]),textarea').forEach(el=>{
              if(el.offsetParent===null) return; el.value = x + ' & Co'; el.dispatchEvent(new Event('input',{bubbles:true}));
              el.dispatchEvent(new Event('change',{bubbles:true})); n++; }); return n; }""", XSS)
        p.wait_for_timeout(700)
        if p.evaluate("() => window.__x") is not None: badx.append(tl)
        doc = p.evaluate("() => (document.getElementById('doc')||{}).innerText || ''")
        if n and "<img src=x" not in doc: badlit.append("%s(filled %d)" % (tl, n))
        p.close()
    t("F1. no script injection via generator inputs", not badx, badx)
    t("F2. typed text shown literally in documents", not badlit, badlit)
    c.close()

    # G. certificate auto-download on every final quiz
    finals = sorted(f for f in glob.glob(REPO + "/*.html") if '"isFinal":true' in open(f, encoding="utf-8").read())
    t("G0. final quizzes found (>= 11)", len(finals) >= 11, len(finals))
    dl_bad = []
    for f in finals:
        name = os.path.basename(f)
        src = open(f, encoding="utf-8").read()
        i = src.find("VBQuiz.init(") + len("VBQuiz.init(")
        cfg, _ = json.JSONDecoder().raw_decode(src[i:])
        c = ctx(); p = c.new_page()
        p.goto(BASE + "/" + name); p.wait_for_timeout(700)
        for qi, q in enumerate(cfg["questions"]):
            p.locator('[data-q-idx="%d"] .quiz-opt' % qi).nth(q["correct"]).click()
        p.click("#quizSubmit"); p.wait_for_timeout(500)
        before = len(net["cert_posts"])
        p.fill("#certName", "Anusha <b>Ajith</b> & Co")
        try:
            with p.expect_download(timeout=8000) as dl:
                p.press("#certName", "Enter")
            d = dl.value; path = "/tmp/cert_%s.pdf" % name; d.save_as(path)
            head = open(path, "rb").read(5); size = os.path.getsize(path)
            ok = head == b"%PDF-" and size > 5000 and d.suggested_filename == "Verbatra_Certificate_Anusha_b_Ajith_b_Co.pdf"
            p.wait_for_timeout(400)
            again = p.locator("#certAgain").count() == 1
            vlink = p.locator("#certIdOut a[href^='/course-verify.html?id=VBT-']").count() == 1
            posted = len(net["cert_posts"]) > before and re.search(r'"certificate_id":"VBT-\d{4}-[A-Z0-9]{1,8}-[A-Z0-9]{4,12}"', net["cert_posts"][-1] or "")
            with p.expect_download(timeout=5000) as dl2:
                p.click("#certAgain")
            if not (ok and again and vlink and posted and dl2.value): dl_bad.append((name, head, size, d.suggested_filename, again, vlink, bool(posted)))
        except Exception as e:
            dl_bad.append((name, "no download", str(e)[:80]))
        c.close()
    t("G1. certificate auto-downloads (PDF, safe filename) on every final quiz", not dl_bad, dl_bad)

    # G2. a certificate issued just now verifies
    if net["cert_posts"]:
        last = json.loads(net["cert_posts"][-1])
        t("G2. registry payload has name and course", last.get("name_on_certificate") and last.get("course_title"), last)

    # H. JS errors on every page (signed in so tools render)
    c = ctx(signed=True)
    errs = {}
    for f in sorted(glob.glob(REPO + "/*.html")):
        name = os.path.basename(f); p = c.new_page(); e = []
        p.on("pageerror", lambda ex, e=e: e.append(str(ex)[:120]))
        try: p.goto(BASE + "/" + name, wait_until="load", timeout=15000); p.wait_for_timeout(250)
        except Exception as ex: e.append("load: " + str(ex)[:80])
        if e: errs[name] = e
        p.close()
    t("H. zero JS errors across all %d pages" % len(glob.glob(REPO + "/*.html")), not errs, errs)
    c.close()
    b.close()

fails = [n for n, ok in results if not ok]
print("\n" + "=" * 64)
print("QC: %d/%d passed" % (len(results) - len(fails), len(results)))
sys.exit(1 if fails else 0)
