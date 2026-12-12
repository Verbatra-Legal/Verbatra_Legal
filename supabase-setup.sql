-- ============================================================
-- Verbatra — Supabase setup
-- Run this once in: Supabase dashboard → SQL Editor → New query → Run
--
-- Creates the public certificate register used by
-- /course-verify.html and /verify.html, so a Verbatra certificate
-- can be verified by anyone, from any device.
--
-- NOTE: Verbatra is free. There is no billing, no subscription and
-- no usage-credit table. Any older `consume_credit` /
-- `get_usage_status` functions are no longer called by the site
-- and can be dropped (see the bottom of this file).
-- ============================================================

create table if not exists public.certificates (
  certificate_id       text primary key,
  name_on_certificate  text not null default '',
  course_title         text not null default '',
  issued_at            timestamptz not null default now(),
  created_at           timestamptz not null default now()
);

create index if not exists certificates_issued_at_idx
  on public.certificates (issued_at desc);

alter table public.certificates enable row level security;

-- Anyone may look up a certificate by ID (that is the whole point
-- of a public verification page).
drop policy if exists "certificates are publicly readable" on public.certificates;
create policy "certificates are publicly readable"
  on public.certificates
  for select
  to anon, authenticated
  using (true);

-- The site records a certificate at the moment it is issued.
-- Insert only — rows can never be edited or deleted from the browser.
drop policy if exists "anyone may register a certificate" on public.certificates;
create policy "anyone may register a certificate"
  on public.certificates
  for insert
  to anon, authenticated
  with check (
    certificate_id ~ '^VBT-[0-9]{4}-[A-Z0-9]{1,8}-[A-Z0-9]{4,12}$'
    and length(coalesce(name_on_certificate, '')) <= 120
    and length(coalesce(course_title, '')) <= 200
  );

-- No update/delete policies are defined, so neither is possible
-- with the public key. Manage corrections from the dashboard.


-- ---- Optional: honour certificates issued before the register existed ----
-- insert into public.certificates (certificate_id, name_on_certificate, course_title, issued_at)
-- values ('VBT-2026-DC-I7S85N', 'Anusha Ajith', 'DPDP Act 2023 Compliance', '2026-12-08')
-- on conflict (certificate_id) do nothing;


-- ---- Optional cleanup: remove the old paid-plan plumbing ----
-- drop function if exists public.consume_credit();
-- drop function if exists public.get_usage_status();
-- drop table if exists public.subscriptions;
-- drop table if exists public.usage_counters;
