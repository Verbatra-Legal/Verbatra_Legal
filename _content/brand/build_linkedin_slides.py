# -*- coding: utf-8 -*-
"""LinkedIn page cover slideshow, Theme B, ultra HD (Arnav, 29 Dec 2026: several cover images for the page's
slide view, laid out so the page logo never hides them).

    python3 _content/brand/build_linkedin_slides.py   -> _content/brand/linkedin/slides/cover-slide-N.jpg (6048 x 1024)

Safe zone: on the phone and on desktop the page logo sits over the cover's lower left (about 4 to 27 percent of the
width, lower half). Every slide keeps its text in the right two thirds (x 520 to 1362 of the 1512 x 256 layout);
the left side carries only decoration. Also writes slides/check-*.png with the logo drawn where LinkedIn puts it.
"""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import themeb  # noqa: E402
from build_linkedin_assets import COVER_CSS, V_PATH, hairlines  # noqa: E402

OUT = os.path.join(HERE, "linkedin", "slides")

SLIDES = [
    ("brand", None, "Verbatra<i>.</i>", "Legal language<b> · </b>Built to hold weight"),
    ("tools", "Contract tools", "Draft contracts in <em>minutes.</em>", "NDA<b> · </b>MSA<b> · </b>DPA<b> · </b>Employment<b> · </b>Rent<b> · </b>Legal notices"),
    ("review", "Contract intelligence", "Know every risk <em>before you sign.</em>", "Contract Risk Review Report<b> · </b>Playbook Creator"),
    ("learn", "Verbatra courses", "Learn it free. Prove it, <em>verified.</em>", "Free badge on passing<b> · </b>verified certificate"),
]

SLIDE_CSS = """
.blk{left:520px;right:150px;align-items:flex-end}
.eb{font-family:'Inter';font-weight:600;font-size:14px;letter-spacing:.3em;text-transform:uppercase;color:#6ea8ff;margin-bottom:14px}
.hd{font-family:'Space Grotesk';font-weight:700;font-size:58px;letter-spacing:-.025em;line-height:1;color:#f1f4ff;white-space:nowrap}
.hd em{font-style:normal;color:#d8b36a}
"""


def slide(eyebrow, head, tag):
    first = eyebrow is None
    inner = ('<div class="vb-mark">%s</div>' % head) if first else ('<div class="eb">%s</div><div class="hd">%s</div>' % (eyebrow, head))
    body = ('<div class="vb-bg"></div><div class="deco"><div class="grid"></div>'
            '<svg class="bigv" viewBox="0 0 64 64"><path d="' + V_PATH + '" fill="none" stroke="#8fbcff" stroke-width=".35"/></svg>'
            + hairlines(11, 1380, 262, 8, 330, -62) + '</div>'
            '<div class="blk">' + inner + '<div class="tag">' + tag + '</div></div>'
            '<div class="url">WWW.VERBATRA.COM</div><div class="vb-bar"></div>')
    return themeb.page(1512, 256, body, COVER_CSS + SLIDE_CSS)


def check(path, logo, out):
    """Draw the logo where the LinkedIn app puts it (phone screenshot of 29 Dec: x 45-310 of 1170, from 55% of the
    cover's height down past its bottom) to confirm nothing is hidden."""
    from PIL import Image
    c = Image.open(path).convert("RGB"); W = 1170; H = int(W * c.height / c.width)
    S = Image.new("RGB", (W, H + 190), (27, 31, 35)); S.paste(c.resize((W, H), Image.LANCZOS), (0, 0))
    lg = Image.open(logo).convert("RGB").resize((256, 256), Image.LANCZOS)
    S.paste(Image.new("RGB", (266, 266), (10, 10, 10)), (44, int(H * 0.55)))
    S.paste(lg, (49, int(H * 0.55) + 5)); S.save(out)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    logo = os.path.join(HERE, "linkedin", "logo-monogram-1600.png")
    for i, (key, eb, hd, tag) in enumerate(SLIDES, 1):
        p = os.path.join(OUT, "cover-slide-%d-%s.jpg" % (i, key))
        themeb.shoot(slide(eb, hd, tag), p, 1512, 256, 4, quality=95)
        check(p, logo, os.path.join(OUT, "check-%d-%s.png" % (i, key)))
        print(os.path.basename(p), "%.0f KB" % (os.path.getsize(p) / 1024.0))
