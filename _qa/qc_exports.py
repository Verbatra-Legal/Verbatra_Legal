# -*- coding: utf-8 -*-
"""Export QC: every document generator produces a Word download and a print/PDF,
the lead form posts to the lead endpoint, the signed-in email is pre-filled,
and the Contract Risk Review scans an uploaded contract and exports Word + PDF."""
import os, sys, json, glob, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright

REPO = os.environ.get("REPO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 8093
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer): allow_reuse_address = True; daemon_threads = True
httpd = S(("127.0.0.1", PORT), functools.partial(H, directory=REPO))
threading.Thread(target=httpd.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d" % PORT
V = "/tmp/vendor"
LIBS = {
    "supabase-js@2": V + "/sb/package/dist/umd/supabase.js",
    "jspdf.umd.min.js": V + "/package/dist/jspdf.umd.min.js",
    "jspdf.plugin.autotable": V + "/at/package/dist/jspdf.plugin.autotable.min.js",
    "chart.umd": V + "/ch/package/dist/chart.umd.js",
}
LIBS = {k: open(p, "rb").read() for k, p in LIBS.items() if os.path.exists(p)}
AUTH_OFF = open(os.path.join(REPO, "verbatra-auth.js"), encoding="utf-8").read().replace("var BILLING_LIVE = true;", "var BILLING_LIVE = false;")
leads = []
def router(r):
    u = r.request.url
    if u.endswith("/verbatra-auth.js"): return r.fulfill(body=AUTH_OFF, content_type="application/javascript")
    for k, body in LIBS.items():
        if k in u: return r.fulfill(body=body, content_type="application/javascript")
    if "script.google.com" in u:
        leads.append(u); return r.fulfill(status=200, body="ok")
    if u.startswith(BASE): return r.continue_()
    return r.abort()
SIGNED = ("localStorage.setItem('sb-cgjlfxyhyesxrqvcvlyh-auth-token', JSON.stringify({access_token:'a',refresh_token:'b',"
          "expires_at:%d,user:{email:'qa@verbatra.com'}}));"
          "window.__printed=0; window.print=function(){window.__printed++;};") % (2**31 - 1)
GENS = "consultancy dpa employment legal-notice legal-warning msa nda playbook poa rent saledeed section-138-notice trademark-cease-desist".split()
MARK = "QAMARK Acme & Sons"

results = []

def PICK_TYPE(p):
    """Playbook Creator builds nothing until a contract type is ticked: tick the first one."""
    p.evaluate("""() => { const b = document.querySelector('#ctypeList input[type=checkbox]');
        if (b && !b.checked) { b.checked = true; b.dispatchEvent(new Event('change', {bubbles:true})); } }""")
    p.wait_for_timeout(200)

def t(name, cond, detail=""):
    results.append((name, bool(cond)))
    print("%-58s %s %s" % (name, "PASS" if cond else "FAIL", "" if cond else str(detail)[:200]))

def fill_lead(p):
    p.wait_for_selector("#leadModal.show", timeout=4000)
    pre = p.input_value('#leadForm input[name="email"]')
    p.fill('#leadForm input[name="name"]', "QA Bot")
    p.fill('#leadForm input[name="email"]', "qa@verbatra.com")
    p.fill('#leadForm input[name="phone"]', "+91 98765 43210")
    for nm in ("designation", "org"):
        el = p.locator('#leadForm [name="%s"]' % nm)
        if el.evaluate("e => e.tagName") == "SELECT": el.select_option(index=1)
        else: el.fill("QA")
    ind = p.locator('#leadForm [name="industry"]')
    if ind.evaluate("e => e.tagName") == "SELECT": ind.select_option(index=1)
    else: ind.fill("Legal")
    p.check('#leadForm input[name="dpConsent"]')
    return pre

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-dev-shm-usage"])
    c = b.new_context(accept_downloads=True, viewport={"width": 1366, "height": 900})
    c.route("**/*", router); c.add_init_script(SIGNED)
    bad_word, bad_pdf, bad_lead, bad_pre, errs = [], [], [], [], {}
    for g in GENS:
        p = c.new_page(); e = []
        p.on("pageerror", lambda ex, e=e: e.append(str(ex)[:100]))
        p.goto(BASE + "/%s.html" % g); p.wait_for_timeout(700)
        PICK_TYPE(p)
        p.evaluate("""(x) => { document.querySelectorAll('input[type=text],input:not([type]),textarea').forEach(el => {
            if (el.offsetParent === null || el.closest('#leadForm')) return;
            el.value = x; el.dispatchEvent(new Event('input', {bubbles:true})); el.dispatchEvent(new Event('change', {bubbles:true})); }); }""", MARK)
        p.wait_for_timeout(400)
        n0 = len(leads)
        try:
            p.click("#wordBtn")
            pre = fill_lead(p)
            if pre != "qa@verbatra.com": bad_pre.append((g, pre))
            with p.expect_download(timeout=6000) as dl:
                p.click("#leadSubmit")
            d = dl.value; path = "/tmp/exp_%s.doc" % g; d.save_as(path)
            body = open(path, "rb").read().decode("utf-8", "ignore")
            if not (d.suggested_filename.endswith(".doc") and "<h1" in body and "QAMARK Acme &amp; Sons" in body and len(body) > 3000):
                bad_word.append((g, d.suggested_filename, len(body), "QAMARK" in body))
        except Exception as ex:
            bad_word.append((g, str(ex)[:90]))
        if len(leads) == n0: bad_lead.append(g)
        try:
            p.wait_for_timeout(300)
            p.click("#printBtn, #pdfBtn"); fill_lead(p); p.click("#leadSubmit"); p.wait_for_timeout(500)
            if p.evaluate("() => window.__printed") < 1: bad_pdf.append(g)
        except Exception as ex:
            bad_pdf.append((g, str(ex)[:90]))
        if e: errs[g] = e
        p.close()
    t("X1. Word export downloads a filled .doc (14 tools)", not bad_word, bad_word)
    t("X2. Save as PDF opens the print dialog (14 tools)", not bad_pdf, bad_pdf)
    t("X3. download form sends the lead (14 tools)", not bad_lead, bad_lead)
    t("X4. signed-in email pre-filled in download form", not bad_pre, bad_pre)
    t("X5. no JS errors during exports", not errs, errs)

    # print stylesheet present so Save as PDF prints only the document
    noprint = [g for g in GENS if "@media print" not in open(os.path.join(REPO, g + ".html"), encoding="utf-8").read()]
    t("X6. print stylesheet present on every generator", not noprint, noprint)

    # Contract Risk Review: upload a contract, scan, export Word + PDF
    p = c.new_page(); e = []
    p.on("pageerror", lambda ex, e=e: e.append(str(ex)[:120]))
    p.goto(BASE + "/redline.html"); p.wait_for_timeout(900)
    sample = ("This Non-Disclosure Agreement is made between Acme Private Limited and Beta Solutions LLP. "
              "The Receiving Party shall keep all Confidential Information secret and shall not disclose it to any third party. "
              "This Agreement shall remain in force for a period of two years. Either party may terminate this Agreement at any time. "
              "The Receiving Party shall indemnify the Disclosing Party for all losses without limit. ") * 6
    open("/tmp/qa_contract.txt", "w").write(sample)
    try:
        p.evaluate("() => { pickType('nda'); }"); p.wait_for_timeout(300)
        p.evaluate("() => { setMode('scanner'); }"); p.wait_for_timeout(300)
        p.set_input_files("#fileInput", "/tmp/qa_contract.txt"); p.wait_for_timeout(1500)
        loaded = p.evaluate("() => (S.scanText||'').length")
        t("R1. contract upload (.txt) is read", loaded > 500, loaded)
        p.evaluate("() => runScan()"); p.wait_for_timeout(5000)
        flags = p.evaluate("() => (S.scanFlags || S.flags || []).length")
        p.evaluate("() => openReportModal()"); p.wait_for_timeout(1200)
        t("R2. scan produces a report", p.locator("#reportModal.open").count() == 1, flags)
        with p.expect_download(timeout=8000) as dl:
            p.click("#reportWordBtn")
            if p.locator("#leadModal.show").count(): fill_lead(p); p.click("#leadSubmit")
        d = dl.value; d.save_as("/tmp/exp_redline.doc")
        t("R3. risk report Word export", os.path.getsize("/tmp/exp_redline.doc") > 2000, d.suggested_filename)
        p.wait_for_timeout(500)
        if p.locator("#reportModal.open").count() == 0: p.evaluate("() => openReportModal()"); p.wait_for_timeout(800)
        with p.expect_download(timeout=10000) as dl:
            p.click("#reportPdfBtn")
            if p.locator("#leadModal.show").count(): fill_lead(p); p.click("#leadSubmit")
        d = dl.value; d.save_as("/tmp/exp_redline.pdf")
        t("R4. risk report PDF export", open("/tmp/exp_redline.pdf", "rb").read(5) == b"%PDF-" and os.path.getsize("/tmp/exp_redline.pdf") > 5000, d.suggested_filename)
    except Exception as ex:
        t("R. contract risk review flow", False, str(ex)[:200])
    t("R5. no JS errors in risk review", not e, e)
    b.close()

fails = [n for n, ok in results if not ok]
print("\n" + "=" * 64)
print("EXPORTS: %d/%d passed" % (len(results) - len(fails), len(results)))
sys.exit(1 if fails else 0)
