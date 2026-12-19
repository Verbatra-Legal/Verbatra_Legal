import sys, json, time; sys.path.insert(0, '/tmp/claude-0/vbvid')
from harness import *
from playwright.sync_api import sync_playwright
OUT = "/tmp/claude-0/vbvid/cap/"
PB = open('/home/claude/verbatra_legal/_qa/qc_export_review.py').read().split('PLAYBOOK_JS = r"""')[1].split('"""')[0]
# Illustrative chat answer: wording taken from the site's own trademark blog (the live chat backend is not reachable from this sandbox)
ANSWER = {"answer": "No. A cease-and-desist letter is a demand, not a court order. The 7-day deadline is the sender's; no statute fixes it. "
          "Missing it does not by itself mean you lose, but it may prompt them to file sooner. Start by checking their mark on the IP India register: "
          "is it registered, and for which goods or services?",
          "sources": [{"title": "Got a Trademark Cease-and-Desist Letter? How to Read It and Reply", "url": "/blog-trademark-cease-and-desist-reply.html"},
                      {"title": "Trademark Cease and Desist tool", "url": "/trademark-cease-desist.html"}]}
def chat_route(r):
    time.sleep(1.2); r.fulfill(body=json.dumps(ANSWER), content_type="application/json", headers={"access-control-allow-origin": "*"})
DASHFIX = r"""(()=>{const cl=v=>v.replace(/\s*\u2014\s*/g,', ').replace(/\u2013/g,'-');const bad=v=>/[\u2013\u2014]/.test(v);
const fx=n=>{const w=document.createTreeWalker(n,NodeFilter.SHOW_TEXT);let x;while(x=w.nextNode()){if(bad(x.nodeValue))x.nodeValue=cl(x.nodeValue)}};
const go=()=>{fx(document.body);new MutationObserver(m=>m.forEach(r=>{if(r.type==='characterData'){if(bad(r.target.nodeValue))r.target.nodeValue=cl(r.target.nodeValue)}else r.addedNodes.forEach(a=>{if(a.nodeType===3){if(bad(a.nodeValue))a.nodeValue=cl(a.nodeValue)}else if(a.nodeType===1)fx(a)})})).observe(document.body,{childList:true,subtree:true,characterData:true})};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();})();"""
def nocursor(p):
    p.add_style_tag(content=".vb-cur,.vb-dot,.vb-trail{display:none!important}")

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    def ctx(signed=False):
        c = b.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=2)
        c.route("**/*", router); c.route("**/functions/v1/chat", chat_route)
        c.add_init_script(DASHFIX)
        if signed: c.add_init_script(SIGNED)
        return c
    # ---- homepage
    c = ctx(); p = c.new_page(); p.goto(BASE + "/index.html"); p.wait_for_timeout(5000); nocursor(p)
    p.screenshot(path=OUT + "home_hero.png")
    h = p.evaluate("document.documentElement.scrollHeight")
    for y in range(0, h, 300): p.mouse.wheel(0, 300); p.wait_for_timeout(150)
    p.wait_for_timeout(1500)
    for name, sel in [("home_tools", "text=Two tools that read contracts"), ("home_docs", "text=Every core agreement"), ("home_learn", "text=Learn it free. Prove it")]:
        el = p.locator(sel).first; el.scroll_into_view_if_needed(); p.evaluate("window.scrollBy(0,-120)"); p.wait_for_timeout(1400)
        p.screenshot(path=OUT + name + ".png")
    # ---- Ask Verbatra chat (on the homepage)
    p.evaluate("window.scrollTo(0,0)"); p.wait_for_timeout(1500)
    p.click(".vbc-fab"); p.wait_for_timeout(700); p.screenshot(path=OUT + "chat_1.png")
    p.fill("#vbcIn", "Do I have to reply to a trademark cease-and-desist within 7 days?"); p.wait_for_timeout(300)
    p.screenshot(path=OUT + "chat_2.png")
    p.click("#vbcSend"); p.wait_for_timeout(500); p.screenshot(path=OUT + "chat_3.png")
    p.wait_for_timeout(1800); p.screenshot(path=OUT + "chat_4.png")
    c.close()
    # ---- Playbook Creator
    c = ctx(True); p = c.new_page(); p.goto(BASE + "/playbook.html"); p.wait_for_timeout(2500); nocursor(p)
    p.fill("input[placeholder*='Acme']", "Zenith Analytics Pvt. Ltd."); p.wait_for_timeout(300)
    p.screenshot(path=OUT + "pb_1.png")
    p.locator("#ctypeList").scroll_into_view_if_needed(); p.evaluate("window.scrollBy(0,-160)"); p.wait_for_timeout(500)
    p.screenshot(path=OUT + "pb_2.png")
    print("ticks", p.evaluate(PB)); p.wait_for_timeout(1500)
    p.screenshot(path=OUT + "pb_3.png")
    p.evaluate("window.scrollTo(0,0)"); p.wait_for_timeout(800); p.screenshot(path=OUT + "pb_4.png")
    for y, n in [(560, "pb_5"), (1150, "pb_6")]:
        p.evaluate("y=>window.scrollTo(0,y)", y); p.wait_for_timeout(700); p.screenshot(path=OUT + n + ".png")
    walk = p.locator("text=/WALK-AWAY SUMMARY/i").first
    if walk.count(): walk.scroll_into_view_if_needed(); p.evaluate("window.scrollBy(0,-80)"); p.wait_for_timeout(700); p.screenshot(path=OUT + "pb_7.png")
    c.close()
    # ---- Contract Risk Review
    c = ctx(True); p = c.new_page(); p.goto(BASE + "/redline.html"); p.wait_for_timeout(2500); nocursor(p)
    p.screenshot(path=OUT + "rr_1.png")
    sample = ("This Non-Disclosure Agreement is made between Zenith Analytics Private Limited and Kaveri Exports LLP. "
              "The Receiving Party shall keep all Confidential Information secret and shall not disclose it to any third party. "
              "This Agreement shall remain in force for a period of two years. Either party may terminate this Agreement at any time. "
              "The Receiving Party shall indemnify the Disclosing Party for all losses without limit. ") * 6
    open("/tmp/claude-0/vbvid/nda.txt", "w").write(sample)
    p.evaluate("() => { pickType('nda'); }"); p.wait_for_timeout(400)
    p.evaluate("() => { setMode('scanner'); }"); p.wait_for_timeout(400)
    p.set_input_files("#fileInput", "/tmp/claude-0/vbvid/nda.txt"); p.wait_for_timeout(1500)
    p.screenshot(path=OUT + "rr_2.png")
    p.evaluate("() => runScan()"); p.wait_for_timeout(1200); p.screenshot(path=OUT + "rr_3.png")
    p.wait_for_timeout(5000); p.screenshot(path=OUT + "rr_4.png")
    p.evaluate("() => openReportModal()"); p.wait_for_timeout(1500); p.screenshot(path=OUT + "rr_5.png")
    c.close()
    # ---- Courses + account
    c = ctx(); p = c.new_page(); p.goto(BASE + "/courses.html"); p.wait_for_timeout(3500); nocursor(p)
    p.screenshot(path=OUT + "co_1.png")
    p.evaluate("window.scrollTo(0,700)"); p.wait_for_timeout(1500); p.screenshot(path=OUT + "co_2.png")
    c.close()
    b.close()
print("done")
