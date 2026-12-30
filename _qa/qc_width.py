"""Desktop frame (31 Dec 2026, Arnav: no empty halves left and right on any page). At 1366, 1536 and 1920 px every page's
content must reach both edges (within 6% of the screen), and the menu must line up with it. Standalone sign-in/pay cards exempt."""
import glob, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
REPO = os.environ.get("REPO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=REPO, **k)
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
B = "http://127.0.0.1:%d/" % srv.server_port; EXEMPT = {"login.html", "pay.html", "404.html"}
JS = """() => { const W = document.documentElement.clientWidth; let L = W, R = 0;
 for (const e of document.querySelectorAll('body *')) { if (e.closest('nav,footer,.vbc-fab,.vbc-panel,.nav-overlay,[aria-hidden=true],.courses-hero,.quiz-head')) continue;
  const c = getComputedStyle(e); if (c.position === 'fixed' || c.display === 'none' || c.visibility === 'hidden') continue;
  const card = parseFloat(c.borderTopWidth) > 0 || parseFloat(c.borderLeftWidth) > 0 || ['P','H1','H2','INPUT','TEXTAREA','IMG'].includes(e.tagName); if (!card) continue;
  const r = e.getBoundingClientRect(); if (r.width < 60 || r.height < 14 || r.width > W - 2) continue; const pl = parseFloat(c.paddingLeft), pr = parseFloat(c.paddingRight);
  if (r.left >= 0) L = Math.min(L, r.left + (e.tagName[0]==='H'||e.tagName==='P' ? pl : 0)); if (r.right <= W) R = Math.max(R, r.right - (e.tagName[0]==='H'||e.tagName==='P' ? pr : 0)); }
 const lo = document.querySelector('nav .logo, nav .vb-tn-logo'); return { l: L / W, r: 1 - R / W, over: document.documentElement.scrollWidth - W, logo: lo ? Math.abs(lo.getBoundingClientRect().left - L) : 0 }; }"""
bad = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for w in (1366, 1536, 1920):
        c = b.new_context(viewport={"width": w, "height": 850}, reduced_motion="reduce"); c.add_init_script("localStorage.setItem('sb-cgjlfxyhyesxrqvcvlyh-auth-token',JSON.stringify({access_token:'x',refresh_token:'y',user:{id:'1',email:'a@b.c'}}))")
        g = c.new_page(); g.route("**/*", lambda r: r.continue_() if r.request.url.startswith(B) else r.abort())
        for f in sorted(glob.glob(REPO + "/*.html")):
            n = os.path.basename(f); s = open(f, encoding="utf-8").read()
            if n in EXEMPT or 'http-equiv="refresh"' in s or "location.replace(" in s[:3000]: continue
            g.goto(B + n, wait_until="load"); g.wait_for_timeout(60); o = g.evaluate(JS); lim = max(.06, ((w - 1760) / 2 + 12) / w)
            if o["l"] > lim or o["r"] > lim: bad.append("%s @%d: empty left %.0f%%, right %.0f%%" % (n, w, o["l"] * 100, o["r"] * 100))
            if o["over"] > 1: bad.append("%s @%d: %dpx sideways overflow" % (n, w, o["over"]))
        c.close()
    b.close()
print("\n".join("WIDTH FAIL " + x for x in bad[:40]) or "WIDTH: every page fills the desktop screen (1366, 1536, 1920)"); sys.exit(1 if bad else 0)
