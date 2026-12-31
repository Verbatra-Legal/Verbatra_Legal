# -*- coding: utf-8 -*-
"""SEO layer: search titles/descriptions, public intro on the 15 gated tools, breadcrumbs, sitemap.

One source of truth for which search phrase each page targets (KEYWORDS / TOOLS / PAGES / COURSES below).
Idempotent. Usage (repo root):  python3 _content/build_seo.py [--check]
--check changes nothing and exits 1 if a page is out of date (QA check 42). sync_nav.py runs this after builds.

Why the intro exists: /verbatra-gate.js used to send every signed-out visitor to /login.html (noindex). Googlebot is
always signed out, so none of the 14 tool pages could be indexed. Now the gate only hides the tool (html.vb-locked)
and the visitor sees this intro, the related links and the FAQ. Sign-in is still required to use the tool."""
import html, io, json, os, re, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "https://www.verbatra.com/"
# Pages that need sign-in to read: must match GATED in /verbatra-learn.js. Never in the sitemap.
GATED = re.compile(r"^(course-[a-z0-9-]+-(m([2-9]|[1-9]\d)|q\d+)|module-[2-9]|quiz-\d+)\.html$")

# file: title, description, H1, intro, what the draft covers, how-to line, guide links, target phrases
TOOLS = {
 "nda": ("NDA Format India: Free NDA Generator (Word, PDF)",
  "Create a mutual or one-way NDA for India in the right format. Confidentiality period, governing law, data protection and dispute clauses. Download Word or PDF.",
  "NDA format for India, ready to fill in",
  "A non-disclosure agreement (NDA) sets out what is confidential, who may see it and for how long. Fill in the parties and the purpose, and the format adapts to a mutual or one-way arrangement and to the jurisdiction you choose.",
  ["Mutual or one-way confidentiality", "Purpose of disclosure and confidentiality period", "Courts or arbitration", "Optional data-protection clause", "Optional non-circumvention and non-solicitation"],
  [("/blog-nda-india-guide.html", "Guide: the NDA clauses that matter in India"), ("/course-nda-drafting.html", "Free course: NDA Drafting Masterclass")],
  ["nda format india", "nda generator india", "mutual nda format", "non disclosure agreement format word"]),
 "msa": ("Master Service Agreement Format India (MSA)",
  "Draft a Master Service Agreement for India: scope, payment, IP, liability cap, indemnity, termination and disputes, adapted to 19 industries. Word or PDF.",
  "Master Service Agreement (MSA) format",
  "A Master Service Agreement fixes the legal terms once, so each new project needs only a short statement of work. Choose your industry and jurisdiction, and the draft brings in the matching clauses, courts and tax wording.",
  ["Commercial and payment terms", "Ownership of intellectual property", "Liability cap and risk", "Sector clauses for 19 industries", "Courts or arbitration"],
  [("/blog-saas-msa-india-clauses.html", "Guide: SaaS MSA clauses in India"), ("/course-msa-india.html", "Free course: MSAs for Indian Businesses")],
  ["master service agreement format india", "msa template india", "saas msa india"]),
 "dpa": ("DPDP Data Processing Agreement Template India",
  "Draft a Data Processing Agreement for India's DPDP Act, 2023, the GDPR and other regimes, with annexes for processing details and security. Word or PDF.",
  "Data Processing Agreement template for the DPDP Act",
  "Section 8(2) of the DPDP Act, 2023 lets a business engage a data processor only under a valid contract. Pick the data-protection regime, and this template changes its terms, regulator and transfer wording to match.",
  ["39 data-protection regimes, including the DPDP Act and the GDPR", "Details of processing in Annex A", "Processor obligations", "Cross-border transfer wording", "Three standard annexes"],
  [("/blog-dpdp-dpa-checklist.html", "Checklist: 10 clauses every DPA should have"), ("/course-dpdp-compliance.html", "Free course: DPDP Act 2023 Compliance")],
  ["dpdp data processing agreement template", "dpa template india", "data processing agreement format"]),
 "consultancy": ("Consultancy Agreement Format India (Freelancers)",
  "Create a consultancy or freelancer agreement for India: fees, IP assignment, confidentiality, termination and independent-contractor terms. Word or PDF.",
  "Consultancy and freelancer agreement format",
  "A consultancy agreement records the work, the fee and who owns the result, and makes clear that the consultant is not an employee. Enter the client, the consultant and the engagement to build the draft.",
  ["Scope of work and fee structure", "Assignment of intellectual property", "Confidentiality", "Independent-contractor status", "Governing law for your jurisdiction"],
  [("/course-contract-law-essentials.html", "Free course: Indian Contract Law Essentials"), ("/blog-legal-checklist-for-startups.html", "Legal checklist for Indian startups")],
  ["consultancy agreement format india", "freelancer agreement format india", "consultant contract format"]),
 "employment": ("Employment Agreement and Offer Letter Format India",
  "Create an offer letter or employment agreement for India: role, salary, probation, notice period, confidentiality, IP and termination. Download in Word or PDF.",
  "Employment agreement and offer letter format",
  "Choose an offer letter or a full employment agreement, then add the employer, the employee, the role and the pay. The draft sets out the terms both sides need to agree before the first working day.",
  ["Offer letter or employment agreement", "Role, salary and probation", "Notice period and termination", "Confidentiality", "Ownership of work and IP"],
  [("/blog-appointment-letter-labour-codes.html", "Guide: appointment letters under the Labour Codes"), ("/course-employment-law.html", "Free course: Indian Employment Law")],
  ["offer letter format india", "employment agreement format india", "appointment letter format"]),
 "rent": ("Rent Agreement Format India: Word and PDF",
  "Create a residential rent agreement or commercial lease for India: rent, deposit, term, notice and key clauses. Download the format in Word or PDF.",
  "Rent agreement format for homes and offices",
  "Create a residential rent agreement or a commercial lease. Enter the property, the landlord, the tenant, the rent and the term, and the clauses adjust to what you choose.",
  ["Residential or commercial", "Rent and security deposit", "Term and notice", "Landlord and tenant details", "Governing law for your jurisdiction"],
  [("/blog-documents-you-cannot-e-sign-india.html", "Guide: documents you can't e-sign in India"), ("/course-e-signatures-india.html", "Free course: E-Contracts, E-Signatures and E-Stamping")],
  ["rent agreement format", "rent agreement format in word", "commercial lease agreement format india"]),
 "saledeed": ("Sale Deed Format India: Word and PDF",
  "Draft a sale deed for property in India: seller, buyer, consideration, title warranties, possession and property schedule. Download in Word or PDF.",
  "Sale deed format for property in India",
  "A sale deed transfers ownership of immovable property from the seller to the buyer. Add the parties, the price and the property details to prepare a first draft for your lawyer to check before stamping and registration.",
  ["Seller and buyer details", "Sale consideration", "Title warranties", "Possession", "Property schedule"],
  [("/course-sale-deed.html", "Free course: Sale Deeds and Property Conveyance"), ("/course-poa-drafting.html", "Free course: Power of Attorney")],
  ["sale deed format", "sale deed format in word", "property sale deed draft india"]),
 "poa": ("Power of Attorney Format: General and Special",
  "Create a general or special power of attorney for India. Choose financial, property or legal powers, with witness and execution blocks. Word or PDF.",
  "Power of Attorney format, general or special",
  "A power of attorney lets someone you trust act for you. Choose a general or special POA, select the powers to give, and name the principal and the attorney.",
  ["General or special POA", "Financial, property and legal powers", "Principal and attorney details", "Witness block", "Execution block"],
  [("/course-poa-drafting.html", "Free course: Power of Attorney"), ("/blog-documents-you-cannot-e-sign-india.html", "Guide: documents you can't e-sign in India")],
  ["power of attorney format", "general power of attorney format india", "special power of attorney format"]),
 "legal-notice": ("Legal Notice Format India: Create One Online",
  "Draft a legal notice in the usual Indian format: parties, facts, claim, demand and time to respond. For payment, breach, eviction and more. Word or PDF.",
  "Legal notice format for India",
  "A legal notice tells the other side what went wrong, what you want and how long they have to respond before you go to court. Add the client, the recipient and the facts to build the draft.",
  ["Client and recipient details", "Facts and cause of action", "Clear demand", "Time to respond", "Advocate's details, if one is sending it"],
  [("/course-legal-notices.html", "Free course: Legal Notices and Pre-Litigation Strategy"), ("/blog-msme-delayed-payment-45-day-rule.html", "Guide: the MSME 45-day payment rule")],
  ["legal notice format", "legal notice for recovery of money format", "legal notice format india word"]),
 "legal-warning": ("Legal Warning Notice and Letter Format, Online",
  "Draft a legal warning letter for breach of contract, payment default, IP misuse, confidentiality breach or harassment. A first step before a legal notice.",
  "Legal warning letter format",
  "A legal warning is a firm first letter, sent before a formal legal notice. State what happened, what must stop or be paid, and by when.",
  ["Breach of contract or payment default", "IP or confidentiality breach", "Harassment and related matters", "Sender and recipient details", "Demand and deadline"],
  [("/course-legal-notices.html", "Free course: Legal Notices and Pre-Litigation Strategy"), ("/legal-notice.html", "Next step: the formal legal notice")],
  ["legal warning letter format", "warning notice format", "breach of contract warning letter"]),
 "section-138-notice": ("Cheque Bounce Notice Format: Section 138 NI Act",
  "Draft a cheque bounce notice under Section 138 of the NI Act. Send it within 30 days of the bank's memo; the drawer then has 15 days to pay. Word or PDF.",
  "Cheque bounce notice format under Section 138",
  "When a cheque is dishonoured, Section 138 of the Negotiable Instruments Act, 1881 gives the payee 30 days from the bank's information to send a written demand. The drawer then has 15 days from receiving it to pay. Add the cheque details to draft the notice.",
  ["Payee and drawer details", "Cheque number, date and amount", "Dishonour details from the bank memo", "Demand to pay within 15 days", "Advocate's details, if one is sending it"],
  [("/blog-section-138-notice-india.html", "Guide: a Section 138 notice that holds up"), ("/course-section-138.html", "Free course: NI Act and Section 138")],
  ["cheque bounce notice format", "section 138 notice format", "cheque bounce legal notice generator"]),
 "trademark-cease-desist": ("Trademark Cease and Desist Letter Format India",
  "Draft a trademark cease and desist letter for India covering registered marks and passing off, with demands to stop, destroy stock and give an undertaking.",
  "Trademark cease and desist letter format",
  "Tell an infringer to stop using your mark. Set out your rights, show the infringing use and choose your demands. The letter covers both registered marks and passing off.",
  ["Registered marks and passing off", "Trademark details", "Description of the infringing use", "Demands: stop, destroy, undertake, account for profits", "Deadline to comply"],
  [("/blog-trademark-cease-and-desist-reply.html", "Guide: how to reply to a cease-and-desist letter"), ("/course-legal-notices.html", "Free course: Legal Notices")],
  ["trademark cease and desist letter format india", "trademark infringement notice format"]),
 "auto-redline": ("Contract Negotiator and Redliner for Word",
  "Upload any contract in Word. Get it back redlined for your side, with tracked changes and a comment on each change, ready to send to the other party.",
  "Negotiate and redline a contract in Word",
  "Someone has sent you a contract and you have no lawyer on your team. Upload the Word file and tell us your side, your country and your industry. You get the same file back, in the same formatting, with tracked changes. Each change has a comment that explains your position to the other party.",
  ["Any contract: services, software, supply, distribution, employment, rent, loan, confidentiality and more", "Your country and your industry are taken into account", "A comment on every change, written for the other party and sent in your name", "Clauses that are missing, such as exclusions or a liability cap", "An email to send with the marked-up file"],
  [("/blog-saas-msa-india-clauses.html", "Guide: SaaS MSA clauses in India"), ("/redline-practice.html", "Learn to redline contracts yourself")],
  ["contract negotiation tool", "contract redlining tool", "auto redline contract", "redline saas agreement", "contract review with track changes"]),
 "redline": ("Contract Risk Review Tool: NDA, MSA and More",
  "Check an NDA, MSA, consultancy or employment contract for risky clauses. Use a guided checklist or paste the text to see severity flags and redlines.",
  "Contract risk review tool for Indian businesses",
  "Find the clauses that could cost you before you sign. Walk through a guided checklist, or give the Smart Scanner your contract, and get a report with severity flags and suggested redlines.",
  ["Guided checklist or Smart Scanner", "NDA, MSA, consultancy and employment contracts", "Severity flags for each issue", "Suggested redline wording", "Report in Word or PDF"],
  [("/playbook.html", "Next: set your negotiation positions"), ("/redline-practice.html", "Practise redlining on a sample contract")],
  ["contract risk review tool", "contract review tool india", "nda review checklist"]),
 "playbook": ("Contract Negotiation Playbook Generator",
  "Build a contract negotiation playbook: preferred position, two fallbacks and a walk-away point for each clause, by contract type, side, industry and regime.",
  "Contract negotiation playbook generator",
  "Give your team one agreed answer for every clause: the position to open with, two fallbacks in order, and the point where you walk away or escalate. Built for your contract type, your side of the deal and your industry.",
  ["Preferred position for each clause", "Fallback 1 and Fallback 2", "Walk-away and escalation point", "Regimes such as the DPDP Act, GDPR and DORA", "Word or PDF output"],
  [("/blog-contract-playbook-template.html", "Guide: contract playbook template with 5 examples"), ("/course-contract-lifecycle-management.html", "Free course: Contract Lifecycle Management")],
  ["contract negotiation playbook generator", "contract playbook template", "fallback positions contract"]),
}

# Other public pages: title, description
PAGES = {
 "index.html": ("Free Legal Document Generator & Contract Review | Verbatra",
  "Create NDAs, MSAs, DPAs, rent agreements, legal notices and more, review contract risk, and take free law courses. Built by a corporate lawyer. 45 jurisdictions."),
 "openings.html": ("Legal Jobs in India: Law and Compliance Openings | Verbatra",
  "Legal and compliance jobs across India, refreshed daily. Browse in-house, law firm, internship and remote roles, and apply on the original listing."),
 "redline-practice.html": ("Contract Redlining Practice: Scored Exercises | Verbatra",
  "Practise contract redlining on realistic NDA, MSA, employment and consultancy drafts. Edit clauses, add comments, get a score and compare with model answers."),
 "courses.html": ("Free Law Courses in India with Verified Certificates | Verbatra",
  "Free online law courses on contract drafting, the DPDP Act, employment law, cheque bounce, AI and legal tech. Quizzes, a free badge and optional verified certificates."),
 "blog.html": ("Legal Guides for Indian Businesses and Founders | Verbatra",
  "Plain-English guides on Indian contracts, the DPDP Act, labour codes, cheque bounce, e-signatures and startup legal work, from the Verbatra team."),
 "pricing.html": ("Pricing: Legal Document Plans and Certificates | Verbatra", None),
 "contact.html": ("Contact Verbatra: Tools, Courses and Billing Help",
  "Contact Verbatra for help with the document tools, contract review, courses, certificates, your account or billing. Email us or send a message."),
 "founder.html": ("Arnav Bhardwaj, Corporate Lawyer and Founder | Verbatra", None),
 "blog-legal-operations-without-a-team.html": ("Legal Operations Without a Legal Team: A Playbook | Verbatra",
  "How a founder can run contracts, compliance, notices and records without a legal team: a practical playbook to use until you can hire counsel."),
 "blog-why-startups-skip-legal.html": ("Why Founders Skip Legal, and What It Costs Later | Verbatra", None),
}
EXTRA = {
 "blog-msme-delayed-payment-45-day-rule.html": ("MSME 45 Days Payment Rule: Is the Date Extended? | Verbatra", "Has the MSME 45 days payment date been extended? No, as of 31 December 2026. See the 15 and 45-day limits, section 37(2)(g), and work out your deadline."),
 "blog-section-138-notice-india.html": ("Section 138 Notice: Timeline, Format, Calculator | Verbatra", "Cheque bounced? Work out the last safe date for a Section 138 notice, the 15 days to pay and the month to file, and see what the notice must say."),
 "blog-dpdp-dpa-checklist.html": ("DPDP Agreement (DPA) Checklist: 10 Key Clauses | Verbatra", None),
 "blog-appointment-letter-labour-codes.html": ("Appointment Letter Rules Under the Labour Codes | Verbatra", None),
 "blog-cert-in-6-hour-cyber-incident-reporting.html": ("CERT-In 6-Hour Cyber Incident Reporting Guide | Verbatra", None),
 "blog-check-ai-case-citations.html": ("How to Verify AI Legal Citations in India | Verbatra", "AI tools invent judgments and paragraphs. How to check any case citation or section on official Indian sites in ten minutes, with a 2026 Supreme Court example."),
 "blog-trademark-cease-and-desist-reply.html": ("How to Reply to a Trademark Cease-and-Desist | Verbatra", None),
 "course-ai-legal-work.html": (None, "Free course on using AI in Indian legal work: fake citations, privilege, the DPDP Act, checking official sources, and the 2026 Supreme Court ruling."),
 "course-contract-law-essentials.html": (None, "Free six-module course on Indian contract law: offer, consideration, capacity, void agreements, breach and remedies, with three quizzes and a free badge."),
 "course-e-signatures-india.html": (None, "Free course on e-contracts in India: e-signatures and Aadhaar eSign, documents that still need paper, e-stamping, and proving e-signed contracts in court."),
 "course-nda-drafting.html": (None, "Free six-module course on drafting and reviewing NDAs under Indian law, for lawyers and non-lawyers. Includes three quizzes and a free badge."),
 "course-ai-legal-work-m1.html": ("How Generative AI Works, and Why It Invents Cases | Verbatra", None),
 "course-contract-lifecycle-management-m1.html": ("Contract Lifecycle Stages, Request to Renewal | Verbatra", None),
 "course-employment-law-m1.html": ("Worker vs Non-Worker Under the Labour Codes | Verbatra", None),
 "course-section-138-m1.html": ("Negotiable Instruments Act: Cheques, Dishonour | Verbatra", None),
 "course-dpdp-compliance-m1.html": ("DPDP Act 2023 Overview: Key Terms and Scope | Verbatra", "A plain-English overview of the Digital Personal Data Protection Act, 2023. Module 1 of the free DPDP Act compliance course from Verbatra."),
 "course-msa-india-m1.html": (None, "What a Master Service Agreement does, and why a business needs one. Module 1 of the free course on MSAs for Indian businesses from Verbatra."),
 "course-poa-drafting-m1.html": ("GPA vs SPA: General and Special Power of Attorney | Verbatra", "The difference between a general and a special power of attorney in India. Module 1 of the free Power of Attorney course from Verbatra."),
 "course-sale-deed-m1.html": (None, "The legal framework for transferring property in India. Module 1 of the free course on sale deeds and property conveyance from Verbatra."),
 "course-verify.html": (None, "Check a Verbatra course certificate by its ID. Employers and clients can confirm who earned it, for which course and when, from any device."),
 "courses.html": (None, "Free online law courses in India on contracts, DPDP, employment law and AI. Earn a free badge, or add a verified certificate for Rs 499 or with a plan."),
 "course-dpdp-compliance.html": (None, "Free DPDP Act course online: 6 modules on consent, data fiduciary duties, penalties and compliance, with quizzes. Free badge; optional paid certificate."),
 "refund-policy.html": (None, "How to cancel a Verbatra subscription, when a payment can be refunded, and how to ask for help with billing or course certificates."),
}
COURSES = {
 "ai-legal-work": "AI for Lawyers: Free Online Course India | Verbatra",
 "contract-law-essentials": "Indian Contract Law: Free Online Course | Verbatra",
 "contract-lifecycle-management": "Contract Lifecycle Management: Free Course | Verbatra",
 "dpdp-compliance": "DPDP Act Course: Free, Online, 6 Modules | Verbatra",
 "e-signatures-india": "E-Signatures and E-Stamping India: Free Course | Verbatra",
 "employment-law": "Indian Employment Law: Free Online Course | Verbatra",
 "founders-agreement": "Founders' Agreement: Free Startup Law Course | Verbatra",
 "legal-notices": "Legal Notice Drafting: Free Online Course | Verbatra",
 "msa-india": "Master Service Agreements: Free Course India | Verbatra",
 "nda-drafting": "NDA Drafting: Free Online Course India | Verbatra",
 "poa-drafting": "Power of Attorney Drafting: Free Course | Verbatra",
 "sale-deed": "Sale Deed Drafting: Free Property Law Course | Verbatra",
 "section-138": "Section 138 Cheque Bounce: Free Law Course | Verbatra",
}
# "Do it now" link from a guide to the tool that does the job (only guides that had no link in the text)
PRACTICE = ("/redline-practice.html", "Practise redlining")
# Courses whose skills can be tried out on a contract straight away
PRACTISE = {"nda-drafting", "msa-india", "employment-law", "contract-law-essentials", "contract-lifecycle-management"}
GUIDE_TOOL = {
 "blog-contract-playbook-template.html": [("/playbook.html", "Build your playbook"), PRACTICE],
 "blog-nda-india-guide.html": [("/nda.html", "Create an NDA"), PRACTICE, ("/course-nda-drafting.html", "Take the free NDA drafting course")],
 "blog-dpdp-dpa-checklist.html": [("/dpa.html", "Draft a Data Processing Agreement"), ("/course-dpdp-compliance.html", "Take the free DPDP Act course")],
 "blog-saas-msa-india-clauses.html": [("/msa.html", "Draft a Master Service Agreement"), ("/blog-msme-delayed-payment-45-day-rule.html#calculator", "Check an MSME payment deadline"), ("/course-msa-india.html", "Take the free MSA course")],
 "blog-legal-checklist-for-startups.html": [("/employment.html", "Create an offer letter"), ("/blog-msme-delayed-payment-45-day-rule.html#calculator", "Check an MSME payment deadline"), ("/course-founders-agreement.html", "Take the free founders' agreement course")],
 "blog-legal-operations-without-a-team.html": [("/playbook.html", "Build a negotiation playbook"), ("/blog-section-138-notice-india.html#calculator", "Check cheque bounce deadlines"), ("/course-contract-lifecycle-management.html", "Take the free CLM course")],
 "blog-why-startups-skip-legal.html": [("/redline.html", "Check a contract for risk"), ("/course-contract-law-essentials.html", "Take the free contract law course"), ("/courses.html", "See all free law courses")],
 "blog-section-138-notice-india.html": [("/section-138-notice.html", "Draft a cheque bounce notice"), ("/course-section-138.html", "Take the free Section 138 course")],
 "blog-appointment-letter-labour-codes.html": [("/employment.html", "Create an appointment letter"), ("/course-employment-law.html", "Take the free employment law course")],
}
CRUMB = {"redline-practice.html": "Contract Redlining Practice", "openings.html": "Legal Openings", "pricing.html": "Pricing", "contact.html": "Contact", "terms.html": "Terms of Use",
         "refund-policy.html": "Cancellation and Refunds", "privacy.html": "Privacy Policy", "courses.html": "Courses", "blog.html": "Blog",
         "course-verify.html": "Verify a Certificate"}

esc = lambda t: html.escape(t, quote=True).replace("&#x27;", "'")
unesc = html.unescape


def meta(s, title=None, desc=None):
    def put(pat, v, s):
        return re.sub(pat, lambda m: m.group(1) + esc(v), s, count=1)
    if title:
        s = re.sub(r"<title>.*?</title>", lambda m: "<title>%s</title>" % esc(title), s, count=1, flags=re.S)
        for p in (r'(<meta property="og:title" content=")[^"]*', r'(<meta name="twitter:title" content=")[^"]*'): s = put(p, title, s)
    if desc:
        for p in (r'(<meta name="description" content=")[^"]*', r'(<meta property="og:description" content=")[^"]*', r'(<meta name="twitter:description" content=")[^"]*'): s = put(p, desc, s)
    return s


def block(s, name, body, anchor):
    """Insert or refresh a marked block; anchor(s) gives the position for a first insert."""
    a, z = "<!-- VB-%s -->" % name, "<!-- /VB-%s -->" % name
    new = a + "\n" + body + "\n" + z
    if a in s:
        return re.sub(re.escape(a) + r".*?" + re.escape(z), lambda m: new, s, count=1, flags=re.S)
    i = anchor(s)
    if i < 0: raise SystemExit("build_seo: no place for " + name)
    return s[:i] + new + "\n" + s[i:]


def ld(obj): return '<script type="application/ld+json">%s</script>' % json.dumps(obj, ensure_ascii=False)


def crumbs(items):
    return {"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": BASE + u} for i, (n, u) in enumerate(items)]}


def intro(t):
    ti, d, h1, p, covers, links, kw = TOOLS[t]
    login = "/login.html?redirect=%2F" + t + ".html"
    act = {"auto-redline": "Log in to redline a contract", "redline": "Log in to review a contract", "playbook": "Log in to build your playbook"}.get(t, "Log in to start drafting")
    third = "Check every change, then download the Word file. Ask a lawyer to read it if the contract is valuable or unusual." if t == "auto-redline" else "Download the result in Word or PDF. Have a qualified lawyer check it before you rely on it."
    second = "Upload the Word file and choose your side." if t == "auto-redline" else "Give it the contract and answer a few questions." if t == "redline" else "Fill in the form and check the live preview." if t != "playbook" else "Choose the contract types, your side and your stance."
    return """<section class="vb-intro" aria-labelledby="vb-intro-h">
  <h1 id="vb-intro-h">%s</h1>
  <p class="vbi-lead">%s</p>
  <p class="vbi-act"><a class="vbi-btn" href="%s" rel="nofollow">%s</a><span>Sign in with a code sent to your email. 5 free credits a month.</span></p>
  <div class="vbi-cols">
    <div><h2>What it covers</h2><ul>%s</ul></div>
    <div><h2>How it works</h2><ol><li>Log in with your email.</li><li>%s</li><li>%s</li></ol>
      <h2>Learn more</h2><ul>%s</ul></div>
  </div>
</section>""" % (esc(h1), esc(p), login, act, "".join("<li>%s</li>" % esc(c) for c in covers), second, third,
                 "".join('<li><a href="%s">%s</a></li>' % (u, esc(n)) for u, n in links))


def page(fn, s):
    t = fn[:-5]
    title = unesc(re.search(r"<title>(.*?)</title>", s, re.S).group(1))
    if t in TOOLS:
        ti, d, h1 = TOOLS[t][:3]
        s = meta(s, ti + " | Verbatra", d)
        s = block(s, "INTRO", intro(t), lambda x: x.index("</header>") + len("</header>\n"))
        if '"BreadcrumbList"' not in s or "<!-- VB-CRUMBS -->" in s:
            s = block(s, "CRUMBS", ld(crumbs([("Verbatra", ""), (ti.split(":")[0], fn)])), lambda x: x.index("</head>"))
    elif fn in PAGES:
        s = meta(s, *PAGES[fn])
    m = re.match(r"course-([a-z0-9-]+?)(-m1)?\.html$", fn)
    if m and fn != "course-verify.html" and not GATED.match(fn):
        cid = m.group(1); name = unesc(re.search(r"<h1[^>]*>(.*?)</h1>", s, re.S).group(1)); name = re.sub("<[^>]+>", "", name).strip()
        land = "course-%s.html" % cid
        if not m.group(2):
            s = meta(s, COURSES.get(cid) or title.replace(" — ", ": "))
            tr = [("Verbatra", ""), ("Courses", "courses.html"), (name, fn)]
        else:
            nt = re.sub(r"^Module 1: ", "", title); nt = re.sub(r" \| Verbatra( Courses)?$", "", nt)
            s = meta(s, nt.replace(" — ", ": ") + " | Verbatra")
            cn = re.search(r'"isPartOf"\s*:\s*\{"@type"\s*:\s*"Course"\s*,\s*"name"\s*:\s*"([^"]+)"', s)
            tr = [("Verbatra", ""), ("Courses", "courses.html"), (cn.group(1) if cn else "Course", land), (name, fn)]
        if not m.group(2):  # the badge is free: say so at the top of every course (Arnav, 31 Dec 2026)
            line = ('<p class="vb-badge-line"><b>Earn a free badge.</b> Pass the final assessment and share it on LinkedIn. '
                    'A verified certificate with your name and a unique ID is optional: \u20b9499, or included in any plan.%s</p>'
                    % (' <a href="/redline-practice.html">Practise on a sample contract</a>' if cid in PRACTISE else ""))
            s = block(s, "BADGE", line, lambda x: x.index("</div>", x.index('class="course-meta"')) + len("</div>\n"))
        s = block(s, "CRUMBS", ld(crumbs(tr)), lambda x: x.index("</head>"))
    if fn in CRUMB:
        body = ld(crumbs([("Verbatra", ""), (CRUMB[fn], fn)]))
        s = block(s, "CRUMBS", body, lambda x: x.index("</head>"))
    if fn in GUIDE_TOOL:
        links = "".join('<a href="%s">%s</a>' % (u, esc(n)) for u, n in GUIDE_TOOL[fn])
        s = block(s, "DO", '<div class="vb-do">%s</div>' % links, lambda x: x.index("</article>") + len("</article>\n"))
    elif "<!-- VB-DO -->" in s:  # copied from the blog template: these buttons belong to that guide only
        s = re.sub(r"<!-- VB-DO -->.*?<!-- /VB-DO -->\n?", "", s, flags=re.S)
    if fn == "index.html":
        # crawlers read the page before the counter animation runs: ship the real number, not 0
        s = re.sub(r'(<div class="n" data-n="(\d+)"(?: data-suf="([^"]*)")?>)[^<]*', lambda k: k.group(1) + k.group(2) + (k.group(3) or ""), s)
        s = s.replace('"url": "https://www.verbatra.com/logo.png", "width": 200, "height": 60', '"url": "https://www.verbatra.com/favicon-512.png", "width": 512, "height": 512')
    if fn in EXTRA: s = meta(s, *EXTRA[fn])
    # house rule: no em dashes in what search engines and shared links show
    if not GATED.match(fn):
        hd, rest = s.split("</head>", 1)
        fix = lambda v: re.sub(r"\s*(?:—|&mdash;)\s*", ", ", v)
        hd = re.sub(r"<title>.*?</title>", lambda k: re.sub(r"\s*(?:—|&mdash;)\s*", ": ", k.group(0), count=1), hd, flags=re.S)
        hd = re.sub(r'<meta (?:name|property)="(?:og:title|twitter:title)" content="[^"]*"', lambda k: re.sub(r"\s*(?:—|&mdash;)\s*", ": ", k.group(0), count=1), hd)
        hd = re.sub(r'<meta (?:name|property)="[^"]*(?:description|title)" content="[^"]*"', lambda k: fix(k.group(0)), hd)
        s = hd + "</head>" + rest
    return s


def public(fn, s):
    return not GATED.match(fn) and not re.search(r'name="robots" content="[^"]*noindex', s) and 'http-equiv="refresh"' not in s and fn not in ("404.html",)


def sitemap(pages, changed):
    p = os.path.join(ROOT, "sitemap.xml"); old = io.open(p, encoding="utf-8").read()
    last = dict(re.findall(r"<loc>%s([^<]*)</loc><lastmod>([^<]*)</lastmod>" % re.escape(BASE), old))
    today = datetime.date.today().isoformat()
    out = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for fn in sorted(pages, key=lambda f: (f != "index.html", f)):
        loc = "" if fn == "index.html" else fn
        out.append("  <url><loc>%s%s</loc><lastmod>%s</lastmod></url>" % (BASE, loc, today if fn in changed else last.get(loc, today)))
    return old, "\n".join(out + ["</urlset>"]) + "\n"


def build(check=False):
    changed, pages = [], []
    for fn in sorted(f for f in os.listdir(ROOT) if f.endswith(".html")):
        fp = os.path.join(ROOT, fn); s = io.open(fp, encoding="utf-8", newline="").read()
        if not public(fn, s): continue
        pages.append(fn); n = page(fn, s)
        if n != s:
            changed.append(fn)
            if not check: io.open(fp, "w", encoding="utf-8", newline="").write(n)
    old, new = sitemap(pages, changed)
    urls = lambda x: re.findall(r"<loc>([^<]*)", x)
    if urls(old) != urls(new) or changed:
        if check:
            if urls(old) != urls(new): changed.append("sitemap.xml")
        else: io.open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8").write(new)
    return changed


if __name__ == "__main__":
    ck = "--check" in sys.argv; c = build(ck)
    print("SEO: %s" % ("up to date" if not c else ("out of date: " if ck else "updated: ") + ", ".join(c[:12]) + (" +%d more" % (len(c) - 12) if len(c) > 12 else "")))
    sys.exit(1 if ck and c else 0)
