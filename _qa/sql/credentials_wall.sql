-- Public, PII-safe read-path for the credentials wall (courses.html #wall)
-- and the verify-page register stats. Applied to project cgjlfxyhyesxrqvcvlyh
-- on 2026-12-14. The certificates table itself stays private (no anon RLS);
-- these SECURITY DEFINER functions return only masked / aggregate data.

create or replace function public.vb_mask_name(p_name text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_name is null or btrim(p_name) = '' then 'A Verbatra learner'
    when position(' ' in btrim(p_name)) = 0 then btrim(p_name)
    else split_part(btrim(p_name), ' ', 1) || ' '
         || upper(left(split_part(btrim(p_name), ' ',
              array_length(regexp_split_to_array(btrim(p_name), '\s+'), 1)), 1)) || '.'
  end
$$;

create or replace function public.recent_credentials(p_limit int default 12)
returns table(display_name text, course_title text, issued_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select public.vb_mask_name(c.name_on_certificate) as display_name,
         coalesce(nullif(btrim(c.course_title), ''), 'a Verbatra course') as course_title,
         c.issued_at
  from public.certificates c
  order by c.issued_at desc
  limit greatest(1, least(coalesce(p_limit, 12), 50))
$$;

create or replace function public.credential_stats()
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'certificates_issued', (select count(*)::int from public.certificates),
    'learners',            (select count(*)::int from public.profiles),
    'course_completions',  (
       select coalesce(sum(cnt), 0)::int from (
         select (select count(*) from jsonb_each(lp.courses) e
                 where (e.value ->> 'completed_at') is not null) as cnt
         from public.learning_progress lp
       ) s
    )
  )
$$;

revoke all on function public.recent_credentials(int) from public;
revoke all on function public.credential_stats() from public;
revoke all on function public.vb_mask_name(text) from public;
grant execute on function public.recent_credentials(int) to anon, authenticated;
grant execute on function public.credential_stats() to anon, authenticated;
grant execute on function public.vb_mask_name(text) to anon, authenticated;

-- Top-learners leaderboard (ranked by verified certificates per user, masked).
-- Legacy certificates have null user_id and are excluded, so this returns rows
-- only once certificates are issued under the user-linked model.
drop function if exists public.top_learners(int);
create or replace function public.top_learners(p_limit int default 5)
returns table(display_name text, credentials int)
language sql
stable
security definer
set search_path = public
as $$
  select public.vb_mask_name((array_agg(c.name_on_certificate order by c.issued_at desc))[1]) as display_name,
         count(*)::int as credentials
  from public.certificates c
  where c.user_id is not null
  group by c.user_id
  order by count(*) desc, min(c.issued_at) asc
  limit greatest(1, least(coalesce(p_limit, 5), 20))
$$;
revoke all on function public.top_learners(int) from public;
grant execute on function public.top_learners(int) to anon, authenticated;
