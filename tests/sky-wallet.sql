-- Run in a disposable Postgres database after the sky migrations.
-- All fixture rows are inside a rolled-back transaction.
begin;
set local role service_role;
do $$
declare
  a uuid:=gen_random_uuid();
  b uuid:=gen_random_uuid();
  room text:=upper(substr(translate(a::text,'01','AB'),1,8))||'XZ';
  doc jsonb:=jsonb_build_object('host','WalletTest','owner_id',a,'seats',2,'listed',false,
    'state',jsonb_build_object('reserve',jsonb_build_object(a,4200,b,5800)));
  debit jsonb:=jsonb_build_object(a,-5000,b,-5000);
  payout jsonb:=jsonb_build_object(a,4200,b,5800);
  j jsonb;
begin
  insert into public.sky_accounts(id,name,avatar,color) values (a,'WalletTest',15,0),(b,'WalletTest2',12,4);
  assert (select balance from public.sky_accounts where id=a)=50000;
  assert public.sky_trade(a,9,false)->>'status'='unowned';
  assert public.sky_trade(a,9,true,10000)->'me'->>'balance'='40000';
  assert public.sky_trade(a,9,true,10000)->'me'->>'balance'='40000';
  assert public.sky_trade(a,1,true,1000)->'me'->>'balance'='39000';
  assert public.sky_trade(a,9,false)->'me'->>'item'='9';
  assert public.sky_trade(a,0,false)->'me'->'owned'='[9,1]'::jsonb;
  j:=public.sky_commit_room(room,-1,a,doc,debit,false);
  assert j->>'status'='ok' and j->>'balance'='34000';
  assert public.sky_commit_room(room,-1,a,doc,debit,false)->>'status'='retry';
  assert (select balance from public.sky_accounts where id=a)=34000;
  assert public.sky_commit_room(room,0,a,doc,jsonb_build_object(a,-45000,b,10),false)->>'status'='short';
  assert (select balance from public.sky_accounts where id=b)=45000;
  assert public.sky_commit_room(room,0,a,doc,'{}',false)->>'status'='ok';
  assert public.sky_commit_room(room,0,a,doc,payout,true)->>'status'='retry';
  assert public.sky_commit_room(room,1,a,doc,payout,true)->>'status'='ok';
  assert (select balance from public.sky_accounts where id=a)=38200;
  assert (select balance from public.sky_accounts where id=b)=50800;
  assert public.sky_commit_room(room,-1,a,doc,jsonb_build_object(a,-4200,b,-5800),false)->>'status'='ok';
  delete from public.sky_rooms where code=room;
  assert (select balance from public.sky_accounts where id=a)=38200;
  assert (select balance from public.sky_accounts where id=b)=50800;
  assert not has_function_privilege('anon','public.sky_trade(uuid,integer,boolean,integer)','execute');
  assert not has_function_privilege('authenticated','public.sky_commit_room(text,bigint,uuid,jsonb,jsonb,boolean)','execute');
end;
$$;
rollback;
