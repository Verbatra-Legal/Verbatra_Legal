# -*- coding: utf-8 -*-
"""Export formatting review (STEP 4c of the QA task) — not part of run_all.sh (it is slower and its
output is meant to be LOOKED AT). For every tool it fills the form with realistic data (jurisdiction,
industry and role varied per tool), downloads the Word file and prints the page to PDF through the
tool's own print stylesheet (what "Save as PDF" produces), then runs structural checks on both and
writes everything to /tmp/vb_exports:

  <tool>.doc / <tool>.pdf / <tool>_word.pdf (the .doc rendered by Chrome, a proxy for Word's layout)
  sheet_pdf_*.png / sheet_word_*.png   contact sheets of the first two pages, to look at
  report.json                          per-tool findings

Checks: leftover placeholders ([...] / {{ }} / undefined / NaN / null), filled party names present,
filename pattern, headings + numbered sections present and in order, doccontrol/footer line, page count,
a heading left alone at the bottom of a PDF page (orphan), replacement glyphs. Exit 1 on any finding.
Usage: python3 _qa/qc_export_review.py   (needs /tmp/vendor from run_all.sh setup, pdftoppm, pdftotext)
"""
import os, re, sys, json, glob, subprocess, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 8097
OUT = "/tmp/vb_exports"; os.makedirs(OUT, exist_ok=True)
for f in glob.glob(OUT + "/*"): os.remove(f)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer): allow_reuse_address = True; daemon_threads = True
httpd = S(("127.0.0.1", PORT), functools.partial(H, directory=REPO))
threading.Thread(target=httpd.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d" % PORT
V = "/tmp/vendor"
LIBS = {"supabase-js@2": V + "/sb/package/dist/umd/supabase.js", "jspdf.umd.min.js": V + "/package/dist/jspdf.umd.min.js",
        "jspdf.plugin.autotable": V + "/at/package/dist/jspdf.plugin.autotable.min.js", "chart.umd": V + "/ch/package/dist/chart.umd.js"}
LIBS = {k: open(p, "rb").read() for k, p in LIBS.items() if os.path.exists(p)}
AUTH_OFF = open(os.path.join(REPO, "verbatra-auth.js"), encoding="utf-8").read().replace("var BILLING_LIVE = true;", "var BILLING_LIVE = false;")
def router(r):
    u = r.request.url
    if u.endswith("/verbatra-auth.js"): return r.fulfill(body=AUTH_OFF, content_type="application/javascript")
    for k, body in LIBS.items():
        if k in u: return r.fulfill(body=body, content_type="application/javascript")
    if "script.google.com" in u: return r.fulfill(status=200, body="ok")
    if u.startswith(BASE) or u.startswith("data:"): return r.continue_()
    return r.abort()
SIGNED = ("localStorage.setItem('sb-cgjlfxyhyesxrqvcvlyh-auth-token', JSON.stringify({access_token:'a',refresh_token:'b',"
          "expires_at:%d,user:{email:'qa@verbatra.com'}}));window.print=function(){window.__printed=(window.__printed||0)+1;};") % (2**31 - 1)

GENS = "consultancy dpa employment legal-notice legal-warning msa nda playbook poa rent saledeed section-138-notice trademark-cease-desist".split()
FNAME = {"consultancy": r"Consultancy_Agreement_\w+\.doc", "dpa": r"DPA_\w+\.doc", "employment": r"(Employment_Agreement|Offer_Letter)_\w+\.doc",
         "legal-notice": r"Legal_Notice_\w+\.doc", "legal-warning": r"Legal_Warning_\w+\.doc", "msa": r"MSA_\w+_\w+\.doc",
         "nda": r"NDA_[A-Za-z]+\.doc", "playbook": r"NegotiationPlaybook_\w+\.doc", "poa": r"(General|Special)_POA_\w+\.doc",
         "rent": r"Rent_Agreement_\w+\.doc", "saledeed": r"Sale_Deed_\w+\.doc", "section-138-notice": r"S138_NI_Notice\.doc",
         "trademark-cease-desist": r"TM_Cease_Desist_\w+\.doc"}
PARTIES = ["Zenith Analytics Private Limited", "Kaveri Exports LLP", "Rohan Mehta", "Priya Nair", "Indus Textiles Limited", "Arjun Rao"]

FILL_JS = r"""(a) => {
  const [parties, idx] = a; let pi = 0;
  const key = el => ((el.id||'')+' '+(el.name||'')+' '+(el.placeholder||'')+' '+
      ((el.closest('.field,label,div')||{}).innerText||'').slice(0,80)).toLowerCase();
  const val = (el) => {
    const k = key(el), num = el.type === 'number';
    if (/e-?mail/.test(k)) return 'legal@zenithanalytics.in';
    if (/phone|mobile/.test(k)) return '+91 98100 12345';
    if (/pin ?code|postal/.test(k)) return '560001';
    if (/address|premises|property|situated|location of/.test(k) && !num) return '4th Floor, Prestige Tower, 99 MG Road, Bengaluru, Karnataka 560001';
    if (/cheque.*\b(no|number)\b|\bchq/.test(k)) return '004512';
    if (/account (no|number)|acctno/.test(k) && !num) return 'XXXX4321';
    if (/bank/.test(k) && !num) return 'HDFC Bank, Koramangala Branch, Bengaluru';
    if (/\b(trade ?mark|mark|brand)\b/.test(k) && !/regist/.test(k)) return 'ZESTIFY';
    if (/\b(regist\w*|enrol\w*|cin|gstin|pan|class)\b/.test(k) && !num) return 'KAR/1234/2019';
    if (/\b(monthly|annual|yearly) (rent|salary|fees?|retainer|ctc)\b/.test(k) && num) return '250000';
    if (/day|month|year|term|period|notice|week|probation|tenure|duration/.test(k) && num) return '30';
    if (/\b(amount|fees?|rent|price|consideration|salary|ctc|sum|deposit|value|cap|retainer|rate|stamp)\b/.test(k)) return num ? '250000' : '2,50,000';
    if (num) return '12';
    if (/city|place|jurisdiction city|seat/.test(k)) return 'Bengaluru';
    if (/designation|title|position|role/.test(k)) return 'Senior Product Manager';
    if (/(^|\s)(name|party|client|company|employer|employee|consultant|landlord|tenant|seller|buyer|vendor|purchaser|principal|attorney|sender|recipient|drawer|payee|owner|holder|infringer|advocate|counsel|discloser|processor|controller|fiduciary|provider)/.test(k))
      return parties[(pi++) % parties.length];
    return 'Software development, maintenance and support services for the Client\'s logistics platform, as agreed in writing from time to time';
  };
  document.querySelectorAll('select').forEach(s => {
    if (s.offsetParent === null || s.closest('#leadForm') || s.options.length < 2) return;
    const id = (s.id||'') + ' ' + ((s.closest('.field')||{}).innerText||'').toLowerCase();
    let i = s.selectedIndex;
    if (/jur/.test(id)) i = (idx * 7) % s.options.length;          // vary jurisdiction per tool
    else if (/^ind|industry/.test(id)) i = (idx * 3 + 1) % s.options.length;
    else if (/curr/.test(id)) i = s.selectedIndex;                   // keep currency the jurisdiction set
    if (i !== s.selectedIndex) { s.selectedIndex = i; s.dispatchEvent(new Event('change', {bubbles:true})); }
  });
  document.querySelectorAll('input[type=date]').forEach(el => { if (el.offsetParent === null || el.value) return;
    el.value = '2026-11-20'; el.dispatchEvent(new Event('input', {bubbles:true})); el.dispatchEvent(new Event('change', {bubbles:true})); });
  document.querySelectorAll('input[type=text],input:not([type]),input[type=number],input[type=email],input[type=tel],textarea').forEach(el => {
    if (el.offsetParent === null || el.closest('#leadForm') || el.readOnly || el.disabled) return;
    el.value = val(el); el.dispatchEvent(new Event('input', {bubbles:true})); el.dispatchEvent(new Event('change', {bubbles:true}));
  });
}"""

PLAYBOOK_JS = r"""() => {
  const tick = (sel, re) => { for (const l of document.querySelectorAll(sel + ' label')) { if (re.test(l.innerText)) {
      const b = l.querySelector('input'); if (!b.checked) { b.checked = true; b.dispatchEvent(new Event('change', {bubbles:true})); } return true; } } return false; };
  const a = tick('#ctypeList', /Master Service/i), b = tick('#ctypeList', /Data Processing/i);
  // two regimes: whatever is first in the list besides already-ticked suggestions
  let n = document.querySelectorAll('#regList input:checked').length;
  for (const box of document.querySelectorAll('#regList input')) { if (n >= 2) break; if (!box.checked) { box.checked = true; box.dispatchEvent(new Event('change', {bubbles:true})); n++; } }
  // our side: pick the second role on each type (supplier / processor) so Preferred flips
  document.querySelectorAll('#sideBox select').forEach(s => { if (s.options.length > 1) { s.selectedIndex = 1; s.dispatchEvent(new Event('change', {bubbles:true})); } });
  return [a, b, document.querySelectorAll('#regList input:checked').length];
}"""

def fill_lead(p):
    p.wait_for_selector("#leadModal.show", timeout=4000)
    p.fill('#leadForm input[name="name"]', "QA Bot"); p.fill('#leadForm input[name="email"]', "qa@verbatra.com")
    p.fill('#leadForm input[name="phone"]', "+91 98765 43210")
    for nm in ("designation", "org", "industry"):
        el = p.locator('#leadForm [name="%s"]' % nm)
        if el.count() == 0: continue
        if el.evaluate("e => e.tagName") == "SELECT": el.select_option(index=1)
        else: el.fill("QA")
    p.check('#leadForm input[name="dpConsent"]')

PLACEHOLDER = re.compile(r"\[(?:[A-Z][a-z]+(?: [a-z]+){0,4}|insert[^\]]*|name[^\]]*|address[^\]]*|date[^\]]*|amount[^\]]*)\]|\[\u2022\]|\{\{|\}\}|\bundefined\b|\bNaN\b|\bnull\b|�")
HEADING_LINE = re.compile(r"^\s*(\d{1,2}\.|[A-Z][A-Z &/,'():-]{6,})\s*[A-Z][A-Z &/,'()-]*\s*$")

BY_DESIGN = ["[Name], [Location], [Activity], [Transfer safeguard]"]  # DPA Annex C sub-processor row, filled by hand
def text_of_doc(path):
    h = open(path, "rb").read().decode("utf-8", "ignore")
    h = re.sub(r"(?is)<(style|script|head)\b.*?</\1>", " ", h)
    t = re.sub(r"(?s)<[^>]+>", "\n", h)
    t = re.sub(r"&nbsp;", " ", t); t = re.sub(r"&amp;", "&", t); t = re.sub(r"&[a-z]+;", " ", t)
    t = re.sub(r"\n\s*\n+", "\n", t)
    for x in BY_DESIGN: t = t.replace(x, "")
    return t

def pdf_pages(path):
    out = subprocess.run(["pdftotext", "-layout", path, "-"], capture_output=True, text=True).stdout
    return out.split("\f")

report, findings = {}, []

def ink_issues(pdf, pages=(1, 2)):
    """Readable-ink check on the rendered page: words must be printed in a dark colour and the page must not be
    a dark block. Added 16 Dec 2026: after the Theme B dark skin, Save as PDF printed #eaf0ff text on white paper
    (invisible) and the Contract Risk Review Word report came out as dark navy pages; no other check noticed."""
    from PIL import Image
    out = []
    for pg in pages:
        base = "/tmp/vb_ink_%d" % os.getpid()
        r = subprocess.run(["pdftoppm", "-r", "40", "-gray", "-f", str(pg), "-l", str(pg), "-singlefile", pdf, base], capture_output=True)
        if r.returncode or not os.path.exists(base + ".pgm"): continue
        im = Image.open(base + ".pgm").convert("L"); W, H = im.size; px = im.load(); os.remove(base + ".pgm")
        bb = subprocess.run(["pdftotext", "-bbox", "-f", str(pg), "-l", str(pg), pdf, "-"], capture_output=True, text=True).stdout
        # per word: the darkest pixel inside its box; the median over all words must be dark ink
        # (printed text measures ~70-135 at 40 dpi; #eaf0ff text on white measured 245)
        k = 40 / 72.0; mins = []
        for x0, y0, x1, y1 in re.findall(r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)"', bb):
            X0, Y0, X1, Y1 = int(float(x0) * k), int(float(y0) * k), int(float(x1) * k) + 1, int(float(y1) * k) + 1
            vals = [px[xx, yy] for yy in range(max(0, Y0), min(H, Y1)) for xx in range(max(0, X0), min(W, X1))]
            if vals: mins.append(min(vals))
        mins.sort()
        if len(mins) > 20 and mins[len(mins) // 2] > 170: out.append("p%d text is nearly invisible (light text on white paper)" % pg)
        step = 3; vals = [px[x, y] for y in range(0, H, step) for x in range(0, W, step)]
        if vals and sum(v < 60 for v in vals) / len(vals) > 0.06: out.append("p%d prints a large dark block / dark page background" % pg)
    return out

def flag(tool, what):
    findings.append("%s: %s" % (tool, what)); report.setdefault(tool, {}).setdefault("issues", []).append(what)

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-dev-shm-usage"])
    c = b.new_context(accept_downloads=True, viewport={"width": 1366, "height": 900})
    c.route("**/*", router); c.add_init_script(SIGNED)
    for i, g in enumerate(GENS):
        p = c.new_page(); errs = []
        p.on("pageerror", lambda ex, e=errs: e.append(str(ex)[:120]))
        p.goto(BASE + "/%s.html" % g); p.wait_for_timeout(800)
        if g == "playbook":
            r = p.evaluate(PLAYBOOK_JS); report.setdefault(g, {})["playbook_ticks"] = r
            if not (r[0] and r[1] and r[2] >= 2): flag(g, "could not tick MSA + DPA + 2 regimes: %r" % r)
            p.wait_for_timeout(300)
        p.evaluate(FILL_JS, [PARTIES, i]); p.wait_for_timeout(500)
        if g == "playbook": p.evaluate(PLAYBOOK_JS); p.wait_for_timeout(300)
        rep = report.setdefault(g, {})
        # currency must follow the governing jurisdiction when the user has not picked one
        cur = p.evaluate("""() => { const c = document.getElementById('curr'); if (!c || typeof JUR === 'undefined' || typeof S === 'undefined') return null;
            const j = JUR[S.jur] || {}; const known = typeof CURRENCIES !== 'undefined' && CURRENCIES.some(x => x.code === j.code);
            return {cur: c.value, jur: j.code || '', known: known}; }""")
        if cur and cur["known"] and cur["cur"] != cur["jur"]:
            flag(g, "currency %s does not follow the jurisdiction (%s)" % (cur["cur"], cur["jur"]))
        # Section 138 NI Act is Indian law: the tool offers India + INR only (Arnav, 21 Dec 2026)
        if g == "section-138-notice":
            opts = p.evaluate("""() => [[...document.querySelectorAll('#jur option')].map(o => o.value),
                                        [...document.querySelectorAll('#curr option')].map(o => o.value)]""")
            if opts != [["india"], ["INR"]]: flag(g, "jurisdiction/currency must be India + INR only, got %r" % (opts,))
            # the advice to the sender (dates, how to serve) must stay out of the printed notice (Arnav, 31 Dec 2026)
            p.emulate_media(media="print")
            printed = p.evaluate("""() => { const d = document.getElementById('doc'); const vis = el => el && el.offsetParent !== null && getComputedStyle(el).display !== 'none'; return {inDoc: (d ? d.innerText : ''), note: vis(document.getElementById('sendNote')), warn: vis(document.getElementById('dateWarn'))}; }""")
            p.emulate_media(media="screen")
            if printed["note"] or printed["warn"]: flag(g, "sender advice (send-note/date-warning) is visible when the notice prints")
            if re.search(r"not part of the notice|proof of dispatch|within one month after", printed["inDoc"]): flag(g, "sender advice is inside the printed notice body")
        # ---- Word
        try:
            p.click("#wordBtn"); fill_lead(p)
            with p.expect_download(timeout=8000) as dl: p.click("#leadSubmit")
            d = dl.value; doc = "%s/%s.doc" % (OUT, g); d.save_as(doc); rep["word_file"] = d.suggested_filename
            if not re.fullmatch(FNAME[g], d.suggested_filename): flag(g, "Word filename %r does not match %s" % (d.suggested_filename, FNAME[g]))
            txt = text_of_doc(doc); rep["word_chars"] = len(txt)
            raw = open(doc, "rb").read().decode("utf-8", "ignore")
            for m in sorted(set(PLACEHOLDER.findall(txt)))[:6]: flag(g, "Word: leftover placeholder %r" % m)
            if not any(x in txt for x in PARTIES[:3]): flag(g, "Word: filled party names missing")
            if not re.search(r"<h[12]\b", raw, re.I): flag(g, "Word: no h1/h2 title")
            # contracts/notices end at the signature block by design; the playbook carries a doccontrol line
            if g == "playbook" and "doccontrol" not in raw: flag(g, "Word: no doccontrol line")
            if "urn:schemas-microsoft-com:office:word" not in raw: flag(g, "Word: not Word-flavoured HTML (no office namespace)")
            nums = [int(n) for n in re.findall(r"(?m)^\s*(\d{1,2})\.\s+[A-Z]", txt)]
            if nums and g != "playbook":
                seq = [n for k, n in enumerate(nums) if k == 0 or n != nums[k-1]]
                if seq[:len(seq)] != list(range(seq[0], seq[0] + len(seq)))[:len(seq)] and sorted(set(seq)) != list(range(1, max(seq)+1)):
                    flag(g, "Word: clause numbering out of order %s" % seq[:20])
            # render the .doc with Chrome as a proxy for its layout
            pw2 = c.new_page(); pw2.set_content(raw, wait_until="load"); pw2.emulate_media(media="print")
            pw2.pdf(path="%s/%s_word.pdf" % (OUT, g), format="A4", print_background=True); pw2.close()
            for m in ink_issues("%s/%s_word.pdf" % (OUT, g)): flag(g, "Word render: " + m)
            # clause heading alone at a page bottom in Word (needs page-break-after:avoid in _exportWord; 21 Dec 2026)
            wp = pdf_pages("%s/%s_word.pdf" % (OUT, g))
            for k, pg in enumerate(wp[:-1]):
                lines = [l for l in pg.splitlines() if l.strip()]
                if lines and HEADING_LINE.match(lines[-1]) and len(lines[-1].strip()) < 70:
                    flag(g, "Word p%d: heading %r stranded at page bottom" % (k + 1, lines[-1].strip()[:50]))
                # letter closing ("Yours faithfully,") alone at a page bottom, sender on the next page (added 22 Dec 2026)
                if lines and re.match(r"\s*Yours (faithfully|sincerely),\s*$", lines[-1]):
                    flag(g, "Word p%d: letter closing stranded at page bottom" % (k + 1))
                # Playbook Creator clause title + its grey note cut off from the positions below (added 22 Dec 2026)
                if lines and any(lines[-1].strip() in w for w in re.findall(r'class="cl-(?:why|name)">([^<]{12,})<', raw)) and len(lines[-1].strip()) > 12:
                    flag(g, "Word p%d: clause title/note stranded at page bottom (%r)" % (k + 1, lines[-1].strip()[:50]))
        except Exception as ex:
            flag(g, "Word export failed: %s" % str(ex)[:140])
        # ---- PDF (Save as PDF = window.print with the page's print stylesheet)
        try:
            p.wait_for_timeout(300)
            if p.locator("#leadModal.show").count(): p.keyboard.press("Escape")
            p.click("#printBtn, #pdfBtn"); fill_lead(p); p.click("#leadSubmit"); p.wait_for_timeout(600)
            if p.evaluate("() => window.__printed || 0") < 1: flag(g, "Save as PDF did not open the print dialog")
            p.emulate_media(media="print"); pdf = "%s/%s.pdf" % (OUT, g)
            p.pdf(path=pdf, format="A4", print_background=True, prefer_css_page_size=True)
            pages = pdf_pages(pdf); rep["pdf_pages"] = len([x for x in pages if x.strip()])
            full = "\n".join(pages)
            for m in ink_issues(pdf): flag(g, "PDF: " + m)
            for x in BY_DESIGN: full = full.replace(x, "")
            for m in sorted(set(PLACEHOLDER.findall(full)))[:6]: flag(g, "PDF: leftover placeholder %r" % m)
            if not any(x in full for x in PARTIES[:3]): flag(g, "PDF: filled party names missing")
            # amounts must have thousands separators (₹2,50,000 / CHF 250,000), never "₹ 250000"
            for m in sorted(set(re.findall(r"(?:[A-Z]{3}|[^\w\s,.;:()/'\"-])\s?\d{5,}(?![\d/-])", full)))[:3]: flag(g, "PDF: amount without separators %r" % m)
            # India-only tax wording must not print on a foreign-law document (sale deed, employment)
            if cur and cur["jur"] != "INR" and re.search(r"In India, stamp duty|\(TDS\)", full): flag(g, "PDF: India-only tax wording on a non-India document")
            if re.search(r"Download Word|Save as PDF|Back to Verbatra|Governing jurisdiction|Ask Verbatra", full): flag(g, "PDF: page chrome (form/buttons/chat widget) printed with the document")
            for k, pg in enumerate(pages[:-1]):
                lines = [l for l in pg.splitlines() if l.strip()]
                if lines and HEADING_LINE.match(lines[-1]) and len(lines[-1].strip()) < 70:
                    flag(g, "PDF p%d: heading %r stranded at page bottom" % (k + 1, lines[-1].strip()[:50]))
                # letter closing ("Yours faithfully,") alone at a page bottom, sender on the next page (added 22 Dec 2026)
                if lines and re.match(r"\s*Yours (faithfully|sincerely),\s*$", lines[-1]):
                    flag(g, "PDF p%d: letter closing stranded at page bottom" % (k + 1))
                # Playbook Creator section head (contract type / regime heading + "Your side ... N mandatory clauses"
                # line) left at a page bottom with its first clause on the next page (added 20 Dec 2026)
                if lines and re.search(r"\bmandatory clauses\s*$", lines[-1]):
                    flag(g, "PDF p%d: section heading stranded at page bottom (%r)" % (k + 1, lines[-1].strip()[:50]))
                # signature block split: signer labels at the bottom of one page, their lines/"Date" on the next
                nxt = [l for l in pages[k + 1].splitlines() if l.strip()][:4]
                if lines and re.search(r"Signed by|Accepted by|Witness \d|For and on behalf", lines[-1]) \
                        and any(re.match(r"\s*(Date|Signature|Name & Signature)\b", l) for l in nxt):
                    flag(g, "PDF p%d: signature block split across pages (%r)" % (k + 1, lines[-1].strip()[:50]))
            # page margins: the print stylesheet must set its own @page margin (Playwright, and some phone
            # browsers, print with zero margin otherwise and the text runs to the paper edge)
            bb = subprocess.run(["pdftotext", "-bbox", "-f", "1", "-l", "1", pdf, "-"], capture_output=True, text=True).stdout
            xs = [float(m) for m in re.findall(r'<word xMin="([\d.]+)"', bb)]
            ys = [float(m) for m in re.findall(r'<word xMin="[\d.]+" yMin="([\d.]+)"', bb)]
            if xs and (min(xs) < 36 or min(ys) < 36):
                flag(g, "PDF: text starts %.0fpt from the left / %.0fpt from the top edge (no page margin)" % (min(xs), min(ys)))
            fonts = subprocess.run(["pdffonts", pdf], capture_output=True, text=True).stdout
            if re.search(r"Type 3", fonts): rep["type3_fonts"] = True
        except Exception as ex:
            flag(g, "PDF export failed: %s" % str(ex)[:140])
        if errs: flag(g, "JS errors: %s" % errs[:3])
        p.close()

    # ---- Contract Risk Review Report (redline): scanner flow, Word + jsPDF report
    g = "redline"; rep = report.setdefault(g, {}); p = c.new_page(); errs = []
    p.on("pageerror", lambda ex, e=errs: e.append(str(ex)[:120]))
    p.goto(BASE + "/redline.html"); p.wait_for_timeout(900)
    sample = ("MASTER SERVICES AGREEMENT between Zenith Analytics Private Limited (Client) and Kaveri Exports LLP (Service Provider). "
              "1. Services. The Service Provider shall provide software maintenance services. 2. Fees. The Client shall pay within 90 days of invoice. "
              "3. Liability. The Service Provider shall indemnify the Client for all losses without limit. 4. Term. Either party may terminate at any time without notice. "
              "5. Confidentiality. The parties shall keep Confidential Information secret. 6. Governing law. This Agreement is governed by the laws of Singapore. ") * 5
    open("/tmp/qa_contract_review.txt", "w").write(sample)
    try:
        p.evaluate("() => { pickType('msa'); }"); p.wait_for_timeout(300)
        p.evaluate("() => { setMode('scanner'); }"); p.wait_for_timeout(300)
        p.set_input_files("#fileInput", "/tmp/qa_contract_review.txt"); p.wait_for_timeout(1500)
        p.evaluate("() => runScan()"); p.wait_for_timeout(5000)
        p.evaluate("() => openReportModal()"); p.wait_for_timeout(1200)
        with p.expect_download(timeout=8000) as dl:
            p.click("#reportWordBtn")
            if p.locator("#leadModal.show").count(): fill_lead(p); p.click("#leadSubmit")
        d = dl.value; doc = OUT + "/redline.doc"; d.save_as(doc); rep["word_file"] = d.suggested_filename
        txt = text_of_doc(doc); raw = open(doc, "rb").read().decode("utf-8", "ignore"); rep["word_chars"] = len(txt)
        if not re.fullmatch(r"Contract_Risk_Review_[\w-]+\.doc", d.suggested_filename): flag(g, "Word filename %r" % d.suggested_filename)
        for m in sorted(set(PLACEHOLDER.findall(txt)))[:6]: flag(g, "Word: leftover placeholder %r" % m)
        pw2 = c.new_page(); pw2.set_content(raw, wait_until="load"); pw2.emulate_media(media="print")
        pw2.pdf(path=OUT + "/redline_word.pdf", format="A4", print_background=True); pw2.close()
        for m in ink_issues(OUT + "/redline_word.pdf", pages=(1, 2, 3)): flag(g, "Word render: " + m)
        p.wait_for_timeout(500)
        if p.locator("#reportModal.open").count() == 0: p.evaluate("() => openReportModal()"); p.wait_for_timeout(800)
        with p.expect_download(timeout=12000) as dl:
            p.click("#reportPdfBtn")
            if p.locator("#leadModal.show").count(): fill_lead(p); p.click("#leadSubmit")
        d = dl.value; pdf = OUT + "/redline.pdf"; d.save_as(pdf); rep["pdf_file"] = d.suggested_filename
        pages = pdf_pages(pdf); rep["pdf_pages"] = len([x for x in pages if x.strip()]); full = "\n".join(pages)
        for m in ink_issues(pdf, pages=(1, 2, 3)): flag(g, "PDF: " + m)
        for m in sorted(set(PLACEHOLDER.findall(full)))[:6]: flag(g, "PDF: leftover placeholder %r" % m)
        # jsPDF report: no word may run past the 18 mm right margin (cards end there). Text measured in the
        # wrong font ran 6+ mm outside the Negotiation Priorities cards until 14 Dec 2026.
        bb = subprocess.run(["pdftotext", "-bbox", pdf, "-"], capture_output=True, text=True).stdout
        pw_ = float((re.search(r'<page width="([\d.]+)"', bb) or [0, 595.28])[1]); lim = pw_ - 18 * 72 / 25.4 + 1.5
        over = [w for x, w in re.findall(r'xMax="([\d.]+)"[^>]*>([^<]+)<', bb) if float(x) > lim]
        if over: flag(g, "PDF: %d word(s) run past the right margin, e.g. %s" % (len(over), over[:5]))
    except Exception as ex:
        flag(g, "risk review export failed: %s" % str(ex)[:160])
    if errs: flag(g, "JS errors: %s" % errs[:3])
    b.close()

# ---- contact sheets: first two pages of every PDF and every Word render
def sheet(kind, files):
    pngs = []
    for f in files:
        base = os.path.splitext(f)[0]
        subprocess.run(["pdftoppm", "-r", "45", "-f", "1", "-l", "2", "-png", f, base + "_pg"], check=False)
        pngs += sorted(glob.glob(base + "_pg*.png"))
    for k in range(0, len(pngs), 8):
        subprocess.run(["montage"] + pngs[k:k+8] + ["-tile", "8x1", "-geometry", "+6+6", "-label", "%f",
                        "%s/sheet_%s_%02d.png" % (OUT, kind, k // 8)], check=False)
pdfs = sorted(f for f in glob.glob(OUT + "/*.pdf") if not f.endswith("_word.pdf"))
words = sorted(glob.glob(OUT + "/*_word.pdf"))
sheet("pdf", pdfs); sheet("word", words)
json.dump(report, open(OUT + "/report.json", "w"), indent=1)
for g in GENS + ["redline"]:
    r = report.get(g, {})
    print("%-24s word=%-40s pdf_pages=%-3s %s" % (g, r.get("word_file", "-"), r.get("pdf_pages", "-"), "OK" if not r.get("issues") else "ISSUES"))
print("\n".join("  - " + f for f in findings) or "  no findings")
print("EXPORT REVIEW: %s" % ("ALL OK" if not findings else "%d finding(s)" % len(findings)))
sys.exit(1 if findings else 0)
