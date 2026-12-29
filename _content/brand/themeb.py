# -*- coding: utf-8 -*-
"""Theme B brand kit for every picture Verbatra makes OUTSIDE the site pages.

Arnav (29 Dec 2026): "Saare posts new theme pe banenge. Preview se lekr posts." Share previews (og), LinkedIn
posts, LinkedIn page logo and covers, and video frames all use the site's Theme B (dark) look, never the old
forest-green brand (#1f3d30 / #142a20 / #7a2e26 / cream #f4efe4).

Use it from Python:
    sys.path.insert(0, "_content/brand"); import themeb
    html = "<style>" + themeb.font_css() + themeb.BASE_CSS + "</style>..."
font_css() embeds the fonts from _content/fonts as data: URLs, so a page rendered with set_content() or from
any folder has the real Theme B fonts (no network needed; Google Fonts is blocked in the sandboxes).

Palette and fonts come from /verbatra-theme.css (:root): Space Grotesk 700 headlines (like the homepage hero),
Fraunces 600 for the "Verbatra." wordmark, Inter for body, blue eyebrow labels, gold accent and dot.
"""
import base64, os

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(os.path.dirname(HERE), "fonts")

PALETTE = {
    "bg": "#070b16", "bg2": "#0a1020", "card": "#0e1526", "text": "#eaf0ff", "head": "#f1f4ff",
    "muted": "#8e98b5", "faint": "#5b6478", "gold": "#d8b36a", "gold2": "#e6c889",
    "blue": "#6ea8ff", "blue2": "#8fbcff", "violet": "#9b7bff", "ox": "#c66a5c",
    "border": "rgba(255,255,255,.11)",
}
# the old brand; QA check 38 fails any picture or template that still uses it
OLD_GREEN = ["#1f3d30", "#142a20", "#7a2e26", "#f4efe4", "#d7b979", "#a8843f"]

_FACES = [
    ("Fraunces", 600, "fraunces-latin-600-normal.woff2", None),
    ("Fraunces", 700, "fraunces-latin-700-normal.woff2", None),
    ("Space Grotesk", 500, "space-grotesk-latin-500-normal.woff2", None),
    ("Space Grotesk", 700, "space-grotesk-latin-700-normal.woff2", None),
    ("Inter", 400, "inter-latin-400-normal.woff2", None),
    ("Inter", 500, "inter-latin-500-normal.woff2", None),
    ("Inter", 600, "inter-latin-600-normal.woff2", None),
    ("Inter", 700, "inter-latin-700-normal.woff2", None),
    # latin-ext carries the rupee sign
    ("Inter", 400, "inter-latin-ext-400-normal.woff2", "U+0100-02AF,U+20A0-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF"),
    ("Inter", 600, "inter-latin-ext-600-normal.woff2", "U+0100-02AF,U+20A0-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF"),
]


def font_css():
    out = []
    for fam, w, f, rng in _FACES:
        data = base64.b64encode(open(os.path.join(FONTS, f), "rb").read()).decode()
        out.append("@font-face{font-family:'%s';font-weight:%d;font-style:normal;font-display:block;"
                   "src:url(data:font/woff2;base64,%s) format('woff2')%s}"
                   % (fam, w, data, (";unicode-range:" + rng) if rng else ""))
    return "\n".join(out) + "\n"


# Shared pieces: background with the blue and violet glows of the og previews, eyebrow label, wordmark, gradient bar.
BASE_CSS = """
*{margin:0;padding:0;box-sizing:border-box}
body{background:#070b16;font-family:'Inter',sans-serif;color:#eaf0ff;position:relative;overflow:hidden}
.vb-bg{position:absolute;inset:0;background:
 radial-gradient(60% 45% at 92% 6%,rgba(64,102,170,.55),transparent 70%),
 radial-gradient(52% 40% at 4% 100%,rgba(86,62,140,.45),transparent 70%),
 radial-gradient(70% 40% at 55% 70%,rgba(30,30,40,.6),transparent 70%),
 linear-gradient(160deg,#0a1020 0%,#070b16 60%)}
.vb-eyebrow{font-family:'Inter';font-weight:600;text-transform:uppercase;letter-spacing:.24em;color:#6ea8ff;display:inline-flex;align-items:center;gap:.7em}
.vb-eyebrow .d{width:.55em;height:.55em;border-radius:50%;background:#6ea8ff;box-shadow:0 0 12px #6ea8ff}
.vb-head{font-family:'Space Grotesk';font-weight:700;letter-spacing:-.025em;color:#f1f4ff;line-height:1.04}
.vb-head em{font-style:normal;color:#d8b36a}
.vb-mark{font-family:'Fraunces';font-weight:600;letter-spacing:-.02em;color:#f1f4ff}
.vb-mark i{font-style:normal;color:#d8b36a}
.vb-url{color:#d8b36a;font-weight:600}
.vb-card{background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.11);border-radius:20px}
.vb-pill{display:inline-block;border-radius:99px;font-weight:600;letter-spacing:.08em;text-transform:uppercase}
.vb-new{background:#d8b36a;color:#06122b}
.vb-bar{position:absolute;left:0;right:0;bottom:0;background:linear-gradient(90deg,#6ea8ff,#9b7bff 45%,#d8b36a)}
"""


def page(width, height, body, extra_css=""):
    """A full HTML document at width x height with the Theme B fonts and base styles."""
    return ("<!doctype html><html><head><meta charset='utf-8'><style>" + font_css() + BASE_CSS +
            "html,body{width:%dpx;height:%dpx}" % (width, height) + extra_css +
            "</style></head><body>" + body + "</body></html>")


def shoot(doc, out, width, height, scale=1, quality=90):
    """Render a Theme B document to PNG or JPG (by extension) with Playwright's bundled Chromium."""
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": width, "height": height}, device_scale_factor=scale)
        pg.set_content(doc); pg.evaluate("document.fonts.ready"); pg.wait_for_timeout(250)
        if out.lower().endswith((".jpg", ".jpeg")):
            pg.screenshot(path=out, type="jpeg", quality=quality)
        else:
            pg.screenshot(path=out)
        b.close()
