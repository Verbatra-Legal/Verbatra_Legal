/* Verbatra redlining practice: the page (/redline-practice.html). Marking is in verbatra-practice-engine.js.
   EVERY ATTEMPT IS A NEW CONTRACT, built by verbatra-practice-bank.js. An unfinished one is kept as a draft; once it is
   scored it is done and never comes back. The seeds a learner has had are kept in modules_completed ("<id>:<number>:<seed>").
   Rules: the first exercise is open to everyone; the others need sign-in. Scores are saved ONLY for signed-in learners, in
   the same place as course progress (courses["redlining-practice"].quizzes), so verbatra-learn.js syncs them to the account.
   A Senior pass is stored under the exercise id, a Junior attempt under "<id>-junior". All Senior passes = badge. */
(function () {
  'use strict';
  var P = window.VBPractice, ALL = window.VBExercises || {}, K = window.VBPracticeBank, IDS = Object.keys(ALL);
  if (!P || !K || !IDS.length) return;
  var SET = 'redlining-practice', STORE = 'verbatra_courses', BADGE = 'Contract Redlining Practice';
  var OPEN = IDS[0], signed = !!(window.VBLearn && window.VBLearn.signedIn), X = null, S = null;
  var $ = function (i) { return document.getElementById(i); };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function login(id) { return '/login.html?redirect=' + encodeURIComponent('/redline-practice.html' + (id ? '#' + id : '')); }

  /* ---------- drafts: this browser only, one set per account ---------- */
  function owner() { try { return signed ? (localStorage.getItem('verbatra_progress_owner') || 'me') : 'guest'; } catch (e) { return 'guest'; } }
  function draftKey(id) { return 'vb_practice_' + owner() + '_' + id; }
  function blank(l) { return { level: l || 'junior', clauses: {}, added: { text: '', comment: '' } }; }
  function loadDraft(id) { try { var v = JSON.parse(localStorage.getItem(draftKey(id))); if (v && v.clauses && v.added && /^[0-9a-f]{6}$/.test(v.seed)) return v; } catch (e) {} return null; }
  function dropDraft(id) { try { localStorage.removeItem(draftKey(id)); } catch (e) {} }
  /* contracts already given to this learner: account for signed-in learners, this browser for guests */
  function seen(id) {
    var l = []; try { l = signed ? progress().modules_completed || [] : JSON.parse(localStorage.getItem('vb_practice_seen') || '[]'); } catch (e) {}
    return l.filter(function (x) { return String(x).indexOf(id + ':') === 0; }).sort().map(function (x) { return x.split(':').pop(); });
  }
  function markSeen(id, seed) {
    var tag = id + ':' + ('0000' + (seen(id).length + 1)).slice(-4) + ':' + seed;   // numbered, because syncing sorts the list
    try {
      if (!signed) { var g = JSON.parse(localStorage.getItem('vb_practice_seen') || '[]'); g.push(tag); localStorage.setItem('vb_practice_seen', JSON.stringify(g)); return; }
      var all = JSON.parse(localStorage.getItem(STORE) || '{}') || {}, c = all[SET] || fresh(); c.modules_completed = (c.modules_completed || []).concat([tag]); all[SET] = c; localStorage.setItem(STORE, JSON.stringify(all));
    } catch (e) {}
  }
  function fresh() { return { started_at: new Date().toISOString(), modules_completed: [], quizzes: {}, completed_at: null }; }
  function newContract(id, level) { var s = blank(level); s.seed = K.next(id, seen(id)); markSeen(id, s.seed); X = K.build(id, s.seed); S = s; save(); }
  function save() { try { localStorage.setItem(draftKey(X.id), JSON.stringify(S)); } catch (e) {} }

  /* ---------- scores: account ---------- */
  function progress() { if (!signed) return {}; try { return (JSON.parse(localStorage.getItem(STORE) || '{}') || {})[SET] || {}; } catch (e) { return {}; } }
  function best(id) { return (progress().quizzes || {})[id] || null; }
  function complete() { return IDS.every(function (id) { var b = best(id); return b && b.passed; }); }
  function record(r) {
    if (!signed) return;
    try {
      var all = JSON.parse(localStorage.getItem(STORE) || '{}') || {}, c = all[SET] || fresh();
      var k = r.level === 'senior' ? X.id : X.id + '-junior', q = (c.quizzes = c.quizzes || {})[k] || { best_score: 0, attempts: 0, passed: false };
      q.best_score = Math.max(q.best_score || 0, r.score); q.attempts = (q.attempts || 0) + 1; q.passed = !!(q.passed || r.passed); q.last_total = 100;
      c.quizzes[k] = q;
      if (!c.completed_at && IDS.every(function (id) { return c.quizzes[id] && c.quizzes[id].passed; })) c.completed_at = new Date().toISOString();
      all[SET] = c; localStorage.setItem(STORE, JSON.stringify(all));
    } catch (e) {}
  }

  function mark(a, b) {
    if (!String(b).trim()) return a ? '<del>' + esc(a) + '</del>' : '';
    if (!a) return '<ins>' + esc(b) + '</ins>';
    return P.diff(a, b).map(function (d) { return d.t === 'same' ? esc(d.s) : d.t === 'ins' ? '<ins>' + esc(d.s) + '</ins>' : '<del>' + esc(d.s) + '</del>'; }).join(' ');
  }
  function clause(id) { return X.clauses.filter(function (c) { return c.id === id; })[0]; }
  function A(id) { return S.clauses[id] || (S.clauses[id] = { state: '', text: clause(id).text, comment: '' }); }

  /* ---------- views ---------- */
  function show(v) { ['rp-list', 'rp-work', 'rp-report'].forEach(function (i) { $(i).hidden = i !== v; }); $('rp-bar').hidden = v !== 'rp-work'; $('rp-about').hidden = v !== 'rp-list'; document.body.classList.toggle('rp-busy', v === 'rp-work'); }
  function top() { var y = $('rp').getBoundingClientRect().top + window.pageYOffset - 104; y = Math.max(0, y); window.scrollTo({ top: y, behavior: 'instant' }); }

  function drawList() {
    $('rp-cards').innerHTML = IDS.map(function (id) {
      var x = ALL[id], b = best(id), j = best(id + '-junior'), draft = loadDraft(id), n = draft && Object.keys(draft.clauses).length, locked = !signed && id !== OPEN;
      var st = b ? (b.passed ? 'Passed at Senior, best ' + b.best_score : 'Best Senior score ' + b.best_score) : j ? 'Best Junior score ' + j.best_score : '';
      return '<li><a href="' + (locked ? esc(login(id)) : '#' + id) + '"><span class="rp-side">You act for the ' + esc(x.facts['Your side']) + '</span><b>' + esc(x.doc) + '</b><span>' + 'A new draft every time, under Indian law</span>' +
        (st ? '<span class="rp-st' + (b && b.passed ? ' ok' : '') + '">' + st + '</span>' : '') + '<em>' + (locked ? 'Log in to start' : n ? 'Continue your draft' : st ? 'New contract' : 'Start') + '</em></a></li>';
    }).join('');
    var n = IDS.filter(function (id) { var b = best(id); return b && b.passed; }).length;
    $('rp-goal').innerHTML = !signed ? 'Start with the NDA now. <a href="' + esc(login()) + '">Log in</a> to open the other three and save your scores.'
      : n === IDS.length ? 'You have passed all four at Senior level.' : n + ' of ' + IDS.length + ' passed at Senior level. Pass all four to earn your badge.';
    drawBadge();
  }
  function script(src) { return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  var badgeCanvas = null;
  function drawBadge() {
    var on = complete(); $('rp-badge').hidden = !on; if (!on || badgeCanvas) return;
    (window.VBCertFlow ? Promise.resolve() : script('/verbatra-certificate.js')).then(function () {
      var F = window.VBCertFlow, when = new Date(progress().completed_at || Date.now()).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
      return F.badgeReady().catch(function () {}).then(function () { badgeCanvas = F.drawBadge(BADGE, when); $('rp-badge-img').src = badgeCanvas.toDataURL('image/png'); });
    }).catch(function () {});
  }

  function clauseHTML(c, i) {
    var a = S.clauses[c.id] || { state: '' }, s = a.state, g = { accept: ['ok', 'Accepted'], flag: ['fl', 'Flagged'], redline: ['ed', 'Redlined'] }[s];
    var h = '<h3>' + (i + 1) + '. ' + esc(c.title) + (g ? '<span class="rp-tag ' + g[0] + '">' + g[1] + '</span>' : '') + '</h3>';
    if (S.level === 'junior' && c.issue) h += '<p class="rp-hint">There is a risk for your client here</p>';
    h += '<p class="rp-t" id="t-' + c.id + '">' + (s === 'redline' ? mark(c.text, a.text) : esc(c.text)) + '</p><div class="rp-a">' +
      [['accept', 'Accept'], ['flag', 'Flag'], ['redline', 'Redline']].map(function (b) { return '<button type="button" data-id="' + c.id + '" data-do="' + b[0] + '" aria-pressed="' + (s === b[0]) + '">' + b[1] + '</button>'; }).join('') + '</div>';
    if (s === 'redline' || s === 'flag') {
      h += '<div class="rp-e">';
      if (s === 'redline') h += '<label for="x-' + c.id + '">Edit the clause. Your changes are tracked above.</label><textarea class="x" id="x-' + c.id + '" data-id="' + c.id + '" data-f="text" rows="7">' + esc(a.text) + '</textarea>' +
        '<div class="rp-a"><button type="button" data-id="' + c.id + '" data-do="strike">Delete whole clause</button><button type="button" data-id="' + c.id + '" data-do="undo">Undo my edits</button></div>';
      h += '<label for="m-' + c.id + '">Comment to the other side: why, and what you propose</label><textarea id="m-' + c.id + '" data-id="' + c.id + '" data-f="comment" rows="3">' + esc(a.comment) + '</textarea></div>';
    }
    return h;
  }
  function drawClause(id) { $('c-' + id).innerHTML = clauseHTML(clause(id), X.clauses.indexOf(clause(id))); }
  function status() {
    var n = X.clauses.filter(function (c) { return (S.clauses[c.id] || {}).state; }).length;
    $('rp-count').textContent = n + ' of ' + X.clauses.length + ' reviewed';
    $('rp-note').textContent = n < X.clauses.length ? 'Unmarked clauses count as accepted' : 'Ready to score';
  }
  function drawWork() {
    $('rp-title').textContent = X.title; $('rp-story').textContent = X.story; $('rp-parties').textContent = X.parties; $('rp-doc').textContent = X.doc;
    $('rp-facts').innerHTML = Object.keys(X.facts).map(function (k) { return '<dt>' + esc(k) + '</dt><dd>' + esc(X.facts[k]) + '</dd>'; }).join('');
    $('rp-brief').innerHTML = X.brief.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('');
    $('rp-clauses').innerHTML = X.clauses.map(function (c, i) { return '<div class="rp-c" id="c-' + c.id + '">' + clauseHTML(c, i) + '</div>'; }).join('');
    $('add-text').value = S.added.text; $('add-comment').value = S.added.comment;
    $('rp-addhint').textContent = X.missing[0].juniorHint; $('rp-addhint').hidden = S.level !== 'junior';
    [].forEach.call($('rp-levels').children, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-l') === S.level); });
    status();
  }
  function open(id) { S = loadDraft(id); if (S) X = K.build(id, S.seed); else newContract(id); drawWork(); show('rp-work'); top(); }

  var AX = { spot: 'Risks found', fix: 'Quality of the fix', comment: 'Comments', precision: 'Left good clauses alone' };
  function report() {
    var had = complete(), r = P.grade(X, S); record(r); dropDraft(X.id);   // scored: this contract is finished
    var val = function (k) { return k === 'precision' ? r.leftAlone : r.axes[k]; };
    $('rp-score').innerHTML = r.score + '<small> / 100</small>';
    $('rp-verdict').textContent = r.passed ? 'Passed. This draft is safe to send back.' : r.missedCritical.length && r.score >= r.passMark ? 'Good score, but a critical risk is still open.' : 'Not ready to send yet.';
    var rank = { critical: 0, high: 1, medium: 2 };
    var todo = r.items.filter(function (i) { return i.fix < 0.6; }).sort(function (a, b) { return rank[a.severity] - rank[b.severity]; }).map(function (i) { return i.title.replace('Missing: ', ''); });
    var low = Object.keys(r.weights).sort(function (a, b) { return val(a) - val(b); })[0];
    $('rp-advice').textContent = (todo.length ? 'Work on: ' + todo.slice(0, 3).join('; ') + '. ' : 'Every risk is dealt with. ') + (val(low) < 0.95 ? 'Your weakest area is "' + AX[low].toLowerCase() + '". ' : '') + 'The pass mark is ' + r.passMark + ', with every critical risk fixed at least in part.';
    var next = '';
    if (!signed) next = 'This score is not saved. <a href="' + esc(login(X.id)) + '">Log in</a> to save your next score and open the other exercises.';
    else if (r.passed && r.level === 'junior') next = 'Saved. Now try Senior, where nothing is marked. Senior passes count towards your badge.';
    else if (complete()) next = had ? 'Saved to your account.' : 'You have passed all four at Senior level. <a href="#">Get your badge</a>';
    else next = 'Saved to your account.';
    $('rp-next').innerHTML = next;
    $('rp-axes').innerHTML = Object.keys(r.weights).map(function (k) { var v = Math.round(val(k) * 100); return '<div><p><span>' + AX[k] + '</span><b>' + v + '%</b></p><i><b style="width:' + v + '%"></b></i></div>'; }).join('');
    $('rp-review').innerHTML = r.items.map(function (i) {
      var v = i.fix >= 0.9 ? ['ok', 'Fixed'] : i.fix >= 0.4 ? ['fl', 'Partly fixed'] : i.edited ? ['no', 'Not fixed'] : i.spotted ? ['fl', 'Found, not fixed'] : ['no', 'Missed'];
      var h = '<div class="rp-c"><h3>' + esc(i.title) + '<span class="rp-tag ' + v[0] + '">' + v[1] + '</span></h3><p class="rp-risk"><b>' + i.severity.charAt(0).toUpperCase() + i.severity.slice(1) + ' risk.</b> ' + esc(i.risk) + '</p>';
      if (i.edited) h += '<ul class="rp-k">' + i.checks.map(function (c) { return '<li class="' + (c.got >= 0.75 ? 'y' : c.got > 0 ? 'h' : '') + '">' + esc(c.label) + '</li>'; }).join('') + '</ul>';
      h += '<div class="rp-pair">';
      if (i.spotted) h += '<div><h4>Yours</h4><p class="rp-t">' + (i.missing && !i.text ? 'Added inside another clause.' : i.edited ? mark(i.original, i.text) : 'No change made.') + '</p>' + (i.userComment ? '<p class="rp-q">' + esc(i.userComment) + '</p>' : '') + (i.comment.note ? '<p class="rp-n">' + esc(i.comment.note) + '</p>' : '') + '</div>';
      return h + '<div><h4>Model answer</h4><p class="rp-t">' + mark(i.original, i.model) + '</p><p class="rp-q">' + esc(i.modelComment) + '</p></div></div>' + (i.style ? '<p class="rp-n">' + esc(i.style) + '</p>' : '') + '</div>';
    }).join('') + r.falses.map(function (f) { return '<div class="rp-c"><h3>' + esc(f.title) + '<span class="rp-tag fl">Did not need a change</span></h3><p class="rp-risk">' + esc(f.why) + '</p></div>'; }).join('');
    show('rp-report'); top(); $('rp-verdict').focus({ preventScroll: true });
  }

  /* ---------- events ---------- */
  $('rp-levels').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { S.level = b.getAttribute('data-l'); save(); drawWork(); } });
  $('rp-clauses').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var id = b.getAttribute('data-id'), d = b.getAttribute('data-do'), a = A(id);
    if (d === 'strike') a.text = ''; else if (d === 'undo') a.text = clause(id).text; else a.state = a.state === d ? '' : d;
    save(); drawClause(id); status();
    var f = (d === 'redline' && a.state) || d === 'undo' ? $('x-' + id) : d === 'strike' || (d === 'flag' && a.state) ? $('m-' + id) : $('c-' + id).querySelector('[data-do=' + d + ']');
    if (f) f.focus({ preventScroll: d === 'accept' });
  });
  $('rp-clauses').addEventListener('input', function (e) {
    var t = e.target, id = t.getAttribute('data-id'), f = t.getAttribute('data-f'); if (!f) return;
    A(id)[f] = t.value; if (f === 'text') $('t-' + id).innerHTML = mark(clause(id).text, t.value); save();
  });
  ['text', 'comment'].forEach(function (f) { $('add-' + f).addEventListener('input', function (e) { S.added[f] = e.target.value; save(); }); });
  $('rp-submit').addEventListener('click', report);
  function another() { newContract(X.id, S.level); drawWork(); show('rp-work'); top(); }
  $('rp-fresh').addEventListener('click', another);
  $('rp-swap').addEventListener('click', another);
  $('rp-share').addEventListener('click', function () { if (badgeCanvas) window.VBCertFlow.shareBadge(badgeCanvas, BADGE, location.origin + '/redline-practice.html', $('rp-tip')); });
  $('rp-dl').addEventListener('click', function () { if (badgeCanvas) window.VBCertFlow.downloadBadge(badgeCanvas, BADGE); });

  function route(first) {
    var id = location.hash.slice(1);
    if (ALL[id] && (signed || id === OPEN)) return open(id);
    if (ALL[id] && !first) { location.href = login(id); return; }
    X = null; drawList(); show('rp-list'); if (!first) top();
  }
  window.addEventListener('hashchange', function () { route(false); });
  route(true);
  /* scores from another device arrive after the first sync */
  if (signed && window.VBLearn.sync) document.addEventListener('DOMContentLoaded', function () { Promise.resolve(window.VBLearn.sync()).then(function () { if (!X) drawList(); }); });
})();
