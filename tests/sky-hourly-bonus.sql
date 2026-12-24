-- Run against a disposable database after the Khasroy Poker migrations.
begin;
set local role service_role;
do $test$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  room text := upper(substr(translate(a::text,'01','AB'),1,8));
  j jsonb;
  again bigint;
begin
  insert into public.sky_accounts(id,name,avatar,color,balance)
    values(a,'HourlyTest',1,0,1000),(b,'ShopTest',2,1,2000000);
  assert not has_function_privilege('anon','public.sky_hourly_bonus(uuid,boolean)','execute');
  assert not has_function_privilege('authenticated','public.sky_hourly_bonus(uuid,boolean)','execute');
  assert not has_function_privilege('authenticated','public.sky_trade(uuid,integer,boolean,integer)','execute');

  -- Exactly 1,000 fails. A status request never starts the cooldown.
  j:=public.sky_hourly_bonus(a,true);
  assert j @> '{"balance":1000,"bonusAt":0,"granted":false,"available":false}'::jsonb;
  update public.sky_accounts set balance=499 where id=a;
  j:=public.sky_hourly_bonus(a,false);
  assert j @> '{"balance":499,"bonusAt":0,"granted":false,"available":true}'::jsonb;

  -- All funded rooms count, including the player's pending hand, but never other players' chips.
  insert into public.sky_rooms(code,owner_id,host,seats,state) values
    (room||'YY',a,'HourlyTest',2,jsonb_build_object('reserve',jsonb_build_object(a,201,b,8000))),
    (room||'ZY',b,'ShopTest',2,jsonb_build_object('reserve',jsonb_build_object(a,300,b,9000)));
  j:=public.sky_hourly_bonus(a,true);
  assert j @> '{"balance":499,"reserved":501,"bonusAt":0,"granted":false,"available":false}'::jsonb;
  update public.sky_rooms set state=jsonb_set(state,array['reserve',a::text],'200'::jsonb)
    where code=room||'YY';
  j:=public.sky_hourly_bonus(a,true);
  assert j @> '{"balance":5499,"reserved":500,"granted":true,"available":false}'::jsonb;
  again:=(j->>'bonusAt')::bigint;
  assert again-(j->>'now')::bigint=3600000;
  assert public.sky_hourly_bonus(a,true)->>'granted'='false';
  -- Spending all chips immediately, then registering the same guest, must not reset the clock.
  update public.sky_accounts set balance=0,handle=a::text,password_hash='test-only' where id=a;
  j:=public.sky_hourly_bonus(a,true);
  assert j @> '{"balance":0,"available":false,"granted":false}'::jsonb;
  assert (j->>'bonusAt')::bigint=again;
  update public.sky_accounts set bonus_at=again-3600000, balance=499 where id=a;
  assert public.sky_hourly_bonus(a,true)->>'balance'='5499';

  -- No charge for stale quotes, unknown prices, or insufficient funds.
  assert public.sky_trade(b,24,true)->>'status'='requote';
  assert public.sky_trade(b,24,true,10000)->>'status'='requote';
  assert public.sky_trade(b,24,null,0)->>'status'='item';
  assert public.sky_trade(b,24,true,2000000)->'me'->>'balance'='0';
  assert public.sky_trade(b,24,true,2000000)->'me'->>'balance'='0';
  assert public.sky_trade(b,1,true,1000)->>'status'='short';
  assert public.sky_trade(b,0,false)->'me'->'owned'='[24]'::jsonb;
  assert public.sky_trade(b,24,false)->'me'->>'item'='24';
end;
$test$;
rollback;
