"""Local capture harness for the Verbatra site (repo served locally, CDNs mapped to local npm packages)."""
import os, re, threading, functools, http.server, socketserver, mimetypes
REPO = "/home/claude/verbatra_legal"; V = "/tmp/claude-0/vbvid/vendor"; PORT = 8131
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer): allow_reuse_address = True; daemon_threads = True
httpd = S(("127.0.0.1", PORT), functools.partial(H, directory=REPO))
threading.Thread(target=httpd.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d" % PORT

PK = {"gsap": "gsap", "lenis": "lenis", "@fontsource/space-grotesk": "fontsource-space-grotesk", "@fontsource/inter": "fontsource-inter",
      "@fontsource/fraunces": "fontsource-fraunces", "@fontsource/hanken-grotesk": "fontsource-hanken-grotesk",
      "@supabase/supabase-js": "supabase-supabase-js", "chart.js": "chart.js", "jspdf": "jspdf", "jspdf-autotable": "jspdf-autotable"}
CDNJS = {"gsap": "gsap/package/dist", "Chart.js": "chart.js/package/dist", "jspdf": "jspdf/package/dist", "jspdf-autotable": "jspdf-autotable/package/dist",
         "mammoth": "mammoth/package", "pdf.js": "pdfjs-dist/package/build"}
GFONT = "".join("@font-face{font-family:'%s';font-weight:%d;src:url(%s/__v/%s/files/%s-latin-%d-normal.woff2)}" % (fam, w, BASE, pk, stem, w)
               for fam, pk, stem, ws in [("Fraunces", "fontsource-fraunces", "fraunces", [400, 500, 600]),
                                         ("Hanken Grotesk", "fontsource-hanken-grotesk", "hanken-grotesk", [400, 500, 600, 700]),
                                         ("Source Serif 4", "fontsource-fraunces", "fraunces", [400, 500, 600])] for w in ws)
AUTH = open(REPO + "/verbatra-auth.js", encoding="utf-8").read().replace("var BILLING_LIVE = true;", "var BILLING_LIVE = false;")

def local(path):
    path = os.path.join(V, path)
    return open(path, "rb").read() if os.path.isfile(path) else None

def ctype(p):
    return mimetypes.guess_type(p)[0] or ("font/woff2" if p.endswith("woff2") else "application/javascript")

def router(r):
    u = r.request.url
    if u.startswith(BASE + "/__v/"):
        p = u[len(BASE) + 5:].split("?")[0]; b = local(p)
        return r.fulfill(body=b, content_type=ctype(p)) if b else r.abort()
    if u.endswith("/verbatra-auth.js"): return r.fulfill(body=AUTH, content_type="application/javascript")
    m = re.match(r"https://cdn\.jsdelivr\.net/npm/((?:@[^/]+/)?[^/@]+)(?:@[^/]+)?/(.*)", u)
    if m and m.group(1) in PK:
        rest = m.group(2).split("?")[0]
        b = local("%s/package/%s" % (PK[m.group(1)], rest)) or local("%s/package/dist/%s" % (PK[m.group(1)], rest.replace("dist/", "")))
        if m.group(1) == "@supabase/supabase-js": b = local("supabase-supabase-js/package/dist/umd/supabase.js")
        if b: return r.fulfill(body=b, content_type=ctype(rest))
    m = re.match(r"https://cdnjs\.cloudflare\.com/ajax/libs/([^/]+)/[^/]+/(.*)", u)
    if m and m.group(1) in CDNJS:
        b = local("%s/%s" % (CDNJS[m.group(1)], m.group(2)))
        if b is None and m.group(1) == "mammoth": b = local("mammoth/package/mammoth.browser.min.js")
        if b: return r.fulfill(body=b, content_type="application/javascript")
    if "fonts.googleapis.com/css" in u: return r.fulfill(body=GFONT, content_type="text/css")
    if u.startswith(BASE) or u.startswith("data:") or u.startswith("blob:"): return r.continue_()
    return r.abort()

SIGNED = ("localStorage.setItem('sb-cgjlfxyhyesxrqvcvlyh-auth-token', JSON.stringify({access_token:'a',refresh_token:'b',"
          "expires_at:%d,user:{id:'00000000-0000-0000-0000-000000000001',email:'demo@verbatra.com'}}));") % (2**31 - 1)
