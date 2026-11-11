-- Weatherpro time clock
-- Authenticated company users can clock team members in and out.

create table if not exists public.time_clock_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  clocked_in_at timestamptz not null default now(),
  clocked_out_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint time_clock_entries_out_after_in
    check (clocked_out_at is null or clocked_out_at >= clocked_in_at)
);

create index if not exists time_clock_entries_user_idx
  on public.time_clock_entries (user_id, clocked_in_at desc);

create unique index if not exists time_clock_entries_open_user_idx
  on public.time_clock_entries (user_id)
  where clocked_out_at is null;

drop trigger if exists time_clock_entries_set_updated_at on public.time_clock_entries;
create trigger time_clock_entries_set_updated_at
before update on public.time_clock_entries
for each row
execute procedure public.set_updated_at();

alter table public.time_clock_entries enable row level security;

drop policy if exists time_clock_entries_select_authenticated on public.time_clock_entries;
create policy time_clock_entries_select_authenticated
  on public.time_clock_entries
  for select
  to authenticated
  using (true);

drop policy if exists time_clock_entries_insert_authenticated on public.time_clock_entries;
create policy time_clock_entries_insert_authenticated
  on public.time_clock_entries
  for insert
  to authenticated
  with check (true);

drop policy if exists time_clock_entries_update_authenticated on public.time_clock_entries;
create policy time_clock_entries_update_authenticated
  on public.time_clock_entries
  for update
  to authenticated
  using (true)
  with check (true);

grant select, insert, update on table public.time_clock_entries to authenticated;
