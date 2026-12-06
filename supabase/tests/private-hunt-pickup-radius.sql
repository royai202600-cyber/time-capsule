-- Run after the held migration inside the same transaction, then roll back.
create function pg_temp.expect_pickup_error(statement text, message text, code text default 'P0001')
returns void language plpgsql as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlerrm = message and sqlstate = code then return; end if;
    raise exception 'expected % (%), got % (%)', message, code, sqlerrm, sqlstate;
  end;
  raise exception 'expected %, call succeeded', message;
end
$$;

do $$
declare
  organizer uuid := gen_random_uuid();
  player uuid := gen_random_uuid();
  landmark public.public_capsule_spots;
  draft jsonb;
  small text;
  legacy text;
  near_hunt text;
  join_code text;
  quest jsonb;
  arrive_id uuid;
  shared_id uuid;
  catch_id uuid;
  landmark_id uuid;
  attempt uuid;
  request jsonb;
  lat25 double precision;
  lat40 double precision;
  lat90 double precision;
  metres_per_degree constant double precision := 111195;
begin
  assert not exists (select from public.hunts where pickup_radius_m is not null);
  assert not has_function_privilege('anon','private.hunt_pickup_radius(public.hunts)','execute');
  assert not has_function_privilege('authenticated','private.hunt_pickup_radius(public.hunts)','execute');
  assert not has_function_privilege('authenticated',
    'private.quest_at_pin(private.quest_rules,double precision,double precision,double precision,integer)','execute');

  insert into auth.users(id,email) values
    (organizer,'pickup-rollback-'||organizer||'@example.invalid'),
    (player,'pickup-rollback-'||player||'@example.invalid');
  insert into public.profiles(id,name,can_create_hunts) values
    (organizer,'Pickup rollback organizer',true),(player,'Pickup rollback player',false)
  on conflict(id) do update set can_create_hunts=excluded.can_create_hunts;
  select * into strict landmark from public.public_capsule_spots where place='taipei101' and kind='landmark';
  lat25 := landmark.lat+25/metres_per_degree;
  lat40 := landmark.lat+40/metres_per_degree;
  lat90 := landmark.lat+90/metres_per_degree;
  draft := jsonb_build_object('name','Pickup rollback','route_mode','any','leaderboard_visible',false,
    'guide_mode','fixed','guide_lat',landmark.lat,'guide_lng',landmark.lng,
    'starts_at',now()-interval '1 minute','ends_at',now()+interval '2 hours','time_limit_min',30);
  quest := jsonb_build_object('type','arrive','name','Pickup stop','ordinal',1,'points',10,
    'location_lat',landmark.lat,'location_lng',landmark.lng);

  perform set_config('request.jwt.claim.sub',organizer::text,true);
  perform pg_temp.expect_pickup_error(format('select public.private_hunt_create(%L)',draft||'{"pickup_radius_m":105}'),'bad_pickup_radius');
  legacy := public.private_hunt_create(draft)->>'id';
  assert (select pickup_radius_m=100 from public.hunts where id=legacy);
  -- Simulate a hunt already in the database when the nullable column was added.
  update public.hunts set pickup_radius_m=null where id=legacy;
  perform public.private_hunt_update(legacy,draft);
  perform public.private_hunt_update(legacy,draft||'{"pickup_radius_m":100}');
  assert (select pickup_radius_m is null from public.hunts where id=legacy);
  assert public.private_hunt_edit_state(legacy)->'draft'->>'pickup_radius_m'='100';
  update private.game_config set action_radius_m=50 where singleton;
  assert (select private.hunt_pickup_radius(h)=50 from public.hunts h where id=legacy);
  update private.game_config set action_radius_m=100 where singleton;
  perform public.private_hunt_quest_save(legacy,quest);
  join_code := public.private_hunt_publish(legacy)->>'join_code';
  perform set_config('request.jwt.claim.sub',player::text,true);
  assert public.private_hunt_join_code(join_code)->>'pickup_radius_m'='100';
  perform public.private_hunt_start(legacy,lat90,landmark.lng,10);
  select id into strict arrive_id from public.private_hunt_quests where hunt_id=legacy;
  assert (public.private_hunt_quest_complete(arrive_id,lat90,landmark.lng,10,null,null)->>'points_gained')::int=10;

  perform set_config('request.jwt.claim.sub',organizer::text,true);
  small := public.private_hunt_create(draft||'{"pickup_radius_m":35}')->>'id';
  perform pg_temp.expect_pickup_error(format('select public.private_hunt_update(%L,%L)',small,draft||'{"pickup_radius_m":15}'),'bad_pickup_radius');
  perform pg_temp.expect_pickup_error(format('select public.private_hunt_update(%L,%L)',small,draft||'{"pickup_radius_m":31}'),'bad_pickup_radius');
  perform public.private_hunt_update(small,draft||'{"pickup_radius_m":30}');
  perform public.private_hunt_update(small,draft);
  assert public.private_hunt_edit_state(small)->'draft'->>'pickup_radius_m'='30';
  perform public.private_hunt_quest_save(small,quest);
  perform public.private_hunt_quest_save(small,quest||'{"name":"Shared arrival","ordinal":2}');
  perform public.private_hunt_quest_save(small,quest||'{"type":"catch","ordinal":3}');
  perform public.private_hunt_quest_save(small,quest||jsonb_build_object('type','landmark','ordinal',4,'landmark_id',landmark.id));
  select id into strict arrive_id from public.private_hunt_quests where hunt_id=small and ordinal=1;
  select id into strict shared_id from public.private_hunt_quests where hunt_id=small and ordinal=2;
  select id into strict catch_id from public.private_hunt_quests where hunt_id=small and ordinal=3;
  select id into strict landmark_id from public.private_hunt_quests where hunt_id=small and ordinal=4;
  join_code := public.private_hunt_publish(small)->>'join_code';

  perform set_config('request.jwt.claim.sub',player::text,true);
  assert public.private_hunt_join_code(join_code)->>'pickup_radius_m'='30';
  perform set_config('request.jwt.claim.sub',organizer::text,true);
  assert not (public.private_hunt_edit_state(small) ? 'pickup_radius_locked');
  assert public.private_hunt_edit_state(small)->>'locked'='false';
  perform public.private_hunt_update(small,draft||'{"pickup_radius_m":35}');
  assert public.private_hunt_edit_state(small)->'draft'->>'pickup_radius_m'='35';
  perform public.private_hunt_update(small,draft||'{"pickup_radius_m":30}');
  perform public.private_hunt_update(small,draft||'{"description":"Older editor saved"}');
  assert public.private_hunt_edit_state(small)->'draft'->>'description'='Older editor saved';
  assert public.private_hunt_edit_state(small)->'draft'->>'pickup_radius_m'='30';

  perform set_config('request.jwt.claim.sub',player::text,true);
  perform pg_temp.expect_pickup_error(format('select public.private_hunt_start(%L,%L,%L,10)',small,lat40,landmark.lng),'too_far');
  perform public.private_hunt_start(small,lat25,landmark.lng,10);
  perform pg_temp.expect_pickup_error(format('select public.private_hunt_quest_complete(%L,%L,%L,10,null,null)',arrive_id,lat40,landmark.lng),'too_far');
  assert (public.private_hunt_quest_complete(arrive_id,lat25,landmark.lng,10,null,null)->>'points_gained')::int=10;
  request := jsonb_build_object('quest_id',shared_id,'lat',lat40,'lng',landmark.lng,'accuracy',10);
  perform pg_temp.expect_pickup_error(format('select public.private_hunt_quest_attempt(%L)',request),'too_far');
  assert public.private_hunt_quest_attempt(request||jsonb_build_object('lat',lat25))->>'done'='true';
  request := request||jsonb_build_object('context','private_hunt','quest_id',catch_id);
  perform pg_temp.expect_pickup_error(format('select public.quest_dungeon_start(%L)',request),'too_far');
  attempt := (public.quest_dungeon_start(request||jsonb_build_object('lat',lat25))->>'attempt_id')::uuid;
  update private.quest_dungeon_attempts set started_at=clock_timestamp()-interval '5 seconds' where id=attempt;
  request := request||jsonb_build_object('attempt_id',attempt,'won',true);
  perform pg_temp.expect_pickup_error(format('select public.quest_dungeon_finish(%L)',request),'too_far');
  assert public.quest_dungeon_finish(request||jsonb_build_object('lat',lat25))->>'done'='true';
  perform private.quest_record_landmark(landmark.id,lat40,landmark.lng);
  assert not exists(select from public.private_hunt_quest_progress where quest_id=landmark_id and user_id=player);
  perform private.quest_record_landmark(landmark.id,lat25,landmark.lng);
  assert exists(select from public.private_hunt_quest_progress where quest_id=landmark_id and user_id=player and completed_at is not null);
  perform pg_temp.expect_pickup_error(format('select public.private_hunt_collect_reward(%L,%L,%L,10)',small,lat40,landmark.lng),'too_far');
  assert public.private_hunt_collect_reward(small,lat25,landmark.lng,10)->>'reward_collected_at' is not null;

  perform set_config('request.jwt.claim.sub',organizer::text,true);
  perform public.private_hunt_update(small,draft||'{"pickup_radius_m":30,"description":"Saved after starting"}');
  assert public.private_hunt_edit_state(small)->>'locked'='true';
  assert public.private_hunt_edit_state(small)->'draft'->>'description'='Saved after starting';
  perform pg_temp.expect_pickup_error(format('select public.private_hunt_update(%L,%L)',small,draft||'{"pickup_radius_m":40}'),
    'hunt_locked','PT409');
  assert public.private_hunt_reset(small)->>'locked'='false';
  assert exists (select from public.private_hunt_members where hunt_id=small and user_id=player);
  perform public.private_hunt_update(small,draft||'{"pickup_radius_m":40}');
  assert public.private_hunt_edit_state(small)->'draft'->>'pickup_radius_m'='40';
  assert public.private_hunt_edit_state(legacy)->>'locked'='true';
  perform public.private_hunt_update(legacy,draft||'{"pickup_radius_m":100}');
  assert (select pickup_radius_m is null from public.hunts where id=legacy);

  near_hunt := public.private_hunt_create(draft||'{"guide_mode":"near","guide_lat":null,"guide_lng":null,"pickup_radius_m":30}') ->> 'id';
  perform public.private_hunt_quest_save(near_hunt,quest);
  join_code := public.private_hunt_publish(near_hunt)->>'join_code';
  perform set_config('request.jwt.claim.sub',player::text,true);
  perform public.private_hunt_join_code(join_code);
  assert public.private_hunt_start(near_hunt,lat90,landmark.lng,10)->>'started_at' is not null;
  select id into strict arrive_id from public.private_hunt_quests where hunt_id=near_hunt;
  perform public.private_hunt_quest_complete(arrive_id,lat25,landmark.lng,10,null,null);
  assert public.private_hunt_collect_reward(near_hunt,lat90,landmark.lng,10)->>'reward_collected_at' is not null;
  assert not exists (select from public.hunts where kind='system' and pickup_radius_m is not null);
end
$$;

select 'Private pickup radius, first-start locking, reset, old drafts, defaults, guides, dungeons and Landmark settlement passed' as result;
