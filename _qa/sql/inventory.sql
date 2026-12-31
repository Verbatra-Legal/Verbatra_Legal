-- Everything in the public schema with its protection, for qc_coverage.py --supabase. Read-only; names only, no data.
-- table: rls / anon can select / authenticated can select. function: security definer / anon can run / authenticated can run.
select 'table' k, c.relname n, c.relrowsecurity::text rls, has_table_privilege('anon',c.oid,'SELECT')::text anon_r, has_table_privilege('authenticated',c.oid,'SELECT')::text auth_r
from pg_class c join pg_namespace s on s.oid=c.relnamespace where s.nspname='public' and c.relkind in ('r','v','m','p')
union all
select 'function', p.proname, p.prosecdef::text, has_function_privilege('anon',p.oid,'EXECUTE')::text, has_function_privilege('authenticated',p.oid,'EXECUTE')::text
from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='public'
  and not exists (select 1 from pg_depend d where d.objid=p.oid and d.deptype='e')
union all
select 'cron', jobname, active::text, schedule, '' from cron.job
order by 1,2;
