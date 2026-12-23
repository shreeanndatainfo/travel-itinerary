-- Run this whole file once in Supabase: SQL Editor -> New query -> Run.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'member' check (role in ('admin','member')),
  active boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.masters (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  spec jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  destination text,
  start_date date,
  end_date date,
  budget numeric default 0,
  team_visible boolean not null default false,  -- visible to all team members
  data jsonb not null default '{"pages":[],"days":[]}'::jsonb,
  updated_at timestamptz not null default now()
);

-- helpers (security definer avoids recursive RLS)
create or replace function public.is_admin() returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and active);
$$;
create or replace function public.is_active() returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from profiles where id = auth.uid() and active);
$$;

-- new signup -> profile. The very first user becomes an active admin;
-- everyone after is an inactive member until an admin approves them.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare first_user boolean;
begin
  select not exists (select 1 from profiles) into first_user;
  insert into profiles (id, email, full_name, role, active)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name',''),
          case when first_user then 'admin' else 'member' end, first_user);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- only admins may change role / active
create or replace function public.protect_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.role <> old.role or new.active <> old.active) and not public.is_admin() then
    raise exception 'Only admins can change role or active status';
  end if;
  return new;
end $$;
create trigger protect_profile_trg before update on public.profiles
  for each row execute function public.protect_profile();

create or replace function public.touch_trip() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger touch_trip_trg before update on public.trips
  for each row execute function public.touch_trip();

alter table public.profiles enable row level security;
alter table public.masters  enable row level security;
alter table public.trips    enable row level security;

-- profiles
create policy "read own or admin" on public.profiles for select
  using (id = auth.uid() or public.is_admin());
create policy "update own or admin" on public.profiles for update
  using (id = auth.uid() or public.is_admin());
create policy "admin delete" on public.profiles for delete using (public.is_admin());

-- masters: every active user reads, admins write
create policy "active read masters" on public.masters for select using (public.is_active());
create policy "admin insert masters" on public.masters for insert with check (public.is_admin());
create policy "admin update masters" on public.masters for update using (public.is_admin());
create policy "admin delete masters" on public.masters for delete using (public.is_admin());

-- trips
create policy "read trips" on public.trips for select
  using (public.is_active() and (owner_id = auth.uid() or team_visible or public.is_admin()));
create policy "insert own trips" on public.trips for insert
  with check (public.is_active() and owner_id = auth.uid());
create policy "update own or admin" on public.trips for update
  using (public.is_active() and (owner_id = auth.uid() or public.is_admin()));
create policy "delete own or admin" on public.trips for delete
  using (public.is_active() and (owner_id = auth.uid() or public.is_admin()));

-- starter master pages
insert into public.masters (name, spec) values
 ('Cover',        '{"layout":"cover","accent":"#0ea5e9","font":"Georgia, serif","showHeader":true,"showFooter":true}'),
 ('Day Planner',  '{"layout":"planner","accent":"#16a34a","font":"system-ui, sans-serif","showHeader":true,"showFooter":true}'),
 ('Map Focus',    '{"layout":"map","accent":"#9333ea","font":"system-ui, sans-serif","showHeader":true,"showFooter":false}'),
 ('Budget',       '{"layout":"budget","accent":"#ea580c","font":"system-ui, sans-serif","showHeader":true,"showFooter":true}');

-- travel agency details (single row), readable by everyone so the login page can show branding
create table public.agency (
  id int primary key default 1 check (id = 1),
  name text not null default 'My Travel Agency',
  tagline text default '', address text default '', phone text default '',
  email text default '', website text default '', tax_id text default '',
  logo text default ''   -- small PNG data URL
);
insert into public.agency (id) values (1);
alter table public.agency enable row level security;
create policy "anyone reads agency" on public.agency for select using (true);
create policy "admin updates agency" on public.agency for update using (public.is_admin());
