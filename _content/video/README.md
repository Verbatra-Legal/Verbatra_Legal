# Weekly LinkedIn video (Arnav posts manually)

- 1 video a week, at least 59 seconds (target ~60–65s), 1080x1350 (4:5), 30 fps, H.264 + AAC, faststart.
- Look: **Theme B (the site's dark theme) — use this for every video from 2026-12-20 on.** Palette from verbatra-theme.css / verbatra-skin.css: background `#070b16` (deepen to `#0a1020`/gradients), text `#eaf0ff` with muted `#8e98b5` / faint `#5b6478`, accent blue `#6ea8ff` and `#8fbcff`, violet accent `#9b7bff`, gold `#d8b36a` / `#e6c889`, oxblood `#c66a5c`, hairline borders `rgba(255,255,255,.11)`. Fonts as on the site: Space Grotesk 700 (headlines), Fraunces 600 (the "Verbatra." wordmark), Inter (body), from `_content/fonts` (or `font_css()` in `_content/brand/themeb.py`). QA check 38 fails a scene from 2026-12-20 on that uses the old green hex codes. Kinetic text, one idea per screen, progress bar (gold→blue), "Verbatra." wordmark (gold dot), CTA to a real verbatra.com page, small "General legal information, not legal advice" line on the last screen. Burnt-in text carries the story (LinkedIn autoplays muted).
  - Starting point: copy the latest `scene.html` for its LAYOUT and motion, then swap every colour to the Theme B palette above (the existing scenes are still the old forest-green brand — do not ship that look). The first Theme B video is the one from 2026-12-20 on.
- Structure that works: 0–6s hook with a visual, 6–12s promise, 12–47s the substance (5 beats x 7s), 47–55s mistakes/myths, 55–62s CTA.
- Build: copy a previous `scene.html` as a starting point, write `render(t)`, check 4–6 key frames at full size, then render chunks in parallel:
  `python3 render.py 0 16 c1 /abs/scene.html OUT & python3 render.py 16 32 c2 ... & wait`, concat with `-c copy`, add `music.py` output with `-c:v copy`.
- Music: `python3 music.py music.wav 62 "6,12,19,26,33,40,47,55" 1.42` (generated, royalty-free).
- **Sound human, not AI (burnt-in text AND the caption).** The video must not read as AI-generated:
  - **No em dashes (—) or en dashes (–) anywhere.** Use a full stop, comma, colon, or just restructure the line. (Ranges like 60–65s in this README are fine; the rule is about on-screen text and captions.)
  - No AI-tell phrases or stock filler: "in today's fast-paced world", "delve", "navigate the landscape", "game-changer", "it's important to note", "in conclusion", "unlock", "embark", "leverage", "robust", "seamless", "elevate", "a testament to", "when it comes to", "that said". (Same banned list as GUIDELINES §4.)
  - Plain, specific, Indian English. Short lines a person would actually say. No emoji in the burnt-in text.
- Every legal fact checked on official sources the day it is made. Log each video in `_content/social_log.json` with `"type": "video"`.
