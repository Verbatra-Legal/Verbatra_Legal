# -*- coding: utf-8 -*-
import io, os, re, glob, json, sys
import xml.etree.ElementTree as ET

REPO = os.environ.get("REPO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
html = sorted(glob.glob(os.path.join(REPO, "*.html")))
def rel(p): return os.path.basename(p)
fails = []
def check(label, bad, sample=6):
    ok = not bad
    print("%-42s %s" % (label, "PASS" if ok else "FAIL (%d)" % len(bad)))
    if not ok:
        for b in list(bad)[:sample]: print("       -", b)
        fails.append(label)

# 1 payment code only where billing lives, no secrets, billing switch readable
BILLING_OK = {"account.html","verbatra-auth.js","verbatra-billing.js","pricing.html","terms.html","refund-policy.html","contact.html","privacy.html","verbatra-certificate.js","verbatra-upi.js","pay.html"}
PAY = re.compile(r"razorpay|consume_credit|get_usage_status|data-plan=", re.I)
bad=[rel(p) for p in html+glob.glob(REPO+"/*.js") if rel(p) not in BILLING_OK and PAY.search(io.open(p,encoding="utf-8").read())]
a_=io.open(REPO+"/verbatra-auth.js",encoding="utf-8").read()
m_=re.search(r"var BILLING_LIVE = (true|false);", a_)
if not m_: bad.append("BILLING_LIVE switch missing in verbatra-auth.js")
else: print("   (billing switch BILLING_LIVE = %s)" % m_.group(1))
if re.search(r"rzp_live_|rzp_test_", "".join(io.open(p,encoding="utf-8").read() for p in html+glob.glob(REPO+"/*.js"))): bad.append("Razorpay key hard-coded in client")
check("1. payment code only in billing files", bad)

# 2 gating
TOOLS="auto-redline consultancy dpa employment legal-notice legal-warning msa nda playbook poa redline rent saledeed section-138-notice trademark-cease-desist".split()
bad=[]
for p in html:
    s_=io.open(p,encoding="utf-8").read(); n=rel(p)[:-5]
    g='<script src="/verbatra-gate.js"></script>' in s_
    if n in TOOLS and not g: bad.append(n+" NOT gated")
    if n not in TOOLS and g: bad.append(n+" gated but public page")
    if n in TOOLS and s_.find("verbatra-gate.js") > s_.find("<script",s_.find("<head")+5) and s_.find("verbatra-gate.js")>s_.find("<script"): pass
    if n in TOOLS and ("verbatra-billing.js" not in s_ or "VBCharge" not in s_): bad.append(n+" export not wired to VBCharge")
check("2. login gate + export billing hook on 15 tools", bad)

# 3 links (skip JS-built strings)
def exists(u):
    u = u.split("?")[0].split("#")[0]
    if not u: return True
    if u.startswith("/"): u = u[1:]
    if u == "": return True
    full = os.path.join(REPO, u)
    if u.endswith("/"): return os.path.isfile(os.path.join(full,"index.html"))
    return os.path.exists(full)
LINK = re.compile(r'(?:href|src)="([^"]*)"')
broken = {}
for p in html:
    for u in set(LINK.findall(io.open(p,encoding="utf-8").read())):
        if re.match(r"^(https?:|mailto:|tel:|data:|javascript:|#)", u): continue
        if "'" in u or '"' in u or "+" in u or "${" in u: continue   # JS-built
        if not u.strip(): continue
        if not exists(u): broken.setdefault(u, []).append(rel(p))
check("3. internal links resolve", ["%s (in %s)" % (u, v[0]) for u, v in broken.items()])

# 4 dead refs
DEAD = re.compile(r"__1_\.html|__2_\.html|_v2\.html|_preview_mobile|verbatra-deidentified")
check("4. no refs to deleted files", [rel(p) for p in html+glob.glob(REPO+"/*.xml")+glob.glob(REPO+"/*.json")
      if DEAD.search(io.open(p,encoding="utf-8").read())])

# 5 script srcs
miss=set()
for p in html:
    for u in re.findall(r'<script[^>]+src="([^"]+)"', io.open(p,encoding="utf-8").read()):
        if not u.startswith("http") and not exists(u): miss.add(u)
check("5. script sources exist", sorted(miss))

# 6 data files
bad=[]
try:
    cj=json.load(io.open(REPO+"/certificates.json",encoding="utf-8"))
    ids=[c["id"] for c in cj["certificates"]]
    if "VBT-2026-DC-I7S85N" not in ids: bad.append("Anusha cert missing from registry")
except Exception as e: bad.append("certificates.json: %s"%e)
for f,fn in (("manifest.json",json.load),("sitemap.xml",None)):
    try:
        if fn: fn(io.open(REPO+"/"+f,encoding="utf-8"))
        else: ET.parse(REPO+"/"+f)
    except Exception as e: bad.append("%s: %s"%(f,e))
check("6. data files valid", bad)

# 7 structure
bad=[]
for p in html:
    s=io.open(p,encoding="utf-8").read()
    if len(re.findall(r"<script\b",s,re.I)) != len(re.findall(r"</script\s*>",s,re.I)): bad.append(rel(p)+" script tags")
    if "<html" not in s.lower(): bad.append(rel(p)+" no <html>")
    if "</body>" not in s.lower(): bad.append(rel(p)+" no </body>")
    if "<title" not in s.lower(): bad.append(rel(p)+" no <title>")
check("7. html structure intact", bad)

# 8 stale certificate claims
check("8. device-only cert claims gone", [rel(p) for p in html
      if re.search(r"this device's records|verifiable on the device|server-side certificate registry", io.open(p,encoding="utf-8").read())])

# 9 verify pages wired
bad=[]
for n in ("course-verify.html",):
    s=io.open(REPO+"/"+n,encoding="utf-8").read()
    if "/verbatra-verify.js" not in s: bad.append(n+" missing module")
    if "VBVerify.lookup" not in s: bad.append(n+" no lookup call")
    if "certIdInput" not in s: bad.append(n+" no input")
    if s.count("function verifyCert")>0 and "window.verifyCert" not in s: bad.append(n+" verifyCert not global")
check("9. verification pages wired", bad)

# 10 login wired
bad=[]
s=io.open(REPO+"/login.html",encoding="utf-8").read()
for t in ("sendEmailOtp","verifyEmailOtp","/verbatra-auth.js","supabase-js@2","if (!window.VBAuth)"):
    if t not in s: bad.append("login.html missing "+t)
check("10. login page wired", bad)

# 11 auth module API complete
bad=[]
a=io.open(REPO+"/verbatra-auth.js",encoding="utf-8").read()
for fn in ("sendEmailOtp","verifyEmailOtp","getSession","signOut","paintNavAccountLink",
           "requireLoginGate","requireCreditAndProceed","getUsageStatus","goToLogin","goToUpgrade"):
    if (fn+":") not in a: bad.append("VBAuth missing export "+fn)
if "window.VBAuth =" not in a: bad.append("VBAuth not assigned")
for fn in ("chargeExport","callFunction","billingLive","freeLimit"):
    if (fn+":") not in a: bad.append("VBAuth missing export "+fn)
check("11. auth API back-compatible", bad)

# 12 every VBAuth consumer guards it
bad=[]
for p in html:
    s=io.open(p,encoding="utf-8").read()
    if "VBAuth" not in s: continue
    for m in re.finditer(r"(?<!window\.)(?<!\.)\bVBAuth\.", s):
        seg = s[max(0,m.start()-120):m.start()]
        if "window.VBAuth" not in seg and "!window.VBAuth" not in seg:
            bad.append("%s: unguarded VBAuth near col %d" % (rel(p), m.start())); break
check("12. VBAuth access guarded", bad)

# 13 certificate generator registers certs
bad=[]
c=io.open(REPO+"/verbatra-certificate.js",encoding="utf-8").read()
if "vbRecordCertificate" in c: bad.append("old client-side certificate recorder is back (IDs must be server-issued)")
for k in ("VBCertFlow","action: 'claim'","drawBadge","action: 'plan'"):
    if k not in c: bad.append("cert flow missing: " + k)
if "doc.save(filename)" not in c: bad.append("save broken")
check("13. certificate generator intact", bad)

# 14 courses onboarding present
bad=[]
s=io.open(REPO+"/courses.html",encoding="utf-8").read()
for t in ("how-it-works","Pass the quiz","Get your badge &amp; certificate","Do I need to register"):
    if t not in s: bad.append("courses.html missing: "+t)
check("14. course joining steps present", bad)

# 15 homepage free messaging
bad=[]
s=io.open(REPO+"/index.html",encoding="utf-8").read()
_live = "var BILLING_LIVE = true;" in io.open(REPO+"/verbatra-auth.js",encoding="utf-8").read()
if not _live:
    if "Verbatra moves to a subscription soon" not in s: bad.append("launch banner missing")
    if s.count("Complimentary access. Moving soon to subscription.")!=4: bad.append("copy count != 4")
else:
    if "moves to a subscription soon" in s or "Moving soon to subscription" in s: bad.append("billing is live but homepage still says subscription is coming")
if re.search(r"no login|completely free|one-time email code", s, re.I): bad.append("contradicting copy")
check("15. homepage messaging correct", bad)

# 16 no secrets / service keys shipped
bad=[]
for p in html+glob.glob(REPO+"/*.js")+glob.glob(REPO+"/*.json"):
    t=io.open(p,encoding="utf-8").read()
    if re.search(r"sb_secret_|service_role|eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6[^.]+\.[^\"']*service", t): bad.append(rel(p))
check("16. no secret keys in client code", bad)

# 17 viewport meta + lang everywhere
check("17. viewport meta + lang attr", [rel(p) for p in html
      if 'name="viewport"' not in io.open(p,encoding="utf-8").read() or not re.search(r'<html[^>]+lang=', io.open(p,encoding="utf-8").read())])

# 18 mixed content
check("18. no http:// assets", sorted({rel(p) for p in html
      for u in re.findall(r'(?:src|href)="(http://[^"]+)"', io.open(p,encoding="utf-8").read())
      if "www.w3.org" not in u}))

# 19 target=_blank has rel=noopener
bad=[]
for p in html:
    for tag in re.findall(r"<a\b[^>]*target=\"_blank\"[^>]*>", io.open(p,encoding="utf-8").read()):
        if "noopener" not in tag and "noreferrer" not in tag: bad.append(rel(p)); break
check("19. target=_blank uses rel=noopener", bad)

# 20 duplicate ids
bad=[]
for p in html:
    t=re.sub(r"<script\b.*?</script>","",io.open(p,encoding="utf-8").read(),flags=re.S)
    ids=re.findall(r'\sid="([^"]+)"',t); d={i for i in ids if ids.count(i)>1}
    if d: bad.append("%s: %s"%(rel(p),",".join(sorted(d))[:80]))
check("20. no duplicate element ids", bad)

# 21 imgs have alt
check("21. images have alt text", sorted({rel(p) for p in html
      for tag in re.findall(r"<img\b[^>]*>", io.open(p,encoding="utf-8").read()) if "alt=" not in tag}))

# 22 sitemap lists live pages only
bad=[]
try:
    sm=io.open(REPO+"/sitemap.xml",encoding="utf-8").read()
    for loc in re.findall(r"<loc>https://www\.verbatra\.com/([^<]*)</loc>",sm):
        if not exists(loc or "index.html"): bad.append("sitemap -> missing "+loc)
except Exception as e: bad.append(str(e))
check("22. sitemap entries exist", bad)

# 23 site menus identical everywhere (Tools, Courses, Blog, About)
import subprocess
r_=subprocess.run([sys.executable, os.path.join(REPO,"_content","sync_nav.py"), "--check"], capture_output=True, text=True)
check("23. site menus complete and identical on every page", [] if r_.returncode==0 else [r_.stdout.strip()])

# 24 content registry covers every blog and course page
try:
    reg_=json.load(io.open(os.path.join(REPO,"_content","registry.json"),encoding="utf-8"))
    have_b={b["file"] for b in reg_["blogs"]}; have_c={"course-%s.html"%c["id"] for c in reg_["courses"]}
    files_b={rel(p) for p in html if rel(p).startswith("blog-")}
    files_c={rel(p) for p in html if rel(p).startswith("course-") and not re.search(r"-(m|q)\d\.html$",rel(p)) and rel(p)!="course-verify.html"}
    check("24. content registry lists every blog and course", sorted((files_b-have_b)|(files_c-have_c)))
except Exception as e_:
    check("24. content registry lists every blog and course", [str(e_)])

# 25 stale copy from old models + state file
bad=[]
if not os.path.exists(REPO+"/_qa/STATE.md"): bad.append("_qa/STATE.md missing (source of truth for automated runs)")
STALE=re.compile(r"complimentary access|moving soon to (a )?subscription|5 documents|free documents|unlimited documents|free certificate\b|certificate included|always free|completely free|free forever|currently available at no charge|introduce paid plans in future|paid contract negotiation|want a lawyer to negotiate|letterhead for you|partner with us to run|legal operations as a subscription|legal operations on a subscription|the subscription service runs|discuss the findings with a lawyer|negotiate directly with the other side|exists to offer, is a subscription|does this for clients|legal-operations services to clients|with a certificate at the end|all (nine|ten|eleven|twelve|thirteen|fourteen|fifteen|[0-9]+) Verbatra courses", re.I)  # last two: BCI Rule 36 (no offer of paid legal services), removed 16 Dec 2026; "(free course ...) with a certificate at the end" implies a free certificate (25 Dec 2026); "all ten Verbatra courses" went stale when course 11 came (25 Dec 2026), say "every Verbatra course"
for p in html:
    s_=io.open(p,encoding="utf-8").read()
    if rel(p)=="account.html":  # compCard is the billing-off fallback, hidden while billing is live
        s_=re.sub(r'<div class="status-card" id="compCard">.*?</div>\s*</div>', "", s_, flags=re.S)
    m=STALE.search(s_)
    if m: bad.append("%s: '%s'" % (rel(p), m.group(0)))
for p in glob.glob(REPO+"/verbatra-*.js"):
    s_=re.sub(r"/\*.*?\*/|//[^\n]*", "", io.open(p,encoding="utf-8").read(), flags=re.S)
    m=re.search(r"5 documents|free documents|unlimited documents|always free", s_, re.I)
    if m: bad.append("%s: '%s'" % (rel(p), m.group(0)))
check("25. no stale pricing/certificate copy; STATE.md present", bad)

# 26 closed mobile menu drawer casts no shadow into the page
check("26. closed mobile menu casts no shadow", sorted({rel(p) for p in html
      if "box-shadow:-20px 0 50px -10px" in io.open(p,encoding="utf-8").read()
      and ".nav-links:not(.open){box-shadow:none" not in io.open(p,encoding="utf-8").read()}))

# 27 legacy duplicate URLs (old contract-law course + verify) redirect to the live pages
bad=[]
LEGACY={"module-%d.html"%i:"course-contract-law-essentials-m%d.html"%i for i in range(1,7)}
LEGACY.update({"quiz-%d.html"%i:"course-contract-law-essentials-q%d.html"%i for i in range(1,4)})
LEGACY["verify.html"]="course-verify.html"
for old,new in LEGACY.items():
    if not exists(old): continue
    s_=io.open(REPO+"/"+old,encoding="utf-8").read()
    if not exists(new): bad.append("%s -> %s missing" % (old,new)); continue
    for t_ in ('location.replace("/%s"+location.search+location.hash)' % new, 'url=/%s"' % new,
               'rel="canonical" href="https://www.verbatra.com/%s"' % new, 'href="/%s"' % new):
        if t_ not in s_: bad.append("%s: missing %s" % (old,t_[:40]))
check("27. legacy duplicate pages redirect to live pages", bad)

# 28 learning: sign-in script on every course/blog page (before any inline script), catalog current
bad=[]
TAG='<script src="/verbatra-learn.js"></script>'
for p in html:
    n=rel(p)
    if not re.match(r"(courses|account|course-(?!verify)[a-z0-9-]+|blog-[a-z0-9-]+)\.html$", n): continue
    s_=io.open(p,encoding="utf-8").read(); i=s_.find(TAG)
    if i<0: bad.append(n+": verbatra-learn.js missing"); continue
    j=s_.find("<script",s_.find("<head"))
    if j < i: bad.append(n+": verbatra-learn.js must be the first script in <head>")
import subprocess
r=subprocess.run([sys.executable, REPO+"/_content/build_catalog.py","--check"],capture_output=True,text=True)
if r.returncode: bad.append("learn-catalog.json stale: run python3 _content/sync_nav.py")
check("28. course sign-in + progress script on every learning page; catalog current", bad)

# 29 card grids hold only cards (a section dropped inside a grid breaks the layout)
from html.parser import HTMLParser
class _G(HTMLParser):
    def __init__(s): super().__init__(); s.stack=[]; s.bad=[]
    VOID={"br","img","input","meta","link","hr","source","area","col","embed","wbr","path","circle","polyline","polygon","line","rect"}
    def handle_starttag(s,tag,attrs):
        if tag in s.VOID: return
        cls=dict(attrs).get("class","") or ""
        if s.stack and "courses-grid" in s.stack[-1][1].split() and "course-card" not in cls.split():
            s.bad.append("<%s class='%s'> inside .courses-grid" % (tag, cls))
        s.stack.append((tag,cls))
    def handle_endtag(s,tag):
        if tag in s.VOID: return
        for i in range(len(s.stack)-1,-1,-1):
            if s.stack[i][0]==tag: del s.stack[i:]; break
bad=[]
for p in html:
    s_=io.open(p,encoding="utf-8").read()
    if "courses-grid" not in s_: continue
    g_=_G(); g_.feed(s_); bad += [rel(p)+": "+b for b in g_.bad]
check("29. course grids contain only course cards", bad[:8])

# 30 header wordmark reads "Verbatra." everywhere (NDA Drafting course pages, the course-builder template, had "Verb<span>a</span>tra")
bad=[]
for p in html:
    s_=io.open(p,encoding="utf-8").read()
    # also the tool-page top bar (.vb-tn-logo), tool/login/account wordmark (.mark) — login, account and
    # Playbook Creator still had "Verb<span>atra</span>" (no dot) until 14 Dec 2026
    for m_ in re.finditer(r'<(a|div)\b[^>]*class="(?:logo|mark|vb-tn-logo)"[^>]*>(.*?)</\1>', s_, re.S):
        t_=re.sub(r'\s+',' ',re.sub(r'<[^>]+>','',m_.group(2))).strip()
        if t_!="Verbatra.": bad.append("%s: logo reads %r" % (rel(p), t_))
check("30. header wordmark is 'Verbatra.' on every page", bad[:8])

# 31 blog byline is "Verbatra team" (GUIDELINES §1, BCI Rule 36): byline, author box, meta author, Article author,
# and the author shown on blog.html cards. The founder page and its nav link are fine.
bad=[]
for p in html:
    b_=os.path.basename(p)
    if not (b_.startswith("blog-") or b_=="blog.html"): continue
    s_=io.open(p,encoding="utf-8").read()
    m_=re.search(r'<meta name="author" content="([^"]*)"', s_)
    if m_ and m_.group(1)!="Verbatra team": bad.append("%s: meta author %r" % (b_, m_.group(1)))
    if re.search(r'"author":\s*\{"@type":\s*"Person"', s_): bad.append(b_+": Article author is a Person")
    for x_ in re.findall(r'By <b>([^<]+)</b>', s_) + re.findall(r'<div class="who">\s*<h4>([^<]+)</h4>', s_):
        if x_.strip()!="Verbatra team": bad.append("%s: byline %r" % (b_, x_))
    if b_=="blog.html":
        for x_ in re.findall(r'<span class="dot"></span><span>([^<]*[A-Za-z][^<]*)</span></div>', s_):
            if "read" not in x_ and x_!="Verbatra team": bad.append("blog.html card author %r" % x_)
check("31. blog byline is 'Verbatra team' on every blog page", bad[:8])

# 32 documents print on paper under the dark skin (16 Dec 2026: Save as PDF printed #eaf0ff text on white paper on
# 13 tools until verbatra-skin.css got its print block). The skin must keep a print block that sets dark .doc text and
# a white page, and every tool page that loads the skin must load it (it holds the print fix).
bad=[]
sk_=io.open(os.path.join(REPO,"verbatra-skin.css"),encoding="utf-8").read()
pm_=re.search(r'@media print\s*\{(.*)\}\s*$', sk_, re.S)
if not pm_: bad.append("verbatra-skin.css has no @media print block")
else:
    blk_=pm_.group(1)
    if not re.search(r'\.doc\{[^}]*color:#(?:1|2)[0-9a-f]{5}\s*!important', blk_): bad.append("skin print block does not set dark .doc text")
    if not re.search(r'html,body\{background:#fff', blk_): bad.append("skin print block does not set a white page")
for t_ in ("consultancy","dpa","employment","legal-notice","legal-warning","msa","nda","playbook","poa","redline","rent","saledeed","section-138-notice","trademark-cease-desist"):
    s_=io.open(os.path.join(REPO,t_+".html"),encoding="utf-8").read()
    if "#eaf0ff" in s_ and "/verbatra-skin.css" not in s_: bad.append(t_+".html: dark preview without the skin's print fix")
    w_=re.search(r'function _exportWord\(\)\{(.*?)\n\}', s_, re.S)
    if w_ and re.search(r'#(?:eaf0ff|8fbcff|9aa4c2|0e1526|070b16)', w_.group(1)): bad.append(t_+".html: dark-theme colour inside the Word export")
check("32. documents print on paper (dark skin print fix, Word exports light)", bad[:8])

# 33 law that was wrong on the site once (22 Dec 2026, checked on the India Code text of the DPDP Act and the PIB release on
# the Rules): s.16 is a negative list, not a whitelist; no Rs 10,000 crore cap; "deemed consent" is not a term of the Act;
# the DPDP Rules were notified in Nov 2025. Rent (23 Dec 2026): registration is compulsory for a lease EXCEEDING one year
# (s.17(1)(d) Registration Act), and an 11-month agreement still pays stamp duty. Startup checklist blog (2 Jan 2027): a DPA is required by DPDP s.8(2)
# (processor only under a valid contract) but the s.8 duties are still being phased in, so never "no longer optional / cannot
# legally use you"; privacy notice = DPDP s.5(1), terms of use are not "legally required" for every product. The employment-law course (rewritten 22 Dec 2026) must not cite the repealed labour Acts as current law.
bad=[]
WRONG=re.compile(r"whitelist (?:of|model)|government's whitelist|countries approved for cross-border|10,000 crore:?</strong>|and Deemed Consent|given deemed consent|draft DPDP Rules|rules are final|still being finalised|once all Rules are notified|2012 Supreme Court judgment|term of more than 11 months are compulsorily|leases of 12 months or more|registration requirement and associated stamp duty|this is no longer optional\. Without a DPA|customers cannot legally use you|These are legally required, but they also signal", re.I)
for f_ in sorted(glob.glob(os.path.join(REPO,"*.html"))):
    m_=WRONG.search(io.open(f_,encoding="utf-8").read())
    if m_: bad.append("%s: %r" % (os.path.basename(f_), m_.group(0)))
OLD=re.compile(r"Section 25[FG]|Section 2\(s\)|under the (?:Industrial Disputes|Payment of Gratuity|Payment of Bonus|Payment of Wages|Factories|Equal Remuneration|Maternity Benefit) Act|Law update: Labour Codes", re.I)
for f_ in sorted(glob.glob(os.path.join(REPO,"course-employment-law*.html"))):
    m_=OLD.search(io.open(f_,encoding="utf-8").read())
    if m_: bad.append("%s cites a repealed Act as current law: %r" % (os.path.basename(f_), m_.group(0)))
# Ask Verbatra (QA 23 Dec 2026 23:43): the live bot told a visitor an 11-month agreement saves stamp duty (model's own
# knowledge, not the KB), so the chat function's SITE_FACTS pins the rent law; and Flash-Lite must be tried first (Flash
# timeouts used the whole 45 s budget and every answer came back degraded).
cf_=os.path.join(REPO,"_supabase","functions","chat","index.ts")
if os.path.exists(cf_):
    c_=io.open(cf_,encoding="utf-8").read()
    if "stamp duty is STILL payable" not in c_ or "s.17(1)(d)" not in c_: bad.append("chat function lost the rent registration / stamp duty facts in SITE_FACTS")
    if "try the newest Flash-Lite FIRST" not in c_: bad.append("chat function no longer tries Flash-Lite first")
    # QA 29 Dec 2026 11:43: the newest Flash-Lite was busy (503) and only slow Flash models were tried after it:
    # every Flash-Lite (up to 3) must be tried before the full Flash models
    if 'filter((m) => /lite/.test(m)).slice(0, 3)' not in c_: bad.append("chat function no longer tries every Flash-Lite (up to 3) before the Flash models")
    m_=WRONG.search(c_)
    if m_: bad.append("chat function: %r" % m_.group(0))
    # QA 24 Dec 2026 11:43: Flash-Lite again said "stamp duty ... bacha sakte hain" despite SITE_FACTS, so every answer
    # passes through fixLawClaims; test it on the wrong and the correct phrasings (needs node)
    if "fixLawClaims(answer" not in c_: bad.append("chat function no longer runs fixLawClaims on the answer")
    else:
        try:
            a_=c_.index("const STAMP_RE"); b_=c_.index("function cleanHistory(raw")
            js_=c_[a_:b_].replace('(answer: string, lang: "en" | "hinglish" | "hi"): string','(answer, lang)').replace(" as RegExpMatchArray","")
            js_+=r"""
const C=[["hinglish","11 mahine ka term rakhne se registration nahi chahiye. Isse aap stamp duty aur registration charges bacha sakte hain, halanki stamp paper zaroori hai.",1],
["en","An 11-month agreement saves stamp duty.",1],["hinglish","11 mahine ke agreement par stamp duty nahi lagti.",1],
["hi","11 महीने के एग्रीमेंट पर स्टाम्प ड्यूटी नहीं लगती।",1],
["en","It avoids registration, but it does not save stamp duty.",0],["hinglish","stamp duty nahi bachti, phir bhi deni padti hai.",0],
["en","Stamp duty is still payable on every agreement.",0],["en","In some states a woman buyer saves stamp duty on a sale deed.",0],["hi","स्टाम्प ड्यूटी फिर भी देनी पड़ती है।",0],
["hinglish","Aap ghar ke liye rent agreement 11 mahine ka bana sakte hain, taaki Registration Act ke tahat compulsory registration se bach sakein.\n\nTool par jaayein.",1],
["hinglish","11 mahine ka agreement banaiye. Registration zaroori nahi, lekin stamp duty phir bhi deni padti hai.",0],["en","Keep a notice period of 11 days.",0],["en","Fill EPF Form 11 at registration.",0],["en","An 11-month lease does not need registration.",1]];
const bad=C.filter(([l,t,e])=>((fixLawClaims(t,l)!==t)?1:0)!==e).map(x=>x[1]);
console.log(JSON.stringify(bad));"""
            r_=subprocess.run(["node","-e",js_], capture_output=True, text=True, timeout=30)
            got_=json.loads(r_.stdout.strip() or "null")
            if got_ is None: bad.append("fixLawClaims test did not run: %s" % r_.stderr[:200])
            elif got_: bad.append("fixLawClaims wrong on: %r" % got_[:3])
        except Exception as e_: bad.append("fixLawClaims test error: %s" % e_)
check("33. corrected law stays corrected (DPDP Act and Rules, Labour Codes, rent registration)", bad[:8])

# 34 course landing pages: the FAQ answer and the meta description were cut in the middle of a word (22 Dec 2026)
bad=[]
for f_ in sorted(glob.glob(os.path.join(REPO,"course-*.html"))):
    b_=os.path.basename(f_)
    if re.search(r"-[mq]\d\.html$|verify", b_): continue
    s_=io.open(f_,encoding="utf-8").read()
    for a_x in re.findall(r'<div class="fa">(.*?)</div></details>', s_, re.S):
        if not re.search(r"[.!?]\s*$", re.sub(r"<[^>]+>","",a_x)): bad.append(b_+": FAQ answer is cut off")
    if not re.search(r'<meta name="description" content="[^"]*[.!?]"', s_): bad.append(b_+": meta description is cut off")
check("34. course FAQ answers and descriptions are complete sentences", bad[:8])

# 35 every blog, tool and main page has its OWN share preview (Arnav, 22 Dec 2026: a shared blog link showed the
# website's general picture). Pictures + tags come from _content/build_og.py; og:image file must exist in the repo.
bad=[]
r_=subprocess.run([sys.executable, os.path.join(REPO,"_content","build_og.py"), "--check"], capture_output=True, text=True)
if r_.returncode!=0: bad.append(r_.stdout.strip() or r_.stderr.strip()[-200:])
for f_ in sorted(glob.glob(os.path.join(REPO,"*.html"))):
    s_=io.open(f_,encoding="utf-8").read(); b_=os.path.basename(f_)
    if re.search(r'name="robots" content="noindex', s_) and not b_.startswith(("blog","course")): continue
    ims=re.findall(r'<meta property="og:image" content="https://www\.verbatra\.com/([^"]+)"', s_)
    if len(ims)!=1: bad.append("%s: %d og:image tags" % (b_, len(ims))); continue
    if not os.path.exists(os.path.join(REPO, ims[0])): bad.append("%s: og:image %s missing" % (b_, ims[0]))
    if (b_.startswith("blog-") or b_.startswith("course-")) and ims[0]=="og-image.png": bad.append(b_+": uses the general site picture")
    tw=re.findall(r'<meta name="twitter:image" content="https://www\.verbatra\.com/([^"]+)"', s_)
    if tw and tw[0]!=ims[0]: bad.append(b_+": twitter:image differs from og:image")
    if len(re.findall(r'og:image:width', s_))>1: bad.append(b_+": duplicate og:image:width")
check("35. every page shares its own preview picture", bad[:8])

# 36 Ask Verbatra keyword suggestions (Arnav, 23 Dec 2026: "keyword se tool suggest kare, uske baare mein bataye, aur
# usse related courses bhi de"): chat-catalog.json is current, lists all 15 tools and every course, the matcher copy in
# the chat function and in the widget is identical, and typical keywords (English + Hinglish) pick the right tool.
bad=[]
r_=subprocess.run([sys.executable, os.path.join(REPO,"_content","build_chat_catalog.py"), "--check"], capture_output=True, text=True)
if r_.returncode!=0: bad.append((r_.stdout.strip() or r_.stderr.strip())[-200:])
try:
    cat_=json.load(io.open(os.path.join(REPO,"chat-catalog.json"),encoding="utf-8"))
    tool_urls_={t["url"].lstrip("/") for t in cat_["tools"]}
    for t_ in ["consultancy","dpa","employment","legal-notice","legal-warning","msa","nda","playbook","poa","redline","rent","saledeed","section-138-notice","trademark-cease-desist"]:
        if t_+".html" not in tool_urls_: bad.append("chat-catalog misses tool "+t_)
    reg_=json.load(io.open(os.path.join(REPO,"_content","registry.json"),encoding="utf-8"))
    if {c["id"] for c in reg_["courses"]} != {c["id"] for c in cat_["courses"]}: bad.append("chat-catalog courses differ from the registry")
except Exception as e_: bad.append("chat-catalog.json unreadable: %s" % e_)
def _matcher(path):  # the whole vbSuggest function, found by matching braces
    s_=io.open(path,encoding="utf-8").read(); i_=s_.find("function vbSuggest(cat, text, prevText) {")
    if i_<0: return None
    d_=0
    for j_ in range(s_.index("{", i_), len(s_)):
        d_ += {"{":1,"}":-1}.get(s_[j_],0)
        if d_==0: return re.sub(r"\s+"," ", re.sub(r"[ \t]//\s[^\n]*", "", s_[i_:j_+1]))  # drop // comments, then one line
    return None
mf_=_matcher(os.path.join(REPO,"_supabase","functions","chat","index.ts")); mw_=_matcher(os.path.join(REPO,"verbatra-chat.js"))
if not mf_ or not mw_: bad.append("vbSuggest matcher not found in the chat function or the widget")
elif mf_!=mw_: bad.append("vbSuggest differs between _supabase/functions/chat/index.ts and verbatra-chat.js (keep them identical)")
else:
    js_=("var vbSuggest=(function(){ %s return vbSuggest; })(); var cat=require(process.argv[1]); var cases=%s; var out=[];"
         "cases.forEach(function(c){var r=vbSuggest(cat,c[0],c[2]||''); var got=r&&r.tools[0]?r.tools[0].id:(r&&r.courses[0]?'course:'+r.courses[0].id:'none');"
         "if(got!==c[1]) out.push(c[0]+' -> '+got+' (want '+c[1]+')'); if(r&&r.tools.length&&!r.courses.length) out.push(c[0]+': tool without courses');});"
         "console.log(JSON.stringify(out));") % (mw_, json.dumps([
        ["Nda","nda"],["I need an NDA for my company that works with data processors","nda"],["rent","rent"],["kiraya agreement banana hai","rent"],
        ["cheque bounce ho gaya","section-138"],["mera client paisa nahi de raha, notice bhejna hai","legal-notice"],["trademark copy kar raha hai","trademark"],
        ["offer letter","employment"],["DPDP","dpa"],["power of attorney chahiye","poa"],["sale deed","saledeed"],["freelancer contract","consultancy"],
        ["review my contract","redline"],["negotiation playbook","playbook"],["MSA","msa"],["legal warning for harassment","legal-warning"],
        ["ESOP vesting","course:founders-agreement"],["gratuity","course:employment-law"],["hi","none"],["aur batao","rent","rent agreement chahiye"],
        ["मुझे किराया एग्रीमेंट चाहिए","rent"],["चेक बाउंस हो गया","section-138"],["एनडीए क्या होता है","nda"],["मुख्तारनामा बनवाना है","poa"],
        ["chek bounce","section-138"],["rent agrement","rent"],["ofer letter","employment"],["trademak copy","trademark"],["notis bhejna hai","legal-notice"]]))
    try:
        r_=subprocess.run(["node","-e",js_,os.path.join(REPO,"chat-catalog.json")], capture_output=True, text=True, timeout=30)
        bad += json.loads(r_.stdout.strip() or '["node failed: %s"]' % r_.stderr.strip()[-150:].replace('"',"'"))
    except Exception as e_: bad.append("matcher test could not run: %s" % e_)
check("36. Ask Verbatra suggests the right tool + courses for keywords", bad[:8])

# 37 tab icon + browser bar follow Theme B on every page (Arnav, 27 Dec 2026: the tab icon was still the old green V).
# One icon block per page (?v= busts browser caches when the icon changes), navy theme-color, navy manifest, no old green.
bad=[]
ICON_BLOCK=['<link rel="icon" href="/favicon.ico?v=3" sizes="48x48">','<link rel="icon" type="image/svg+xml" href="/favicon.svg?v=3">',
 '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png?v=3">','<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png?v=3">',
 '<link rel="apple-touch-icon" sizes="180x180" href="/favicon-180.png?v=3">','<link rel="manifest" href="/manifest.json?v=3">','<meta name="theme-color" content="#070b16">']
for f_ in html:
    s_=io.open(f_,encoding="utf-8").read(); h_=s_[:s_.find("</head>")]
    if "\n".join(ICON_BLOCK) not in h_: bad.append(rel(f_)+": icon block missing or changed")
    if len(re.findall(r'<link rel="(?:icon|apple-touch-icon|manifest)"|<meta name="theme-color"', h_))!=len(ICON_BLOCK): bad.append(rel(f_)+": extra icon/theme-color tags")
for f_ in ("favicon.ico","favicon.svg","favicon-16.png","favicon-32.png","favicon-48.png","favicon-180.png","favicon-192.png","favicon-512.png"):
    if not os.path.exists(os.path.join(REPO,f_)): bad.append(f_+" missing")
fs_=io.open(os.path.join(REPO,"favicon.svg"),encoding="utf-8").read().lower()
if "#1f3d30" in fs_ or "#070b16" not in fs_ or "#d8b36a" not in fs_: bad.append("favicon.svg is not the Theme B navy + gold icon")
mf_=json.load(io.open(os.path.join(REPO,"manifest.json"),encoding="utf-8"))
if mf_.get("theme_color")!="#070b16" or mf_.get("background_color")!="#070b16": bad.append("manifest.json colours are not Theme B navy")
for ic_ in mf_.get("icons",[]):
    if not os.path.exists(os.path.join(REPO,ic_["src"].split("?")[0].lstrip("/"))): bad.append("manifest icon missing: "+ic_["src"])
try:
    from PIL import Image
    px_=Image.open(os.path.join(REPO,"favicon-32.png")).convert("RGB").getpixel((16,4))
    if px_[1]>px_[2]: bad.append("favicon-32.png still looks green %s" % (px_,))
except Exception as e_: bad.append("could not read favicon-32.png: %s" % e_)
check("37. tab icon, app icon and browser bar colour follow Theme B on every page", bad[:8])

# 38 every picture outside the pages is Theme B (Arnav, 29 Dec 2026: the LinkedIn post image was still the old
# green brand; "Saare posts new theme pe banenge. Preview se lekr posts ... Roz qa qc me bhi add kr").
# LinkedIn post images from 29 Dec, share previews, og-image, LinkedIn page logo/covers; templates and video scenes
# without the old green hex codes; og previews drawn with the Theme B fonts. Details in _qa/qc_theme_images.py.
bad=[]
try:
    import importlib.util as ilu_
    sp_=ilu_.spec_from_file_location("qc_theme_images", os.path.join(REPO,"_qa","qc_theme_images.py")); m_=ilu_.module_from_spec(sp_); sp_.loader.exec_module(m_)
    import contextlib as cl_
    with cl_.redirect_stdout(io.StringIO()): bad=m_.main([])
except Exception as e_: bad=["theme image check could not run: %s" % e_]
check("38. LinkedIn posts, share previews and LinkedIn page images are Theme B (no old green)", bad[:8])

# 39 full nav on every real page (Arnav, 29 Dec 2026: the hamburger menu was missing on some pages and the
# Careers item did nothing on tap). Every page that is not a redirect stub must carry the hamburger nav AND a
# Careers item that is a DIRECT link to /openings.html (never the old one-item dropdown). Redirect stubs are exempt.
bad=[]
for p in html:
    s_=io.open(p,encoding="utf-8").read()
    if "vbdd-careers" in s_:
        bad.append(rel(p)+": leftover one-item Careers dropdown (must be a direct link)")
    stub = ('http-equiv="refresh"' in s_) or ('location.replace(' in s_)
    if stub: continue
    if "nav-toggle" not in s_:
        bad.append(rel(p)+": missing the hamburger nav")
    elif 'vbnav-link" href="/openings.html"' not in s_:
        bad.append(rel(p)+": missing the Legal Openings link to /openings.html")
    elif 'href="/openings.html">Careers</a>' in s_:
        bad.append(rel(p)+": nav link still says Careers (it is Legal Openings; Careers is kept for Verbatra's own roles)")
check("39. full nav + Legal Openings link to openings on every non-redirect page", bad)

# 40 Legal Openings (29 Dec 2026): job listings come from outside sources (Adzuna / Jooble), so the page must escape
# every field and only link http(s) URLs (a "javascript:" link from a feed must never become a clickable Apply button).
bad=[]
try:
    s_=io.open(os.path.join(REPO,"openings.html"),encoding="utf-8").read()
    if "function esc(" not in s_: bad.append("openings.html: no esc() for job fields")
    if "/^https?:\\/\\//i.test(j.url)" not in s_: bad.append("openings.html: Apply link not limited to http(s) URLs")
    if "esc(j.title)" not in s_ or "esc(j.snippet)" not in s_: bad.append("openings.html: job title/snippet not escaped")
except Exception as e_: bad=["openings check could not run: %s" % e_]
check("40. Legal Openings escapes job fields and links only http(s) URLs", bad)

# 41 open mobile menu stays on screen and on top (Arnav, 30 Dec 2026: on the phone the open menu turned grey, scrolled
# away with the page and its links did nothing). Pages set html,body{overflow-x:clip}, so the lock must be on <html>,
# body must stay a non-scroller, and the nav (which holds the drawer) must sit above the dim overlay while open.
bad=[]
_sk=io.open(os.path.join(REPO,"verbatra-skin.css"),encoding="utf-8").read().replace(" ","")
for need in ("html:has(body.nav-locked)","body.nav-locked,body.vb-lock{overflow-y:visible!important;overflow-x:clip!important}","z-index:401!important"):
    if need not in _sk: bad.append("verbatra-skin.css: missing open-menu rule "+need)
check("41. open mobile menu is locked to the screen and above its overlay", bad)

# 42 SEO (30 Dec 2026): search titles, public tool intros, breadcrumbs and the sitemap come from _content/build_seo.py.
# The tool gate must never redirect: Googlebot is always signed out, so a redirect to the noindex login page keeps
# all 14 tool pages out of Google. The sitemap lists only pages a signed-out visitor can read.
bad=[]
r_=subprocess.run([sys.executable, os.path.join(REPO,"_content","build_seo.py"), "--check"], capture_output=True, text=True)
if r_.returncode!=0: bad.append((r_.stdout.strip() or r_.stderr.strip())[-200:])
_g=io.open(os.path.join(REPO,"verbatra-gate.js"),encoding="utf-8").read()
if "location.replace" in _g or 'classList.add("vb-locked")' not in _g: bad.append("verbatra-gate.js redirects again: tool pages drop out of Google")
_ti={}
for u_ in re.findall(r"<loc>https://www\.verbatra\.com/([^<]*)</loc>", io.open(os.path.join(REPO,"sitemap.xml"),encoding="utf-8").read()):
    f_=u_ or "index.html"; s_=io.open(os.path.join(REPO,f_),encoding="utf-8").read()
    if re.search(r'name="robots" content="[^"]*noindex', s_): bad.append("sitemap lists a noindex page "+f_)
    if re.search(r"-(m[2-9]|q\d+)\.html$", f_): bad.append("sitemap lists a page behind sign-in "+f_)
    t_=re.search(r"<title>(.*?)</title>", s_, re.S).group(1)
    if t_ in _ti: bad.append("same title on %s and %s" % (_ti[t_], f_))
    _ti[t_]=f_
    if f_[:-5] in TOOLS and s_.count('class="vb-intro"')!=1: bad.append(f_+": public intro missing")
check("42. SEO layer current, tools readable signed out, sitemap public pages only", bad[:8])

# 43 No phone number on the site (Arnav, 2 Jan 2027, 66a3304 + 63ae16e): the founder's number was taken out of the
# JSON-LD contactPoint, the contact / privacy / refund / terms pages and the Ask Verbatra KB. Contact is email + LinkedIn
# only. Scans the published pages, scripts and data, the builders and templates in _content and the chat function
# (SITE_FACTS), so no build or bot answer brings a number back. Separators (&nbsp;, spaces, dashes, brackets) are ignored.
_SEP=re.compile(r"(&nbsp;|&#160;|\\u00a0|[\s\u00a0().-])")
bad=[]
_pf=glob.glob(REPO+"/*.html")+glob.glob(REPO+"/*.js")+glob.glob(REPO+"/*.json")
for _d in ("py","html","json","txt"): _pf+=glob.glob(REPO+"/_content/**/*."+_d, recursive=True)
_pf+=glob.glob(REPO+"/_supabase/functions/*/index.ts")
for p in _pf:
    s_=io.open(p,encoding="utf-8",errors="replace").read(); r_p=os.path.relpath(p,REPO)
    if re.search(r"(\+91|0091)[6-9]\d{9}(?!\d)", _SEP.sub("",s_)): bad.append(r_p+": an Indian mobile number")
    if re.search(r'"telephone"\s*:', s_): bad.append(r_p+": telephone in structured data")
    if re.search(r'href="tel:', s_): bad.append(r_p+": tel: link")
    if re.search(r"Phone\s*/\s*WhatsApp", s_, re.I): bad.append(r_p+": Phone / WhatsApp contact line")
check("43. no phone number on the site, builders or chatbot (email + LinkedIn only)", bad[:8])

print()
print("="*60)
print("QA: %s" % ("ALL CHECKS PASSED" if not fails else "%d FAILED"%len(fails)))
sys.exit(1 if fails else 0)
