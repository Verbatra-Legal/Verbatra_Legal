/* Verbatra tool gate: sign-in is required to use any generator / review tool.
   Runs synchronously in <head>. A signed-in browser holds a Supabase session in
   localStorage (key "sb-<project>-auth-token"). Without one the tool stays hidden
   (html.vb-locked, rules in verbatra-skin.css) and the visitor sees the public intro,
   whose button goes to /login.html and brings them straight back after the email-OTP step.
   Do not turn this back into a redirect: search engines are always signed out, and a
   redirect to the noindex login page keeps every tool page out of Google. */
(function () {
  try {
    var signedIn = false, v = null;
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (/^sb-.+-auth-token$/.test(k)) {
        v = JSON.parse(localStorage.getItem(k) || "null");
        if (v && (v.access_token || v.refresh_token || (v.currentSession && v.currentSession.access_token))) {
          signedIn = true;
          break;
        }
      }
    }
    if (signedIn) {
      /* Pre-fill the email box of the download form with the signed-in email. */
      document.addEventListener("DOMContentLoaded", function () {
        try {
          var em = (v && v.user && v.user.email) || "";
          var box = document.querySelector('#leadForm input[name="email"]');
          if (em && box && !box.value) box.value = em;
        } catch (e) {}
      });
      return;
    }
  } catch (e) { /* storage blocked: stay locked */ }
  document.documentElement.classList.add("vb-locked");
  /* Keep any query string (campaign tags) on the way through sign-in. */
  document.addEventListener("DOMContentLoaded", function () {
    var b = document.querySelector(".vb-intro .vbi-btn");
    if (b && location.search) b.href = "/login.html?redirect=" + encodeURIComponent(location.pathname + location.search);
  });
})();
