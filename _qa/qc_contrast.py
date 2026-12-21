# -*- coding: utf-8 -*-
"""Readable-text scan (added 21 Dec 2026): every page at 1366px, plus states the page scan never opens
(all <details>, download pop-up, passed quiz, Contract Risk Review checklist and full on-screen report).
Flags visible text whose contrast with its background is below LIMIT. Found the on-screen risk report,
whose text stayed dark grey on the dark theme. Needs /tmp/vendor (run_all.sh sets it up).
Run: python3 _qa/qc_contrast.py [page.html ...]"""
import os, sys, glob, re, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright
REPO = os.environ.get("REPO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 8097
LIMIT = 2.6
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer):
    allow_reuse_address = True; daemon_threads = True
    def handle_error(self, *a): pass
threading.Thread(target=S(("127.0.0.1", PORT), functools.partial(H, directory=REPO)).serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d" % PORT; V = "/tmp/vendor"
LIBS = {"supabase-js@2": V + "/sb/package/dist/umd/supabase.js", "jspdf.umd": V + "/package/dist/jspdf.umd.min.js", "chart.umd": V + "/ch/package/dist/chart.umd.js"}
LIBS = {k: open(p, "rb").read() for k, p in LIBS.items() if os.path.exists(p)}
SIGNED = "localStorage.setItem('sb-cgjlfxyhyesxrqvcvlyh-auth-token', JSON.stringify({access_token:'a',refresh_token:'b',expires_at:%d,user:{email:'qa@verbatra.com'}}));" % (2**31-1)
def router(r):
    u = r.request.url
    for k, body in LIBS.items():
        if k in u: return r.fulfill(body=body, content_type="application/javascript")
    return r.continue_() if u.startswith((BASE, "data:")) else r.abort()
JS = r"""(LIMIT) => {
  const P = s => { const m = /rgba?\(([^)]+)\)/.exec(s||''); if (!m) return null; const v = m[1].split(/[\s,\/]+/).map(Number); return [v[0],v[1],v[2],v.length>3?v[3]:1]; };
  const L = c => { const f = c.slice(0,3).map(v => { v/=255; return v<=.03928 ? v/12.92 : Math.pow((v+.055)/1.055,2.4); }); return .2126*f[0]+.7152*f[1]+.0722*f[2]; };
  const mix = (t,b) => [0,1,2].map(i => t[i]*t[3]+b[i]*(1-t[3])).concat(1);
  const ratio = (a,b) => { const x=L(a), y=L(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); };
  const bgs = el => {                       // possible opaque backgrounds behind el (each gradient stop counts)
    const layers = []; let base = [[255,255,255,1]];
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e), im = cs.backgroundImage;
      if (im && im !== 'none') {
        if (/url\(/.test(im)) return null;  // photo or texture: cannot judge
        const st = (im.match(/rgba?\([^)]+\)/g)||[]).map(P);
        if (st.length && st.every(c => c[3] > .95)) { base = st; break; }
        if (st.length) layers.push(st);
      }
      const c = P(cs.backgroundColor);
      if (c && c[3] > .95) { base = [c]; break; }
      if (c && c[3] > 0) layers.push([c]);
    }
    let cur = base; for (const l of layers.reverse()) cur = cur.flatMap(b => l.map(t => mix(t,b))).slice(0,16);
    return cur;
  };
  const out = [], seen = new Set(), tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let nd; (nd = tw.nextNode());) {
    const t = nd.textContent.trim(), el = nd.parentElement;
    if (t.length < 2 || !el || el.closest('script,style,noscript,option,svg,[aria-hidden="true"],[disabled]')) continue;
    if (!el.checkVisibility || !el.checkVisibility({checkOpacity:false, checkVisibilityCSS:true})) continue;
    const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || r.right < 0) continue;
    const cs = getComputedStyle(el), clip = cs.webkitBackgroundClip || cs.backgroundClip;
    if (clip === 'text' || el.closest('.grad')) continue;
    const c = P(cs.webkitTextFillColor) || P(cs.color); if (!c || c[3] < .05) continue;
    const bs = bgs(el); if (!bs) continue;
    const w = Math.min(...bs.map(b => ratio(mix(c,b), b)));
    if (w < LIMIT) { const k = el.tagName + '.' + (el.className||'') + cs.color; if (seen.has(k)) continue; seen.add(k);
      out.push(w.toFixed(2) + ' <' + el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.split(' ')[0] : '') + '> "' + t.slice(0,40) + '" ' + cs.color); }
  }
  return out;
}"""
SETTLE = "() => { document.querySelectorAll('details').forEach(d => d.open = true); const s = document.createElement('style'); s.textContent='*{transition:none!important;animation:none!important}'; document.head.appendChild(s); }"
bad = {}
def scan(p, name):
    p.evaluate(SETTLE); p.wait_for_timeout(150)
    r = p.evaluate(JS, LIMIT)
    if r: bad[name] = r
only = sys.argv[1:]
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-dev-shm-usage"])
    c = b.new_context(viewport={"width": 1366, "height": 900}); c.route("**/*", router); c.add_init_script(SIGNED)
    n = 0
    for f in sorted(glob.glob(REPO + "/*.html")):
        name = os.path.basename(f)
        if only and name not in only: continue
        n += 1; p = c.new_page()
        try:
            p.goto(BASE + "/" + name, wait_until="load", timeout=15000); p.wait_for_timeout(250); scan(p, name)
            if p.locator("#leadModal").count():
                p.evaluate("() => document.getElementById('leadModal').classList.add('show')"); scan(p, name + " [download pop-up]")
            if re.search(r"course-.*-q\d\.html$", name):
                p.evaluate("""() => { const s=[...document.scripts].map(x=>x.textContent).find(x=>x.includes('VBQuiz.init')); const a=[...s.matchAll(/"correct":\\s*(\\d)/g)].map(m=>+m[1]);
                    document.querySelectorAll('.quiz-card').forEach((q,i) => { const o=q.querySelectorAll('.quiz-opt'); const k = i===0 ? (a[i]+1)%o.length : a[i]; const t=o[k]; (t.querySelector('input')||t).click(); });
                    const g=[...document.querySelectorAll('button')].find(x=>/submit/i.test(x.textContent)); if (g) g.click(); }""")
                p.wait_for_timeout(500); scan(p, name + " [submitted]")
            if name == "redline.html":
                p.evaluate("() => pickType('msa')"); p.wait_for_timeout(300); scan(p, name + " [checklist]")
                p.evaluate("() => setMode('scanner')"); open("/tmp/qa_contrast.txt", "w").write("MASTER SERVICES AGREEMENT. Either party may terminate at any time without notice. Fees payable in 90 days. " * 20)
                p.set_input_files("#fileInput", "/tmp/qa_contrast.txt"); p.wait_for_timeout(1200); p.evaluate("() => runScan()"); p.wait_for_timeout(5000); scan(p, name + " [scan result]")
                p.evaluate("() => openReportModal()"); p.wait_for_timeout(1000); scan(p, name + " [full report]")
        except Exception as e: bad[name] = ["could not scan: " + str(e)[:140]]
        p.close()
    b.close()
for k, v in bad.items():
    print("==", k)
    for x in v[:12]: print("   ", x)
print("CONTRAST: %s" % ("ALL TEXT READABLE on %d pages" % n if not bad else "%d page state(s) with hard-to-read text" % len(bad)))
sys.exit(1 if bad else 0)
