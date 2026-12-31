/* Verbatra learning: sign-in, progress and reading history.
   Load it synchronously in <head> of every course, module, quiz and blog page and courses.html.

   Rules (Arnav, 13 Dec 2026):
   - Progress is recorded and shown ONLY for signed-in learners, and saved to their account
     (Supabase table learning_progress), so it follows them across devices.
   - Signed out: no progress is kept or shown ("Completed" never appears), and any progress
     left in this browser is cleared.
   - Course landing pages and Module 1 stay open, with a pop-up asking to sign in to save progress.
     Module 2 onwards and every quiz (and so the badge and certificate) need sign-in.
   - Blogs read are remembered for signed-in readers and listed in My Account. */
(function () {
  'use strict';
  var KEY = 'verbatra_courses', BKEY = 'verbatra_blogs_read', OWNER = 'verbatra_progress_owner';
  var SDK = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
  var path = location.pathname.replace(/\/+$/, '') || '/';
  if (path === '/') path = '/index.html';
  if (!/\.html$/.test(path)) path += '.html';

  var GATED = /^\/(course-[a-z0-9-]+-(m([2-9]|[1-9]\d)|q\d+)|module-[2-9]|quiz-\d+)\.html$/;
  var OPEN_COURSE = /^\/(course-(?!verify)[a-z0-9-]+(-m1)?|module-1)\.html$/;
  var BLOG = /^\/blog-[a-z0-9-]+\.html$/;

  function session() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (/^sb-.+-auth-token$/.test(k)) {
          var v = JSON.parse(localStorage.getItem(k) || 'null');
          var s = v && (v.currentSession || v);
          if (s && (s.access_token || s.refresh_token)) return { uid: (s.user && s.user.id) || '', email: (s.user && s.user.email) || '' };
        }
      }
    } catch (e) {}
    return null;
  }
  function wipe() { try { localStorage.removeItem(KEY); localStorage.removeItem(BKEY); localStorage.removeItem(OWNER); } catch (e) {} }
  function toLogin() {
    return '/login.html?redirect=' + encodeURIComponent(location.pathname + location.search + location.hash);
  }

  /* invite links (?ref=CODE) and group links (?from=amity): remembered until sign-in, see verbatra-refer.js */
  try {
    var qs = new URLSearchParams(location.search), rc = (qs.get('ref') || '').toUpperCase(), rt = (qs.get('from') || '').toLowerCase();
    var old = JSON.parse(localStorage.getItem('vb_ref') || '{}') || {};
    rc = /^[A-Z0-9]{5,10}$/.test(rc) ? rc : ''; rt = /^[a-z0-9-]{2,30}$/.test(rt) ? rt : '';
    if (rc || rt) localStorage.setItem('vb_ref', JSON.stringify({ c: old.c || rc, t: old.t || rt }));
  } catch (e) {}
  function refer() { var s = document.createElement('script'); s.src = '/verbatra-refer.js'; document.head.appendChild(s); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refer); else refer();

  var me = session();
  window.VBLearn = { signedIn: !!me, loginUrl: toLogin };

  /* Log in / My account link in the page menu */
  function navLink() {
    var nav = document.getElementById('vb-nav-links') || document.querySelector('nav .nav-links');
    if (!nav || document.getElementById('navAccountLink')) return;
    var a = document.createElement('a');
    a.id = 'navAccountLink'; a.className = 'vb-acct';
    a.href = me ? '/account.html' : toLogin();
    a.textContent = me ? 'My account' : 'Log in';
    a.setAttribute('style', 'border:1px solid currentColor;border-radius:8px;padding:6px 12px;color:#1f3d30;font-weight:600;white-space:nowrap');
    nav.appendChild(a);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', navLink); else navLink();

  /* ---------------- signed out ---------------- */
  if (!me) {
    wipe();
    try { var hs = document.createElement('style'); hs.textContent = '.progress-bar-wrap{display:none!important}'; document.head.appendChild(hs); } catch (e) {}
    if (GATED.test(path)) {
      document.documentElement.style.display = 'none';
      try { sessionStorage.setItem('vb_login_reason', 'course'); } catch (e) {}
      location.replace(toLogin());
      return;
    }
    if (OPEN_COURSE.test(path)) {
      var show = function () { nudge(); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
    }
    return;
  }

  /* ---------------- signed in ---------------- */
  try {
    if (me.uid && localStorage.getItem(OWNER) !== me.uid) {   // another account used this browser before
      localStorage.removeItem(KEY); localStorage.removeItem(BKEY); localStorage.setItem(OWNER, me.uid);
    }
  } catch (e) {}

  function readJSON(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  var rawSet = Storage.prototype.setItem;
  function writeJSON(k, v) { try { rawSet.call(localStorage, k, JSON.stringify(v)); } catch (e) {} }

  function mergeCourses(a, b) {
    var out = {}, ids = {};
    Object.keys(a || {}).forEach(function (k) { ids[k] = 1; });
    Object.keys(b || {}).forEach(function (k) { ids[k] = 1; });
    Object.keys(ids).forEach(function (id) {
      var x = (a || {})[id] || {}, y = (b || {})[id] || {};
      var mods = {}; (x.modules_completed || []).concat(y.modules_completed || []).forEach(function (m) { if (typeof m === 'string') mods[m] = 1; });
      var qz = {}, qa = x.quizzes || {}, qb = y.quizzes || {};
      Object.keys(qa).concat(Object.keys(qb)).forEach(function (q) {
        var p = qa[q] || {}, r = qb[q] || {};
        qz[q] = { best_score: Math.max(+p.best_score || 0, +r.best_score || 0), attempts: Math.max(+p.attempts || 0, +r.attempts || 0),
                  passed: !!(p.passed || r.passed), last_total: p.last_total || r.last_total || null };
      });
      function earliest(u, v) { return !u ? (v || null) : !v ? u : (u < v ? u : v); }
      out[id] = { started_at: earliest(x.started_at, y.started_at), modules_completed: Object.keys(mods).sort(), quizzes: qz,
                  completed_at: earliest(x.completed_at, y.completed_at), certificate_id: x.certificate_id || y.certificate_id || null,
                  name_on_certificate: x.name_on_certificate || y.name_on_certificate || null };
    });
    return out;
  }
  function mergeBlogs(a, b) {
    var seen = {};
    (a || []).concat(b || []).forEach(function (r) {
      if (!r || !r.slug) return;
      if (!seen[r.slug] || (r.read_at && r.read_at < seen[r.slug].read_at)) seen[r.slug] = { slug: r.slug, title: String(r.title || '').slice(0, 200), read_at: r.read_at || null };
    });
    return Object.keys(seen).map(function (k) { return seen[k]; }).sort(function (x, y) { return (y.read_at || '').localeCompare(x.read_at || ''); }).slice(0, 300);
  }

  /* shared auth loader (also used by verbatra-certificate.js) */
  function loadScript(src) {
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
  }
  window.VBLoadAuth = window.VBLoadAuth || function () {
    if (window.VBAuth) return Promise.resolve(window.VBAuth);
    if (!window.__vbAuthP) {
      window.__vbAuthP = ((window.supabase && window.supabase.createClient) ? Promise.resolve() : loadScript(SDK))
        .then(function () { return window.VBAuth ? null : loadScript('/verbatra-auth.js'); })
        .then(function () { if (!window.VBAuth) throw new Error('auth'); return window.VBAuth; });
    }
    return window.__vbAuthP;
  };

  var started = JSON.stringify([readJSON(KEY, {}), readJSON(BKEY, [])]);
  var syncing = null, again = false;
  function sync(first) {
    if (syncing) { again = true; return syncing; }
    syncing = window.VBLoadAuth().then(function (A) {
      var sb = A.supabase; if (!sb) return;
      return A.getSession().then(function (s) {
        if (!s) { wipe(); return; }                       // session ended: stop recording
        var uid = s.user.id;
        return sb.from('learning_progress').select('courses,blogs_read').eq('user_id', uid).maybeSingle().then(function (r) {
          if (r.error) return;
          var srv = r.data || { courses: {}, blogs_read: [] };
          var c = mergeCourses(srv.courses, readJSON(KEY, {})), b = mergeBlogs(srv.blogs_read, readJSON(BKEY, []));
          writeJSON(KEY, c); writeJSON(BKEY, b);
          var changedServer = JSON.stringify(c) !== JSON.stringify(mergeCourses(srv.courses, {})) || JSON.stringify(b) !== JSON.stringify(mergeBlogs(srv.blogs_read, [])) || !r.data;
          var p = changedServer ? sb.from('learning_progress').upsert({ user_id: uid, courses: c, blogs_read: b, updated_at: new Date().toISOString() }) : null;
          // progress from another device arrived: show it on pages that display progress
          if (first && JSON.stringify([c, b]) !== started && /^\/(courses|course-(?!verify)[a-z0-9-]+)\.html$/.test(path) && !/-(m|q)\d+\.html$/.test(path)) {
            try { if (!sessionStorage.getItem('vb_synced_reload')) { sessionStorage.setItem('vb_synced_reload', '1'); location.reload(); } } catch (e) {}
          }
          return p;
        });
      });
    }).catch(function () {}).then(function () { syncing = null; if (again) { again = false; sync(false); } });
    return syncing;
  }
  var timer = null;
  function later() { clearTimeout(timer); timer = setTimeout(function () { sync(false); }, 700); }
  Storage.prototype.setItem = function (k, v) {
    rawSet.apply(this, arguments);
    if (this === window.localStorage && (k === KEY || k === BKEY)) later();
  };
  window.addEventListener('pagehide', function () { if (timer) { clearTimeout(timer); sync(false); } });
  window.VBLearn.sync = function () { return sync(false); };
  // wait for the page's own scripts (some pages load the Supabase SDK at the end of <body>)
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { sync(true); }); else sync(true);

  /* blogs read: counted after 20 seconds on the page or reading most of it */
  if (BLOG.test(path)) {
    var done = false, t0 = Date.now();
    var mark = function () {
      if (done) return; done = true;
      var list = readJSON(BKEY, []), slug = path.slice(6, -5);
      var title = (document.querySelector('h1') || {}).textContent || document.title;
      writeJSON(BKEY, mergeBlogs(list, [{ slug: slug, title: String(title).trim(), read_at: new Date().toISOString() }]));
      later();
    };
    setTimeout(mark, 20000);
    window.addEventListener('scroll', function () {
      if (!done && Date.now() - t0 > 4000 && (window.innerHeight + window.scrollY) >= document.body.offsetHeight * 0.6) mark();
    }, { passive: true });
  }

  /* ---------------- the sign-in pop-up ---------------- */
  function nudge() {
    var k = 'vb_nudge_' + path;
    try { if (sessionStorage.getItem(k)) return; } catch (e) {}
    var isLanding = !/-m1\.html$|module-1\.html$/.test(path);
    var st = document.createElement('style');
    st.textContent = '.vbn-o{position:fixed;inset:0;background:rgba(3,6,14,.7);backdrop-filter:blur(4px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:18px}' +
      '.vbn{background:#0e1526;border:1px solid rgba(255,255,255,.11);border-radius:16px;max-width:440px;width:100%;padding:26px 24px 22px;box-shadow:0 24px 60px rgba(0,0,0,.6);font-family:"Inter","Hanken Grotesk",system-ui,sans-serif;color:#eaf0ff;text-align:left}' +
      '.vbn .t{font-size:10.5px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#d8b36a;margin-bottom:8px}' +
      '.vbn h2{font-family:"Fraunces",Georgia,serif;font-weight:600;font-size:23px;line-height:1.2;color:#eaf0ff;margin:0 0 10px}' +
      '.vbn p{font-size:14.5px;line-height:1.55;color:#9aa4c2;margin:0 0 12px}' +
      '.vbn ul{margin:0 0 16px 0;padding:0;list-style:none;font-size:14px;line-height:1.5}' +
      '.vbn li{display:flex;gap:9px;margin-bottom:6px;color:#c7cee0}.vbn li b{color:#6ea8ff}' +
      '.vbn .go{display:block;text-align:center;background:#6ea8ff;color:#06122b;border-radius:10px;padding:13px;font-weight:600;font-size:15px;text-decoration:none}' +
      '.vbn .later{display:block;width:100%;background:none;border:none;color:#9aa4c2;font:inherit;font-size:13.5px;margin-top:10px;padding:8px;cursor:pointer;text-decoration:underline}';
    document.head.appendChild(st);
    var o = document.createElement('div'); o.className = 'vbn-o'; o.id = 'vbNudge';
    o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-labelledby', 'vbnH');
    o.innerHTML = '<div class="vbn"><div class="t">Free course</div><h2 id="vbnH">Log in to save your progress</h2>' +
      '<p>Sign in with your email &mdash; a one-time code, no password. It takes under a minute.</p>' +
      '<ul><li><b>&#10003;</b><span>Your progress is saved to your account, on any device</span></li>' +
      '<li><b>&#10003;</b><span>Unlock every module and quiz (Module 2 onwards needs sign-in)</span></li>' +
      '<li><b>&#10003;</b><span>Earn your free badge and a verified certificate</span></li></ul>' +
      '<a class="go" id="vbnGo" href="' + toLogin() + '">Log in to start</a>' +
      '<button type="button" class="later" id="vbnLater">' + (isLanding ? 'Just browse for now' : 'Read Module 1 without saving') + '</button></div>';
    document.body.appendChild(o);
    var close = function () { try { sessionStorage.setItem(k, '1'); } catch (e) {} o.remove(); };
    document.getElementById('vbnLater').addEventListener('click', close);
    o.addEventListener('click', function (e) { if (e.target === o) close(); });
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); } });
    document.getElementById('vbnGo').focus();
  }
})();
