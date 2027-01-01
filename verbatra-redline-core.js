/* Verbatra Contract Negotiator and Redliner: the engine that decides WHAT to change. The Word file itself is edited by verbatra-docx-engine.js.
   No AI and no server: fixed rules (verbatra-redline-rules.js) read each sentence and make the smallest change that fixes the risk.

   VBRedline.detect(paragraphs)            -> { type, terms:[...], roles:{recv,disc,buy,sell}, india, scores }
   VBRedline.analyze(paragraphs, options)  -> { changes, edits, clauses, note }
     options: { type, role (see types in verbatra-redline-types.js), me:['Recipient'], them:['Discloser'], level:1|2|3, country:'india', industry:'finance',
                nums:{ years, capMonths, capAmount, payDays, pricePct }, law:'keep'|'mine' (ask for the law of `country`), city:'', skip:{changeId:true}, say:{changeId:'own comment'} }

   A rule: { id, on:['nda:recv'], sev, tier, title, hit, ok, doc, sub, add, to, del, risk, say, note }
     hit / ok  regular expressions tested on a sentence in which the two sides are written as @me and @them
     sub       small edits on the real text, tried first;  add  a sentence added after it;  to  a full replacement;  del  delete it
     risk      why it matters, for the user (never goes into the file);  say  the comment the other side reads
     miss      the rule adds a clause that the contract does not have
     fix       for a long clause: one tracked sentence at its end ("Despite the rest of this clause, ..."); made from `to` when missing
     cite      which note of the country to add to the comment;  fall  private advice if the other side refuses
   House rule (Arnav, 31 Dec 2026): NO COMMENT WITHOUT A REDLINE. A long or list-style sentence is never replaced whole: the one item that
   matters is struck out, or a limiting sentence is added. What cannot be redlined is shown on the page as "read it yourself" and stays out of the file.
   In a sentence with a list, (i) ... (ii) ..., each item is tested on its own, so words from two items never add up to a risk.
   QC: _qa/qc_redliner.js */
(function (root) {
  'use strict';
  var node = typeof module !== 'undefined' && module.exports;
  var RULES = function () { return node ? require('./verbatra-redline-rules.js') : root.VBRedlineRules; };
  var ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
  var TENS = ',,twenty,thirty,forty,fifty,sixty,seventy,eighty,ninety'.split(',');
  function words(n) {
    if (n < 20) return ONES[n]; if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');
    if (n < 1000) return ONES[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + words(n % 100) : ''); return String(n);
  }
  function num(n) { return words(n) + ' (' + n + ')'; }
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function plain(s) { return s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\u00a0/g, ' '); }
  function money(n, cur) { var s = String(Math.round(n)), t = s.slice(-3), h = s.slice(0, -3); if (cur && cur !== 'INR') return cur + ' ' + s.replace(/\B(?=(\d{3})+$)/g, ','); return 'INR ' + (h ? h.replace(/\B(?=(\d\d)+(?!\d))/g, ',') + ',' : '') + t; }

  /* ---------- sentences ---------- */
  var ABBR = /(?:\b(?:no|nos|rs|ltd|pvt|inc|co|corp|llp|art|sec|cl|vs|v|mr|ms|mrs|dr|etc|st|viz)|\b(?:i\.e|e\.g|a\.k\.a)|\b[A-Z]|^\s*\(?[\divxlc]+\)?|^\s*\(?[a-z]\)?)\.$/i;
  function sentences(t) {
    var out = [], from = 0, re = /[.?!]["\u201D\u2019')]*(\s+)(?=["\u201C(\u2018']*[A-Z0-9(])/g, m;
    while ((m = re.exec(t))) {
      var end = m.index + m[0].length - m[1].length, s = t.slice(from, end);
      if (m[0].charAt(0) === '.' && ABBR.test(t.slice(from, m.index + 1))) continue;
      out.push({ src: s, cur: s, sep: m[1], add: [] }); from = m.index + m[0].length;
    }
    if (from < t.length) out.push({ src: t.slice(from), cur: t.slice(from), sep: '', add: [] });
    return out;
  }

  /* ---------- the parties and the type ---------- */
  var NOTPARTY = /^(?:th(?:is|e|ese|at)\b.*|agreement|contract|deed|lease|part(?:y|ies)|either party|each party|neither party|both parties|purpose|effective date|commencement date|services?|saas services|software|documentation|confidential information|information|data|customer data|content|fees?|rent|term|initial term|sow|statement of work|nda|msa|deliverables?|work product|project|products?|goods|orders?|purchase order|territory|premises|property|loan|interest|principal amount|security deposit|deposit|salary|schedule|annexure|exhibit|act|law|affiliates?|end users?|notice|intellectual property(?: rights)?|if|in|all|any|no|such|payment|title|risk|nothing|there|it|we|you|he|she|.*\b(?:agreement|contract|deed|form|terms|policy|date|period|services|data|content|information|rights|fees|law|works?|documents?|exhibit|schedule))$/i;
  function terms(paras, lex) {
    var seen = {}, list = [], add = function (k) { k = k.trim().replace(/^the /i, ''); if (!NOTPARTY.test(k) && !seen[k.toLowerCase()]) { seen[k.toLowerCase()] = 1; list.push(k); } }, re = /(?:\(|hereinafter|referred to as|called)[^()"\u201C\u201D]{0,60}["\u201C]([A-Z][A-Za-z0-9&.\- ]{1,40})["\u201D]/g;
    paras.slice(0, 40).forEach(function (p) {
      var m; re.lastIndex = 0; while ((m = re.exec(p.text))) add(m[1]);
      re.lastIndex = 0; var r2 = /["\u201C](?:the )?([A-Z][A-Za-z&.\- ]{1,40})["\u201D]/g;    // (the "Customer" or "Kelvora")
      if (/\(.*["\u201C]/.test(p.text)) while ((m = r2.exec(p.text))) if (Object.keys(lex).some(function (r) { return lex[r].test(m[1].trim()); })) add(m[1]);
    });
    return list;
  }
  var MAKER = /^(?:artist|illustrator|writer|translator|composer|performer|photographer|videographer|designer|freelancer|contractor|consultant)$/i, HOUSE = /^(?:studio|agency|producer|publisher|organi[sz]er)$/i;
  /* A contract can name a law that is not in our list ("the laws of the State of Oregon"). Then no law of the user's country is cited. */
  function otherLaw(text) { var m = /\b(?:govern(?:ed|ing)|construed)\b[^.]{0,90}?\blaws? of ((?:the )?(?:(?:State|Province|Commonwealth|Republic|Kingdom|Canton|Emirate|Grand Duchy) of )?(?!(?:State|Province|Country|Territory|Land|Parties|Party|Court|Jurisdiction)\b)[A-Z][a-z]+(?: [A-Z][a-z]+)*)/.exec(text) || /\bgoverned by ((?!Applicable|Mandatory|Local|The)[A-Z][a-z]+) law\b/.exec(text); return m ? m[1] : ''; }
  function detect(paras) {
    var R = RULES(), LEX = R.lex, T = R.types, filled = paras.filter(function (p) { return p.text.trim(); });
    var all = plain(paras.map(function (p) { return p.text; }).join('\n')), top = plain(filled.slice(0, 3).map(function (p) { return p.text.slice(0, 160); }).join('\n')), head = plain(filled.slice(0, 12).map(function (p) { return p.text; }).join('\n'));
    function n(re) { return (all.match(re) || []).length; }
    var len = Math.max(1, all.length / 4000), s = {};
    Object.keys(T).forEach(function (k) { if (k !== 'any') s[k] = 16 * T[k].title.test(top) + 5 * T[k].title.test(head) + Math.min(10, n(T[k].vocab) * T[k].w / len); });
    if (s.saas > 14 && s.msa > 14 && n(/\bsoftware\b|\bsaas\b|subscription|end users?/gi) / len < 4) s.saas -= 10;
    var type = Object.keys(s).sort(function (a, b) { return s[b] - s[a]; })[0], found = terms(paras, LEX), roles = {};
    /* an unusual title: the names of the two sides say what kind of contract it is */
    var named = function (re) { return found.some(function (t) { return re.test(t); }); };
    if (s[type] < 6 && !/\bshares\b|immovable|real estate|\bland\b/i.test(head)) { if (named(/^seller$/i) && named(/^(?:buyer|purchaser)$/i)) { type = 'supply'; s.supply += 6; } else if (named(/^(?:client|customer)$/i) && found.some(function (t) { return LEX.sell.test(t) && !/^(?:seller|licensor|manufacturer|supplier)$/i.test(t); })) { type = 'msa'; s.msa += 6; } }
    /* goods that are only stored or carried are not bought: no seller and no buyer, but a depositor or shipper */
    if (type === 'supply' && s.supply < 16 && named(/^(?:depositor|shipper)$/i) && !named(/^(?:seller|supplier|vendor|buyer|purchaser)$/i)) { type = 'msa'; s.msa = Math.max(s.msa, 6); }
    var sure = s[type] >= 6;
    if (!sure) type = 'any';
    /* the names that act in the contract: "X shall", "X may" */
    var acts = {}, m, ra = /(?:^|[\s(])(?:[Tt]he )?([A-Z][a-z]+(?: [A-Z][a-z]+)?) (?:shall|will|agrees|may|must|undertakes)\b/g; while ((m = ra.exec(all))) if (!NOTPARTY.test(m[1])) acts[m[1]] = (acts[m[1]] || 0) + 1;
    var active = Object.keys(acts).filter(function (k) { return acts[k] > 1; }).sort(function (a, b) { return acts[b] - acts[a]; });
    Object.keys(LEX).forEach(function (r) {
      found.concat(active).forEach(function (t) { if (!roles[r] && LEX[r].test(t)) roles[r] = t; });
      if (!roles[r]) { var guess = { recv: ['Receiving Party', 'Recipient'], disc: ['Disclosing Party', 'Discloser'], buy: ['Customer', 'Client', 'Buyer', 'Subscriber', 'Licensee'], sell: ['Service Provider', 'Provider', 'Supplier', 'Vendor', 'Contractor', 'Consultant', 'Licensor', 'Seller'], ee: ['Employee'], er: ['Employer', 'Company'], ten: ['Tenant', 'Lessee', 'Licensee'], own: ['Landlord', 'Lessor', 'Licensor', 'Owner'], bor: ['Borrower'], len: ['Lender'], dist: ['Distributor', 'Reseller', 'Dealer', 'Agent', 'Franchisee'], prin: ['Principal', 'Company', 'Supplier', 'Franchisor'] }[r];
        guess.some(function (g) { if (n(new RegExp('\\b' + g + '\\b', 'g')) > 2) { roles[r] = g; return true; } return false; }); }
    });
    var pool = found.concat(active).filter(function (t, i, a) { return a.indexOf(t) === i; });
    function lead(t) { var x = '(?:' + esc(t) + '|' + esc(t.toUpperCase()) + ')', M = ' (?:shall|will|must|agrees to|undertakes to) (?:also |promptly |only )?', c = function (q) { return n(new RegExp('\\b' + x + q, 'g')); };
      return 3 * c(M + '(?:pay|repay|reimburse|buy|purchase)\\b') - 2 * c(M + '(?:provide|perform|deliver|supply|render|maintain the|host|build|develop|invoice|lend)\\b') - 2 * c('(?: represents and)? (?:warrants|grants|retains|provides|licen[cs]es|supplies|lends|lets|invoices)\\b') - 3 * c(' (?:may|can) (?:increase|suspend|invoice|modify)\\b') + n(new RegExp('\\b(?:to|for) (?:the )?' + x + '\\b', 'g')) / 50; }
    var PAIRS = [['buy', 'sell'], ['ten', 'own'], ['bor', 'len'], ['dist', 'prin'], ['er', 'ee']], brands = found.filter(function (t) { return !Object.keys(LEX).some(function (r) { return LEX[r].test(t); }) && n(new RegExp('\\b' + esc(t) + '\\b', 'gi')) > 3; }).slice(0, 2);
    if (brands.length === 2 && type !== 'any' && type !== 'nda') { brands.sort(function (a, b) { return lead(b) - lead(a); }); PAIRS.forEach(function (y) { if (T[type].sides.some(function (x) { return x[0] === y[0]; }) && !roles[y[0]] && !roles[y[1]] && lead(brands[0]) !== lead(brands[1])) { roles[y[0]] = brands[0]; roles[y[1]] = brands[1]; } }); }
    Object.keys(T).forEach(function (k) { if (k === 'any') return; var a = T[k].sides[0][0], b = T[k].sides[1][0]; if (k !== type) return; [[a, b], [b, a]].forEach(function (y) {
      if (roles[y[0]] === roles[y[1]]) delete roles[y[0]]; if (roles[y[1]] && !roles[y[0]]) roles[y[0]] = pool.filter(function (t) { return t !== roles[y[1]]; })[0]; }); });
    /* a studio or an agency that hires an artist is the customer, although it is a provider in other contracts */
    if (!found.some(function (t) { return LEX.buy.test(t); })) { var maker = found.filter(function (t) { return MAKER.test(t); })[0], house = found.filter(function (t) { return HOUSE.test(t); })[0]; if (maker && house) { roles.sell = maker; roles.buy = house; } }
    var two = found.length > 1 ? found : pool; roles.a = two[0]; roles.b = two.filter(function (t) { return t !== two[0]; })[0];
    if (type === 'emp' && !roles.ee && n(/\byou\b/gi) > 5) roles.ee = 'you';
    var country = countryOf(all, R);
    return { type: type, sure: sure, scores: s, terms: found, roles: roles, country: country, otherLaw: country ? '' : otherLaw(all), india: country === 'india' || (!country && !otherLaw(all) && /\bindian?\b|\bINR\b|\bRs\.?\s?\d|\u20B9|private limited|pvt\.? ltd/i.test(all)), mutual: /mutual|each party may disclose|either party may disclose|both parties (?:may|will) disclose/i.test(head) };
  }
  function countryOf(text, R) { return Object.keys(R.countries).filter(function (k) { return R.countries[k].re.test(text); })[0] || ''; }

  /* ---------- clauses ---------- */
  var PRE = /^\s*(?:(?:clause|article|section)\s+(?:\d{1,2}|[IVX]{1,5})\s*[-\u2013\u2014:.]\s*(?=[A-Z])|(?:(?:clause|article|section)\s+)?(?:\d{1,2}(?:\.\d{1,2}){0,3}[.)]?|\(?(?:[a-z]|[ivx]{1,5})[.)]|[A-Z][.)])\s+)/i;
  function split(p) { var m = PRE.exec(p.text), pre = m && m[0].length < p.text.length && !/^\s*[A-Za-z]\s/.test(m[0]) ? m[0] : ''; return { pre: pre, body: p.text.slice(pre.length) }; }
  function structure(paras) {
    var cl = [], cur = null, started = false, units = paras.map(function (p) {
      var s = split(p), b = s.body.trim(), u = { p: p.i, pre: s.pre, body: s.body, num: p.num, style: p.style, inTable: p.inTable };
      u.heading = !!b && b.length < 90 && !/^(?:now,? therefore|whereas|between|and|by and between)\b/i.test(b) && (/^heading/i.test(p.style || '') || (b.split(/\s+/).length <= 9 && !/[.;,:]$/.test(b) || (b.split(/\s+/).length <= 7 && /^[^.;,]+[.:]$/.test(b))) && /^[A-Z]/.test(b) && (p.num || s.pre || b === b.toUpperCase() || /^heading/i.test(p.style || '')) && !/\b(?:shall|will|may|must|is|are)\b/.test(b));
      u.sub = /^\s*\(?(?:[a-z]|[ivx]{1,5})[.)]/.test(s.pre) || /^[a-z(]/.test(b);
      var t = /^["\u201C]?([A-Z][^.:;"\u201C\u201D]{2,70})([.:])\s+(?=["\u201C(]?[A-Z(])/.exec(u.body);
      u.title = !u.heading && t && t[1].split(/\s+/).length <= 9 && !/\b(?:shall|will|may|must|is|are|hereby)\b/.test(t[1]) ? t[1] : '';
      return u;
    });
    var bare = units.filter(function (u, i) { var b = u.body.trim(), nx = units.slice(i + 1).filter(function (x) { return x.body.trim(); })[0]; u.bare = i > 0 && !u.heading && !u.num && !u.pre && !u.inTable && /^[A-Z][^.;:,]{2,60}$/.test(b) && b.split(/\s+/).length <= 7 && !/\b(?:shall|will|may|must|is|are)\b/.test(b) && nx && nx.body.length > 60; return u.bare; });
    if (bare.length > 2) bare.forEach(function (u) { u.heading = true; });
    units.forEach(function (u) {
      if (!u.body.trim()) return;
      if (u.heading || (u.title && !u.sub) || (/^\s*\d{1,2}[.)]\s/.test(u.pre) && !u.sub) || (cur && /^\s*\d{1,2}\.\d{1,2}/.test(u.pre) && cur === cl[0]) || (u.num && !u.sub && !(cur && cur.head !== null && !cur.doc))) { cur = { title: u.heading ? u.body.trim().replace(/[.:]$/, '') : u.title, head: u.heading ? u.p : null, units: [] }; if (u.heading && !cl.length && !u.pre && !u.num) cur.doc = true;      // the title of the document
        cl.push(cur); started = true; if (u.heading) return; }
      if (!cur) { cur = { title: '', head: null, units: [], intro: !started }; cl.push(cur); }
      cur.units.push(u);
    });
    var one = units.filter(function (u) { return u.body.trim(); })[0]; if (cl.length > 2 && one && cl[0].head === one.p && !one.pre && !one.num) cl[0].intro = true;      // the title of the document and the parties
    if (cl.length > 1 && /(?:agreement|deed|undertaking|contract)$/i.test(cl[0].title) && !/this|entire/i.test(cl[0].title)) cl[0].intro = true;
    return { units: units, clauses: cl.filter(function (c) { return c.units.length; }) };
  }

  /* ---------- main ---------- */
  function analyze(paras, o) {
    var R = RULES(), key = o.type + ':' + o.role, skip = o.skip || {}, fired = {}, level = o.level || 2, st = structure(paras);
    var full = plain(paras.map(function (p) { return p.text; }).join('\n'));
    function side(list) {
      var ts = list.filter(Boolean).slice().sort(function (a, b) { return b.length - a.length; }), alt = ts.map(function (t) { return esc(t) + '|' + esc(t.toUpperCase()) + (t === 'you' ? '|You' : ''); }).join('|');
      var the = ts.length && list[0] !== 'you' && (full.match(new RegExp('\\bthe ' + esc(list[0]) + '\\b', 'gi')) || []).length * 2 > (full.match(new RegExp('\\b' + esc(list[0]) + '\\b', 'g')) || []).length;
      return { re: '(?:[Tt]he |THE )?(?:' + alt + ')', name: (the ? 'the ' : '') + list[0], bare: list[0] };
    }
    var me = side(o.me), them = side(o.them), reMe = new RegExp('\\b' + me.re + '\\b(?!["\\u201D])', 'g'), reThem = new RegExp('\\b' + them.re + '\\b(?!["\\u201D])', 'g');
    function norm(t) { return plain(t).replace(reThem, '@them').replace(reMe, '@me')
      .replace(/,?\s*(?:but )?(?:without|not) limit(?:ation|ed) ?(?:to\b)?/gi, function (x) { return /limitation|limited to/i.test(x) && /without limitation|but not limited to/i.test(x) ? '' : x; }).replace(/\b(?:end|cancel) (?=(?:this|these|the) (?:agreement|contract|terms|deed|engagement|commission|arrangement)\b)/gi, 'terminate ').replace(/\b(Rs|No|Ltd|Pvt|Inc|Co)\./g, '$1').replace(/\b(clause|section|article)s? \d+(?:\.\d+)+/gi, '$1 N')      // rules read up to the next full stop, so other full stops go
      .replace(/\b(?:shall|will|is|are) not (?:be )?(?:entitled|authori[sz]ed|permitted|allowed) to\b|\bha(?:s|ve) no right to\b|\bshall have no right to\b/gi, 'may not')
      .replace(/\b(?:(?:shall|will) be|is|are) (?:entitled|authori[sz]ed|permitted|free|at liberty) to\b|\b(?:(?:shall|will) have|has|have|reserves?) the (?:sole |absolute |exclusive )?right to\b|\bmay (?:freely|also|at its (?:sole |absolute )?(?:discretion|option),?)(?= )/gi, 'may'); }
    var END = /^(?:accepted and agreed|agreed and accepted|in witness|as witness|signed (?:by|for|and|in)|signature (?:page|block)|signatures?:?$|for and on behalf|for [^.,]{3,70}(?:limited|ltd\.?|llp|inc\.?|llc|corp\.?|plc|gmbh)$|authori[sz]ed signator|please sign|kindly sign|yours (?:sincerely|faithfully|truly)|sincerely|witness(?:es)?(?: \d)?\s*:?$|executed (?:by|as|on)|the parties have (?:signed|executed))/i, ATTACH = /^(?:exhibit|annex(?:ure)?|appendix|attachment|schedule|order form)\b[\s\-\u2013:.]*(?:[A-Z0-9]{1,4}\b.*)?$/i;
    /* Signatures, exhibits and order forms come after the body. A new clause never goes there. */
    var body = 0, stop = false;
    st.clauses.forEach(function (c) {
      var h = c.head !== null ? c.title : '';
      if (body > 2 && (END.test(h) || (ATTACH.test(h) && !/^schedules?$/i.test(h)))) stop = true;
      c.units.forEach(function (u) { var b = u.body.trim(); if (body > 2 && (END.test(b) && b.length < 400 || ATTACH.test(b) && b.length < 60 || /^(?:signature|signed|print name|name|by|designation|title|date(?: \([^)]*\))?)\s*:/i.test(b) && b.length < 90)) stop = true; u.out = stop; if (!stop && !c.intro) body++; });
    });
    var N = norm(st.units.filter(function (u) { return !u.out; }).map(function (u) { return u.pre + u.body; }).join('\n')), n = o.nums || {};
    var D = { n: N, ends: !/terminat/i.test(full), has: function (re) { return re.test(N); }, level: level, role: o.role, law: o.law, city: (o.city || '').trim(),
      industry: o.industry || '' };
    /* The law that will govern: what the contract says, or the user's own country if the contract is silent or the user asks for it. */
    var own = o.law === 'india' ? 'india' : o.country || '', named = countryOf(full, R), mine = (o.law === 'mine' || o.law === 'india') && own;
    D.foreign = !!mine && named !== own; D.country = mine ? own : named || (otherLaw(full) ? '' : own); D.india = D.country === 'india'; D.own = own;
    var land = R.countries[D.country], WD = R.words[o.type] || [];
    var V = { years: n.years || [0, 5, 3, 2][level], capMonths: n.capMonths || 12, payDays: n.payDays || (o.role === 'sell' ? 30 : 30), pricePct: n.pricePct || (o.type === 'lease' ? 10 : 5) };
    if (o.role === 'disc') V.years = n.years || [0, 2, 3, 5][level];
    D.v = V; D.capAmount = n.capAmount || 0;
    var ME = me.name, TH = them.name, self = 'Agreement', most = 0, own2 = {}; (full.match(/\b[Tt]his (?:[A-Z][A-Za-z]+ ){0,2}(?:Agreement|Deed|Lease|Contract|Letter|Licen[cs]e|MSA|NDA|DPA)\b(?! (?:is |was |has been )?(?:made|entered|executed|dated|\())/g) || []).forEach(function (x) { x = x.slice(5); own2[x] = (own2[x] || 0) + 1; if (own2[x] > most) { most = own2[x]; self = x; } });
    var small = !/\bthese Terms\b/.test(full) && (full.match(/\bthese terms\b/gi) || []).length > 2 && !/\bthis agreement\b/i.test(full), theseTerms = small || self === 'Agreement' && !(most > 1) && (full.match(/\b[Tt]hese Terms\b/g) || []).length > 2;
    function fill(t, sent) {
      if (typeof t === 'function') t = t(D, sent); if (!t) return '';
      WD.forEach(function (w) { t = t.replace(w[0], w[1]); });
      if (self !== 'Agreement') t = t.replace(/\bthis Agreement\b/g, 'this ' + self).replace(/\bThis Agreement\b/g, 'This ' + self);
      if (theseTerms) t = t.replace(/\bthis Agreement ends\b/g, 'these Terms end').replace(/\bthis Agreement\b/g, 'these Terms').replace(/\bThis Agreement (is|does)\b/g, function (_, v) { return 'These Terms ' + (v === 'is' ? 'are' : 'do'); }).replace(/\bThis Agreement\b/g, 'These Terms');
      if (small) t = t.replace(/\bthese Terms\b/g, 'these terms').replace(/\bThese Terms\b/g, 'These terms');
      var ld = R.countries[D.country] || {};
      t = t.replace(/\{law\}/g, ld.law || '').replace(/\{courts\}/g, D.city && D.country === D.own ? 'the courts at ' + D.city : ld.courts || '');
      return t.replace(/\{Me\}/g, cap(ME)).replace(/\{Them\}/g, cap(TH)).replace(/\{me\}/g, ME).replace(/\{them\}/g, TH).replace(/s's\b/g, "s'").replace(/\byou's\b/g, 'your').replace(/\bYou's\b/g, 'Your').replace(/\bthe (written |prior written )?consent of you\b/g, function (_, w) { return 'your ' + (w || '') + 'consent'; }).replace(/\b([Yy]ou) (resign|creat|leav|miss|agree|accept|need|owe|start|carr|cause|find|receive|keep|work)(e?s)\b/g, function (_, y, v, e) { return y + ' ' + v + (/^(?:creat|leav)$/.test(v) ? 'e' : ''); }).replace(/\b([Yy]ou) is\b/g, '$1 are').replace(/\b([Yy]ou) has\b/g, '$1 have').replace(/\b([Yy]ou) does\b/g, '$1 do')
        .replace(/\{years\}/g, num(V.years) + ' year' + (V.years > 1 ? 's' : '')).replace(/\{yrs\}/g, V.years + ' year' + (V.years > 1 ? 's' : ''))
        .replace(/\{capMonths\}/g, num(V.capMonths)).replace(/\{capM\}/g, V.capMonths).replace(/\{payDays\}/g, num(V.payDays)).replace(/\{payD\}/g, V.payDays).replace(/\{pct\}/g, V.pricePct + '%')
        .replace(/\{amt\}/g, n.capAmount ? money(n.capAmount, (R.countries[D.own] || land || {}).cur) : '').replace(/\{city\}/g, D.city);
    }
    function real(re) { return new RegExp(re.source.replace(/@me/g, me.re).replace(/@them/g, them.re), re.flags); }
    var curly = /[\u2019\u201C]/.test(paras.map(function (p) { return p.text; }).join(''));
    function quotes(t) { return curly ? t.replace(/(^|[\s(\[])"/g, '$1\u201C').replace(/"/g, '\u201D').replace(/(\w)'/g, '$1\u2019') : t; }

    var changes = [], payer = 0;
    if (o.type === 'any') { payer = (N.match(/@me (?:shall|will|must|agrees to) (?:pay|reimburse)\b/g) || []).length - (N.match(/@them (?:shall|will|must|agrees to) (?:pay|reimburse)\b/g) || []).length; if (R.lex.sell.test(me.bare) && !R.lex.sell.test(them.bare)) payer = -1; if (R.lex.sell.test(them.bare) && !R.lex.sell.test(me.bare)) payer = 1; }
    var rules = R.rules.filter(function (r) { if (r.on.indexOf(key) < 0) return false; if (!payer) return true; var b = r.on.indexOf('msa:buy') >= 0, l = r.on.indexOf('msa:sell') >= 0; return b === l || (payer > 0 ? b : l); }), count = {};
    function comment(r, kind) {       // position first, then what we did: ready for the other side
      var did = kind === 'over' ? 'We have kept your clause and added one sentence that says this.'
        : kind === 'delete' || kind === 'deleteClause' ? r.pos[2] || (r.del ? r.pos[1] : 'We have deleted this sentence because our change in this clause already covers it.') : r.pos[1];
      var note = r.cite && !D.india && land && land.cite[r.cite] || ''; if (D.india && r.cite === 'fin') note = land.cite.fin;
      if (kind === 'over' && o.type === 'emp' && o.role === 'ee') did = 'I have kept the clause and added one sentence that says this.'; else if (o.type === 'emp' && o.role === 'ee') did = fill(did).replace(/^We have/, 'I have');
      var why = fill(r.pos[0]); if (o.type === 'emp' && o.role === 'ee') why = why.replace(/\bWe require\b/g, 'I ask for').replace(/\bWe sign\b/g, 'I sign').replace(/\bOur standard position is\b/g, 'I ask for').replace(/\bWe /g, 'I ');
      return why + ' ' + (note ? note + ' ' : '') + fill(did);
    }
    function record(r, where, kind, before, after) {
      var id = r.id + ':' + (where.p !== undefined ? where.p : 'new') + (count[r.id + where.p] = (count[r.id + where.p] || 0) + 1);
      var c = { id: id, rule: r.id, sev: typeof r.sev === 'function' ? r.sev(D) : r.sev, title: r.title, p: where.p, kind: kind, before: before, after: after, risk: fill(r.risk), brief: quotes(fill(r.say)), say: (o.say && o.say[id] !== undefined) ? o.say[id] : quotes(comment(r, kind)), note: fill(r.note), fall: fill(r.fall) };
      c.tier = kind === 'over' && r.tier !== 'lawyer' ? 'check' : (r.tier || (c.sev === 'critical' ? 'check' : 'ok'));
      c.held = c.sev === 'medium' && level === 1 ? 'level' : c.sev === 'low' && level < 3 ? 'level' : '';
      c.off = !!c.held !== !!skip[id];      // skip flips the default, so the user can also switch a held change on
      changes.push(c); return c;
    }

    var ITEM = /(^|[\s,;:])(\((?:[ivx]{1,5}|[a-z]|\d{1,2})\))\s/g;
    function items(t) {        // a list inside one sentence: "shall not: (i) copy ..., (ii) resell ..."
      var at = [], m; ITEM.lastIndex = 0; while ((m = ITEM.exec(t))) { at.push(m.index + m[1].length); ITEM.lastIndex = m.index + m[0].length - 1; }
      if (at.length < 2) return null;
      return { intro: norm(t.slice(0, at[0])).replace(/:\s*$/, ' '), list: at.map(function (a, k) { return { from: a, to: k + 1 < at.length ? at[k + 1] : t.length }; }) };
    }
    function despite(r, t) {   // the one sentence that limits a long clause
      var x = fill(r.fix || r.to, t); if (!x) return '';
      var w = /^[A-Za-z']+/.exec(x), keep = w && [me.bare, them.bare].some(function (b) { return x.indexOf(b) === 0; }); return 'Despite the rest of this clause, ' + (keep ? x : x.charAt(0).toLowerCase() + x.slice(1));
    }
    function listEnd(c, k) {   // the last item of the list that this paragraph opens or belongs to
      var u = c.units, j = k; if (u[k].sub) { while (j + 1 < u.length && u[j + 1].sub) j++; return u[j]; }
      while (j + 1 < u.length && (u[j + 1].sub || (u[j + 1].num && !/^[A-Z][^.]*\b(?:shall|will|may)\b/.test(u[j + 1].body)))) j++; return u[j === k ? u.length - 1 : j];
    }

    st.clauses.forEach(function (c) { c.units.forEach(function (u) { u.say = []; u.drop = false; u.tail = []; }); });
    st.clauses.forEach(function (c) {
      c.full = norm(c.units.map(function (u) { return u.body; }).join('\n')); c.changes = []; c.said = {};
      var intro = '';
      c.units.forEach(function (u, ku) {
        u.s = sentences(u.body);
        if (u.title && u.s[0] && u.s[0].src.charAt(u.title.length + (/^["\u201C]/.test(u.s[0].src) ? 1 : 0)) === ':') { var f0 = u.s[0].src, cut = /^[^:]*:\s*/.exec(f0)[0]; u.s[0].src = u.s[0].cur = f0.slice(cut.length); u.s.unshift({ src: cut.trim(), cur: cut.trim(), sep: cut.slice(cut.trim().length), add: [], locked: true }); }
        var own = norm(u.body), ctx = u.sub && intro ? intro + ' ' : '';
        if (/:\s*$/.test(own)) intro = own.replace(/:\s*$/, '').replace(/ not to$/, ' not'); else if (!u.sub) intro = '';
        u.s.forEach(function (s, k) {
          if (o.type !== 'nda' && /^["\u201C][^"\u201C\u201D]{2,60}["\u201D] (?:shall )?(?:means?|includes?|refers? to)\b/.test(s.src)) return;
          if (c.intro || /^["\u201C]?[A-Z][^.]{0,70}\.$/.test(s.src) && k === 0 && u.title) return;
          rules.forEach(function (r) {
            if (!r.hit || s.locked || (r.once && fired[r.id])) return;
            var t = norm(s.cur); if (r.where && !r.where.test(c.title + ' ' + (u.title || '') + ' ' + c.full)) return;
            if (r.doc && !r.doc(D, c)) return;
            var hit = r.hit.test(t), viaIntro = false, li = hit && items(s.cur), item = null;
            if (!hit && ctx && r.hit.test(ctx + t) && !r.hit.test(ctx)) hit = viaIntro = true;
            if (li && !r.hit.test(li.intro)) {       // the risk must sit in one item, not be put together from several
              li.list.some(function (x) { var y = li.intro + norm(s.cur.slice(x.from, x.to)); if (r.hit.test(y) && !(r.ok && r.ok.test(y))) { item = x; return true; } return false; });
              if (!item) return;
            }
            if (!hit || (r.ok && r.ok.test(viaIntro ? ctx + t : t)) || (r.okAll && r.okAll.test(c.full))) return;
            if (r.when && !r.when(viaIntro ? ctx + t : item ? li.intro + norm(s.cur.slice(item.from, item.to)) : t, D, c)) return;
            var listy = /:\s*$/.test(s.src), big = !!li || s.src.length > 480 || (s.src.match(/;/g) || []).length > 1, next = s.cur, kind = '', target = u, lock = false;
            (r.sub || []).forEach(function (x) {
              if (x[2] && !x[2](t, D)) return;
              var rep = fill(x[1], t), y = next.replace(real(x[0]), function (m0) { var a = arguments, z = rep.replace(/\$(\d)/g, function (_, i) { return a[i] || ''; }); return /^[A-Z]/.test(m0) && /^[a-z]/.test(z) && m0 && next.indexOf(m0) === 0 ? cap(z) : z; });
              next = y;
            });
            if (next !== s.cur) { next = next.replace(/ {2,}/g, ' ').replace(/ +([,.;])/g, '$1').replace(/,\s*,/g, ',').replace(/,\./g, '.').trim(); if (/^[A-Z]/.test(s.cur)) next = cap(next); }
            var nn = (viaIntro ? ctx : '') + norm(next), left = next !== s.cur && (r.still ? r.still.test(nn) : r.hit.test(nn) && !(r.ok && r.ok.test(nn)) && !r.add), add = '';
            var extra = r.add ? quotes(fill(r.add, t)) : '', there = function (x) { return c.full.toLowerCase().indexOf(norm(x).toLowerCase()) >= 0; }; if (extra && there(extra)) return;      // the clause already says it
            if (next !== s.cur && !left) { kind = 'edit'; if (listy || viaIntro) { if (extra) target = listEnd(c, ku); } add = extra; }
            else {
              next = s.cur;
              if (extra) { add = extra; kind = listy || viaIntro ? 'after' : 'edit'; if (kind === 'after') target = listEnd(c, ku); }
              else if ((viaIntro || item) && r.del) {      // strike out the one item, keep its number
                var from = item ? item.from : 0, to = item ? item.to : s.cur.length, piece = s.cur.slice(from, to), mark = item ? /^\(\w+\)\s/.exec(piece)[0] : '';
                next = s.cur.slice(0, from) + mark + 'intentionally omitted' + (/[;.,]?(?:\s+(?:and|or))?\s*$/.exec(piece) || [''])[0] + s.cur.slice(to); kind = 'edit';
              }
              else if (!listy && !big && !viaIntro && !s.touched && r.to && fill(r.to, t)) { next = quotes(fill(r.to, t)); kind = 'edit'; lock = r.lock !== false; if (c.said[next] || (r.same && c.said[r.same])) { kind = 'delete'; next = ''; } else { c.said[next] = 1; if (r.same) c.said[r.same] = 1; } }
              else if (!listy && !big && !viaIntro && !s.touched && r.del) kind = 'delete';
              else if (r.del && listy && r.whole && r.whole.test(c.title)) kind = 'deleteClause';
              else {
                add = quotes(despite(r, t)); if (!add || there(add)) return;
                if (c.said[r.id]) return; kind = 'over'; if (listy || viaIntro) target = listEnd(c, ku);
              }
            }
            if (/[A-Z]{4}/.test(s.cur) && s.cur.replace(/[^a-z]/g, '').length < s.cur.replace(/[^A-Z]/g, '').length / 4) { next = next.toUpperCase(); add = add.toUpperCase(); }      // a clause in capitals stays in capitals
            next = quotes(next); if (next === s.cur && !add && kind !== 'delete' && kind !== 'deleteClause') return;
            fired[r.id] = 1; if (kind === 'over') c.said[r.id] = 1;
            var far = target !== u, ch = record(r, target, kind, s.cur, kind === 'delete' || kind === 'deleteClause' ? '' : next + (add ? (/[.;!?]["\u201D]?$/.test(next) || listy ? ' ' : '. ') + add : ''));
            ch.clause = c; ch.clauseTitle = c.title; c.changes.push(ch);
            if (ch.off) return;
            if (kind === 'delete') { s.gone = true; s.locked = true; u.say.push(ch); return; }
            if (kind === 'deleteClause') { c.units.forEach(function (x) { x.drop = true; }); s.locked = true; u.say.push(ch); return; }
            target.say.push(ch);
            if (next !== s.cur) { s.touched = true; s.cur = next; if (far) u.edited = true; }
            if (add) { if (far || listy) target.tail.push(add); else { if (!/[.;!?]["\u201D]?$/.test(s.cur)) s.cur += '.'; s.add.push(add); s.touched = true; } }
            if (lock) s.locked = true;
          });
        });
      });
    });

    /* ---------- turn the results into edits for the Word engine ---------- */
    var typed = st.clauses.some(function (c) { return /\d/.test(c.head !== null ? split(paras[c.head]).pre : (c.units[0] || {}).pre || ''); });
    var refs = /\b(?:clause|section|article|paragraph)s?\s+\d/i.test(full), edits = [], keepNum = typed || refs;
    st.clauses.forEach(function (c) {
      c.units.forEach(function (u) {
        if (!u.s) return;
        var t = u.s.map(function (s) { return s.gone ? '' : [s.cur].concat(s.add).join(' ') + s.sep; }).join('').replace(/\s+$/, ''); if (u.tail.length) t = t.replace(/[;,](?:\s+(?:and|or))?$/, '').replace(/([^.!?:])$/, '$1.') + ' ' + u.tail.join(' '); var touched = u.drop || u.tail.length || u.s.some(function (s) { return s.gone || s.touched || s.add.length; });
        u.empty = u.drop || (!u.tail.length && u.s.some(function (s) { return s.gone; }) && u.s.every(function (s, k) { return s.gone || !s.src.trim() || (k === 0 && u.title && !s.add.length && s.src.length < 80); }));
        u.text = touched ? u.pre + t : null;
        u.comments = u.say.map(function (x) { return x.say.trim(); }).filter(function (x, i, a) { return x && a.indexOf(x) === i; }); u.comment = u.comments.join('\n');
      });
      var dead = c.units.filter(function (u) { return u.body.trim(); }).every(function (u) { return u.empty; });
      c.gone = dead;
      c.units.forEach(function (u, k) {
        if (u.empty) {
          if (dead && keepNum && k === 0) edits.push({ p: u.p, text: u.pre + (u.title ? u.title + '. ' : '') + 'Intentionally omitted.', comment: u.comment || undefined });
          else edits.push({ p: u.p, remove: true, comment: u.comment || undefined });
        } else if (u.text !== null) edits.push({ p: u.p, text: u.text, comment: u.comment || undefined });
      });
      if (dead && c.head !== null && !keepNum) edits.push({ p: c.head, remove: true });
      c.units.forEach(function (u) { if (u.comments && u.comments.length > 1) edits.forEach(function (e) { if (e.p === u.p && e.comment) e.comments = u.comments; }); });   // one Word comment for each point
    });

    /* ---------- clauses the contract does not have ---------- */
    var real2 = st.clauses.filter(function (c) { return !c.intro && !c.units[0].out && !c.units[0].inTable && !/in witness|signature|signed (?:by|for)|schedule|annex/i.test(c.title + ' ' + c.units[0].body.slice(0, 60)); }), used = {};
    rules.forEach(function (r) {
      if (!r.miss || !r.miss(D) || !real2.length || (r.not && fired[r.not])) return;
      var a = null; (r.after || []).some(function (re) { real2.some(function (c) { if (re.test(c.title || c.units[0].body.slice(0, 80))) { a = c; return true; } return false; }); return !!a; });
      var last = real2[real2.length - 1]; if (!a) a = last;
      if (refs && !typed) a = last;       // the numbers of later clauses must not move when the contract refers to them
      var text = quotes(fill(r.text)), ch = record(r, {}, 'new', '', text); ch.clauseTitle = r.name; if (ch.off) return;
      var u0 = a.units.filter(function (u) { return !u.sub; })[0] || a.units[0], ref = a.units.filter(function (u) { return !u.out && !u.inTable; }).pop().p, m = /(\d+)([.)]?)/.exec(a.head !== null ? split(paras[a.head]).pre : u0.pre), no = '';
      if (typed && m) { var x = used[m[1]] = (used[m[1]] || 0) + 1; no = m[1] + String.fromCharCode(64 + x) + (m[2] || '.') + (/\d[\d.)]*(\s+)$/.exec(a.head !== null ? split(paras[a.head]).pre : u0.pre) || [0, ' '])[1]; }
      var ps = a.head !== null ? [{ text: no + (a.title === a.title.toUpperCase() ? r.name.toUpperCase() : r.name), like: a.head }, { text: text, like: u0.p }]
        : [{ text: a.units[0].title || real2.some(function (c) { return c.units[0].title; }) ? '**' + no + (u0.title && u0.title === u0.title.toUpperCase() ? r.name.toUpperCase() : r.name) + '.** ' + text : no + text, like: u0.p }];
      if (ref > 1 && !paras[u0.p - 1].text.trim() && u0.p > 0 && !paras[u0.p - 1].inTable) ps = ps.reduce(function (a, x) { return a.concat([{ text: '', like: u0.p - 1 }, x]); }, []);      // the contract leaves an empty line between clauses
      edits.push({ after: ref, paras: ps, comment: ch.say }); ch.p = ref;
    });

    /* ---------- what was read, and what was not ---------- */
    var clauses = real2.filter(function (c) { return c.full.length > 40; }).map(function (c) {
      var known = R.topics[o.type].filter(function (t) { return t[1].test(c.title) || t[1].test(c.full); }).map(function (t) { return t[0]; });
      var on = c.changes.filter(function (x) { return !x.off; }), w = !c.changes.length && R.watch.test(c.full);
      return { p: c.units[0].p, title: c.title || c.units[0].body.trim().split(/\s+/).slice(0, 7).join(' ') + ' ...', state: c.changes.length ? 'found' : !known.length ? 'unread' : w ? 'watch' : 'clear', topics: known, changed: on.length };
    });
    var order = { critical: 0, high: 1, medium: 2, low: 3 };
    changes.forEach(function (c) { delete c.clause; });
    changes.sort(function (a, b) { return order[a.sev] - order[b.sev] || (a.p || 0) - (b.p || 0); });
    return { changes: changes, edits: edits, clauses: clauses, country: D.country, named: named, me: ME, them: TH, values: V, note: cover(changes, o, ME, TH) };
  }

  function cover(changes, o, ME, TH) {
    var on = changes.filter(function (c) { return !c.off; }), top = on.slice(0, 4), doc = RULES().types[o.type].doc, i1 = o.type === 'emp' && o.role === 'ee', we = i1 ? 'I' : 'We', us = i1 ? 'me' : 'us', bye = '\n\nRegards,' + (o.author ? '\n' + o.author : '');
    if (!on.length) return 'Subject: ' + doc + '\n\nHello,\n\nThank you for sending the ' + doc + '. ' + we + ' have read it and have no changes to propose. Please share the signing version.' + bye;
    return 'Subject: ' + (i1 ? 'My' : 'Our') + ' comments on the ' + doc + '\n\nHello,\n\nThank you for sending the ' + doc + '. ' + we + ' would like to go ahead and have marked up a few points in the attached Word file. Every change is tracked and carries a short comment with the reason.\n\nThe points that matter most to ' + us + ':\n' +
      top.map(function (c) { var t = (c.clauseTitle || '').replace(/^[A-Z\s]+$/, function (x) { return cap(x.toLowerCase()); }); return '- ' + (t && t.length < 60 ? t + ': ' : '') + c.brief; }).join('\n') +
      '\n\nIf these work for you, please accept the changes and send ' + us + ' the signing version. If a point is difficult, tell ' + us + ' what you need and ' + we.replace('We', 'we') + ' will look for wording that suits both sides.' + bye;
  }

  var api = { detect: detect, analyze: analyze, _sentences: sentences, _structure: structure, _num: num };
  if (node) module.exports = api; else root.VBRedline = api;
})(typeof window !== 'undefined' ? window : this);
