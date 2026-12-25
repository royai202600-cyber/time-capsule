-- Run after the held migration inside a transaction that rolls back.
do $$
declare
  players uuid[] := array(select gen_random_uuid() from generate_series(1,6));
  player uuid;
  sample_hunt text;
  prefix text := 'city-replays-rollback-' || gen_random_uuid() || '-';
  template public.hunts;
  board jsonb;
  sample jsonb;
  route jsonb;
  legacy_route uuid;
begin
  assert has_function_privilege('authenticated','public.city_replays()','execute');
  assert has_function_privilege('authenticated','public.my_replays()','execute');
  assert not has_function_privilege('anon','public.city_replays()','execute');
  assert not has_function_privilege('service_role','public.city_replays()','execute');
  assert not has_function_privilege('anon','public.my_replays()','execute');
  assert not has_function_privilege('service_role','public.my_replays()','execute');
  assert not has_function_privilege('authenticated','private.city_replay_current_course(public.hunts)','execute');
  assert not has_table_privilege('authenticated','private.hunt_finished_runs','select');

  foreach player in array players loop
    insert into auth.users(id,email) values(player,prefix || player || '@example.invalid');
    insert into public.profiles(id,name) values(player,'Replay walker ' || array_position(players,player))
      on conflict (id) do update set name=excluded.name;
  end loop;
  perform set_config('request.jwt.claim.sub',players[1]::text,true);
  select * into strict template from public.hunts where id='xinyi-2026-11';
  sample_hunt := prefix || '1';

  -- The first hunt has a renamed flag. A route using either quest version
  -- belongs to the same course. The last three hunts are excluded by status.
  create temp table replay_course_test(
    n integer, hunt_id text, original_stop uuid, active_stop uuid
  ) on commit drop;
  insert into pg_temp.replay_course_test
  select n,prefix || n,stop,case when n=1 then gen_random_uuid() else stop end
  from (select n,gen_random_uuid() as stop from generate_series(1,15) n) q;

  insert into public.hunts(id,name_zh,name_en,city_zh,city_en,starts_at,ends_at,keeper_lat,keeper_lng,
    keeper_spot_zh,keeper_spot_en,area_lat,area_lng,area_radius_m,reward_xp,reward_gold,landmark,
    status,hidden_at,style,route_mode)
  select hunt_id,'重播測試','Replay rollback',template.city_zh,template.city_en,
    now()-interval '3 days',now()-interval '1 day',template.keeper_lat,template.keeper_lng,
    template.keeper_spot_zh,template.keeper_spot_en,25.033,121.565,500,1,0,template.landmark,
    case n when 13 then 'staff' when 14 then 'draft' else 'live' end,
    case when n=15 then now() end,'orienteering','ordered'
  from pg_temp.replay_course_test;

  insert into private.quest_rules(id,type,location_lat,location_lng,name_zh,name_en)
  select original_stop,'arrive'::private.quest_type,25.033,121.565,'原本的旗','Original flag' from pg_temp.replay_course_test
  union all
  select active_stop,'arrive'::private.quest_type,25.033,121.565,'改名的旗','Renamed flag'
  from pg_temp.replay_course_test where n=1;
  insert into private.city_hunt_located_quests(hunt_id,quest_id,ordinal,points,retired_at,lineage_id)
  select hunt_id,active_stop,1,1,null,original_stop from pg_temp.replay_course_test
  union all
  select hunt_id,original_stop,1,1,now(),original_stop from pg_temp.replay_course_test where n=1;

  -- One walker has three runs while five other walkers have one. One of the
  -- six walkers is already past the public expiry. Also seed one legacy save.
  insert into private.city_hunt_run_settings(hunt_id,user_id,run_at,quest_ids,time_limit_min,
    reward_xp,reward_gold,repeat_xp,located_only,public_run,style,route_mode)
  select h.hunt_id,players[p],now()-interval '2 days'+i*interval '1 hour',
    array[case when p<=2 then h.original_stop else h.active_stop end],30,1,0,0,true,true,'orienteering','ordered'
  from pg_temp.replay_course_test h
  cross join generate_series(1,6) p
  cross join lateral generate_series(1,case when p=1 then 4 else 1 end) i
  where h.n=1
  union all
  select h.hunt_id,players[1],now()-interval '2 days',
    array[h.active_stop],30,1,0,0,true,true,'orienteering','ordered'
  from pg_temp.replay_course_test h where h.n in (13,14,15);

  insert into private.hunt_finished_runs(kind,hunt_id,user_id,started_at,finished_at,area,punches,points,shared_at)
  select 'city',s.hunt_id,s.user_id,s.run_at,s.run_at+interval '50 seconds',
    jsonb_build_object('lat',q.location_lat,'lng',q.location_lng,'radius_m',500),
    jsonb_build_array(jsonb_build_object('quest_id',q.id,'ordinal',1,'name_zh',q.name_zh,'name_en',q.name_en,
      'lat',q.location_lat,'lng',q.location_lng,'at',s.run_at+interval '49 seconds')),
    '[{"lat":25.033,"lng":121.565,"t":0},{"lat":25.033,"lng":121.565,"t":49}]'::jsonb,
    case
      when s.user_id=players[6] then now()-interval '720 hours 1 microsecond'
      when s.run_at=now()-interval '2 days'+interval '4 hours' then null
      else now()-interval '720 hours'+interval '1 microsecond'
    end
  from private.city_hunt_run_settings s join private.quest_rules q on q.id=s.quest_ids[1]
  where starts_with(s.hunt_id,prefix);

  select id into strict legacy_route from private.hunt_finished_runs
  where hunt_id=sample_hunt and user_id=players[1] and shared_at is null;
  assert not exists (select from jsonb_array_elements(public.my_replays()) h
    where h#>>'{routes,0,id}'=legacy_route::text);
  assert jsonb_array_length(public.my_replays())=6;

  board := public.city_replays();
  assert board=public.city_replays(), 'the daily draw must be repeatable';
  assert (select count(*) from jsonb_array_elements(board) h where starts_with(h->>'id',prefix))=1;
  select h into strict sample from jsonb_array_elements(board) h where h->>'id'=sample_hunt;
  assert jsonb_array_length(sample->'routes')=4;
  assert (select count(distinct r->>'name') from jsonb_array_elements(sample->'routes') r)=4;
  assert not exists (select from jsonb_array_elements(sample->'routes') r
    where r->>'name'='Replay walker 6' or r->>'id'=legacy_route::text);
  assert sample#>>'{stops,0,type}'='arrive';
  assert not ((sample->'stops'->0) ?| array['at','date','user_id']);
  for route in select value from jsonb_array_elements(sample->'routes') loop
    assert route#>'{punches,0,quest_id}'=sample#>'{stops,0,quest_id}';
    assert route#>>'{punches,0,t}'='49' and route->>'duration_s'='50';
    assert not (route ?| array['user','user_id','started_at','finished_at','shared_at','date']);
  end loop;

  perform set_config('request.jwt.claim.sub',players[6]::text,true);
  assert (public.my_replays()#>>'{0,playable}')::boolean;
  update public.hunts set route_mode='any' where id=sample_hunt;
  assert not exists (select from jsonb_array_elements(public.city_replays()) h where h->>'id'=sample_hunt);
  assert not (public.my_replays()#>>'{0,playable}')::boolean;
  assert public.my_replays()#>'{0,routes,0,points}'='[]'::jsonb;
  update public.hunts set route_mode='ordered' where id=sample_hunt;
  assert (public.my_replays()#>>'{0,playable}')::boolean;

  -- Add an eligible replay to each remaining live hunt after testing the
  -- status filters independently of the ten-hunt sampling limit.
  insert into private.city_hunt_run_settings(hunt_id,user_id,run_at,quest_ids,time_limit_min,
    reward_xp,reward_gold,repeat_xp,located_only,public_run,style,route_mode)
  select hunt_id,players[2 + n % 4],now()-interval '2 days',array[active_stop],
    30,1,0,0,true,true,'orienteering','ordered'
  from pg_temp.replay_course_test where n between 2 and 12;

  insert into private.hunt_finished_runs(kind,hunt_id,user_id,started_at,finished_at,area,punches,points,shared_at)
  select 'city',s.hunt_id,s.user_id,s.run_at,s.run_at+interval '50 seconds',
    '{"lat":25.033,"lng":121.565,"radius_m":500}'::jsonb,
    jsonb_build_array(jsonb_build_object('quest_id',h.active_stop,'ordinal',1,'name_en','Flag','name_zh','旗',
      'lat',25.033,'lng',121.565,'at',s.run_at+interval '49 seconds')),
    '[{"lat":25.033,"lng":121.565,"t":0},{"lat":25.033,"lng":121.565,"t":49}]'::jsonb,now()
  from pg_temp.replay_course_test h join private.city_hunt_run_settings s using (hunt_id)
  where h.n between 2 and 12;

  board := public.city_replays();
  assert jsonb_array_length(board)=10;
  assert (select count(distinct h->>'id') from jsonb_array_elements(board) h)=10;
  perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  assert public.my_replays()='[]'::jsonb;
  raise notice 'Replay rollback passed for visibility, exact expiry, course versions, limits and one run per player.';
end
$$;
