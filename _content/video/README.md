# Weekly LinkedIn video (Arnav posts manually)

- 1 video a week, at least 59 seconds (target ~60–65s), 1080x1350 (4:5), 30 fps, H.264 + AAC, faststart.
- Look: Verbatra brand (deep green, gold, maroon, cream; Fraunces + Hanken Grotesk), kinetic text, one idea per screen, progress bar, "Verbatra." wordmark, CTA to a real verbatra.com page, small "General legal information, not legal advice" line on the last screen. Burnt-in text carries the story (LinkedIn autoplays muted).
- Structure that works: 0–6s hook with a visual, 6–12s promise, 12–47s the substance (5 beats x 7s), 47–55s mistakes/myths, 55–62s CTA.
- Build: copy a previous `scene.html` as a starting point, write `render(t)`, check 4–6 key frames at full size, then render chunks in parallel:
  `python3 render.py 0 16 c1 /abs/scene.html OUT & python3 render.py 16 32 c2 ... & wait`, concat with `-c copy`, add `music.py` output with `-c:v copy`.
- Music: `python3 music.py music.wav 62 "6,12,19,26,33,40,47,55" 1.42` (generated, royalty-free).
- Every legal fact checked on official sources the day it is made. Log each video in `_content/social_log.json` with `"type": "video"`.
