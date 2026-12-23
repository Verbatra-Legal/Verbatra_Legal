# -*- coding: utf-8 -*-
"""Ask Verbatra chat widget (/verbatra-chat.js) in a real browser, against a mocked `chat` function.
Added 23 Dec 2026 after the widget showed "Sorry, something went wrong" to every visitor (retired Gemini model).
This file tests the WIDGET: open, greet, ask, answer with source links, degraded answer, server error, network
failure, slow answer (typing dots, send button locked), Enter to send, XSS-safe text, phone layout, print hidden,
and that every page loads it once. Whether the LIVE function answers is _qa/sql/chat_check.sql (every QA run)."""
import os, re, sys, glob, json, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright

REPO = os.environ.get("REPO") or os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 8099
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer): allow_reuse_address = True; daemon_threads = True
httpd = S(("127.0.0.1", PORT), functools.partial(H, directory=REPO))
threading.Thread(target=httpd.serve_forever, daemon=True).start()
BASE = "http://127.0.0.1:%d" % PORT; REF = "cgjlfxyhyesxrqvcvlyh"
CORS = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"}
mode = {"m": "ok", "asked": []}

def router(r):
    u = r.request.url
    if "/functions/v1/chat" in u:
        if r.request.method == "OPTIONS": return r.fulfill(status=200, headers=CORS, body="ok")
        bd = json.loads(r.request.post_data or "{}"); mode["asked"].append(bd.get("question")); mode.setdefault("bodies", []).append(bd)
        m = mode["m"]
        if m == "ok":
            return r.fulfill(status=200, headers=CORS, json={"answer": "A rent agreement is a contract.\n\nMost run for 11 months. Make one at https://www.verbatra.com/rent.html. Not https://evil.example.com/x",
                "sources": [{"title": "Rent Agreement Generator", "url": "https://www.verbatra.com/rent.html"},
                            {"title": "Courses", "url": "https://www.verbatra.com/courses.html"}], "model": "qa"})
        if m == "xss":
            return r.fulfill(status=200, headers=CORS, json={"answer": "<img src=x onerror=window.__pwn=1>bold", "sources": [{"title": "<b>x</b>", "url": "https://www.verbatra.com/nda.html"}, {"title": "evil", "url": "javascript:alert(1)"}]})
        if m == "sug":
            return r.fulfill(status=200, headers=CORS, json={"answer": "Use the NDA Generator.", "sources": [],
                "suggest": {"tools": [{"id": "nda", "name": "NDA Generator", "url": "https://www.verbatra.com/nda.html", "about": "x", "steps": []},
                                      {"id": "bad", "name": "Evil", "url": "https://evil.example.com/", "about": "x", "steps": []}],
                            "courses": [{"id": "nda-drafting", "title": "NDA Drafting Masterclass", "url": "https://www.verbatra.com/course-nda-drafting.html"},
                                        {"id": "contract-law-essentials", "title": "Indian Contract Law Essentials", "url": "https://www.verbatra.com/course-contract-law-essentials.html"}],
                            "blogs": [{"title": "How to Draft an NDA in India", "url": "https://www.verbatra.com/blog-nda-india-guide.html"}]}})
        if m == "degraded":
            return r.fulfill(status=200, headers=CORS, json={"answer": "I could not write a full answer right now. These Verbatra pages cover your question:",
                "sources": [{"title": "Section 138 notice", "url": "https://www.verbatra.com/section-138-notice.html"}], "degraded": True})
        if m == "error": return r.fulfill(status=500, headers=CORS, json={"error": "Generate failed"})
        if m == "slow":  # held back; the test answers it after checking the waiting state
            mode["pending"] = r; return
        if m == "down": return r.abort()
    if REF + ".supabase.co" in u: return r.fulfill(status=404, headers=CORS, body="")
    if u.startswith(BASE): return r.continue_()
    return r.abort()

res = []
def t(n, c, d=""):
    res.append(bool(c)); print("%-74s %s %s" % (n, "PASS" if c else "FAIL", "" if c else str(d)[:300]), flush=True)

def ask(pg, q, wait_for=None, timeout=8000):
    n = pg.locator(".vbc-msg.a").count()
    pg.fill("#vbcIn", q); pg.click("#vbcSend")
    pg.wait_for_function("n => document.querySelectorAll('.vbc-msg.a').length > n", arg=n, timeout=timeout)
    return pg.locator(".vbc-msg.a").last

with sync_playwright() as p:
    b = p.chromium.launch()
    for label, vp in (("desktop", {"width": 1366, "height": 860}), ("phone", {"width": 390, "height": 780})):
        ctx = b.new_context(viewport=vp, is_mobile=(label == "phone"), has_touch=(label == "phone"))
        pg = ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.route("**/*", router)
        pg.goto(BASE + "/blog.html", wait_until="domcontentloaded"); pg.wait_for_selector(".vbc-fab", timeout=8000)
        fab = pg.locator(".vbc-fab").bounding_box()
        t("%s: Ask Verbatra button visible and on screen" % label, fab and fab["x"] >= 0 and fab["x"] + fab["width"] <= vp["width"] and fab["y"] + fab["height"] <= vp["height"], fab)
        t("%s: widget loaded once" % label, pg.locator(".vbc-fab").count() == 1 and pg.locator(".vbc-panel").count() == 1)
        pg.click(".vbc-fab"); pg.wait_for_timeout(450)  # let the 0.25 s open animation finish before measuring
        t("%s: panel opens with the greeting" % label, pg.locator(".vbc-panel.open").count() == 1 and "Ask Verbatra" in pg.locator(".vbc-msg.a").first.inner_text())
        box = pg.locator(".vbc-panel").bounding_box()
        gap_l, gap_r = box["x"], vp["width"] - box["x"] - box["width"]
        if label == "phone": t("phone: panel centred (equal side gaps)", abs(gap_l - gap_r) <= 1, (gap_l, gap_r))
        t("%s: panel fits the screen" % label, box["x"] >= 0 and box["y"] >= 0 and box["x"] + box["width"] <= vp["width"] + 1 and box["y"] + box["height"] <= vp["height"] + 1, box)
        mode["m"] = "ok"; a = ask(pg, "What is a rent agreement?")
        links = a.locator(".vbc-src a")
        t("%s: answer shown with its source links" % label, "rent agreement is a contract" in a.inner_text() and links.count() == 2
          and links.first.get_attribute("href") == "https://www.verbatra.com/rent.html" and links.first.get_attribute("target") == "_blank", a.inner_text())
        il = a.locator(".vbc-link")
        t("%s: verbatra.com link in the answer is tappable (others stay text)" % label, il.count() == 1 and il.first.get_attribute("href") == "https://www.verbatra.com/rent.html"
          and "evil.example.com" in a.inner_text(), [il.count(), il.first.get_attribute("href") if il.count() else None])
        t("%s: question sent to the function" % label, mode["asked"][-1] == "What is a rent agreement?", mode["asked"][-1:])
        t("%s: user bubble shown, input cleared" % label, pg.locator(".vbc-msg.u").last.inner_text() == "What is a rent agreement?" and pg.input_value("#vbcIn") == "")
        t("%s: line breaks in the answer kept" % label, a.evaluate("e => getComputedStyle(e).whiteSpace") == "pre-wrap")
        # conversation: the follow-up carries the earlier turns, so "Nda" is understood in context
        mode["m"] = "ok"; ask(pg, "Nda")
        h = mode["bodies"][-1].get("history") or []
        t("%s: follow-up sends the conversation so far" % label, len(h) == 2 and h[0] == {"role": "user", "text": "What is a rent agreement?"}
          and h[1]["role"] == "assistant" and "rent agreement is a contract" in h[1]["text"], h)
        t("%s: first question sends an empty history" % label, mode["bodies"][-2].get("history") == [], mode["bodies"][-2].get("history"))
        mode["m"] = "degraded"; a = ask(pg, "s138?")
        t("%s: degraded answer still gives page links" % label, "Verbatra pages" in a.inner_text() and a.locator(".vbc-src a").count() == 1, a.inner_text())
        mode["m"] = "error"; a = ask(pg, "q error")
        t("%s: server error -> friendly message" % label, "try again" in a.inner_text().lower(), a.inner_text())
        mode["m"] = "down"; a = ask(pg, "q down")
        t("%s: no network -> 'could not reach' message" % label, "could not reach" in a.inner_text().lower(), a.inner_text())
        mode["m"] = "ok"; ask(pg, "after errors")
        roles = [x["role"] for x in mode["bodies"][-1].get("history") or []]
        texts = " ".join(x["text"] for x in mode["bodies"][-1].get("history") or [])
        t("%s: busy / error replies are not sent back as history" % label, "could not reach" not in texts.lower() and "try again" not in texts.lower()
          and "Verbatra pages cover" not in texts and roles.count("user") == 5, (roles, texts[:200]))
        # the chat survives moving to another page (same tab) and "New chat" clears it
        pg.goto(BASE + "/courses.html", wait_until="domcontentloaded"); pg.wait_for_selector(".vbc-fab", timeout=8000)
        pg.click(".vbc-fab"); pg.wait_for_timeout(300)
        t("%s: conversation kept after moving to another page" % label, pg.locator(".vbc-msg.u").count() >= 6
          and "What is a rent agreement?" in pg.locator(".vbc-msg.u").first.inner_text() and pg.locator(".vbc-msg.a .vbc-src a").count() >= 2)
        pg.click(".vbc-new"); pg.wait_for_timeout(200)
        t("%s: New chat clears the conversation" % label, pg.locator(".vbc-msg.u").count() == 0 and pg.locator(".vbc-msg.a").count() == 1)
        ask(pg, "fresh start")
        t("%s: after New chat the history is empty again" % label, mode["bodies"][-1].get("history") == [], mode["bodies"][-1].get("history"))
        # keyword suggestions: tool card + related course chips (+ blog), only verbatra.com links
        mode["m"] = "sug"; a = ask(pg, "nda")
        tl, ch = a.locator(".vbc-sug .vbc-tool"), a.locator(".vbc-sug .vbc-chip")
        t("%s: keyword answer shows the suggested tool card" % label, tl.count() == 1 and tl.first.get_attribute("href") == "https://www.verbatra.com/nda.html"
          and "Open tool" in tl.first.inner_text() and "NDA Generator" in tl.first.inner_text(), [tl.count(), a.inner_text()[:200]])
        t("%s: related courses (+ blog) shown as chips" % label, ch.count() == 3 and "NDA Drafting Masterclass" in ch.nth(0).inner_text()
          and ch.nth(1).get_attribute("href").endswith("/course-contract-law-essentials.html") and "related courses" in a.inner_text().lower(), [ch.count()])
        pg.goto(BASE + "/nda.html", wait_until="domcontentloaded"); pg.wait_for_selector(".vbc-fab", timeout=8000)
        pg.click(".vbc-fab"); pg.wait_for_timeout(300)
        t("%s: suggestion card kept after moving to another page" % label, pg.locator(".vbc-sug .vbc-tool").count() == 1)
        # server down / error: the widget still suggests from /chat-catalog.json with the same matcher
        mode["m"] = "error"; a = ask(pg, "cheque bounce ho gaya")
        t("%s: server error + keyword -> local tool + courses" % label, a.locator(".vbc-tool").count() >= 1
          and a.locator(".vbc-tool").first.get_attribute("href") == "https://www.verbatra.com/section-138-notice.html"
          and a.locator(".vbc-chip").count() >= 1, a.inner_text()[:200])
        mode["m"] = "down"; a = ask(pg, "kiraya agreement")
        t("%s: offline + keyword -> local Rent tool suggestion" % label, a.locator(".vbc-tool").count() >= 1
          and a.locator(".vbc-tool").first.get_attribute("href") == "https://www.verbatra.com/rent.html", a.inner_text()[:200])
        # topic chips in the greeting send that keyword
        pg.click(".vbc-new"); pg.wait_for_timeout(200); mode["m"] = "ok"; n = pg.locator(".vbc-msg.a").count()
        chips = pg.locator(".vbc-quick .vbc-chip")
        t("%s: greeting shows topic chips" % label, chips.count() >= 5, chips.count())
        chips.nth(2).click()
        pg.wait_for_function("n => document.querySelectorAll('.vbc-msg.a').length > n", arg=n, timeout=8000)
        t("%s: tapping a topic chip asks about it" % label, mode["asked"][-1] == "Cheque bounce", mode["asked"][-1:])
        mode["m"] = "slow"; n = pg.locator(".vbc-msg.a").count()
        pg.fill("#vbcIn", "slow one"); pg.click("#vbcSend"); pg.wait_for_timeout(800)
        t("%s: typing dots + send locked while waiting" % label, pg.locator(".vbc-typing").count() == 1 and pg.is_disabled("#vbcSend"))
        if mode.get("pending"): mode.pop("pending").fulfill(status=200, headers=CORS, json={"answer": "Slow but fine.", "sources": []})
        pg.wait_for_function("n => document.querySelectorAll('.vbc-msg.a').length > n", arg=n, timeout=10000)
        t("%s: after the answer, dots gone and send enabled" % label, pg.locator(".vbc-typing").count() == 0 and not pg.is_disabled("#vbcSend"))
        mode["m"] = "xss"; a = ask(pg, "<script>x</script>")
        pg.wait_for_timeout(300)
        t("%s: answer and titles shown as text (no HTML injection)" % label, pg.evaluate("!window.__pwn") and a.locator("img").count() == 0 and "<img" in a.inner_text())
        t("%s: only verbatra.com links shown as sources" % label, a.locator(".vbc-src a").count() == 1 and a.locator(".vbc-src a").first.get_attribute("href").startswith("https://www.verbatra.com/"))
        mode["m"] = "ok"; n = pg.locator(".vbc-msg.a").count()
        pg.fill("#vbcIn", "enter key"); pg.press("#vbcIn", "Enter")
        pg.wait_for_function("n => document.querySelectorAll('.vbc-msg.a').length > n", arg=n, timeout=8000)
        t("%s: Enter sends the question" % label, mode["asked"][-1] == "enter key")
        pg.fill("#vbcIn", "   "); pg.click("#vbcSend"); pg.wait_for_timeout(300)
        t("%s: empty question is not sent" % label, mode["asked"][-1] == "enter key")
        pg.click(".vbc-x")
        t("%s: close hides the panel, button back" % label, pg.locator(".vbc-panel.open").count() == 0 and pg.locator(".vbc-fab").is_visible())
        pg.emulate_media(media="print")
        t("%s: hidden in print" % label, not pg.locator(".vbc-fab").is_visible() and not pg.locator(".vbc-panel").is_visible())
        pg.emulate_media(media="screen")
        t("%s: no JS errors" % label, not errs, errs)
        ctx.close()
    b.close()

# every page carries the widget once (not /pay.html, where a chat would distract from paying)
miss, dup = [], []
for f in sorted(glob.glob(REPO + "/*.html")):
    s = open(f, encoding="utf-8").read(); name = os.path.basename(f)
    if re.search(r'http-equiv=["\']refresh', s, re.I): continue  # legacy redirect stubs
    k = len(re.findall(r'<script[^>]+src=["\']/?verbatra-chat\.js', s))
    if name == "pay.html":
        if k: dup.append(name + " (should not load the chat)")
        continue
    if k == 0: miss.append(name)
    elif k > 1: dup.append(name)
t("every page loads verbatra-chat.js exactly once (not pay.html)", not miss and not dup, {"missing": miss[:15], "duplicate": dup[:15]})

print("CHAT: %d/%d passed" % (sum(res), len(res)))
httpd.shutdown()
sys.exit(0 if all(res) else 1)
