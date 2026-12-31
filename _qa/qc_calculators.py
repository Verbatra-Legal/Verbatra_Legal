"""Every legal calculator against dates worked out from the law (cases: _qa/calculators.json), on phone and desktop.
Never change an expected date only to make this pass: check the law first."""
import http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright
REPO = os.environ.get("REPO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=REPO, **k)
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
B = "http://127.0.0.1:%d/" % srv.server_port
D = json.load(open(os.path.join(REPO, "_qa/calculators.json"), encoding="utf-8")); bad = []; n = 0
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    for page, d in D.items():
        for w, h in ((390, 844), (1366, 768)):
            g = b.new_page(viewport={"width": w, "height": h}); err = []; g.on("pageerror", lambda e: err.append(str(e)))
            g.route("**/*", lambda r: r.continue_() if r.request.url.startswith(B) else r.abort()); g.goto(B + page, wait_until="domcontentloaded")
            for c in d["cases"]:
                n += 1
                for q, v in c["fill"].items(): g.fill(q, v)
                t = g.inner_text(d["output"])
                miss = [x for x in c["want"] if x not in t] + ["should not say " + x for x in c.get("not", []) if x in t]
                if miss: bad.append("%s %dpx, %s: %s" % (page, w, c["name"], miss))
            o = g.evaluate("(s)=>{const r=document.querySelector(s).getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.height>0}", d["output"])
            if not o: bad.append("%s %dpx: result is cut off" % (page, w))
            bad += ["%s %dpx: %s" % (page, w, e) for e in err if "calculator" in e or "null" in e]; g.close()
    b.close()
print("\n".join("CALC FAIL " + x for x in bad) or "CALCULATORS: ALL PASSED (%d checks on %d pages)" % (n, len(D))); sys.exit(1 if bad else 0)
