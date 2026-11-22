-- =====================================================================
-- CycleWise — database schema
-- Run once in: Supabase Dashboard → SQL Editor → New query → Run
-- Project: mhpzqgqruntfpoclriox
--
-- Every table has Row Level Security enabled: a signed-in user can only
-- read and write their own rows. Nothing is readable by anonymous users.
-- =====================================================================

-- ---------- Tables ---------------------------------------------------

create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.cycle_settings (
  user_id                uuid primary key references auth.users (id) on delete cascade,
  typical_period_days    smallint check (typical_period_days between 1 and 14),
  typical_cycle_days     smallint check (typical_cycle_days between 15 and 90),
  regularity             text check (regularity in ('regular', 'somewhat', 'irregular', 'unsure')),
  context                text check (context in ('none', 'hormonal', 'irregular', 'perimenopausal')),
  partner_sharing        boolean not null default false,
  discreet_notifications boolean not null default true,
  onboarding_complete    boolean not null default false,
  reminder_enabled       boolean not null default false,
  reminder_time          text not null default '20:00'
                         check (reminder_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create table if not exists public.period_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  start_date date not null,
  end_date   date,
  created_at timestamptz not null default now(),
  constraint period_logs_dates_ok check (end_date is null or end_date >= start_date),
  constraint period_logs_unique_start unique (user_id, start_date)
);
create index if not exists period_logs_user_start_idx on public.period_logs (user_id, start_date desc);

create table if not exists public.daily_logs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  log_date   date not null,
  moods      text[] not null default '{}',
  symptoms   text[] not null default '{}',
  energy     smallint check (energy between 1 and 5),
  flow       text check (flow in ('spotting', 'light', 'medium', 'heavy')),
  notes      text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_logs_unique_day unique (user_id, log_date)
);
create index if not exists daily_logs_user_date_idx on public.daily_logs (user_id, log_date desc);

-- ---------- Row Level Security ---------------------------------------

alter table public.profiles       enable row level security;
alter table public.cycle_settings enable row level security;
alter table public.period_logs    enable row level security;
alter table public.daily_logs     enable row level security;

revoke all on public.profiles, public.cycle_settings, public.period_logs, public.daily_logs from anon;

drop policy if exists "profiles: own rows" on public.profiles;
create policy "profiles: own rows" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "cycle_settings: own rows" on public.cycle_settings;
create policy "cycle_settings: own rows" on public.cycle_settings
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "period_logs: own rows" on public.period_logs;
create policy "period_logs: own rows" on public.period_logs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "daily_logs: own rows" on public.daily_logs;
create policy "daily_logs: own rows" on public.daily_logs
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------- Triggers & functions -------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists cycle_settings_set_updated_at on public.cycle_settings;
create trigger cycle_settings_set_updated_at before update on public.cycle_settings
  for each row execute function public.set_updated_at();

drop trigger if exists daily_logs_set_updated_at on public.daily_logs;
create trigger daily_logs_set_updated_at before update on public.daily_logs
  for each row execute function public.set_updated_at();

-- Create a profile + settings row automatically when someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), ''))
  on conflict (id) do nothing;

  insert into public.cycle_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Lets a signed-in user permanently delete their own account and all data
-- (cascades to every table above). Called from Settings → Delete my account.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant  execute on function public.delete_my_account() to authenticated;

-- Upgrade path for databases created before daily reminders were added.
alter table public.cycle_settings add column if not exists reminder_enabled boolean not null default false;
alter table public.cycle_settings add column if not exists reminder_time text not null default '20:00';

-- Reminder tone (sweet / funny / calm / motivating)
alter table public.cycle_settings add column if not exists reminder_style text not null default 'sweet';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'cycle_settings_reminder_style_chk') then
    alter table public.cycle_settings add constraint cycle_settings_reminder_style_chk check (reminder_style in ('sweet','funny','calm','motivating'));
  end if;
end $$;
