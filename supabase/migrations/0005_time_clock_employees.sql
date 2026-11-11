-- Time clock employees are independent of app login accounts.
-- Recreates punch records against employees instead of profiles.

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  first_name text not null default '',
  last_name text not null default '',
  display_name text not null default '',
  job_title text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists employees_name_idx on public.employees (lower(display_name));
create index if not exists employees_active_idx on public.employees (is_active);

drop trigger if exists employees_set_updated_at on public.employees;
create trigger employees_set_updated_at
before update on public.employees
for each row
execute procedure public.set_updated_at();

alter table public.employees enable row level security;

drop policy if exists employees_select_authenticated on public.employees;
create policy employees_select_authenticated
  on public.employees
  for select
  to authenticated
  using (true);

drop policy if exists employees_insert_authenticated on public.employees;
create policy employees_insert_authenticated
  on public.employees
  for insert
  to authenticated
  with check (true);

drop policy if exists employees_update_authenticated on public.employees;
create policy employees_update_authenticated
  on public.employees
  for update
  to authenticated
  using (true)
  with check (true);

grant select, insert, update on table public.employees to authenticated;

drop table if exists public.time_clock_entries;

create table public.time_clock_entries (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees (id) on delete cascade,
  clocked_in_at timestamptz not null default now(),
  clocked_out_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint time_clock_entries_out_after_in
    check (clocked_out_at is null or clocked_out_at >= clocked_in_at)
);

create index if not exists time_clock_entries_employee_idx
  on public.time_clock_entries (employee_id, clocked_in_at desc);

create unique index if not exists time_clock_entries_open_employee_idx
  on public.time_clock_entries (employee_id)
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
