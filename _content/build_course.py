# -*- coding: utf-8 -*-
"""Build a new Verbatra certificate course from a JSON spec, in the exact format of the existing courses
(6 reading modules, Quiz 1 after Module 3, Quiz 2 final assessment with certificate, Quiz 3 advanced optional).
The NDA Drafting Masterclass pages are used as the layout templates; their nav, styles and scripts are kept.

Usage (from the repo root):
    python3 _content/build_course.py _content/specs/course-<id>.json [--check]

Spec (JSON):
{
  "id": "gst-for-service-businesses",       # page ids: course-<id>.html, course-<id>-m1..m6.html, -q1..q3.html
  "title": "GST for Service Businesses",
  "nav_label": "Short label for the Courses menu (max 34 chars)",
  "number": 11,                              # "Course 11 — <category>"
  "category": "Compliance",
  "level": "Beginner | Intermediate | Advanced",
  "card_desc": "One-line description for the courses page card (max 170 chars)",
  "lede": "2-3 sentence course intro on the landing page",
  "description": "Meta description for the landing page (120-170 chars)",
  "hours": "2.5",                            # shown as 'approx 2.5 hr'
  "learn": "Paragraph: what you will learn",
  "who": "Paragraph: who this course is for",
  "prereq": "Optional sentence on prerequisites",
  "sources": [{"title": "...", "url": "https://..."}],
  "modules": [  # exactly 6
    {"title": "...", "minutes": 12, "description": "Meta description (120-170 chars)", "lead": "Opening paragraph", "body_html": "<h2>..</h2><p>..</p>..."}
  ],
  "quizzes": [  # exactly 3: [mid-course (5 Q), final (10 Q), advanced (5 Q)]
    {"intro": "Tests Modules 1 to 3. After this, continue to Module 4.",
     "questions": [{"q": "Question text", "options": ["A", "B", "C", "D"], "correct": 1, "explain": "Why the answer is right"}]}
  ]
}
"""
import io, json, os, re, sys, html, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REG = os.path.join(ROOT, "_content", "registry.json")
TPL_ID, TPL_TITLE = "nda-drafting", "NDA Drafting Masterclass"
QUIZ_TITLES = ["Quiz 1 — Mid-Course", "Quiz 2 — Final Assessment", "Quiz 3 — Advanced (Optional)"]
QUIZ_SIZES = [5, 10, 5]
OFFICIAL = ("gov.in", "nic.in", "sci.gov.in", "rbi.org.in", "sebi.gov.in", "barcouncilofindia.org")
BANNED = ["in today's fast-paced", "delve", "navigate the landscape", "game-changer", "it is important to note", "unlock the", "embark on"]
SOLICIT = [r"\bhire (us|our lawyer)\b", r"\bcontact us for legal (help|advice)\b", r"\bbest lawyer\b", r"\bour legal services\b", r"\bbook a consultation\b"]


def r(p): return io.open(os.path.join(ROOT, p), encoding="utf-8").read()
def w(p, s): io.open(os.path.join(ROOT, p), "w", encoding="utf-8").write(s)
def esc(s): return html.escape(s, quote=True)
def words(h): return len(re.sub(r"<[^>]+>", " ", h).split())
def code_of(cid): return "".join(p[0] for p in cid.split("-")).upper()


def validate(spec, reg):
    e = []
    for k in ["id", "title", "number", "category", "level", "card_desc", "lede", "description", "hours", "learn", "who", "sources", "modules", "quizzes"]:
        if not spec.get(k): e.append("missing " + k)
    if e: return e
    cid = spec["id"]
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", cid): e.append("id must be lowercase-hyphenated")
    if os.path.exists(os.path.join(ROOT, "course-%s.html" % cid)): e.append("course-%s.html already exists" % cid)
    if spec["title"].lower() in {c["title"].lower() for c in reg["courses"]}: e.append("title already used")
    code = code_of(cid)
    if not re.fullmatch(r"[A-Z0-9]{1,8}", code): e.append("certificate code '%s' invalid" % code)
    if code in {c["cert_code"] for c in reg["courses"]}: e.append("certificate code %s already used; pick another id" % code)
    if len(spec["modules"]) != 6: e.append("need exactly 6 modules")
    if len(spec["quizzes"]) != 3: e.append("need exactly 3 quizzes")
    if len(spec["card_desc"]) > 170: e.append("card_desc over 170 chars")
    if not spec.get("nav_label") or len(spec["nav_label"]) > 34: e.append("nav_label (max 34 chars) is required for the Courses menu")
    if int(spec["number"]) != max(c.get("number", 0) for c in reg["courses"]) + 1: e.append("number must be %d (next course number)" % (max(c.get("number", 0) for c in reg["courses"]) + 1))
    if not (110 <= len(spec["description"]) <= 170): e.append("landing description should be 110-170 chars")
    for i, m in enumerate(spec["modules"], 1):
        for k in ["title", "minutes", "description", "lead", "body_html"]:
            if not m.get(k): e.append("module %d missing %s" % (i, k))
        n = words(m.get("lead", "") + m.get("body_html", ""))
        if n < 1100: e.append("module %d too short (%d words, min 1100)" % (i, n))
        if len(re.findall(r"<h2[ >]", m.get("body_html", ""))) < 3: e.append("module %d needs at least 3 <h2> sections" % i)
        if re.search(r"<script\b|on\w+\s*=", m.get("body_html", ""), re.I): e.append("module %d: no scripts/handlers" % i)
        for svg in re.findall(r"<svg\b[^>]*>", m.get("body_html", "")):
            if "viewBox" not in svg: e.append("module %d: every <svg> needs a viewBox" % i)
    for qi, q in enumerate(spec["quizzes"]):
        qs = q.get("questions", [])
        if len(qs) != QUIZ_SIZES[qi]: e.append("quiz %d needs %d questions (has %d)" % (qi + 1, QUIZ_SIZES[qi], len(qs)))
        for j, x in enumerate(qs, 1):
            if len(x.get("options", [])) != 4: e.append("quiz %d Q%d needs 4 options" % (qi + 1, j))
            if not isinstance(x.get("correct"), int) or not 0 <= x["correct"] <= 3: e.append("quiz %d Q%d correct must be 0-3" % (qi + 1, j))
            if not x.get("q") or not x.get("explain"): e.append("quiz %d Q%d needs q and explain" % (qi + 1, j))
        if qs:
            dist = [x.get("correct") for x in qs]
            if max(dist.count(k) for k in range(4)) > len(qs) * 0.6: e.append("quiz %d: correct answers too concentrated on one letter" % (qi + 1))
    if not any(any(d in s.get("url", "") for d in OFFICIAL) for s in spec["sources"]): e.append("need at least one official source")
    allt = (spec["lede"] + "".join(m.get("body_html", "") for m in spec["modules"])).lower()
    for b in BANNED:
        if b in allt: e.append("avoid stock phrase: '%s'" % b)
    for pat in SOLICIT:
        if re.search(pat, allt): e.append("solicitation language not allowed (BCI Rule 36)")
    return e


def split_nav(T):
    """Return (before, nav, after) so template-course names inside the site nav are never rewritten."""
    i = T.find("<nav"); j = T.find("</nav>", i) + len("</nav>")
    return T[:i], T[i:j], T[j:]


def rename(T, cid, title):
    a, nav, b = split_nav(T)
    f = lambda s: s.replace(TPL_ID, cid).replace(TPL_TITLE, title)
    return f(a) + nav + f(b)


def set_meta(T, title, desc, url):
    T = re.sub(r"<title>.*?</title>", "<title>%s</title>" % esc(title), T, count=1)
    for pat in [r'(<meta name="description" content=")[^"]*', r'(<meta property="og:description" content=")[^"]*', r'(<meta name="twitter:description" content=")[^"]*']:
        T = re.sub(pat, lambda m: m.group(1) + esc(desc), T, count=1)
    for pat in [r'(<meta property="og:title" content=")[^"]*', r'(<meta name="twitter:title" content=")[^"]*']:
        T = re.sub(pat, lambda m: m.group(1) + esc(title), T, count=1)
    for pat in [r'(<link rel="canonical" href=")[^"]*', r'(<meta property="og:url" content=")[^"]*']:
        T = re.sub(pat, lambda m: m.group(1) + url, T, count=1)
    return T


def set_ld(T, obj):
    return re.sub(r'<script type="application/ld\+json">.*?</script>', lambda m: '<script type="application/ld+json">%s</script>' % json.dumps(obj, ensure_ascii=False), T, count=1, flags=re.S)


def build(spec, reg):
    cid, title = spec["id"], spec["title"]
    base = "https://www.verbatra.com/"
    made = []
    # ---------------- landing
    T = rename(r("course-%s.html" % TPL_ID), cid, title)
    T = set_meta(T, "%s — Free Course | Verbatra" % title, spec["description"], base + "course-%s.html" % cid)
    T = set_ld(T, {"@context": "https://schema.org", "@type": "Course", "name": title, "description": spec["description"],
                   "provider": {"@type": "Organization", "name": "Verbatra", "url": "https://www.verbatra.com"},
                   "url": base + "course-%s.html" % cid, "educationalLevel": spec["level"], "inLanguage": "en", "isAccessibleForFree": True,
                   "courseMode": "online", "hasCourseInstance": {"@type": "CourseInstance", "courseMode": "online",
                   "instructor": {"@type": "Organization", "name": "Verbatra team"}},
                   "offers": {"@type": "Offer", "category": "Free", "price": "0", "priceCurrency": "INR", "availability": "https://schema.org/InStock"}})
    # the template's FAQ "What does ... cover?" answer describes the template course; use this course's description
    T = re.sub(r'(<summary>What does [^<]*? course cover\?</summary><div class="fa">)[^<]*(</div>)', lambda m: m.group(1) + esc(spec["description"]) + m.group(2), T, count=1)
    T = re.sub(r'("name":"What does [^"]*? course cover\?","acceptedAnswer":\{"@type":"Answer","text":")[^"]*(")', lambda m: m.group(1) + spec["description"].replace('"', '\\"') + m.group(2), T, count=1)
    T = re.sub(r'<span class="eyebrow">[^<]*</span>', '<span class="eyebrow">Course %d &mdash; %s</span>' % (int(spec["number"]), esc(spec["category"])), T, count=1)
    T = re.sub(r'(<div class="course-head">.*?<p class="lede">).*?(</p>)', lambda m: m.group(1) + spec["lede"] + m.group(2), T, count=1, flags=re.S)
    T = T.replace("approx 2.5 hr", "approx %s hr" % spec["hours"], 1)
    titles = [m["title"] for m in spec["modules"]]
    mins = [int(m["minutes"]) for m in spec["modules"]]
    def mcard(n, mt, mm):
        return ('    <a class="module-card" href="/course-%s-m%d.html" data-module-id="module-%d">\n      <div class="mc-num">%02d</div>\n'
                '      <div class="mc-body">\n        <div class="mc-title">%s</div>\n        <div class="mc-meta"><b>Reading module</b> &middot; approx %d min</div>\n'
                '      </div>\n      <div class="mc-arrow">&rarr;</div>\n    </a>\n') % (cid, n, n, n, esc(mt), mm)
    def qcard(n, qt, meta):
        return ('    <a class="module-card quiz" href="/course-%s-q%d.html" data-quiz-id="quiz-%d">\n      <div class="mc-num">Q</div>\n'
                '      <div class="mc-body">\n        <div class="mc-title">%s</div>\n        <div class="mc-meta">%s</div>\n'
                '      </div>\n      <div class="mc-arrow">&rarr;</div>\n    </a>\n') % (cid, n, n, qt, meta)
    lst = "".join(mcard(i + 1, titles[i], mins[i]) for i in range(3))
    lst += qcard(1, QUIZ_TITLES[0], "<b>Quiz</b> &middot; 5 questions &middot; pass at 70%")
    lst += "".join(mcard(i + 1, titles[i], mins[i]) for i in range(3, 6))
    lst += qcard(2, QUIZ_TITLES[1], "<b>Final assessment</b> &middot; 10 questions &middot; pass at 70%")
    lst += qcard(3, QUIZ_TITLES[2], "<b>Quiz</b> &middot; 5 questions &middot; pass at 70%")
    T = re.sub(r'(<div class="module-list">\n).*?(  </div>\n\n  <h2 class="section-title">What you will learn)', lambda m: m.group(1) + lst + m.group(2), T, count=1, flags=re.S)
    paras = re.findall(r'(<h2 class="section-title">(?:What you will learn|Who this course is for)</h2>\s*<p[^>]*>)(.*?)(</p>)', T, re.S)
    T = T.replace(paras[0][0] + paras[0][1] + paras[0][2], paras[0][0] + "\n    " + spec["learn"] + "\n  " + paras[0][2], 1)
    T = T.replace(paras[1][0] + paras[1][1] + paras[1][2], paras[1][0] + "\n    " + spec["who"] + "\n  " + paras[1][2], 1)
    src = " &middot; ".join('<a href="%s" target="_blank" rel="noopener" style="color:var(--green,#8fbcff);font-weight:600">%s</a>' % (esc(s["url"]), esc(s["title"])) for s in spec["sources"])
    T = re.sub(r'(<p style="font-size:13px;color:var\(--ink-soft\);margin-top:20px;font-style:italic;max-width:680px">).*?(</p>)',
               lambda m: m.group(1) + "\n    " + (spec.get("prereq") or "No prerequisites.") + "<br><br>Official sources: " + src +
               "<br>This course explains the law in general terms. It is not legal advice.\n  " + m.group(2), T, count=1, flags=re.S)
    w("course-%s.html" % cid, T); made.append("course-%s.html" % cid)
    # ---------------- modules
    for i, m in enumerate(spec["modules"], 1):
        T = rename(r("course-%s-m%d.html" % (TPL_ID, i)), cid, title)
        url = base + "course-%s-m%d.html" % (cid, i)
        T = set_meta(T, "Module %d: %s | Verbatra Courses" % (i, m["title"]), m["description"], url)
        T = set_ld(T, {"@context": "https://schema.org", "@type": "LearningResource", "name": "Module %d: %s" % (i, m["title"]),
                       "description": m["description"], "isPartOf": {"@type": "Course", "name": title, "url": base + "course-%s.html" % cid},
                       "learningResourceType": "Reading", "inLanguage": "en", "isAccessibleForFree": True, "url": url})
        art = ('<article class="module-reading">\n<span style="font-family:\'Fraunces\',serif;font-size:11px;font-weight:700;letter-spacing:.22em;'
               'text-transform:uppercase;color:var(--oxblood);margin-bottom:12px;display:block">Module %d of 6 — %s</span>\n'
               '<h1 style="font-family:\'Fraunces\',serif;font-weight:500;font-size:clamp(26px,4vw,40px);line-height:1.1;letter-spacing:-.025em;'
               'color:var(--ink);margin-bottom:8px">%s</h1>\n<p style="font-size:12.5px;color:var(--ink-soft);font-weight:500;margin-bottom:32px">'
               '<b>Reading module</b> &middot; approx %d min</p>\n\n<p class="lead">%s</p>\n\n%s\n</article>') % (i, esc(title), esc(m["title"]), int(m["minutes"]), m["lead"], m["body_html"])
        T = re.sub(r'<article class="module-reading">.*?</article>', lambda x: art, T, count=1, flags=re.S)
        w("course-%s-m%d.html" % (cid, i), T); made.append("course-%s-m%d.html" % (cid, i))
    # ---------------- quizzes
    for qi, q in enumerate(spec["quizzes"], 1):
        T = rename(r("course-%s-q%d.html" % (TPL_ID, qi)), cid, title)
        n = len(q["questions"]); qt = QUIZ_TITLES[qi - 1]
        url = base + "course-%s-q%d.html" % (cid, qi)
        desc = "%s for the free Verbatra course %s. %d questions. Pass at 70%%." % (qt, title, n)
        T = set_meta(T, "Quiz %d: %s — %s | Verbatra" % (qi, qt.split("— ")[1], title), desc, url)
        T = set_ld(T, {"@context": "https://schema.org", "@type": "Quiz", "name": "%s — %s" % (qt, title), "description": desc,
                       "isPartOf": {"@type": "Course", "name": title, "url": base + "course-%s.html" % cid}, "inLanguage": "en", "url": url})
        head = ('<section class="quiz-head">\n  <span class="eyebrow">%s</span>\n  <h1>%s</h1>\n  <p>%s</p>\n  <div class="quiz-stats">\n'
                '    <div><b>%d</b>Questions</div>\n    <div><b>70%%</b>Pass mark</div>\n    <div><b>&infin;</b>Retakes</div>\n  </div>\n</section>') % (esc(title), qt, esc(q["intro"]), n)
        T = re.sub(r'<section class="quiz-head">.*?</section>', lambda x: head, T, count=1, flags=re.S)
        cards = ""
        for j, x in enumerate(q["questions"]):
            opts = "".join('        <label class="quiz-opt"><span class="opt-letter">%s</span><span>%s</span></label>\n' % ("ABCD"[k], esc(o)) for k, o in enumerate(x["options"]))
            cards += ('    <div class="quiz-card" data-q-idx="%d">\n      <div class="quiz-q-num">Question %d of %d</div>\n      <div class="quiz-q">%s</div>\n'
                      '      <div class="quiz-options">\n%s      </div>\n      <div class="quiz-feedback"></div>\n    </div>\n') % (j, j + 1, n, esc(x["q"]), opts)
        T, nsub = re.subn(r'(<div id="quizQuestions">\n).*?(\n  </div>\n  <div class="quiz-actions">)', lambda x: x.group(1) + cards.rstrip("\n") + x.group(2), T, count=1, flags=re.S)
        assert nsub == 1, "quiz question block not found in template"

        i0 = T.find("VBQuiz.init(") + len("VBQuiz.init(")
        cfg, end = json.JSONDecoder().raw_decode(T[i0:])
        cfg.update({"courseId": cid, "quizId": "quiz-%d" % qi, "questions": [{"correct": x["correct"], "explain": " " + x["explain"]} for x in q["questions"]],
                    "passingPercent": 70, "isFinal": qi == 2, "courseTitle": title, "returnHref": "/course-%s.html" % cid})
        T = T[:i0] + json.dumps(cfg, ensure_ascii=False, separators=(",", ":")) + T[i0 + end:]  # compact: QA and tools look for '"isFinal":true'
        w("course-%s-q%d.html" % (cid, qi), T); made.append("course-%s-q%d.html" % (cid, qi))
    return made


def update_site(spec, reg):
    cid, title = spec["id"], spec["title"]
    today = datetime.date.today().isoformat()
    # courses.html card (appended after the last card)
    C = r("courses.html")
    card = ('  <a class="course-card" href="/course-%s.html" data-course-id="%s">\n    <span class="cc-badge">Available now</span>\n    <div class="cc-cat">%s</div>\n'
            '    <div class="cc-title">%s</div>\n    <div class="cc-desc">%s</div>\n    <div class="cc-meta">\n'
            '      <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>6 modules</span>\n'
            '      <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>3 quizzes</span>\n'
            '      <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>%s hr</span>\n'
            '    </div>\n  </a>\n') % (cid, cid, esc(spec["category"]), esc(title), esc(spec["card_desc"]), spec["hours"])
    # the live grid ends right before the Coming Soon section (since 13 Dec 2026); older layout ended before <script>
    k = C.find('</a>\n</div>\n<section class="upcoming-head"')
    if k < 0: k = C.rfind("</a>\n</div>\n<script>")
    if k < 0: raise SystemExit("courses.html: could not find the end of the live course grid; card not added")
    C = C[:k + 5] + card + C[k + 5:]
    # a Coming Soon card announced for this course (data-planned="<id>") is removed now that it is live
    C = re.sub(r'  <div class="course-card coming-soon" data-planned="%s">.*?\n  </div>\n' % re.escape(cid), "", C, count=1, flags=re.S)
    w("courses.html", C)
    # sitemap
    S = r("sitemap.xml")
    add = "".join('  <url><loc>https://www.verbatra.com/%s</loc><lastmod>%s</lastmod><changefreq>monthly</changefreq><priority>%s</priority></url>\n' % (f, today, "0.8" if f == "course-%s.html" % cid else "0.5")
                  for f in ["course-%s.html" % cid] + ["course-%s-m%d.html" % (cid, i) for i in range(1, 7)] + ["course-%s-q%d.html" % (cid, i) for i in range(1, 4)] if f not in S)
    S = S.replace("</urlset>", add + "</urlset>"); w("sitemap.xml", S)
    reg["courses"].append({"id": cid, "title": title, "nav_label": esc(spec["nav_label"]), "number": int(spec["number"]), "eyebrow": "Course %d &mdash; %s" % (int(spec["number"]), spec["category"]),
                           "cert_code": code_of(cid), "items": [m["title"] for m in spec["modules"]], "summary": spec["description"],
                           "date": today, "sources": [s["url"] for s in spec["sources"]]})
    json.dump(reg, io.open(REG, "w", encoding="utf-8"), indent=1, ensure_ascii=False)
    sys.path.insert(0, os.path.join(ROOT, "_content")); import sync_nav
    return len(sync_nav.sync())


if __name__ == "__main__":
    spec = json.load(io.open(sys.argv[1], encoding="utf-8"))
    reg = json.load(io.open(REG, encoding="utf-8"))
    errs = validate(spec, reg)
    if errs:
        print("SPEC REJECTED:"); [print("  - " + e) for e in errs]; sys.exit(1)
    if "--check" in sys.argv:
        print("spec OK; certificate code", code_of(spec["id"])); sys.exit(0)
    made = build(spec, reg)
    n = update_site(spec, reg)
    print("built %d pages; site menus rebuilt on %d pages; courses.html, sitemap.xml, registry.json updated" % (len(made), n))
