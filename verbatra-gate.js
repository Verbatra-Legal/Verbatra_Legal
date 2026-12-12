/* Verbatra tool gate: sign-in is required to use any generator / review tool.
   Runs synchronously in <head>. A signed-in browser holds a Supabase session in
   localStorage (key "sb-<project>-auth-token"); without one we send the visitor
   to /login.html and bring them straight back after the email-OTP step. */
(function () {
  try {
    var signedIn = false;
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (/^sb-.+-auth-token$/.test(k)) {
        var v = JSON.parse(localStorage.getItem(k) || "null");
        if (v && (v.access_token || v.refresh_token || (v.currentSession && v.currentSession.access_token))) {
          signedIn = true;
          break;
        }
      }
    }
    if (signedIn) return;
  } catch (e) { /* storage blocked: fall through to login */ }
  document.documentElement.style.display = "none";
  var back = location.pathname + location.search;
  location.replace("/login.html?redirect=" + encodeURIComponent(back));
})();
