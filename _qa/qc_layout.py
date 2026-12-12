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
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
    if (r.right > W + 2 && r.left < W) {
      let p = el.parentElement, clipped = false;
      while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if (o==='hidden'||o==='auto'||o==='scroll'||o==='clip') { clipped = true; break; } p = p.parentElement; }
      if (!clipped) out.push((el.id?'#'+el.id:el.tagName.toLowerCase()+(el.className&&typeof el.className==='string'?'.'+el.className.split(' ')[0]:''))+'@'+Math.round(r.right));
    }
  });
  return {sw, W, out: [...new Set(out)].slice(0,6)};
}"""
mode = sys.argv[1] if len(sys.argv) > 1 else "scan"
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox","--disable-dev-shm-usage"])
    if mode == "scan":
        bad = {}
        for vw, vh, tag in ((390, 844, "mobile"), (1366, 900, "desktop")):
            c = b.new_context(viewport={"width":vw,"height":vh}, device_scale_factor=1, is_mobile=(tag=="mobile"), has_touch=(tag=="mobile"))
            c.route("**/*", router); c.add_init_script(SIGNED)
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
        if not bad: print("NO HORIZONTAL OVERFLOW ON ANY PAGE (mobile 390 + desktop 1366)")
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
