"""Word engine (/verbatra-docx-engine.js) in a real browser on difficult .docx files. For every file and hundreds of random edits:
accepting all changes gives exactly the new text, rejecting all gives back the original text AND formatting, comments are anchored,
and a second party can redline an already redlined file. Needs python-docx, lxml, /tmp/vendor/jz (JSZip)."""
import base64, copy, http.server, io, os, random, re, subprocess, sys, threading, zipfile
try: import docx
except ImportError: subprocess.run([sys.executable, "-m", "pip", "install", "-q", "--break-system-packages", "python-docx"], check=True); import docx
from docx.enum.text import WD_BREAK
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn, nsdecls
from docx.shared import Pt, RGBColor
from lxml import etree
from playwright.sync_api import sync_playwright
REPO = os.environ.get("REPO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__))); JZ = "/tmp/vendor/jz/package/dist/jszip.min.js"
if not os.path.exists(JZ): os.makedirs("/tmp/vendor/jz", exist_ok=True); subprocess.run("cd /tmp/vendor && npm pack jszip@3.10.1 -q >/dev/null 2>&1 && tar xzf jszip-3.10.1.tgz -C jz", shell=True)
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
R = random.Random(7); bad = []
def ok(n, c, d=""):
    if not c: bad.append(n); print("DOCX FAIL", n, str(d)[:400])

# ---------- difficult files ----------
def fixture(kind):
    d = docx.Document(); d.add_heading("Services Agreement", 1); d.sections[0].header.paragraphs[0].text = "Confidential draft"
    p = d.add_paragraph("This Agreement is made on 1 January 2027 between "); p.add_run("Alpha Private Limited").bold = True; p.add_run(" (the \u201c"); r = p.add_run("Provider"); r.bold = True; r.italic = True; p.add_run("\u201d) and Beta Limited.")
    for t in ("The Provider shall deliver the Services within thirty (30) days.", "The Customer\u2019s liability shall be unlimited, in any case whatsoever.", "Fees are INR 5,00,000 per month; late payment carries 18% interest."): d.add_paragraph(t, style="List Number")
    p = d.add_paragraph(); p.add_run("Term.").bold = True; p.add_run("\tThis Agreement continues for five (5) years"); r = p.add_run(" and renews automatically"); r.font.color.rgb = RGBColor(200, 0, 0); r.underline = True; p.add_run(" unless terminated.")
    t = d.add_table(2, 2); t.style = "Table Grid"; t.cell(0, 0).text = "Milestone"; t.cell(0, 1).text = "Payment"; t.cell(1, 0).text = "Go-live of the software"; t.cell(1, 1).text = "50% of the fee"
    p = d.add_paragraph("Line one of the address"); p.add_run().add_break(WD_BREAK.LINE); p.add_run("Line two, Gurugram"); d.add_paragraph("")
    d.add_paragraph("Either party may terminate on ninety days\u2019 notice."); d.add_paragraph("Signed for and on behalf of the parties.")
    if kind == "fragmented":                         # what Word saves after years of editing
        for p in d.element.body.iter(W + "p"):
            for r in list(p.findall(W + "r")):
                ts = r.findall(W + "t")
                if len(ts) != 1 or not ts[0].text or len(r.findall("*")) > 2: continue
                s, at = ts[0].text, 0; prev = r
                while at < len(s):
                    n = R.randint(1, 7); x = copy.deepcopy(r); tt = x.find(W + "t"); tt.text = s[at:at + n]; tt.set("{http://www.w3.org/XML/1998/namespace}space", "preserve"); x.set(W + "rsidR", "00%06X" % R.randrange(1 << 24)); prev.addnext(x); prev = x; at += n
                    if R.random() < .3: e = OxmlElement("w:proofErr"); e.set(qn("w:type"), "spellStart"); prev.addnext(e); prev = e
                p.remove(r)
    if kind == "fields":
        p = d.paragraphs[4]
        for x in ('<w:r %s><w:t xml:space="preserve"> See clause </w:t></w:r>', '<w:r %s><w:fldChar w:fldCharType="begin"/></w:r>', '<w:r %s><w:instrText xml:space="preserve"> REF _Ref1 \\r \\h </w:instrText></w:r>', '<w:r %s><w:fldChar w:fldCharType="separate"/></w:r>', '<w:r %s><w:t>4.2</w:t></w:r>', '<w:r %s><w:fldChar w:fldCharType="end"/></w:r>', '<w:r %s><w:t xml:space="preserve"> for details.</w:t></w:r>'): p._p.append(parse_xml(x % nsdecls("w")))
        p = d.paragraphs[-1]; rid = d.part.relate_to("https://www.example.com/", "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink", is_external=True)
        p._p.append(parse_xml('<w:hyperlink %s r:id="%s"><w:r><w:t>terms on the website</w:t></w:r></w:hyperlink>' % (nsdecls("w", "r"), rid)))
        p._p.append(parse_xml('<w:sdt %s><w:sdtContent><w:r><w:t xml:space="preserve"> and the date field</w:t></w:r></w:sdtContent></w:sdt>' % nsdecls("w")))
    b = io.BytesIO(); d.save(b); return b.getvalue()

# ---------- what Word does on Accept all / Reject all ----------
def body(b): return etree.fromstring(zipfile.ZipFile(io.BytesIO(b)).read("word/document.xml"))
def settle(root, accept):
    gone, stay = ("del", "ins") if accept else ("ins", "del")
    for p in list(root.iter(W + "p")):
        m = p.find(W + "pPr/" + W + "rPr/" + W + gone); p.set("gone", "1" if m is not None else "")
        for k in ("ins", "del"):
            for x in p.findall(W + "pPr/" + W + "rPr/" + W + k): x.getparent().remove(x)
    for x in list(root.iter(W + gone)): x.getparent().remove(x)
    while True:
        x = next(root.iter(W + stay), None)
        if x is None: break
        par, i = x.getparent(), x.getparent().index(x)
        for c in list(x): par.insert(i, c); i += 1
        par.remove(x)
    for x in root.iter(W + "delText"): x.tag = W + "t"
    for x in list(root.iter(W + "commentRangeStart", W + "commentRangeEnd")): x.getparent().remove(x)
    for x in list(root.iter(W + "commentReference")): r = x.getparent(); r.getparent().remove(r)
    return root
def paras(root):                                     # [(text, [(char, formatting)...])]; a paragraph whose mark is gone joins the next
    out, carry = [], []
    for p in root.iter(W + "p"):
        cs = list(carry); carry = []
        for r in p.iter(W + "r"):
            f = r.find(W + "rPr"); f = b"" if f is None else etree.tostring(f, method="c14n")
            for c in r:
                t = c.text or "" if c.tag == W + "t" else "\t" if c.tag == W + "tab" else "\n" if c.tag == W + "br" else ""
                cs += [(x, f) for x in t]
        if p.get("gone"): carry = cs; continue
        out.append(("".join(c for c, _ in cs), cs))
    return out

# curly or straight quotes and doubled spaces do not count as a change
NZ = lambda x: re.sub(" +", " ", re.sub("[\u2018\u2019]", "'", re.sub("[\u201c\u201d]", '"', x)))
WORDS = "reasonable party written notice direct losses capped twelve months fees Customer Provider mutual agreement except where law requires, not more than INR 10,00,000 (the \u201cCap\u201d); promptly".split()
def mutate(t):
    w = re.findall(r"\s+|\S+", t); k = R.randint(1, 3)
    for _ in range(k):
        if not w: w = [" ".join(R.sample(WORDS, 3))]; continue
        i = R.randrange(len(w)); a = R.random()
        if a < .35: del w[i:i + R.randint(1, 6)]
        elif a < .7: w[i:i + R.choice([0, 1, 2, 4])] = [" ", " ".join(R.sample(WORDS, R.randint(1, 5))), " "]
        elif a < .8: w = [R.choice(WORDS), " "] + w
        elif a < .9: w = w + [" ", R.choice(WORDS), "."]
        else: w = re.findall(r"\s+|\S+", " ".join(R.sample(WORDS, 6)))
    return "".join(w)
class H(http.server.SimpleHTTPRequestHandler):
    def do_GET(s):
        b = b"<!doctype html><title>x</title>"; s.send_response(200); s.send_header("Content-Type", "text/html"); s.end_headers(); s.wfile.write(b)
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
JS = """async ([b, edits, who]) => { const u = Uint8Array.from(atob(b), c => c.charCodeAt(0)); const d = await VBDocx.open(u.buffer); if (!edits) return d.paragraphs;
  const rep = d.apply(edits, who).map(r => r.changed); const o = await d.save('uint8array'); let s = ''; for (let i = 0; i < o.length; i += 9000) s += String.fromCharCode(...o.subarray(i, i + 9000)); return [btoa(s), rep]; }"""
VF = """async ([a, b, who]) => { const u = x => Uint8Array.from(atob(x), c => c.charCodeAt(0)).buffer; return VBDocx.verify(u(a), u(b), who); }"""
def tamper(b, a, c):
    i, o = zipfile.ZipFile(io.BytesIO(b)), io.BytesIO(); z = zipfile.ZipFile(o, "w")
    for n in i.namelist(): d = i.read(n); z.writestr(n, d.replace(a, c, 1) if n == "word/document.xml" else d); assert n != "word/document.xml" or a in d
    z.close(); return o.getvalue()
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); g = br.new_page(); g.goto("http://127.0.0.1:%d/" % srv.server_port)
    g.add_script_tag(path=JZ); g.add_script_tag(path=REPO + "/verbatra-docx-engine.js"); n = 0
    enc = lambda b: base64.b64encode(b).decode(); last = {}
    def run(b, edits, who): r = g.evaluate(JS, [enc(b), edits, who]); return base64.b64decode(r[0]), r[1]
    def check(name, b, edits, who):
        global n; n += 1
        P = g.evaluate(JS, [enc(b), None, None]); base = paras(settle(body(b), True)); src = [q["text"].replace("\u2011", "-") for q in P]
        o, rep = run(b, edits, who); by = {e["p"]: e for e in edits if "p" in e}; add = {e["after"]: e for e in edits if "after" in e}
        want, carry = [], ""
        for i, q in enumerate(P):
            e = by.get(i, {}); 
            if not e.get("remove"): want.append(e.get("text", q["text"]))
            elif q["inTable"] or i in keep(b): want.append("")
            for x in add.get(i, {}).get("paras", []): want.append(x["text"].replace("**", ""))
        nz = lambda a: [NZ(x) for x in a]
        got = [t for t, _ in paras(settle(body(o), True))]; ok(name + ": accept all = new text", nz(got) == nz(want), [(a, c) for a, c in zip(got, want) if a != c][:2] or (len(got), len(want)))
        if not any(True for _ in body(b).iter(W + "ins", W + "del")): rj = paras(settle(body(o), False)); ok(name + ": reject all = original text and formatting", rj == base, [(a[0], c[0]) for a, c in zip(rj, base) if a != c][:2])
        dt = etree.fromstring(zipfile.ZipFile(io.BytesIO(o)).read("word/document.xml")); mine = next(({"author": e.get(W + "author"), "date": e.get(W + "date")} for e in dt.iter(W + "ins", W + "del")), None)
        if mine: ok(name + ": the page's own check passes", g.evaluate(VF, [enc(b), enc(o), mine])["ok"])
        z = zipfile.ZipFile(io.BytesIO(o)); X = body(o); cm = [e for e, r in zip(edits, rep) if e.get("comment") and r]
        if cm:
            ids = [c.get(W + "id") for c in etree.fromstring(z.read("word/comments.xml"))]
            for tag in ("commentRangeStart", "commentRangeEnd", "commentReference"): ok(name + ": every comment is anchored", sorted(ids) == sorted(e.get(W + "id") for e in X.iter(W + tag)), tag)
        ch = [e.get(W + "id") for e in X.iter(W + "ins", W + "del")]; ok(name + ": change ids are unique", len(ch) == len(set(ch))); ok(name + ": no nested insertions", not [e for e in X.iter(W + "ins") if any(a.tag == W + "ins" for a in e.iterancestors())])
        for f in zipfile.ZipFile(io.BytesIO(b)).namelist():
            if f not in ("word/document.xml", "word/comments.xml", "[Content_Types].xml", "word/_rels/document.xml.rels") and not f.endswith("/"): ok(name + ": other parts untouched", z.read(f) == zipfile.ZipFile(io.BytesIO(b)).read(f), f)
        return o
    def keep(b):                                     # paragraphs that cannot be removed: last in a cell or before a table / the section end
        r = set()
        for i, p in enumerate(body(b).iter(W + "p")):
            s = p.getnext()
            if s is None or s.tag != W + "p": r.add(i)
        return r
    def edits_for(P, b):
        E = []
        for q in P:
            a = R.random(); c = {"comment": "Reason %d" % q["i"]} if R.random() < .6 else {}
            if a < .45: E.append(dict(p=q["i"], text=mutate(q["text"]), **c))
            elif a < .55 and q["text"] and not q["inTable"]: E.append(dict(p=q["i"], remove=True, **c))
            if not q["inTable"] and R.random() < .15: E.append(dict(after=q["i"], paras=[{"text": "**New clause.** " + " ".join(R.sample(WORDS, 6)), "like": 3}, {"text": "Second part."}], **c))
        return E
    b0 = fixture("plain"); who0 = {"author": "A", "date": "2026-12-31T10:00:00Z"}; ok("own check: same file passes", g.evaluate(VF, [enc(b0), enc(b0), who0])["ok"])
    for what, x, y in (("a lost bold", b"<w:b/>", b""), ("a changed word", b"thirty", b"ninety"), ("a changed colour", b"C80000", b"00C800"), ("a changed style", b"ListNumber", b"ListBullet")):
        ok("own check: refuses " + what, not g.evaluate(VF, [enc(b0), enc(tamper(b0, x, y)), who0])["ok"])
    for kind in ("plain", "fragmented", "fields"):
        for k in range(60):
            b = fixture(kind); P = g.evaluate(JS, [enc(b), None, None]); o = check("%s %d" % (kind, k), b, edits_for(P, b), {"author": "Tarang (Recipient)", "initials": "TR"}); last[kind] = o
            if k % 3 == 0:                           # the other side answers on top of our redline
                P2 = g.evaluate(JS, [enc(o), None, None]); E2 = [dict(p=q["i"], text=mutate(q["text"]), comment="Reply") for q in P2 if q["text"] and R.random() < .4]
                r2, _ = run(o, E2, {"author": "Bluemarket"}); X = body(r2); by = {e["p"]: e["text"] for e in E2}
                A = {q["i"]: q["text"] for q in g.evaluate(JS, [enc(r2), None, None])}
                nz = NZ
                ok("%s %d: second round text" % (kind, k), all(nz(A[i]) == nz(by.get(i, q["text"])) for i, q in enumerate(P2)), [(A[i], by.get(i)) for i, q in enumerate(P2) if nz(A[i]) != nz(by.get(i, q["text"]))][:1])
                ok("%s %d: second round keeps valid nesting" % (kind, k), not [e for e in X.iter(W + "ins") if any(a.tag == W + "ins" for a in e.iterancestors())]); last[kind + "2"] = r2; n += 1
    for name, data, code in (("text file", b"hello", "not_docx"), ("old .doc", bytes([0xD0, 0xCF, 0x11, 0xE0]) + b"0" * 600, "old_or_locked")):
        e = g.evaluate("async b => { try { await VBDocx.open(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer); return 'opened' } catch (x) { return x.code } }", enc(data)); ok(name + " refused clearly", e == code, e)
    br.close()
out = os.environ.get("KEEP")
if out:
    for k, v in last.items(): open("%s/%s.docx" % (out, k), "wb").write(v)
print("DOCX: %d files redlined, %s" % (n, "%d FAILED" % len(bad) if bad else "all correct")); sys.exit(1 if bad else 0)
