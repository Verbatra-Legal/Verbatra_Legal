# LinkedIn post images (Theme B only)

Arnav, 29 Dec 2026: "Saare posts new theme pe banenge." Every LinkedIn post image uses the site's Theme B look.
The old forest-green brand (#1f3d30 / #142a20 / #7a2e26 / cream #f4efe4 / #d7b979) is retired; QA check 38 fails it.

1. Copy the latest file in `cards/` to `cards/YYYY-MM-DD-<slug>.html` and change the content. A card holds only
   the inner markup and an optional `<style>`; the frame comes from `make_card.py` + `_content/brand/themeb.py`.
2. `python3 _content/social_template/make_card.py _content/social_template/cards/<file>.html social/<date>-<slug>.jpg`
3. `python3 -I _qa/qc_theme_images.py social/<date>-<slug>.jpg` must print OK.
4. Look at the JPG (Read tool) for overlap, cut-off or cramped text before pushing.

Look: navy `#070b16` background with the blue and violet glows of the share previews; blue eyebrow label with a
dot (`vb-eyebrow`); Space Grotesk 700 headline (`vb-head`, gold `<em>` for the accent word); Inter body in
`#b8c2da` / `#a9b4cc`; cards `vb-card` (glass panel, hairline border, 20px radius); gold pill `vb-pill vb-new` for
"New on Verbatra"; foot with the Fraunces "Verbatra." wordmark (gold dot) and the page URL in gold; gradient bar
blue → violet → gold at the bottom. Accent colours: blue `#6ea8ff`/`#8fbcff`, violet `#9b7bff`, gold `#d8b36a`,
oxblood `#c66a5c` for "paper / warning / myth" marks.

Vary the layout day to day (bold headline, checklist, myth/fact split, quote, step diagram) inside this frame.
