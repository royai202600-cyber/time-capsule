-- Run after the held migration inside a transaction that rolls back.
do $$
declare
  walker uuid := gen_random_uuid();
  newer_stop uuid := gen_random_uuid();
  older_stop uuid := gen_random_uuid();
  prefix text := 'city-replays-rollback-' || gen_random_uuid() || '-';
  template public.hunts;
  hunt jsonb;
  route jsonb;
  board jsonb;
  stop uuid;
begin
  assert has_function_privilege('authenticated','public.city_replays()','execute');
  assert not has_function_privilege('anon','public.city_replays()','execute');
  assert not has_function_privilege('service_role','public.city_replays()','execute');
  assert not has_function_privilege('authenticated','private.mark_city_replay_shared()','execute');
  assert has_function_privilege('authenticated','public.my_replays()','execute');
  assert not has_function_privilege('anon','public.my_replays()','execute');
  assert not has_function_privilege('service_role','public.my_replays()','execute');
  assert not has_table_privilege('authenticated','private.hunt_finished_runs','select');

  insert into auth.users(id,email) values (walker,prefix || '@example.invalid');
  insert into public.profiles(id,name) values (walker,'City Replay Rollback') on conflict (id) do nothing;
  perform set_config('request.jwt.claim.sub',walker::text,true);
  assert public.city_replays() = '[]'::jsonb;
  select * into strict template from public.hunts where id='xinyi-2026-11';

  insert into private.quest_rules(id,type,location_lat,location_lng,name_zh,name_en) values
    (older_stop,'arrive',25.033,121.565,'原本的旗','Old flag'),
    (newer_stop,'arrive',25.034,121.565,'移動後的旗','New flag');

  -- Twelve live hunts, then a staff-only, draft and hidden hunt. The hunt has
  -- changed since these runs. Two versions of the course have five samples each.
  insert into public.hunts(id,name_zh,name_en,city_zh,city_en,starts_at,ends_at,keeper_lat,keeper_lng,
    keeper_spot_zh,keeper_spot_en,area_lat,area_lng,area_radius_m,reward_xp,reward_gold,landmark,
    status,hidden_at,style,route_mode)
  select prefix || i, '重播測試', 'Replay rollback', template.city_zh, template.city_en,
    now()-interval '3 days', now()-interval '1 day', template.keeper_lat, template.keeper_lng,
    template.keeper_spot_zh, template.keeper_spot_en, template.area_lat, template.area_lng,
    template.area_radius_m, 1, 0, template.landmark,
    case i when 13 then 'staff' when 14 then 'draft' else 'live' end,
    case when i=15 then now() end, 'challenge', 'ordered'
  from generate_series(1,15) i;

  insert into private.city_hunt_located_quests(hunt_id,quest_id,ordinal,points,retired_at)
  values (prefix || '1',older_stop,1,1,now()),(prefix || '1',newer_stop,1,1,null);

  insert into private.city_hunt_run_settings(hunt_id,user_id,run_at,quest_ids,time_limit_min,
    reward_xp,reward_gold,repeat_xp,located_only,public_run,style,route_mode)
  select prefix || h, walker, now()-interval '2 days'+i*interval '1 hour',
    array[case when i<=5 then older_stop else newer_stop end], 30, 1, 0, 0, true, true, 'orienteering', 'any'
  from generate_series(1,15) h cross join generate_series(1,10) i;

  insert into private.hunt_finished_runs(kind,hunt_id,user_id,started_at,finished_at,area,punches,points,publicly_shared)
  select 'city', s.hunt_id, walker, s.run_at, s.run_at+interval '50 seconds',
    jsonb_build_object('lat',q.location_lat,'lng',q.location_lng,'radius_m',500),
    jsonb_build_array(jsonb_build_object('quest_id',q.id,'ordinal',1,'name_zh',q.name_zh,'name_en',q.name_en,
      'lat',q.location_lat,'lng',q.location_lng,'at',s.run_at+interval '49 seconds')),
    jsonb_build_array(jsonb_build_object('lat',q.location_lat,'lng',q.location_lng,'t',0),
      jsonb_build_object('lat',q.location_lat,'lng',q.location_lng,'t',49)), true
  from private.city_hunt_run_settings s join private.quest_rules q on q.id = s.quest_ids[1]
  where s.user_id=walker and starts_with(s.hunt_id,prefix);

  board := public.city_replays();
  assert board = public.city_replays(), 'the daily draw must be repeatable';
  assert jsonb_array_length(board)=10, 'the list must stop at ten hunts';
  assert (select count(distinct h->>'id') from jsonb_array_elements(board) h)=10;

  for hunt in select value from jsonb_array_elements(board) loop
    assert starts_with(hunt->>'id',prefix);
    assert substr(hunt->>'id',length(prefix)+1)::integer between 1 and 12;
    assert hunt->>'style'='orienteering' and hunt->>'route_mode'='any';
    assert jsonb_array_length(hunt->'stops')=1;
    assert jsonb_array_length(hunt->'routes')=4, 'only four runs from the same version';
    stop := (hunt#>>'{stops,0,quest_id}')::uuid;
    assert hunt#>>'{stops,0,type}'='arrive';
    assert hunt#>>'{stops,0,name_en}'=case when stop=older_stop then 'Old flag' else 'New flag' end;
    assert hunt#>'{area,lat}'=hunt#>'{stops,0,lat}';
    assert not ((hunt->'stops'->0) ?| array['at','date','user_id']);
    for route in select value from jsonb_array_elements(hunt->'routes') loop
      assert route#>'{points,0,lat}'=hunt#>'{stops,0,lat}';
      assert route#>'{punches,0,quest_id}'=to_jsonb(stop);
      assert route#>>'{punches,0,t}'='49' and route->>'duration_s'='50';
      assert route->>'you'='true';
      assert not (route ?| array['user','user_id','started_at','finished_at','date']);
    end loop;
  end loop;
  assert jsonb_array_length(public.my_replays())=150, 'owners see all their saved runs';
  perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
  assert public.my_replays()='[]'::jsonb, 'owner history must not include anyone else';
  raise notice 'Replay daily draw, course snapshots, limits, owner history, permissions and payload passed.';
end
$$;
