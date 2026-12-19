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
  .vbc-body{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:12px;background:#0a1020}
  .vbc-msg{max-width:88%;padding:11px 14px;border-radius:14px;font-size:14px;line-height:1.55;white-space:pre-wrap;word-wrap:break-word}
  .vbc-msg.u{align-self:flex-end;background:#6ea8ff;color:#06122b;font-weight:500;border-bottom-right-radius:4px}
  .vbc-msg.a{align-self:flex-start;background:rgba(255,255,255,.055);color:#dfe5f2;border:1px solid rgba(255,255,255,.1);border-bottom-left-radius:4px}
  .vbc-src{margin-top:8px;display:flex;flex-direction:column;gap:3px}
  .vbc-src a{font-size:12px;color:#d8b36a;text-decoration:none}
  .vbc-src a:hover{text-decoration:underline}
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
  @media(max-width:480px){.vbc-panel{right:8px;bottom:8px;height:calc(100vh - 16px)}.vbc-fab{right:14px;bottom:14px}}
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
    '<div class="vbc-head"><div class="t"><span class="av">✦</span>Ask Verbatra<b>.</b></div><button class="vbc-x" aria-label="Close">×</button></div>' +
    '<div class="vbc-body" id="vbcBody"></div>' +
    '<div class="vbc-foot"><div class="vbc-inrow"><textarea class="vbc-in" id="vbcIn" rows="1" placeholder="Ask about contracts, courses, clauses..."></textarea><button class="vbc-send" id="vbcSend">↑</button></div><div class="vbc-note">General information, not legal advice.</div></div>';
  document.body.appendChild(panel);

  var body = panel.querySelector("#vbcBody");
  var input = panel.querySelector("#vbcIn");
  var send = panel.querySelector("#vbcSend");
  var greeted = false;

  function open() {
    panel.classList.add("open"); fab.style.display = "none";
    if (!greeted) { greeted = true; addMsg("a", "Hi, I am Ask Verbatra. Ask me about contracts, clauses, our document tools or courses, and I will answer from Verbatra's library."); }
    setTimeout(function(){ input.focus(); }, 100);
  }
  function close() { panel.classList.remove("open"); fab.style.display = "flex"; }
  fab.addEventListener("click", open);
  panel.querySelector(".vbc-x").addEventListener("click", close);

  function addMsg(role, text, sources) {
    var m = document.createElement("div"); m.className = "vbc-msg " + role; m.textContent = text;
    if (sources && sources.length) {
      var s = document.createElement("div"); s.className = "vbc-src";
      var lbl = document.createElement("div"); lbl.className = "lbl"; lbl.textContent = "Sources"; s.appendChild(lbl);
      sources.forEach(function (src) { var a = document.createElement("a"); a.href = src.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = src.title || src.url; s.appendChild(a); });
      m.appendChild(s);
    }
    body.appendChild(m); body.scrollTop = body.scrollHeight; return m;
  }
  function typing(on) {
    var t = body.querySelector(".vbc-typing");
    if (on && !t) { t = document.createElement("div"); t.className = "vbc-typing"; t.innerHTML = "<i></i><i></i><i></i>"; body.appendChild(t); body.scrollTop = body.scrollHeight; }
    else if (!on && t) t.remove();
  }

  async function ask() {
    var q = input.value.trim(); if (!q) return;
    input.value = ""; input.style.height = "auto";
    addMsg("u", q); send.disabled = true; typing(true);
    try {
      var r = await fetch(CHAT_URL, { method: "POST", headers: { "Content-Type": "application/json", "apikey": ANON, "Authorization": "Bearer " + ANON }, body: JSON.stringify({ question: q }) });
      var j = await r.json(); typing(false);
      if (j.answer) addMsg("a", j.answer, j.sources);
      else addMsg("a", "Sorry, something went wrong. Please try again in a moment.");
    } catch (e) { typing(false); addMsg("a", "I could not reach the server. Please check your connection and try again."); }
    send.disabled = false; input.focus();
  }
  send.addEventListener("click", ask);
  input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); ask(); } });
  input.addEventListener("input", function () { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 90) + "px"; });
})();
