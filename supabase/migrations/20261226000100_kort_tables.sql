-- A room is only visible through its seat-filtered view in the Edge Function.
create table public.kort_tables (
  code text primary key check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  rev integer not null default 1,
  state jsonb not null,
  expires_at timestamptz not null
);
create index kort_tables_expiry on public.kort_tables(expires_at);
alter table public.kort_tables enable row level security;
revoke all on public.kort_tables from public, anon, authenticated;
grant select, insert, update, delete on public.kort_tables to service_role;
