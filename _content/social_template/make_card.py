# -*- coding: utf-8 -*-
"""Make a 1200x1200 LinkedIn post image in Theme B.

    python3 _content/social_template/make_card.py _content/social_template/cards/<date>-<slug>.html social/<date>-<slug>.jpg

The card file holds ONLY the inner markup plus an optional <style> block; this script wraps it in the Theme B page
(fonts, background with glows, eyebrow, Space Grotesk headline, Fraunces "Verbatra." wordmark, gradient bar) from
_content/brand/themeb.py, renders it with Playwright and saves a JPG at quality 90. Copy the latest card in cards/
and change the content; keep the frame (top row, headline, body, foot with wordmark + URL, bar).
Then run  python3 -I _qa/qc_theme_images.py social/<file>.jpg  : it must say OK before the image is pushed.
"""
import os, re, sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "brand"))
import themeb  # noqa: E402

FRAME_CSS = """
.wrap{position:absolute;inset:0;padding:78px 84px 0}
.top{display:flex;justify-content:space-between;align-items:center}
.top .vb-eyebrow{font-size:17px}
.top .vb-new{font-size:16px;padding:10px 18px}
h1.vb-head{font-size:84px;margin-top:46px}
.lede{font-size:26px;color:#a9b4cc;margin-top:20px;line-height:1.35}
.foot{position:absolute;left:84px;right:84px;bottom:58px;border-top:1px solid rgba(255,255,255,.11);padding-top:26px;
 display:flex;justify-content:space-between;align-items:baseline}
.foot .vb-mark{font-size:46px}
.foot .vb-url{font-size:21px}
.vb-bar{height:10px}
"""


def main(card, out):
    src = open(card, encoding="utf-8").read()
    css = "".join(re.findall(r"<style>([\s\S]*?)</style>", src))
    body = re.sub(r"<style>[\s\S]*?</style>", "", src)
    doc = themeb.page(1200, 1200, '<div class="vb-bg"></div><div class="wrap">' + body + '</div><div class="vb-bar"></div>',
                      FRAME_CSS + css)
    for old in themeb.OLD_GREEN:
        if old in src.lower():
            sys.exit("card uses the old green brand colour %s: use the Theme B palette in _content/brand/themeb.py" % old)
    themeb.shoot(doc, out, 1200, 1200)
    print("saved", out)


if __name__ == "__main__":
    if len(sys.argv) != 3: sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
