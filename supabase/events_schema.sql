-- EXAMEN: remote Events CRUD. Run in the Supabase SQL editor (safe to re-run).
-- Identity: RLS compares owner_id with the verified JWT "sub" claim. Supabase Auth tokens carry
-- the user's uuid; Auth0 access tokens are accepted through Supabase Third-Party Auth (Auth0
-- integration + an Auth0 Action adding role=authenticated). anon has NO access at all: there is
-- no development/open policy.

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null default (auth.jwt() ->> 'sub'),
  title text not null,
  description text not null default '',
  event_date timestamptz not null,
  location text not null default '',
  latitude double precision,
  longitude double precision,
  image_url text,
  status text not null default 'scheduled',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Constraints (drop + add so re-running picks up changes). Mirror src/events.ts validation.
alter table public.events drop constraint if exists events_owner_id_length;
alter table public.events add constraint events_owner_id_length check (char_length(owner_id) between 1 and 128);
alter table public.events drop constraint if exists events_title_length;
alter table public.events add constraint events_title_length check (char_length(title) between 1 and 120);
alter table public.events drop constraint if exists events_description_length;
alter table public.events add constraint events_description_length check (char_length(description) <= 1000);
alter table public.events drop constraint if exists events_location_length;
alter table public.events add constraint events_location_length check (char_length(location) <= 200);
alter table public.events drop constraint if exists events_status_valid;
alter table public.events add constraint events_status_valid check (status in ('scheduled', 'completed', 'cancelled'));
alter table public.events drop constraint if exists events_coordinates_valid;
alter table public.events add constraint events_coordinates_valid check (
  (latitude is null and longitude is null)
  -- Explicit NOT NULLs: with one side null the range test yields NULL, and CHECK treats NULL as
  -- a pass (found by P18: latitude without longitude was accepted).
  or (latitude is not null and longitude is not null
      and latitude between -90 and 90 and longitude between -180 and 180
      and not (latitude = 0 and longitude = 0))
);
alter table public.events drop constraint if exists events_image_url_https;
alter table public.events add constraint events_image_url_https
  check (image_url is null or (image_url ~* '^https://' and char_length(image_url) <= 2048));

create index if not exists events_owner_date_idx on public.events (owner_id, event_date);

-- updated_at is server-owned; created_at and owner_id can't be rewritten by an update.
create or replace function public.events_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.created_at := old.created_at;
  new.owner_id := old.owner_id;
  return new;
end;
$$;

drop trigger if exists events_touch on public.events;
create trigger events_touch before update on public.events
  for each row execute function public.events_touch();

-- Same abuse cap pattern as tasks (open signup + public key): max 200 events per user.
create or replace function public.enforce_event_quota() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.events where owner_id = new.owner_id) >= 200 then
    raise exception 'event quota exceeded (200 per user)' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists events_quota on public.events;
create trigger events_quota before insert on public.events
  for each row execute function public.enforce_event_quota();

-- Access: signed-in users only, rows filtered by RLS.
alter table public.events enable row level security;
revoke all on public.events from anon;
grant select, insert, update, delete on public.events to authenticated;

drop policy if exists "events_select_own" on public.events;
drop policy if exists "events_insert_own" on public.events;
drop policy if exists "events_update_own" on public.events;
drop policy if exists "events_delete_own" on public.events;

create policy "events_select_own" on public.events for select to authenticated
  using ((select auth.jwt() ->> 'sub') = owner_id);
create policy "events_insert_own" on public.events for insert to authenticated
  with check ((select auth.jwt() ->> 'sub') = owner_id);
create policy "events_update_own" on public.events for update to authenticated
  using ((select auth.jwt() ->> 'sub') = owner_id)
  with check ((select auth.jwt() ->> 'sub') = owner_id);
create policy "events_delete_own" on public.events for delete to authenticated
  using ((select auth.jwt() ->> 'sub') = owner_id);
