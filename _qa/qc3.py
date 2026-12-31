# -*- coding: utf-8 -*-
"""QC round: real supabase-js SDK + mocked Supabase network, gate/login round trip,
magic link, open-redirect, verify XSS, generator XSS, certificate auto-download,
JS errors on every page."""
import os, sys, re, json, shutil, subprocess, glob, time, base64, threading, functools, http.server, socketserver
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
TOOLS = "auto-redline consultancy dpa employment legal-notice legal-warning msa nda playbook poa redline rent saledeed section-138-notice trademark-cease-desist".split()

def b64(d): return base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
EXP = int(time.time()) + 3600
JWT = b64({"alg":"HS256","typ":"JWT"}) + "." + b64({"sub":"11111111-1111-1111-1111-111111111111","email":"qa@verbatra.com","role":"authenticated","aud":"authenticated","exp":EXP,"iat":EXP-3600,"session_id":"s1"}) + ".sig"
USER = {"id":"11111111-1111-1111-1111-111111111111","aud":"authenticated","role":"authenticated","email":"qa@verbatra.com","app_metadata":{"provider":"email"},"user_metadata":{},"created_at":"2026-12-12T00:00:00Z"}
SESSION = {"access_token":JWT,"token_type":"bearer","expires_in":3600,"expires_at":EXP,"refresh_token":"rt-qa","user":USER}

net = {"otp":[], "verify":[], "cert_posts":[], "cert_fn":[], "logout":0}
CERTMODE = {"mode":"pay","claims":0,"name":None}
LP = {"row":{"courses":{},"blogs_read":[]}, "writes":[], "profile_writes":[]}
FAKE_RZP = "window.Razorpay=function(o){this.open=function(){window.__rzp=o;setTimeout(function(){o.handler({razorpay_payment_id:'pay_QA',razorpay_order_id:o.order_id});},50);};};"
def router(route):
    u = route.request.url; m = route.request.method
    if "supabase-js@2" in u: return route.fulfill(status=200, body=SBJS, content_type="application/javascript")
    if u.endswith("/verbatra-auth.js"): return route.fulfill(body=AUTH_OFF, content_type="application/javascript")
    if "jspdf.umd.min.js" in u: return route.fulfill(status=200, body=JSPDF, content_type="application/javascript")
    if "checkout.razorpay.com/v1/checkout.js" in u: return route.fulfill(status=200, body=FAKE_RZP, content_type="application/javascript")
    if REF + ".supabase.co" in u:
        cors = {"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"*"}
        if m == "OPTIONS": return route.fulfill(status=200, headers=cors, body="")
        if "/auth/v1/otp" in u: net["otp"].append(route.request.post_data); return route.fulfill(status=200, headers=cors, json={})
        if "/auth/v1/verify" in u: net["verify"].append(route.request.post_data); return route.fulfill(status=200, headers=cors, json=SESSION)
        if "/auth/v1/user" in u: return route.fulfill(status=200, headers=cors, json=USER)
        if "/auth/v1/logout" in u: net["logout"] += 1; return route.fulfill(status=204, headers=cors, body="")
        if "/auth/v1/token" in u: return route.fulfill(status=200, headers=cors, json=SESSION)
        if "/rest/v1/certificates" in u:
            net["cert_posts"].append(route.request.post_data)  # old client-side registry: must never be called now
            return route.fulfill(status=401, headers=cors, json={})
        if "/rest/v1/learning_progress" in u:
            if m == "GET": return route.fulfill(status=200, headers=cors, json=LP["row"])
            _b = json.loads(route.request.post_data or "{}"); LP["writes"].append(_b[0] if isinstance(_b, list) else _b); return route.fulfill(status=201, headers=cors, body="")
        if "/rest/v1/profiles" in u:
            if m == "GET": return route.fulfill(status=200, headers=cors, json={"full_name":"Anusha Ajith","org_name":"Acme","job_title":None,"city":None,"phone":None,"created_at":"2026-12-01T00:00:00Z"})
            LP["profile_writes"].append(json.loads(route.request.post_data or "{}")); return route.fulfill(status=204, headers=cors, body="")
        if "/rest/v1/rpc/verify_certificate" in u:
            pid = (json.loads(route.request.post_data or "{}").get("p_id") or "")
            if pid == "VBT-2026-QA-RPC123":
                return route.fulfill(status=200, headers=cors, json={"found":True,"id":pid,"name":"Rpc Learner","course":"MSA Drafting","issued":"2026-12-12T00:00:00Z"})
            return route.fulfill(status=200, headers=cors, json={"found":False})
        if "/functions/v1/certificate" in u:
            body = json.loads(route.request.post_data or "{}"); net["cert_fn"].append(body)
            a = body.get("action"); mode = CERTMODE["mode"]
            cert = {"certificate_id":"VBT-2026-AB-QA1234","name_on_certificate":body.get("name") or "Anusha Ajith","course_title":body.get("course_title") or "Course","issued_at":"2026-12-12T00:00:00Z"}
            if a == "status":
                return route.fulfill(status=200, headers=cors, json={"certificate":None,"subscriber":mode=="plan","firstbuy_eligible":True,"price":49900,"price_firstbuy":34900,"email":"qa@verbatra.com"})
            if a == "plan": return route.fulfill(status=200, headers=cors, json={"certificate":cert})
            if a == "order":
                amt = 34900 if (body.get("coupon") or "") == "FIRSTBUY" else 49900
                CERTMODE["name"] = body.get("name"); CERTMODE["title"] = body.get("course_title")
                return route.fulfill(status=200, headers=cors, json={"order_id":"order_QA1","key_id":"rzp_test_x","amount":amt,"currency":"INR","email":"qa@verbatra.com"})
            if a == "claim":
                CERTMODE["claims"] += 1
                if mode == "slow" and CERTMODE["claims"] == 1: return route.fulfill(status=402, headers=cors, json={"error":"not_paid"})
                cert["name_on_certificate"] = CERTMODE.get("name") or cert["name_on_certificate"]
                cert["course_title"] = CERTMODE.get("title") or cert["course_title"]  # server issues for the course on the order
                return route.fulfill(status=200, headers=cors, json={"certificate":cert})
            return route.fulfill(status=400, headers=cors, json={"error":"bad_action"})
        return route.fulfill(status=404, headers=cors, body="")
    if u.startswith(BASE): return route.continue_()
    return route.abort()

results = []

def PICK_TYPE(p):
    """Playbook Creator builds nothing until a contract type is ticked: tick the first one."""
    p.evaluate("""() => { const b = document.querySelector('#ctypeList input[type=checkbox]');
        if (b && !b.checked) { b.checked = true; b.dispatchEvent(new Event('change', {bubbles:true})); } }""")
    p.wait_for_timeout(200)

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
        st = p.evaluate("""() => { const v = s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0; };
            const b = document.querySelector('.vb-intro .vbi-btn');
            return { tool: v('.wrap') || v('.redline-shell') || v('.ar'), intro: v('.vb-intro h1'), faq: v('.faq-list'), href: b ? b.getAttribute('href') : '' }; }""")
        if st["tool"] or not st["intro"] or not st["faq"] or st["href"] != "/login.html?redirect=%2F" + tl + ".html": bad.append((tl, p.url, st))
    t("A. all 15 tools locked when signed out: intro + FAQ shown, button goes to login", not bad, bad)
    c.close()

    # B. full round trip with the REAL supabase SDK: tool -> login -> OTP -> back to tool
    c = ctx(); p = c.new_page()
    p.goto(BASE + "/nda.html"); p.click(".vb-intro .vbi-btn"); p.wait_for_url("**/login.html**"); p.wait_for_timeout(600)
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
    t("B9. after logout, tools are locked again", p.evaluate("() => document.documentElement.classList.contains('vb-locked') && getComputedStyle(document.querySelector('.wrap')).display === 'none'"), p.url)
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
    t("E4. legacy verify URL redirects and verifies", "Anusha Ajith" in p.inner_text("body") and "/course-verify.html?id=VBT-2026-DC-I7S85N" in p.url, p.url)
    p.goto(BASE + "/course-verify.html?id=VBT-2026-S1-ABC123"); p.wait_for_timeout(1500)
    st = p.evaluate("() => window.VBVerify.lookup('VBT-2026-S1-ABC123').then(r=>r.status)")
    t("E5. Section 138 style id (digit in code) accepted", st == "notfound", st)
    p.goto(BASE + "/course-verify.html?id=VBT-2026-QA-RPC123"); p.wait_for_timeout(1500)
    t("E6. server-issued certificate verifies via RPC", "Rpc Learner" in p.inner_text("body"))
    c.close()

    # tools that build a document only after a contract type is ticked (Playbook Creator)
    # F. generators: escaping of user input in the document preview
    c = ctx(signed=True)
    badx, badlit = [], []
    for tl in [x for x in TOOLS if x != "redline"]:
        p = c.new_page(); p.goto(BASE + "/%s.html" % tl); p.wait_for_timeout(700)
        PICK_TYPE(p)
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

    # G. certificate flow on every final quiz: free badge + paid verified certificate (server-issued ID)
    finals = sorted(f for f in glob.glob(REPO + "/*.html") if '"isFinal":true' in open(f, encoding="utf-8").read())
    _ncourses = len(json.load(open(REPO + "/_content/registry.json", encoding="utf-8"))["courses"])
    t("G0. one final quiz per course (%d)" % _ncourses, len(finals) == _ncourses and _ncourses >= 10, len(finals))
    def pass_quiz(p, name):
        src = open(REPO + "/" + name, encoding="utf-8").read()
        i = src.find("VBQuiz.init(") + len("VBQuiz.init(")
        cfg, _ = json.JSONDecoder().raw_decode(src[i:])
        p.goto(BASE + "/" + name); p.wait_for_timeout(700)
        for qi, q in enumerate(cfg["questions"]):
            p.locator('[data-q-idx="%d"] .quiz-opt' % qi).nth(q["correct"]).click()
        p.click("#quizSubmit"); p.wait_for_timeout(700)
        return cfg
    badge_bad, pay_bad = [], []
    for f in finals:
        name = os.path.basename(f)
        CERTMODE.update(mode="pay", claims=0, name=None, title=None)
        c = ctx(signed=True); p = c.new_page()
        try:
            cfg = pass_quiz(p, name)
            src_ok = (p.get_attribute("#vbcBadgeImg", "src") or "").startswith("data:image/png")
            share = p.get_attribute("#vbcShare", "href") or ""
            with p.expect_download(timeout=6000) as dl:
                p.click("#vbcBadgeDl")
            bp = "/tmp/badge_%s.png" % name; dl.value.save_as(bp)
            png = open(bp, "rb").read(8) == b"\x89PNG\r\n\x1a\n"
            if not (src_ok and png and share.startswith("https://www.linkedin.com/sharing/share-offsite/?url=") and dl.value.suggested_filename.startswith("Verbatra_Badge_")):
                badge_bad.append((name, src_ok, png, share[:60], dl.value.suggested_filename))
            p.fill("#certName", "Anusha <b>Ajith</b> & Co"); p.fill("#vbcCoupon", "firstbuy")
            with p.expect_download(timeout=12000) as dl:
                p.click("#certGen")
                p.click("#vbuHere")  # computer: QR box first, then "Pay on this computer"
            d = dl.value; path = "/tmp/cert_%s.pdf" % name; d.save_as(path)
            head = open(path, "rb").read(5); size = os.path.getsize(path)
            p.wait_for_timeout(400)
            orders = [x for x in net["cert_fn"] if x.get("action") == "order"]
            o = orders[-1] if orders else {}
            ok = (head == b"%PDF-" and size > 5000 and d.suggested_filename == "Verbatra_Certificate_Anusha_b_Ajith_b_Co.pdf"
                  and o.get("coupon") == "FIRSTBUY" and o.get("course_id") == cfg.get("courseId")
                  and p.evaluate("() => window.__rzp && window.__rzp.amount") == 34900 \
                  and p.evaluate("() => { var d = ((window.__rzp||{}).config||{}).display || {}; return (d.sequence||[])[0] === 'block.upi' && d.blocks.upi.instruments[0].method === 'upi' && d.blocks.upi.instruments[0].flows[0] === 'qr' && d.preferences.show_default_blocks === true; }")
                  and p.locator("#certIdOut a[href='/course-verify.html?id=VBT-2026-AB-QA1234']").count() == 1
                  and "VBT-2026-AB-QA1234" in p.inner_text("#vbcMsg"))
            # the course title sent with the order must be printed on the PDF (not a placeholder)
            ctitle = (o.get("course_title") or "").strip()
            if ok and shutil.which("pdftotext"):
                norm = lambda x: re.sub(r"[^a-z0-9]+", " ", x.lower()).split()
                txt = " ".join(norm(subprocess.run(["pdftotext", path, "-"], capture_output=True, text=True).stdout))
                words = norm(ctitle)
                ok = len(words) >= 2 and " ".join(words[:3]) in txt
            if not ok: pay_bad.append((name, head, size, d.suggested_filename, o))
        except Exception as e:
            pay_bad.append((name, "error", str(e)[:100]))
        c.close()
    t("G1. free badge renders, downloads as PNG, LinkedIn share link", not badge_bad, badge_bad)
    t("G2. paid verified certificate: FIRSTBUY order -> checkout -> server ID -> PDF", not pay_bad, pay_bad)
    t("G3. old client-side certificate registry never called", not net["cert_posts"], net["cert_posts"][:2])

    one = os.path.basename(finals[0])
    # G4. subscriber gets it free via the plan action (no checkout)
    CERTMODE.update(mode="plan", claims=0, name=None)
    c = ctx(signed=True); p = c.new_page(); pass_quiz(p, one); p.wait_for_timeout(800)
    price = p.inner_text("#vbcPrice")
    p.fill("#certName", "Plan Holder")
    try:
        with p.expect_download(timeout=10000) as dl:
            p.click("#certGen")
        okp = dl.value.suggested_filename == "Verbatra_Certificate_Plan_Holder.pdf" and p.evaluate("() => !window.__rzp")
    except Exception as e: okp = False
    t("G4. subscriber: shown free and issued without payment", okp and "Free" in price, price)
    c.close()

    # G5. payment confirmation delayed (402 then paid) still delivers
    CERTMODE.update(mode="slow", claims=0, name=None)
    c = ctx(signed=True); p = c.new_page(); pass_quiz(p, one)
    p.fill("#certName", "Slow Payer")
    try:
        with p.expect_download(timeout=15000) as dl:
            p.click("#certGen")
            p.click("#vbuHere")  # computer: QR box first, then "Pay on this computer"
        oks = dl.value.suggested_filename == "Verbatra_Certificate_Slow_Payer.pdf" and CERTMODE["claims"] >= 2
    except Exception: oks = False
    t("G5. delayed payment confirmation retried and delivered", oks, CERTMODE)
    c.close()

    # G6. signed out: final quiz (badge + certificate) needs sign-in, and comes back to it
    c = ctx(); p = c.new_page(); p.goto(BASE + "/" + one)
    try: p.wait_for_url("**/login.html**", timeout=7000)
    except Exception: pass
    t("G6. signed-out learner sent to sign-in from a quiz and back to it", "/login.html?redirect=%2F" + one.replace(".html","") in p.url, p.url)
    c.close()

    # L. learning: sign-in, progress only when signed in, account sync, reading history
    land = "course-nda-drafting.html"
    c = ctx(); p = c.new_page()
    p.goto(BASE + "/" + land); p.wait_for_timeout(900)
    nud = p.locator("#vbNudge").count() == 1 and "Log in to save your progress" in p.inner_text("#vbNudge")
    bar_hidden = p.evaluate("() => { var w=document.querySelector('.progress-bar-wrap'); return !w || getComputedStyle(w).display=='none'; }")
    p.click("#vbnLater"); p.wait_for_timeout(200); gone = p.locator("#vbNudge").count() == 0
    p.reload(); p.wait_for_timeout(700); once = p.locator("#vbNudge").count() == 0
    t("L1. signed out: sign-in pop-up on course start, progress hidden, dismiss once per session", nud and bar_hidden and gone and once, (nud, bar_hidden, gone, once))
    p.goto(BASE + "/course-nda-drafting-m1.html"); p.wait_for_timeout(700)
    m1 = p.url.endswith("-m1.html") and p.locator("#vbNudge").count() == 1
    bad = []
    for g in ("course-nda-drafting-m2.html", "course-nda-drafting-q1.html", "course-contract-law-essentials-m3.html", "course-contract-law-essentials-q1.html"):
        p.goto(BASE + "/" + g)
        try: p.wait_for_url("**/login.html**", timeout=5000)
        except Exception: pass
        if "/login.html?redirect=%2F" + g.replace(".html","") not in p.url: bad.append((g, p.url))
    t("L2. Module 1 open with pop-up; Module 2+, quizzes need sign-in", m1 and not bad, (m1, bad))
    c.close()
    c = ctx(); c.add_init_script("localStorage.setItem('verbatra_courses', JSON.stringify({'dpdp-compliance':{modules_completed:['module-1'],quizzes:{'quiz-2':{passed:true,best_score:10,attempts:1}}}}));")
    p = c.new_page(); p.goto(BASE + "/courses.html"); p.wait_for_timeout(900)
    txt = p.inner_text("body").upper(); left = p.evaluate("() => localStorage.getItem('verbatra_courses')")
    t("L3. signed out: no 'Completed' shown and leftover progress cleared", "COMPLETED" not in txt and left in (None, "{}"), (left,))
    links = p.locator("#navAccountLink").count() == 1 and "Log in" in p.inner_text("#navAccountLink")
    c.close()
    # signed in: progress from another device shows up; new progress is saved to the account
    LP["row"] = {"courses":{"dpdp-compliance":{"modules_completed":["module-1","module-2"],"quizzes":{"quiz-2":{"passed":True,"best_score":10,"attempts":1}},"completed_at":"2026-12-10T00:00:00Z"}},"blogs_read":[]}
    LP["writes"].clear()
    c = ctx(signed=True); p = c.new_page(); p.goto(BASE + "/courses.html"); p.wait_for_timeout(2500)
    shown = "COMPLETED" in p.inner_text("body").upper()
    acct = p.locator("#navAccountLink").count() == 1 and "My account" in p.inner_text("#navAccountLink")
    t("L4. signed in: progress from the account shows on any device; menu has Log in / My account", shown and acct and links, (shown, acct, links))
    p.goto(BASE + "/course-nda-drafting-m2.html"); p.wait_for_timeout(5600)
    p.evaluate("() => window.scrollTo(0, document.body.scrollHeight)"); p.wait_for_timeout(2500)
    saved = any("module-2" in json.dumps(w.get("courses",{}).get("nda-drafting",{})) for w in LP["writes"])
    t("L5. signed in: module progress saved to the account (learning_progress)", saved, LP["writes"][-1:] )
    blog = sorted(os.path.basename(f) for f in glob.glob(REPO + "/blog-*.html"))[0]
    p.goto(BASE + "/" + blog); p.wait_for_timeout(4500)
    p.evaluate("() => window.scrollTo(0, document.body.scrollHeight)"); p.wait_for_timeout(2500)
    read = any(blog[5:-5] in json.dumps(w.get("blogs_read",[])) for w in LP["writes"])
    t("L6. signed in: blog read recorded to the account", read, blog)
    # account page tabs
    LP["row"] = {"courses":LP["row"]["courses"],"blogs_read":[{"slug":blog[5:-5],"title":"A blog","read_at":"2026-12-12T00:00:00Z"}]}
    p.goto(BASE + "/account.html#learning"); p.wait_for_timeout(3000)
    tabs = p.locator(".tab-btn").count() == 5 and p.is_visible("#tab-learning") and not p.is_visible("#tab-profile")
    courses_ok = "COMPLETED" in p.inner_text("#courseList").upper() and "DPDP" in p.inner_text("#courseList")
    p.click("#tb-profile"); p.wait_for_timeout(300)
    prof = p.input_value("#pf_full_name") == "Anusha Ajith" and p.input_value("#pf_email") == "qa@verbatra.com"
    p.fill("#pf_city", "Gurugram"); p.fill("#pf_phone", "abc"); p.click("#pfSave"); p.wait_for_timeout(300)
    phone_err = "valid phone" in p.inner_text("#pfMsg")
    p.fill("#pf_phone", "+91 98100 00000"); p.click("#pfSave"); p.wait_for_timeout(1200)
    pw_ = LP["profile_writes"][-1] if LP["profile_writes"] else {}
    saved_p = pw_.get("city") == "Gurugram" and pw_.get("phone") == "+91 98100 00000" and "id" not in pw_
    p.click("#tb-certificates"); p.wait_for_timeout(300)
    try:
        with p.expect_download(timeout=6000) as dl:
            p.click("#badgeList button[data-bact=\"dl\"]")
        badge = dl.value.suggested_filename.startswith("Verbatra_Badge_DPDP")
    except Exception: badge = False
    p.click("#tb-reading"); p.wait_for_timeout(300)
    blogs_ok = "Read on" in p.inner_text("#blogList")
    t("L7. account: 5 tabs, courses, profile save + phone check, badge download, blogs read",
      tabs and courses_ok and prof and phone_err and saved_p and badge and blogs_ok, (tabs, courses_ok, prof, phone_err, saved_p, badge, blogs_ok))
    c.close()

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
