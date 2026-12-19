# 2026-12-21 New theme tour (58s, Theme B)

First Theme B video. It shows the real site, served locally from this repo with Playwright:
- `harness.py` serves the repo and maps CDN libraries and fonts to local npm packages (`npm pack gsap@3.12.5 lenis@1.1.14 @fontsource/... @supabase/supabase-js@2 chart.js@4.4.0 jspdf@2.5.1 jspdf-autotable@3.8.0 mammoth@1.9.0 pdfjs-dist@3.11.174` into /tmp/claude-0/vbvid/vendor).
- `capture.py` saves 2x screenshots to /tmp/claude-0/vbvid/cap: the homepage, the Ask Verbatra chat, Playbook Creator (MSA + DPA ticked), Contract Risk Review (NDA scan) and courses. On screen it replaces em and en dashes with commas and hyphens, because the site copy still has them.
- The chat answer is ILLUSTRATIVE, and the video labels it. The sandbox cannot reach the `chat` Edge Function, so the answer is built from the trademark blog's own wording.
- `scene.html` defines render(t) and uses Fraunces + Hanken Grotesk.

Render: `python3 ../render.py 0 15 c1 /abs/scene.html OUT` and the same for 15-29, 29-44 and 44-58. Concat them, then music: `python3 ../music.py music.wav 58 "5.5,12,24,36,44,51.7"`.
