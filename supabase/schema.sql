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
