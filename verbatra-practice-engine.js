/* Verbatra practice engine: word diff + deterministic grader. No page code, no network, no AI.
   Browser: window.VBPractice. Node: require('./engine.js').

   Answer: { level:'junior'|'senior', clauses:{ id:{ state:'accept'|'flag'|'redline', text, comment } }, added:{ text, comment } }
   A check passes on the clause AFTER the edits. Check fields:
     label    shown to the student
     w        weight inside the issue
     present  any of these must match          absent   none of these may match
     strip    removed from the text first      unless   if one matches, "absent" is satisfied
     half     if the check fails but one of these matches, it earns half
     lit      any of these exact words must appear (the builder changes amounts here)
     maxYears a period must be stated and be no longer than this (halfYears earns half)
     any      list of checks, the best one counts */
(function (root) {
  'use strict';
  var SEV = { critical: 3, high: 2, medium: 1 };
  var AXES = { spot: 30, fix: 40, comment: 15, precision: 15 };
  var PASS = 70;

  function norm(s) {
    return String(s || '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim();
  }
  function words(s) { return String(s || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean); }

  /* word-level diff, returns [{t:'same'|'del'|'ins', s:'text'}] */
  function diff(a, b) {
    var A = words(a), B = words(b), n = A.length, m = B.length, i, j, L = [];
    var eq = function (x, y) { return norm(x) === norm(y); };
    for (i = 0; i <= n; i++) L.push(new Uint16Array(m + 1));
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--)
      L[i][j] = eq(A[i], B[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    var ops = []; i = j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && eq(A[i], B[j])) { ops.push(['same', A[i]]); i++; j++; }
      else if (i < n && (j >= m || L[i + 1][j] >= L[i][j + 1])) ops.push(['del', A[i++]]);
      else ops.push(['ins', B[j++]]);
    }
    /* group each run of changes as one deletion followed by one insertion; a lone kept
       word between two changes joins them, which is how a person would mark it up */
    var out = [], d = [], ins = [];
    function flush() {
      if (d.length) out.push({ t: 'del', s: d.join(' ') });
      if (ins.length) out.push({ t: 'ins', s: ins.join(' ') });
      d = []; ins = [];
    }
    ops.forEach(function (o, k) {
      if (o[0] === 'del') d.push(o[1]);
      else if (o[0] === 'ins') ins.push(o[1]);
      else {
        var next = ops[k + 1];
        if (d.length && ins.length && next && next[0] !== 'same') { d.push(o[1]); ins.push(o[1]); return; }
        flush();
        var last = out[out.length - 1];
        if (last && last.t === 'same') last.s += ' ' + o[1]; else out.push({ t: 'same', s: o[1] });
      }
    });
    flush();
    return out;
  }
  function changed(a, b) { return words(norm(a)).join(' ') !== words(norm(b)).join(' '); }

  var NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, thirty: 30, ninety: 90, eighteen: 18, 'twenty-four': 24, 'twenty four': 24, 'thirty-six': 36, 'thirty six': 36, sixty: 60 };
  function longestYears(t) {
    var re = /\b(\d+|twenty[- ]four|thirty[- ]six|eighteen|twelve|fifteen|thirty|ninety|sixty|one|two|three|four|five|six|seven|eight|nine|ten)\b\)?\s*(?:\(\s*[\w -]+\s*\))?\s*-?\s*(?:calendar |working |business )?(year|month|week|day)/gi, m, best = null;
    while ((m = re.exec(t))) {
      var n = /^\d+$/.test(m[1]) ? +m[1] : NUM[m[1].toLowerCase()];
      var u = m[2].toLowerCase(), y = u === 'month' ? n / 12 : u === 'week' ? n / 52 : u === 'day' ? n / 365 : n;
      if (best === null || y > best) best = y;
    }
    return best;
  }
  function hit(list, t) { return (list || []).some(function (r) { return r.test(t); }); }

  function runCheck(c, text) {
    if (c.any) return Math.max.apply(null, c.any.map(function (x) { return runCheck(x, text); }));
    var t = norm(text);
    (c.strip || []).forEach(function (r) { t = t.replace(new RegExp(r.source, 'gi'), ' '); });
    var ok = true;
    if (c.present && !hit(c.present, t)) ok = false;
    if (c.absent && hit(c.absent, t) && !hit(c.unless, t)) ok = false;
    if (c.lit) { var low = t.toLowerCase(); if (!c.lit.some(function (x) { return low.indexOf(x.toLowerCase()) >= 0; })) ok = false; }
    if (c.maxYears) {
      var y = longestYears(t);
      if (y === null) ok = false;
      else if (y > c.maxYears) return c.halfYears && y <= c.halfYears ? 0.5 : 0;
    }
    if (ok) return 1;
    return hit(c.half, t) ? 0.5 : 0;
  }

  function gradeComment(issue, comment) {
    var t = norm(comment), n = words(t).length;
    if (!t) return { score: 0, note: 'No comment left. The other side sees a change with no reason.' };
    var reason = hit(issue.why, t), offer = /\b(propose|suggest|request|accept|agree|instead|limit|please|can we|we (?:can|would|have|need)|replace|delete|remov|narrow|add(?:ed)?|carve|should|must|licen[cs]e|need(?:s)? to\b)/i.test(t);
    var rude = /\b(ridiculous|absurd|stupid|nonsense|unacceptable|joke|idiot)/i.test(t);
    var s = (reason ? 0.6 : 0) + (offer ? 0.2 : 0) + (reason && n >= 8 ? 0.2 : 0) - (rude ? 0.3 : 0);
    var note = !reason ? 'The comment does not give the real reason for the change.'
      : rude ? 'Right reason, but the tone will slow the deal down.'
      : !offer ? 'Good reason. Also say what you want instead.'
      : n < 8 ? 'Right point, but too short to persuade anyone.' : 'Clear reason and a clear ask.';
    return { score: Math.max(0, Math.min(1, s)), note: note };
  }

  function grade(ex, ans) {
    var level = ans.level === 'junior' ? 'junior' : 'senior', cl = ans.clauses || {}, added = ans.added || {};
    var W = 0, spot = 0, fix = 0, com = 0, items = [], falses = [], cleanCount = 0, missedCritical = [];
    function finalText(c) { var a = cl[c.id]; return a && a.state === 'redline' ? String(a.text || '') : c.text; }

    function addItem(issue, o) {
      var w = SEV[issue.severity]; W += w;
      spot += w * (o.spotted ? 1 : 0); fix += w * o.fix; com += w * o.comment.score;
      if (issue.severity === 'critical' && o.fix < 0.4) missedCritical.push(o.title);
      items.push(o);
    }

    ex.clauses.forEach(function (c) {
      var a = cl[c.id] || {}, edited = a.state === 'redline' && changed(c.text, a.text), touched = edited || a.state === 'flag';
      if (!c.issue) {
        cleanCount++;
        if (touched) falses.push({ id: c.id, title: c.title, edited: edited, why: c.clean, text: finalText(c), original: c.text });
        return;
      }
      var is = c.issue, struck = edited && !norm(a.text), checks = [], f = 0, total = 0;
      if (struck) {
        f = is.strike.credit;
        checks.push({ label: is.strike.note, got: f });
      } else {
        is.checks.forEach(function (k) {
          var g = edited ? runCheck(k, a.text) : 0; f += g * k.w; total += k.w;
          checks.push({ label: k.label, got: g });
        });
        f = f / total;
      }
      var kept = 0, all = words(c.text).length;
      if (edited && !struck) diff(c.text, a.text).forEach(function (s) { if (s.t === 'same') kept += words(s.s).length; });
      addItem(is, {
        id: c.id, title: c.title, severity: is.severity, spotted: touched, edited: edited, fix: f, checks: checks,
        comment: touched ? gradeComment(is, a.comment) : { score: 0, note: '' }, userComment: a.comment || '',
        original: c.text, text: finalText(c), model: is.model, modelComment: is.modelComment, risk: is.risk,
        style: edited && !struck && f >= 0.6 && kept / all < 0.25 ? 'You replaced nearly the whole clause. A lighter edit is easier for the other side to accept.' : ''
      });
    });

    var addUsed = false;
    (ex.missing || []).forEach(function (is) {
      var pool = [added.text || ''];
      (is.alsoIn || []).forEach(function (id) {
        var c = ex.clauses.filter(function (x) { return x.id === id; })[0], a = cl[id];
        if (a && a.state === 'redline' && changed(c.text, a.text)) pool.push(a.text);
      });
      /* judge each place on its own and keep the best one */
      var f = 0, total = 0, any = false, open = false, checks = null, best = -1;
      is.checks.forEach(function (k) { total += k.w; });
      pool.forEach(function (t) {
        var o = hit(is.gate, norm(t)), g = 0, found = 0;
        var ch = is.checks.map(function (k) {
          var raw = norm(t) ? runCheck(k, t) : 0; found += raw; g += (o ? raw : 0) * k.w;
          return { label: k.label, got: o ? raw : 0 };
        });
        if (g + found / 100 > best) { best = g + found / 100; f = g; checks = ch; open = o; any = found >= (is.need || 1); }
      });
      if (any && !open) checks.unshift({ label: is.gateNote, got: 0 });
      var inAdd = is.checks.some(function (k) { return runCheck(k, added.text || '') > 0; });
      if (inAdd) addUsed = true;
      /* filling the gap inside a clean clause is a good edit, not a false one */
      (is.alsoIn || []).forEach(function (id) {
        var a = cl[id], n = a && a.state === 'redline' ? is.checks.filter(function (k) { return runCheck(k, a.text) > 0; }).length : 0;
        if (n >= (is.need || 1)) falses = falses.filter(function (x) { return x.id !== id; });
      });
      var com = added.comment || '';
      if (!norm(com)) (is.alsoIn || []).forEach(function (id) { if (any && !com && cl[id]) com = cl[id].comment || ''; });
      addItem(is, {
        id: is.id, title: is.title, severity: is.severity, missing: true, spotted: any, edited: any, fix: f / total, checks: checks,
        comment: any ? gradeComment(is, com) : { score: 0, note: '' }, userComment: any ? com : '',
        original: '', text: any && inAdd ? added.text : '', model: is.model, modelComment: is.modelComment, risk: is.risk, style: ''
      });
    });
    if (norm(added.text) && !addUsed) falses.push({ id: 'added', title: 'Your added clause', edited: true, original: '', text: added.text, why: 'This was not a gap the brief asked you to fill.' });

    var sp = spot / W, left = Math.max(0, 1 - falses.length / Math.max(1, cleanCount));
    var pr = left * sp;                                   // leaving clauses alone earns marks only if the risks were found
    var ax = { spot: sp, fix: fix / W, comment: com / W, precision: pr }, use = Object.assign({}, AXES);
    if (level === 'junior') { delete use.spot; }          // the risky clauses were pointed out, so finding them earns nothing
    var tot = 0, got = 0;
    Object.keys(use).forEach(function (k) { tot += use[k]; got += use[k] * ax[k]; });
    var score = Math.round(100 * got / tot);
    return {
      score: score, passed: score >= PASS && !missedCritical.length, passMark: PASS, level: level, axes: ax, leftAlone: left, weights: use,
      items: items, falses: falses, missedCritical: missedCritical, clean: cleanCount
    };
  }

  var api = { diff: diff, changed: changed, grade: grade, longestYears: longestYears, PASS: PASS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.VBPractice = api;
})(this);
