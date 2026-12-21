# Verbatra — current state (source of truth for every automated run)

Every automated task (QA/QC, blog, course, LinkedIn) reads this file FIRST and treats it as the
current truth. Whoever changes the product (Arnav, a chat session, or an automated task) updates
this file IN THE SAME COMMIT. If the site and this file disagree, check `git log`: an intentional
change from a recent commit wins — update this file and the QA checks to match it, never revert it.

Last updated: 2026-12-22 (UPI at checkout; employment law course rewritten on the Labour Codes)

## Site structure (counts come from the repo, never hard-code them)
- Tools (login required, credit-charged downloads): consultancy, dpa, employment, legal-notice,
  legal-warning, msa, nda, playbook, poa, redline, rent, saledeed, section-138-notice,
  trademark-cease-desist (14). Gate: /verbatra-gate.js. Billing hook: VBCharge in /verbatra-billing.js.
- Blogs and courses: listed in `_content/registry.json`. Pages are built only with
  `_content/build_blog.py` / `_content/build_course.py`. Nav menus on every page come from
  `_content/sync_nav.py` (QA check 23 fails if any page is out of sync).
- Final quizzes = every page with `"isFinal":true` (one per course). New courses add more.
- "Ask Verbatra" RAG chat widget: `/verbatra-chat.js` is loaded site-wide (one `<script defer>` on every page,
  including account.html and every blog/course/tool page; builders must keep copying it). It injects its own
  floating button (`.vbc-fab`) + panel (`.vbc-panel`) and posts the question to the Supabase `chat` Edge Function
  (Gemini embed + pgvector retrieval + Gemini generate), returning an answer + source links. It MUST hide itself in
  print (`@media print{.vbc-fab,.vbc-panel{display:none}}` inside its own injected CSS) so it never prints on a
  Save-as-PDF export; qc_export_review.py flags "Ask Verbatra" appearing in any exported PDF.
- Section 138 notice tool (section-138-notice.html) is India-only: Jurisdiction offers only India and Currency only INR
  (s.138 NI Act is Indian law; other countries → Legal Notice tool). qc_export_review.py checks this.
- Tool names: "Contract Risk Review Report" (redline.html) and "Playbook Creator" (playbook.html, a negotiation
  playbook: Preferred / Fallback 1 / Fallback 2 / Walk-away per clause). Nav group heading "Contract Intelligence"
  (in `_content/sync_nav.py`). Playbook Creator builds a document only after a contract type is ticked; its PDF
  button is `#pdfBtn` (other tools `#printBtn`) — QC ticks the first type via PICK_TYPE.
- Homepage: first tool group "Contract Intelligence" (Contract Risk Review Report + Playbook Creator); no
  "05 · For in-house teams" section any more; "What is Verbatra" section;
  `#certificates` section "Learn it free. Prove it with a verified certificate."

## Look and feel — Theme B (dark), since 16 Dec 2026 (Arnav, d5abe00)
- Site-wide dark theme: `/verbatra-theme.css` + `/verbatra-motion.js` (homepage), `/verbatra-skin.css` loaded LAST in
  <head> on every inner page (remaps the shared CSS variables to dark). Accent blue #6ea8ff/#8fbcff, gold #d8b36a,
  background #070b16. The tool previews (.doc) are dark on screen by design.
- Any new dark-page component must use light text: page styles still carry paper colours, so check `_qa/qc_contrast.py`.
- EXPORTS ALWAYS PRINT ON PAPER: the `@media print` block at the end of verbatra-skin.css restores the paper palette for
  Save as PDF (black text on white); Word exports carry their own light styles (Contract Risk Review Word maps the dark
  palette back to paper at export time). qc_export_review.py fails any PDF/Word render whose text is near-invisible or
  that prints a large dark block. Never remove that print block.
- `verbatra-motion.js` count-up only touches `.n[data-n]` (the homepage stats); other `.n` elements (course "How it works"
  steps, Playbook Creator step numbers) are plain labels. The layout scan flags visible "undefined"/"NaN" text.
- Certificate PDF: light design with a slim full-bleed navy band and thin gold frame, signature left, verification ID
  right, no seal. Completion badge: white card, navy medallion, gold accents (no name, no ID). Both in verbatra-certificate.js.
- robots.txt: allow all + sitemap line only (Arnav, 4393486). og-image.png is the evergreen Theme B image.

## Learning, sign-in and progress (13 Dec 2026)
- `/verbatra-learn.js` is the FIRST script in <head> of courses.html, account.html and every course landing,
  module, quiz and blog page (QA check 28). Builders copy it from the templates.
- Signed OUT: no progress kept or shown (no "Completed", progress bar hidden, leftover browser progress wiped).
  Course landing pages and Module 1 are open, with a "Log in to save your progress" pop-up
  (once per page per browser session). Module 2+ and all quizzes (so badge and certificate)
  redirect to /login.html?redirect=<page>.
- Signed IN: progress (modules, quiz scores, completion) and blogs read sync to Supabase `learning_progress`
  (one row per user, merged across devices). The page menu shows "Log in" / "My account".
- /account.html tabs: Profile (name, organisation, designation, city, optional phone — profiles table),
  My courses, Certificates & badges (verified certificates + free badges for passed courses), Blogs read, Plan & billing.
  Hash aliases: #plans/#billing → plan, #courses → learning, #blogs → reading.
- `/learn-catalog.json` (courses with modules + final quiz, blogs) is generated by `_content/build_catalog.py`,
  run automatically by `_content/sync_nav.py` (so every blog/course build refreshes it).

## Billing (LIVE since 12 Dec 2026, BILLING_LIVE = true — never switch off automatically)
- Monthly ₹999, Quarterly ₹2,499, 6-Month ₹4,499, Annual ₹7,999.
- Free: "5 free credits a month" (never "documents"). 1 credit = one Word/PDF download from any tool.
- FIRSTBUY: 30% off the first purchase on Verbatra (first plan cycle OR a certificate at ₹349), once per account.
- Cancel anytime; no refunds except charges made in error.
- UPI must be live for certificates AND plans. Every QA run verifies it with `_qa/sql/upi_check.sql` and reports a miss first.

## Certificates
- Courses and quizzes free. Pass a final quiz → free completion badge (PNG, no name/ID) + Share on LinkedIn.
- Verified certificate (name + ID): ₹499, ₹349 with FIRSTBUY, free on any paid plan.
- IDs issued ONLY by Edge Function `certificate` (status/plan/order/claim/mine). Verification:
  /certificates.json, then RPC `verify_certificate`. No localStorage fallback. No `vbRecordCertificate`.
- Legacy certificates from the old free model stay valid.
- Credentials wall: courses.html `#wall` section + the course-verify.html register line read public
  counts and recent completions via `credential_stats()` and `recent_credentials()` (masked names, no PII).
  Both areas stay hidden if the fetch returns nothing, so an empty/failed read never leaves a blank box.

## Supabase (project cgjlfxyhyesxrqvcvlyh) — expected protections
- RLS on profiles, certificates, certificate_orders, subscriptions, credits_usage, learning_progress.
- anon: no privileges on any of them. authenticated: SELECT own rows; profiles also UPDATE(full_name, org_name,
  job_title, city, phone, updated_at); learning_progress SELECT/INSERT/UPDATE own row only (no delete).
- certificates: NO public insert / select policy (service role only, via the `certificate` function).
- RPCs: get_usage_status, consume_credit → authenticated only; verify_certificate → anon + authenticated;
  recent_credentials, credential_stats, top_learners, vb_mask_name → anon + authenticated (PII-safe credentials-wall read
  path: masked names + aggregate counts only; the certificates table stays private — see _qa/sql/credentials_wall.sql);
  firstbuy_eligible, handle_new_user, rls_auto_enable → not executable by anon/authenticated.
- RAG knowledge base (Ask Verbatra): table `public.kb_chunks` (vector embeddings of kb-source.json). RLS ON, NO
  policies, and NO anon/authenticated privileges — it is private, written + read ONLY by the chat/kb-build functions
  via the service role. Never add an anon/authenticated policy or grant. Function `public.match_kb_chunks(vector,int)`
  is SECURITY INVOKER with a fixed `search_path=public`, EXECUTE granted to service_role + postgres only (NOT
  anon/authenticated and NOT the PUBLIC pseudo-role — the chat function calls it with the service role). Check with
  `_qa/sql/protections_check.sql` (has_function_privilege counts PUBLIC grants). kb_chunks row count must equal the
  number of entries in kb-source.json; when kb-source.json changes, kb-build must be re-run (clear=1, then offsets). Extensions `vector` + `pg_net` sit in the
  `public` schema (Supabase default; advisor extension_in_public is accepted, moving them is disruptive).
- Edge Functions: create-razorpay-subscription, razorpay-webhook, cancel-razorpay-subscription, certificate,
  payment-methods (read-only: on/off flags of the Razorpay account's payment methods, Key ID only, no data; QA uses it),
  pay-info (read-only: Key ID, title and amount of an unpaid order/subscription for /pay.html; never returns a name, email or user id),
  chat (RAG answer: Gemini + match_kb_chunks via service role, verify_jwt off, anon publishable key from the widget),
  kb-build (admin loader: reads kb-source.json from GitHub raw, batch-embeds via Gemini, inserts into kb_chunks;
  query params offset/limit(default 90)/clear=1). The GEMINI_API_KEY secret lives in Edge Function secrets (dashboard).

## Copy rules
- Never: "always free", "completely free", "free forever", "no login", "complimentary access",
  "free certificate", "5 documents". BCI Rule 36: educational only, no solicitation. Byline "Verbatra team".

## Scheduled tasks
- QA/QC + auto-fix + Supabase keep-alive: 11:43 & 23:43 IST.
- New blog: every 3 days, 10:17 IST. New course: 1st of every month, 10:23 IST.
- LinkedIn daily post: 8:23 IST via Zapier (LinkedIn create_company_update, Verbatra page id 123094237), photo posts only; log in _content/social_log.json, images in /social/.
- Weekly LinkedIn video: Saturdays 10:41 IST; scene in _content/video/<date>-<slug>/ (mp4 not committed), delivered to Arnav for manual posting, logged in social_log.json with "type":"video".

## Change log (newest first — add one line per product/structure change)
- 2026-12-22 (Arnav's call): course-employment-law rewritten on the four Labour Codes: all 7 modules and all 20 quiz questions, checked on the India Code / Ministry of Labour texts of the four Codes, the Ministry FAQ of 25 Oct 2026, the POSH Act and S.O. 5109(E) (PF wage ceiling ₹25,000 from 17 Sep 2026). Module 1 is now "Worker vs Non-Worker: The Distinction That Governs Everything"; the "Law update" boxes are gone. New course facts live in the modules, sources at the end of Module 7. DPDP Rule 7 (72 hours, longer only if the Board allows it in writing) and Rule 14 (90 days, grievances) confirmed on the Gazette text. Course landing pages: FAQ answer and meta description were cut in the middle of a word on 9 courses, now complete (QA check 34). Links inside modules readable on the dark skin. kb-source.json: changed pages and the two newest blogs re-chunked (824 chunks). An independent review pass corrected 12 points, incl. adoption leave (Hamsaanandini Nanduri v Union of India, 2026 INSC 246: no age limit), retrenchment pay (half a month, not the 26-day gratuity rule) and the ₹7,000 bonus calculation ceiling.
- 2026-12-22 (Arnav's call): UPI at checkout, for certificates AND plans. Arnav's screenshot showed only Cards and EMandate on a computer (UPI was there on the phone): the plan checkout sent no UPI settings, and the UPI ID flow was retired by NPCI on 28 Feb 2026. Now `/verbatra-upi.js` gives both checkouts "UPI first" settings, and on computers shows our own QR box before Checkout; the phone opens the new page `/pay.html#<order or subscription id>` (noindex, no sign-in, no personal data), pays there with a UPI app, and the computer moves on by itself. New read-only Edge Functions: `pay-info` (what /pay.html needs: Key ID, title, amount; only unpaid ids from our tables) and `payment-methods` (which methods are live on the Razorpay account). create-razorpay-subscription also returns short_url. New `_qa/qc_upi.py` in run_all (reads the QR code back) and `_qa/sql/upi_check.sql` for every QA run.
- 2026-12-22 (QA run 23:43): (1) The DPDP course taught wrong law, checked on the India Code text of the Act and the PIB release on the Rules: Module 4 and Quiz 2 said cross-border transfer works on a "whitelist" (s.16 is a negative list: allowed unless a country is restricted); Module 5 listed a "Rs. 10,000 crore aggregate cap" that is not in the Act (Schedule: 250/200/200/150/50 crore, and Rs. 10,000 for a Data Principal's own duties); "deemed consent" is not a term of the Act (Module 3 is now "Consent: Mechanics, Withdrawal, and Legitimate Uses"); all pages said the Rules were still to be notified (notified Nov 2025, main obligations start May 2027). Quiz answer letters are unchanged. Same stale line fixed in the dpa.html FAQ and blog-dpdp-dpa-checklist. (2) Employment-law quizzes q1 to q3 now carry the Labour Codes note the modules have. employment.html FAQ wording and the redline.html gratuity note (1 year for fixed-term) corrected; POA quiz 2 now says 2011 for Suraj Lamp, as the module does. (3) Exports: "Yours faithfully," no longer stays alone at a page bottom (legal-warning, legal-notice, section-138-notice, trademark-cease-desist); Playbook Creator Word keeps a clause title and note with its positions; DPA heading "United States , Texas" is now "United States, Texas". (4) New QA check 33 (corrected law stays corrected); qc_export_review.py flags a stranded letter closing and a stranded Playbook clause title. kb-source.json and kb_chunks text updated in step (791/791; embeddings of the edited chunks were not rebuilt, a kb-build run would refresh them).
- 2026-12-21 (Arnav's call, evening): Verbatra offers products only, no legal services anywhere on the site (BCI Rule 36). Removed the "we can review / send it on letterhead", "run your legal operations on a subscription" and "talk to us" service offers from legal-notice, legal-warning, section-138-notice, contact, privacy, homepage contact heading, founder CTA and three blogs; the download form's optional box on all 14 tools now asks about "new tools, courses and plans" and privacy.html matches it. QA check 25 flags these phrases. This supersedes point (6) and the "left for Arnav" notes in the 11:43 entry below.
- 2026-12-21: blog added: blog-appointment-letter-labour-codes (appointment letters, 50 percent wage rule, fixed-term gratuity, exit pay under the Labour Codes), checked on the OSH Code, Code on Social Security, central rules G.S.R. 345(E) and the Labour Ministry FAQ of 25 Oct 2026. Same check corrected repealed-law references in employment.html, redline.html and legal-notice.html, and course-employment-law-m1 (it said the Codes were not in force). Modules m1 to m7 carry a "Law update" box. STILL OPEN: course-employment-law modules and quizzes q1 to q3 are written around the repealed Acts and need a full rewrite. kb-source.json and kb_chunks updated in step (791/791); the two newest blogs are not in the KB yet.
- 2026-12-21 (QA run 11:43): (1) Theme B left paper-coloured text on dark in states no check opened: the Contract Risk Review on-screen report, all 30 quizzes' answer explanations and correct/incorrect options, the FAQ answers on the tool pages, the blog.html LinkedIn box, the "You've completed" heading; fixed with `@media screen` rules in verbatra-skin.css (exports untouched). New `_qa/qc_contrast.py` (in run_all) opens those states and fails on unreadable text. (2) Word exports of the 12 generator tools left clause headings alone at a page bottom: `page-break-after:avoid` on h2/h3 and unsplit signature blocks in every `_exportWord`. (3) Amounts printed as "₹ 250000": now ₹2,50,000 for INR and 250,000 for other currencies in every tool (`curMoney`, `symMoney`). (4) India-only wording no longer prints on foreign-law documents (sale deed stamp-duty note, "(TDS)" in employment). (5) Contract Risk Review charts are redrawn in paper colours for the Word report. (6) BCI Rule 36: the risk report (screen, Word, PDF) ended with "Want a lawyer to negotiate these for you?" plus email/WhatsApp buttons, and blog-legal-operations-without-a-team offered "a real corporate lawyer ... for a monthly fee"; both now point to products / neutral advice, QA check 25 flags the phrases. contact.html "Legal services" and the "legal-operations services" consent line in privacy.html are left for Arnav to decide. (7) Law updates: TDS references moved to Section 393(1), Income-tax Act 2025 (in force 1 April 2026; professional fees 10%, technical 2%, threshold Rs 50,000; property 1% from Rs 50 lakh) in consultancy, redline, blog-saas-msa, course-msa-india m5/q2, course-sale-deed m4/q2; the Section 138 complaint period is "one month" (s.142(1)(b)), not 30 days, in the notice tool and blog. (8) Ask Verbatra KB: kb-source.json and the matching kb_chunks rows updated in place with the same text (30 rows, embeddings unchanged); still 791/791. blog-trademark-cease-and-desist-reply is not in the KB yet. (9) The homepage headline stayed hidden if the GSAP CDN did not load; verbatra-motion.js now shows it without GSAP, and its g/y/p descenders are no longer cut off (`.word i` padding in verbatra-theme.css). Still for Arnav to decide (BCI Rule 36): the "We can review your draft ... send it on letterhead" notes on legal-notice, legal-warning and section-138-notice.
- 2026-12-21 (Arnav's call): Section 138 notice tool now offers only India as jurisdiction and only INR as currency (it listed 45 jurisdictions / all currencies, so a s.138 NI Act notice could print e.g. ARS amounts); hint text explains why and points to the Legal Notice tool for other countries; amounts print in Indian style (₹2,50,000). JUR/CURRENCIES data kept, only the dropdowns are filtered. qc_export_review.py flags any other option.
- 2026-12-20 (QA run 23:43): Playbook Creator "Save as PDF" left the first contract-type heading + its "Your side … 12 mandatory clauses" line alone at the bottom of page 1 with the first clause on page 2 (print CSS kept only h3.ctype with the next block, not the roleline); print CSS now `.doc h3.ctype,.doc .roleline{break-after:avoid}`, Word export styles get `page-break-after:avoid` (keep with next) on both. qc_export_review.py flags a page ending in "… mandatory clauses". Supabase protections all as expected; KB 791/791.
- 2026-12-20 (QA run 11:43): Supabase drift fixed — public.match_kb_chunks still had the default PUBLIC EXECUTE grant (the 19 Dec migration revoked only anon/authenticated, so anon could still call it via /rest/v1/rpc and read KB text); migration revoke_public_execute_match_kb_chunks revokes it from public/anon/authenticated (service_role kept, chat unaffected). New `_qa/sql/protections_check.sql` (function grants incl. PUBLIC, table RLS/grants/policies, KB completeness). RAG KB gap from 19 Dec is closed: kb_chunks now holds 791 of 791 kb-source.json chunks. Arnav registered 3 legacy certificates (01ff48f, certificates.json + DB rows source='legacy').
- 2026-12-19 (QA run 23:43): documented the "Ask Verbatra" RAG widget (Arnav, commits 86cb179 + 7579d6f, 16 Dec),
  which had shipped without a STATE.md entry or QA coverage. Fixes this run: (1) the chat widget's floating button
  ("Ask Verbatra") was PRINTING on every tool's Save-as-PDF export (it had no @media print rule) — added
  `@media print{.vbc-fab,.vbc-panel{display:none}}` to verbatra-chat.js's own injected CSS so it hides itself in print
  everywhere; qc_export_review.py's page-chrome check now also flags "Ask Verbatra" in an exported PDF. (2) Supabase
  migration harden_rag_kb_objects: match_kb_chunks given a fixed search_path (advisor function_search_path_mutable);
  revoked default anon/authenticated privileges on kb_chunks and EXECUTE on match_kb_chunks (chat/kb-build use the
  service role, so unaffected; kb_chunks stays private). Word exports and the certificate/badge were unaffected.
  KNOWN GAP (reported to Arnav, needs the kb-build endpoint which this cloud run cannot reach): kb_chunks holds only
  100 of 791 source chunks (8 of 128 pages) — the RAG KB load was never driven to completion, so Ask Verbatra answers
  from a partial library. Arnav should run kb-build to append the rest (offset=100,190,... limit=90, no clear).
- 2026-12-19: switched the social graphics palette in `_content/GUIDELINES.md` to the Intelligence dark theme (navy #070b16/#0a1020, card #0e1526, gold #d8b36a, blue #6ea8ff, violet #9b7bff, text #eaf0ff; Fraunces + Hanken Grotesk) so photo/carousel graphics match the site; the weekly-video prompt (`_content/video/README.md`) was already on Theme B. Certificate/badge stay white + navy/gold.
- 2026-12-16 (QA run 11:43): the 12 tool pages' FAQ "Is Verbatra free to use?" (visible answer + FAQPage JSON-LD) said "Verbatra makes money by offering paid contract negotiation and legal-operations services to clients who want a lawyer to take the document further" — an offer of paid legal services, which GUIDELINES §1 / BCI Rule 36 bar; sentence removed, QA check 25 now flags it.
- 2026-12-16 (QA run 11:43): first QA run after Theme B. (1) "Save as PDF" on all 12 generator tools + Playbook Creator printed the document in the dark preview's #eaf0ff text on white paper (unreadable; some pages also printed dark blocks) — fixed by a print block in verbatra-skin.css restoring the paper palette; Playbook Creator cover box/heading/matrix colours too. (2) Contract Risk Review Word report came out as dark navy pages (it embeds the page styles) — the export now maps the dark palette back to paper. (3) Playbook Creator Word export headings/table heads were light blue #8fbcff — back to forest #1f3d30. (4) courses.html "How it works" step numbers and Playbook Creator step numbers showed "undefined" (motion script count-up hit every `.n`) — now only `.n[data-n]`. (5) tool form column had a grey cream wash with hard-to-read labels; Playbook cover text and Risk Review scan overlay text had no contrast — fixed in verbatra-skin.css (screen only). New checks: qc_export_review.py ink check (near-invisible text / dark blocks in every PDF + Word render), qc_layout.py visible "undefined"/"NaN".
- 2026-12-16 (Arnav, d5abe00 → e5bff81): Theme B dark redesign — new homepage, verbatra-theme.css + verbatra-motion.js, site-wide dark skin (verbatra-skin.css) on every page; certificate redesigned (navy band, gold frame, signature left, ID right, no seal) and badge (white, navy medallion, gold); evergreen og-image; robots.txt reduced to allow-all + sitemap; sitemap regenerated.
- 2026-12-16 (blog run): the new homepage marquee (Theme B, d5abe00) made the layout scan fail on index.html ("span cut off" — the scrolling band clips text at its edges by design); the marquee is now marked `data-marquee aria-hidden="true"` (decorative, duplicated text) and qc_layout.py skips elements inside `[data-marquee]` only.
- 2026-12-16: blog added: blog-trademark-cease-and-desist-reply (receiving a trademark cease-and-desist: register check, s.29 test, ss.34/47/57 defences, s.142 groundless threats, s.134 forum, reply options); legal points checked against the India Code text of the Trade Marks Act (as on 1 June 2026) and IP India pages.
- 2026-12-15 (QA run 23:43): on the 10 tools with a Currency dropdown (consultancy, employment, legal-notice, legal-warning, msa, poa, rent, saledeed, section-138-notice, trademark-cease-desist) the currency stayed INR when the governing jurisdiction changed, so e.g. a Korea-governed rent agreement printed "₹" amounts while its file was named Rent_Agreement_KRW.doc; the currency now follows the jurisdiction until the user picks a currency themselves (a manual pick is kept). qc_export_review.py flags a currency that does not follow the jurisdiction.
- 2026-12-15 (Arnav's call): the 7 older blogs (May/June 2026) now carry the "Verbatra team" byline like every new blog — byline, author box (team box, links to /#tools), meta author and Article JSON-LD author (Organization); blog.html cards, meta and Blog JSON-LD too. Article text unchanged. The founder page and the "Founder — Arnav Bhardwaj" nav link stay. QA check 31 enforces the byline on every blog page.
- 2026-12-15 (QA run 11:43): "Save as PDF" on the 12 generator tools could split the signature block across pages (POA: "Signed by the Principal / Accepted by the Attorney" alone at the bottom of page 1, names and lines on page 2) and could leave an annex/schedule h2 (e.g. DPA "Annex C") alone at a page bottom; print CSS now has `.doc .sig,.doc .sig .block{break-inside:avoid}` and `.doc h2{break-after:avoid}` (Word export unchanged). qc_export_review.py now flags split signature blocks, and its stranded-heading check also matches headings with a colon ("ANNEX C: …").
- 2026-12-14 (QA run 23:43): "Save as PDF" on the 12 generator tools + Playbook Creator had no @page margin in the print stylesheet, so the PDF text ran to the paper edge wherever the browser prints without default margins (headless Chrome, some phone browsers) and the cream page sat as a box on white paper; print CSS now sets `@page{size:A4;margin:20mm 20mm 22mm}` and a white document background (Word export unchanged, still 2.2cm). qc_export_review.py now flags PDF text starting <36pt from the left/top edge. Supabase: vb_mask_name() now has a fixed search_path (advisor 'function_search_path_mutable'), SQL file updated. QC L7 follows the account badge-share redesign (Download button `data-bact="dl"`).
- 2026-12-14: growth round 2. (1) Completion badge visually redesigned in drawBadge() — a flat, LinkedIn-native credential card (cream, double gold frame, gold medallion + star, Fraunces course title, "Completed · <month>", verbatra.com footer) replacing the rosette medal; still carries no name or ID; the quiz flow and account.html both use this same drawBadge. (2) courses.html wall gained a "Top learners" leaderboard, ranked by verified certificates with masked names, via new RPC top_learners(); it auto-hides until >=3 learners hold user-linked certificates — all current 11 certs are legacy with null user_id, so it renders nothing yet and fills in on its own. (3) Homepage index.html #certificates section now shows a live stats line (learners + certificates issued) linking to /courses.html#wall. (4) Every course landing page gained a visible 3-item FAQ (course-faq) plus a matching FAQPage JSON-LD, targeting "free course with certificate" intent. SQL for top_learners added to _qa/sql/credentials_wall.sql.
- 2026-12-14: all 87 course module/quiz pages now reuse their parent course's og-course-<id>.png for og:image + twitter:image (so any shared course page shows the course-specific preview). Only non-course pages (homepage, tools, blogs, courses.html, verify, pricing) keep the site-wide og-image.png.
- 2026-12-14: share-preview polish. 10 per-course OG images `og-course-<id>.png` (1200x630, brand-styled) now power og:image + twitter:image on each course LANDING page (module/quiz pages still use the generic og-image.png); the badge a learner shares links to the landing page, so LinkedIn previews are now course-specific. account.html "Certificates & badges" tab now uses the SAME badge share flow as the quiz pages (Share badge / Download / Copy caption), via reusable helpers VBCertFlow.shareBadge / copyCaption / shareCaption exposed from verbatra-certificate.js (one source of truth for the caption, no banned copy phrases).
- 2026-12-14: credentials growth push. (1) Badge share overhauled in verbatra-certificate.js — "Share my badge" uses the Web Share API (badge PNG + caption) on mobile, and on desktop downloads the badge, copies a ready LinkedIn caption and opens the LinkedIn composer; added a "Copy LinkedIn caption" button; the rosette medal art is unchanged; caption carries no banned copy phrases. (2) All 10 course landing pages' Course JSON-LD gained a free Offer (price 0, category Free) for the Google course rich result. (3) course-verify.html is now indexable (removed the body-level noindex; head stays index,follow), stronger title/description for credential-verification intent, and a live register-stats line linking to the wall. (4) New `#wall` on courses.html — a 3-tile stat strip (certificates issued, learners, course completions) + a recent-completions feed with masked names, fed by new SECURITY DEFINER RPCs recent_credentials()/credential_stats() + helper vb_mask_name(), granted anon+authenticated; certificates table stays private. SQL saved at _qa/sql/credentials_wall.sql.
- 2026-12-14 (QA run 11:43): "Save as PDF" on 12 generator tools printed the whole page (nav, form, buttons, FAQ) before the document — the print rule was `header.form-panel.preview-tools.modal` (commas missing, matched nothing) since July; now hides header/form/tools/nav/FAQ/lawyer note/billing pop-ups, keeps clause headings with their text. Contract Risk Review PDF: priority-card and register text was measured in the wrong font and ran past the card edge; register group headings no longer sit alone at a page bottom. Login, account and Playbook Creator wordmarks now "Verbatra." (QA check 30 also covers .mark / .vb-tn-logo). New `_qa/qc_export_review.py` (run by the QA task, not run_all): fills every tool with realistic data, saves Word + print-PDF to /tmp/vb_exports, checks placeholders, filenames, page chrome in PDFs, stranded headings, right-margin overflow, and makes contact sheets.
- 2026-12-13 (QA run 23:43): NDA Drafting course pages (hub + m1–m6, also the course-builder template) showed the header logo as "Verbatra" without the dot; now "Verbatra." like every page; QA check 30 enforces it.
- 2026-12-13: Playbook Creator (negotiation playbook) replaces the Contract Review Playbook; redline tool renamed Contract Risk Review Report; nav group "Contract Intelligence" now also in sync_nav.py (blog/course builds would have reverted it); homepage Contract Intelligence group replaces Start here + 05; stale "no charge / paid plans in future" FAQ removed from redline; QA check 25 also flags those phrases; QC F2/X1-X3 tick a contract type on the Playbook Creator; rebuilt playbook.html had lost the closed-drawer no-shadow rule (check 26), restored.
- 2026-12-13: account tabs wrap onto two rows on phones (Blogs read / Plan & billing were hidden in a sideways scroller with no scrollbar); layout scan flags any off-screen tab; QC G2 checks the paid certificate PDF prints the course title sent with the order.
- 2026-12-13: homepage mobile nav: hamburger moved to the right corner after Log In (was in the middle); style id vb-home-navorder.
- 2026-12-13: homepage "What is Verbatra" section (all services in one para: business tools + courses/certificates for emerging legal professionals); blog team-box copy fixed (no "free courses with certificates", no "Indian businesses") in build_blog.py.
- 2026-12-13: blog added: blog-msme-delayed-payment-45-day-rule (MSME 45-day rule + MSMED Amendment Act 2026 commencement status); specs now kept in _content/specs/.
- 2026-12-13: courses.html Coming Soon block moved out of the live-course grid (was squeezed/cut off); Coming Soon menu item now on every page via registry `coming_soon_nav`; layout scan flags clipped (cut-off) text; QA check 29 (grids hold only cards).
- 2026-12-13: free badge redesigned as a rosette medal (transparent PNG); daily LinkedIn posting live via Zapier.
- 2026-12-13: sign-in required from Module 2 / quizzes; progress only when signed in, synced to account; account tabs (profile, courses, certificates & badges, blogs read, plan); sign-in pop-up.
- 2026-12-13: legacy module-1..6, quiz-1..3, verify.html are now redirects to course-contract-law-essentials-m*/q* and course-verify.html (query string kept; QA check 27).
- 2026-12-13: mobile menu drawer casts no shadow while closed (QA check 26).
- 2026-12-13: _qa/STATE.md introduced; QA task self-updates from it.
- 2026-12-12: verified certificates (₹499) + free badge; "credits" wording; homepage certificate section.
- 2026-12-12: billing live; Playbook moved to "05 · For in-house teams"; nav sync for all pages.
