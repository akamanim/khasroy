-- Disposable fixtures only. Apply the poker migrations before this test.
begin;
set local role service_role;
do $test$
declare
  uid uuid := gen_random_uuid();
  profile public.sky_accounts%rowtype;
  bad text;
begin
  insert into public.sky_accounts(id,name,avatar,color) values(uid,'StyleTest',0,0)
    returning * into profile;
  assert profile.skin = 0 and profile.owned_skins = '{}'::smallint[];
  assert not has_column_privilege('anon','public.sky_accounts','owned_skins','update');
  assert not has_column_privilege('authenticated','public.sky_accounts','owned_skins','update');
  assert not has_column_privilege('authenticated','public.sky_accounts','skin','update');

  foreach bad in array array['{0}', '{5}', '{-1}', '{1,NULL}', '{{1,2}}'] loop
    begin
      update public.sky_accounts set owned_skins = bad::smallint[] where id=uid;
      raise exception 'Invalid inventory accepted: %',bad;
    exception when check_violation then null;
    end;
  end loop;
  begin
    update public.sky_accounts set skin=1 where id=uid;
    raise exception 'Unowned skin accepted';
  exception when check_violation then null;
  end;

  -- Simulate a pre-existing inventory independently of the game API.
  update public.sky_accounts set owned_skins='{4,1,2,3}' where id=uid;
  for n in 1..4 loop
    update public.sky_accounts set skin=n where id=uid returning * into profile;
    assert profile.skin = n and profile.balance = 50000;
  end loop;
  begin
    update public.sky_accounts set owned_skins='{}' where id=uid;
    raise exception 'Revoked skin still equipped';
  exception when check_violation then null;
  end;
  update public.sky_accounts set skin=0,owned_skins='{}' where id=uid;
end;
$test$;
rollback;
