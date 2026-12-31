# -*- coding: utf-8 -*-
"""Share previews (og:image) for every blog, tool and main page.

Arnav (22 Dec 2026): a shared link must show a preview of THAT page (the blog, the tool...), not the
website's general picture. This script makes one 1200x630 JPEG per page in /og/ and points the page's
og:image / twitter:image (and the blog Article JSON-LD image) at it.

- Blogs come from _content/registry.json; the picture shows the blog's own headline (its <h1>).
- Tools and main pages are listed below. Courses (from the registry) get og/course-<id>.jpg, shared by the
  landing page and all its module and quiz pages (24 Dec 2026; the old og-course-<id>.png were the pre-redesign
  green theme). The homepage keeps og-image.png.
- Run:  python3 _content/build_og.py          (makes missing/changed pictures, updates the tags)
        python3 _content/build_og.py --check  (no changes; exit 1 if a page is out of date) — QA check 35
- _content/sync_nav.py runs it after every blog/course build, so a new blog gets its picture by itself.
Pictures are only re-made when their text changes (hash in _content/og_manifest.json).
"""
import glob, hashlib, html, io, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://www.verbatra.com"
MANIFEST = os.path.join(ROOT, "_content", "og_manifest.json")

TOOLS = {
    "auto-redline.html": ("CONTRACT INTELLIGENCE", "Contract Negotiator and Redliner", "Your side marked up in Word · tracked changes · comments ready to send"),
    "redline.html": ("CONTRACT INTELLIGENCE", "Contract Risk Review Report", "Upload a contract · every risk graded by severity · Word and PDF report"),
    "playbook.html": ("CONTRACT INTELLIGENCE", "Playbook Creator", "Preferred, fallback and walk-away positions for every clause"),
    "nda.html": ("CONTRACT TOOL", "NDA Generator", "Mutual or one-way NDA · 45 jurisdictions · Word and PDF"),
    "msa.html": ("CONTRACT TOOL", "Master Service Agreement", "SOWs, fees, service levels, liability and IP · 45 jurisdictions"),
    "dpa.html": ("CONTRACT TOOL", "Data Processing Agreement", "DPDP Act, GDPR and 18 data-protection regimes · Word and PDF"),
    "consultancy.html": ("CONTRACT TOOL", "Consultancy Agreement", "Fees, IP, confidentiality and contractor status · 45 jurisdictions"),
    "employment.html": ("CONTRACT TOOL", "Employment Contract", "Role, pay, probation, leave and exit terms · 45 jurisdictions"),
    "rent.html": ("CONTRACT TOOL", "Rent / Lease Agreement", "Rent, deposit, maintenance and exit terms · 45 jurisdictions"),
    "saledeed.html": ("CONTRACT TOOL", "Sale Deed", "Property sale deed with schedule, covenants and signature blocks"),
    "poa.html": ("CONTRACT TOOL", "Power of Attorney", "General or special power of attorney with witness and execution blocks"),
    "legal-warning.html": ("NOTICE TOOL", "Legal Warning Notice", "A firm pre-litigation warning · 45 jurisdictions · Word and PDF"),
    "legal-notice.html": ("NOTICE TOOL", "Legal Notice", "A formal notice for breach, unpaid dues or default · Word and PDF"),
    "section-138-notice.html": ("NOTICE TOOL", "Section 138 Cheque Bounce Notice", "Statutory demand notice under the Negotiable Instruments Act, 1881"),
    "trademark-cease-desist.html": ("NOTICE TOOL", "Trademark Cease & Desist", "Stop the use of a mark that infringes your registered trademark"),
}
PAGES = {
    "openings.html": ("CAREERS", "Legal Openings", "Legal & compliance roles across India · refreshed daily · apply at the source"),
    "redline-practice.html": ("PRACTICE", "Contract Redlining Practice", "Mark up a real-style draft · get a score · compare with model answers"),
    "courses.html": ("VERBATRA COURSES", "Courses on commercial law & compliance", "Short modules · final quiz · completion badge · verified certificate"),
    "blog.html": ("THE VERBATRA BLOG", "Legal writing for the people who actually run businesses", "Contracts, compliance and disputes in plain English"),
    "pricing.html": ("PRICING", "Simple plans", "5 free credits a month · plans from ₹999 · cancel anytime"),
    "course-verify.html": ("VERBATRA CERTIFICATE", "Verify a Verbatra certificate", "Enter a certificate ID to check who earned it, and when"),
    "contact.html": ("CONTACT", "Get in touch", "Questions about the tools, courses, certificates or billing"),
    "founder.html": ("FOUNDER'S VISION", "Run your business. Leave the legal to us.", "Arnav Bhardwaj, Founder of Verbatra"),
    "terms.html": ("POLICIES", "Terms of Use", "The terms for using Verbatra's tools, courses and plans"),
    "privacy.html": ("POLICIES", "How we handle your data", "Verbatra's privacy policy"),
    "refund-policy.html": ("POLICIES", "Cancellation & refund policy", "Cancel anytime · refunds only for charges made in error"),
}


def text(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s))).strip()


def fmt_date(d):
    import datetime
    try:
        x = datetime.date.fromisoformat(d); return "%d %s %d" % (x.day, x.strftime("%B"), x.year)
    except Exception:
        return d


def specs():
    out = {}
    reg = json.load(io.open(os.path.join(ROOT, "_content", "registry.json"), encoding="utf-8"))
    for b in reg["blogs"]:
        fp = os.path.join(ROOT, b["file"])
        if not os.path.exists(fp): continue
        s = io.open(fp, encoding="utf-8").read()
        m = re.search(r"<h1[^>]*>(.*?)</h1>", s, re.S)
        head = text(m.group(1)) if m else b["title"]
        rt = re.search(r"(\d+)\s*min read", s)
        meta = "By Verbatra team · " + fmt_date(b.get("date", "")) + (" · %s min read" % rt.group(1) if rt else "")
        out[b["file"]] = {"img": "og/blog-%s.jpg" % b["slug"], "label": "VERBATRA BLOG · " + b.get("category", "").upper(),
                          "head": head, "sub": meta}
    # courses (24 Dec 2026, Arnav: course previews were still the old green theme): one dark picture per course,
    # used by its landing page and by every module and quiz page of that course
    for c in reg["courses"]:
        land = "course-%s.html" % c["id"]
        if not os.path.exists(os.path.join(ROOT, land)): continue
        eb = text(c.get("eyebrow", ""))
        cat = eb.split("\u2014")[-1].strip() if "\u2014" in eb else (eb.split("\u00b7")[0].strip() or "Course")
        nm = len(glob.glob(os.path.join(ROOT, "course-%s-m[0-9]*.html" % c["id"])))
        sp = {"img": "og/course-%s.jpg" % c["id"], "label": "VERBATRA COURSE · " + cat.upper(), "head": text(c["title"]),
              "sub": "%d modules · 3 quizzes · free badge on passing · verified certificate" % nm, "foot": "Free to study"}
        for f in [land] + sorted(os.path.basename(x) for x in glob.glob(os.path.join(ROOT, "course-%s-[mq][0-9]*.html" % c["id"]))):
            out[f] = sp
    for f, (l, h, sub) in TOOLS.items():
        out[f] = {"img": "og/tool-%s.jpg" % f[:-5], "label": "VERBATRA · " + l, "head": h, "sub": sub, "foot": "Draft in minutes · Word and PDF"}
    for f, (l, h, sub) in PAGES.items():
        out[f] = {"img": "og/page-%s.jpg" % f[:-5], "label": l, "head": h, "sub": sub}
    return out


TEMPLATE = """<!doctype html><html><head><meta charset="utf-8"><style>
__FONTS__
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1200px;height:630px;overflow:hidden}
body{background:#070b16;font-family:'Inter',sans-serif;color:#eaf0ff;position:relative}
.bg{position:absolute;inset:0;background:
 radial-gradient(620px 420px at 92% 8%,rgba(64,102,170,.55),transparent 70%),
 radial-gradient(520px 380px at 4% 100%,rgba(86,62,140,.45),transparent 70%),
 radial-gradient(700px 400px at 55% 70%,rgba(30,30,40,.6),transparent 70%)}
.wrap{position:absolute;left:80px;right:80px;top:56px;bottom:56px;display:flex;flex-direction:column}
.main{margin:auto 0;padding-bottom:10px}
.label{font-size:19px;font-weight:600;letter-spacing:.26em;color:#6ea8ff;text-transform:uppercase}
.head{margin-top:30px;font-family:'Space Grotesk',sans-serif;font-weight:700;letter-spacing:-.02em;line-height:1.14;color:#f1f4ff;max-height:300px}
.rule{width:120px;height:3px;background:#d8b36a;margin:28px 0 22px}
.sub{font-size:25px;color:#a9b4cc;line-height:1.35}
.foot{display:flex;justify-content:space-between;align-items:flex-end}
.mark{font-family:'Fraunces',serif;font-weight:600;letter-spacing:-.02em;font-size:40px;color:#f1f4ff}
.mark i{font-style:normal;color:#d8b36a}
.url{font-size:21px;color:#d8b36a;font-weight:600}
.f2{font-size:19px;color:#8f9bb5;margin-bottom:4px}
.bar{position:absolute;left:0;right:0;bottom:0;height:8px;background:linear-gradient(90deg,#6ea8ff,#9b7bff 45%,#d8b36a)}
</style></head><body><div class="bg"></div><div class="wrap">
<div class="main"><div class="label">__LABEL__</div><div class="head" id="h">__HEAD__</div><div class="rule"></div><div class="sub">__SUB__</div></div>
<div class="foot"><div class="mark">Verbatra<i>.</i></div>__FOOT__<div class="url">verbatra.com</div></div>
</div><div class="bar"></div>
<script>document.fonts.ready.then(function(){var h=document.getElementById('h'),s=72;h.style.fontSize=s+'px';
while(h.scrollHeight>h.clientHeight+8&&s>38){s-=2;h.style.fontSize=s+'px';}
document.title='ok';});</script></body></html>"""


def render(items):
    from playwright.sync_api import sync_playwright
    os.makedirs(os.path.join(ROOT, "og"), exist_ok=True)
    sys.path.insert(0, os.path.join(ROOT, "_content", "brand")); import themeb
    FONTS = themeb.font_css()  # Theme B fonts (29 Dec 2026, Arnav: previews in the new theme, real fonts too)
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1200, "height": 630}, device_scale_factor=1)
        for f, sp in items:
            e = lambda x: html.escape(x)
            doc = (TEMPLATE.replace("__LABEL__", e(sp["label"])).replace("__HEAD__", e(sp["head"]))
                   .replace("__SUB__", e(sp["sub"])).replace("__FOOT__", '<div class="f2">%s</div>' % e(sp["foot"]) if sp.get("foot") else ""))
            pg.set_content(doc.replace("__FONTS__", FONTS)); pg.evaluate("document.fonts.ready"); pg.wait_for_function("document.title==='ok'")
            pg.screenshot(path=os.path.join(ROOT, sp["img"]), type="jpeg", quality=86)
        b.close()


def sig(sp):
    return hashlib.sha1(json.dumps([sp, TEMPLATE], sort_keys=True).encode()).hexdigest()[:16]


def set_tags(s, sp):
    url = SITE + "/" + sp["img"]; alt = html.escape(sp["head"] + " | Verbatra", quote=True)
    # drop every old og:image* / twitter:image* line, then write one clean block after og:url
    s = re.sub(r'\n?[ \t]*<meta (?:property="og:image(?::[a-z]+)?"|name="twitter:image(?::alt)?") content="[^"]*">', "", s)
    block = ('\n<meta property="og:image" content="%s">\n<meta property="og:image:type" content="image/jpeg">'
             '\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">'
             '\n<meta property="og:image:alt" content="%s">' % (url, alt))
    s, n = re.subn(r'(<meta property="og:url" content="[^"]*">)', lambda m: m.group(1) + block, s, count=1)
    if not n: s = s.replace("</head>", block + "\n</head>", 1)
    tw = '\n<meta name="twitter:image" content="%s">\n<meta name="twitter:image:alt" content="%s">' % (url, alt)
    s, n = re.subn(r'(<meta name="twitter:description" content="[^"]*">)', lambda m: m.group(1) + tw, s, count=1)
    if not n: s = s.replace("</head>", tw + "\n</head>", 1)
    # Article JSON-LD picture (blogs); the publisher logo stays the site picture
    s = re.sub(r'("@type": "Article"[^<]*?"image": ")[^"]*(")', lambda m: m.group(1) + url + m.group(2), s, count=1)
    return s


def build(check=False):
    man = json.load(io.open(MANIFEST, encoding="utf-8")) if os.path.exists(MANIFEST) else {}
    sp_all = specs(); todo = []; changed = []
    for f, sp in sp_all.items():
        if man.get(sp["img"]) != sig(sp) or not os.path.exists(os.path.join(ROOT, sp["img"])): todo.append((f, sp))
    if todo:
        changed += [sp["img"] for _, sp in todo]
        if not check:
            render(todo)
            for _, sp in todo: man[sp["img"]] = sig(sp)
            io.open(MANIFEST, "w", encoding="utf-8").write(json.dumps(man, indent=1, sort_keys=True) + "\n")
    for f, sp in sp_all.items():
        fp = os.path.join(ROOT, f); s = io.open(fp, encoding="utf-8").read(); n = set_tags(s, sp)
        if n != s:
            changed.append(f)
            if not check: io.open(fp, "w", encoding="utf-8").write(n)
    return changed


if __name__ == "__main__":
    ch = build(check="--check" in sys.argv)
    if "--check" in sys.argv:
        if ch: print("SHARE PREVIEWS OUT OF DATE (%d): %s — run python3 _content/build_og.py" % (len(ch), ", ".join(ch[:8]))); sys.exit(1)
        print("share previews up to date"); sys.exit(0)
    print("share previews: %d updated" % len(ch))
