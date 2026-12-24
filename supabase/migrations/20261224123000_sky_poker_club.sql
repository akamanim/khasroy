-- Virtual chips only. No conversion, transfer, deposit or payment path.
alter table public.sky_accounts
  drop constraint sky_accounts_avatar_check,
  add constraint sky_accounts_avatar_check check (avatar between 0 and 15),
  add column balance bigint not null default 50000 check (balance >= 0),
  add column owned smallint[] not null default '{}',
  add column item smallint not null default 0 check (item between 0 and 24 and (item=0 or item=any(owned)));

-- Lock the account across both the inventory check and the debit.
-- The price is determined by the server, never taken from the request.
create function public.sky_trade(p_player uuid, p_item integer, p_buy boolean)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  a public.sky_accounts%rowtype;
  prices integer[] := array[500,750,1000,1250,1500,2000,750,1000,1250,1500,2000,3000,
                             1000,1500,2000,2500,3000,4000,2000,2500,3500,5000,7500,10000];
  cost integer := 0;
begin
  select * into strict a from public.sky_accounts where id=p_player for update;
  if p_item is null or p_item not between 0 and cardinality(prices) or (p_buy and p_item=0) then
    return jsonb_build_object('status','item');
  end if;
  if p_item<>0 and not (p_item=any(a.owned)) then
    if not p_buy then return jsonb_build_object('status','unowned'); end if;
    cost:=prices[p_item];
    if a.balance<cost then return jsonb_build_object('status','short'); end if;
    a.owned:=array_append(a.owned,p_item::smallint);
  end if;
  update public.sky_accounts set balance=balance-cost, owned=a.owned, item=p_item
    where id=p_player returning * into a;
  return jsonb_build_object('status','ok','me',jsonb_build_object(
    'id',a.id,'name',a.name,'avatar',a.avatar,'color',a.color,'registered',a.registered,
    'balance',a.balance,'item',a.item,'owned',a.owned));
end;
$$;
revoke all on function public.sky_trade(uuid,integer,boolean) from public,anon,authenticated;
grant execute on function public.sky_trade(uuid,integer,boolean) to service_role;

-- A single revision check covers BOTH the table and every wallet changed
-- by that action. Acquire wallet locks in the same order across rooms.
create function public.sky_commit_room(p_code text, p_rev bigint, p_id uuid,
  p_doc jsonb, p_delta jsonb, p_close boolean)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  d record;
  funds bigint;
begin
  if p_rev>=0 then
    perform 1 from public.sky_rooms where code=p_code and rev=p_rev for update;
    if not found then return jsonb_build_object('status','retry'); end if;
  end if;
  for d in select key::uuid as player, value::bigint as chips
       from jsonb_each_text(p_delta) order by key loop
    if d.chips<>0 then
      update public.sky_accounts set balance=balance+d.chips
        where id=d.player and balance+d.chips>=0;
      if not found then raise exception using errcode='P1001'; end if;
    end if;
  end loop;
  if p_close then
    -- Explicit departure already paid everybody. Clear the crash recovery
    -- snapshot before deleting so the expiry trigger cannot pay twice.
    update public.sky_rooms set state='{}' where code=p_code;
    delete from public.sky_rooms where code=p_code;
  elsif p_rev<0 then
    insert into public.sky_rooms(code,listed,owner_id,host,seats,updated_at,state)
      values (p_code,(p_doc->>'listed')::boolean,(p_doc->>'owner_id')::uuid,p_doc->>'host',
              (p_doc->>'seats')::smallint,now(),p_doc->'state');
  else
    update public.sky_rooms set rev=rev+1, owner_id=(p_doc->>'owner_id')::uuid, host=p_doc->>'host',
      seats=(p_doc->>'seats')::smallint, updated_at=now(), state=p_doc->'state' where code=p_code;
  end if;
  select balance into funds from public.sky_accounts where id=p_id;
  return jsonb_build_object('status','ok','balance',funds);
exception when sqlstate 'P1001' then
  -- PL/pgSQL rolls back the entire nested block, including prior credits.
  return jsonb_build_object('status','short');
when unique_violation then
  return jsonb_build_object('status','retry');
end;
$$;
revoke all on function public.sky_commit_room(text,bigint,uuid,jsonb,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.sky_commit_room(text,bigint,uuid,jsonb,jsonb,boolean) to service_role;

-- Abandoned tables refund the last completed hand. A running hand at
-- which every client has vanished is void. Earlier explicit withdrawals
-- have already been deducted from this snapshot by the room engine.
create function public.sky_return_table()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare d record;
begin
  for d in select key::uuid as player,value::bigint as chips
      from jsonb_each_text(old.state->'reserve') order by key loop
    if d.chips>0 then
      update public.sky_accounts set balance=balance+d.chips where id=d.player;
    end if;
  end loop;
  return old;
end;
$$;
revoke all on function public.sky_return_table() from public,anon,authenticated;
grant execute on function public.sky_return_table() to service_role;
create trigger sky_refund_expiry after delete on public.sky_rooms
  for each row when (old.state ? 'reserve') execute function public.sky_return_table();

-- Old, unfunded rooms still use their original expiry. Five minutes
-- without any heartbeat is long enough for a brief connection failure.
select cron.schedule('sky_refund_idle_tables','* * * * *',
  $$delete from public.sky_rooms where updated_at < now()-interval '5 minutes' and state ? 'reserve'$$);
