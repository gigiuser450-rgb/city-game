-- مدينة الأساطير: الجداول الأساسية للبلاغات والحظر الإداري
-- شغّل هذا الملف مرة واحدة في Supabase Dashboard > SQL Editor.
-- الوصول سيكون من خادم Node فقط باستخدام SUPABASE_SECRET_KEY.
-- لا تمنح anon أو authenticated أي صلاحيات على هذه الجداول.

create table if not exists public.player_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_device_id text not null check (length(reporter_device_id) between 32 and 36),
  reported_device_id text not null check (length(reported_device_id) between 32 and 36),
  reported_name text not null default 'لاعب' check (length(reported_name) <= 20),
  reason text not null check (reason in ('abuse','harassment','personal_info','inappropriate_name','other')),
  details text not null default '' check (length(details) <= 500),
  status text not null default 'new' check (status in ('new','reviewed','dismissed','actioned')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  admin_note text not null default '' check (length(admin_note) <= 500)
);

create index if not exists player_reports_created_at_idx
  on public.player_reports (created_at desc);
create index if not exists player_reports_status_idx
  on public.player_reports (status, created_at desc);
create index if not exists player_reports_reported_device_idx
  on public.player_reports (reported_device_id, created_at desc);

create table if not exists public.admin_bans (
  device_id text primary key check (length(device_id) between 32 and 36),
  player_name text not null default 'لاعب' check (length(player_name) <= 20),
  reason text not null default '' check (length(reason) <= 500),
  banned_by text not null default 'admin' check (length(banned_by) <= 80),
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz
);

create index if not exists admin_bans_active_idx
  on public.admin_bans (expires_at)
  where revoked_at is null;

alter table public.player_reports enable row level security;
alter table public.admin_bans enable row level security;

revoke all on table public.player_reports, public.admin_bans from public, anon, authenticated;
grant select, insert, update, delete on table public.player_reports, public.admin_bans to service_role;

comment on table public.player_reports is 'Player reports; backend-only access using Supabase secret key.';
comment on table public.admin_bans is 'Administrative device bans; backend-only access using Supabase secret key.';
