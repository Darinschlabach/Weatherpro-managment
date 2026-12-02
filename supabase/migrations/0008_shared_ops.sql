-- Shared permanent storage for catalogue, invoices, jobs, crew placements, and quotes.
-- Authenticated company users can manage all rows (same pattern as contacts).

do $$
begin
  if not exists (select 1 from pg_type where typname = 'pricing_column') then
    create type public.pricing_column as enum (
      'House',
      'Shop',
      'Chicken barn',
      'Prep',
      'Miscellaneous'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'invoice_status') then
    create type public.invoice_status as enum ('unpaid', 'overdue', 'paid');
  end if;

  if not exists (select 1 from pg_type where typname = 'invoice_billing_source') then
    create type public.invoice_billing_source as enum ('catalogue', 'misc');
  end if;

  if not exists (select 1 from pg_type where typname = 'job_status') then
    create type public.job_status as enum ('scheduled', 'in_progress', 'completed');
  end if;

  if not exists (select 1 from pg_type where typname = 'job_board_location') then
    create type public.job_board_location as enum (
      'available',
      'queue',
      'archive',
      'deleted',
      'crew'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'quote_status') then
    create type public.quote_status as enum ('draft', 'sent', 'approved', 'lost');
  end if;
end
$$;

create or replace function public.grant_authenticated_crud(table_name text)
returns void
language plpgsql
as $$
begin
  execute format('alter table public.%I enable row level security', table_name);

  execute format(
    'drop policy if exists %I on public.%I',
    table_name || '_select_authenticated',
    table_name
  );
  execute format(
    'create policy %I on public.%I for select to authenticated using (true)',
    table_name || '_select_authenticated',
    table_name
  );

  execute format(
    'drop policy if exists %I on public.%I',
    table_name || '_insert_authenticated',
    table_name
  );
  execute format(
    'create policy %I on public.%I for insert to authenticated with check (true)',
    table_name || '_insert_authenticated',
    table_name
  );

  execute format(
    'drop policy if exists %I on public.%I',
    table_name || '_update_authenticated',
    table_name
  );
  execute format(
    'create policy %I on public.%I for update to authenticated using (true) with check (true)',
    table_name || '_update_authenticated',
    table_name
  );

  execute format(
    'drop policy if exists %I on public.%I',
    table_name || '_delete_authenticated',
    table_name
  );
  execute format(
    'create policy %I on public.%I for delete to authenticated using (true)',
    table_name || '_delete_authenticated',
    table_name
  );

  execute format(
    'grant select, insert, update, delete on table public.%I to authenticated',
    table_name
  );
end;
$$;

-- Pricing catalogue ----------------------------------------------------------

create table if not exists public.pricing_catalogue_items (
  id uuid primary key default gen_random_uuid(),
  pricing_column public.pricing_column not null,
  description text not null,
  price numeric(12, 2) not null check (price >= 0),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists pricing_catalogue_items_column_idx
  on public.pricing_catalogue_items (pricing_column, sort_order, description);

drop trigger if exists pricing_catalogue_items_set_updated_at on public.pricing_catalogue_items;
create trigger pricing_catalogue_items_set_updated_at
before update on public.pricing_catalogue_items
for each row
execute procedure public.set_updated_at();

select public.grant_authenticated_crud('pricing_catalogue_items');

-- Invoices -------------------------------------------------------------------

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  job_name text not null default '',
  customer text not null default '',
  address text not null default '',
  amount numeric(12, 2) not null default 0 check (amount >= 0),
  balance numeric(12, 2) not null default 0 check (balance >= 0),
  due_on date not null,
  status public.invoice_status not null default 'unpaid',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists invoices_status_idx on public.invoices (status);
create index if not exists invoices_due_on_idx on public.invoices (due_on);
create index if not exists invoices_number_idx on public.invoices (lower(number));

drop trigger if exists invoices_set_updated_at on public.invoices;
create trigger invoices_set_updated_at
before update on public.invoices
for each row
execute procedure public.set_updated_at();

select public.grant_authenticated_crud('invoices');

create table if not exists public.invoice_billing_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  description text not null,
  unit_price numeric(12, 2) not null default 0 check (unit_price >= 0),
  qty numeric(12, 2),
  source public.invoice_billing_source not null default 'misc',
  catalogue_item_id uuid references public.pricing_catalogue_items (id) on delete set null,
  locked boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists invoice_billing_items_invoice_idx
  on public.invoice_billing_items (invoice_id, sort_order);

drop trigger if exists invoice_billing_items_set_updated_at on public.invoice_billing_items;
create trigger invoice_billing_items_set_updated_at
before update on public.invoice_billing_items
for each row
execute procedure public.set_updated_at();

select public.grant_authenticated_crud('invoice_billing_items');

create table if not exists public.invoice_payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  payment_date date not null,
  method text not null default 'Other',
  reference text not null default '',
  amount numeric(12, 2) not null check (amount >= 0),
  qb_synced boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists invoice_payments_invoice_idx
  on public.invoice_payments (invoice_id, payment_date);

drop trigger if exists invoice_payments_set_updated_at on public.invoice_payments;
create trigger invoice_payments_set_updated_at
before update on public.invoice_payments
for each row
execute procedure public.set_updated_at();

select public.grant_authenticated_crud('invoice_payments');

create table if not exists public.invoice_credits (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  credit_date date not null,
  method text not null default 'Other',
  reference text not null default '',
  amount numeric(12, 2) not null check (amount >= 0),
  qb_synced boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists invoice_credits_invoice_idx
  on public.invoice_credits (invoice_id, credit_date);

drop trigger if exists invoice_credits_set_updated_at on public.invoice_credits;
create trigger invoice_credits_set_updated_at
before update on public.invoice_credits
for each row
execute procedure public.set_updated_at();

select public.grant_authenticated_crud('invoice_credits');

-- Jobs -----------------------------------------------------------------------

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  job_name text not null default '',
  customer text not null default '',
  address text not null default '',
  amount numeric(12, 2) not null default 0 check (amount >= 0),
  scheduled_on date not null,
  status public.job_status not null default 'scheduled',
  board_location public.job_board_location not null default 'available',
  crew_id text
    check (
      crew_id is null
      or crew_id in ('walls-1', 'walls-2', 'attic', 'prep', 'foam-1', 'foam-2', 'foam-3')
    ),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint jobs_crew_location_consistency
    check (
      (board_location = 'crew' and crew_id is not null)
      or (board_location <> 'crew' and crew_id is null)
    )
);

create index if not exists jobs_status_idx on public.jobs (status);
create index if not exists jobs_board_location_idx on public.jobs (board_location, sort_order);
create index if not exists jobs_crew_idx on public.jobs (crew_id, sort_order);
create index if not exists jobs_number_idx on public.jobs (lower(number));

drop trigger if exists jobs_set_updated_at on public.jobs;
create trigger jobs_set_updated_at
before update on public.jobs
for each row
execute procedure public.set_updated_at();

select public.grant_authenticated_crud('jobs');

-- Crew member placements -----------------------------------------------------

create table if not exists public.crew_member_placements (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees (id) on delete cascade,
  crew_id text not null
    check (crew_id in ('walls-1', 'walls-2', 'attic', 'prep', 'foam-1', 'foam-2', 'foam-3')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint crew_member_placements_employee_unique unique (employee_id)
);

create index if not exists crew_member_placements_crew_idx
  on public.crew_member_placements (crew_id, sort_order);

drop trigger if exists crew_member_placements_set_updated_at on public.crew_member_placements;
create trigger crew_member_placements_set_updated_at
before update on public.crew_member_placements
for each row
execute procedure public.set_updated_at();

select public.grant_authenticated_crud('crew_member_placements');

-- Quotes ---------------------------------------------------------------------

create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  job_name text not null default '',
  customer text not null default '',
  address text not null default '',
  amount numeric(12, 2) not null default 0 check (amount >= 0),
  status public.quote_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists quotes_status_idx on public.quotes (status);
create index if not exists quotes_number_idx on public.quotes (lower(number));

drop trigger if exists quotes_set_updated_at on public.quotes;
create trigger quotes_set_updated_at
before update on public.quotes
for each row
execute procedure public.set_updated_at();

select public.grant_authenticated_crud('quotes');
