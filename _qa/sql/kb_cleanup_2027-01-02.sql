-- Verbatra - Ask Verbatra KB cleanup (prepared by the QA run of 2 Jan 2027, 23:43 IST). Run ONCE.
-- blog-legal-checklist-for-startups.html was corrected that day (DPDP s.8(2) / s.5(1) wording, first-person claims cut).
-- Its 10 old entries were taken out of kb-source.json and 11 new chunks were appended (entries 1142-1152) and loaded
-- with kb-build. courses.html entry 1095 was edited in place (the passed "Live on 2 January" on the course 4 card) and
-- re-loaded. Before the delete kb_chunks holds 1164 rows; kb-source.json has 1153 entries.
-- Old rows: ids 311-320 (that blog, loaded in Dec 2026) and id 1625 (the old courses.html chunk).
-- Proof to run first (read-only): the md5(content) multiset of the rows that stay must equal kb-source.json:
--   select count(*), md5(string_agg(md5(content), ',' order by md5(content))) from public.kb_chunks where id not between 311 and 320 and id <> 1625;
--   -> 1153 and the same aggregate as kb-source.json (python: md5(','.join(sorted(md5(e['content']))))).
-- Guard: a row is deleted only if a NEWER row of the same page exists, so the page can never lose all its rows.
delete from public.kb_chunks k
where ((k.id between 311 and 320 and k.source_url = 'https://www.verbatra.com/blog-legal-checklist-for-startups.html')
    or (k.id = 1625 and k.source_url = 'https://www.verbatra.com/courses.html' and k.content like '%Live on 2 January%'))
  and exists (select 1 from public.kb_chunks n where n.source_url = k.source_url and n.id > 1671);  -- 1671 = highest id before the 2 Jan 2027 load
-- EXPECTED afterwards: select count(*), count(distinct source_url) from public.kb_chunks;  -> 1153, 168
