-- Run in the same transaction as the held migration and roll back.
create function pg_temp.expect_private_hunt(statement text, expected text)
returns void language plpgsql as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlerrm = expected then return; end if;
    raise exception 'expected %, got %', expected, sqlerrm;
  end;
  raise exception 'expected %, call succeeded', expected;
end
$$;

do $$
declare
  organizer uuid := gen_random_uuid();
  co_admin uuid := gen_random_uuid();
  friend2 uuid := gen_random_uuid();
  friend3 uuid := gen_random_uuid();
  friend4 uuid := gen_random_uuid();
  player uuid := gen_random_uuid();
  stranger uuid := gen_random_uuid();
  account uuid;
  h text;
  a uuid;
  b uuid;
  catch_quest uuid;
  code text;
  qr text;
  draft jsonb := jsonb_build_object(
    'name','Organizer rollback','route_mode','any','leaderboard_visible',false,
    'guide_mode','fixed','guide_lat',25.03366,'guide_lng',121.56456,
    'starts_at',now()-interval '5 minutes','ends_at',now()+interval '1 hour','time_limit_min',30);
  first_quest jsonb := '{"type":"arrive","name":"First","ordinal":1,"points":11,"location_lat":25.03366,"location_lng":121.56456,"arrive_check":"gps_qr"}';
  second_quest jsonb := '{"type":"arrive","name":"Second","ordinal":2,"points":13,"location_lat":25.03366,"location_lng":121.56456}';
  stamp_at text;
  result jsonb;
begin
  foreach account in array array[organizer,co_admin,friend2,friend3,friend4,player,stranger] loop
    insert into auth.users(id,email) values(account,'d1-rollback-'||account||'@example.invalid');
    insert into public.profiles(id,name,can_create_hunts) values(account,'Organizer rollback',account=organizer)
    on conflict(id) do update set can_create_hunts=excluded.can_create_hunts;
  end loop;
  insert into public.friendships(user_id,friend_id)
  select organizer,f from unnest(array[co_admin,friend2,friend3,friend4]) f;

  assert not has_table_privilege('authenticated','private.private_hunt_co_admins','select');
  assert not has_function_privilege('anon','public.private_hunt_reset(text,uuid)','execute');
  assert not has_function_privilege('anon','public.private_hunt_reorder(text,uuid[])','execute');
  assert not has_function_privilege('anon','public.private_hunt_delete(text)','execute');

  perform set_config('request.jwt.claim.sub',organizer::text,true);
  h:=public.private_hunt_create(draft)->>'id';
  perform public.private_hunt_quest_save(h,first_quest);
  perform public.private_hunt_quest_save(h,second_quest);
  perform public.private_hunt_quest_save(h,second_quest||'{"type":"catch","name":"Catch","ordinal":3,"catch_count":1}');
  select id into strict a from public.private_hunt_quests where hunt_id=h and ordinal=1;
  select id into strict b from public.private_hunt_quests where hunt_id=h and ordinal=2;
  select id into strict catch_quest from public.private_hunt_quests where hunt_id=h and ordinal=3;
  assert public.private_hunt_edit_state(h)->>'role'='owner';
  perform pg_temp.expect_private_hunt(format('select public.private_hunt_admin_add(%L,%L)',h,stranger),'not_friend');
  perform public.private_hunt_admin_add(h,co_admin);
  perform public.private_hunt_admin_add(h,friend2);
  perform public.private_hunt_admin_add(h,friend3);
  perform public.private_hunt_admin_add(h,co_admin);
  perform pg_temp.expect_private_hunt(format('select public.private_hunt_admin_add(%L,%L)',h,friend4),'too_many');
  assert (select count(*)=3 from public.private_hunt_admins(h));

  perform set_config('request.jwt.claim.sub',stranger::text,true);
  assert public.private_hunt_organized()='[]';
  perform pg_temp.expect_private_hunt(format('select public.private_hunt_edit_state(%L)',h),'not allowed');
  perform pg_temp.expect_private_hunt(format('select public.private_hunt_review(%L)',h),'not allowed');
  perform pg_temp.expect_private_hunt(format('select public.private_hunt_admins(%L)',h),'not allowed');
  perform pg_temp.expect_private_hunt(format('select public.private_hunt_reset(%L)',h),'not allowed');

  perform set_config('request.jwt.claim.sub',co_admin::text,true);
  assert public.private_hunt_organized()->0->>'role'='co_admin';
  result:=public.private_hunt_edit_state(h);
  assert result->>'role'='co_admin';
  qr:=result->'quests'->0->>'qr_token';
  assert qr is not null;
  assert private.can_access_hunt_media(h||'/photo.jpg',true);
  perform pg_temp.expect_private_hunt(format('select public.private_hunt_create(%L)',draft),'not allowed to create hunts');
  perform pg_temp.expect_private_hunt(format('select public.private_hunt_delete(%L)',h),'not allowed');
  perform pg_temp.expect_private_hunt(format('select public.private_hunt_admin_remove(%L,%L)',h,friend2),'not allowed');
  perform pg_temp.expect_private_hunt(format('select public.private_hunt_admin_add(%L,%L)',h,friend4),'not allowed');
  perform public.private_hunt_update(h,draft||'{"name":"Co-admin edit"}');
  perform public.private_hunt_quest_save(h,second_quest||jsonb_build_object('id',b,'name','Edited'));
  code:=public.private_hunt_publish(h)->>'join_code';

  perform set_config('request.jwt.claim.sub',player::text,true);
  assert public.private_hunt_join_code(code)->>'started_at' is null;
  perform set_config('request.jwt.claim.sub',friend2::text,true);
  perform public.private_hunt_join_code(code);
  perform set_config('request.jwt.claim.sub',co_admin::text,true);
  assert public.private_hunt_edit_state(h)->>'locked'='false';
  assert public.private_hunt_review(h)->'stats'->>'joined'='2';
  perform pg_temp.expect_private_hunt(format('select public.private_hunt_reorder(%L,%L)',h,array[b,b,catch_quest]),'bad_order');
  perform public.private_hunt_reorder(h,array[b,a,catch_quest]);
  assert public.private_hunt_edit_state(h)->'quests'->0->>'id'=b::text;

  perform set_config('request.jwt.claim.sub',player::text,true);
  perform public.private_hunt_start(h,25.03366,121.56456,10);
  perform public.private_hunt_quest_attempt(jsonb_build_object('quest_id',catch_quest,
    'lat',25.03366,'lng',121.56456,'accuracy',10));
  assert exists(select 1 from private.quest_spawns where quest_id=catch_quest and user_id=player);
  perform set_config('request.jwt.claim.sub',friend2::text,true);
  perform public.private_hunt_start(h,25.03366,121.56456,10);

  perform set_config('request.jwt.claim.sub',co_admin::text,true);
  assert public.private_hunt_edit_state(h)->>'locked'='true';
  perform pg_temp.expect_private_hunt(format('select public.private_hunt_reorder(%L,%L)',h,array[a,b,catch_quest]),'hunt_locked');
  perform pg_temp.expect_private_hunt(format('select public.private_hunt_quest_delete(%L)',b),'hunt_locked');
  perform pg_temp.expect_private_hunt(format('select public.private_hunt_update(%L,%L)',h,draft||'{"time_limit_min":35}'),'hunt_locked');
  assert public.private_hunt_reset(h,player)='{"reset":1,"locked":true}';
  assert not exists(select 1 from private.quest_spawns where quest_id=catch_quest and user_id=player);
  assert public.private_hunt_reset(h)='{"reset":2,"locked":false}';
  perform public.private_hunt_quest_delete(catch_quest);
  perform public.private_hunt_reorder(h,array[a,b]);

  for replay in 1..2 loop
    perform set_config('request.jwt.claim.sub',player::text,true);
    result:=public.private_hunt_start(h,25.03366,121.56456,10);
    assert result->>'started_at' is not null and result->>'reward_collected_at' is null;
    perform public.private_hunt_quest_complete(a,25.03366,121.56456,10,null,qr);
    perform public.private_hunt_quest_complete(b,25.03366,121.56456,10,null,null);
    result:=public.private_hunt_collect_reward(h,25.03366,121.56456,10);
    assert result->>'points'='24' and result->>'reward_collected_at' is not null;
    if replay=1 then stamp_at:=result->>'reward_collected_at';
    else assert result->>'reward_collected_at'=stamp_at; end if;
    assert (select count(*)=1 from public.my_passport() where place=h and how_earned='private_hunt');
    perform set_config('request.jwt.claim.sub',co_admin::text,true);
    assert public.private_hunt_edit_state(h)->>'locked'='true';
    assert public.private_hunt_reset(h,player)='{"reset":1,"locked":false}';
    perform set_config('request.jwt.claim.sub',player::text,true);
    assert (select count(*)=1 from public.my_passport() where place=h and how_earned='private_hunt');
  end loop;

  perform set_config('request.jwt.claim.sub',co_admin::text,true);
  perform public.private_hunt_close(h);
  perform set_config('request.jwt.claim.sub',organizer::text,true);
  perform public.private_hunt_admin_remove(h,co_admin);
  perform set_config('request.jwt.claim.sub',co_admin::text,true);
  assert public.private_hunt_organized()='[]';
  perform pg_temp.expect_private_hunt(format('select public.private_hunt_edit_state(%L)',h),'not allowed');
  perform set_config('request.jwt.claim.sub',organizer::text,true);
  perform public.private_hunt_delete(h);
  assert not exists(select 1 from public.hunts where id=h);
end
$$;

select 'Private hunt organizer tools rollback assertions passed' as result;
