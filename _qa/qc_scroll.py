"""Mouse wheel must move the page at once on desktop (31 Dec 2026: Lenis + scroll-behavior:smooth froze the wheel site-wide)."""
import glob, http.server, os, sys, threading
from playwright.sync_api import sync_playwright
REPO = os.environ.get("REPO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=REPO, **k)
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
B = "http://127.0.0.1:%d/" % srv.server_port
bad = [os.path.basename(f) + ": loads a scroll library" for f in glob.glob(REPO + "/*.html") if "lenis" in open(f, encoding="utf-8").read().lower()]
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for n in ("index", "courses", "blog", "course-nda-drafting", "course-nda-drafting-m1", "nda", "pricing", "openings", "redline-practice"):
        g = b.new_page(viewport={"width": 1366, "height": 600}); g.route("**/*", lambda r: r.continue_() if r.request.url.startswith(B) else r.abort())
        g.goto(B + n + ".html"); g.wait_for_timeout(1200); g.mouse.move(600, 300)
        room = g.evaluate("document.documentElement.scrollHeight-innerHeight"); want = min(500, room)
        for _ in range(5): g.mouse.wheel(0, 100); g.wait_for_timeout(40)
        g.wait_for_timeout(60); y = g.evaluate("scrollY")
        if y < want * .9: bad.append("%s: wheel moved %d of %d" % (n, y, want))
        g.close()
    b.close()
print("\n".join("SCROLL FAIL " + x for x in bad) or "SCROLL: wheel moves every page at once"); sys.exit(1 if bad else 0)
