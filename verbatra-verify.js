/* ============================================================
   Verbatra — shared certificate verification

   Previously, verification read ONLY this browser's localStorage,
   so a certificate could never be verified by anyone except the
   person who took the course, on the exact device they used.
   That made the certificate useless to show an employer.

   Lookup order (first hit wins):
     1. /certificates.json      — public registry committed to the repo.
                                  Works for everyone, on every device.
     2. Supabase REST registry  — auto-populated when a certificate is
                                  issued. Silently skipped if not set up.
     3. localStorage            — the holder's own device (legacy).

   Exposes: window.VBVerify.lookup(id) -> Promise<result>
     result.status : "verified" | "notfound" | "malformed"
     result.record : { id, name, course, issued }   (when verified)
     result.source : "registry" | "supabase" | "device"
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

  /* ---------- 2. Supabase registry (optional) ---------- */
  function fromSupabase(id) {
    if (typeof fetch !== "function") return Promise.resolve(null);
    var url = SUPABASE_URL + "/rest/v1/certificates"
            + "?certificate_id=eq." + encodeURIComponent(id)
            + "&select=certificate_id,name_on_certificate,course_title,issued_at&limit=1";
    return fetch(url, {
      headers: {
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": "Bearer " + SUPABASE_ANON_KEY,
        "Accept": "application/json"
      }
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) {
        if (!rows || !rows.length) return null;
        var row = rows[0];
        return {
          id: id,
          name: row.name_on_certificate || "—",
          course: row.course_title || "Verbatra course",
          issued: row.issued_at || null
        };
      })
      .catch(function () { return null; });
  }

  /* ---------- 3. this device ---------- */
  function fromDevice(id) {
    try {
      var state = JSON.parse(localStorage.getItem("verbatra_courses") || "{}");
      var hit = null;
      Object.keys(state).forEach(function (courseId) {
        var c = state[courseId] || {};
        if (normaliseId(c.certificate_id) === id) {
          hit = {
            id: id,
            name: c.name_on_certificate || "—",
            course: c.course_title || titleFromCourseId(courseId),
            issued: c.completed_at || null
          };
        }
      });
      return Promise.resolve(hit);
    } catch (e) {
      return Promise.resolve(null);
    }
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
        return fromDevice(id).then(function (d) {
          if (d) return { status: "verified", record: d, source: "device" };
          return { status: "notfound", id: id };
        });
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

  /**
   * Best-effort: record a newly issued certificate in the shared registry
   * so it can be verified from any device. Never blocks, never throws.
   */
  function record(certId, name, courseTitle) {
    try {
      if (typeof fetch !== "function") return;
      fetch(SUPABASE_URL + "/rest/v1/certificates", {
        method: "POST",
        headers: {
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": "Bearer " + SUPABASE_ANON_KEY,
          "Content-Type": "application/json",
          "Prefer": "return=minimal,resolution=ignore-duplicates"
        },
        body: JSON.stringify({
          certificate_id: normaliseId(certId),
          name_on_certificate: name || "",
          course_title: courseTitle || "",
          issued_at: new Date().toISOString()
        })
      }).catch(function () {});
    } catch (e) {}
  }

  window.VBVerify = {
    lookup: lookup,
    record: record,
    formatDate: formatDate,
    normaliseId: normaliseId,
    ID_PATTERN: ID_PATTERN
  };
})();
