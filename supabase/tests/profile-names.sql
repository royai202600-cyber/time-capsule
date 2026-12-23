-- Run with profile-names-before.sql and the held migration, then roll back.
create function pg_temp.expect_blocked_profile_name(statement text) returns void language plpgsql as $$
begin
  begin
    execute statement;
  exception when raise_exception then
    if sqlerrm='blocked_words' then return; end if;
    raise;
  end;
  raise exception 'expected blocked_words';
end $$;

do $$
declare
  old_id uuid := (select id from profile_name_fixture);
  new_id uuid := gen_random_uuid();
  candidate text;
begin
  foreach candidate in array array[
    'FUCK','ＦｕＣｋ',' f - u . c k ','F U C K','f-ｕ-c.ｋ',
    'M0th3rfuck3r','B1tch','@ssh0le','$h1t','c.u.n.t','K I L L Y O U R S E L F',
    '王傻　逼','陽光幹-你娘','幹你媽','干你妈','騷.貨','骚货',
    '冚 家 鏟','屌.你老母','我先問候你冚家剷呀',
    '王fuck','fuck你','fuck123','你個bitch','bitch88','bitches','fucks','fuckers','shitty'
  ] loop
    assert not private.text_allowed(candidate), candidate;
    assert not private.text_allowed(candidate,true), candidate;
  end loop;
  foreach candidate in array array[
    'Cassandra','Dickson','Scunthorpe','Hancock','Shiitake','Emma O’Connor',
    '陳志明','张小明','何嘉欣','冚家開心',
    'Cassandra and Dickson walked through Scunthorpe to find Hancock.',
    'This photo is from an afternoon at the park with my family.',
    '今天我們一起到公園散步。','請問這座橋叫什麼名字？','Éfuck','fucké'
  ] loop
    assert private.text_allowed(candidate), candidate;
  end loop;
  foreach candidate in array array[
    '我剛做完體操，你呢？',
    '早上做早操。你也來嗎？',
    '水滾，開火煮麵',
    '水滾. 開火煮麵',
    '水滾…開火煮麵',
    '他回去。死線是明天',
    E'早上做早操\n你也來嗎？',
    '屌、你老母'
  ] loop
    assert private.text_allowed(candidate), candidate;
    assert not private.text_allowed(candidate,true), candidate;
  end loop;
  assert private.text_allowed(null);

  insert into auth.users(id,email) values(new_id,'profile-name-rollback-'||new_id||'@example.invalid');
  insert into public.profiles(id,name,city) values(new_id,'Cassandra','Taipei');
  perform pg_temp.expect_blocked_profile_name(format('update public.profiles set name=%L where id=%L',
    'Ｍ０ＴＨ３ＲＦＵＣＫ３Ｒ',new_id));
  assert (select name from public.profiles where id=new_id)='Cassandra';
  update public.profiles set name='陳志明' where id=new_id;
  assert (select name from public.profiles where id=new_id)='陳志明';

  update public.profiles set city='Taipei' where id=old_id;
  update public.profiles set name=name,avatar='{"set":"illus","id":"02"}'::jsonb where id=old_id;
  insert into public.profiles(id,name,city) values(old_id,'Ｆ.Ｕ.Ｃ.Ｋ','Macau')
    on conflict(id) do update set name=excluded.name,city=excluded.city;
  assert (select name='Ｆ.Ｕ.Ｃ.Ｋ' and city='Macau' and avatar->>'id'='02' from public.profiles where id=old_id);
  perform pg_temp.expect_blocked_profile_name(format('update public.profiles set name=%L where id=%L','干你妈',old_id));
  update public.profiles set name='何嘉欣' where id=old_id;

  new_id:=gen_random_uuid();
  insert into auth.users(id,email) values(new_id,'profile-name-rollback-'||new_id||'@example.invalid');
  perform pg_temp.expect_blocked_profile_name(format('insert into public.profiles (id,name) values(%L,%L)',new_id,'屌你老母'));
  assert not exists(select from public.profiles where id=new_id);
  insert into public.profiles(id,name) values(new_id,'张小明');
  assert not has_function_privilege('authenticated','private.text_allowed(text)','execute');
  assert not has_function_privilege('authenticated','private.text_allowed(text,boolean)','execute');
  assert not has_function_privilege('authenticated','private.check_profile_name()','execute');
end $$;

select 'Profile name inserts, renames, unchanged legacy names, shared filter and grants passed' as result;
