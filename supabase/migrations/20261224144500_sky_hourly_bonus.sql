-- Virtual chips. Times below are Unix milliseconds on the database clock.
alter table public.sky_accounts
  add column bonus_at bigint not null default 0 check (bonus_at >= 0);

-- A room's reserve is the refundable amount at the last settled hand,
-- already net of chips returned to players who left mid-hand.
create index sky_room_reserve_players on public.sky_rooms using gin ((state -> 'reserve'));

create function public.sky_hourly_bonus(p_player uuid, p_claim boolean)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  a public.sky_accounts%rowtype;
  held bigint;
  stamp bigint;
  eligible boolean;
  awarded boolean := false;
begin
  -- Serialize all tabs and sessions on the same row as buy-ins and trades.
  -- Read room snapshots without acquiring a room lock after the wallet lock.
  select * into strict a from public.sky_accounts where id=p_player for update;
  select coalesce(sum((r.state -> 'reserve' ->> (p_player::text))::bigint),0)
    into held from public.sky_rooms r
    where (r.state -> 'reserve') ? (p_player::text);
  stamp := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;
  eligible := a.balance + held < 1000 and stamp >= a.bonus_at;
  if p_claim and eligible then
    update public.sky_accounts
      set balance=balance+5000, bonus_at=stamp+3600000
      where id=p_player returning * into a;
    awarded := true;
  end if;
  return jsonb_build_object(
    'balance',a.balance,'bonusAt',a.bonus_at,'reserved',held,'now',stamp,
    'available',eligible and not awarded,'granted',awarded);
end;
$$;
revoke all on function public.sky_hourly_bonus(uuid,boolean) from public,anon,authenticated;
grant execute on function public.sky_hourly_bonus(uuid,boolean) to service_role;

-- Replace the three-argument signature; existing inventory IDs remain valid.
-- Older clients can equip their collection. A new purchase requires a fresh
-- quote so an outdated screen can never debit an unexpectedly higher price.
drop function public.sky_trade(uuid,integer,boolean);
create function public.sky_trade(p_player uuid, p_item integer, p_buy boolean, p_quote integer default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  a public.sky_accounts%rowtype;
  prices integer[] := array[1000,1500,2000,3000,4000,5000,
                             6000,7500,10000,12500,15000,20000,
                             25000,35000,50000,75000,100000,150000,
                             200000,300000,500000,750000,1000000,2000000];
  cost integer := 0;
begin
  if p_buy is null or p_item is null or p_item not between 0 and cardinality(prices) or (p_buy and p_item=0) then
    return jsonb_build_object('status','item');
  end if;
  select * into strict a from public.sky_accounts where id=p_player for update;
  if p_item<>0 and not (p_item=any(a.owned)) then
    if not p_buy then return jsonb_build_object('status','unowned'); end if;
    cost:=prices[p_item];
    if p_quote is distinct from cost then return jsonb_build_object('status','requote'); end if;
    if a.balance<cost then return jsonb_build_object('status','short'); end if;
    a.owned:=array_append(a.owned,p_item::smallint);
  end if;
  update public.sky_accounts set balance=balance-cost, owned=a.owned, item=p_item
    where id=p_player returning * into a;
  return jsonb_build_object('status','ok','me',jsonb_build_object(
    'id',a.id,'name',a.name,'avatar',a.avatar,'color',a.color,'registered',a.registered,
    'balance',a.balance,'bonusAt',a.bonus_at,'item',a.item,'owned',a.owned));
end;
$$;
revoke all on function public.sky_trade(uuid,integer,boolean,integer) from public,anon,authenticated;
grant execute on function public.sky_trade(uuid,integer,boolean,integer) to service_role;
