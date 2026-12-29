# -*- coding: utf-8 -*-
"""LinkedIn page kit in Theme B (Arnav, 29 Dec 2026: logo and cover photos for the Verbatra page, in the new theme).

    python3 _content/brand/build_linkedin_assets.py      -> _content/brand/linkedin/*.png

Files (upload them by hand in the LinkedIn Page admin view: Edit page > Header; the API route through Zapier
cannot upload binary images):
  logo-400.png            Page logo, 400 x 400 (LinkedIn shows it in a rounded square and a circle on mobile)
  logo-800.png            the same logo at 2x, for a sharper upload if the editor accepts it
  cover-1512x256.png      Page cover at the current Page size (1512 x 256)
  cover-3024x512.png      the same cover at 2x for retina screens (same 6:1 shape)
  cover-1128x191.png      the same cover at the older 1128 x 191 size, in case the editor still asks for it
  life-1128x376.png       Life tab / Career page main image (1128 x 376)
  profile-banner-1584x396.png  personal profile banner, optional, for the founder's own profile
Covers keep text in the middle (the logo sits over the lower left on desktop, and the phone app crops the sides).
QA check 38 (_qa/qc_theme_images.py) checks every file here is Theme B (navy, no old green).
"""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import themeb  # noqa: E402

OUT = os.path.join(HERE, "linkedin")

V_PATH = "M10 14H28V16.5H24L33 40.5L43.4 16.5H40V14H51V16.5H46.4L34.3 51H31.3L15.4 16.5H10Z"


def logo():
    body = ('<div class="vb-bg"></div><svg viewBox="0 0 64 64" style="position:absolute;inset:0;width:100%;height:100%">'
            '<path d="' + V_PATH + '" fill="#eaf0ff" transform="translate(32 32) scale(.74) translate(-30.5 -32.5)"/>'
            '<circle cx="51.2" cy="48.2" r="3.7" fill="#d8b36a" transform="translate(32 32) scale(.74) translate(-30.5 -32.5)"/></svg>')
    css = ".vb-bg{background:radial-gradient(70% 60% at 85% 10%,rgba(64,102,170,.55),transparent 70%),radial-gradient(60% 50% at 10% 100%,rgba(86,62,140,.4),transparent 70%),linear-gradient(160deg,#121c33,#070b16)}"
    doc = themeb.page(400, 400, body, css)
    themeb.shoot(doc, os.path.join(OUT, "logo-400.png"), 400, 400, 1)
    themeb.shoot(doc, os.path.join(OUT, "logo-800.png"), 400, 400, 2)


def cover(w, h, scale, name):
    # one layout in units of the 1512 x 256 design, scaled to the target size
    k = w / 1512.0
    body = ('<div class="vb-bg"></div><div class="c">'
            '<div class="vb-eyebrow"><span class="d"></span>Legal tech for Indian businesses</div>'
            '<div class="vb-head">Draft, review and negotiate contracts with <em>intelligence</em> built in.</div>'
            '<div class="row">Contract and notice tools<span>·</span>Contract Risk Review<span>·</span>Playbook Creator<span>·</span>'
            'Courses with a verified certificate</div></div>'
            '<div class="url vb-url">verbatra.com</div><div class="vb-bar"></div>')
    css = """
.c{position:absolute;left:%(l)fpx;right:%(r)fpx;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center}
.vb-eyebrow{font-size:%(e)fpx}
.vb-head{font-size:%(hd)fpx;margin-top:%(m1)fpx;line-height:1.08}
.row{font-size:%(rw)fpx;color:#a9b4cc;margin-top:%(m2)fpx}
.row span{color:#d8b36a;margin:0 .6em}
.url{position:absolute;right:%(ur)fpx;bottom:%(ub)fpx;font-size:%(us)fpx}
.vb-bar{height:%(bar)fpx}
""" % dict(l=330 * k, r=330 * k, e=13 * k, hd=36 * k, m1=12 * k, rw=15 * k, m2=14 * k, ur=36 * k, ub=22 * k, us=15 * k, bar=5 * k)
    doc = themeb.page(w, h, body, css)
    themeb.shoot(doc, os.path.join(OUT, name), w, h, scale)


def wide(w, h, name, eyebrow, head, sub):
    k = h / 376.0
    body = ('<div class="vb-bg"></div><div class="c"><div class="vb-eyebrow"><span class="d"></span>%s</div>'
            '<div class="vb-head">%s</div><div class="sub">%s</div></div>'
            '<div class="ft"><div class="vb-mark">Verbatra<i>.</i></div><div class="vb-url">verbatra.com</div></div><div class="vb-bar"></div>'
            % (eyebrow, head, sub))
    css = """
.c{position:absolute;left:%(p)fpx;right:%(p)fpx;top:0;bottom:%(cb)fpx;display:flex;flex-direction:column;justify-content:center}
.vb-eyebrow{font-size:%(e)fpx}
.vb-head{font-size:%(hd)fpx;margin-top:%(m1)fpx}
.sub{font-size:%(s)fpx;color:#a9b4cc;margin-top:%(m2)fpx}
.ft{position:absolute;left:%(p)fpx;right:%(p)fpx;bottom:%(fb)fpx;display:flex;justify-content:space-between;align-items:baseline}
.vb-mark{font-size:%(wm)fpx}.vb-url{font-size:%(u)fpx}
.vb-bar{height:%(bar)fpx}
""" % dict(p=64 * k, cb=60 * k, e=14 * k, hd=46 * k, m1=16 * k, s=20 * k, m2=14 * k, fb=30 * k, wm=30 * k, u=16 * k, bar=6 * k)
    themeb.shoot(themeb.page(w, h, body, css), os.path.join(OUT, name), w, h, 1)


def profile_banner():
    # personal banner: the profile photo covers the lower left, so text sits right of centre
    w, h = 1584, 396
    body = ('<div class="vb-bg"></div><div class="c"><div class="vb-eyebrow"><span class="d"></span>Founder, Verbatra</div>'
            '<div class="vb-head">Legal work, moving at the speed of <em>intelligence.</em></div>'
            '<div class="sub">Contract tools, risk review and courses for Indian businesses</div></div>'
            '<div class="url"><span class="vb-mark">Verbatra<i>.</i></span><span class="vb-url">verbatra.com</span></div><div class="vb-bar"></div>')
    css = """
.c{position:absolute;left:520px;right:90px;top:0;bottom:30px;display:flex;flex-direction:column;justify-content:center}
.vb-eyebrow{font-size:15px}.vb-head{font-size:46px;margin-top:16px}.sub{font-size:21px;color:#a9b4cc;margin-top:14px}
.url{position:absolute;right:90px;bottom:34px;display:flex;gap:22px;align-items:baseline}.vb-mark{font-size:28px}.vb-url{font-size:17px}
.vb-bar{height:6px}
"""
    themeb.shoot(themeb.page(w, h, body, css), os.path.join(OUT, "profile-banner-1584x396.png"), w, h, 1)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    logo()
    cover(1512, 256, 1, "cover-1512x256.png")
    cover(1512, 256, 2, "cover-3024x512.png")
    cover(1128, 191, 1, "cover-1128x191.png")
    wide(1128, 376, "life-1128x376.png", "Learn with Verbatra", "Learn it free. Prove it with a <em>verified certificate.</em>",
         "Short courses on Indian commercial law, contracts and compliance")
    profile_banner()
    for f in sorted(os.listdir(OUT)):
        print(f)
