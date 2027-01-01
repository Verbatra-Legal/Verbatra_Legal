# -*- coding: utf-8 -*-
"""Every document tool with sample data, other options in every run (Arnav, 31 Dec 2026). python3 -I _qa/qc_tools.py [seed] [samples per tool]
For each of the 13 generators it picks random options (jurisdiction, industry, type, switches), fills every field the way a customer would, takes the document
from the Word export and reads it: leftover blanks, broken wording, clause numbers and references, repeated sentences, Indian law in a foreign document,
dates and amounts, and whether what was typed is really in the document. It also runs the Contract Risk Review on the contracts in _qa/redliner/ and expects more
flags on the risky ones than on the fair ones. All texts are written to /tmp/vb_tools/*.txt so that they can be READ: the program cannot judge the law.
Needs /tmp/vendor (run_all.sh fetches it). Same seed = same samples."""
import os, re, sys, time, json, glob, html, random, threading, functools, http.server, socketserver
from playwright.sync_api import sync_playwright
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SEED = int(sys.argv[1]) if len(sys.argv) > 1 else int(time.time() // 3600); N = int(sys.argv[2]) if len(sys.argv) > 2 else 3
OUT = "/tmp/vb_tools"; os.makedirs(OUT, exist_ok=True); [os.remove(f) for f in glob.glob(OUT + "/*")]
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class S(socketserver.ThreadingTCPServer): allow_reuse_address = True; daemon_threads = True
httpd = S(("127.0.0.1", 0), functools.partial(H, directory=REPO)); threading.Thread(target=httpd.serve_forever, daemon=True).start(); BASE = "http://127.0.0.1:%d" % httpd.server_address[1]
V = "/tmp/vendor"; LIBS = {"supabase-js@2": V + "/sb/package/dist/umd/supabase.js", "jspdf.umd.min.js": V + "/package/dist/jspdf.umd.min.js", "jspdf.plugin.autotable": V + "/at/package/dist/jspdf.plugin.autotable.min.js", "chart.umd": V + "/ch/package/dist/chart.umd.js"}
LIBS = {k: open(p, "rb").read() for k, p in LIBS.items() if os.path.exists(p)}
AUTH = open(os.path.join(REPO, "verbatra-auth.js"), encoding="utf-8").read().replace("var BILLING_LIVE = true;", "var BILLING_LIVE = false;")
def router(r):
    u = r.request.url
    if u.endswith("/verbatra-auth.js"): return r.fulfill(body=AUTH, content_type="application/javascript")
    for k, body in LIBS.items():
        if k in u: return r.fulfill(body=body, content_type="application/javascript")
    if u.startswith(BASE) or u.startswith("data:"): return r.continue_()
    return r.abort()          # nothing leaves this computer: no lead, no e-mail, no payment
SIGNED = "localStorage.setItem('sb-cgjlfxyhyesxrqvcvlyh-auth-token', JSON.stringify({access_token:'a',refresh_token:'b',expires_at:%d,user:{email:'qa@verbatra.com'}}));window.print=function(){};" % (2**31 - 1)
GENS = "consultancy dpa employment legal-notice legal-warning msa nda playbook poa rent saledeed section-138-notice trademark-cease-desist".split()
if os.environ.get("ONLY"): GENS = os.environ["ONLY"].split()
CO = ["Zenith Analytics Private Limited", "Kaveri Exports LLP", "Indus Textiles Limited", "O'Neil & Sons Trading Co.", "Mahalaxmi Foods Private Limited", "Greywater Labs Inc.", "Sahyadri Infra Projects Limited", "Bluefin Media GmbH"]
WHO = ["Rohan Mehta", "Priya Nair", "Arjun Rao", "Fatima Sheikh", "Dr. Leela D'Souza", "Harpreet Singh Gill", "Ananya Iyer", "Mohammed Irfan Khan"]
TXT = ["Software development and support for the logistics platform, as agreed in writing", "Supply of packaged food items to twelve stores in Pune and Nashik", "Repeated late delivery despite written reminders on 4 and 19 October 2026", "Design of a loyalty app, including testing & launch"]
FILL = r"""(a) => { const R = a.rnd, CO = a.co, WHO = a.who, TXT = a.txt; let r = 0, c = 0, w = 0; const rnd = () => R[(r++) % R.length], typed = [];
  const vis = el => el.offsetParent !== null && !el.closest('#leadForm') && !el.closest('.vbc-panel');
  const fire = el => ['input', 'change'].forEach(e => el.dispatchEvent(new Event(e, {bubbles: true})));
  const label = el => ((el.closest('.field,label,div') || {}).innerText || '').split('\n')[0].slice(0, 90);
  const sel = () => document.querySelectorAll('select').forEach(s => { if (!vis(s) || s.options.length < 2 || s.dataset.qa) return; s.dataset.qa = 1; if (/curr/i.test(s.id) && rnd() < .8) return; s.selectedIndex = Math.floor(rnd() * s.options.length); fire(s); });
  sel(); document.querySelectorAll('input[type=checkbox]').forEach(b => { if (!vis(b) || b.closest('#ctypeList,#regList')) return; if (rnd() < .5) b.click(); }); sel();
  ['#ctypeList', '#regList'].forEach(q => { const B = [...document.querySelectorAll(q + ' input[type=checkbox]')]; if (!B.length) return; for (let i = 0; i < 2; i++) { const b = B[Math.floor(rnd() * B.length)]; if (!b.checked) b.click(); } });
  const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  document.querySelectorAll('input,textarea').forEach(el => { if (!vis(el) || el.readOnly || el.disabled || /checkbox|radio|file|button|submit|hidden/.test(el.type)) return; const L = label(el), k = (el.id + ' ' + el.name + ' ' + el.placeholder + ' ' + L).toLowerCase(), num = el.type === 'number'; let v;
    if (el.type === 'date') { v = /cheque|return|memo|birth|infring|incident|start of use|first/.test(k) ? day(-Math.floor(5 + rnd() * 20)) : day(Math.floor(1 + rnd() * 40)); if (el.max && v > el.max) v = el.max; if (el.min && v < el.min) v = el.min; }
    else if (el.id === 'titleSource') v = 'by purchase under a sale deed dated 12 March 2010'; else if (el.id === 'rel') v = ['brother', 'daughter', 'business partner'][Math.floor(rnd() * 3)]; else if (el.id === 'powers') v = ['to collect rent and sign receipts', 'to operate the current account at HDFC Bank, Koramangala Branch'][Math.floor(rnd() * 2)];
    else if (/e-?mail/.test(k)) v = 'legal@zenithanalytics.in'; else if (/phone|mobile/.test(k)) v = '+91 98100 12345'; else if (/pin ?code|postal/.test(k)) v = '560001';
    else if (/cheque.*(no|number)|chq/.test(k)) v = '004512'; else if (/\bbank\b/.test(k) && !num) v = 'HDFC Bank, Koramangala Branch, Bengaluru';
    else if (num || /^\s*\d/.test(el.value)) { const old = parseFloat(String(el.value).replace(/,/g, '')) || 12, lo = el.min === '' ? 1 : +el.min, hi = el.max === '' ? 1e9 : +el.max; let x = /amount|fee|rent|price|salary|deposit|consideration|value|ctc|cap/.test(k) && !/%|percent|month|day|year/.test(k) ? [25000, 180000, 1250000, 47500][Math.floor(rnd() * 4)] : Math.max(1, Math.round(old * [1, 1, .5, 2][Math.floor(rnd() * 4)])); v = String(Math.min(hi, Math.max(lo, x))); if (!num && /,/.test(el.value)) v = (+v).toLocaleString('en-IN'); }
    else if (/amount|\bfees?\b|\brent\b|price|salary|deposit|consideration/.test(k) && el.tagName !== 'TEXTAREA') v = ['25,000', '1,80,000', '12,50,000'][Math.floor(rnd() * 3)];
    else if (/address|premises|situated|registered office/.test(k)) v = ['4th Floor, Prestige Tower, 99 MG Road, Bengaluru, Karnataka 560001', '12-B, Shanti Nagar, Andheri East, Mumbai 400069', 'Plot 7, Sector 44, Gurugram, Haryana 122003'][Math.floor(rnd() * 3)];
    else if (/city|\bplace\b|\bseat\b|courts? at/.test(k)) v = ['Bengaluru', 'Mumbai', 'Gurugram'][Math.floor(rnd() * 3)]; else if (/designation|job title|position|\brole\b/.test(k)) v = 'Senior Product Manager';
    else if (/trade ?mark|\bbrand\b|\bmark\b/.test(k) && !/regist/.test(k)) v = 'ZESTIFY'; else if (/regist|enrol|\bcin\b|gstin|\bpan\b|\bclass\b/.test(k)) v = 'KAR/1234/2019';
    else if (/employee|witness|signator|attorney|advocate|father|authori[sz]ed|grievance|contact person|donee|drawer|landlord|tenant|seller|buyer|purchaser/.test(k) && el.tagName !== 'TEXTAREA') v = WHO[(w++ + a.shift) % WHO.length];
    else if (/name|party|client|company|employer|consultant|principal|payee|sender|recipient|owner|holder|infringer|processor|controller|fiduciary|provider|supplier|customer|disclos/.test(k) && el.tagName !== 'TEXTAREA') v = CO[(c++ + a.shift) % CO.length];
    else v = TXT[Math.floor(rnd() * TXT.length)];
    if (/days|months|years/.test(k) && num && +(el.min || 1) <= 1 && rnd() < .2) v = '1';
    if (el.id === 'counselName' && rnd() < .4) v = '';
    if (el.tagName === 'TEXTAREA') { if (/facts|grounds/.test(el.id) && rnd() < .5) v = '1. ' + v + '.\n2. The invoice of 5 November 2026 is still open.'; else if (/addr/i.test(el.id) && rnd() < .5) v = v.replace(/, (?=[^,]*$)/, '\n'); if (rnd() < .4 && !/\.$/.test(v)) v += '.'; }
    el.value = v; fire(el); if (el.value.length > 3 && !/date|number/.test(el.type)) typed.push([L || el.id, el.value, el.id]); });
  const pick = {}, adv = document.getElementById('counselName'); if (adv) pick._adv = !!adv.value; document.querySelectorAll('select').forEach(s => { if (vis(s)) pick[s.id] = (s.options[s.selectedIndex] || {}).text; }); document.querySelectorAll('input[type=checkbox]').forEach(b => { if (vis(b)) pick[b.id || label(b)] = b.checked; });
  return {typed, pick}; }"""
def text(h):
    h = re.sub(r"[\r\n]+", " ", h)          # a line break in the source is only a space on paper
    h = re.sub(r"(?is)<(style|script|head)\b.*?</\1>", " ", h); h = re.sub(r"(?i)</(p|div|h\d|li|tr|td|th|br)>|<br\s*/?>", "\n", h); t = html.unescape(re.sub(r"(?s)<[^>]+>", "", h)); t = re.sub(r"[ \t\u00a0]+", " ", t); return re.sub(r"\s*\n\s*", "\n", t).strip()
BAD = [(r"\b(?:on|from|since|dated|until) \d{1,2}(?:st|nd|rd|th) day of", "the is missing before the date"), (r"\((?:s|es)\)(?= )", "(s) in the text"), (r"\bundefined\b|\bNaN\b|\[object|\bnull\b|\ufffd|\{\{|\}\}|\$\{", "code in the text"), (r"\[(?:insert|name|address|date|amount|\u2022|party)[^\]]*\]|_{3,}\s+shall\b", "a blank that was not filled"),
       (r"(?<![.\d])\.\.(?!\.)|,,|;;|\s,(?=\s)|\(\s*\)|,\s*\.(?!\d)|:\s*\.", "broken punctuation"), (r"\b(the|of|and|to|a|in|by|for|shall|is|be|that) \1\b", "a word twice"), (r"\u2014", "an em dash"), (r"\b(?:zero|0|1|one) \(?1?\)? ?(?:days|months|years)\b(?! or)|(?<![\d,.])1 (?:days|months|years)\b", "1 with a plural")]
INDIA = r"Indian Contract Act|Indian Stamp|Companies Act, 2013|Negotiable Instruments Act|Arbitration and Conciliation Act, 1996|Digital Personal Data Protection Act|Registration Act, 1908|Transfer of Property Act|Payment of Gratuity|Income[- ]tax Act|Trade Marks Act, 1999|Code on Wages"
fails, count = [], 0
def bad(who, what, more=""): fails.append(who); print("FAIL %s: %s %s" % (who, what, str(more)[:260]))
def read(who, t, info):
    t = t.replace("[Name], [Location], [Activity], [Transfer safeguard]", "")      # the sub-processor row of the DPA is filled by hand
    for rx, name in BAD:
        for m in list(re.finditer(rx, t, 0 if "em dash" in name or "code" in name else re.I))[:2]: bad(who, name, repr(t[max(0, m.start() - 60):m.end() + 40]))
    nums = [int(x) for x in re.findall(r"(?m)^(\d{1,2})\. ?[A-Z]", t)]
    if nums and not who.startswith("playbook"):
        gap = [x for x in range(1, max(nums) + 1) if x not in nums]
        if gap: bad(who, "clause numbers missing", gap)
        for m in re.finditer(r"\b[Cc]lauses? (\d{1,2})(?:\.\d+)?\b(?! of (?:the|that))", t):
            if int(m.group(1)) > max(nums): bad(who, "points to a clause that does not exist", t[max(0, m.start() - 50):m.end() + 20])
    mine = " ".join(x[1] for x in info["typed"])
    sent = [x.strip() for x in re.split(r"(?<=[.;])\s+|\n", t) if len(x.strip()) > 70]; twice = sorted({x for x in sent if sent.count(x) > 1 and x.rstrip(".;") not in mine})
    if twice and not who.startswith("playbook"): bad(who, "the same sentence twice", twice[0])
    for lab, val, fid in info["typed"]:
        if fid in ("facts", "grounds") and "\n" in val and not re.search(r"(?m)^2\. The invoice of 5 November", t): bad(who, "numbered points typed on two lines run into one", lab)
        if "ddr" in fid and "\n" in val:
            a, z = val.rstrip(".").split("\n"); m = re.search(re.escape(a[-12:]) + " " + re.escape(z[:12]), t)
            if m: bad(who, "an address on two lines is joined without a comma", t[max(0, m.start() - 30):m.end() + 20])
    if not info["pick"].get("_adv", True) and re.search(r"\bmy Client\b|Under instructions from|the Client\b", t): bad(who, "speaks of a client although no advocate sends it")
    if re.search(r"\d\. \(hereinafter|[a-z\d]\. \((?:the|hereinafter) ", t) and not re.search(r"\b(?:Co|Ltd|Inc)\. \((?:the|hereinafter) ", t): bad(who, "a full stop in the middle of a sentence", re.search(r".{50}[a-z\d]\. \((?:the|hereinafter) .{10}", t))
    if who.startswith("trademark") and (re.search(r"Without Prejudice \u00b7", t) or "without prejudice to all rights" not in t): bad(who, "no Without Prejudice heading, but the closing paragraph must reserve all rights (Arnav, 1 Jan 2027)")
    # A legal warning is also a demand letter meant to be relied on, so it must not be headed "Without Prejudice" either (Arnav, 1 Jan 2027; Mills & Reeve, "Ten myths about WP privilege", Myth 2).
    if who.startswith("legal-warning") and re.search(r"Without Prejudice", t): bad(who, "a legal warning is a demand letter and must not be headed Without Prejudice")
    # a complete letter/deed always ends with a closing or a signature block; a doc that is both short AND has lost that is a broken render (removing the "Without Prejudice" label trims a complete minimal warning just under the old 1500 floor)
    if len(t) < 1500 and not re.search(r"Yours faithfully|Yours sincerely|Signature|Signed (?:by|for)|IN WITNESS|Accepted (?:by|and)|Name & Signature|Witness \d", t): bad(who, "document is too short and has no closing", len(t))
    jur = str(info["pick"].get("jur", "India"))
    if not re.search("India", jur) and not who.startswith(("playbook", "section-138")):
        m = re.search(INDIA, t);  m and bad(who, "Indian law in a document for " + jur, t[max(0, m.start() - 80):m.end() + 40])
    for a, z in zip(*[re.findall(r"(?m)^ ?\(([a-z])\) ", t)[i:] for i in (0, 1)]):
        if ord(z) - ord(a) > 1: bad(who, "a list letter is missing", "(%s) then (%s)" % (a, z))
    if re.search(r"Sir ?/ ?Madam|Dear Sirs?\b", t) and "Yours sincerely" in t: bad(who, "Sir / Madam goes with Yours faithfully")
    low = re.sub(r"[\W_]+", " ", t).lower(); lost = [x[0] + " = " + x[1][:40] for x in info["typed"] if re.sub(r"[\W_]+", " ", x[1]).lower().strip() not in low]
    return lost
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-dev-shm-usage"]); c = b.new_context(viewport={"width": 1366, "height": 900}); c.route("**/*", router); c.add_init_script(SIGNED)
    losts = {}
    for g in GENS:
        for k in range(N):
            rn = random.Random("%s-%s-%s" % (SEED, g, k)); who = "%s #%d" % (g, k + 1); p = c.new_page(); err = []; p.on("pageerror", lambda e, err=err: err.append(str(e)[:160])); count += 1
            try:
                p.goto(BASE + "/%s.html" % g); p.wait_for_timeout(500); info = p.evaluate(FILL, {"rnd": [rn.random() for _ in range(400)], "co": CO, "who": WHO, "txt": TXT, "shift": rn.randrange(8)}); p.wait_for_timeout(350)
                h = p.evaluate("""() => { const d = document.querySelector('#doc, .doc, #preview, .paper, #out'); return d ? d.innerHTML : ''; }"""); t = text(h); lost = read(who, t, info)
                for x in lost: losts.setdefault(g, {}).setdefault(x.split(" = ")[0], []).append(k)
                open("%s/%s-%d.txt" % (OUT, g, k + 1), "w", encoding="utf-8").write("OPTIONS: %s\nTYPED: %s\nNOT FOUND IN THE DOCUMENT: %s\n\n%s\n" % (json.dumps(info["pick"], ensure_ascii=False), json.dumps(info["typed"], ensure_ascii=False), lost, t))
            except Exception as e: bad(who, "could not be made", str(e)[:200])
            if err: bad(who, "JavaScript error", err[:2])
            p.close()
    for g, x in losts.items():
        always = [f for f, ks in x.items() if len(ks) == N]
        if always: print("NOTE %s: typed but never in the document (check that this is on purpose): %s" % (g, always))
    # What a lawyer found when reading the letters (31 Dec 2026)
    READ = "() => { const c = document.getElementById('doc').cloneNode(true); c.querySelectorAll('br').forEach(b => b.replaceWith(' ')); return c.textContent; }"
    SET = "(o) => { for (const k in o) { const e = document.getElementById(k); if (e.type === 'checkbox') { if (e.checked !== o[k]) e.click(); } else { e.value = o[k]; ['input', 'change'].forEach(x => e.dispatchEvent(new Event(x, {bubbles: true}))); } } }"
    def make(g, o):
        global count
        p = c.new_page(); p.goto(BASE + "/%s.html" % g); p.wait_for_timeout(500); p.evaluate(SET, o); p.wait_for_timeout(200); count += 1; t = re.sub(r"\s+", " ", p.evaluate(READ)); w = p.evaluate("() => (document.getElementById('dateWarn') || {}).textContent || ''"); p.close(); return t, w
    if not os.environ.get("ONLY"):
        good = {"chequeDate": "2026-11-02", "depositDate": "2026-11-04", "returnDate": "2026-11-06", "dateSent": "2026-12-05"}
        t, w = make("section-138-notice", good); w and bad("section-138-notice", "warns about good dates (30th day)", w)
        if "cause of action has duly arisen" in t or "clause (c) of the proviso" not in t: bad("section-138-notice", "the cause of action arises only when the 15 days end unpaid")
        if re.search(r"proof of dispatch|within one month after", t): bad("section-138-notice", "advice for the sender is printed in the notice")
        for k, v, want in (("dateSent", "2026-12-06", "5 December 2026"), ("returnDate", "2026-11-03", "before the cheque was deposited"), ("depositDate", "2026-10-30", "before the cheque date"), ("dateSent", "2026-11-05", "before the return memo")):
            t, w = make("section-138-notice", dict(good, **{k: v})); (want in w) or bad("section-138-notice", "no warning for a wrong date: " + want, w); (w and w[:40] in t) and bad("section-138-notice", "the date warning is printed in the notice")
        for n in ("breach", "ip", "confidentiality", "payment", "harassment", "defamation", "trespass", "other"):
            t, w = make("legal-warning", {"nature": n, "fromName": "Kaveri Exports LLP"})
            if re.search(r"conduct to constitute the matter|constitute[^.]*\b(?:our|us)\b|instructed|on behalf of", t): bad("legal-warning", "a letter signed by the sender speaks for someone else", n)
        t, w = make("legal-warning", {"reserveRights": False}); ("rights and remedies" in t) and bad("legal-warning", "the reservation switch does nothing")
        for j in ("india", "germany"):
            t, w = make("trademark-cease-desist", {"jur": j}); re.search(r"registered Mark(?:, \(b\)[^.]*,)? and \(%s\)" % ("c" if j == "india" else "b"), t) or bad("trademark-cease-desist", "the list of wrongs has no and", j)
        t, w = make("saledeed", {"encum": False}); re.search("free from all encumbrances", t) and bad("saledeed", "says free from encumbrances although the box is not ticked")
        t, w = make("saledeed", {}); ("free from all encumbrances" in t and "This Agreement" not in t) or bad("saledeed", "encumbrance warranty missing, or a deed called an agreement")
        # 1 Jan 2027: a company does not "reside" and does not say "I"; a yearly increase in a tenancy of up to 12 months needs a renewal
        t, w = make("rent", {"llName": "Kaveri Exports LLP", "tnName": "Priya Nair", "termMonths": "11"})
        ("Kaveri Exports LLP, having its office at" in t and "Priya Nair, residing at" in t) or bad("rent", "a company resides at, or a person has an office")
        ("If this tenancy is renewed or continues beyond twelve (12) months, the rent shall increase" in t) or bad("rent", "a yearly increase that can never apply in an 11-month term")
        t, w = make("rent", {"termMonths": "36"}); ("without deduction. The rent shall increase by" in t) or bad("rent", "the yearly increase in a long lease changed")
        on = {"financial": True, "property": True, "legal": True}
        t, w = make("poa", dict(on, prinName="Kaveri Exports LLP", attName="Priya Nair", rel="finance manager"))
        m = re.search(r"\bI\b|\b(?:my|me)\b|residing at [^.]*\(the \W?Principal", t); m and bad("poa", "a company speaks as a person", t[max(0, m.start() - 60):m.end() + 40])
        ("its finance manager" in t and "By its authorised signatory" in t) or bad("poa", "the signature or relationship of a company")
        t, w = make("poa", dict(on, durable=True, prinName="Rohan Mehta", attName="Priya Nair", rel="sister", powers="to collect my parcels"))
        ("I, Rohan Mehta, residing at" in t and "my sister" in t and "binding on me as if done by me personally" in t and "subsequent incapacity" in t and "to collect my parcels" in t) or bad("poa", "the wording of a person changed")
        t, w = make("poa", dict(on, jur="india")); ("even a registered one, does not itself transfer title" in t) or bad("poa", "must say that a power of attorney does not transfer title (Suraj Lamp, Supreme Court, 2011, para 13)")
        t, w = make("saledeed", {"payStatus": "part"}); ("part of which the Seller has received and the balance of which is payable at registration, the Seller hereby sells" in t) or bad("saledeed", "the wording of a part payment")
        t, w = make("legal-notice", {"costsClause": True}); ("quantified at a reasonable" in t) and bad("legal-notice", "costs quantified at a reasonable amount")
    # Contract Risk Review
    p = c.new_page(); err = []; p.on("pageerror", lambda e: err.append(str(e)[:160])); score = {}
    for f, ty in (("msa_vendor", "msa"), ("msa_fair", "msa"), ("nda_us_oneway", "nda"), ("nda_fair_mutual", "nda"), ("emp_risky", "employment"), ("emp_fair", "employment"), ("x_warehousing_ae", "msa"), ("x_illustrator_us", "consultancy")):
        try:
            p.goto(BASE + "/redline.html"); p.wait_for_timeout(500); p.evaluate("(t) => pickType(t)", ty); p.evaluate("() => setMode('scanner')"); p.set_input_files("#fileInput", os.path.join(REPO, "_qa/redliner", f + ".txt")); p.wait_for_timeout(900); p.evaluate("() => runScan()"); p.wait_for_function("() => (S.scanFlags || []).length > 0", timeout=11000) if "fair" not in f else p.wait_for_timeout(9500)
            r = p.evaluate("""() => { const F = S.scanFlags || S.flags || []; return F.map(x => [x.sev || x.severity || '', x.title || x.name || x.id || '', (x.quote || x.text || x.match || '').toString().slice(0, 160)]); }"""); score[f] = r; count += 1
            open("%s/risk-review-%s.txt" % (OUT, f), "w", encoding="utf-8").write("\n".join(" | ".join(map(str, x)) for x in r))
        except Exception as e: bad("risk review " + f, "failed", str(e)[:200])
    for x, y in (("msa_vendor", "msa_fair"), ("nda_us_oneway", "nda_fair_mutual"), ("emp_risky", "emp_fair")):
        a, z = len(score.get(x, [])), len(score.get(y, [])); print("NOTE risk review: %s %d flags, %s %d flags" % (x, a, y, z)); (a > z) or bad("risk review", "the fair contract gets as many flags as the risky one", (x, a, y, z))
    # 1 Jan 2027: one point is shown once, and a storage contract needs no clause on who owns the work
    for f, want, never in (("x_warehousing_ae", "They can change the agreement alone|They can sell your goods", "No assignment restriction|amendments in writing|No IP ownership"), ("x_illustrator_us", "", "No IP assignment")):
        got = " | ".join(x[1] for x in score.get(f, []))
        for w in filter(None, want.split("|")): (w in got) or bad("risk review " + f, "missed: " + w, got)
        for w in never.split("|"): (w in got) and bad("risk review " + f, "false alarm or said twice: " + w, got)
    if err: bad("risk review", "JavaScript error", err[:2])
    b.close()
print("TOOLS: %s (seed %d, %d documents, texts in %s)" % ("ALL PASSED" if not fails else "%d FAILED" % len(fails), SEED, count, OUT)); sys.exit(1 if fails else 0)
