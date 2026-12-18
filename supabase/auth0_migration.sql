-- EXAMEN: lets Auth0 users (Supabase Third-Party Auth) own and sync tasks. Run AFTER schema.sql.
-- Safe to re-run. Auth0 subjects look like "auth0|abc": they are not uuids and don't exist in
-- auth.users, so owner_id becomes text and policies compare it with the verified JWT "sub" claim.
-- That claim is the user's uuid for Supabase Auth tokens, so email/password users keep working.

drop policy if exists "tasks_select_own" on public.tasks;
drop policy if exists "tasks_insert_own" on public.tasks;
drop policy if exists "tasks_update_own" on public.tasks;
drop policy if exists "tasks_delete_own" on public.tasks;

alter table public.tasks drop constraint if exists tasks_owner_id_fkey;
alter table public.tasks alter column owner_id drop default;
alter table public.tasks alter column owner_id type text using owner_id::text;
alter table public.tasks alter column owner_id set default (auth.jwt() ->> 'sub');
alter table public.tasks drop constraint if exists tasks_owner_id_length;
alter table public.tasks add constraint tasks_owner_id_length check (char_length(owner_id) between 1 and 128);
create index if not exists tasks_owner_id_idx on public.tasks (owner_id);

-- (select ...) lets Postgres evaluate the claim once per query instead of once per row.
create policy "tasks_select_own" on public.tasks for select
  using ((select auth.jwt() ->> 'sub') = owner_id);
create policy "tasks_insert_own" on public.tasks for insert
  with check ((select auth.jwt() ->> 'sub') = owner_id);
create policy "tasks_update_own" on public.tasks for update
  using ((select auth.jwt() ->> 'sub') = owner_id)
  with check ((select auth.jwt() ->> 'sub') = owner_id);
create policy "tasks_delete_own" on public.tasks for delete
  using ((select auth.jwt() ->> 'sub') = owner_id);
