# Verbatra QA/QC

Run `bash _qa/run_all.sh` from the repo root. It runs:

- `qa3.py`: static checks (payment code gone, tool gate on the 13 tools, links, scripts, JSON, structure, copy, secrets, sitemap)
- JavaScript syntax for every `.js` file and every inline script
- `qc3.py`: headless Chrome with the real supabase-js SDK and mocked Supabase network: login gate, email OTP, magic link, logout, open-redirect attempts, XSS, certificate verify, certificate auto-download on all final quizzes, JS errors on every page
- `qc_exports.py`: every generator's Word download and Save-as-PDF, the download (lead) form, email pre-fill, and the Contract Risk Review upload -> scan -> Word/PDF report
- `qc_layout.py sheets`: contact sheets of every page at mobile and desktop in /tmp/vb_sheets, to look at
- `qc_layout.py scan`: horizontal overflow on every page at 390px (mobile) and 1366px (desktop)

This folder starts with `_`, so GitHub Pages does not publish it.
