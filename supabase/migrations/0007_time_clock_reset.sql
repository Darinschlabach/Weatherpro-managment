-- Allow clearing a day's hours (reset) and remember cleared salary days.

alter table public.employees
  add column if not exists salary_cleared_dates text[] not null default '{}';

drop policy if exists time_clock_entries_delete_authenticated on public.time_clock_entries;
create policy time_clock_entries_delete_authenticated
  on public.time_clock_entries
  for delete
  to authenticated
  using (true);

grant delete on table public.time_clock_entries to authenticated;
