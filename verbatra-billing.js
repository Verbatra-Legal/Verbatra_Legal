/* ============================================================
   Verbatra — export billing hook for the tool pages.
   Load after the Supabase SDK and /verbatra-auth.js.

   VBCharge(fn) runs fn (the Word or PDF export) after charging one
   export credit. While billing is switched off in verbatra-auth.js it
   simply runs fn. When a free account has used its monthly allowance
   it shows an upgrade box instead of exporting.
   ============================================================ */
(function () {
  "use strict";

  var CSS =
    ".vbb-ov{position:fixed;inset:0;background:rgba(20,28,24,.55);display:flex;align-items:center;justify-content:center;z-index:100000;padding:18px}" +
    ".vbb-box{background:#fbf8f1;border:1px solid #d8cfbc;border-radius:14px;max-width:440px;width:100%;padding:26px 24px;font-family:'Hanken Grotesk',system-ui,sans-serif;color:#23211c;box-shadow:0 20px 60px rgba(0,0,0,.25)}" +
    ".vbb-box h3{font-family:'Fraunces',Georgia,serif;font-weight:500;font-size:22px;margin:0 0 8px;color:#1f3d30}" +
    ".vbb-box p{font-size:14px;line-height:1.55;margin:0 0 12px;color:#4a463e}" +
    ".vbb-off{background:rgba(31,61,48,.07);border-radius:8px;padding:10px 12px;font-size:13px;color:#1f3d30;margin:0 0 16px}" +
    ".vbb-row{display:flex;gap:10px;flex-wrap:wrap}" +
    ".vbb-btn{flex:1;min-width:140px;text-align:center;font-size:14px;font-weight:600;border-radius:8px;padding:11px 14px;cursor:pointer;text-decoration:none;border:1px solid #1f3d30}" +
    ".vbb-pri{background:#1f3d30;color:#f4efe4}.vbb-sec{background:transparent;color:#1f3d30}" +
    ".vbb-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:#1f3d30;color:#f4efe4;font:600 13px/1.4 'Hanken Grotesk',system-ui,sans-serif;padding:10px 16px;border-radius:999px;z-index:100000;box-shadow:0 8px 24px rgba(0,0,0,.2);max-width:92vw;text-align:center}";

  function injectCss() {
    if (document.getElementById("vbb-css")) return;
    var st = document.createElement("style"); st.id = "vbb-css"; st.textContent = CSS;
    document.head.appendChild(st);
  }

  function toast(text) {
    injectCss();
    var t = document.createElement("div"); t.className = "vbb-toast"; t.setAttribute("role", "status"); t.textContent = text;
    document.body.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 4200);
  }

  function showUpgrade(limit) {
    injectCss();
    var old = document.getElementById("vbbUpgrade"); if (old) old.parentNode.removeChild(old);
    var ov = document.createElement("div"); ov.className = "vbb-ov"; ov.id = "vbbUpgrade";
    ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-labelledby", "vbbH");
    ov.innerHTML =
      '<div class="vbb-box">' +
      '<h3 id="vbbH">You&rsquo;ve used your ' + (limit || 5) + ' free credits this month</h3>' +
      '<p>Your free credits reset on the 1st of next month. Subscribe for unlimited credits across every Verbatra tool, plus free verified certificates &mdash; cancel anytime.</p>' +
      '<div class="vbb-off">Plans from &#8377;999 a month. Save 30% on your first cycle with code <b>FIRSTBUY</b> (first purchase only).</div>' +
      '<div class="vbb-row"><a class="vbb-btn vbb-pri" href="/account.html#plans">See plans</a>' +
      '<button type="button" class="vbb-btn vbb-sec" id="vbbClose">Not now</button></div></div>';
    document.body.appendChild(ov);
    function close() { if (ov.parentNode) ov.parentNode.removeChild(ov); document.removeEventListener("keydown", esc); }
    function esc(e) { if (e.key === "Escape") close(); }
    document.getElementById("vbbClose").addEventListener("click", close);
    ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
    document.addEventListener("keydown", esc);
  }

  window.VBCharge = function (fn) {
    var A = window.VBAuth;
    if (!A || !A.billingLive || typeof A.chargeExport !== "function") { fn(); return; }
    A.chargeExport().then(function (r) {
      if (r && r.allowed === false) {
        if (r.reason === "not_signed_in") { A.goToLogin(); return; }
        showUpgrade(r.limit || A.freeLimit);
        return;
      }
      fn();
      if (r && !r.unlimited && typeof r.used === "number" && typeof r.limit === "number") {
        var left = Math.max(0, r.limit - r.used);
        toast(left === 0 ? "That was your last free credit this month." :
          left + " of " + r.limit + " free credits left this month.");
      }
    }).catch(function () { fn(); });
  };
  window.VBBilling = { showUpgrade: showUpgrade, toast: toast };
})();
