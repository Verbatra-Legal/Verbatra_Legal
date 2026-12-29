# -*- coding: utf-8 -*-
"""The homepage share preview /og-image.png (1200 x 630) in Theme B with the real fonts.

    python3 _content/brand/build_og_image.py

Fraunces 600 wordmark (as in the site logo), Space Grotesk tagline, Inter chips. Every other page has its own
preview made by _content/build_og.py.
"""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import themeb  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(HERE))

BODY = """<div class="vb-bg"></div><div class="c">
<div class="vb-eyebrow">Contract intelligence</div>
<div class="vb-mark">Verbatra<i>.</i></div>
<div class="vb-head">Draft, review and negotiate contracts with <em>intelligence</em> built in.</div>
<div class="chips"><span>Contract tools</span><span>Risk review</span><span>Playbook</span><span>Certified courses</span></div>
</div><div class="vb-bar"></div>"""

CSS = """
.c{position:absolute;left:80px;right:200px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center}
.vb-eyebrow{font-size:19px}
.vb-mark{font-size:78px;margin-top:26px;line-height:1}
.vb-head{font-size:44px;font-weight:500;line-height:1.16;margin-top:30px;letter-spacing:-.015em}
.vb-head em{font-weight:700}
.chips{margin-top:30px;display:flex;gap:30px;font-size:20px;color:#a9b4cc}
.vb-bar{height:8px}
"""

if __name__ == "__main__":
    out = os.path.join(ROOT, "og-image.png")
    themeb.shoot(themeb.page(1200, 630, BODY, CSS), out, 1200, 630)
    print("saved", out)
