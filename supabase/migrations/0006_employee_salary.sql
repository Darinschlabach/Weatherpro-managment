-- Salary employees always count Mon–Fri as a fixed 6am–2pm / 8hr day.

alter table public.employees
  add column if not exists is_salary boolean not null default false;
