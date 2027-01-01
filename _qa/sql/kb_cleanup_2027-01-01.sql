-- DONE 1 Jan 2027 (Arnav ran it in the SQL editor after the 11:43 QA run): kb_chunks = 1152 = kb-source.json, 168 pages, ids 1092-1101 gone. Do NOT run again.
-- Verbatra - Ask Verbatra KB cleanup (prepared by the QA run of 1 Jan 2027, 11:43 IST). Run ONCE in the Supabase SQL editor.
-- After the reload of 1 Jan 2027 (entries 1127-1151), kb_chunks holds 1162 rows; kb-source.json has 1152 entries.
-- These 10 ids are the OLD rows of blog-dpdp-dpa-checklist.html (its text was corrected the same day; 10 new rows were loaded).
-- md5 proof run read-only on 1 Jan 2027: rows kept = kb-source.json multiset exactly (1152, 0 mismatches), 168 pages before and after.
-- Guard: a row is deleted only if a NEWER row of the same page exists, so the page can never lose all its rows.
delete from public.kb_chunks k
where k.id in (1092,1093,1094,1095,1096,1097,1098,1099,1100,1101)
  and k.source_url like '%/blog-dpdp-dpa-checklist.html'
  and exists (select 1 from public.kb_chunks n where n.source_url = k.source_url and n.id > k.id);
-- EXPECTED afterwards: select count(*) from public.kb_chunks;  -> 1152
