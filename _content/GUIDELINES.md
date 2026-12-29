# Verbatra content rules

This file governs every automated blog, course and LinkedIn post. Folders starting with `_` are not published by GitHub Pages.

## 1. Who is speaking
- The byline is **Verbatra team**, never a person. Do not name or promote the founder as a lawyer for hire.
- The founder is an enrolled advocate. Bar Council of India Rules, Part VI, Chapter II, Rule 36 bars advocates from soliciting work or advertising, directly or indirectly. So:
  - Content is **educational**: explain the law, how documents work, common mistakes.
  - Never invite readers to hire a lawyer from Verbatra, never mention fees for legal services, never use testimonials, "best", "top", "No. 1", case-win claims, or "contact us for legal help".
  - Promoting Verbatra's **products** (tools, courses, certificates, plans) is fine.
- Every blog and course ends with a short "not legal advice" note.

## 2. Never repeat
Before writing anything, read `_content/registry.json`. A new piece must be a **different topic**, not a re-angle of an existing one:
- No two blogs share a primary topic, a primary keyword, or a slug stem.
- No blog may restate an existing blog's structure (for example, "N clauses that matter in X" again for a document already covered).
- No course may cover a subject already covered by a course in the registry, even under a new title.
- LinkedIn: never reuse a hook, a caption opening, or the same topic within 30 days (check `registry.json` → `linkedin`).
- Write every sentence fresh. Do not copy paragraphs from existing pages.

## 3. Legal accuracy protocol (run on the day of publishing)
Every legal statement must be checked against a primary or official source **on the day the piece is pushed**:
- Statutes and rules: indiacode.nic.in, egazette.gov.in, the ministry or regulator site (meity.gov.in, mca.gov.in, rbi.org.in, sebi.gov.in, labour.gov.in, ipindia.gov.in, incometaxindia.gov.in, cbic.gov.in, dpiit.gov.in).
- Judgments: sci.gov.in or the High Court's own site. Cite the case name, year and court. Never invent a citation, a paragraph number or a quote.
- Check whether a law has been **repealed, replaced, amended or notified** since. For example, BNS/BNSS/BSA replaced IPC/CrPC/Evidence Act from 1 July 2024; check the current status of the Labour Codes, the DPDP Rules and their phase-in dates, stamp duty rates (state-specific) and any monetary thresholds before using them.
- If a fact cannot be verified from an official source, remove it or rephrase it so it no longer asserts that fact. If a central claim of the piece cannot be verified, do not publish the piece; pick another topic.
- List the official sources used in a **Sources** section at the end (blogs) or in the course landing page's sources line.
- Use the current year correctly. Do not say "new" for something more than a year old.

## 4. Voice and style
- Indian English. Plain, practical, specific. Short paragraphs. Concrete examples from Indian business life (a Pune SaaS startup, a Jaipur exporter, a Bengaluru landlord).
- Explain why, not just what. Give the reader something to do next.
- Avoid filler and stock phrases: "in today's fast-paced world", "delve", "navigate the landscape", "game-changer", "it is important to note", "in conclusion", "unlock", "embark", "leverage" (as a verb), "robust", "seamless".
- No exaggerated claims about outcomes or enforceability.

## 5. Graphics
- Make graphics with code: inline SVG in the page (diagrams, timelines, checklists, comparison tables) using the Verbatra "Intelligence" dark palette: near-black navy base `#070b16` / `#0a1020`, card `#0e1526`, gold `#d8b36a`, electric-blue `#6ea8ff`, violet `#9b7bff`, light text `#eaf0ff`, muted `#8e98b5`, hairline borders `rgba(255,255,255,.11)`. Fonts: Fraunces + Hanken Grotesk.
- Each SVG has a `<title>` and the `<figure>` has a `<figcaption>`; text in SVG must stay readable on a 390px-wide phone (use a `viewBox`, width 100%).
- No photos of real people, no third-party logos, no copyrighted images.
- Pictures OUTSIDE the pages (LinkedIn post images, share previews, LinkedIn page logo and covers, video frames) use the same Theme B look, never the old forest-green brand (#1f3d30, #142a20, #7a2e26, cream #f4efe4, #d7b979). The kit is `_content/brand/themeb.py`: palette, the real fonts embedded from `_content/fonts` (Space Grotesk 700 headlines, Fraunces 600 "Verbatra." wordmark, Inter body), background with blue and violet glows, blue eyebrow, gold accent and dot, gradient bar. QA check 38 (`_qa/qc_theme_images.py`) fails any picture that is not Theme B (Arnav, 29 Dec 2026).

## 6. Blogs (every 3 days)
- 1,200–2,000 words, 4–7 `<h2>` sections, at least one figure, a Sources section with at least two official sources.
- Link to 1–2 relevant Verbatra tools and, if relevant, one course.
- Ask Verbatra suggestions: new blogs and courses join `/chat-catalog.json` by themselves (sync_nav). If a new course fits a tool better than the defaults, add its id to that tool's `courses` in `_content/chat_tools.json`; a course on a new topic may add `course_keywords` there (English + Hinglish words people type).
- Build with: `python3 _content/build_blog.py _content/specs/blog-<slug>.json`
- The spec format is documented at the top of `build_blog.py`.

## 7. Courses (monthly)
- Same format as every existing course: 6 reading modules (each 1,300–2,500 words, with `<h2>` sections), Quiz 1 after Module 3 (5 questions), Quiz 2 final assessment (10 questions, issues the certificate), Quiz 3 advanced optional (5 questions). 4 options per question, one correct, an explanation for each. Pass mark 70%.
- The course id's initials become the certificate code (`VBT-YYYY-<CODE>-xxxxxx`). Choose an id whose code does not clash with the registry.
- Build with: `python3 _content/build_course.py _content/specs/course-<id>.json`
- Exception (Arnav, 23 Dec 2026): the Legal Tech track adds five courses between 24 Dec 2026 and 5 Jan 2027, one every few days, from `_content/plans/legal-tech-track.json`. The monthly course run of 1 Jan 2027 is paused; monthly courses resume on 1 Feb 2027.

## 8. LinkedIn (daily, Verbatra company page)
- Alternate: video one day, photo/carousel the next (check the last entry in the registry).
- Caption: a hook in the first two lines (under 200 characters, no clickbait lies), then a short story or example, then the practical takeaway, then one soft CTA to a Verbatra page (blog, tool, course or certificate). 120–220 words. Line breaks for mobile reading. 3–5 relevant hashtags at the end, mixing broad (#Startups, #LegalTech) and specific (#DPDPAct, #ContractLaw).
- Educational only (see section 1). Same legal accuracy rules (section 3).
- Record every post in `registry.json` → `linkedin`.
- Post image: 1200x1200 JPG made ONLY with `python3 _content/social_template/make_card.py <card.html> social/<date>-<slug>.jpg` from a card file in `_content/social_template/cards/` (copy the latest, change the content). Then `python3 -I _qa/qc_theme_images.py social/<file>.jpg` must print OK before the image is pushed or posted.
- LinkedIn page logo and covers: `_content/brand/linkedin/` (built by `_content/brand/build_linkedin_assets.py`), uploaded by hand in the Page admin view.

## 9. Before every push
Run `bash _qa/run_all.sh`. Push only if it ends with `ALL PASSED`.

## Keep the state file current
After publishing a blog or course, add one line to the change log in `_qa/STATE.md` (date + what was added) in the same commit.
