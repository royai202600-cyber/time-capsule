-- Rehearse in the same transaction as the held migration, then roll back.
create function pg_temp.expect_dungeon(statement text, expected text)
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
  player uuid := gen_random_uuid();
  stranger uuid := gen_random_uuid();
  account uuid;
  base public.public_capsule_spots;
  p_hunt text;
  c_hunt text;
  capsule uuid;
  code text;
  player_quest uuid;
  route_quest uuid;
  city_quest uuid;
  arrive_quest uuid;
  route_arrive jsonb;
  city_arrive jsonb;
  loc jsonb;
  quest_place jsonb;
  target jsonb;
  mode text;
  attempt uuid;
  retry uuid;
  result jsonb;
  receipt jsonb;
  rewards_before jsonb;
  legacy private.quest_spawns;
  points integer;
begin
  foreach account in array array[organizer, player, stranger] loop
    insert into auth.users(id, email) values(account, 'd2-rollback-'||account||'@example.invalid');
    insert into public.profiles(id, name, can_create_hunts) values(account,'Dungeon rollback',account=organizer)
    on conflict (id) do update set can_create_hunts=excluded.can_create_hunts;
  end loop;
  insert into private.admin_members(user_id,role) values(organizer,'admin'),(player,'viewer');
  insert into public.friendships(user_id,friend_id) values(organizer,player),(player,organizer);
  select * into strict base from public.public_capsule_spots where place='taipei101' and kind='landmark';
  loc:=jsonb_build_object('lat',base.lat,'lng',base.lng,'accuracy',10);
  quest_place:=jsonb_build_object('name','Dungeon rollback','location_lat',base.lat,'location_lng',base.lng);

  perform set_config('request.jwt.claim.sub',organizer::text,true);
  p_hunt:=public.private_hunt_create(jsonb_build_object(
    'name','Dungeon rollback','route_mode','ordered','leaderboard_visible',false,
    'guide_mode','fixed','guide_lat',base.lat,'guide_lng',base.lng,
    'starts_at',now()-interval '1 minute','ends_at',now()+interval '1 hour','time_limit_min',30))->>'id';
  perform public.private_hunt_quest_save(p_hunt,quest_place||'{"type":"arrive","ordinal":1,"points":11}');
  perform public.private_hunt_quest_save(p_hunt,quest_place||'{"type":"catch","ordinal":2,"points":19,"catch_count":2}');
  select id into strict arrive_quest from public.private_hunt_quests where hunt_id=p_hunt and ordinal=1;
  select id into strict player_quest from public.private_hunt_quests where hunt_id=p_hunt and ordinal=2;
  code:=public.private_hunt_publish(p_hunt)->>'join_code';
  capsule:=public.send_capsule(player,'dome','Dungeon rollback letter','',now()+interval '1 hour',
    p_route=>jsonb_build_array(quest_place||'{"type":"arrive"}',quest_place||'{"type":"catch","catch_count":2}'));

  result:=public.admin_city_hunt_save(null,'taipei',jsonb_build_object(
    'name_en','Rollback dungeon','name_zh','地城測試','landmark_id',base.id,
    'starts_at',now()-interval '1 minute','ends_at',now()+interval '1 hour'),
    jsonb_build_array(
      loc||'{"type":"arrive","name_en":"Arrive","name_zh":"抵達","points":11}',
      loc||'{"type":"catch","name_en":"Dungeon","name_zh":"地城","points":23,"catch_count":2}', '{"type":"landmark"}'::jsonb));
  c_hunt:=result->>'id';
  perform public.admin_city_hunt_set_status(c_hunt,'staff');

  perform set_config('request.jwt.claim.sub',player::text,true);
  perform public.game_state();
  update public.player_game set wax_balls=0,gold_balls=0 where user_id=player;
  select jsonb_build_array(g.wax_balls,g.gold_balls) into strict rewards_before from public.player_game g where user_id=player;
  perform public.private_hunt_join_code(code);
  perform pg_temp.expect_dungeon(format('select public.quest_dungeon_start(%L)',
    loc||jsonb_build_object('context','private_hunt','quest_id',player_quest)),'not_started');
  perform public.private_hunt_start(p_hunt,base.lat,base.lng,10);
  perform pg_temp.expect_dungeon(format('select public.quest_dungeon_start(%L)',
    loc||jsonb_build_object('context','private_hunt','quest_id',player_quest)),'locked');
  perform public.private_hunt_quest_complete(arrive_quest,base.lat,base.lng,10,null,null);

  result:=public.route_progress(capsule);
  route_arrive:=result->0;
  route_quest:=(result->1->>'quest_id')::uuid;
  perform pg_temp.expect_dungeon(format('select public.quest_dungeon_start(%L)',
    loc||jsonb_build_object('context','route','capsule_id',capsule,'quest_id',route_quest)),'locked');
  assert public.route_attempt(capsule,loc||jsonb_build_object('quest_id',route_arrive->>'quest_id'))->>'done'='true';

  perform public.city_hunt_join(c_hunt);
  perform public.city_hunt_check_in(c_hunt,base.lat,base.lng,10);
  result:=public.city_hunt_quests(c_hunt);
  city_arrive:=result->0;
  city_quest:=(result->1->>'quest_id')::uuid;
  assert public.city_hunt_quest_attempt(loc||jsonb_build_object('quest_id',city_arrive->>'quest_id'))->>'done'='true';

  -- A Corrupted Capsule already released by the previous client remains valid.
  perform private.quest_start_spawns('private_hunt',player_quest,
    private.private_quest_rule((select w from public.private_hunt_quests w where id=player_quest)),
    (select started_at from public.private_hunt_members where hunt_id=p_hunt and user_id=player),1,now()+interval '5 minutes');
  select * into strict legacy from private.quest_spawns where quest_id=player_quest and user_id=player;
  assert private.quest_spawn_available(legacy);

  perform pg_temp.expect_dungeon(format('select public.private_hunt_quest_attempt(%L)',loc||jsonb_build_object('quest_id',player_quest)),'bad_rule');
  perform pg_temp.expect_dungeon(format('select public.route_attempt(%L,%L)',capsule,loc||jsonb_build_object('quest_id',route_quest)),'bad_rule');
  perform pg_temp.expect_dungeon(format('select public.city_hunt_quest_attempt(%L)',loc||jsonb_build_object('quest_id',city_quest)),'bad_rule');
  assert (select count(*)=1 from private.quest_spawns where user_id=player);

  foreach mode in array array['private_hunt','route','city_hunt'] loop
    target:=loc||jsonb_strip_nulls(jsonb_build_object('context',mode,
      'quest_id',case mode when 'private_hunt' then player_quest when 'route' then route_quest else city_quest end,
      'capsule_id',case when mode='route' then capsule end));
    points:=case mode when 'private_hunt' then 19 when 'city_hunt' then 23 else 0 end;

    perform set_config('request.jwt.claim.sub',stranger::text,true);
    perform pg_temp.expect_dungeon(format('select public.quest_dungeon_start(%L)',target),'not_joined');
    perform set_config('request.jwt.claim.sub',player::text,true);
    perform pg_temp.expect_dungeon(format('select public.quest_dungeon_start(%L)',target||'{"accuracy":250}'),'too_far');
    result:=public.quest_dungeon_start(target);
    attempt:=(result->>'attempt_id')::uuid;
    assert (result->>'min_seconds')::int>0;
    assert (public.quest_dungeon_start(target)->>'attempt_id')::uuid=attempt;
    receipt:=loc||jsonb_build_object('attempt_id',attempt,'won',true);
    perform pg_temp.expect_dungeon(format('select public.quest_dungeon_finish(%L)',receipt),'too_fast');
    update private.quest_dungeon_attempts set started_at=clock_timestamp()-interval '8 seconds' where id=attempt;
    perform pg_temp.expect_dungeon(format('select public.quest_dungeon_finish(%L)',receipt||'{"accuracy":250}'),'too_far');
    assert public.quest_dungeon_finish(receipt||'{"won":false}')='{"ok":false,"done":false,"points":0}';
    perform pg_temp.expect_dungeon(format('select public.quest_dungeon_finish(%L)',receipt),'already_done');
    if mode='private_hunt' then
      assert (select m.points=11 from public.private_hunt_members m where m.hunt_id=p_hunt and m.user_id=player);
      assert private.quest_spawn_available(legacy);
    end if;
    retry:=(public.quest_dungeon_start(target)->>'attempt_id')::uuid;
    assert retry<>attempt;
    update private.quest_dungeon_attempts set started_at=clock_timestamp()-interval '8 seconds' where id=retry;
    receipt:=loc||jsonb_build_object('attempt_id',retry,'won',true);
    assert public.quest_dungeon_finish(receipt)=jsonb_build_object('ok',true,'done',true,'points',points);
    perform pg_temp.expect_dungeon(format('select public.quest_dungeon_finish(%L)',receipt),'already_done');
    perform pg_temp.expect_dungeon(format('select public.quest_dungeon_start(%L)',target),'already_done');
  end loop;

  assert (select m.points=30 and m.finished_at is not null from public.private_hunt_members m where m.hunt_id=p_hunt and m.user_id=player);
  assert (select route_done=2 from public.capsules where id=capsule), 'route win did not complete its stop';
  assert (select p.completed_at is not null from private.city_hunt_located_progress p where p.quest_id=city_quest and p.user_id=player), 'City Hunt win did not complete its quest';
  assert rewards_before=(select jsonb_build_array(g.wax_balls,g.gold_balls) from public.player_game g where user_id=player), 'dungeon changed ball balances';
  assert not has_function_privilege('anon','public.quest_dungeon_start(jsonb)','execute');
  assert not has_function_privilege('anon','public.quest_dungeon_finish(jsonb)','execute');
  assert not has_table_privilege('authenticated','private.quest_dungeon_attempts','select');

  perform set_config('request.jwt.claim.sub',organizer::text,true);
  assert public.private_hunt_reset(p_hunt,player)='{"reset":1,"locked":false}';
  assert not exists (select 1 from private.quest_dungeon_attempts where hunt_id=p_hunt and user_id=player);
end
$$;

select 'Three dungeon contexts, legacy spawns, points, inventory and replay assertions passed' as result;
