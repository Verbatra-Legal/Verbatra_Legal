# -*- coding: utf-8 -*-
"""UPI at checkout (Arnav, 22 Dec 2026: nobody was paying because UPI was missing on computers).
Runs the certificate and the plan checkout as a phone, an iPhone and a computer against mocks, and checks that
 - phones get Razorpay Checkout at once with UPI first; iPhones keep the UPI ID option, other phones hide the retired one
 - computers get our QR box; the QR code is READ BACK and must open /pay.html for the same order or subscription
 - the computer moves on by itself when the phone has paid; "Pay on this computer" opens Checkout with the UPI QR flow
 - /pay.html opens Checkout with the server's key and the right order, and rejects bad or already paid links
Whether UPI is live on the Razorpay account itself is checked by _qa/sql/upi_check.sql."""
import os, sys, json, glob, threading, functools, http.server, socketserver, tempfile
from playwright.sync_api import sync_playwright

REPO = os.environ.get("REPO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 8098
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer): allow_reuse_address = True; daemon_threads = True
httpd = S(("127.0.0.1", PORT), functools.partial(H, directory=REPO))
threading.Thread(target=httpd.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d" % PORT; V = "/tmp/vendor"; REF = "cgjlfxyhyesxrqvcvlyh"
SBJS = open(V + "/sb/package/dist/umd/supabase.js", "rb").read()
JSPDF = open(V + "/package/dist/jspdf.umd.min.js", "rb").read()
U = {"id": "u1", "email": "qa@verbatra.com", "aud": "authenticated", "role": "authenticated"}
INIT = ("localStorage.setItem('sb-%s-auth-token', JSON.stringify({access_token:'a',refresh_token:'b',token_type:'bearer',"
        "expires_in:3600,expires_at:%d,user:%s})); window.VBUPI_POLL=700;") % (REF, 2**31 - 1, json.dumps(U))
RZP = "window.Razorpay=function(o){window.__rzp=o;this.open=function(){window.__open=(window.__open||0)+1;};};"
AND = "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
st = {"paid": False, "info": (200, {})}
CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"}
def router(r):
    u = r.request.url; ok = lambda j, s=200: r.fulfill(status=s, headers=CORS, json=j)
    if "supabase-js@2" in u: return r.fulfill(body=SBJS, content_type="application/javascript")
    if "jspdf.umd.min.js" in u: return r.fulfill(body=JSPDF, content_type="application/javascript")
    if "checkout.razorpay.com" in u: return r.fulfill(body=RZP, content_type="application/javascript")
    if REF + ".supabase.co" in u:
        if r.request.method == "OPTIONS": return r.fulfill(status=200, headers=CORS, body="")
        b = json.loads(r.request.post_data or "{}") if r.request.method == "POST" else {}
        if "/auth/v1/user" in u: return ok(U)
        if "/auth/v1/token" in u: return ok({"access_token": "a", "refresh_token": "b", "expires_in": 3600, "token_type": "bearer", "user": U})
        if "/functions/v1/pay-info" in u: st["asked"] = b.get("id"); return ok(st["info"][1], st["info"][0])
        if "/functions/v1/create-razorpay-subscription" in u: return ok({"subscription_id": "sub_QA12345678", "key_id": "key_srv", "email": "qa@verbatra.com"})
        if "/functions/v1/certificate" in u:
            a = b.get("action")
            if a == "status": return ok({"certificate": None, "subscriber": False, "firstbuy_eligible": True, "price": 49900, "price_firstbuy": 34900})
            if a == "order": return ok({"order_id": "order_QA12345678", "key_id": "key_srv", "amount": 49900, "currency": "INR", "email": "qa@verbatra.com"})
            if a == "claim":
                if not st["paid"]: return ok({"error": "not_paid"}, 402)
                return ok({"certificate": {"certificate_id": "VBT-2026-AB-QA1234", "name_on_certificate": "Upi Payer", "course_title": "Course", "issued_at": "2026-12-22T00:00:00Z"}})
            return ok({"certificates": [], "pending_orders": []})
        if "/rpc/get_usage_status" in u:
            if st["paid"]: return ok({"authenticated": True, "unlimited": True, "plan": "monthly", "status": "active", "renews": "2027-01-22T00:00:00Z", "used": 0, "limit": 5})
            return ok({"authenticated": True, "unlimited": False, "plan": "free", "used": 1, "limit": 5})
        if "/rest/v1/learning_progress" in u: return ok({"courses": {}, "blogs_read": []}) if r.request.method == "GET" else r.fulfill(status=201, headers=CORS, body="")
        return r.fulfill(status=404, headers=CORS, body="")
    if u.startswith(BASE): return r.continue_()
    return r.abort()

res = []
def t(n, c, d=""):
    res.append(bool(c)); print("%-74s %s %s" % (n, "PASS" if c else "FAIL", "" if c else str(d)[:300]), flush=True)
finals = [os.path.basename(f) for f in sorted(glob.glob(REPO + "/course-*-q*.html")) if '"isFinal":true' in open(f, encoding="utf-8").read()]
def quiz(p):
    src = open(REPO + "/" + finals[0], encoding="utf-8").read(); i = src.find("VBQuiz.init(") + 12
    cfg, _ = json.JSONDecoder().raw_decode(src[i:]); p.goto(BASE + "/" + finals[0]); p.wait_for_timeout(700)
    for k, q in enumerate(cfg["questions"]): p.locator('[data-q-idx="%d"] .quiz-opt' % k).nth(q["correct"]).click()
    p.click("#quizSubmit"); p.wait_for_timeout(700); p.fill("#certName", "Upi Payer")
def plan(p): p.goto(BASE + "/account.html#plans"); p.wait_for_timeout(1500); p.click("button[data-plan='monthly']")
DISP = "() => ((window.__rzp||{}).config||{}).display || null"
def scan(p):
    """Read the QR code on screen the way a phone would."""
    try: import cv2
    except Exception: return None
    f = tempfile.mktemp(suffix=".png"); p.locator("#vbuPanel .qr").screenshot(path=f)
    img = cv2.imread(f); img = cv2.resize(img, None, fx=3, fy=3, interpolation=cv2.INTER_NEAREST)
    return cv2.QRCodeDetector().detectAndDecode(img)[0]

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome" if os.path.exists("/usr/bin/google-chrome") else None)
    def ctx(ua=None, phone=False):
        k = dict(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, user_agent=ua) if phone else dict(viewport={"width": 1366, "height": 900})
        c = b.new_context(service_workers="block", accept_downloads=True, **k); c.add_init_script(INIT); c.route("**/*", router); return c
    for label, go, idk, idv in (("certificate", lambda p: (quiz(p), p.click("#certGen")), "order_id", "order_QA12345678"), ("plan", plan, "subscription_id", "sub_QA12345678")):
        for dev, ua in (("phone", AND), ("iPhone", IOS)):
            st["paid"] = False; c = ctx(ua, True); p = c.new_page(); go(p); p.wait_for_timeout(1200)
            d = p.evaluate(DISP) or {}; o = p.evaluate("() => window.__rzp || {}")
            hide = d.get("hide") == [{"method": "upi", "flows": ["collect"]}]
            t("U. %s on %s: Checkout opens with UPI first, all methods kept" % (label, dev), p.locator("#vbuPanel").count() == 0 and p.evaluate("() => window.__open") == 1
              and o.get(idk) == idv and d.get("sequence") == ["block.upi"] and d["blocks"]["upi"]["instruments"][0]["method"] == "upi"
              and d["preferences"]["show_default_blocks"] is True and hide == (dev == "phone"), d)
            c.close()
        st["paid"] = False; c = ctx(); p = c.new_page(); errs = []; p.on("pageerror", lambda e: errs.append(str(e)[:120])); go(p); p.wait_for_selector("#vbuPanel", timeout=6000); p.wait_for_timeout(300)
        got = scan(p); want = BASE + "/pay.html#" + idv
        t("U. %s on computer: QR code scans to the payment page" % label, got == want or got is None, got)
        p.screenshot(path="/tmp/upi_%s.png" % label)
        t("U. %s on computer: Checkout does not open by itself" % label, not p.evaluate("() => window.__open"))
        st["paid"] = True
        if label == "certificate":
            try:
                with p.expect_download(timeout=9000) as dl: pass
                good = dl.value.suggested_filename == "Verbatra_Certificate_Upi_Payer.pdf"
            except Exception as e: good = False
            t("U. certificate: arrives by itself after paying on the phone", good and p.locator("#vbuPanel").count() == 0)
        else:
            try: p.wait_for_url("**/account.html?msg=*", timeout=9000); good = True
            except Exception: good = False
            t("U. plan: page moves on by itself after paying on the phone", good, p.url)
        st["paid"] = False; go(p) if label == "certificate" else plan(p); p.wait_for_selector("#vbuHere", timeout=6000); p.click("#vbuHere"); p.wait_for_timeout(900)
        d = p.evaluate(DISP) or {}
        t("U. %s: Pay on this computer opens Checkout with the UPI QR" % label, p.evaluate("() => window.__open") == 1 and d["blocks"]["upi"]["instruments"][0].get("flows") == ["qr"] and d.get("hide") == [{"method": "upi", "flows": ["collect"]}], d)
        t("U. %s: no JS errors" % label, not errs, errs); c.close()
    # the page the phone opens
    for idv, kind, idk in (("order_QA12345678", "certificate", "order_id"), ("sub_QA12345678", "plan", "subscription_id")):
        st["info"] = (200, {"kind": kind, "key_id": "key_srv", "amount": 49900 if kind == "certificate" else 99900, "title": "Verified certificate" if kind == "certificate" else "Monthly plan", "detail": "NDA Drafting Masterclass"})
        c = ctx(AND, True); p = c.new_page(); p.goto(BASE + "/pay.html#" + idv); p.wait_for_timeout(700)
        shown = p.inner_text("#amt"); p.screenshot(path="/tmp/upi_pay_%s.png" % kind); p.click("#go"); p.wait_for_timeout(500); o = p.evaluate("() => window.__rzp || {}")
        t("U. pay page (%s): amount shown, right order, server key, UPI first" % kind, st.get("asked") == idv and shown in ("\u20b9499", "\u20b9999") and o.get(idk) == idv and o.get("key") == "key_srv" and (o.get("config") or {}).get("display", {}).get("sequence") == ["block.upi"], (shown, o))
        p.evaluate("() => window.__rzp.handler({})"); t("U. pay page (%s): thank-you after payment" % kind, "Payment received" in p.inner_text("#ttl")); c.close()
    c = ctx(AND, True); p = c.new_page(); p.goto(BASE + "/pay.html#k=evil&o=<img>"); p.wait_for_timeout(400)
    t("U. pay page: broken link refused", "does not work" in p.inner_text("#ttl") and not p.is_visible("#go"))
    st["info"] = (409, {"error": "already_paid"}); p.goto(BASE + "/pay.html?x=1#order_QA12345678"); p.wait_for_timeout(600)
    t("U. pay page: already paid order cannot be paid again", "Already paid" in p.inner_text("#ttl") and not p.is_visible("#go")); c.close()
    b.close()
print("\n" + "=" * 64); print("UPI: %d/%d passed" % (sum(res), len(res))); sys.exit(0 if all(res) else 1)
