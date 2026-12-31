"""Auto Redliner in a real browser (/auto-redline.html): locked when signed out, sample file, five other contracts in two numbering
styles, both sides, all three levels. For every download: a valid .docx, accept all = the text shown on the page, reject all = the
original, every comment anchored, one credit per contract and none when nothing is downloaded. Contracts: _qa/redliner/*.txt"""
import base64, http.server, io, json, os, re, sys, threading, time, zipfile
import docx
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from lxml import etree
from playwright.sync_api import sync_playwright
REPO = os.environ.get("REPO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = re.search(r"https://([a-z0-9]{20})\.supabase\.co", open(REPO + "/verbatra-auth.js", encoding="utf-8").read()).group(1)
SBJS = open("/tmp/vendor/sb/package/dist/umd/supabase.js", encoding="utf-8").read(); JZ = open("/tmp/vendor/jz/package/dist/jszip.min.js", encoding="utf-8").read()
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=REPO, **k)
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d" % srv.server_port
b64 = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("="); EXP = int(time.time()) + 7200; UID = "11111111-1111-1111-1111-111111111111"
JWT = b64({"alg": "HS256"}) + "." + b64({"sub": UID, "email": "qa@verbatra.com", "role": "authenticated", "exp": EXP}) + ".sig"
USER = {"id": UID, "aud": "authenticated", "role": "authenticated", "email": "qa@verbatra.com", "app_metadata": {}, "user_metadata": {}, "created_at": "2026-12-12T00:00:00Z"}
SES = {"access_token": JWT, "token_type": "bearer", "expires_in": 7200, "expires_at": EXP, "refresh_token": "r", "user": USER}
CREDITS = {"n": 0, "allow": True}; SENT = []
def router(r):
    u, m = r.request.url, r.request.method
    if m == "POST" and "consume_credit" not in u: SENT.append((u, (r.request.post_data or "")[:3000]))
    if u.startswith(BASE): return r.continue_()
    if "supabase-js@2" in u: return r.fulfill(body=SBJS, content_type="application/javascript")
    if "jszip" in u: return r.fulfill(body=JZ, content_type="application/javascript")
    if REF + ".supabase.co" in u:
        c = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"}
        if m == "OPTIONS": return r.fulfill(status=200, headers=c, body="")
        if "consume_credit" in u:
            if not CREDITS["allow"]: return r.fulfill(status=200, headers=c, json={"allowed": False, "limit": 5, "used": 5})
            CREDITS["n"] += 1; return r.fulfill(status=200, headers=c, json={"allowed": True, "unlimited": False, "limit": 5, "used": 1})
        if "/auth/v1/user" in u: return r.fulfill(status=200, headers=c, json=USER)
        return r.fulfill(status=200 if "/auth/v1/token" in u else 404, headers=c, json=SES if "/auth/v1/token" in u else {})
    return r.abort()
bad = 0
def t(n, ok, d=""):
    global bad; bad += not ok; print("%-78s %s %s" % (n, "PASS" if ok else "FAIL", "" if ok else str(d)[:600]))

# ---------- files ----------
def make(name, auto):
    d = docx.Document(); lines = open(os.path.join(REPO, "_qa/redliner", name + ".txt"), encoding="utf-8").read().strip().split("\n")
    for i, ln in enumerate(lines):
        m = re.match(r"^(\d+)\.\s+(.*)$", ln)
        if i == 0: d.add_heading(ln, 0); continue
        if auto and m:
            p = d.add_paragraph(style="List Number"); ln = m.group(2)
        else: p = d.add_paragraph()
        h = re.match(r"^([A-Z][A-Za-z -]{2,40}\.)( .*)$", ln)
        if h: p.add_run(h.group(1)).bold = True; p.add_run(h.group(2))
        else:
            k = len(ln) // 3; p.add_run(ln[:k]); p.add_run(ln[k:2 * k]).italic = False; p.add_run(ln[2 * k:])
    b = io.BytesIO(); d.save(b); return b.getvalue()
def paras(data, mode):
    """Word's own rules for Accept All / Reject All, written independently of the engine."""
    x = etree.fromstring(zipfile.ZipFile(io.BytesIO(data)).read("word/document.xml")); out, carry = [], ""
    for p in x.iter(W + "p"):
        s = ""
        for e in p.iter(W + "t", W + "delText", W + "tab", W + "br"):
            up = {a.tag for a in e.iterancestors()}
            if W + "tabs" in up or (W + "del" in up and mode == "accept") or (W + "ins" in up and mode == "reject"): continue
            s += (e.text or "") if e.tag in (W + "t", W + "delText") else " "
        rp = p.find(W + "pPr/" + W + "rPr")
        if rp is not None and rp.find(W + ("del" if mode == "accept" else "ins")) is not None: carry += s; continue
        out.append(carry + s); carry = ""
    return out
def norm(s): return re.sub(r"\s+", " ", s.replace("\u2019", "'").replace("\u201c", '"').replace("\u201d", '"')).strip()
def comments_ok(data):
    z = zipfile.ZipFile(io.BytesIO(data)); c = etree.fromstring(z.read("word/comments.xml")); d = etree.fromstring(z.read("word/document.xml"))
    ids = lambda x, n: sorted(e.get(W + "id") for e in x.iter(W + n)); a = ids(c, "comment")
    return len(a) and a == ids(d, "commentRangeStart") == ids(d, "commentRangeEnd") == ids(d, "commentReference"), len(a)
SHOT = os.environ.get("SHOTS")
CASES = [("nda_us_oneway", "nda", "recv"), ("nda_us_oneway", "nda", "disc"), ("nda_fair_mutual", "nda", "recv"), ("msa_vendor", "msa", "buy"), ("msa_client", "msa", "sell"), ("msa_fair", "msa", "buy"), ("msa_fair", "msa", "sell")]
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    def ctx(signed, w=1280, h=860):
        c = b.new_context(viewport={"width": w, "height": h}, accept_downloads=True); c.route("**/*", router)
        if signed: c.add_init_script("localStorage.setItem('sb-%s-auth-token', %s);" % (REF, json.dumps(json.dumps(SES))))
        p = c.new_page(); p.errs = []; p.on("pageerror", lambda e: p.errs.append(str(e))); return c, p
    def upload(p, data, name="contract.docx", wait=True):
        p.set_input_files("#ar-file", {"name": name, "mimeType": "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "buffer": data})
        if wait: p.wait_for_selector("#ar-setup:not([hidden])")
    def download(p):
        with p.expect_download(timeout=20000) as d: p.click("#ar-dl")
        return open(d.value.path(), "rb").read(), d.value.suggested_filename
    c, p = ctx(False); p.goto(BASE + "/auto-redline.html"); p.wait_for_timeout(500)
    t("R1. signed out: intro and FAQ shown, tool hidden", p.is_visible(".vb-intro h1") and p.is_visible(".faq-list") and not p.is_visible("#ar-drop")); c.close()

    c, p = ctx(True); p.goto(BASE + "/auto-redline.html"); p.wait_for_selector("#ar-drop"); p.click("#ar-sample"); p.wait_for_selector("#ar-setup:not([hidden])")
    t("R2. sample: NDA recognised", p.get_attribute("#ar-type [data-v=nda]", "aria-pressed") == "true" and p.is_disabled("#ar-go"))
    p.click("#ar-side [data-v=recv]"); p.click("#ar-go"); n = p.locator(".ar-c").count(); t("R3. sample: at least 8 changes, preview uses no credit", n >= 8 and CREDITS["n"] == 0, n)
    if SHOT: p.wait_for_timeout(500); p.screenshot(path=SHOT + "/desk.png", full_page=True)
    p.locator(".ar-c textarea").first.fill("QA own comment <b>&"); p.locator(".ar-ck input").nth(2).uncheck(); p.wait_for_timeout(400)
    data, fn = download(p); xml = zipfile.ZipFile(io.BytesIO(data)).read("word/comments.xml").decode()
    t("R4. download works, own comment kept, one credit", fn == "Sample NDA - redlined.docx" and "QA own comment &lt;b&gt;&amp;" in xml and CREDITS["n"] == 1, (fn, CREDITS))
    data2, _ = download(p); t("R5. second download of the same contract is not charged", CREDITS["n"] == 1)
    orig = open(REPO + "/samples/sample-nda.docx", "rb").read(); t("R6. sample: reject all gives the original", paras(data, "reject") == paras(orig, "accept"))
    empty = [x for x in paras(data, "accept") if re.fullmatch(r"\s*\d+[.)]\s*", x)]; t("R7. sample: no empty numbers after accept all", not empty, empty)

    for auto in (False, True):
        for name, typ, role in CASES:
            for lvl in ("1", "2", "3"):
                raw = make(name, auto); p.goto("about:blank"); p.goto(BASE + "/auto-redline.html"); p.wait_for_selector("#ar-drop"); upload(p, raw, name + ".docx")
                lab = "%s %s level %s%s" % (name, role, lvl, " auto-numbered" if auto else "")
                if p.get_attribute("#ar-type [data-v=%s]" % typ, "aria-pressed") != "true": t(lab + ": type recognised", False); continue
                p.click("#ar-side [data-v=%s]" % role); p.check("input[name=ar-level][value='%s']" % lvl, force=True); p.click("#ar-go"); p.wait_for_selector("#ar-out:not([hidden])")
                k = p.evaluate("() => { const r = VBRedlinerTest.state.res; return { on: r.changes.filter(c => !c.off).length, all: r.changes.length, edits: r.edits } }")
                if "fair" in name: t(lab + ": a fair contract is left alone", k["all"] == 0 and p.is_hidden("#ar-dl-box") if (role != "disc") else k["all"] <= 1, k["all"]); continue
                if not k["on"]: continue
                data, _ = download(p); acc, rej, o = [norm(x) for x in paras(data, "accept")], paras(data, "reject"), paras(raw, "accept")
                want = [norm(e["text"]) for e in k["edits"] if e.get("text")] + [norm(q["text"].replace("**", "")) for e in k["edits"] if e.get("paras") for q in e["paras"]]; miss = [w for w in want if w not in acc]
                cm, cn = comments_ok(data)
                t(lab + ": %d changes, Word file correct" % k["on"], rej == o and not miss and cm, ("reject", rej == o, "missing", miss[:2], "comments", cm))
                if SHOT: open("%s/%s-%s-%s%s.docx" % (SHOT, name, role, lvl, "-auto" if auto else ""), "wb").write(data)
    CREDITS["allow"] = False; p.goto("about:blank"); p.goto(BASE + "/auto-redline.html"); p.wait_for_selector("#ar-drop"); p.click("#ar-sample"); p.wait_for_selector("#ar-setup:not([hidden])"); p.click("#ar-side [data-v=recv]"); p.click("#ar-go"); p.click("#ar-dl"); p.wait_for_selector("#vbbUpgrade"); t("R8. no credits left: upgrade box, no file", p.is_hidden("#ar-done")); p.click("#vbbClose"); CREDITS["allow"] = True
    for nm, buf, word in (("a.docx", b"hello", "not a Word"), ("b.doc", bytes.fromhex("d0cf11e0a1b11ae1") + b"0" * 600, "old .doc")):
        upload(p, buf, nm, False); p.wait_for_selector("#ar-err:not([hidden])"); t("R9. %s refused with a clear message" % nm, word in p.inner_text("#ar-err"), p.inner_text("#ar-err"))
    d = docx.Document(); d.add_paragraph("RENT AGREEMENT"); [d.add_paragraph("The Tenant shall pay the rent for the flat to the Landlord on the first day of every month without any delay.") for _ in range(6)]; bb = io.BytesIO(); d.save(bb); upload(p, bb.getvalue(), "rent.docx")
    t("R10. another kind of contract is not guessed", "not sure" in p.inner_text("#ar-kind") and not p.is_visible("#ar-go"), p.inner_text("#ar-kind"))
    t("R11. contract text never leaves the browser", not [s for s in SENT if "Confidential Information" in s[1] or "Service Provider" in s[1]], SENT[:2]); errs = [e for e in p.errs if "localStorage" not in e]; t("R12. no script errors", not errs, errs); c.close()
    c, p = ctx(True, 390, 844); p.goto(BASE + "/auto-redline.html"); p.wait_for_selector("#ar-drop"); p.click("#ar-sample"); p.wait_for_selector("#ar-setup:not([hidden])"); p.click("#ar-side [data-v=recv]")
    if SHOT: p.screenshot(path=SHOT + "/ph1.png", full_page=True)
    p.click("#ar-go"); p.wait_for_timeout(400); t("R13. phone: no sideways scrolling", p.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"))
    if SHOT: p.screenshot(path=SHOT + "/ph2.png", full_page=True)
    b.close()
print("REDLINER PAGE:", "%d FAILED" % bad if bad else "ALL PASSED"); sys.exit(1 if bad else 0)
