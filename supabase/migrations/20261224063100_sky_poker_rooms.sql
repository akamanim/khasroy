-- A room is a private, short-lived document. All actions use a revision guard.
create table public.sky_rooms (
 code text primary key check (code ~ '^[A-Z2-9]{10}$'),
 rev bigint not null default 0,
 listed boolean not null default false,
 owner_id uuid not null,
 host text not null,
 seats smallint not null check (seats between 0 and 6),
 updated_at timestamptz not null default now(),
 state jsonb not null
);
create index sky_room_index on public.sky_rooms (updated_at desc);
create index sky_owner_index on public.sky_rooms (owner_id);
alter table public.sky_rooms enable row level security;
revoke all on public.sky_rooms from public, anon, authenticated;
grant select, insert, update, delete on public.sky_rooms to service_role;
-- No deck, IP, token or chat is exposed through the public database API.
select cron.schedule('sky_expire_rooms','17 * * * *', $$delete from public.sky_rooms where updated_at < now() - interval '12 hours'$$);
