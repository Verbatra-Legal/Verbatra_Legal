-- Invites and where learners come from: totals only, no names or emails (read-only).
select 'invites' what, 'friends joined' k, count(*) n from public.referrals
union all select 'invites', 'friends passed a first quiz', count(*) from public.referrals where qualified_at is not null
union all select 'invites', 'certificates used', count(*) from public.certificates where source = 'referral'
union all select 'source', source, count(*) from public.learner_answers where source is not null group by source
union all select 'college', initcap(college), count(*) from public.learner_answers where college is not null group by initcap(college)
union all select 'group link', link_tag, count(*) from public.learner_answers where link_tag is not null group by link_tag
order by 1, 3 desc;
