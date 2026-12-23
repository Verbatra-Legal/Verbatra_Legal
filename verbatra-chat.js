/* ============================================================
   Verbatra — "Ask Verbatra" RAG chat widget
   Calls the Supabase `chat` Edge Function (Gemini + pgvector).
   Self-contained: injects its own styles + DOM. Safe on every page.
   ============================================================ */
(function () {
  if (window.__vbChatLoaded) return; window.__vbChatLoaded = true;
  var CHAT_URL = "https://cgjlfxyhyesxrqvcvlyh.supabase.co/functions/v1/chat";
  var ANON = "sb_publishable_08MVwyP_KBAkcWQykYhEGA_YrbvSsM3";

  var css = `
  .vbc-fab{position:fixed;right:22px;bottom:22px;z-index:99998;display:flex;align-items:center;gap:10px;
    background:#0b1222;color:#eaf0ff;border:1px solid rgba(255,255,255,.14);border-radius:999px;
    padding:12px 18px 12px 14px;cursor:pointer;font-family:'Inter',system-ui,sans-serif;font-size:14px;font-weight:600;
    box-shadow:0 14px 40px -12px rgba(0,0,0,.6);transition:transform .2s,box-shadow .3s}
  .vbc-fab:hover{transform:translateY(-2px);box-shadow:0 18px 50px -12px rgba(110,168,255,.5)}
  .vbc-fab .ic{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;
    background:linear-gradient(135deg,#6ea8ff,#9b7bff);color:#06122b;font-size:16px}
  .vbc-fab .dot{width:7px;height:7px;border-radius:50%;background:#d8b36a;box-shadow:0 0 8px #d8b36a}
  .vbc-panel{position:fixed;right:22px;bottom:22px;z-index:99999;width:380px;max-width:calc(100vw - 32px);
    height:560px;max-height:calc(100vh - 44px);background:#0a1020;border:1px solid rgba(255,255,255,.12);
    border-radius:18px;box-shadow:0 30px 80px -20px rgba(0,0,0,.75);display:none;flex-direction:column;overflow:hidden;
    font-family:'Inter',system-ui,sans-serif}
  .vbc-panel.open{display:flex;animation:vbcIn .25s ease}
  @keyframes vbcIn{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:none}}
  .vbc-head{display:flex;align-items:center;justify-content:space-between;padding:15px 16px;
    background:#070b16;border-bottom:1px solid rgba(255,255,255,.1)}
  .vbc-head .t{display:flex;align-items:center;gap:10px;color:#eaf0ff;font-weight:700;font-size:15px;font-family:Georgia,serif}
  .vbc-head .t b{color:#d8b36a;font-weight:700}
  .vbc-head .t .av{width:26px;height:26px;border-radius:50%;background:linear-gradient(135deg,#6ea8ff,#9b7bff);
    display:grid;place-items:center;color:#06122b;font-size:14px}
  .vbc-x{background:none;border:none;color:#8e98b5;cursor:pointer;font-size:20px;line-height:1;padding:4px}
  .vbc-x:hover{color:#eaf0ff}
  .vbc-hb{display:flex;align-items:center;gap:6px}
  .vbc-new{background:none;border:1px solid rgba(255,255,255,.16);color:#b9c3dc;border-radius:999px;font:600 11.5px/1 'Inter',system-ui,sans-serif;padding:6px 10px;cursor:pointer}
  .vbc-new:hover{color:#eaf0ff;border-color:#6ea8ff}
  .vbc-body{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:12px;background:#0a1020}
  .vbc-msg{max-width:88%;padding:11px 14px;border-radius:14px;font-size:14px;line-height:1.55;white-space:pre-wrap;word-wrap:break-word}
  .vbc-msg.u{align-self:flex-end;background:#6ea8ff;color:#06122b;font-weight:500;border-bottom-right-radius:4px}
  .vbc-msg.a{align-self:flex-start;background:rgba(255,255,255,.055);color:#dfe5f2;border:1px solid rgba(255,255,255,.1);border-bottom-left-radius:4px}
  .vbc-src{margin-top:8px;display:flex;flex-direction:column;gap:3px}
  .vbc-src a{font-size:12px;color:#d8b36a;text-decoration:none}
  .vbc-src a:hover{text-decoration:underline}
  .vbc-msg .vbc-link{color:#8fbcff;text-decoration:underline;word-break:break-all}
  .vbc-sug{margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,.1);display:flex;flex-direction:column;gap:6px;white-space:normal}
  .vbc-sug .lbl{font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:#8e98b5;margin-top:2px}
  .vbc-tool{display:flex;align-items:center;justify-content:space-between;gap:10px;text-decoration:none;background:rgba(110,168,255,.12);
    border:1px solid rgba(110,168,255,.35);border-radius:10px;padding:9px 11px;color:#eaf0ff;font-weight:600;font-size:13px;line-height:1.35}
  .vbc-tool b{flex:none;font-weight:600;color:#06122b;background:#6ea8ff;border-radius:999px;padding:5px 10px;font-size:12px}
  .vbc-tool:hover{border-color:#8fbcff}
  .vbc-chips{display:flex;flex-wrap:wrap;gap:6px}
  .vbc-chip{display:inline-block;text-decoration:none;font-size:12px;line-height:1.3;color:#f2dfb4;border:1px solid rgba(216,179,106,.45);
    background:rgba(216,179,106,.08);border-radius:999px;padding:5px 10px;cursor:pointer;font-family:inherit}
  .vbc-chip:hover{border-color:#d8b36a}
  .vbc-quick{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;white-space:normal}
  .vbc-quick button.vbc-chip{color:#cfe0ff;border-color:rgba(110,168,255,.4);background:rgba(110,168,255,.08)}
  .vbc-msg.u .vbc-link{color:#06122b}
  .vbc-src .lbl{font-size:10.5px;letter-spacing:.1em;text-transform:uppercase;color:#8e98b5;margin-top:4px}
  .vbc-typing{align-self:flex-start;display:flex;gap:4px;padding:12px 14px;background:rgba(255,255,255,.055);border-radius:14px;border-bottom-left-radius:4px}
  .vbc-typing i{width:7px;height:7px;border-radius:50%;background:#6ea8ff;display:block;animation:vbcB 1.2s infinite}
  .vbc-typing i:nth-child(2){animation-delay:.2s}.vbc-typing i:nth-child(3){animation-delay:.4s}
  @keyframes vbcB{0%,60%,100%{opacity:.3;transform:translateY(0)}30%{opacity:1;transform:translateY(-3px)}}
  .vbc-foot{padding:12px;border-top:1px solid rgba(255,255,255,.1);background:#070b16}
  .vbc-inrow{display:flex;gap:8px;align-items:flex-end}
  .vbc-in{flex:1;background:#0e1526;border:1px solid rgba(255,255,255,.14);border-radius:12px;color:#eaf0ff;
    font-family:inherit;font-size:14px;padding:11px 13px;resize:none;max-height:90px;outline:none}
  .vbc-in:focus{border-color:#6ea8ff}
  .vbc-send{background:#6ea8ff;color:#06122b;border:none;border-radius:12px;width:44px;height:44px;cursor:pointer;
    font-size:18px;flex:none;transition:background .2s}
  .vbc-send:hover{background:#8fbcff}.vbc-send:disabled{opacity:.5;cursor:default}
  .vbc-note{font-size:10.5px;color:#6b7591;text-align:center;margin-top:8px}
  @media(max-width:480px){.vbc-panel{left:8px;right:8px;bottom:8px;width:auto;max-width:none;height:calc(100vh - 16px);height:calc(100dvh - 16px);max-height:none}.vbc-fab{right:14px;bottom:14px}}
  @media print{.vbc-fab,.vbc-panel{display:none !important}}
  `;
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  var fab = document.createElement("button");
  fab.className = "vbc-fab";
  fab.innerHTML = '<span class="ic">✦</span> Ask Verbatra <span class="dot"></span>';
  document.body.appendChild(fab);

  var panel = document.createElement("div");
  panel.className = "vbc-panel";
  panel.innerHTML =
    '<div class="vbc-head"><div class="t"><span class="av">✦</span>Ask Verbatra<b>.</b></div><div class="vbc-hb"><button class="vbc-new" type="button" title="Start a new chat">New chat</button><button class="vbc-x" aria-label="Close">×</button></div></div>' +
    '<div class="vbc-body" id="vbcBody"></div>' +
    '<div class="vbc-foot"><div class="vbc-inrow"><textarea class="vbc-in" id="vbcIn" rows="1" placeholder="Ask about contracts, courses, clauses..."></textarea><button class="vbc-send" id="vbcSend">↑</button></div><div class="vbc-note">General information, not legal advice.</div></div>';
  document.body.appendChild(panel);

  var body = panel.querySelector("#vbcBody");
  var input = panel.querySelector("#vbcIn");
  var send = panel.querySelector("#vbcSend");
  var GREETING = "Hi, I am Ask Verbatra. Type a keyword like NDA, rent, cheque bounce or offer letter and I will suggest the right tool and the courses for it. Hindi, English ya Hinglish, jaise aap chahein.";
  var QUICK = ["NDA", "Rent agreement", "Cheque bounce", "Legal notice", "Offer letter", "DPDP / privacy", "Review my contract"];
  // The conversation: kept for this browser tab (sessionStorage), so it survives moving between pages, and the last
  // turns are sent with every question so the bot understands follow-ups.
  var KEY = "vbc_chat_v1", log = [];
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(log.slice(-30))); } catch (e) {} }
  function load() { try { var v = JSON.parse(sessionStorage.getItem(KEY) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function historyForServer() {
    return log.filter(function (m) { return (m.r === "u" || m.r === "a") && !m.sys; })
      .slice(-14).map(function (m) { return { role: m.r === "u" ? "user" : "assistant", text: m.t }; });
  }
  var shown = false;
  function render() {
    body.innerHTML = "";
    var g = addMsg("a", GREETING);
    var qk = document.createElement("div"); qk.className = "vbc-quick";
    QUICK.forEach(function (q) {
      var b = document.createElement("button"); b.type = "button"; b.className = "vbc-chip"; b.textContent = q;
      b.addEventListener("click", function () { if (busy) return; input.value = q; ask(); });
      qk.appendChild(b);
    });
    g.appendChild(qk);
    log.forEach(function (m) { addMsg(m.r, m.t, m.s, m.g); });
    shown = true;
  }

  function open() {
    panel.classList.add("open"); fab.style.display = "none";
    if (!shown) { log = load(); render(); }
    body.scrollTop = body.scrollHeight;
    setTimeout(function(){ input.focus(); }, 100);
  }
  function close() { panel.classList.remove("open"); fab.style.display = "flex"; }
  fab.addEventListener("click", open);
  panel.querySelector(".vbc-x").addEventListener("click", close);
  panel.querySelector(".vbc-new").addEventListener("click", function () { log = []; save(); render(); input.focus(); });

  var OURS = /^https:\/\/(www\.)?verbatra\.com\//;
  function addMsg(role, text, sources, sug) {
    var m = document.createElement("div"); m.className = "vbc-msg " + role;
    // verbatra.com links inside the text become tappable; everything else stays plain text (no HTML from the server)
    String(text).split(/(https:\/\/(?:www\.)?verbatra\.com\/[^\s<>"')]*)/).forEach(function (part, i) {
      if (i % 2 === 1) {
        var url = part.replace(/[.,;:!?]+$/, ""), tail = part.slice(url.length);
        var a = document.createElement("a"); a.href = url; a.textContent = url.replace(/^https:\/\/(www\.)?/, ""); a.className = "vbc-link";
        if (role === "a") { a.target = "_blank"; a.rel = "noopener"; }
        m.appendChild(a); if (tail) m.appendChild(document.createTextNode(tail));
      } else if (part) m.appendChild(document.createTextNode(part));
    });
    if (sources && sources.length) {
      var s = document.createElement("div"); s.className = "vbc-src";
      var lbl = document.createElement("div"); lbl.className = "lbl"; lbl.textContent = "Sources"; s.appendChild(lbl);
      sources.forEach(function (src) {
        if (!src || !/^https:\/\/(www\.)?verbatra\.com\//.test(String(src.url || ""))) return; // only our own pages
        var a = document.createElement("a"); a.href = src.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = src.title || src.url; s.appendChild(a);
      });
      if (s.querySelectorAll("a").length) m.appendChild(s);
    }
    if (role === "a" && sug && ((sug.tools && sug.tools.length) || (sug.courses && sug.courses.length))) m.appendChild(card(sug));
    body.appendChild(m); body.scrollTop = body.scrollHeight; return m;
  }
  // "Suggested tool" card + related course chips under an answer (data from the server's `suggest`, or the local fallback)
  function card(sug) {
    var c = document.createElement("div"); c.className = "vbc-sug";
    var lab = function (t) { var l = document.createElement("div"); l.className = "lbl"; l.textContent = t; c.appendChild(l); };
    var tools = (sug.tools || []).filter(function (t) { return t && OURS.test(String(t.url || "")); });
    if (tools.length) {
      lab(tools.length > 1 ? "Suggested tools" : "Suggested tool");
      tools.forEach(function (t) {
        var a = document.createElement("a"); a.className = "vbc-tool"; a.href = t.url; a.target = "_blank"; a.rel = "noopener";
        var n = document.createElement("span"); n.textContent = t.name; var go = document.createElement("b"); go.textContent = "Open tool \u2192";
        a.appendChild(n); a.appendChild(go); c.appendChild(a);
      });
    }
    var cs = (sug.courses || []).filter(function (x) { return x && OURS.test(String(x.url || "")); });
    var bl = (sug.blogs || []).filter(function (x) { return x && OURS.test(String(x.url || "")); });
    if (cs.length) {
      lab("Related courses (free)");
      var w = document.createElement("div"); w.className = "vbc-chips";
      cs.forEach(function (x) { var a = document.createElement("a"); a.className = "vbc-chip"; a.href = x.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = "\ud83c\udf93 " + x.title; w.appendChild(a); });
      c.appendChild(w);
    }
    if (bl.length) {
      lab("Read");
      var w2 = document.createElement("div"); w2.className = "vbc-chips";
      bl.forEach(function (x) { var a = document.createElement("a"); a.className = "vbc-chip"; a.href = x.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = x.title; w2.appendChild(a); });
      c.appendChild(w2);
    }
    return c;
  }

  // Local fallback: the same keyword matcher as the chat function, on /chat-catalog.json, so a keyword still gets its
  // tool and courses when the server cannot answer.
  var catP = null;
  function localSuggest(q, prev) {
    if (!catP) catP = fetch("/chat-catalog.json").then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    return catP.then(function (cat) { try { return cat ? vbSuggest(cat, q, prev) : null; } catch (e) { return null; } });
  }
  // Keyword matcher shared (copied) by the chat function and the widget. Keep both copies identical.
  function vbSuggest(cat, text, prevText) {
    var norm = function (s) { return " " + String(s || "").toLowerCase().replace(/&/g, " & ").replace(/[^a-z0-9&\u0900-\u097f]+/g, " ").replace(/\s+/g, " ").trim() + " "; };
    var has = function (t, k) { var n = norm(k); return n.length > 2 && t.indexOf(n) >= 0; };
    // one typo allowed in single words of 5+ letters ("agrement", "chek", "trademak"): delete / insert / swap / change
    var near = function (a, b) {
      if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false;
      var i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
      if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
      return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
    };
    var fuzzy = function (t, k) {
      var n = norm(k).trim(); if (n.indexOf(" ") >= 0 || n.length < 5 || !/^[a-z]+$/.test(n)) return false;
      return t.trim().split(" ").some(function (w) { return w.length >= 5 && near(w, n); });
    };
    var score = function (t, kws) {
      var s = 0, hits = 0;
      (kws || []).forEach(function (k) {
        var w = 1 + 2 * (norm(k).trim().split(" ").length - 1) + Math.min(norm(k).length, 20) / 20;
        if (has(t, k)) { hits++; s += w; } else if (fuzzy(t, k)) { hits++; s += 0.7 * w; }
      });
      return { s: s, hits: hits };
    };
    function run(t) {
      var tools = cat.tools.map(function (x) { var a = score(t, x.names), b = score(t, x.keywords); return { x: x, r: { s: 6 * a.s + b.s, hits: a.hits + b.hits } }; })
        .filter(function (o) { return o.r.s > 0; }).sort(function (a, b) { return b.r.s - a.r.s; });
      var courses = cat.courses.map(function (x) { return { x: x, r: score(t, x.keywords) }; })
        .filter(function (o) { return o.r.s > 0; }).sort(function (a, b) { return b.r.s - a.r.s; });
      return { tools: tools, courses: courses };
    }
    var t = norm(text), m = run(t);
    if (!m.tools.length && !m.courses.length && prevText) { t = norm(prevText); m = run(t); }  // vague follow-up: stay on the topic
    if (!m.tools.length && !m.courses.length) return null;
    var pick = [];
    if (m.tools.length) { pick.push(m.tools[0].x); if (m.tools[1] && m.tools[1].r.s >= 0.8 * m.tools[0].r.s) pick.push(m.tools[1].x); }
    var byId = {}; cat.courses.forEach(function (c) { byId[c.id] = c; });
    var cs = [];
    var addC = function (c) { if (c && cs.indexOf(c) < 0 && cs.length < 3) cs.push(c); };
    m.courses.filter(function (o) { return o.r.s >= 3; }).forEach(function (o) { addC(o.x); });  // strong direct course match first
    pick.forEach(function (tool, i) { (tool.courses || []).slice(0, i ? 1 : 3).forEach(function (id) { addC(byId[id]); }); });
    m.courses.forEach(function (o) { addC(o.x); });
    var bySlug = {}; cat.blogs.forEach(function (b) { bySlug[b.slug] = b; });
    var bl = [];
    pick.forEach(function (tool) { (tool.blogs || []).forEach(function (s) { if (bySlug[s] && bl.indexOf(bySlug[s]) < 0) bl.push(bySlug[s]); }); });
    if (!bl.length) cat.blogs.forEach(function (b) { if (score(t, b.keywords).hits >= 2 && bl.length < 1) bl.push(b); });
    return {
      tools: pick.map(function (x) { return { id: x.id, name: x.name, url: "https://www.verbatra.com" + x.url, about: x.about, steps: x.steps }; }),
      courses: cs.map(function (c) { return { id: c.id, title: c.title, url: "https://www.verbatra.com" + c.url, modules: c.modules }; }),
      blogs: bl.slice(0, 1).map(function (b) { return { title: b.title, url: "https://www.verbatra.com" + b.url }; })
    };
  }

  function typing(on) {
    var t = body.querySelector(".vbc-typing");
    if (on && !t) { t = document.createElement("div"); t.className = "vbc-typing"; t.innerHTML = "<i></i><i></i><i></i>"; body.appendChild(t); body.scrollTop = body.scrollHeight; }
    else if (!on && t) t.remove();
  }
  function say(role, text, sources, sys, sug) {
    addMsg(role, text, sources, sug);
    log.push({ r: role, t: text, s: sources && sources.length ? sources : undefined, sys: sys || undefined, g: sug || undefined }); save();
  }
  function lastUserText() { for (var i = log.length - 1; i >= 0; i--) if (log[i].r === "u") return log[i].t; return ""; }

  var busy = false;
  async function ask() {
    var q = input.value.trim(); if (!q || busy) return;
    var history = historyForServer(), prev = lastUserText();
    input.value = ""; input.style.height = "auto";
    say("u", q); busy = true; send.disabled = true; typing(true);
    try {
      var ctl = window.AbortController ? new AbortController() : null;
      var timer = ctl ? setTimeout(function () { ctl.abort(); }, 60000) : null; // never leave the dots spinning
      var r = await fetch(CHAT_URL, { method: "POST", headers: { "Content-Type": "application/json", "apikey": ANON, "Authorization": "Bearer " + ANON }, body: JSON.stringify({ question: q, history: history }), signal: ctl ? ctl.signal : undefined });
      if (timer) clearTimeout(timer);
      var j = await r.json(); typing(false);
      // a "busy" fallback reply is shown but not sent back as conversation history
      if (j.answer) say("a", j.answer, j.sources, j.degraded ? 1 : 0, j.suggest || null);
      else { var sg = await localSuggest(q, prev); say("a", sg ? "I could not write an answer right now, but this should help:" : "Sorry, something went wrong. Please try again in a moment.", null, 1, sg); }
    } catch (e) {
      typing(false);
      var sg2 = await localSuggest(q, prev);
      say("a", sg2 ? "I could not reach the server just now, but this should help:" : "I could not reach the server. Please check your connection and try again.", null, 1, sg2);
    }
    busy = false; send.disabled = false; input.focus();
  }
  send.addEventListener("click", ask);
  input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(); } });
  input.addEventListener("input", function () { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 90) + "px"; });
})();
