-- Only the Kort function has access. All amounts are non-redeemable play coins.
create table public.kort_accounts (
  id uuid primary key default gen_random_uuid(),
  login text unique not null check (login ~ '^[a-z0-9_]{3,24}$'),
  verifier text not null,
  coins bigint not null default 50000 check (coins>=0),
  unlimited boolean not null default false,
  owned text[] not null default '{}',
  gear text[] not null default '{}',
  created_at timestamptz not null default now(),
  constraint gear_owned check(gear <@ owned)
);
create table public.kort_tickets (
  token_hash text primary key,
  player uuid not null references public.kort_accounts on delete cascade,
  expires_at timestamptz not null default now()+interval '30 days'
);
create index kort_tickets_player on public.kort_tickets(player);
create index kort_tickets_expiry on public.kort_tickets(expires_at);
create table public.kort_limits (
  bucket text primary key, since timestamptz not null, attempts integer not null
);
alter table public.kort_accounts enable row level security;
alter table public.kort_tickets enable row level security;
alter table public.kort_limits enable row level security;
revoke all on public.kort_accounts, public.kort_tickets, public.kort_limits from public, anon, authenticated;
grant select,insert,update on public.kort_accounts to service_role;
grant select,insert,delete on public.kort_tickets to service_role;
grant select,insert,update,delete on public.kort_limits to service_role;

-- Only a salted verifier is stored. The function receives a fixed-length digest
-- so UTF-8 passwords are never truncated by the bcrypt length limit.
create function public.kort_wallet(
  p_op text, p_ticket text, p_name text default '', p_proof text default '',
  p_client text default '', p_item text default '', p_price integer default 0,
  p_peers text[] default '{}'
) returns jsonb language plpgsql security invoker set search_path = '' as $body$
declare
  a public.kort_accounts%rowtype;
  b text;
  n integer;
  equipped boolean;
begin
  if p_ticket is null or p_ticket !~ '^[0-9a-f]{64}$' then return null; end if;
  if p_op in ('login','register') then
    if p_name !~ '^[a-z0-9_]{3,24}$' or p_proof !~ '^[0-9a-f]{64}$' then return null; end if;
    delete from public.kort_limits where since < now()-interval '1 day';
    foreach b in array array['name-'||p_name,'ip-'||p_client] loop
      insert into public.kort_limits as lim(bucket,since,attempts) values (b,now(),1)
      on conflict (bucket) do update set
        attempts=case when lim.since<now()-interval '10 min' then 1 else lim.attempts+1 end,
        since=case when lim.since<now()-interval '10 min' then now() else lim.since end
      returning attempts into n;
      if n>(case when b like 'name-%' then 10 else 60 end) then
        return jsonb_build_object('error','Слишком много попыток. Попробуй через 10 минут.');
      end if;
    end loop;
    if p_op='register' then
      insert into public.kort_accounts(login,verifier) values
        (p_name,extensions.crypt(p_proof,extensions.gen_salt('bf',11)))
      on conflict (login) do nothing returning * into a;
      if not found then return jsonb_build_object('error','Логин занят'); end if;
    else
      select * into a from public.kort_accounts where login=p_name;
      if a.id is null or a.verifier<>extensions.crypt(p_proof,a.verifier) then
        return jsonb_build_object('error','Проверь логин и пароль');
      end if;
    end if;
    delete from public.kort_limits where bucket='name-'||p_name;
    delete from public.kort_tickets where expires_at<=now();
    insert into public.kort_tickets(token_hash,player) values(p_ticket,a.id);
  elsif p_op='logout' then
    delete from public.kort_tickets where token_hash=p_ticket;
    return null;
  else
    select p.* into a from public.kort_accounts p join public.kort_tickets t on p.id=t.player
      where t.token_hash=p_ticket and t.expires_at>now() for update of p;
    if not found then return null; end if;
    if p_op in ('buy','equip') then
      if p_item='' or p_price<=0 or not (p_item=any(p_peers)) then
        return jsonb_build_object('error','Предмет недоступен');
      end if;
      if not (p_item=any(a.owned)) then
        if p_op<>'buy' then return jsonb_build_object('error','Сначала купи предмет'); end if;
        if not a.unlimited then
          if a.coins<p_price then return jsonb_build_object('error','Не хватает монет'); end if;
          a.coins:=a.coins-p_price;
        end if;
        a.owned:=array_append(a.owned,p_item);
      end if;
      equipped:=p_item=any(a.gear);
      a.gear:=array(select x from unnest(a.gear) x where not x=any(p_peers));
      if p_op='buy' or not equipped then a.gear:=array_append(a.gear,p_item); end if;
      update public.kort_accounts set coins=a.coins,owned=a.owned,gear=a.gear where id=a.id;
    elsif p_op<>'me' then return null;
    end if;
  end if;
  return jsonb_build_object('id',a.id,'login',a.login,'coins',a.coins,'unlimited',a.unlimited,'owned',a.owned,'gear',a.gear);
end;
$body$;

-- Room writes are guarded by a revision. Credit only the first transition
-- to a finished match, in the same transaction as that transition.
create function public.kort_prize() returns trigger language plpgsql security invoker set search_path='' as $body$
begin
  if new.state#>>'{game,phase}'='over' and old.state#>>'{game,phase}' is distinct from 'over' then
    update public.kort_accounts set coins=coins+5000 where not unlimited and id in (
      select (v->>'accountId')::uuid from jsonb_array_elements(new.state->'players') with ordinality as p(v,seat)
       where (seat-1)%2=(new.state#>>'{game,result,team}')::int and v->>'bot'='false' and v->>'accountId' is not null
    );
  end if;
  return new;
end;
$body$;
revoke all on function public.kort_wallet(text,text,text,text,text,text,integer,text[]), public.kort_prize() from public,anon,authenticated;
grant execute on function public.kort_wallet(text,text,text,text,text,text,integer,text[]), public.kort_prize() to service_role;
create trigger kort_match_prize after update of state on public.kort_tables for each row execute function public.kort_prize();
