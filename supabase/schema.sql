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
  created_at timestamptz not null default now(),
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

-- CLOSED REGISTRATION. The first auth user (create it in Dashboard > Authentication > Users > Add user)
-- becomes the admin. After that, a signup is only accepted if an admin pre-registered the email in
-- public.invites; anything else is rejected, so strangers cannot create accounts via the API.
create table public.invites (
  email text primary key, full_name text default '',
  role text not null default 'member' check (role in ('admin','member'))
);
alter table public.invites enable row level security;
create policy "admin manages invites" on public.invites for all using (public.is_admin()) with check (public.is_admin());

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $
declare first_user boolean; inv public.invites;
begin
  select not exists (select 1 from profiles) into first_user;
  if first_user then
    insert into profiles (id, email, full_name, role, active)
    values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name',''), 'admin', true);
  else
    select * into inv from invites where lower(email) = lower(new.email);
    if not found then raise exception 'Sign-ups are closed. Ask your administrator for an account.'; end if;
    insert into profiles (id, email, full_name, role, active)
    values (new.id, new.email, coalesce(nullif(inv.full_name,''), new.raw_user_meta_data->>'full_name', ''), inv.role, true);
    delete from invites where email = inv.email;
  end if;
  return new;
end $;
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
 ('Tour Summary',       '{"layout":"summary","accent":"#1d4e89","font":"Inter, system-ui, sans-serif","showHeader":false,"showFooter":true}'),
 ('Day-wise Itinerary', '{"layout":"itinerary","accent":"#1d4e89","font":"Inter, system-ui, sans-serif","showHeader":false,"showFooter":true}'),
 ('Terms & Policies',   '{"layout":"terms","accent":"#1d4e89","font":"Inter, system-ui, sans-serif","showHeader":false,"showFooter":true}'),
 ('Cover',        '{"layout":"cover","accent":"#0ea5e9","font":"Georgia, serif","showHeader":true,"showFooter":true}'),
 ('Day Planner',  '{"layout":"planner","accent":"#16a34a","font":"Inter, system-ui, sans-serif","showHeader":true,"showFooter":true}'),
 ('Map Focus',    '{"layout":"map","accent":"#9333ea","font":"Inter, system-ui, sans-serif","showHeader":true,"showFooter":false}'),
 ('Budget',       '{"layout":"budget","accent":"#ea580c","font":"Inter, system-ui, sans-serif","showHeader":true,"showFooter":true}');

-- travel agency details (single row), readable by everyone so the login page can show branding
create table public.agency (
  id int primary key default 1 check (id = 1),
  name text not null default 'My Travel Agency',
  tagline text default '', address text default '', phone text default '',
  email text default '', website text default '', tax_id text default '',
  logo text default '',   -- small PNG data URL
  reg_no text default '', operator text default ''
);
insert into public.agency (id) values (1);
alter table public.agency enable row level security;
create policy "anyone reads agency" on public.agency for select using (true);
create policy "admin updates agency" on public.agency for update using (public.is_admin());

-- add-ons master: fixed-rate extras (airport transfer, guide, insurance...) priced into itineraries
create table public.addons (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  rate numeric not null default 0,
  unit text not null default 'fixed' check (unit in ('fixed','per_person')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.addons enable row level security;
create policy "active read addons" on public.addons for select using (public.is_active());
create policy "admin insert addons" on public.addons for insert with check (public.is_admin());
create policy "admin update addons" on public.addons for update using (public.is_admin());
create policy "admin delete addons" on public.addons for delete using (public.is_admin());

-- master data catalog for the guided package builder:
-- destinations, itinerary templates, activities, attractions, hotels, transport, meals.
-- Non-admins only ever see rows with active = true (business rule BR-01).
create table public.catalog (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('destination','template','activity','attraction','hotel','transport','meal')),
  name text not null,
  active boolean not null default true,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index catalog_kind_idx on public.catalog (kind);
alter table public.catalog enable row level security;
create policy "read catalog" on public.catalog for select using (public.is_active() and (active or public.is_admin()));
create policy "admin insert catalog" on public.catalog for insert with check (public.is_admin());
create policy "admin update catalog" on public.catalog for update using (public.is_admin());
create policy "admin delete catalog" on public.catalog for delete using (public.is_admin());
