# -*- coding: utf-8 -*-
import os, sys, json, glob, threading, functools, http.server, socketserver, importlib.util
from playwright.sync_api import sync_playwright
REPO = os.environ.get("REPO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 8092
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer): allow_reuse_address = True; daemon_threads = True
httpd = S(("127.0.0.1", PORT), functools.partial(H, directory=REPO))
threading.Thread(target=httpd.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d" % PORT
SBJS = open("/tmp/vendor/sb/package/dist/umd/supabase.js", "rb").read()
JSPDF = open("/tmp/vendor/package/dist/jspdf.umd.min.js", "rb").read()
SIGNED = "localStorage.setItem('sb-cgjlfxyhyesxrqvcvlyh-auth-token', JSON.stringify({access_token:'a',refresh_token:'b',expires_at:%d,user:{email:'qa@verbatra.com'}}));" % (2**31-1)
def router(r):
    u = r.request.url
    if "supabase-js@2" in u: return r.fulfill(body=SBJS, content_type="application/javascript")
    if "jspdf.umd" in u: return r.fulfill(body=JSPDF, content_type="application/javascript")
    if u.startswith(BASE): return r.continue_()
    return r.abort()
OVER = """() => {
  const W = document.documentElement.clientWidth, out = [];
  const sw = document.documentElement.scrollWidth;
  document.querySelectorAll('body *').forEach(el => {
    const cs = getComputedStyle(el); if (cs.display==='none'||cs.visibility==='hidden'||cs.position==='fixed') return;
    // a decorative scrolling marquee (marked data-marquee) clips its text at the edges by design
    if (el.closest('[data-marquee]')) return;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
    if (r.right > W + 2 && r.left < W) {
      let p = el.parentElement, clipped = false;
      while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if (o==='hidden'||o==='auto'||o==='scroll'||o==='clip') { clipped = true; break; } p = p.parentElement; }
      // text that runs past the screen edge is a bug even when an ancestor clips it (it is cut off, not scrollable),
      // unless it sits in a real horizontal scroller (carousel, table wrapper)
      let scroller = false, q = el.parentElement;
      while (q && q !== document.body) { const o = getComputedStyle(q).overflowX; if (o==='auto'||o==='scroll') { scroller = true; break; } q = q.parentElement; }
      const ownText = [...el.childNodes].some(nd => nd.nodeType === 3 && nd.textContent.trim().length > 1);
      if (!clipped || (ownText && !scroller)) out.push((el.id?'#'+el.id:el.tagName.toLowerCase()+(el.className&&typeof el.className==='string'?'.'+el.className.split(' ')[0]:''))+'@'+Math.round(r.right)+(clipped?' (cut off)':''));
    }
  });
  // every tab of a tab bar must be on screen: a tab hidden in a sideways scroller with no scrollbar is never found
  document.querySelectorAll('[role="tab"]').forEach(t => {
    const cs = getComputedStyle(t); if (cs.display==='none'||cs.visibility==='hidden') return;
    const r = t.getBoundingClientRect(); if (!r.width) return;
    const bar = t.closest('[role="tablist"]'); const br = bar ? bar.getBoundingClientRect() : {left:0, right:W};
    if (r.right > Math.min(W, br.right) + 2 || r.left < Math.max(0, br.left) - 2) out.push('tab "' + t.textContent.trim().slice(0,24) + '" off-screen');
  });
  // a script that fills a number or label from a missing value shows "undefined" / "NaN" (16 Dec 2026: the
  // motion script's count-up hit the courses.html and Playbook Creator step numbers, which have no data-n)
  // (prose may say "undefined future uses", so only a text node that IS the bad value, or NaN anywhere, counts)
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let nd; (nd = tw.nextNode());) {
    const t = nd.textContent.trim(), pe = nd.parentElement;
    if (!pe || pe.closest('script,style,noscript')) continue;
    if (/^(undefined|null)[+%]?$/.test(t) || /\bNaN\b/.test(t)) { out.push('visible text "' + t.slice(0,20) + '"'); break; }
  }
  // the site menu bar must span the screen, and a closed menu drawer must sit off screen
  // (31 Dec 2026: login.html's body was a centred flex ROW, so the nav was 194px wide beside the card and the
  // closed drawer showed on the page on every phone; text inside the fixed drawer is skipped by the check above)
  const nav = document.querySelector('body > nav, nav.vb-toolnav');
  if (nav && getComputedStyle(nav).display !== 'none') {
    const nr = nav.getBoundingClientRect();
    if (nr.width < W - 4) out.push('menu bar only ' + Math.round(nr.width) + 'px wide');
    const dr = nav.querySelector('.nav-links'), tg = nav.querySelector('.nav-toggle');
    if (dr && tg && getComputedStyle(tg).display !== 'none' && !dr.classList.contains('open')) {
      const r = dr.getBoundingClientRect(), ds = getComputedStyle(dr);
      if (ds.display !== 'none' && ds.visibility !== 'hidden' && r.width && r.left < W - 2 && r.right > 0) out.push('closed menu drawer visible at x=' + Math.round(r.left));
    }
  }
  return {sw, W, out: [...new Set(out)].slice(0,6)};
}"""
mode = sys.argv[1] if len(sys.argv) > 1 else "scan"
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox","--disable-dev-shm-usage"])
    if mode == "scan":
        bad = {}
        # "mobile-signedout": signed-out visitors see other pages (login.html itself, tool intros, redirects to login);
        # the signed-in passes alone never opened login.html (31 Dec 2026)
        for vw, vh, tag in ((390, 844, "mobile"), (1366, 900, "desktop"), (390, 844, "mobile-signedout")):
            mob = tag.startswith("mobile")
            c = b.new_context(viewport={"width":vw,"height":vh}, device_scale_factor=1, is_mobile=mob, has_touch=mob)
            c.route("**/*", router)
            if tag != "mobile-signedout": c.add_init_script(SIGNED)
            for f in sorted(glob.glob(REPO + "/*.html")):
                n = os.path.basename(f); p = c.new_page()
                try:
                    p.goto(BASE + "/" + n, wait_until="load", timeout=15000); p.wait_for_timeout(200)
                    res = p.evaluate(OVER)
                    if res["sw"] > res["W"] + 2 or res["out"]: bad.setdefault(tag, {})[n] = res
                except Exception as e: bad.setdefault(tag, {})[n] = str(e)[:80]
                p.close()
            c.close()
        for tag in bad:
            print("==", tag, len(bad[tag]), "pages with overflow")
            for n, r in list(bad[tag].items())[:40]: print("  ", n, r)
        if not bad: print("NO HORIZONTAL OVERFLOW ON ANY PAGE (mobile 390 + desktop 1366 + mobile signed out; menu bar full width, closed drawer off screen)")
    elif mode == "sheets":
        # Contact sheets of EVERY page (first screen) at mobile and desktop, for visual review.
        from PIL import Image
        out = "/tmp/vb_sheets"; os.makedirs(out, exist_ok=True)
        pages = sorted(os.path.basename(f) for f in glob.glob(REPO + "/*.html"))
        for vw, vh, tag, tw in ((390, 844, "mobile", 195), (1366, 900, "desktop", 455)):
            c = b.new_context(viewport={"width":vw,"height":vh}, device_scale_factor=1, is_mobile=(tag=="mobile"), has_touch=(tag=="mobile"))
            c.route("**/*", router); c.add_init_script(SIGNED)
            thumbs = []
            for n in pages:
                p = c.new_page()
                try:
                    p.goto(BASE + "/" + n, wait_until="load", timeout=15000); p.wait_for_timeout(250)
                    path = "/tmp/vb_tmp_shot.png"; p.screenshot(path=path)
                    im = Image.open(path).convert("RGB"); im = im.resize((tw, int(im.height * tw / im.width)))
                    thumbs.append((n, im))
                except Exception: pass
                p.close()
            c.close()
            per = 8 if tag == "mobile" else 4
            for i in range(0, len(thumbs), per):
                chunk = thumbs[i:i+per]; h = max(im.height for _, im in chunk) + 18
                sheet = Image.new("RGB", (per * (tw + 6), h), "white")
                from PIL import ImageDraw
                d = ImageDraw.Draw(sheet)
                for k, (n, im) in enumerate(chunk):
                    sheet.paste(im, (k * (tw + 6), 18)); d.text((k * (tw + 6) + 2, 3), n[:32], fill="black")
                sheet.save("%s/%s_%02d.png" % (out, tag, i // per + 1))
        print("contact sheets in", out, len(os.listdir(out)), "files")
    else:
        os.makedirs("/tmp/shots", exist_ok=True)
        pages = sys.argv[2].split(",")
        for vw, vh, tag in ((390, 844, "m"), (1366, 900, "d")):
            c = b.new_context(viewport={"width":vw,"height":vh}, device_scale_factor=1, is_mobile=(tag=="m"), has_touch=(tag=="m"))
            c.route("**/*", router)
            if "signedout" not in mode: c.add_init_script(SIGNED)
            for n in pages:
                p = c.new_page(); p.goto(BASE + "/" + n, wait_until="load"); p.wait_for_timeout(500)
                p.screenshot(path="/tmp/shots/%s_%s.png" % (tag, n.replace("/","_").replace("?","_")), full_page=False)
                p.close()
            c.close()
    b.close()
