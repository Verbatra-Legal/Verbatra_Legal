# -*- coding: utf-8 -*-
"""Theme B guard for every picture Verbatra puts outside the page itself (QA check 38).

Arnav, 29 Dec 2026: "Saare posts new theme pe banenge. Preview se lekr posts. Sb check kr. Aage se ye mistake
na ho" and "LinkedIn ... cover photos ... profile picture ... naye pe sab kuch. Roz qa qc me bhi add kr".
The daily LinkedIn image of 29 Dec still came out in the old forest-green brand because the task prompt named it.

    python3 -I _qa/qc_theme_images.py              # every picture below; exit 1 on any problem
    python3 -I _qa/qc_theme_images.py social/x.jpg  # just these files (the LinkedIn task runs this before pushing)

Checked pictures:
  - social/YYYY-MM-DD-*.jpg dated 2026-12-29 or later (LinkedIn post images; LEGACY lists the old ones that are
    already live and cannot be changed on LinkedIn)
  - og/*.jpg, og-image.png, og-course-*.png (share previews)
  - _content/brand/linkedin/*.png (LinkedIn page logo, covers, banners)
A picture fails when its background is not Theme B navy (edge samples must be dark with blue >= green), when it
has a visible patch of green, or when it is close to the old brand colours.
Also checked as text: the card template, card files, the brand kit, build_og.py and video scenes from 2026-12-20
must not use the old green hex codes, and build_og.py must use the Theme B fonts (not Liberation/Times).
"""
import glob, io, os, re, sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OLD = [(0x1f, 0x3d, 0x30), (0x14, 0x2a, 0x20), (0x7a, 0x2e, 0x26), (0xf4, 0xef, 0xe4)]
OLD_HEX = ["#1f3d30", "#142a20", "#7a2e26", "#f4efe4", "#d7b979", "#a8843f"]
# already published on LinkedIn in the old look before 29 Dec 2026 (LinkedIn cannot swap a post's image)
LEGACY = {"social/2026-12-29-paper-route.jpg"}
FIRST_DAY = "2026-12-29"


def check_image(path):
    from PIL import Image
    probs = []
    try:
        im = Image.open(path).convert("RGB")
    except Exception as e:
        return ["cannot open: %s" % e]
    w, h = im.size
    sm = im.resize((120, max(20, int(120 * h / w))))
    sw, sh = sm.size; px = sm.load()
    # 1. background at the edges (skip the bottom 6%: the gradient bar)
    pts = []
    for fx in (0.03, 0.25, 0.5, 0.75, 0.97):
        pts += [(fx, 0.05), (fx, 0.88)]
    for fy in (0.3, 0.6):
        pts += [(0.02, fy), (0.98, fy)]
    dark_ok = 0
    for fx, fy in pts:
        r, g, b = px[min(sw - 1, int(fx * sw)), min(sh - 1, int(fy * sh))]
        if (r + g + b) / 3 < 75 and b + 4 >= g: dark_ok += 1
    if dark_ok < len(pts) - 2:
        probs.append("background is not Theme B navy (%d of %d edge samples navy)" % (dark_ok, len(pts)))
    # 2. green patches and 3. old brand colours
    n = sw * sh; green = old = 0
    for y in range(sh):
        for x in range(sw):
            r, g, b = px[x, y]
            if g > r + 14 and g > b + 8: green += 1
            # navy and white text sit close to the darkest green and the cream, so count only warm or green pixels
            if (g > b or r > b + 8) and any(abs(r - a) + abs(g - c) + abs(b - d) < 24 for a, c, d in OLD): old += 1
    if green > n * 0.01: probs.append("green area %.1f%% (Theme B has no green)" % (100.0 * green / n))
    if old > n * 0.02: probs.append("old brand colours on %.1f%% of the picture" % (100.0 * old / n))
    return probs


def targets():
    out = []
    for f in sorted(glob.glob(os.path.join(REPO, "social", "*.jpg"))):
        r = os.path.relpath(f, REPO); m = re.match(r"social/(\d{4}-\d{2}-\d{2})-", r)
        if m and m.group(1) >= FIRST_DAY and r not in LEGACY: out.append(f)
    out += sorted(glob.glob(os.path.join(REPO, "og", "*.jpg")))
    out += [os.path.join(REPO, "og-image.png")] + sorted(glob.glob(os.path.join(REPO, "og-course-*.png")))
    out += sorted(glob.glob(os.path.join(REPO, "_content", "brand", "linkedin", "*.png")) + glob.glob(os.path.join(REPO, "_content", "brand", "linkedin", "*.jpg")))
    return out


def text_checks():
    bad = []
    files = [f for f in glob.glob(os.path.join(REPO, "_content", "social_template", "**", "*.*"), recursive=True)
             if f.endswith((".html", ".py", ".css"))]  # the README may name the retired colours
    files += [os.path.join(REPO, "_content", "build_og.py"), os.path.join(REPO, "_content", "brand", "build_linkedin_assets.py"),
              os.path.join(REPO, "_content", "brand", "build_og_image.py")]
    for d in glob.glob(os.path.join(REPO, "_content", "video", "*", "")):
        if os.path.basename(os.path.dirname(d)) >= "2026-12-20": files.append(os.path.join(d, "scene.html"))
    for f in files:
        if not os.path.isfile(f): bad.append(os.path.relpath(f, REPO) + " missing"); continue
        s = io.open(f, encoding="utf-8", errors="ignore").read().lower()
        for hx in OLD_HEX:
            if hx in s: bad.append("%s uses the old green brand colour %s" % (os.path.relpath(f, REPO), hx))
    og = io.open(os.path.join(REPO, "_content", "build_og.py"), encoding="utf-8").read()
    if "Liberation" in og or "Times New Roman" in og or "themeb" not in og:
        bad.append("build_og.py does not use the Theme B fonts from _content/brand/themeb.py")
    for f in ("fraunces-latin-600-normal.woff2", "space-grotesk-latin-700-normal.woff2", "inter-latin-400-normal.woff2"):
        if not os.path.exists(os.path.join(REPO, "_content", "fonts", f)): bad.append("_content/fonts/%s missing" % f)
    if not glob.glob(os.path.join(REPO, "_content", "brand", "linkedin", "logo-*-1600.png")): bad.append("LinkedIn logo missing")
    return bad


def main(argv):
    files = [os.path.join(REPO, a) if not os.path.isabs(a) else a for a in argv] or targets()
    bad = []
    for f in files:
        for p in check_image(f): bad.append("%s: %s" % (os.path.relpath(f, REPO), p))
    if not argv: bad += text_checks()
    for b in bad: print("FAIL", b)
    print("theme images: %d checked, %s" % (len(files), "OK" if not bad else "%d problem(s)" % len(bad)))
    return bad


if __name__ == "__main__":
    sys.exit(1 if main(sys.argv[1:]) else 0)
