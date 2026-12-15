-- Run in the Supabase SQL editor. RLS guarantees each user only reads/writes their own rows,
-- even though the anon key ships inside the app bundle.
create table if not exists public.tasks (
  id text primary key,
  owner_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  location jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.tasks enable row level security;

-- Newer projects don't auto-grant Data API access to new tables. Only signed-in users
-- get table privileges (RLS still filters rows); anon gets nothing.
grant select, insert, update, delete on public.tasks to authenticated;

create policy "tasks_select_own" on public.tasks for select using (auth.uid() = owner_id);
create policy "tasks_insert_own" on public.tasks for insert with check (auth.uid() = owner_id);
create policy "tasks_update_own" on public.tasks for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "tasks_delete_own" on public.tasks for delete using (auth.uid() = owner_id);

-- Abuse limits (safe to re-run). Signup is open and the publishable key ships in the app,
-- so cap what a single account can store: anyone can create users, but each one stays small.
alter table public.tasks drop constraint if exists tasks_id_length;
alter table public.tasks add constraint tasks_id_length check (char_length(id) <= 64);
alter table public.tasks drop constraint if exists tasks_location_size;
alter table public.tasks add constraint tasks_location_size
  check (location is null or octet_length(location::text) <= 1024);

-- Max tasks per user. Upserts of existing ids are let through so sync keeps working at the cap.
create or replace function public.enforce_task_quota() returns trigger
language plpgsql set search_path = '' as $$
begin
  if exists (select 1 from public.tasks where id = new.id) then
    return new;
  end if;
  if (select count(*) from public.tasks where owner_id = new.owner_id) >= 500 then
    raise exception 'task quota exceeded (500 per user)' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists tasks_quota on public.tasks;
create trigger tasks_quota before insert on public.tasks
  for each row execute function public.enforce_task_quota();
