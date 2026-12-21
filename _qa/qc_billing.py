# -*- coding: utf-8 -*-
"""Billing QC. Runs the site with BILLING_LIVE forced ON (served copy only; the repo file
is untouched) against mocked Supabase RPCs, Edge Functions and Razorpay Checkout:
free-plan counter, 6th export blocked with upgrade box, subscriber unlimited, account page
plans, checkout opening, coupon errors, cancel flow, pricing page note. Also checks that
with the switch OFF (the repo as committed) exports are never blocked."""
import os, sys, json, threading, functools, http.server, socketserver, re
from playwright.sync_api import sync_playwright

REPO = os.environ.get("REPO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 8094
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer): allow_reuse_address = True; daemon_threads = True
httpd = S(("127.0.0.1", PORT), functools.partial(H, directory=REPO))
threading.Thread(target=httpd.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d" % PORT
V = "/tmp/vendor"
SBJS = open(V + "/sb/package/dist/umd/supabase.js", "rb").read()
AUTH = open(os.path.join(REPO, "verbatra-auth.js"), encoding="utf-8").read()
AUTH_ON = AUTH.replace("var BILLING_LIVE = false;", "var BILLING_LIVE = true;")
AUTH_OFF = AUTH.replace("var BILLING_LIVE = true;", "var BILLING_LIVE = false;")
REF = "cgjlfxyhyesxrqvcvlyh"
SIGNED = ("localStorage.setItem('sb-%s-auth-token', JSON.stringify({access_token:'a',refresh_token:'b',token_type:'bearer',"
          "expires_in:3600,expires_at:%d,user:{id:'u1',email:'qa@verbatra.com',aud:'authenticated',role:'authenticated'}}));"
          "window.__printed=0; window.print=function(){window.__printed++;};") % (REF, 2**31 - 1)
RZP = "window.Razorpay=function(o){window.__rzp=o;this.open=function(){window.__rzpOpened=true;};};"

state = {"used": 0, "plan": "free", "fn_calls": [], "fn_reply": None}
def router(route):
    u = route.request.url; m = route.request.method
    cors = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"}
    if "supabase-js@2" in u: return route.fulfill(body=SBJS, content_type="application/javascript")
    if u.endswith("/verbatra-auth.js"): return route.fulfill(body=(AUTH_ON if state.get("live", True) else AUTH_OFF), content_type="application/javascript")
    if "checkout.razorpay.com" in u: return route.fulfill(body=RZP, content_type="application/javascript")
    if "script.google.com" in u: return route.fulfill(status=200, body="ok")
    if REF + ".supabase.co" in u:
        if m == "OPTIONS": return route.fulfill(status=200, headers=cors, body="")
        if "/rpc/consume_credit" in u:
            if state["plan"] != "free": return route.fulfill(status=200, headers=cors, json={"allowed": True, "unlimited": True, "plan": state["plan"]})
            if state["used"] >= 5: return route.fulfill(status=200, headers=cors, json={"allowed": False, "reason": "limit_reached", "used": 5, "limit": 5})
            state["used"] += 1
            return route.fulfill(status=200, headers=cors, json={"allowed": True, "unlimited": False, "used": state["used"], "limit": 5})
        if "/rpc/get_usage_status" in u:
            if state["plan"] != "free":
                return route.fulfill(status=200, headers=cors, json={"authenticated": True, "unlimited": True, "plan": state["plan"], "status": state.get("status", "active"), "renews": "2027-01-12T00:00:00Z", "used": 0, "limit": 5})
            return route.fulfill(status=200, headers=cors, json={"authenticated": True, "unlimited": False, "plan": "free", "used": state["used"], "limit": 5})
        if "/functions/v1/" in u:
            name = u.split("/functions/v1/")[1].split("?")[0]
            state["fn_calls"].append((name, route.request.post_data))
            st, body = state["fn_reply"] or (200, {})
            return route.fulfill(status=st, headers=cors, json=body)
        if "/auth/v1/user" in u: return route.fulfill(status=200, headers=cors, json={"id": "u1", "email": "qa@verbatra.com", "aud": "authenticated", "role": "authenticated"})
        if "/auth/v1/token" in u: return route.fulfill(status=200, headers=cors, json={"access_token": "a", "refresh_token": "b", "expires_in": 3600, "token_type": "bearer", "user": {"id": "u1", "email": "qa@verbatra.com"}})
        return route.fulfill(status=404, headers=cors, body="")
    if u.startswith(BASE): return route.continue_()
    return route.abort()

results = []
def t(name, cond, detail=""):
    results.append((name, bool(cond)))
    print("%-58s %s %s" % (name, "PASS" if cond else "FAIL", "" if cond else str(detail)[:200]))

def fill_lead(p):
    p.wait_for_selector("#leadModal.show", timeout=4000)
    p.fill('#leadForm input[name="name"]', "QA Bot"); p.fill('#leadForm input[name="email"]', "qa@verbatra.com")
    p.fill('#leadForm input[name="phone"]', "+91 98765 43210")
    for nm in ("designation", "org", "industry"):
        el = p.locator('#leadForm [name="%s"]' % nm)
        if el.evaluate("e => e.tagName") == "SELECT": el.select_option(index=1)
        else: el.fill("QA")
    p.check('#leadForm input[name="dpConsent"]')

def export_word(p):
    p.click("#wordBtn"); fill_lead(p)
    try:
        with p.expect_download(timeout=3500) as dl:
            p.click("#leadSubmit")
        return dl.value is not None
    except Exception:
        return False

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-dev-shm-usage"])
    def ctx():
        c = b.new_context(accept_downloads=True, viewport={"width": 1366, "height": 900})
        c.route("**/*", router); c.add_init_script(SIGNED); return c

    # B1. free plan: 5 exports allowed, 6th blocked
    state.update(used=0, plan="free", live=True)
    c = ctx(); p = c.new_page(); errs = []
    p.on("pageerror", lambda ex: errs.append(str(ex)[:120]))
    p.goto(BASE + "/nda.html"); p.wait_for_timeout(1200)
    t("B0. billing switch ON in served copy", p.evaluate("() => window.VBAuth && window.VBAuth.billingLive") is True)
    oks = [export_word(p) for _ in range(5)]
    t("B1. 5 free exports download", all(oks), oks)
    p.wait_for_timeout(300)
    toast = p.evaluate("() => (document.querySelector('.vbb-toast')||{}).textContent || ''")
    t("B2. counter toast after export", "free credit" in toast.lower(), toast)
    sixth = export_word(p)
    p.wait_for_timeout(500)
    t("B3. 6th export blocked (no download)", sixth is False)
    t("B4. upgrade box shown with plans link", p.locator("#vbbUpgrade a[href='/account.html#plans']").count() == 1)
    p.click("#vbbClose"); p.wait_for_timeout(200)
    t("B5. upgrade box closes", p.locator("#vbbUpgrade").count() == 0)
    p.click("#printBtn"); fill_lead(p); p.click("#leadSubmit"); p.wait_for_timeout(600)
    t("B6. PDF also blocked at limit", p.evaluate("() => window.__printed") == 0)
    t("B7. no JS errors on tool with billing on", not errs, errs)
    c.close()

    # B8. subscriber: unlimited
    state.update(plan="monthly")
    c = ctx(); p = c.new_page(); p.goto(BASE + "/msa.html"); p.wait_for_timeout(1200)
    t("B8. subscriber exports beyond limit", all(export_word(p) for _ in range(3)))
    c.close()

    # B9. account page, free plan: usage + plans + checkout + coupon error
    state.update(plan="free", used=2, fn_calls=[])
    c = ctx(); p = c.new_page(); errs = []
    p.on("pageerror", lambda ex: errs.append(str(ex)[:120]))
    p.goto(BASE + "/account.html#plans"); p.wait_for_timeout(1500)
    t("B9. account shows usage 3 of 5 left", "3 of 5 free credits left" in p.inner_text("#billHead"), p.inner_text("#billHead"))
    t("B10. plans visible on free plan", p.is_visible("#plans") and p.locator("#plansGrid button").count() == 4)
    state["fn_reply"] = (400, {"error": "coupon_used"})
    p.fill("#couponInput", "firstbuy"); p.click("button[data-plan='quarterly']"); p.wait_for_timeout(1200)
    t("B11. coupon error explained", "first-ever subscription" in p.inner_text("#planErr"), p.inner_text("#planErr"))
    call = state["fn_calls"][-1] if state["fn_calls"] else ("", "{}")
    body = json.loads(call[1] or "{}")
    t("B12. create function called with plan + uppercased coupon", call[0] == "create-razorpay-subscription" and body.get("plan") == "quarterly" and body.get("coupon") == "FIRSTBUY", call)
    state["fn_reply"] = (200, {"subscription_id": "sub_QA123", "key_id": "rzp_key_from_server", "email": "qa@verbatra.com"})
    p.fill("#couponInput", ""); p.click("button[data-plan='annual']"); p.click("#vbuHere"); p.wait_for_timeout(1500)
    rz = p.evaluate("() => window.__rzp ? {sid: window.__rzp.subscription_id, key: window.__rzp.key, email: (window.__rzp.prefill||{}).email, opened: !!window.__rzpOpened} : null")
    t("B13. Razorpay checkout opens with subscription", rz and rz["sid"] == "sub_QA123" and rz["opened"] and rz["key"] == "rzp_key_from_server", rz)
    t("B14. no JS errors on account page", not errs, errs)
    c.close()

    # B15. account page, subscriber: cancel flow
    state.update(plan="half_yearly", status="active", fn_calls=[])
    state["fn_reply"] = (200, {"cancelled_at_cycle_end": True, "access_until": "2027-01-12T00:00:00Z"})
    c = ctx(); p = c.new_page()
    p.on("dialog", lambda d: d.accept())
    p.goto(BASE + "/account.html#plan"); p.wait_for_timeout(1500)
    t("B15. subscriber sees plan and renewal", "6-month plan" in p.inner_text("#billPill").lower() and "Renews" in p.inner_text("#billSub"))
    t("B16. plans hidden for subscriber", not p.is_visible("#plans"))
    p.click("#cancelBtn"); p.wait_for_timeout(1200)
    t("B17. cancel keeps access till cycle end", "stays active until" in p.inner_text("#cancelMsg") and state["fn_calls"] and state["fn_calls"][-1][0] == "cancel-razorpay-subscription", p.inner_text("#cancelMsg"))
    c.close()

    # B18. pricing page note hidden when live, shown when off
    c = ctx(); p = c.new_page(); p.goto(BASE + "/pricing.html"); p.wait_for_timeout(800)
    t("B18. pricing: 'coming soon' note hidden when live", p.locator("#billingNote").count() == 0)
    c.close()
    state["live"] = False
    c = ctx(); p = c.new_page(); p.goto(BASE + "/pricing.html"); p.wait_for_timeout(800)
    t("B19. pricing: no old complimentary note in the page", "complimentary" not in p.content().lower())
    # B20. switch OFF: never blocked even past 5
    state.update(plan="free", used=5)
    p.goto(BASE + "/nda.html"); p.wait_for_timeout(1200)
    t("B20. switch off: exports never blocked", all(export_word(p) for _ in range(2)))
    c.close()
    b.close()

fails = [n for n, ok in results if not ok]
print("\n" + "=" * 64)
print("BILLING: %d/%d passed" % (len(results) - len(fails), len(results)))
sys.exit(1 if fails else 0)
