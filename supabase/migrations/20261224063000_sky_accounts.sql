-- The game has its own identities. It never creates a Khasroy owner or an
-- auth.users entry. Only the game server can call these private operations.
create table public.sky_accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 16),
  handle text unique,
  password_hash text,
  registered boolean generated always as (handle is not null) stored,
  avatar smallint not null check (avatar between 0 and 7),
  color smallint not null check (color between 0 and 5),
  created_at timestamptz not null default now(),
  check ((password_hash is null) = (handle is null))
);
create table public.sky_sessions (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  player_id uuid not null references public.sky_accounts(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '30 days')
);
create table public.sky_attempts (
  bucket text primary key,
  started_at timestamptz not null,
  hits integer not null
);
create index sky_sessions_player on public.sky_sessions(player_id, expires_at);
create index sky_sessions_expiry on public.sky_sessions(expires_at);
create index sky_accounts_guest_age on public.sky_accounts(created_at) where not registered;
create index sky_attempts_age on public.sky_attempts(started_at);

alter table public.sky_accounts enable row level security;
alter table public.sky_sessions enable row level security;
alter table public.sky_attempts enable row level security;
revoke all on public.sky_accounts, public.sky_sessions, public.sky_attempts
  from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.sky_accounts, public.sky_sessions, public.sky_attempts
  to service_role;

-- The atomic upsert prevents concurrent requests from sharing a single attempt.
create function public.sky_take_attempt(p_bucket text, p_cap integer)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  v_cutoff timestamptz := now() - interval '5 minutes';
begin
  insert into public.sky_attempts as a (bucket, started_at, hits)
    values (p_bucket, now(), 1)
  on conflict (bucket) do update set
    started_at = case when a.started_at < v_cutoff then now() else a.started_at end,
    hits = case when a.started_at < v_cutoff then 1 else a.hits + 1 end
  where a.started_at < v_cutoff or a.hits < p_cap;
  return found;
end;
$$;
revoke all on function public.sky_take_attempt(text, integer) from public, anon, authenticated;
grant execute on function public.sky_take_attempt(text, integer) to service_role;

-- Denials are returned as data, so failed logins count towards the limit.
create function public.sky_begin_session(
  p_op text, p_name text, p_handle text, p_password text, p_avatar integer,
  p_color integer, p_network text, p_token text, p_old text
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_person public.sky_accounts%rowtype;
  v_prior uuid;
  v_hash text;
begin
  if p_op is null or p_op not in ('login', 'register', 'guest')
     or p_network is null or p_network !~ '^[0-9a-f]{64}$'
     or p_token is null or p_token !~ '^[0-9a-f]{64}$'
     or (p_op <> 'guest' and (p_handle is null or p_password is null
          or octet_length(p_password) not between 8 and 72)) then
    return jsonb_build_object('status', 'denied');
  end if;
  if not public.sky_take_attempt(p_op || ':' || p_network,
    case p_op when 'guest' then 45 when 'register' then 10 else 30 end) then
    return jsonb_build_object('status', 'limited');
  end if;
  if p_op = 'login' and not public.sky_take_attempt(
    'name:' || encode(extensions.digest(p_handle, 'sha256'), 'hex'), 15) then
    return jsonb_build_object('status', 'limited');
  end if;

  if p_op = 'login' then
    select * into v_person from public.sky_accounts where handle = p_handle;
    if not found then
      perform extensions.crypt(p_password, extensions.gen_salt('bf', 11));
      return jsonb_build_object('status', 'denied');
    end if;
    if extensions.crypt(p_password, v_person.password_hash) is distinct from v_person.password_hash then
      return jsonb_build_object('status', 'denied');
    end if;
  elsif p_op = 'register' then
    v_hash := extensions.crypt(p_password, extensions.gen_salt('bf', 11));
    begin
      -- Upgrade a valid guest in place so their seat survives registration.
      select player_id into v_prior from public.sky_sessions
        where token_hash = p_old and expires_at > now() for update;
      if found then
        update public.sky_accounts
          set name = p_name, handle = p_handle, password_hash = v_hash, avatar = p_avatar, color = p_color
          where id = v_prior and not registered returning * into v_person;
      end if;
      if v_person.id is null then
        insert into public.sky_accounts (name, handle, password_hash, avatar, color)
          values (p_name, p_handle, v_hash, p_avatar, p_color) returning * into v_person;
      end if;
    exception when unique_violation then
      return jsonb_build_object('status', 'taken');
    end;
  else
    insert into public.sky_accounts (name, avatar, color)
      values (p_name, p_avatar, p_color) returning * into v_person;
  end if;

  delete from public.sky_sessions where token_hash = p_old;
  insert into public.sky_sessions (token_hash, player_id) values (p_token, v_person.id);

  -- Small batches keep ordinary visits inexpensive without a cron dependency.
  if random() < 0.05 then
    delete from public.sky_attempts where bucket in
      (select bucket from public.sky_attempts where started_at < now() - interval '1 hour'
       order by started_at limit 500 for update skip locked);
    delete from public.sky_sessions where token_hash in
      (select token_hash from public.sky_sessions where expires_at <= now()
       order by expires_at limit 500 for update skip locked);
    delete from public.sky_accounts p where not p.registered and p.id in
      (select g.id from public.sky_accounts g
        where not g.registered and g.created_at < now() - interval '1 day'
        and not exists (select 1 from public.sky_sessions s where s.player_id = g.id)
        order by g.created_at limit 500 for update skip locked);
  end if;
  return jsonb_build_object('status', 'ok', 'me', jsonb_build_object(
    'id', v_person.id, 'name', v_person.name, 'registered', v_person.registered,
    'avatar', v_person.avatar, 'color', v_person.color));
end;
$$;
revoke all on function public.sky_begin_session(text,text,text,text,integer,integer,text,text,text)
  from public, anon, authenticated;
grant execute on function public.sky_begin_session(text,text,text,text,integer,integer,text,text,text)
  to service_role;
