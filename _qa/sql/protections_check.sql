-- Verbatra — Supabase protections check (run by the QA task with execute_sql; read-only).
-- Expected results are listed in _qa/STATE.md "Supabase — expected protections".
-- NOTE: has_function_privilege() includes the PUBLIC pseudo-role. A plain
-- `revoke ... from anon, authenticated` does NOT remove the default PUBLIC EXECUTE grant,
-- so always check proacl / has_function_privilege, and revoke from public too.

-- 1. Functions: security definer, search_path, who can execute
select p.proname, pg_get_function_identity_arguments(p.oid) args, p.prosecdef secdef, p.proconfig,
       has_function_privilege('anon', p.oid, 'execute') anon_x,
       has_function_privilege('authenticated', p.oid, 'execute') auth_x,
       p.proacl::text acl
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in
 ('get_usage_status','consume_credit','verify_certificate','credential_stats','recent_credentials',
  'top_learners','vb_mask_name','firstbuy_eligible','handle_new_user','rls_auto_enable','vb_free_limit','match_kb_chunks',
  'referral_join','referral_settle','referral_take','referral_open','vb_norm_email')
order by 1;
-- expected: match_kb_chunks anon_x=false auth_x=false (service_role only);
-- get_usage_status/consume_credit auth only; firstbuy_eligible/handle_new_user/rls_auto_enable neither.

-- 2. Tables: RLS, anon/authenticated grants, policies
select c.relname, c.relrowsecurity rls,
 (select string_agg(distinct privilege_type, ',') from information_schema.role_table_grants g
   where g.table_schema='public' and g.table_name=c.relname and g.grantee='anon') anon_priv,
 (select string_agg(distinct privilege_type, ',') from information_schema.role_table_grants g
   where g.table_schema='public' and g.table_name=c.relname and g.grantee='authenticated') auth_priv,
 (select string_agg(p.polname||':'||p.polcmd::text||':'||array_to_string(array(select rolname::text from pg_roles where oid = any(p.polroles)),'/'), '; ')
   from pg_policy p where p.polrelid=c.oid) policies
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind='r' order by 1;
-- expected: kb_chunks, kb_admin, legal_openings_cache, referral_codes, referrals, referral_rewards, learner_answers, newsletter_choices -> rls=true, anon_priv/auth_priv null, no policies (service role only).

-- 3. RAG KB completeness: compare with the number of entries in kb-source.json (a JSON array)
select count(*) kb_chunks, count(distinct source_url) kb_pages from public.kb_chunks;
