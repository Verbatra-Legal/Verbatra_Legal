# -*- coding: utf-8 -*-
"""Invite offer in a browser, server mocked: link is remembered through sign-in, join is sent once, card, two questions,
certificate on us (never opens a payment), and normal payment when there is no reward or the invite server is down."""
import os, sys, re, json, time, base64, threading, functools, http.server
from playwright.sync_api import sync_playwright
REPO = os.environ.get("REPO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOT = os.environ.get("SHOT")
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=REPO)); threading.Thread(target=srv.serve_forever, daemon=True).start()
B = "http://127.0.0.1:%d" % srv.server_port
SB = open("/tmp/vendor/sb/package/dist/umd/supabase.js", "rb").read(); PDF = open("/tmp/vendor/package/dist/jspdf.umd.min.js", "rb").read()
b64 = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")
EXP = int(time.time()) + 3600; UID = "11111111-1111-1111-1111-111111111111"
def session(new):
    u = {"id": UID, "aud": "authenticated", "email": "qa@verbatra.com", "created_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() - (60 if new else 40 * 86400)))}
    return u, {"access_token": b64({"alg": "HS256"}) + "." + b64({"sub": UID, "exp": EXP}) + ".x", "token_type": "bearer", "expires_in": 3600, "expires_at": EXP, "refresh_token": "r", "user": u}
bad = []; n = 0
def t(name, ok, d=""):
    global n; n += 1; print("%-74s %s %s" % (name, "PASS" if ok else "FAIL", "" if ok else str(d)[:300]))
    if not ok: bad.append(name)
def ctx(b, new=True, signed=True, me=None, down=False, **k):
    st = {"ref": [], "cert": [], "me": me or {"code": "ABCD234", "open": True, "available": [], "referrer_earned": False, "joined": 0, "qualified": 0, "asked": False, "news": None}, "err": []}
    u, s = session(new); c = b.new_context(service_workers="block", accept_downloads=True, **k)
    if signed: c.add_init_script("if(!localStorage.getItem('sb-cgjlfxyhyesxrqvcvlyh-auth-token'))localStorage.setItem('sb-cgjlfxyhyesxrqvcvlyh-auth-token',%s)" % json.dumps(json.dumps(s)))
    def router(r):
        x = r.request.url; h = {"access-control-allow-origin": "*", "access-control-allow-headers": "*"}
        if "supabase-js@2" in x: return r.fulfill(body=SB, content_type="application/javascript")
        if "jspdf.umd" in x: return r.fulfill(body=PDF, content_type="application/javascript")
        if "supabase.co" in x:
            if r.request.method == "OPTIONS": return r.fulfill(status=200, headers=h, body="")
            body = json.loads(r.request.post_data or "{}") if r.request.method == "POST" else {}
            if "/functions/v1/referral" in x:
                if down: return r.fulfill(status=500, headers=h, json={"error": "server_error"})
                st["ref"].append(body); a = body.get("action")
                if a == "redeem": return r.fulfill(headers=h, json={"certificate": {"certificate_id": "VBT-2026-ND-QA2222", "name_on_certificate": body["name"], "course_title": "NDA Drafting Masterclass", "issued_at": "2026-12-31T00:00:00Z"}})
                if a == "news": st["me"]["news"] = body["yes"]; return r.fulfill(headers=h, json={"ok": True})
                if a == "answer": return r.fulfill(headers=h, json={"ok": True})
                return r.fulfill(headers=h, json=st["me"])
            if "/functions/v1/certificate" in x:
                st["cert"].append(body.get("action"))
                if body.get("action") == "status": return r.fulfill(headers=h, json={"certificate": None, "subscriber": False, "firstbuy_eligible": True})
                if body.get("action") == "order": return r.fulfill(status=400, headers=h, json={"error": "coupon_invalid"})
                return r.fulfill(headers=h, json={"certificates": [], "pending_orders": []})
            if "/auth/v1/user" in x: return r.fulfill(headers=h, json=u)
            if "learning_progress" in x: return r.fulfill(headers=h, json={"courses": {}, "blogs_read": []}) if r.request.method == "GET" else r.fulfill(status=201, headers=h, body="")
            return r.fulfill(status=404, headers=h, body="")
        return r.continue_() if x.startswith(B) else r.abort()
    c.route("**/*", router); p = c.new_page(); p.on("pageerror", lambda e: st["err"].append(str(e))); return c, p, st
def quiz(p, name):
    p.goto(B + "/" + name); p.wait_for_timeout(700); s = open(os.path.join(REPO, name), encoding="utf-8").read()
    q = json.JSONDecoder().raw_decode(s[s.index("VBQuiz.init(") + 12:])[0]["questions"]
    for i, x in enumerate(q): p.locator('[data-q-idx="%d"] .quiz-opt' % i).nth(x["correct"]).click()
    p.click("#quizSubmit"); p.wait_for_timeout(2500)
def shot(p, q, name):
    if SHOT: p.locator(q).first.scroll_into_view_if_needed(); p.wait_for_timeout(500); p.screenshot(path=os.path.join(SHOT, name))
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); PH = {"viewport": {"width": 390, "height": 844}}
    c, p, st = ctx(b, signed=False, **PH); p.goto(B + "/courses.html?ref=abcd234&from=amity-law"); p.wait_for_timeout(900)
    t("1. signed out: the invited visitor sees the invitation", p.locator(".vbr").count() == 1 and "invited" in p.inner_text(".vbr"))
    t("1. link and group name remembered for after sign-in", json.loads(p.evaluate("localStorage.getItem('vb_ref')")) == {"c": "ABCD234", "t": "amity-law"})
    shot(p, ".vbr", "a.png"); _, s = session(True)
    p.evaluate("s=>localStorage.setItem('sb-cgjlfxyhyesxrqvcvlyh-auth-token',s)", json.dumps(s)); p.goto(B + "/courses.html"); p.wait_for_timeout(1800)
    a = [x["action"] for x in st["ref"]]; t("2. after sign-in: join and group name sent once, then forgotten", a.count("join") == 1 and {"action": "answer", "tag": "amity-law"} in st["ref"] and p.evaluate("localStorage.getItem('vb_ref')") is None, st["ref"])
    href = p.get_attribute(".vbr a.b.p", "href"); t("3. weekly email is asked, never assumed", p.locator(".vbr-n [data-n='1']").count() == 1 and not any(x["action"] == "news" for x in st["ref"]))
    t("3. WhatsApp button carries the learner's own link", href.startswith("https://wa.me/?text=") and "ref%3DABCD234" in href, href)
    t("3. no sideways scroll on a phone", p.evaluate("document.documentElement.scrollWidth-innerWidth") <= 0); shot(p, ".vbr", "b.png"); t("3. no script errors", not st["err"], st["err"]); c.close()
    c, p, st = ctx(b, new=False, **PH); p.goto(B + "/courses.html?ref=ZZZZ999"); p.wait_for_timeout(1800); t("4. an existing learner is not sent as a new friend", not any(x["action"] == "join" for x in st["ref"]), st["ref"]); c.close()
    c, p, st = ctx(b, **PH); quiz(p, "course-nda-drafting-q1.html"); t("5. invite card and two questions after a passed quiz", p.locator(".vbr").count() == 2, p.locator(".vbr").count())
    shot(p, "#vbrCol", "c.png"); p.fill("#vbrCol", "Amity Law School"); p.click("[data-s=whatsapp]"); p.click("[data-send]"); p.wait_for_timeout(500)
    t("5. answers sent, thank-you shown", {"action": "answer", "college": "Amity Law School", "source": "whatsapp"} in st["ref"] and p.get_by_text("Thank you. That helps.").count() == 1, st["ref"]); t("5. no script errors", not st["err"], st["err"]); c.close()
    R = {"code": "ABCD234", "open": True, "available": [{"role": "friend", "expires_at": "2027-02-28T00:00:00Z"}], "referrer_earned": False, "joined": 1, "qualified": 0, "asked": True}
    c, p, st = ctx(b, me=R, **PH); quiz(p, "course-nda-drafting-q2.html"); p.wait_for_timeout(1500)
    t("6. certificate shown as on us", "On us" in p.inner_text("#vbcPrice"), p.inner_text("#vbcPrice")); t("6. questions not asked twice", p.locator("#vbrCol").count() == 0); shot(p, "#vbcPro", "d.png")
    p.fill("#certName", "Asha Rao"); p.click("#certGen"); p.wait_for_timeout(2500)
    t("6. certificate issued by the invite server, no payment order", any(x["action"] == "redeem" and x["course_id"] == "nda-drafting" for x in st["ref"]) and "order" not in st["cert"] and "VBT-2026-ND-QA2222" in p.inner_text("#vbcMsg"), (st["ref"], st["cert"])); t("6. no script errors", not st["err"], st["err"]); c.close()
    for lab, kw in (("no reward", {}), ("invite server down", {"down": True})):
        c, p, st = ctx(b, **PH, **kw); quiz(p, "course-nda-drafting-q2.html"); p.fill("#certName", "Asha Rao"); p.click("#certGen"); p.wait_for_timeout(2500)
        t("7. %s: normal price and payment" % lab, "499" in p.inner_text("#vbcPrice") and "order" in st["cert"], st["cert"]); c.close()
    c, p, st = ctx(b, **PH); p.goto(B + "/courses.html"); p.wait_for_timeout(1800); shot(p, ".vbr-n", "f.png"); p.click(".vbr-n [data-n='1']"); p.wait_for_timeout(500)
    t("10. weekly email: Yes is saved and confirmed", {"action": "news", "yes": True} in st["ref"] and "on the list" in p.inner_text(".vbr-n"), st["ref"])
    p.goto(B + "/courses.html"); p.wait_for_timeout(1800); t("10. not asked again after an answer", p.locator(".vbr-n").count() == 0)
    p.goto(B + "/account.html#profile"); p.wait_for_timeout(2200); shot(p, ".vbr-n", "g.png"); p.click(".vbr-n [data-n='0']"); p.wait_for_timeout(500)
    t("10. My Account can stop it", st["ref"][-1] == {"action": "news", "yes": False} and "by email" in p.inner_text(".vbr-n"), st["ref"][-1]); t("10. no script errors", not st["err"], st["err"]); c.close()
    c, p, st = ctx(b, me=dict(R, open=False, available=[]), **PH); p.goto(B + "/courses.html"); p.wait_for_timeout(1800); t("8. offer closed: no invite card", p.locator(".vbr").count() == 0); c.close()
    c, p, st = ctx(b, me=R, viewport={"width": 1366, "height": 900}); p.goto(B + "/account.html#learning"); p.wait_for_timeout(2200); t("9. My Account shows the card", p.locator("#tab-learning .vbr").is_visible()); shot(p, "#tab-learning .vbr", "e.png"); t("9. no script errors", not st["err"], st["err"]); c.close(); b.close()
print("INVITES: %d/%d passed" % (n - len(bad), n)); sys.exit(1 if bad else 0)
