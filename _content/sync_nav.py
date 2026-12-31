# -*- coding: utf-8 -*-
"""Rebuild the four site-nav dropdowns (Tools, Courses, Blog, About) on every page from one master list,
so no page ever shows an incomplete menu. Courses and blogs come from _content/registry.json.

Usage (from the repo root):  python3 _content/sync_nav.py [--check]
--check exits 1 if any page differs from the master menus (used by QA)."""
import io, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLOG_LIMIT = 10   # newest N posts in the Blog menu; the full list is on /blog.html

TOOLS = """
          <span class="vbdd-h">Contract Intelligence</span>
          <a href="/redline.html">Contract Risk Review Report</a>
          <a href="/auto-redline.html">Contract Negotiator and Redliner</a>
          <a href="/playbook.html">Playbook Creator</a>
          <span class="vbdd-h">Contracts</span>
          <a href="/nda.html">NDA — Non-Disclosure</a>
          <a href="/msa.html">Master Service Agreement</a>
          <a href="/dpa.html">Data Processing Agreement</a>
          <a href="/consultancy.html">Consultancy Agreement</a>
          <a href="/employment.html">Employment Contract</a>
          <a href="/rent.html">Rent / Lease Agreement</a>
          <a href="/saledeed.html">Sale Deed</a>
          <a href="/poa.html">Power of Attorney</a>
          <span class="vbdd-h">Notices & Pre-Litigation</span>
          <a href="/legal-warning.html">Legal Warning</a>
          <a href="/legal-notice.html">Legal Notice</a>
          <a href="/section-138-notice.html">Section 138 Cheque Notice</a>
          <a href="/trademark-cease-desist.html">Trademark Cease & Desist</a>"""

ABOUT = """
          <span class="vbdd-h">Verbatra</span>
          <a href="/">Home</a>
          <a href="/founder.html">Founder — Arnav Bhardwaj</a>
          <a href="/contact.html">Contact</a>
          <span class="vbdd-h">Policies</span>
          <a href="/pricing.html">Pricing</a>
          <a href="/privacy.html">Privacy Policy</a>
          <a href="/terms.html">Terms of Use</a>
          <a href="/refund-policy.html">Cancellation &amp; Refunds</a>"""


def menus():
    reg = json.load(io.open(os.path.join(ROOT, "_content", "registry.json"), encoding="utf-8"))
    courses = sorted(reg["courses"], key=lambda c: c.get("number", 999))
    c = ('\n          <span class="vbdd-h">Browse</span>\n          <a href="/courses.html">All Courses</a>\n'
         '          <a href="/redline-practice.html">Redlining Practice</a>\n          <a href="/course-verify.html">Verify a Certificate</a>\n          <span class="vbdd-h">Available Now</span>')
    c += "".join('\n          <a href="/course-%s.html">%s</a>' % (x["id"], x.get("nav_label") or x["title"]) for x in courses)
    if reg.get("coming_soon_nav"):
        c += '\n          <span class="vbdd-h">Coming Soon</span>\n          <a href="/courses.html#coming-soon">%s</a>' % reg["coming_soon_nav"]
    blogs = sorted(reg["blogs"], key=lambda b: (b["date"], b["slug"]), reverse=True)
    b = '\n          <span class="vbdd-h">Latest Guides</span>'
    b += "".join('\n          <a href="/blog-%s.html">%s</a>' % (x["slug"], x.get("nav_label") or x["title"]) for x in blogs[:BLOG_LIMIT])
    b += '\n          <span class="vbdd-h">More</span>\n          <a href="/blog.html">All Blog Posts (%d)</a>' % len(blogs)
    return {"vbdd-tools": TOOLS, "vbdd-courses": c, "vbdd-blog": b, "vbdd-about": ABOUT}


def sync(check=False):
    M = menus(); changed = []
    for p in sorted(os.listdir(ROOT)):
        if not p.endswith(".html"): continue
        fp = os.path.join(ROOT, p); s = io.open(fp, encoding="utf-8").read(); o = s
        # "Legal Openings" is a direct top-level link to the job board (was a one-item "Careers" dropdown, then a
        # "Careers" link; renamed 30 Dec 2026 by Arnav: "Careers" is kept for Verbatra's own roles later).
        # Remove any old Careers dropdown block, then ensure the plain link sits before the Blog menu.
        s = re.sub(r'\s*<div class="vbdd" data-vbdd="vbdd-careers">.*?</div>\s*</div>', '', s, flags=re.S)
        if 'vbnav-link' not in s:
            mi = re.search(r'([ \t]*)<div class="vbdd" data-vbdd="vbdd-blog">', s)
            if mi:
                ws = mi.group(1)
                s = s[:mi.start()] + ws + '<a class="vbnav-link" href="/openings.html">Legal Openings</a>\n' + s[mi.start():]
        s = s.replace('<a class="vbnav-link" href="/openings.html">Careers</a>', '<a class="vbnav-link" href="/openings.html">Legal Openings</a>')
        for pid, inner in M.items():
            s = re.sub(r'(<div class="vbdd-panel" id="%s">)(.*?)(\n\s*</div>)' % pid, lambda m: m.group(1) + inner + m.group(3), s, count=1, flags=re.S)
        if p == "index.html":  # homepage stat "Certified courses" follows the registry (it said 10 after course 11 went live)
            n_courses = len(json.load(io.open(os.path.join(ROOT, "_content", "registry.json"), encoding="utf-8")).get("courses", []))
            s = re.sub(r'(<div class="n" data-n=")\d+(">[^<]*</div><div class="l">Certified courses</div>)', lambda m: m.group(1) + str(n_courses) + m.group(2), s, count=1)
        if s != o:
            changed.append(p)
            if not check: io.open(fp, "w", encoding="utf-8").write(s)
    try:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import build_catalog
        if build_catalog.write(check=check): changed.append("learn-catalog.json")
    except Exception as e:
        changed.append("learn-catalog.json (error: %s)" % e)
    try:  # Ask Verbatra keyword suggestions (tool + related courses); new courses/blogs join it by themselves
        import build_chat_catalog
        if build_chat_catalog.write(check=check): changed.append("chat-catalog.json")
    except (Exception, SystemExit) as e:
        changed.append("chat-catalog.json (error: %s)" % e)
    if not check:  # share previews: each blog/tool/page gets its own og:image (QA check 35 verifies it)
        try:
            import build_og
            changed += build_og.build()
            import build_seo
            changed += build_seo.build()
        except Exception as e:
            print("share previews not rebuilt (%s): run python3 _content/build_og.py" % e)
    return changed


if __name__ == "__main__":
    ch = sync(check="--check" in sys.argv)
    if "--check" in sys.argv:
        if ch: print("NAV OUT OF SYNC on %d pages: %s" % (len(ch), ", ".join(ch[:8]))); sys.exit(1)
        print("nav in sync"); sys.exit(0)
    print("nav menus rebuilt on %d pages" % len(ch))
