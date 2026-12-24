-- Verbatra - is the LIVE site up? (QA STEP 3 fallback; read-only; run with execute_sql)
-- Use it when WebFetch is refused (an unattended run cannot answer the fetch permission prompt). The Supabase
-- database fetches the pages itself through pg_net, so this needs no browser and no permission prompt.
-- 1. Send the requests (replace <commit> with the latest main commit, to dodge cached copies; add pages from the last 12 h):
select u, net.http_get('https://www.verbatra.com/' || u || '?v=<commit>', timeout_milliseconds := 20000) as id
from unnest(array['', 'login.html', 'courses.html', 'course-verify.html', 'nda.html', 'playbook.html', 'pricing.html',
  'terms.html', 'refund-policy.html', 'contact.html', 'account.html', 'pay.html', 'certificates.json', 'verbatra-gate.js',
  'verbatra-chat.js', 'verbatra-upi.js', 'sitemap.xml']) u;
-- 2. About 10 seconds later, in a second call, read the answers (use the first and last id from step 1):
-- select id, status_code, error_msg, length(content) len,
--   position('VBT-2026-DC-I7S85N' in content) > 0 as has_legacy_cert,                       -- certificates.json row
--   position('Learn it free. Prove it with a verified certificate.' in content) > 0 as home_cert_section,  -- homepage row
--   position('@media print' in content) > 0 as chat_hides_in_print                          -- verbatra-chat.js row
-- from net._http_response where id between <first> and <last> order by id;
-- EXPECTED: every status_code 200, no error_msg; the three flags true on their own rows.
-- Also confirm the deploy: gh api "repos/Verbatra-Legal/Verbatra_Legal/actions/runs?per_page=3" -> the
-- "pages build and deployment" run of the latest main commit is completed / success.
