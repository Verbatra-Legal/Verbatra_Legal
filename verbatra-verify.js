/* ============================================================
   Verbatra — shared certificate verification

   Previously, verification read ONLY this browser's localStorage,
   so a certificate could never be verified by anyone except the
   person who took the course, on the exact device they used.
   That made the certificate useless to show an employer.

   Lookup order (first hit wins):
     1. /certificates.json      — public registry committed to the repo.
                                  Works for everyone, on every device.
     2. Supabase verify_certificate(id) — every certificate the server has
                                  issued. Only one id can be checked at a
                                  time; the list of holders is private.
   Certificates are issued only by the server (paid, or free with a plan),
   so a browser's own storage is never trusted for verification.

   Exposes: window.VBVerify.lookup(id) -> Promise<result>
     result.status : "verified" | "notfound" | "malformed"
     result.record : { id, name, course, issued }   (when verified)
     result.source : "registry" | "supabase"
   ============================================================ */

(function () {
  "use strict";

  var SUPABASE_URL = "https://cgjlfxyhyesxrqvcvlyh.supabase.co";
  var SUPABASE_ANON_KEY = "sb_publishable_08MVwyP_KBAkcWQykYhEGA_YrbvSsM3";

  var ID_PATTERN = /^VBT-\d{4}-[A-Z0-9]{1,8}-[A-Z0-9]{4,12}$/;

  var COURSE_TITLES = {
    "contract-law-essentials": "Indian Contract Law Essentials",
    "nda-drafting": "NDA Drafting Masterclass",
    "msa-india": "MSAs for Indian Businesses",
    "dpdp-compliance": "DPDP Act 2023 Compliance",
    "employment-law": "Indian Employment Law",
    "poa-drafting": "Power of Attorney Drafting",
    "sale-deed": "Sale Deeds & Conveyance",
    "legal-notices": "Legal Notices & Pre-Litigation",
    "section-138": "Negotiable Instruments & Section 138",
    "founders-agreement": "Founders' Agreements"
  };

  function normaliseId(raw) {
    return String(raw || "").trim().toUpperCase().replace(/\s+/g, "");
  }

  function titleFromCourseId(courseId) {
    if (!courseId) return "Verbatra course";
    if (COURSE_TITLES[courseId]) return COURSE_TITLES[courseId];
    return String(courseId).split("-").map(function (w) {
      return w ? w.charAt(0).toUpperCase() + w.slice(1) : w;
    }).join(" ");
  }

  /* ---------- 1. static registry ---------- */
  function fromRegistry(id) {
    if (typeof fetch !== "function") return Promise.resolve(null);
    return fetch("/certificates.json", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data) return null;
        var list = data.certificates || [];
        for (var i = 0; i < list.length; i++) {
          if (normaliseId(list[i].id) === id) {
            return {
              id: id,
              name: list[i].name || "—",
              course: list[i].course || "Verbatra course",
              issued: list[i].issued || null
            };
          }
        }
        return null;
      })
      .catch(function () { return null; });
  }

  /* ---------- 2. Supabase registry: one id at a time (the list itself is private) ---------- */
  function fromSupabase(id) {
    if (typeof fetch !== "function") return Promise.resolve(null);
    return fetch(SUPABASE_URL + "/rest/v1/rpc/verify_certificate", {
      method: "POST",
      headers: {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": "Bearer " + SUPABASE_ANON_KEY,
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify({ p_id: id })
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.found) return null;
        return { id: d.id || id, name: d.name || "—", course: d.course || "Verbatra course", issued: d.issued || null };
      })
      .catch(function () { return null; });
  }

  /* ---------- public ---------- */
  function lookup(rawId) {
    var id = normaliseId(rawId);
    if (!id) return Promise.resolve({ status: "malformed", reason: "empty" });
    if (!ID_PATTERN.test(id)) return Promise.resolve({ status: "malformed", reason: "format", id: id });

    return fromRegistry(id).then(function (r) {
      if (r) return { status: "verified", record: r, source: "registry" };
      return fromSupabase(id).then(function (s) {
        if (s) return { status: "verified", record: s, source: "supabase" };
        return { status: "notfound", id: id };
      });
    });
  }

  function formatDate(value) {
    if (!value) return null;
    try {
      var d = new Date(value);
      if (isNaN(d.getTime())) return String(value);
      return d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
    } catch (e) { return String(value); }
  }

  window.VBVerify = {
    lookup: lookup,
    formatDate: formatDate,
    normaliseId: normaliseId,
    ID_PATTERN: ID_PATTERN
  };
})();
