-- DONE 31 Dec 2026 (QA 23:43): these 120 rows were removed after the md5 proof, together with the 89 old rows of the pages refreshed that night. Do NOT run again.
-- Verbatra - Ask Verbatra KB cleanup (prepared by the QA run of 22 Dec 2026, 23:43 IST). Run ONCE in the Supabase SQL editor.
-- kb_chunks holds 955 rows; kb-source.json has 835 entries. These 120 ids are old copies of the 25 re-loaded pages
-- (54 rows whose text is no longer in kb-source.json, 66 exact duplicates of a newer row). Computed by md5(content)
-- against kb-source.json at commit aacb2ae: for every text the newest rows are kept, as many as kb-source.json has.
-- Guard: a row is deleted only if a NEWER row of the same page exists, so no page can lose all its rows.
delete from public.kb_chunks k
where k.id in (301,302,303,304,305,306,307,308,309,310,510,511,512,513,514,515,516,517,518,519,520,521,522,523,524,525,526,527,528,529,530,531,532,533,534,535,536,537,538,539,540,541,542,543,544,545,546,547,548,549,550,551,552,553,554,555,556,557,558,559,560,561,562,563,564,565,566,567,568,569,570,571,572,573,574,575,576,577,578,579,580,581,582,583,584,585,586,587,588,589,590,591,592,593,594,595,596,852,853,854,855,856,953,954,955,956,957,958,959,960,961,962,963,964,965,966,967,968,969,970)
  and exists (select 1 from public.kb_chunks n where n.source_url = k.source_url and n.id > k.id);
-- EXPECTED afterwards: select count(*) from public.kb_chunks;  -> 1107 (since 30 Dec 2026 23:43: kb-source.json has 1107 entries after the
-- later courses and blogs were added and loaded; the 120 ids above are unchanged, new rows all have higher ids; md5 proof re-run 28 Dec 11:43)
