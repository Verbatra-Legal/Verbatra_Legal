# Verbatra QA/QC

**The twice-daily QA run follows `_qa/QA_PLAYBOOK.md`. The tools QA (three times a day) follows `_qa/TOOLS_PLAYBOOK.md`.**

**Read `_qa/STATE.md` first** — it is the current product state every automated run follows. Update it in the same commit as any product or structure change.


Run `bash _qa/run_all.sh` from the repo root. It runs:

- `qc_theme_images.py`: Theme B guard (check 38 in qa3.py): LinkedIn post images from 29 Dec 2026, every share preview, og-image.png, the LinkedIn page logo and covers must be navy Theme B with no old green; card template, brand kit, build_og.py and video scenes must not use the old green hex codes. Run it on a new post image before pushing: `python3 -I _qa/qc_theme_images.py social/<file>.jpg`.
- `qa3.py`: static checks (share preview per page — check 35, Theme B pictures — check 38, payment code gone, tool gate on the 14 tools, links, scripts, JSON, structure, copy, secrets, sitemap)
- JavaScript syntax for every `.js` file and every inline script
- `qc3.py`: headless Chrome with the real supabase-js SDK and mocked Supabase network: login gate, email OTP, magic link, logout, open-redirect attempts, XSS, certificate verify, certificate auto-download on all final quizzes, JS errors on every page
- `qc_exports.py`: every generator's Word download and Save-as-PDF, the download (lead) form, email pre-fill, and the Contract Risk Review upload -> scan -> Word/PDF report
- `qc_billing.py`: billing with the BILLING_LIVE switch forced on (served copy only) against mocked Supabase RPCs, Edge Functions and Razorpay Checkout: 5 free exports then upgrade box, subscriber unlimited, account plans, checkout, coupon errors, cancel; and with the switch off, exports are never blocked
- `qc_upi.py`: UPI at checkout as a phone, an iPhone and a computer, for certificates and plans; scans the QR code and tests /pay.html
- `qc_chat.py`: the Ask Verbatra widget in a real browser against a mocked `chat` function: keyword suggestion card (tool + course chips) and its local fallback from /chat-catalog.json, topic chips, open, answer + source links (verbatra.com only), the conversation sent with follow-ups and kept across pages, New chat, busy/error/offline replies (not sent back as history), slow answers, XSS, phone layout, hidden in print, loaded once on every page
- `qc_calculators.py`: every legal calculator, on phone and desktop, against the cases in `calculators.json` (dates worked out from the law)
- `qc_coverage.py`: finds what QA does not test yet, using `coverage.json`; also old chatbot text, passed dates and what changed since `last_pass.json`. A report in run_all; the QA run uses `--strict` and `--supabase` (rows from `sql/inventory.sql`)
- `qc_redliner_mix.js`: the same contracts with other names, titles, numbering and signatures must give the same redlines
- `qc_tools.py` (one sample per tool here, four in the tools QA): every generator with other options and sample data, and the risk review on risky and fair contracts
- `qc_scroll.py`: the mouse wheel moves the page at once (Arnav, 31 Dec 2026)
- `qc_width.py`: every page fills the desktop screen at 1366, 1536 and 1920 px (Arnav, 31 Dec 2026)
- `qc_practice.js`, `qc_practice.py`: redlining practice marking, 1,000 built contracts, no repeats, and the page in a browser
- `qc_layout.py sheets`: contact sheets of every page at mobile and desktop in /tmp/vb_sheets, to look at
- `qc_layout.py scan`: horizontal overflow on every page at 390px (mobile) and 1366px (desktop), plus visible "undefined"/"NaN" text
- `qc_contrast.py`: text contrast on every page plus states other checks never open (all FAQs, download pop-up, submitted quizzes with their explanations, Contract Risk Review checklist and full on-screen report); fails on text a reader cannot make out

Not in run_all (slower; output is meant to be looked at): `python3 _qa/qc_export_review.py` — Word + Save-as-PDF of all 14 tools with realistic data (Playbook Creator: MSA + DPA + 2 regimes), structural checks (incl. PDF page margins, split signature blocks, stranded headings, currency following the jurisdiction, readable ink — no near-invisible text or dark blocks in any PDF or Word render), contact sheets in /tmp/vb_exports. Needs /tmp/vendor, so run it after run_all.sh.

`sql/upi_check.sql` (run with the Supabase tool, every QA run): asks Razorpay whether UPI is live for certificates and plans.

`sql/live_site_check.sql` (run with the Supabase tool when WebFetch is refused): the database fetches the live pages through pg_net and checks status 200 + key strings.

`sql/chat_check.sql` (run with the Supabase tool, every QA run): asks the LIVE Ask Verbatra `chat` function a real question; fails on an error or `degraded:true`. The browser QC mocks the network, so this is the only check that sees the real chatbot.

This folder starts with `_`, so GitHub Pages does not publish it.

## Billing switch
`var BILLING_LIVE` in `verbatra-auth.js`. Turn it on only after the Razorpay secrets (key id/secret, 4 plan ids, 4 FIRSTBUY offer ids, webhook secret, service role key) are set in Supabase and the webhook is configured in Razorpay. When it is on, also change the homepage copy from "moving soon to subscription" to the live pricing message (QA check 15 enforces this).
