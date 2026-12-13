# -*- coding: utf-8 -*-
"""Build a new Verbatra blog post from a JSON spec, in the house template.

Usage (from the repo root):
    python3 _content/build_blog.py _content/specs/blog-<slug>.json [--check]

--check validates the spec against the registry and rules without writing anything.

Spec (JSON):
{
  "slug": "gst-on-freelance-contracts",          # page becomes blog-<slug>.html; lowercase, hyphens
  "title": "Full headline shown as the H1",
  "seo_title": "Short title for <title>, max 60 chars",   # " | Verbatra" is appended
  "ticker_title": "Optional shorter headline for the homepage ticker (max 70 chars)",
  "nav_label": "Short label for the Blog menu (max 34 chars)",
  "description": "Meta description, 120-160 chars",
  "keywords": ["primary keyword first", "..."],
  "category": "Contracts | Data Protection | Startup Foundations | Litigation | Employment | Property | Compliance | IP | ...",
  "date": "YYYY-MM-DD",
  "read_min": 9,
  "lead": "One-paragraph opening (plain text or inline HTML)",
  "body_html": "<h2>..</h2><p>..</p> ... <figure><svg ...>..</svg><figcaption>..</figcaption></figure> ...",
  "sources": [{"title": "The Indian Contract Act, 1872 (India Code)", "url": "https://www.indiacode.nic.in/..."}],
  "related": ["slug-of-existing-blog", "another-slug"]   # optional; defaults to the two newest posts
}
"""
import io, json, os, re, sys, html, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REG = os.path.join(ROOT, "_content", "registry.json")
TEMPLATE = os.path.join(ROOT, "blog-nda-india-guide.html")
OFFICIAL = ("indiacode.nic.in", "egazette.gov.in", "gov.in", "nic.in", "sci.gov.in", "rbi.org.in", "sebi.gov.in",
            "ipindia.gov.in", "incometaxindia.gov.in", "cbic.gov.in", "legislative.gov.in", "lawmin.gov.in", "barcouncilofindia.org")
BANNED = ["in today's fast-paced", "delve", "navigate the landscape", "game-changer", "game changer", "it is important to note",
          "in conclusion", "unlock the", "embark on", "seamless", "robust"]
SOLICIT = [r"\bhire (us|our lawyer|a lawyer from verbatra)\b", r"\bcontact us for legal (help|advice)\b", r"\bbest lawyer\b",
           r"\btop lawyer\b", r"\bour legal services\b", r"\bbook a consultation\b"]


def r(p): return io.open(os.path.join(ROOT, p), encoding="utf-8").read()
def w(p, s): io.open(os.path.join(ROOT, p), "w", encoding="utf-8").write(s)
def esc(s): return html.escape(s, quote=True)
def words(htm): return len(re.sub(r"<[^>]+>", " ", htm).split())
def fmt_date(d): return datetime.date.fromisoformat(d).strftime("%d %B %Y").lstrip("0")


def validate(spec, reg):
    errs = []
    need = ["slug", "title", "seo_title", "description", "keywords", "category", "date", "read_min", "lead", "body_html", "sources"]
    for k in need:
        if not spec.get(k): errs.append("missing " + k)
    if errs: return errs
    slug = spec["slug"]
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", slug): errs.append("slug must be lowercase-hyphenated")
    if os.path.exists(os.path.join(ROOT, "blog-%s.html" % slug)): errs.append("blog-%s.html already exists" % slug)
    titles = {b["title"].lower() for b in reg["blogs"]}
    if spec["title"].lower() in titles: errs.append("title already used")
    prim = spec["keywords"][0].lower().strip()
    for b in reg["blogs"]:
        if b["keywords"] and b["keywords"][0].lower().strip() == prim:
            errs.append("primary keyword '%s' already used by %s" % (prim, b["slug"]))
        stem_new = set(slug.split("-")); stem_old = set(b["slug"].split("-"))
        if len(stem_new & stem_old) >= max(3, int(0.6 * min(len(stem_new), len(stem_old)))):
            errs.append("slug too close to existing %s" % b["slug"])
    if len(spec["seo_title"]) > 60: errs.append("seo_title over 60 chars")
    if not spec.get("nav_label") or len(spec["nav_label"]) > 34: errs.append("nav_label (max 34 chars) is required for the Blog menu")
    if len(spec.get("ticker_title") or spec["title"]) > 70: errs.append("add a ticker_title of max 70 chars (title is long)")
    if not (110 <= len(spec["description"]) <= 170): errs.append("description should be 110-170 chars (is %d)" % len(spec["description"]))
    n = words(spec["lead"] + spec["body_html"])
    if n < 1100: errs.append("too short: %d words (min 1100)" % n)
    if n > 2600: errs.append("too long: %d words (max 2600)" % n)
    h2 = len(re.findall(r"<h2[ >]", spec["body_html"]))
    if not 4 <= h2 <= 8: errs.append("need 4-8 <h2> sections (has %d)" % h2)
    if "<figure" not in spec["body_html"] or "<svg" not in spec["body_html"]: errs.append("needs at least one <figure> with an inline <svg>")
    for m in re.finditer(r"<svg\b[^>]*>", spec["body_html"]):
        if "viewBox" not in m.group(0): errs.append("every <svg> needs a viewBox")
    if re.search(r"<script\b|on\w+\s*=", spec["body_html"], re.I): errs.append("no scripts or inline event handlers in body_html")
    if len(spec["sources"]) < 2: errs.append("need at least 2 sources")
    if not any(any(d in s.get("url", "") for d in OFFICIAL) for s in spec["sources"]): errs.append("at least one source must be an official government / court site")
    for s in spec["sources"]:
        if not s.get("url", "").startswith("https://"): errs.append("source url must be https: " + s.get("url", ""))
    low = (spec["lead"] + spec["body_html"]).lower()
    for b in BANNED:
        if b in low: errs.append("avoid stock phrase: '%s'" % b)
    for pat in SOLICIT:
        if re.search(pat, low): errs.append("solicitation language not allowed (BCI Rule 36): /%s/" % pat)
    for rel in spec.get("related", []):
        if not os.path.exists(os.path.join(ROOT, "blog-%s.html" % rel)): errs.append("related blog not found: " + rel)
    return errs


def build(spec, reg):
    slug = spec["slug"]; fn = "blog-%s.html" % slug; url = "https://www.verbatra.com/" + fn
    T = r(os.path.relpath(TEMPLATE, ROOT))
    seo = spec["seo_title"] + " | Verbatra"
    kw = ", ".join(spec["keywords"])
    desc = spec["description"]
    # --- head
    T = re.sub(r"<title>.*?</title>", "<title>%s</title>" % esc(seo), T, count=1)
    T = re.sub(r'(<meta name="description" content=")[^"]*', lambda m: m.group(1) + esc(desc), T, count=1)
    T = re.sub(r'(<meta name="keywords" content=")[^"]*', lambda m: m.group(1) + esc(kw), T, count=1)
    T = re.sub(r'(<meta name="author" content=")[^"]*', lambda m: m.group(1) + "Verbatra team", T, count=1)
    T = re.sub(r'(<link rel="canonical" href=")[^"]*', lambda m: m.group(1) + url, T, count=1)
    T = re.sub(r'(<meta property="og:title" content=")[^"]*', lambda m: m.group(1) + esc(seo), T, count=1)
    T = re.sub(r'(<meta property="og:description" content=")[^"]*', lambda m: m.group(1) + esc(desc), T, count=1)
    T = re.sub(r'(<meta property="og:url" content=")[^"]*', lambda m: m.group(1) + url, T, count=1)
    T = re.sub(r'(<meta name="twitter:title" content=")[^"]*', lambda m: m.group(1) + esc(seo), T, count=1)
    T = re.sub(r'(<meta name="twitter:description" content=")[^"]*', lambda m: m.group(1) + esc(desc), T, count=1)
    article_ld = {"@context": "https://schema.org", "@type": "Article", "headline": spec["title"], "description": desc,
                  "image": "https://www.verbatra.com/og-image.png", "datePublished": spec["date"], "dateModified": spec["date"],
                  "author": {"@type": "Organization", "name": "Verbatra team", "url": "https://www.verbatra.com"},
                  "publisher": {"@type": "Organization", "name": "Verbatra", "url": "https://www.verbatra.com",
                                "logo": {"@type": "ImageObject", "url": "https://www.verbatra.com/og-image.png"}},
                  "mainEntityOfPage": {"@type": "WebPage", "@id": url}, "keywords": kw, "articleSection": spec["category"]}
    crumb_ld = {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.verbatra.com/"},
        {"@type": "ListItem", "position": 2, "name": "Blog", "item": "https://www.verbatra.com/blog.html"},
        {"@type": "ListItem", "position": 3, "name": spec["title"], "item": url}]}
    lds = re.findall(r'<script type="application/ld\+json">.*?</script>', T, re.S)
    T = T.replace(lds[0], '<script type="application/ld+json">%s</script>' % json.dumps(article_ld, ensure_ascii=False), 1)
    T = T.replace(lds[1], '<script type="application/ld+json">%s</script>' % json.dumps(crumb_ld, ensure_ascii=False), 1)
    # --- article
    src = "".join('<li><a href="%s" target="_blank" rel="noopener">%s</a></li>' % (esc(s["url"]), esc(s["title"])) for s in spec["sources"])
    article = """<article>
  <div class="article-head">
    <div class="crumb"><a href="/">Home</a><span>&rsaquo;</span><a href="/blog.html">Blog</a><span>&rsaquo;</span>%(cat)s</div>
    <div class="cat">%(cat)s</div>
    <h1>%(title)s</h1>
    <div class="article-meta">
      <div class="author">
        <div class="author-pic"><span style="display:flex;align-items:center;justify-content:center;width:100%%;height:100%%">V</span></div>
        <span>By <b>Verbatra team</b></span>
      </div>
      <span class="dot"></span>
      <span>%(date)s</span>
      <span class="dot"></span>
      <span>%(read)d min read</span>
    </div>
  </div>
  <div class="article-body">
<p class="lead">%(lead)s</p>

%(body)s

<h2>Sources</h2>
<ul class="sources">%(src)s</ul>
<p style="font-size:14px;color:var(--ink-soft)"><i>This article explains the law in general terms as of %(date)s. It is not legal advice for your situation. Laws and rates change; check the current position before you rely on it.</i></p>
</div>
</article>""" % {"cat": esc(spec["category"]), "title": esc(spec["title"]), "date": fmt_date(spec["date"]),
                 "read": int(spec["read_min"]), "lead": spec["lead"], "body": spec["body_html"], "src": src}
    T = re.sub(r"<article>.*?</article>", lambda m: article, T, count=1, flags=re.S)
    # --- author bio -> team box
    team = """<div class="author-bio">
  <div class="author-bio-card">
    <div class="pic"><span style="display:flex">V</span></div>
    <div class="who">
      <h4>Verbatra team</h4>
      <p>Verbatra builds jurisdiction-aware legal document and contract review tools for businesses, and courses with verifiable certificates for emerging legal professionals. Our articles explain how the law works in practice so you can draft and sign with confidence.</p>
      <a href="/#tools">Explore the tools &rarr;</a>
    </div>
  </div>
</div>"""
    T = re.sub(r'<div class="author-bio">.*?</div>\s*</div>\s*</div>', lambda m: team, T, count=1, flags=re.S)
    # --- related
    rel = spec.get("related") or [b["slug"] for b in sorted(reg["blogs"], key=lambda b: b["date"], reverse=True)[:2]]
    cards = ""
    for s_ in rel[:2]:
        b = next((x for x in reg["blogs"] if x["slug"] == s_), None)
        if b: cards += '\n    <a class="related-card" href="blog-%s.html">\n      <div class="cat">%s</div>\n      <h5>%s</h5>\n    </a>' % (b["slug"], esc(b["category"]), esc(b["title"]))
    T = re.sub(r'(<div class="related-grid">).*?(\n  </div>\n</section>)', lambda m: m.group(1) + cards + m.group(2), T, count=1, flags=re.S)
    w(fn, T)
    return fn


def update_indexes(spec, reg):
    slug = spec["slug"]; fn = "blog-%s.html" % slug; url = "https://www.verbatra.com/" + fn
    # blog.html card + Blog JSON-LD
    B = r("blog.html")
    card = """    <a class="post-card" href="%s">
      <div class="cat">%s</div>
      <h2>%s</h2>
      <p class="ex">%s</p>
      <div class="meta"><span>%s</span><span class="dot"></span><span>%d min read</span><span class="dot"></span><span>Verbatra team</span></div>
      <div class="go">Read article <span class="arr">&rarr;</span></div>
    </a>
""" % (fn, esc(spec["category"]), esc(spec["title"]), esc(spec["description"]), fmt_date(spec["date"]), int(spec["read_min"]))
    B = B.replace('<section class="posts">\n', '<section class="posts">\n' + card, 1)
    m = re.search(r'(<script type="application/ld\+json">)(\{"@context": "https://schema.org", "@type": "Blog".*?)(</script>)', B, re.S)
    ld = json.loads(m.group(2))
    ld["blogPost"].insert(0, {"@type": "BlogPosting", "headline": spec["title"], "url": url, "datePublished": spec["date"],
                              "description": spec["description"], "author": {"@type": "Organization", "name": "Verbatra team"}})
    B = B[:m.start(2)] + json.dumps(ld, ensure_ascii=False) + B[m.end(2):]
    w("blog.html", B)
    # homepage ticker: 5 newest titles + first repeated (keyframes expect 6 rows)
    newest = [spec.get("ticker_title") or spec["title"]] + [b.get("ticker_title") or b["title"] for b in sorted(reg["blogs"], key=lambda b: b["date"], reverse=True)]
    newest = [t.replace("\u2014", "&mdash;") for t in newest]
    items = newest[:5] + newest[:1]
    I = r("index.html")
    track = '<div class="bt-track">\n' + "".join('        <div class="bt-item">%s</div>\n' % esc(t).replace("&amp;mdash;", "&mdash;") for t in items) + "      </div>"
    I = re.sub(r'<div class="bt-track">.*?</div>\s*</div>', lambda m: track + "\n    </div>", I, count=1, flags=re.S)
    w("index.html", I)
    # sitemap
    S = r("sitemap.xml")
    if fn not in S:
        S = S.replace("</urlset>", '  <url><loc>%s</loc><lastmod>%s</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>\n</urlset>' % (url, spec["date"]))
        w("sitemap.xml", S)
    # registry
    reg["blogs"].append({"slug": slug, "file": fn, "title": spec["title"], "ticker_title": spec.get("ticker_title", ""), "nav_label": esc(spec["nav_label"]),
                         "category": spec["category"], "date": spec["date"], "keywords": spec["keywords"],
                         "sections": re.findall(r"<h2[^>]*>(.*?)</h2>", spec["body_html"]), "summary": spec["description"],
                         "sources": [s["url"] for s in spec["sources"]]})
    json.dump(reg, io.open(REG, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    sys.path.insert(0, os.path.join(ROOT, "_content")); import sync_nav; sync_nav.sync()


if __name__ == "__main__":
    spec = json.load(io.open(sys.argv[1], encoding="utf-8"))
    reg = json.load(io.open(REG, encoding="utf-8"))
    errs = validate(spec, reg)
    if errs:
        print("SPEC REJECTED:"); [print("  - " + e) for e in errs]; sys.exit(1)
    if "--check" in sys.argv:
        print("spec OK (%d words)" % words(spec["lead"] + spec["body_html"])); sys.exit(0)
    fn = build(spec, reg)
    update_indexes(spec, reg)
    print("built", fn, "and updated blog.html, index.html ticker, sitemap.xml, registry.json and the site menus")
