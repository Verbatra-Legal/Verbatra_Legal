/* ============================================================
   Verbatra — shared auth module (email OTP single sign-in)

   Include on any page that needs login state, right after the
   Supabase CDN script tag:

   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js"></script>
   <script src="/verbatra-auth.js"></script>

   NOTES
   - BILLING SWITCH: BILLING_LIVE below. While false, Verbatra is on
     complimentary access (no usage limit, no checkout). Set it to true
     once Razorpay keys, plan IDs and the webhook are configured in
     Supabase; then free accounts get FREE_LIMIT credits (downloads) a month and
     subscribers are unlimited (see /account.html and /pricing.html).
   - window.VBAuth is ALWAYS defined, even if the Supabase SDK fails
     to load. In that case VBAuth.available === false and the site
     still works (logged-out), instead of throwing and killing the
     page script.
   ============================================================ */

(function () {
  "use strict";

  /* ---- Supabase project (public values, safe in client code) ---- */
  var SUPABASE_URL = "https://cgjlfxyhyesxrqvcvlyh.supabase.co";
  var SUPABASE_ANON_KEY = "sb_publishable_08MVwyP_KBAkcWQykYhEGA_YrbvSsM3";

  /* ---- Billing switch (see NOTES above) ---- */
  var BILLING_LIVE = true;
  var FREE_LIMIT = 5;

  var sdkReady = !!(window.supabase && window.supabase.createClient);
  var sb = null;

  if (sdkReady) {
    try {
      sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          // Lets a magic-link click (…#access_token=…) complete the sign-in.
          detectSessionInUrl: true,
          flowType: "implicit"
        }
      });
    } catch (e) {
      sdkReady = false;
      sb = null;
    }
  }

  if (!sdkReady) {
    console.warn("Verbatra auth: Supabase SDK unavailable — running signed-out. Site remains fully usable.");
  }

  /* ---------------- session ---------------- */

  function getSession() {
    if (!sb) return Promise.resolve(null);
    return sb.auth.getSession()
      .then(function (r) { return (r && r.data && r.data.session) || null; })
      .catch(function () { return null; });
  }

  function getUser() {
    return getSession().then(function (s) { return s ? s.user : null; });
  }

  function getEmail() {
    return getUser().then(function (u) { return u ? u.email : null; });
  }

  function signOut() {
    var done = sb ? sb.auth.signOut().catch(function () {}) : Promise.resolve();
    return Promise.resolve(done).then(function () { window.location.href = "/"; });
  }

  /* ---------------- email OTP sign-in ----------------
     Supabase sends whatever the "Magic Link" email template contains.
     If the template includes {{ .Token }} the user gets a 6-digit code;
     if it includes {{ .ConfirmationURL }} they get a clickable link.
     Both paths are supported — see SUPABASE-SETUP.md.
  --------------------------------------------------- */

  function sendEmailOtp(email, redirectPath) {
    if (!sb) {
      return Promise.resolve({ ok: false, message: "Sign-in is temporarily unavailable. Please refresh and try again." });
    }
    var target = "/login.html";
    if (redirectPath) target += "?redirect=" + encodeURIComponent(redirectPath);

    return sb.auth.signInWithOtp({
      email: email,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: window.location.origin + target
      }
    }).then(function (r) {
      if (r && r.error) return { ok: false, message: friendlyAuthError(r.error) };
      return { ok: true };
    }).catch(function (e) {
      return { ok: false, message: friendlyAuthError(e) };
    });
  }

  function verifyEmailOtp(email, token) {
    if (!sb) {
      return Promise.resolve({ ok: false, message: "Sign-in is temporarily unavailable. Please refresh and try again." });
    }
    var clean = String(token || "").replace(/\s+/g, "");
    return sb.auth.verifyOtp({ email: email, token: clean, type: "email" })
      .then(function (r) {
        if (r && r.error) return { ok: false, message: friendlyAuthError(r.error) };
        return { ok: true, session: r && r.data ? r.data.session : null };
      })
      .catch(function (e) { return { ok: false, message: friendlyAuthError(e) }; });
  }

  function friendlyAuthError(err) {
    var m = (err && (err.message || err.msg)) ? String(err.message || err.msg) : "Something went wrong.";
    var low = m.toLowerCase();
    if (low.indexOf("invalid") > -1 && low.indexOf("token") > -1) return "That code isn't right. Check it and try again, or send a new one.";
    if (low.indexOf("expired") > -1) return "That code has expired. Send yourself a new one.";
    if (low.indexOf("rate") > -1 || low.indexOf("too many") > -1 || low.indexOf("seconds") > -1) return "Too many attempts. Wait a minute and try again.";
    if (low.indexOf("email") > -1 && low.indexOf("valid") > -1) return "That doesn't look like a valid email address.";
    if (low.indexOf("failed to fetch") > -1 || low.indexOf("network") > -1) return "Network problem — check your connection and try again.";
    return m;
  }

  function onAuthChange(cb) {
    if (!sb || typeof cb !== "function") return;
    try { sb.auth.onAuthStateChange(function (_e, session) { cb(session || null); }); } catch (e) {}
  }

  /* ---------------- navigation ---------------- */

  function currentPageUrl() {
    return window.location.pathname + window.location.search;
  }

  function goToLogin() {
    window.location.href = "/login.html?redirect=" + encodeURIComponent(currentPageUrl());
  }

  function goToUpgrade(msg) {
    window.location.href = "/account.html" + (msg ? "?msg=" + encodeURIComponent(msg) : "") + "#plans";
  }

  /**
   * Swaps the nav "Log In" link to "My Account" when signed in.
   * Expects an element with id="navAccountLink".
   */
  function paintNavAccountLink() {
    var link = document.getElementById("navAccountLink");
    if (!link) return;
    getSession().then(function (session) {
      if (session) {
        link.textContent = "My Account";
        link.href = "/account.html";
      } else {
        link.textContent = "Log In";
        link.href = "/login.html?redirect=" + encodeURIComponent(currentPageUrl());
      }
    });
  }

  /* ---------------- access & credits ----------------
     BILLING_LIVE false -> everyone unlimited (complimentary access).
     BILLING_LIVE true  -> Supabase RPCs get_usage_status / consume_credit
     (5 credits a month free, subscribers unlimited). If the RPC cannot be
     reached we fail OPEN so a backend hiccup never blocks a download.
  ---------------------------------------------------- */

  function complimentary(session) {
    return { authenticated: !!session, unlimited: true, plan: "complimentary", used: 0, limit: null, billingLive: false };
  }

  function getUsageStatus() {
    return getSession().then(function (session) {
      if (!BILLING_LIVE || !sb) return complimentary(session);
      if (!session) return { authenticated: false, billingLive: true, limit: FREE_LIMIT };
      return sb.rpc("get_usage_status").then(function (r) {
        if (r.error || !r.data) return { authenticated: true, unlimited: true, plan: "unknown", error: true, billingLive: true };
        var d = r.data; d.billingLive = true; return d;
      }).catch(function () { return { authenticated: true, unlimited: true, plan: "unknown", error: true, billingLive: true }; });
    });
  }

  /* Charge one export. Resolves {allowed, unlimited, used, limit, reason}. */
  function chargeExport() {
    if (!BILLING_LIVE || !sb) return Promise.resolve({ allowed: true, unlimited: true, complimentary: true });
    return getSession().then(function (session) {
      if (!session) return { allowed: false, reason: "not_signed_in" };
      return sb.rpc("consume_credit").then(function (r) {
        if (r.error || !r.data) return { allowed: true, unlimited: true, error: true };
        return r.data;
      }).catch(function () { return { allowed: true, unlimited: true, error: true }; });
    });
  }

  /* Back-compat: resolves true/false and redirects when blocked. */
  function requireCreditAndProceed() {
    return chargeExport().then(function (r) {
      if (r.allowed) return true;
      if (r.reason === "not_signed_in") goToLogin();
      else goToUpgrade("You've used your " + FREE_LIMIT + " free credits this month. Upgrade for unlimited credits.");
      return false;
    });
  }

  function requireLoginGate() { return Promise.resolve(true); }

  /* Billing edge functions (Razorpay) */
  function callFunction(name, body) {
    return getSession().then(function (session) {
      if (!session) return { ok: false, status: 401, data: { error: "missing_auth" } };
      return fetch(SUPABASE_URL + "/functions/v1/" + name, {
        method: "POST",
        headers: { "Content-Type": "application/json", "apikey": SUPABASE_ANON_KEY, "Authorization": "Bearer " + session.access_token },
        body: JSON.stringify(body || {})
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (d) { return { ok: res.ok, status: res.status, data: d }; });
      }).catch(function () { return { ok: false, status: 0, data: { error: "network" } }; });
    });
  }

  window.VBAuth = {
    available: sdkReady,
    supabase: sb,
    getSession: getSession,
    getUser: getUser,
    getEmail: getEmail,
    signOut: signOut,
    sendEmailOtp: sendEmailOtp,
    verifyEmailOtp: verifyEmailOtp,
    onAuthChange: onAuthChange,
    paintNavAccountLink: paintNavAccountLink,
    goToLogin: goToLogin,
    goToUpgrade: goToUpgrade,
    getUsageStatus: getUsageStatus,
    requireCreditAndProceed: requireCreditAndProceed,
    requireLoginGate: requireLoginGate,
    chargeExport: chargeExport,
    callFunction: callFunction,
    billingLive: BILLING_LIVE,
    freeLimit: FREE_LIMIT
  };
})();
