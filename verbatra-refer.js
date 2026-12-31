/* Verbatra invites: "invite a friend, you both get a verified certificate".
   Loaded by verbatra-learn.js. Every rule is enforced by the Edge Function "referral"; this file only shows it.
   Also asks two optional questions (college, how you found us) after a learner passes a quiz. */
(function () {
  'use strict';
  if (window.VBRefer) return;
  var KEY = 'vb_ref', END = Date.parse('2027-02-01T00:00:00+05:30');
  var path = location.pathname.replace(/\.html$/, '');
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function saved() { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { return {}; } }
  function save(v) { try { if (v.c || v.t) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch (e) {} }
  function css() {
    if (document.getElementById('vbr-css')) return;
    var s = document.createElement('style'); s.id = 'vbr-css';
    s.textContent = '.vbr{box-sizing:border-box;width:calc(100% - 32px);max-width:720px;margin:22px auto;padding:22px;background:#0e1526;border:1px solid rgba(216,179,106,.4);border-radius:16px;color:#eaf0ff;font-family:Inter,"Hanken Grotesk",system-ui,sans-serif;text-align:left;font-size:15px;line-height:1.55}' +
      '.vbr h3{font:500 22px/1.25 Fraunces,Georgia,serif;color:#eaf0ff;margin:0 0 8px}.vbr p{color:#c7cee0;font-size:15px;margin:0 0 12px;text-align:left}.vbr small,.vbr details{color:#a3adc9;font-size:13px;display:block}.vbr summary{cursor:pointer;padding:6px 0}.vbr details ul{margin:4px 0 0 18px;padding:0}.vbr a{color:#8fbcff}' +
      '.vbr .row{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 12px}.vbr .b{flex:1 1 180px;min-height:46px;display:flex;align-items:center;justify-content:center;padding:10px 14px;border-radius:10px;font:600 15px Inter,system-ui,sans-serif;cursor:pointer;text-decoration:none;border:1px solid #6ea8ff;background:transparent;color:#8fbcff;margin:0;box-shadow:none}' +
      '.vbr .b.p{background:#6ea8ff;color:#06122b}.vbr label{display:block;font-weight:600;font-size:14px;margin:0 0 6px;color:#eaf0ff}.vbr input[type=text]{width:100%;max-width:none;box-sizing:border-box;font:16px Inter,system-ui,sans-serif;padding:11px 13px;border-radius:10px;border:1px solid #5a6684;background:#070b16;color:#eaf0ff;margin:0 0 14px;text-align:left}' +
      '.vbr .o{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}.vbr .o button{font:500 14px Inter,system-ui,sans-serif;padding:9px 14px;min-height:42px;border-radius:21px;border:1px solid #5a6684;background:transparent;color:#eaf0ff;cursor:pointer;margin:0}.vbr .o button[aria-pressed=true]{background:#d8b36a;border-color:#d8b36a;color:#16110a}.vbr .got{color:#e4c98a;font-weight:600}' +
      '@media print{.vbr{display:none!important}}';
    document.head.appendChild(s);
  }
  function call(body) {
    return window.VBLoadAuth().then(function (A) { return A.callFunction('referral', body); }).then(function (r) { return r && r.ok ? r.data : null; }).catch(function () { return null; });
  }
  var meP = null;
  function me(fresh) { if (!meP || fresh) meP = joined.then(function () { return call({ action: 'me' }); }); return meP; }
  function link(d) { return 'https://www.verbatra.com/courses.html?ref=' + encodeURIComponent(d.code); }
  function day(s) { return new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }); }

  /* the invite card */
  function card(d) {
    if (!d || !d.code || (!d.open && !d.available.length)) return null;
    css();
    var el = document.createElement('section'), got = d.available.length, text = 'I am learning law on Verbatra. Join with my link and pass any course, and you get a verified certificate at no cost. When you pass your first quiz, I get one too.\n\n' + link(d);
    el.className = 'vbr'; el.setAttribute('aria-label', 'Invite a friend');
    el.innerHTML = (got ? '<p class="got">You have ' + (got > 1 ? got + ' verified certificates' : 'a verified certificate') + ' to use. Pass a final assessment and it is on us. Use it by ' + day(d.available[0].expires_at) + '.</p>' : '') +
      (!d.open ? '' : (d.referrer_earned ? '<h3>Share your link with more friends</h3><p>You have earned your certificate for inviting a friend. Each new friend who joins with your link can still earn one.</p>' :
        '<h3>Invite a friend. You both get a verified certificate.</h3><p>Yours unlocks when your friend passes a first quiz. Your friend gets one after passing the final assessment of any course.</p>') +
      '<div class="row"><a class="b p" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(text) + '">Share on WhatsApp</a><button type="button" class="b" data-copy>Copy my link</button></div>' +
      (d.joined ? '<small>' + d.joined + (d.joined > 1 ? ' friends have' : ' friend has') + ' joined with your link. ' + d.qualified + ' passed a first quiz.</small>' : '') +
      '<details><summary>How it works</summary><ul><li>Your friend must be new to Verbatra and sign in after opening your link.</li><li>You can earn one certificate for inviting, and one if you were invited yourself.</li><li>Every certificate still needs a passed final assessment.</li><li>Use it within 60 days. The offer covers the first 100 friends, or runs to 31 January 2027.</li><li><a href="/terms.html#invite">Full terms</a></li></ul></details>');
    var c = el.querySelector('[data-copy]');
    if (c) c.addEventListener('click', function () {
      var ok = function () { c.textContent = 'Link copied'; setTimeout(function () { c.textContent = 'Copy my link'; }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link(d)).then(ok, function () { window.prompt('Copy your link', link(d)); });
      else window.prompt('Copy your link', link(d));
    });
    return el;
  }

  /* two optional questions */
  function ask() {
    css();
    var el = document.createElement('section'), src = ''; el.className = 'vbr'; el.setAttribute('aria-label', 'Two quick questions');
    el.innerHTML = '<h3>Two quick questions</h3><p>Both are optional.</p><label for="vbrCol">Which college or company are you with?</label><input type="text" id="vbrCol" maxlength="120" autocomplete="organization">' +
      '<label id="vbrQ">How did you hear about Verbatra?</label><div class="o" role="group" aria-labelledby="vbrQ">' +
      [['whatsapp', 'WhatsApp group'], ['friend', 'A friend'], ['teacher', 'A teacher'], ['linkedin', 'LinkedIn'], ['google', 'Google'], ['other', 'Something else']].map(function (o) { return '<button type="button" aria-pressed="false" data-s="' + o[0] + '">' + o[1] + '</button>'; }).join('') +
      '</div><div class="row"><button type="button" class="b p" data-send>Send</button><button type="button" class="b" data-no>No thanks</button></div><small>We use your answers to see where learners come from and to plan courses. <a href="/privacy.html">Privacy</a></small>';
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-s')) { src = b.getAttribute('data-s'); el.querySelectorAll('[data-s]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); return; }
      var college = el.querySelector('input').value.trim();
      if (b.hasAttribute('data-send') && !college && !src) { el.querySelector('input').focus(); return; }
      b.disabled = true;
      call(b.hasAttribute('data-no') ? { action: 'answer', dismissed: true } : { action: 'answer', college: college, source: src }).then(function (r) {
        if (b.hasAttribute('data-no')) { el.remove(); return; }
        if (r) el.innerHTML = '<p style="margin:0">Thank you. That helps.</p>'; else b.disabled = false;
      });
    });
    return el;
  }

  /* weekly email: only a Yes here puts a learner on the list. My Account shows the current choice and can change it. */
  function news(d, always) {
    if (!d || d.news === undefined || (!always && d.news !== null)) return null;
    css(); var el = document.createElement('section'); el.className = 'vbr vbr-n'; el.setAttribute('aria-label', 'Weekly email');
    function draw() {
      el.innerHTML = d.news === true ? '<h3>Weekly email: on</h3><p>One practical contract skill a week, with news of Verbatra tools, courses and offers.</p><div class="row"><button type="button" class="b" data-n="0">Stop the emails</button></div>' :
        '<h3>One contract skill a week, by email</h3><p>A clause to redline, how to explain your change, and news of Verbatra tools, courses and offers. You can stop at any time.</p><div class="row"><button type="button" class="b p" data-n="1">Yes, email me</button>' + (d.news === null ? '<button type="button" class="b" data-n="0">No thanks</button>' : '') + '</div><small><a href="/privacy.html">Privacy</a></small>';
    }
    draw();
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-n]'); if (!b) return; var yes = b.getAttribute('data-n') === '1'; b.disabled = true;
      call({ action: 'news', yes: yes }).then(function (r) {
        if (!r) { b.disabled = false; return; } d.news = yes;
        if (always) draw(); else if (yes) el.innerHTML = '<p style="margin:0">You are on the list. You can change this in <a href="/account.html">My Account</a>.</p>'; else el.remove();
      });
    });
    return el;
  }

  /* arrived by an invite link */
  var signedIn = window.VBLearn && window.VBLearn.signedIn, ref = saved(), joined = Promise.resolve();
  if (!signedIn) {
    var hero = document.querySelector('.courses-hero') || document.querySelector('.course-body');
    if (ref.c && Date.now() < END && hero) {
      css(); var n = document.createElement('section'); n.className = 'vbr';
      n.innerHTML = '<h3>A friend invited you to Verbatra</h3><p>Create your account, pass the final assessment of any course, and your verified certificate is on us.</p><div class="row"><a class="b p" href="' + esc(window.VBLearn ? window.VBLearn.loginUrl() : '/login.html') + '">Sign in with email</a></div><small>For new accounts, while the offer is open. <a href="/terms.html#invite">Terms</a></small>';
      if (hero.className === 'courses-hero') hero.parentNode.insertBefore(n, hero.nextSibling); else hero.insertBefore(n, hero.firstChild);
    }
    window.VBRefer = { me: function () { return Promise.resolve(null); } };
    return;
  }
  if (ref.c || ref.t) {
    joined = window.VBLoadAuth().then(function (A) { return A.getUser(); }).then(function (u) {
      var isNew = u && Date.now() - Date.parse(u.created_at) < 3 * 864e5;
      var a = ref.t && isNew ? call({ action: 'answer', tag: ref.t }) : Promise.resolve(true);
      var b = ref.c && isNew ? call({ action: 'join', code: ref.c }) : Promise.resolve(true);
      return Promise.all([a, b]).then(function (r) { save({ c: r[1] ? '' : ref.c, t: r[0] ? '' : ref.t }); });
    }).catch(function () {});
  }
  window.VBRefer = { me: me, redeem: function (id, name) {
    return (window.VBLearn.sync ? window.VBLearn.sync() : Promise.resolve()).then(function () { return window.VBLoadAuth(); }).then(function (A) { return A.callFunction('referral', { action: 'redeem', course_id: id, name: name }); });
  } };

  var res = document.getElementById('quizResult'), shown = false;
  function afterPass() {
    if (shown || !res.classList.contains('pass')) return; shown = true;
    (window.VBLearn.sync ? window.VBLearn.sync() : Promise.resolve()).then(function () { return me(true); }).then(function (d) {
      if (!d) return; var c = card(d), at = res;
      if (c) { at.parentNode.insertBefore(c, at.nextSibling); at = c; }
      var q = d.asked ? news(d) : ask(); if (q) at.parentNode.insertBefore(q, at.nextSibling);
    });
  }
  if (res && window.MutationObserver) { new MutationObserver(afterPass).observe(res, { attributes: true, attributeFilter: ['class'] }); afterPass(); }
  if (path === '/account' || path === '/courses') me().then(function (d) {
    if (path === '/courses') { var h = document.querySelector('.courses-hero'), c = card(d), m = news(d); if (h && m) h.parentNode.insertBefore(m, h.nextSibling); if (h && c) h.parentNode.insertBefore(c, h.nextSibling); return; }
    var pf = document.getElementById('tab-profile'), w = news(d, true); if (pf && w) pf.appendChild(w);
    ['tab-learning', 'tab-certificates'].forEach(function (id) { var t = document.getElementById(id), c = card(d); if (t && c) t.appendChild(c); });
  });
})();
