/* Verbatra Contract Negotiator and Redliner: the page (/auto-redline.html). Reads the Word file, asks the user's side, shows every change and
   saves a .docx with real tracked changes and comments. The contract never leaves the browser.
   One credit per contract, charged by VBCharge on the first download. QC: _qa/qc_redliner.py */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, root = $('ar'); if (!root) return;
  var S = { buf: null, name: '', paras: null, det: null, type: '', role: '', skip: {}, say: {}, res: null, paid: false, run: 0, pace: 850 };
  var K = VBRedlineRules, T = K.types;
  function other() { return T[S.type].sides.filter(function (x) { return x[0] !== S.role; })[0][0]; }
  function has(list) { return list.split(' ').indexOf(S.type) >= 0; }
  var SEV = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' };
  var TIER = { ok: ['ok', 'Standard change'], check: ['check', 'Check this one'], lawyer: ['law', 'Ask a lawyer'] };
  var ERR = { too_big: 'This file is larger than 15 MB. Remove large pictures and try again.', old_or_locked: 'This is an old .doc file or it has a password. Open it in Word, save it as .docx without a password, and try again.',
    not_docx: 'This is not a Word .docx file. If you have a PDF, open it in Word and save it as .docx first.', strict: 'Word saved this file in "Strict Open XML" format. Save it again as a normal .docx and try once more.', bad_xml: 'This Word file is damaged. Open it in Word, save a new copy, and try again.' };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function show(id, on) { $(id).hidden = !on; }
  function pref(v) { try { if (v) localStorage.setItem('vb-redliner', JSON.stringify(v)); else return JSON.parse(localStorage.getItem('vb-redliner') || '{}') || {}; } catch (e) { return {}; } }
  function msg(t) { $('ar-err').textContent = t || ''; show('ar-err', !!t); }
  function need(ok) { if (ok) return Promise.resolve(); return new Promise(function (y, n) { var u = ['https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js', 'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'], i = 0; (function go() { if (i >= u.length) return n(new Error('offline')); var s = document.createElement('script'); s.src = u[i++]; s.onload = y; s.onerror = go; document.head.appendChild(s); })(); }); }

  /* ---------- step 1: the file ---------- */
  function load(buf, name) {
    var run = ++S.run; msg(''); $('ar-drop').classList.add('busy'); $('ar-file-name').textContent = 'Reading ' + name + ' ...';
    return need(window.JSZip).then(function () { return VBDocx.open(buf.slice(0)); }).then(function (d) {
      if (run !== S.run) return;
      S.buf = buf; S.name = name; S.paras = d.paragraphs; S.skip = {}; S.say = {}; S.paid = false; S.det = VBRedline.detect(d.paragraphs);
      var words = d.paragraphs.map(function (p) { return p.text; }).join(' ').split(/\s+/).length;
      if (words < 60) throw { code: 'empty' };
      $('ar-file-name').textContent = name + ' (' + words.toLocaleString('en-IN') + ' words)';
      setup();
    }).catch(function (e) {
      if (run !== S.run) return; S.buf = null; $('ar-file-name').textContent = ''; show('ar-setup', false); show('ar-out', false);
      msg(e && e.code === 'empty' ? 'We could not find contract text in this file. If it is a scan, convert it to text in Word first.' : (e && ERR[e.code]) || (e && e.message === 'offline' ? 'A part of this tool did not load. Check your internet connection and try again.' : 'We could not read this file. Open it in Word, save a new .docx copy, and try again.'));
    }).then(function () { $('ar-drop').classList.remove('busy'); });
  }
  function take(f) { if (!f) return; if (f.size > 15 * 1024 * 1024) return msg(ERR.too_big); var r = new FileReader(); r.onload = function () { load(r.result, f.name); }; r.onerror = function () { msg('We could not read this file.'); }; r.readAsArrayBuffer(f); }
  $('ar-file').addEventListener('change', function () { take(this.files[0]); this.value = ''; });
  ['dragover', 'dragenter'].forEach(function (n) { $('ar-drop').addEventListener(n, function (e) { e.preventDefault(); this.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (n) { $('ar-drop').addEventListener(n, function (e) { e.preventDefault(); this.classList.remove('over'); }); });
  $('ar-drop').addEventListener('drop', function (e) { take(e.dataTransfer.files[0]); });
  $('ar-sample').addEventListener('click', function () { fetch('/samples/sample-nda.docx').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return load(b, 'Sample NDA.docx'); }).catch(function () { msg('The sample did not load. Please try again.'); }); });

  /* ---------- step 2: three questions ---------- */
  function setup() {
    var d = S.det; show('ar-setup', true); show('ar-work', false); show('ar-out', false);
    S.type = d.type; S.role = '';
    $('ar-kind').textContent = d.sure ? 'This looks like ' + (/^[aeio]|^NDA/.test(T[d.type].doc) ? 'an ' : 'a ') + T[d.type].doc + '. Change it if that is wrong.' : 'We could not match this to one type, so we will use the rules that fit every contract. If you see a better match, choose it.';
    $('ar-country').value = d.country || (d.india ? 'india' : P.country || ''); landNote();
    paintType(); $('ar-setup').scrollIntoView({ block: 'start' });
  }
  function paintType() {
    [].forEach.call(document.querySelectorAll('#ar-type button'), function (b) { b.setAttribute('aria-pressed', b.dataset.v === S.type); });
    var box = $('ar-side'); box.innerHTML = ''; show('ar-q2', !!S.type); show('ar-more', !!S.type); if (!S.type) return ready();
    T[S.type].sides.forEach(function (x) { var t = S.det.roles[x[0]], b = el('button'); b.type = 'button'; b.dataset.v = x[0]; b.appendChild(el('b', '', S.type === 'any' && t ? 'We are ' + t : x[1])); b.appendChild(el('span', '', t ? (S.type === 'any' ? 'As named in the contract' : 'Called "' + t + '" in the contract') : 'We could not find the name used')); b.addEventListener('click', function () { S.role = x[0]; S.skip = {}; S.say = {}; paintSide(); }); box.appendChild(b); });
    show('ar-mutual', S.type === 'nda' && S.det.mutual); show('ar-n-nda', S.type === 'nda'); show('ar-n-msa', has('msa saas supply dist any lease')); show('ar-l-months', !has('lease')); show('ar-l-days', !has('lease')); show('ar-ind-box', has('msa saas supply')); paintSide();
  }
  function paintSide() {
    [].forEach.call(document.querySelectorAll('#ar-side button'), function (b) { b.setAttribute('aria-pressed', b.dataset.v === S.role); });
    show('ar-names', !!S.role);
    if (S.role) { $('ar-me').value = S.det.roles[S.role] || ''; $('ar-them').value = S.det.roles[other()] || ''; $('ar-names').open = !$('ar-me').value || !$('ar-them').value; $('ar-years').placeholder = ''; }
    ready();
  }
  function ready() { var ok = S.type && S.role && $('ar-work').hidden && $('ar-me').value.trim() && $('ar-them').value.trim(); $('ar-go').disabled = !ok; }
  ['ar-me', 'ar-them'].forEach(function (i) { $(i).addEventListener('input', ready); });
  [].forEach.call(document.querySelectorAll('#ar-type button'), function (b) { b.addEventListener('click', function () { S.type = b.dataset.v; S.role = ''; paintType(); }); });
  var P = pref(); if (P.level) { var lv = document.querySelector('input[name=ar-level][value="' + P.level + '"]'); if (lv) lv.checked = true; } if (P.author) $('ar-author').value = P.author; if (P.city) $('ar-city').value = P.city;
  function fillSelect(id, map, first) { var s = $(id); s.appendChild(new Option(first, '')); Object.keys(map).map(function (k) { return [k, map[k].label || map[k][0]]; }).sort(function (a, b) { return a[0] === 'india' ? -1 : b[0] === 'india' ? 1 : a[1].localeCompare(b[1]); }).forEach(function (x) { s.appendChild(new Option(x[1], x[0])); }); }
  fillSelect('ar-country', K.countries, 'Not in this list'); fillSelect('ar-industry', K.industries, 'Other, or not sure'); if (P.industry) $('ar-industry').value = P.industry;
  function landNote() {        // say what the choice will do, and ask only when the contract names another country's law
    var c = $('ar-country').value, d = S.det || {}, named = d.country ? K.countries[d.country] : d.otherLaw ? { law: 'the laws of ' + d.otherLaw } : null, L = K.countries[c];
    show('ar-law-box', !!(named && c && c !== d.country)); if ($('ar-law-box').hidden) $('ar-law').value = 'keep';
    $('ar-land').textContent = !c ? 'We will not mention the law of any country in your comments.' : named && c === d.country ? 'The contract already uses ' + L.law + '. Our comments will follow it.' : named ? 'The contract uses ' + named.law + '. Choose below what you want.' : 'The contract does not name a law. We will ask for ' + L.law + '.';
    show('ar-city-box', !!c && (!named || $('ar-law').value === 'mine'));
  }
  $('ar-country').addEventListener('change', landNote); $('ar-law').addEventListener('change', landNote);
  function trade() { var x = K.industries[$('ar-industry').value]; $('ar-trade').textContent = !x ? 'Choose one to add the clauses that contracts in that industry need.' : 'We will also check for: ' + x[1].map(function (c) { return c[3]; }).filter(function (c, i, a) { return a.indexOf(c) === i; }).join('; ') + '.'; }
  $('ar-industry').addEventListener('change', trade); trade();
  function n(id) { var v = parseFloat(String($(id).value).replace(/[, ]/g, '')); return v > 0 ? v : 0; }
  function list(id) { return $(id).value.split(/[,/]/).map(function (x) { return x.trim().replace(/^the /i, '').replace(/["\u201C\u201D]/g, ''); }).filter(Boolean); }

  /* ---------- step 3: the result ---------- */
  function analyze() {
    var o = { type: S.type, role: S.role, me: list('ar-me'), them: list('ar-them'), level: +(document.querySelector('input[name=ar-level]:checked') || { value: 2 }).value, law: $('ar-law').value, country: $('ar-country').value, industry: has('msa saas supply') ? $('ar-industry').value : '', city: $('ar-city').value.replace(/[<>]/g, ''), author: $('ar-author').value.trim(), skip: S.skip, say: S.say, nums: {} };
    if (S.type === 'nda') { if (n('ar-years')) o.nums.years = Math.min(20, Math.round(n('ar-years'))); if (n('ar-cap')) o.nums.capAmount = n('ar-cap'); }
    else { if (n('ar-months')) o.nums.capMonths = Math.min(60, Math.round(n('ar-months'))); if (n('ar-days')) o.nums.payDays = Math.min(120, Math.round(n('ar-days'))); if (n('ar-pct')) o.nums.pricePct = Math.min(50, n('ar-pct')); }
    pref({ level: o.level, author: $('ar-author').value.trim(), country: o.country, industry: $('ar-industry').value, city: o.city });
    S.res = VBRedline.analyze(S.paras, o); return S.res;
  }
  $('ar-go').addEventListener('click', function () {
    S.skip = {}; S.say = {}; var me = list('ar-me').join('|').toLowerCase(); if (list('ar-them').some(function (t) { return ('|' + me + '|').indexOf('|' + t.toLowerCase() + '|') >= 0; })) { msg('Both sides have the same name. Check the names used in the contract.'); return $('ar-err').scrollIntoView({ block: 'center' }); }
    if (!$('ar-author').value.trim()) { show('ar-name-err', true); return $('ar-author').focus(); }
    msg(''); work();
  });
  $('ar-author').addEventListener('input', function () { show('ar-name-err', false); if (S.res && S.res.changes.length && !$('ar-out').hidden) redo(); });

  /* ---------- the work, one visible step at a time ----------
     Every line reports something that really happened. Each step stays on screen long enough to be read. */
  function step(title, job) {
    var li = el('li'), i = el('i'), d = el('div'), b = el('b', '', title), s = el('span'); i.setAttribute('aria-hidden', 'true'); d.appendChild(b); d.appendChild(s); li.appendChild(i); li.appendChild(d); $('ar-steps').appendChild(li);
    return new Promise(function (y) { setTimeout(y, S.pace); }).then(job).then(function (t) { li.className = 'done'; s.textContent = t; });
  }
  function count(n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); }
  function work() {
    var run = S.run, on, go = $('ar-go'), live = function () { if (run !== S.run) throw { code: 'stop' }; }; go.disabled = true; $('ar-steps').innerHTML = '';
    show('ar-out', false); show('ar-work', true); $('ar-work-h').focus({ preventScroll: true }); $('ar-work').scrollIntoView({ block: 'start' });
    step('Reading your contract', function () { live(); analyze(); on = S.res.changes.filter(function (c) { return !c.off; }); return count(S.res.clauses.length, 'clause') + ' found.'; })
      .then(function () { return step('Checking each clause for your side', function () { live(); return S.res.changes.length ? count(S.res.changes.length, 'risk') + ' found for ' + S.res.me + '.' : 'No risk found for ' + S.res.me + '.'; }); })
      .then(function () { if (!on.length) return; var a = $('ar-author').value.trim();
        return step('Marking the changes and writing your comments', function () { live(); return count(on.length, 'point') + ' marked, with comments from ' + a + '.'; })
          .then(function () { return step('Testing the Word file', function () { live(); return build().then(function () { return 'Your original text, numbering and formatting are intact.'; }); }); }); })
      .then(function () { return new Promise(function (y) { setTimeout(y, S.pace); }); })
      .then(function () { live(); paint(true); show('ar-work', false); show('ar-out', true); $('ar-head').focus({ preventScroll: true }); $('ar-out').scrollIntoView({ block: 'start' }); })
      .catch(function (e) { show('ar-work', false); if (e && e.code === 'stop') return; msg('We could not mark up this file without changing its formatting, so we stopped. No credit was used. Open the contract in Word, save a new copy, and try again.'); $('ar-err').scrollIntoView({ block: 'center' }); })
      .then(ready);
  }
  function diff(a, b) {
    var p = el('p', 'ar-diff'); if (!a) { p.appendChild(el('ins', '', b.replace(/\*\*/g, ''))); return p; } if (!b) { p.appendChild(el('del', '', a)); return p; }
    var at = 0; VBDocx.changes(a, b).forEach(function (c) { if (c.start > at) p.appendChild(document.createTextNode(a.slice(at, c.start))); if (c.end > c.start) p.appendChild(el('del', '', a.slice(c.start, c.end))); if (c.ins) p.appendChild(el('ins', '', c.ins)); at = c.end; }); if (at < a.length) p.appendChild(document.createTextNode(a.slice(at))); return p;
  }
  function paint(first) {
    var r = S.res, on = r.changes.filter(function (c) { return !c.off; }), cnt = { critical: 0, high: 0, medium: 0, low: 0 }; r.changes.forEach(function (c) { cnt[c.sev]++; });
    var law = on.filter(function (c) { return c.tier === 'lawyer'; }).length;
    $('ar-head').textContent = !r.changes.length ? 'We found nothing to change' : cnt.critical ? 'Do not sign this yet' : cnt.high ? 'Fix these points before you sign' : 'Mostly fair, with a few points to improve';
    $('ar-sum').textContent = r.changes.length ? 'We found ' + r.changes.length + (r.changes.length === 1 ? ' risk' : ' risks') + ' for your side. ' + on.length + ' will be marked in the Word file.' : 'None of our checks found a risk for your side. That is not a promise that the contract is safe, so read the list of clauses below.';
    var bar = $('ar-count'); bar.innerHTML = ''; Object.keys(SEV).forEach(function (k) { if (!cnt[k]) return; var s = el('li', 's-' + k); s.appendChild(el('b', '', cnt[k])); s.appendChild(document.createTextNode(' ' + SEV[k])); bar.appendChild(s); });
    $('ar-law-note').textContent = law ? (law === 1 ? 'One point needs' : law + ' points need') + ' a lawyer. Look for the label "Ask a lawyer" below.' : ''; show('ar-law-note', !!law);
    show('ar-dl-box', !!r.changes.length); $('ar-dl').disabled = !on.length; $('ar-dl').textContent = 'Download the Word file (' + on.length + (on.length === 1 ? ' point)' : ' points)');
    $('ar-price').textContent = S.paid ? 'You have already paid for this contract. Download it again as often as you like.' : 'Uses 1 credit per contract.';
    var note = $('ar-note'); if (first || !note.dataset.own) { note.value = r.note; delete note.dataset.own; } show('ar-note-box', !!on.length);
    if (first) list1(); clauses();
  }
  function list1() {
    var box = $('ar-list'); box.innerHTML = '';
    S.res.changes.forEach(function (c) {
      var li = el('li', 'ar-c'), h = el('div', 'ar-ch'), id = 'c-' + c.id.replace(/\W/g, '-'); h.appendChild(el('span', 'ar-s s-' + c.sev, SEV[c.sev])); h.appendChild(el('h3', '', c.title)); li.appendChild(h);
      li.appendChild(el('p', 'ar-where', (c.kind === 'new' ? 'New clause: ' + c.clauseTitle : c.clauseTitle ? 'Clause: ' + c.clauseTitle : ''))); li.appendChild(el('p', 'ar-risk', c.risk)); if (c.note) li.appendChild(el('p', 'ar-tip', c.note));
      li.appendChild(diff(c.before, c.after)); if (c.kind === 'over') li.appendChild(el('p', 'ar-tip', 'This clause is long, so we kept its wording and added one sentence that limits it. The added sentence wins if the two differ.'));
      if (c.fall) { var fb = el('p', 'ar-fall'); fb.appendChild(el('b', '', 'If they refuse: ')); fb.appendChild(document.createTextNode(c.fall)); li.appendChild(fb); }
      var lab = el('label', 'ar-lab', 'Comment the other side will see'), ta = el('textarea'); ta.rows = 4; ta.id = id + '-t'; lab.htmlFor = ta.id; ta.value = c.say; ta.maxLength = 900; ta.addEventListener('input', function () { S.say[c.id] = ta.value; redo(); });
      var f = el('div', 'ar-cf'), ck = el('label', 'ar-ck'), i = el('input'); i.type = 'checkbox'; i.checked = !c.off; i.addEventListener('change', function () { if (S.skip[c.id]) delete S.skip[c.id]; else S.skip[c.id] = true; li.classList.toggle('off', !i.checked); redo(); });
      ck.appendChild(i); ck.appendChild(document.createTextNode(' Put this in the Word file')); f.appendChild(ck); f.appendChild(el('span', 'ar-t t-' + TIER[c.tier][0], TIER[c.tier][1])); li.appendChild(lab); li.appendChild(ta); li.appendChild(f); li.classList.toggle('off', c.off); box.appendChild(li);
    });
  }
  var timer; function redo() { clearTimeout(timer); timer = setTimeout(function () { analyze(); paint(false); }, 150); }
  function clauses() {
    var W = { found: ['Risk found', 'found'], clear: ['No risk found', 'clear'], watch: ['Read it yourself: it puts a duty only on you or gives them wide freedom. Not marked in the file.', 'watch'], unread: ['Read it yourself: we have no rule for this kind of clause. Not marked in the file.', 'watch'] };
    var ul = $('ar-clauses'); ul.innerHTML = ''; S.res.clauses.forEach(function (c) { var li = el('li', 'k-' + W[c.state][1]); li.appendChild(el('b', '', c.title)); li.appendChild(el('span', '', W[c.state][0])); ul.appendChild(li); });
    var k = S.res.clauses.filter(function (c) { return c.state === 'watch' || c.state === 'unread'; }).length;
    $('ar-cl-sum').textContent = k ? k + (k === 1 ? ' clause needs' : ' clauses need') + ' your own reading.' : 'Our rules covered every clause in this contract. Still read it once before you sign.';
  }

  /* ---------- the Word file ---------- */
  function build() {
    analyze(); var author = $('ar-author').value.trim() || S.res.me.replace(/^the /, '');
    var who = { author: author.slice(0, 60), initials: author.split(/\s+/).map(function (w) { return w.charAt(0); }).join('').slice(0, 3).toUpperCase(), date: new Date().toISOString().slice(0, 19) + 'Z' };
    return VBDocx.open(S.buf.slice(0)).then(function (d) { d.apply(S.res.edits, who); return d.save('arraybuffer'); }).then(function (out) {
      return VBDocx.verify(S.buf.slice(0), out.slice(0), who).then(function (v) {       // no file leaves this page unless the original is intact in it
        if (!v.ok) throw { code: 'format' }; return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }); }); });
  }
  function save(b) { var a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = S.name.replace(/\.docx$/i, '') + ' - redlined.docx'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 60000); $('ar-done').textContent = 'Saved. The file is ready to send: every change and comment is from ' + $('ar-author').value.trim() + ', and your original formatting is intact.'; show('ar-done', true); }
  $('ar-dl').addEventListener('click', function () {
    var b = $('ar-dl'), run = S.run; if (b.disabled) return; b.disabled = true; msg(''); show('ar-done', false);
    build().then(function (blob) {           // the file is ready before the credit is used
      if (run !== S.run) return; if (S.paid) save(blob); else window.VBCharge(function () { S.paid = true; save(blob); paint(false); });
    }).catch(function () { msg('We could not build the Word file without changing its formatting, so no credit was used. Open the contract in Word, save a new copy, and try again.'); $('ar-err').scrollIntoView({ block: 'center' }); }).then(function () { b.disabled = false; });
  });
  $('ar-note').addEventListener('input', function () { this.dataset.own = '1'; });
  $('ar-copy').addEventListener('click', function () { var t = $('ar-note'), b = this; function ok() { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy the email'; }, 1800); } if (navigator.clipboard) navigator.clipboard.writeText(t.value).then(ok, function () { t.select(); }); else { t.select(); document.execCommand('copy'); ok(); } });
  $('ar-again').addEventListener('click', function () { S.run++; S.buf = null; show('ar-setup', false); show('ar-work', false); show('ar-out', false); $('ar-file-name').textContent = ''; $('ar-drop').scrollIntoView({ block: 'center' }); });
  window.VBRedlinerTest = { state: S, build: build };
})();
