/* Verbatra Contract Negotiator and Redliner: the engine that decides WHAT to change. The Word file itself is edited by verbatra-docx-engine.js.
   No AI and no server: fixed rules (verbatra-redline-rules.js) read each sentence and make the smallest change that fixes the risk.

   VBRedline.detect(paragraphs)            -> { type, terms:[...], roles:{recv,disc,buy,sell}, india, scores }
   VBRedline.analyze(paragraphs, options)  -> { changes, edits, clauses, note }
     options: { type:'nda'|'msa', role:'recv'|'disc'|'buy'|'sell', me:['Recipient'], them:['Discloser'], level:1|2|3,
                nums:{ years, capMonths, capAmount, payDays, pricePct }, law:'keep'|'india', city:'', skip:{changeId:true}, say:{changeId:'own comment'} }

   A rule: { id, on:['nda:recv'], sev, tier, title, hit, ok, doc, sub, add, to, del, risk, say, note }
     hit / ok  regular expressions tested on a sentence in which the two sides are written as @me and @them
     sub       small edits on the real text, tried first;  add  a sentence added after it;  to  a full replacement;  del  delete it
     risk      why it matters, for the user (never goes into the file);  say  the comment the other side reads
     miss      the rule adds a clause that the contract does not have
   Safety: a long or list-style sentence is never replaced whole. It gets a comment and the "lawyer" mark instead.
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
  function money(n) { var s = String(Math.round(n)), t = s.slice(-3), h = s.slice(0, -3); return 'INR ' + (h ? h.replace(/\B(?=(\d\d)+(?!\d))/g, ',') + ',' : '') + t; }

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

  /* ---------- the parties ---------- */
  var LEX = { recv: /^(receiving party|recipient|receiver)$/i, disc: /^(disclosing party|discloser|disclosing entity)$/i,
    buy: /^(customer|client|buyer|purchaser|principal|recipient)$/i, sell: /^(service provider|provider|supplier|vendor|contractor|consultant|seller|agency|service company|developer|licensor)$/i };
  function terms(paras) {
    var seen = {}, list = [], re = /(?:\(|hereinafter|referred to as|called)[^()"\u201C\u201D]{0,60}["\u201C]([A-Z][A-Za-z&.\- ]{1,40})["\u201D]/g;
    paras.slice(0, 40).forEach(function (p) {
      var m; re.lastIndex = 0;
      while ((m = re.exec(p.text))) { var k = m[1].trim().replace(/^the /i, ''); if (!/^(agreement|party|parties|purpose|effective date|services?|confidential information|fees?|term|sow|statement of work|nda|msa|deliverables?|work product|project)$/i.test(k) && !seen[k.toLowerCase()]) { seen[k.toLowerCase()] = 1; list.push(k); } }
      re.lastIndex = 0; var r2 = /["\u201C]([A-Z][A-Za-z&.\- ]{1,40})["\u201D]/g;    // (the "Customer" or "Kelvora")
      if (/\(.*["\u201C]/.test(p.text)) while ((m = r2.exec(p.text))) { var q = m[1].trim(); if ((LEX.recv.test(q) || LEX.disc.test(q) || LEX.buy.test(q) || LEX.sell.test(q)) && !seen[q.toLowerCase()]) { seen[q.toLowerCase()] = 1; list.push(q); } }
    });
    return list;
  }
  function detect(paras) {
    var all = plain(paras.map(function (p) { return p.text; }).join('\n')), head = plain(paras.slice(0, 12).map(function (p) { return p.text; }).join('\n'));
    function n(re) { return (all.match(re) || []).length; }
    var len = Math.max(1, all.length / 4000);
    var s = { nda: 12 * /non[- ]?disclosure|confidentiality (?:agreement|deed|undertaking)|secrecy agreement/i.test(head) + Math.min(10, n(/confidential information/gi) / len),
      msa: 12 * /master (?:service|services|supply|professional)|service agreement|services agreement|consultancy agreement|consulting agreement/i.test(head) + Math.min(10, (n(/\bservices\b/gi) + n(/statement of work|\bSOW\b/g) * 2 + n(/\binvoice/gi) * 2) / len / 2),
      employment: 14 * /employment (?:agreement|contract)|appointment letter|offer of employment|offer letter/i.test(head) + (/\b(?:employee)\b/i.test(head) ? 4 : 0),
      other: 14 * /lease (?:deed|agreement)|rent(?:al)? agreement|sale deed|loan agreement|partnership deed|share(?:holders'?| purchase| subscription)|power of attorney|franchise|licen[cs]e agreement|leave and licen[cs]e/i.test(head) };
    var type = Object.keys(s).sort(function (a, b) { return s[b] - s[a]; })[0], found = terms(paras), roles = {};
    if (s[type] < 6) type = 'other';
    Object.keys(LEX).forEach(function (r) {
      found.forEach(function (t) { if (!roles[r] && LEX[r].test(t)) roles[r] = t; });
      if (!roles[r]) { var guess = { recv: ['Receiving Party', 'Recipient'], disc: ['Disclosing Party', 'Discloser'], buy: ['Customer', 'Client', 'Buyer'], sell: ['Service Provider', 'Provider', 'Supplier', 'Vendor', 'Contractor', 'Consultant'] }[r];
        guess.some(function (g) { if (n(new RegExp('\\b' + g + '\\b', 'g')) > 2) { roles[r] = g; return true; } return false; }); }
    });
    [['recv', 'disc', 'nda'], ['buy', 'sell', 'msa']].forEach(function (x) { if (type !== x[2]) return; [[x[0], x[1]], [x[1], x[0]]].forEach(function (y) {
      if (roles[y[0]] === roles[y[1]]) delete roles[y[0]]; if (roles[y[1]] && !roles[y[0]]) roles[y[0]] = found.filter(function (t) { return t !== roles[y[1]]; })[0]; }); });
    return { type: type, scores: s, terms: found, roles: roles, india: /\bindian?\b|\bINR\b|\bRs\.?\s?\d|\u20B9|private limited|pvt\.? ltd/i.test(all), mutual: /mutual|each party may disclose|either party may disclose|both parties (?:may|will) disclose/i.test(head) };
  }

  /* ---------- clauses ---------- */
  var PRE = /^\s*(?:(?:clause|article|section)\s+)?(?:\d{1,2}(?:\.\d{1,2}){0,3}[.)]?|\(?(?:[a-z]|[ivx]{1,5})[.)]|[A-Z][.)])\s+/i;
  function split(p) { var m = PRE.exec(p.text), pre = m && m[0].length < p.text.length && !/^\s*[A-Za-z]\s/.test(m[0]) ? m[0] : ''; return { pre: pre, body: p.text.slice(pre.length) }; }
  function structure(paras) {
    var cl = [], cur = null, started = false, units = paras.map(function (p) {
      var s = split(p), b = s.body.trim(), u = { p: p.i, pre: s.pre, body: s.body, num: p.num, style: p.style, inTable: p.inTable };
      u.heading = !!b && b.length < 90 && (/^heading/i.test(p.style || '') || (b.split(/\s+/).length <= 9 && !/[.;,:]$/.test(b) || (b.split(/\s+/).length <= 7 && /^[^.;,]+[.:]$/.test(b))) && /^[A-Z]/.test(b) && (p.num || s.pre || b === b.toUpperCase() || /^heading/i.test(p.style || '')) && !/\b(?:shall|will|may|must|is|are)\b/.test(b));
      u.sub = /^\s*\(?(?:[a-z]|[ivx]{1,5})[.)]/.test(s.pre) || /^[a-z(]/.test(b);
      var t = /^["\u201C]?([A-Z][^.:;"\u201C\u201D]{2,70})([.:])\s+(?=["\u201C(]?[A-Z(])/.exec(u.body);
      u.title = !u.heading && t && t[1].split(/\s+/).length <= 9 && !/\b(?:shall|will|may|must|is|are|hereby)\b/.test(t[1]) ? t[1] : '';
      return u;
    });
    var bare = units.filter(function (u, i) { var b = u.body.trim(), nx = units.slice(i + 1).filter(function (x) { return x.body.trim(); })[0]; u.bare = i > 0 && !u.heading && !u.num && !u.pre && !u.inTable && /^[A-Z][^.;:,]{2,60}$/.test(b) && b.split(/\s+/).length <= 7 && !/\b(?:shall|will|may|must|is|are)\b/.test(b) && nx && nx.body.length > 60; return u.bare; });
    if (bare.length > 2) bare.forEach(function (u) { u.heading = true; });
    units.forEach(function (u) {
      if (!u.body.trim()) return;
      if (u.heading || (u.title && !u.sub) || (/^\s*\d{1,2}[.)]\s/.test(u.pre) && !u.sub) || (u.num && !u.sub && !(cur && cur.head !== null))) { cur = { title: u.heading ? u.body.trim().replace(/[.:]$/, '') : u.title, head: u.heading ? u.p : null, units: [] }; cl.push(cur); started = true; if (u.heading) return; }
      if (!cur) { cur = { title: '', head: null, units: [], intro: !started }; cl.push(cur); }
      cur.units.push(u);
    });
    if (cl.length > 1 && /(?:agreement|deed|undertaking|contract)$/i.test(cl[0].title) && !/this|entire/i.test(cl[0].title)) cl[0].intro = true;
    return { units: units, clauses: cl.filter(function (c) { return c.units.length; }) };
  }

  /* ---------- main ---------- */
  function analyze(paras, o) {
    var R = RULES(), key = o.type + ':' + o.role, skip = o.skip || {}, fired = {}, level = o.level || 2, st = structure(paras);
    var full = plain(paras.map(function (p) { return p.text; }).join('\n'));
    function side(list) {
      var ts = list.filter(Boolean).slice().sort(function (a, b) { return b.length - a.length; }), alt = ts.map(function (t) { return esc(t) + '|' + esc(t.toUpperCase()); }).join('|');
      var the = ts.length && (full.match(new RegExp('\\bthe ' + esc(list[0]) + '\\b', 'gi')) || []).length * 2 > (full.match(new RegExp('\\b' + esc(list[0]) + '\\b', 'g')) || []).length;
      return { re: '(?:[Tt]he |THE )?(?:' + alt + ')', name: (the ? 'the ' : '') + list[0], bare: list[0] };
    }
    var me = side(o.me), them = side(o.them), reMe = new RegExp('\\b' + me.re + '\\b(?!["\\u201D])', 'g'), reThem = new RegExp('\\b' + them.re + '\\b(?!["\\u201D])', 'g');
    function norm(t) { return plain(t).replace(reThem, '@them').replace(reMe, '@me')
      .replace(/\b(Rs|No|Ltd|Pvt|Inc|Co)\./g, '$1').replace(/\b(clause|section|article)s? \d+(?:\.\d+)+/gi, '$1 N')      // rules read up to the next full stop, so other full stops go
      .replace(/\b(?:shall|will|is|are) not (?:be )?(?:entitled|authori[sz]ed|permitted|allowed) to\b|\bha(?:s|ve) no right to\b|\bshall have no right to\b/gi, 'may not')
      .replace(/\b(?:(?:shall|will) be|is|are) (?:entitled|authori[sz]ed|permitted|free|at liberty) to\b|\b(?:(?:shall|will) have|has|have|reserves?) the (?:sole |absolute |exclusive )?right to\b|\bmay (?:freely|also|at its (?:sole |absolute )?(?:discretion|option),?)(?= )/gi, 'may'); }
    var N = norm(full), n = o.nums || {};
    var D = { n: N, has: function (re) { return re.test(N); }, level: level, role: o.role, law: o.law, city: (o.city || '').trim(),
      india: /laws? of (?:the )?(?:republic of |union of )?india|indian (?:law|contract act)|laws? (?:in force )?in india/i.test(N) || o.law === 'india' };
    var V = { years: n.years || [0, 5, 3, 2][level], capMonths: n.capMonths || 12, payDays: n.payDays || (o.role === 'sell' ? 30 : 30), pricePct: n.pricePct || 5 };
    if (o.role === 'disc') V.years = n.years || [0, 2, 3, 5][level];
    D.v = V; D.capAmount = n.capAmount || 0;
    var ME = me.name, TH = them.name;
    function fill(t, sent) {
      if (typeof t === 'function') t = t(D, sent); if (!t) return '';
      return t.replace(/\{Me\}/g, cap(ME)).replace(/\{Them\}/g, cap(TH)).replace(/\{me\}/g, ME).replace(/\{them\}/g, TH).replace(/s's\b/g, "s'")
        .replace(/\{years\}/g, num(V.years) + ' year' + (V.years > 1 ? 's' : '')).replace(/\{yrs\}/g, V.years + ' year' + (V.years > 1 ? 's' : ''))
        .replace(/\{capMonths\}/g, num(V.capMonths)).replace(/\{capM\}/g, V.capMonths).replace(/\{payDays\}/g, num(V.payDays)).replace(/\{payD\}/g, V.payDays).replace(/\{pct\}/g, V.pricePct + '%')
        .replace(/\{amt\}/g, n.capAmount ? money(n.capAmount) : '').replace(/\{city\}/g, D.city);
    }
    function real(re) { return new RegExp(re.source.replace(/@me/g, me.re).replace(/@them/g, them.re), re.flags); }
    var curly = /[\u2019\u201C]/.test(paras.map(function (p) { return p.text; }).join(''));
    function quotes(t) { return curly ? t.replace(/(^|[\s(\[])"/g, '$1\u201C').replace(/"/g, '\u201D').replace(/(\w)'/g, '$1\u2019') : t; }

    var changes = [], rules = R.rules.filter(function (r) { return r.on.indexOf(key) >= 0; }), count = {};
    function comment(r, kind) {       // position first, then what we did: ready for the other side
      var did = kind === 'comment' ? 'Please revise this clause on that basis, or tell us your concern so that we can agree the wording.'
        : kind === 'delete' || kind === 'deleteClause' ? r.pos[2] || (r.del ? r.pos[1] : 'We have deleted this sentence because our change in this clause already covers it.') : r.pos[1];
      return fill(r.pos[0]) + ' ' + fill(did);
    }
    function record(r, where, kind, before, after) {
      var id = r.id + ':' + (where.p !== undefined ? where.p : 'new') + (count[r.id + where.p] = (count[r.id + where.p] || 0) + 1);
      var c = { id: id, rule: r.id, sev: typeof r.sev === 'function' ? r.sev(D) : r.sev, title: r.title, p: where.p, kind: kind, before: before, after: after, risk: fill(r.risk), brief: quotes(fill(r.say)), say: (o.say && o.say[id] !== undefined) ? o.say[id] : quotes(comment(r, kind)), note: fill(r.note) };
      c.tier = kind === 'comment' ? 'lawyer' : (r.tier || (c.sev === 'critical' ? 'check' : 'ok'));
      c.held = c.sev === 'medium' && level === 1 ? 'level' : c.sev === 'low' && level < 3 ? 'level' : '';
      c.off = !!c.held !== !!skip[id];      // skip flips the default, so the user can also switch a held change on
      changes.push(c); return c;
    }

    st.clauses.forEach(function (c) {
      c.full = norm(c.units.map(function (u) { return u.body; }).join('\n')); c.changes = [];
      var intro = '';
      c.units.forEach(function (u) {
        u.s = sentences(u.body); u.say = []; u.drop = false;
        var own = norm(u.body), ctx = u.sub && intro ? intro + ' ' : '';
        if (/:\s*$/.test(own)) intro = own.replace(/:\s*$/, '').replace(/ not to$/, ' not'); else if (!u.sub) intro = '';
        u.s.forEach(function (s, k) {
          if (c.intro || /^["\u201C]?[A-Z][^.]{0,70}\.$/.test(s.src) && k === 0 && u.title) return;
          rules.forEach(function (r) {
            if (!r.hit || s.locked || (r.once && fired[r.id])) return;
            var t = norm(s.cur); if (r.where && !r.where.test(c.title + ' ' + (u.title || '') + ' ' + c.full)) return;
            if (r.doc && !r.doc(D, c)) return;
            var hit = r.hit.test(t), viaIntro = false;
            if (!hit && ctx && r.hit.test(ctx + t) && !r.hit.test(ctx)) hit = viaIntro = true;
            if (!hit || (r.ok && r.ok.test(viaIntro ? ctx + t : t)) || (r.okAll && r.okAll.test(c.full))) return;
            if (r.when && !r.when(t, D, c)) return;
            var listy = /:\s*$/.test(s.src), big = s.src.length > 480 || (s.src.match(/;/g) || []).length > 1, next = s.cur, kind = '';
            if (!viaIntro) {
              (r.sub || []).forEach(function (x) {
                if (x[2] && !x[2](t, D)) return;
                var rep = fill(x[1], t), y = next.replace(real(x[0]), function (m0) { var a = arguments, z = rep.replace(/\$(\d)/g, function (_, i) { return a[i] || ''; }); return /^[A-Z]/.test(m0) && /^[a-z]/.test(z) && m0 && next.indexOf(m0) === 0 ? cap(z) : z; });
                next = y;
              });
              if (next !== s.cur) next = cap(next.replace(/ {2,}/g, ' ').replace(/ +([,.;])/g, '$1').replace(/,\s*,/g, ',').replace(/,\./g, '.').trim());
              var left = next !== s.cur && (r.still ? r.still.test(norm(next)) : r.hit.test(norm(next)) && !(r.ok && r.ok.test(norm(next))) && !r.add);
              if (next !== s.cur && !left) kind = 'edit';
              else if (r.add && !listy && fill(r.add, t)) { kind = 'edit'; }
              else if (r.to && !listy && !big && fill(r.to, t)) { next = fill(r.to, t); kind = 'edit'; if (r.lock !== false) s.lockAfter = true; }
              else if (r.del && !big && !listy) kind = 'delete';
              else if (r.del && listy && r.whole && r.whole.test(c.title)) kind = 'deleteClause';
              else if (r.add && listy) kind = 'after';
            }
            if (viaIntro && r.del) { next = 'intentionally omitted' + (/[;.,]?(?: and| or)?\s*$/.exec(s.cur) || [''])[0]; kind = 'edit'; s.lockAfter = true; }
            if (kind === 'edit' && s.lockAfter && !viaIntro) {
              if (s.touched) { s.lockAfter = false; next = s.cur; kind = 'comment'; }                                   // an earlier rule already fixed this sentence: do not overwrite it
              else if (c.said && c.said[next]) { kind = 'delete'; next = ''; } else (c.said = c.said || {})[next] = 1;      // the clause already has this wording
            }
            if (!kind) kind = 'comment'; fired[r.id] = 1;
            next = quotes(next); var add = r.add && kind !== 'comment' ? quotes(fill(r.add, t)) : '';
            if (kind === 'edit' && next === s.cur && !add) kind = 'comment';
            var ch = record(r, u, kind, s.cur, kind === 'edit' ? next + (add ? ' ' + add : '') : kind === 'after' ? add : '');
            ch.clause = c; ch.clauseTitle = c.title; c.changes.push(ch);
            if (ch.off) return;
            u.say.push(ch);
            if (kind === 'edit') { if (add) { s.add.push(add); if (!/[.;!?]["\u201D]?$/.test(next)) next += '.'; } s.cur = next; s.touched = true; if (s.lockAfter) s.locked = true; }
            else if (kind === 'delete') { s.gone = true; s.locked = true; }
            else if (kind === 'deleteClause') { c.units.forEach(function (x) { x.drop = true; }); s.locked = true; }
            else if (kind === 'after') { u.after = (u.after || []).concat([{ text: add }]); }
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
        var t = u.s.map(function (s) { return s.gone ? '' : [s.cur].concat(s.add).join(' ') + s.sep; }).join('').replace(/\s+$/, ''), touched = u.drop || u.s.some(function (s) { return s.gone || s.touched || s.add.length; });
        u.empty = u.drop || (u.s.some(function (s) { return s.gone; }) && u.s.every(function (s, k) { return s.gone || !s.src.trim() || (k === 0 && u.title && !s.add.length && s.src.length < 80); }));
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
        else if (u.comment) edits.push({ p: u.p, comment: u.comment });
        if (u.after) edits.push({ after: u.p, paras: u.after });
      });
      if (dead && c.head !== null && !keepNum) edits.push({ p: c.head, remove: true });
      c.units.forEach(function (u) { if (u.comments && u.comments.length > 1) edits.forEach(function (e) { if (e.p === u.p && e.comment) e.comments = u.comments; }); });   // one Word comment for each point
    });

    /* ---------- clauses the contract does not have ---------- */
    var real2 = st.clauses.filter(function (c) { return !c.intro && !/in witness|signature|signed (?:by|for)|schedule|annex/i.test(c.title + ' ' + c.units[0].body.slice(0, 60)); }), used = {};
    rules.forEach(function (r) {
      if (!r.miss || !r.miss(D) || !real2.length) return;
      var a = null; (r.after || []).some(function (re) { real2.some(function (c) { if (re.test(c.title || c.units[0].body.slice(0, 80))) { a = c; return true; } return false; }); return !!a; });
      var last = real2[real2.length - 1]; if (!a) a = last;
      if (refs && !typed) a = last;       // the numbers of later clauses must not move when the contract refers to them
      var text = quotes(fill(r.text)), ch = record(r, {}, 'new', '', text); ch.clauseTitle = r.name; if (ch.off) return;
      var u0 = a.units.filter(function (u) { return !u.sub; })[0] || a.units[0], ref = a.units[a.units.length - 1].p, m = /(\d+)([.)]?)/.exec(a.head !== null ? split(paras[a.head]).pre : u0.pre), no = '';
      if (typed && m) { var x = used[m[1]] = (used[m[1]] || 0) + 1; no = m[1] + String.fromCharCode(64 + x) + (m[2] || '.') + (/\d[\d.)]*(\s+)$/.exec(a.head !== null ? split(paras[a.head]).pre : u0.pre) || [0, ' '])[1]; }
      var ps = a.head !== null ? [{ text: no + (a.title === a.title.toUpperCase() ? r.name.toUpperCase() : r.name), like: a.head }, { text: text, like: u0.p }]
        : [{ text: a.units[0].title || real2.some(function (c) { return c.units[0].title; }) ? '**' + no + (u0.title && u0.title === u0.title.toUpperCase() ? r.name.toUpperCase() : r.name) + '.** ' + text : no + text, like: u0.p }];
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
    return { changes: changes, edits: edits, clauses: clauses, me: ME, them: TH, values: V, note: cover(changes, o, ME, TH) };
  }

  function cover(changes, o, ME, TH) {
    var on = changes.filter(function (c) { return !c.off; }), top = on.slice(0, 4), doc = o.type === 'nda' ? 'NDA' : 'services agreement', bye = '\n\nRegards,' + (o.author ? '\n' + o.author : '');
    if (!on.length) return 'Subject: ' + doc + '\n\nHello,\n\nThank you for sending the ' + doc + '. We have read it and have no changes to propose. Please share the signing version.' + bye;
    return 'Subject: Our comments on the ' + doc + '\n\nHello,\n\nThank you for sending the ' + doc + '. We would like to go ahead and have marked up a few points in the attached Word file. Every change is tracked and carries a short comment with our reason.\n\nThe points that matter most to us:\n' +
      top.map(function (c) { var t = (c.clauseTitle || '').replace(/^[A-Z\s]+$/, function (x) { return cap(x.toLowerCase()); }); return '- ' + (t && t.length < 60 ? t + ': ' : '') + c.brief; }).join('\n') +
      '\n\nIf these work for you, please accept the changes and send us the signing version. If a point is difficult, tell us what you need and we will look for wording that suits both sides.' + bye;
  }

  var api = { detect: detect, analyze: analyze, _sentences: sentences, _structure: structure, _num: num };
  if (node) module.exports = api; else root.VBRedline = api;
})(typeof window !== 'undefined' ? window : this);
