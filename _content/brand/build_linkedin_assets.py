# -*- coding: utf-8 -*-
"""LinkedIn page kit in Theme B, ultra HD (Arnav, 29 Dec 2026: logo and cover photos for the Verbatra page in the
new theme; "Ultra HD me chahiye saari pictures"; logo like the current medallion, or the best suggestion).

    python3 _content/brand/build_linkedin_assets.py   -> _content/brand/linkedin/  (+ Verbatra_LinkedIn_Kit.zip)

Everything is drawn as vector HTML and rendered at 4x, so edges stay sharp on any screen.
Upload by hand in the LinkedIn Page admin view (the Zapier LinkedIn route cannot upload page images):
  logo-medallion-1600.png   page logo, the current medallion idea in Theme B ("Verbatra." in a gold-ringed disc)
  logo-monogram-1600.png    page logo, recommended: "V." monogram medallion, reads clearly at feed size (about 40 px)
  logo-*-400.png            the same at 400 px (LinkedIn's display size), for any tool that wants a small file
  cover-6048x1024.jpg       page cover at 4x of 1512 x 256, ultra HD (JPG to stay under the upload size limit)
  cover-3024x512.png        page cover at 2x
  cover-1512x256.png        page cover at 1x (LinkedIn's Page cover size)
  cover-4512x764.jpg        the same design at 4x of the older 1128 x 191 size, in case the editor asks for it
  life-4512x1504.jpg        Life tab / Career page main image, 4x of 1128 x 376
  profile-banner-6336x1584.jpg  founder's personal profile banner, 4x of 1584 x 396 (optional)
  mockup-*.png              how the header looks on the phone and in the feed (for choosing; not for upload)
The cover keeps its text right of centre: the logo sits over the lower left on desktop and phone.
QA check 38 (_qa/qc_theme_images.py) checks every picture here is Theme B (navy, no old green).
"""
import os, sys, zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import themeb  # noqa: E402

OUT = os.path.join(HERE, "linkedin")
V_PATH = "M10 14H28V16.5H24L33 40.5L43.4 16.5H40V14H51V16.5H46.4L34.3 51H31.3L15.4 16.5H10Z"


def hairlines(n, x0, y0, step, length, angle, color="rgba(216,179,106,.55)", w=1):
    """A bundle of fine parallel gold lines (the diagonal accent of the current logo and cover)."""
    out = []
    for i in range(n):
        out.append('<div style="position:absolute;left:%.1fpx;top:%.1fpx;width:%.1fpx;height:%.2fpx;background:%s;'
                   'transform:rotate(%.1fdeg);transform-origin:0 0"></div>' % (x0 + i * step, y0, length, w, color, angle))
    return "".join(out)


LOGO_BG = (".bg{position:absolute;inset:0;background:radial-gradient(70% 60% at 88% 8%,rgba(64,102,170,.6),transparent 70%),"
           "radial-gradient(60% 55% at 6% 100%,rgba(86,62,140,.5),transparent 70%),linear-gradient(155deg,#121c33,#070b16 70%)}")
DISC = """
.disc{position:absolute;left:44px;top:44px;width:312px;height:312px;border-radius:50%;
 background:radial-gradient(circle at 35% 28%,#1a2742 0%,#0d1528 55%,#080d1b 100%);
 box-shadow:0 0 0 2.5px #d8b36a,0 0 0 9px rgba(7,11,22,.9),0 0 0 10.2px rgba(216,179,106,.45),0 18px 50px rgba(0,0,0,.55),
 inset 0 0 0 1px rgba(255,255,255,.06),inset 0 -30px 60px rgba(110,168,255,.08);overflow:hidden}
.disc .ring{position:absolute;inset:14px;border-radius:50%;border:1px solid rgba(110,168,255,.28)}
.disc .wm{position:absolute;inset:0}
"""


def logo_medallion():
    body = ('<div class="bg"></div>' + hairlines(9, 300, 330, 9, 170, -58) +
            '<div class="disc"><div class="ring"></div>'
            '<svg class="wm" viewBox="0 0 64 64"><path d="' + V_PATH + '" fill="#6ea8ff" fill-opacity=".10" '
            'transform="translate(32 33) scale(1.05) translate(-30.5 -32.5)"/></svg>'
            '<div class="t vb-mark">Verbatra<i>.</i></div></div>')
    css = LOGO_BG + DISC + ".t{position:absolute;left:0;right:0;top:50%;transform:translateY(-54%);text-align:center;font-size:62px}"
    return themeb.page(400, 400, body, css)


def logo_monogram():
    body = ('<div class="bg"></div>' + hairlines(9, 300, 330, 9, 170, -58) +
            '<div class="disc"><div class="ring"></div>'
            '<svg class="wm" viewBox="0 0 64 64"><g transform="translate(32.2 32.6) scale(.62) translate(-30.5 -32.5)">'
            '<path d="' + V_PATH + '" fill="#eaf0ff"/><circle cx="51.2" cy="48.2" r="3.7" fill="#d8b36a"/></g></svg></div>')
    return themeb.page(400, 400, body, LOGO_BG + DISC)


COVER_CSS = """
.deco{position:absolute;inset:0;overflow:hidden}
.grid{position:absolute;left:0;top:0;width:58%;height:100%;
 background-image:linear-gradient(rgba(110,168,255,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(110,168,255,.07) 1px,transparent 1px);
 background-size:32px 32px;-webkit-mask-image:linear-gradient(90deg,#000 0%,rgba(0,0,0,.5) 55%,transparent 100%)}
.bigv{position:absolute;left:300px;top:-60px;width:380px;height:380px;opacity:.13}
.blk{position:absolute;right:150px;top:0;bottom:0;display:flex;flex-direction:column;justify-content:center;align-items:flex-end;text-align:right}
.blk .vb-mark{font-size:92px;line-height:.95}
.tag{margin-top:16px;font-family:'Inter';font-weight:600;font-size:15px;letter-spacing:.32em;text-transform:uppercase;color:#c9b07a}
.tag b{color:#6ea8ff;font-weight:600}
.url{position:absolute;right:150px;bottom:20px;font-size:13px;letter-spacing:.12em;color:#8e98b5}
.vb-bar{height:4px}
"""


def cover_doc():
    body = ('<div class="vb-bg"></div><div class="deco"><div class="grid"></div>'
            '<svg class="bigv" viewBox="0 0 64 64"><path d="' + V_PATH + '" fill="none" stroke="#8fbcff" stroke-width=".35"/></svg>'
            + hairlines(11, 1380, 262, 8, 330, -62) + '</div>'
            '<div class="blk"><div class="vb-mark">Verbatra<i>.</i></div>'
            '<div class="tag">Legal language<b> · </b>Built to hold weight</div></div>'
            '<div class="url">WWW.VERBATRA.COM</div><div class="vb-bar"></div>')
    return themeb.page(1512, 256, body, COVER_CSS)


def life_doc():
    body = ('<div class="vb-bg"></div><div class="c"><div class="vb-eyebrow"><span class="d"></span>Learn with Verbatra</div>'
            '<div class="vb-head">Learn it free. Prove it with a <em>verified certificate.</em></div>'
            '<div class="sub">Short courses on Indian commercial law, contracts and compliance</div></div>'
            '<div class="ft"><div class="vb-mark">Verbatra<i>.</i></div><div class="vb-url">verbatra.com</div></div><div class="vb-bar"></div>')
    css = """
.c{position:absolute;left:64px;right:64px;top:0;bottom:60px;display:flex;flex-direction:column;justify-content:center}
.vb-eyebrow{font-size:14px}.vb-head{font-size:46px;margin-top:16px}.sub{font-size:20px;color:#a9b4cc;margin-top:14px}
.ft{position:absolute;left:64px;right:64px;bottom:30px;display:flex;justify-content:space-between;align-items:baseline}
.vb-mark{font-size:30px}.vb-url{font-size:16px}.vb-bar{height:6px}
"""
    return themeb.page(1128, 376, body, css)


def banner_doc():
    body = ('<div class="vb-bg"></div>' + hairlines(11, 1470, 400, 8, 420, -62) +
            '<div class="c"><div class="vb-eyebrow"><span class="d"></span>Founder, Verbatra</div>'
            '<div class="vb-head">Legal work, moving at the speed of <em>intelligence.</em></div>'
            '<div class="sub">Contract tools, risk review and courses for Indian businesses</div></div>'
            '<div class="url"><span class="vb-mark">Verbatra<i>.</i></span><span class="vb-url">verbatra.com</span></div><div class="vb-bar"></div>')
    css = """
.c{position:absolute;left:520px;right:110px;top:0;bottom:30px;display:flex;flex-direction:column;justify-content:center}
.vb-eyebrow{font-size:15px}.vb-head{font-size:46px;margin-top:16px}.sub{font-size:21px;color:#a9b4cc;margin-top:14px}
.url{position:absolute;right:110px;bottom:34px;display:flex;gap:22px;align-items:baseline}.vb-mark{font-size:28px}.vb-url{font-size:17px}
.vb-bar{height:6px}
"""
    return themeb.page(1584, 396, body, css)


def mockups():
    """Phone header like the LinkedIn app (cover + logo over the lower left) and feed-size avatars."""
    from PIL import Image, ImageDraw
    cov = Image.open(os.path.join(OUT, "cover-3024x512.png")).convert("RGB")
    for kind in ("medallion", "monogram"):
        W = 1170; ch = int(W * 256 / 1512)
        S = Image.new("RGB", (W, ch + 380), (27, 31, 35)); S.paste(cov.resize((W, ch), Image.LANCZOS), (0, 0))
        lg = Image.open(os.path.join(OUT, "logo-%s-1600.png" % kind)).convert("RGB").resize((256, 256), Image.LANCZOS)
        d = ImageDraw.Draw(S); d.rounded_rectangle((44, ch - 100, 44 + 266, ch - 100 + 266), 26, fill=(10, 10, 10))
        S.paste(lg, (49, ch - 95))
        d.text((48, ch + 200), "Verbatra", fill=(235, 235, 235))
        # feed sizes: 48, 40, 32 px avatars
        x = 360
        for sz in (96, 48, 40, 32):
            a = lg.resize((sz, sz), Image.LANCZOS); m = Image.new("L", (sz, sz), 0); ImageDraw.Draw(m).ellipse((0, 0, sz, sz), fill=255)
            S.paste(a, (x, ch + 230), m); d.text((x, ch + 240 + sz), "%dpx" % sz, fill=(160, 160, 160)); x += sz + 40
        S.save(os.path.join(OUT, "mockup-phone-%s.png" % kind))


def build():
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        os.remove(os.path.join(OUT, f))
    sh = themeb.shoot
    for kind, doc in (("medallion", logo_medallion()), ("monogram", logo_monogram())):
        sh(doc, os.path.join(OUT, "logo-%s-1600.png" % kind), 400, 400, 4)
        sh(doc, os.path.join(OUT, "logo-%s-400.png" % kind), 400, 400, 1)
    c = cover_doc()
    sh(c, os.path.join(OUT, "cover-6048x1024.jpg"), 1512, 256, 4, quality=95)
    sh(c, os.path.join(OUT, "cover-3024x512.png"), 1512, 256, 2)
    sh(c, os.path.join(OUT, "cover-1512x256.png"), 1512, 256, 1)
    # older 1128 x 191 shape (5.9:1): the 6:1 design at 3x, resized by under 2 percent
    from PIL import Image
    tmp = os.path.join(OUT, "_tmp.png"); sh(c, tmp, 1512, 256, 3)
    Image.open(tmp).convert("RGB").resize((4512, 764), Image.LANCZOS).save(os.path.join(OUT, "cover-4512x764.jpg"), quality=95)
    os.remove(tmp)
    sh(life_doc(), os.path.join(OUT, "life-4512x1504.jpg"), 1128, 376, 4, quality=95)
    sh(banner_doc(), os.path.join(OUT, "profile-banner-6336x1584.jpg"), 1584, 396, 4, quality=95)
    mockups()
    z = os.path.join(OUT, "Verbatra_LinkedIn_Kit.zip")
    with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as zf:
        for f in sorted(os.listdir(OUT)):
            if f.endswith((".png", ".jpg")): zf.write(os.path.join(OUT, f), "Verbatra_LinkedIn_Kit/" + f)
        zf.writestr("Verbatra_LinkedIn_Kit/README.txt", __doc__)
    for f in sorted(os.listdir(OUT)):
        print("%-34s %7.0f KB" % (f, os.path.getsize(os.path.join(OUT, f)) / 1024.0))


if __name__ == "__main__":
    build()
