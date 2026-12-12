/* Verbatra tool gate: sign-in is required to use any generator / review tool.
   Runs synchronously in <head>. A signed-in browser holds a Supabase session in
   localStorage (key "sb-<project>-auth-token"); without one we send the visitor
   to /login.html and bring them straight back after the email-OTP step. */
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
  } catch (e) { /* storage blocked: fall through to login */ }
  document.documentElement.style.display = "none";
  var back = location.pathname + location.search;
  location.replace("/login.html?redirect=" + encodeURIComponent(back));
})();
