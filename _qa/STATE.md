# Verbatra — current state (source of truth for every automated run)

Every automated task (QA/QC, blog, course, LinkedIn) reads this file FIRST and treats it as the
current truth. Whoever changes the product (Arnav, a chat session, or an automated task) updates
this file IN THE SAME COMMIT. If the site and this file disagree, check `git log`: an intentional
change from a recent commit wins — update this file and the QA checks to match it, never revert it.

Last updated: 2026-12-13

## Site structure (counts come from the repo, never hard-code them)
- Tools (login required, credit-charged downloads): consultancy, dpa, employment, legal-notice,
  legal-warning, msa, nda, playbook, poa, redline, rent, saledeed, section-138-notice,
  trademark-cease-desist (14). Gate: /verbatra-gate.js. Billing hook: VBCharge in /verbatra-billing.js.
- Blogs and courses: listed in `_content/registry.json`. Pages are built only with
  `_content/build_blog.py` / `_content/build_course.py`. Nav menus on every page come from
  `_content/sync_nav.py` (QA check 23 fails if any page is out of sync).
- Final quizzes = every page with `"isFinal":true` (one per course). New courses add more.
- Homepage: "Start here" = Contract Risk Review only; Playbook in "05 · For in-house teams";
  `#certificates` section "Learn it free. Prove it with a verified certificate."

## Billing (LIVE since 12 Dec 2026, BILLING_LIVE = true — never switch off automatically)
- Monthly ₹999, Quarterly ₹2,499, 6-Month ₹4,499, Annual ₹7,999.
- Free: "5 free credits a month" (never "documents"). 1 credit = one Word/PDF download from any tool.
- FIRSTBUY: 30% off the first purchase on Verbatra (first plan cycle OR a certificate at ₹349), once per account.
- Cancel anytime; no refunds except charges made in error.

## Certificates
- Courses and quizzes free. Pass a final quiz → free completion badge (PNG, no name/ID) + Share on LinkedIn.
- Verified certificate (name + ID): ₹499, ₹349 with FIRSTBUY, free on any paid plan.
- IDs issued ONLY by Edge Function `certificate` (status/plan/order/claim/mine). Verification:
  /certificates.json, then RPC `verify_certificate`. No localStorage fallback. No `vbRecordCertificate`.
- Legacy certificates from the old free model stay valid.

## Supabase (project cgjlfxyhyesxrqvcvlyh) — expected protections
- RLS on profiles, certificates, certificate_orders, subscriptions, credits_usage.
- anon: no privileges on any of them. authenticated: SELECT own rows; profiles also UPDATE(full_name, org_name).
- certificates: NO public insert / select policy (service role only, via the `certificate` function).
- RPCs: get_usage_status, consume_credit → authenticated only; verify_certificate → anon + authenticated;
  firstbuy_eligible, handle_new_user, rls_auto_enable → not executable by anon/authenticated.
- Edge Functions: create-razorpay-subscription, razorpay-webhook, cancel-razorpay-subscription, certificate.

## Copy rules
- Never: "always free", "completely free", "free forever", "no login", "complimentary access",
  "free certificate", "5 documents". BCI Rule 36: educational only, no solicitation. Byline "Verbatra team".

## Scheduled tasks
- QA/QC + auto-fix + Supabase keep-alive: 11:43 & 23:43 IST.
- New blog: every 3 days, 10:17 IST. New course: 1st of every month, 10:23 IST.
- LinkedIn daily post: pending (needs Typefully/Ordinal connector).

## Change log (newest first — add one line per product/structure change)
- 2026-12-13: legacy module-1..6, quiz-1..3, verify.html are now redirects to course-contract-law-essentials-m*/q* and course-verify.html (query string kept; QA check 27).
- 2026-12-13: mobile menu drawer casts no shadow while closed (QA check 26).
- 2026-12-13: _qa/STATE.md introduced; QA task self-updates from it.
- 2026-12-12: verified certificates (₹499) + free badge; "credits" wording; homepage certificate section.
- 2026-12-12: billing live; Playbook moved to "05 · For in-house teams"; nav sync for all pages.
