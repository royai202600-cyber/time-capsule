-- Run the held migration and these fixtures inside a rollback transaction.
create function pg_temp.on_foot_error(statement text, expected text)
returns void language plpgsql as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlerrm=expected then return; end if;
    raise exception 'expected %, got %',expected,sqlerrm;
  end;
  raise exception 'expected %, call succeeded',expected;
end $$;

do $$
declare
  editor uuid := gen_random_uuid();
  walker uuid := gen_random_uuid();
  friend uuid := gen_random_uuid();
  stranger uuid := gen_random_uuid();
  l public.public_capsule_spots;
  city_draft jsonb;
  private_draft jsonb;
  quest jsonb;
  location jsonb;
  markers jsonb;
  points jsonb;
  result jsonb;
  hunt text;
  private_id text;
  code text;
  flags uuid[];
  actor uuid;
  replay uuid;
  earlier uuid;
  first_start timestamptz;
  change bigint;
  spawn_change private.admin_actions;
  spawn_rule private.vessel_spawn_rules;
begin
  assert not has_function_privilege('anon','public.hunt_routes(text,text)','execute');
  assert not has_table_privilege('authenticated','private.hunt_finished_runs','select');
  assert not exists (select from public.hunts where kind='system' and route_mode<>'ordered');

  foreach actor in array array[editor,walker,friend,stranger] loop
    insert into auth.users(id,email) values(actor,'on-foot-rollback-'||actor||'@example.invalid');
    insert into public.profiles(id,name,can_create_hunts) values(actor,'On foot rollback',actor=editor)
      on conflict(id) do update set can_create_hunts=excluded.can_create_hunts;
  end loop;
  insert into private.admin_members(user_id,role) values(editor,'owner'),(walker,'viewer'),(friend,'viewer'),(stranger,'viewer');
  insert into public.friendships(user_id,friend_id) values(walker,friend),(friend,walker);
  select * into strict l from public.public_capsule_spots where place='taipei101' and kind='landmark';
  city_draft := jsonb_build_object('name_en','On foot rollback','landmark_id',l.id,'style','orienteering',
    'route_mode','any','pickup_radius_m',30,'starts_at',now()-interval '1 hour',
    'keeper',jsonb_build_object('lat',l.lat,'lng',l.lng));
  quest := jsonb_build_object('type','arrive','lat',l.lat,'lng',l.lng,'name_zh','旗','name_en','Flag');
  markers := jsonb_build_array(quest,quest||'{"name_en":"Second flag"}');
  location := jsonb_build_object('lat',l.lat,'lng',l.lng,'accuracy',10);
  points := jsonb_build_array(jsonb_build_object('t',0,'lat',l.lat,'lng',l.lng),
    jsonb_build_object('t',0.000001,'lat',l.lat,'lng',l.lng));

  perform set_config('request.jwt.claim.sub',editor::text,true);
  perform pg_temp.on_foot_error(format('select public.admin_city_hunt_save(null,%L,%L,%L)',
    'taipei',city_draft,'[{"type":"landmark"}]'),'flags_only');
  result := public.admin_city_hunt_save(null,'taipei',city_draft,markers,'staff');
  hunt := result->>'id';
  assert result->>'style'='orienteering' and result->>'route_mode'='any' and result->>'pickup_radius_m'='30';
  flags := array(select (q->>'id')::uuid from jsonb_array_elements(result->'quests') q);

  perform set_config('request.jwt.claim.sub',walker::text,true);
  perform public.city_hunt_join(hunt);
  perform pg_temp.on_foot_error(format('select public.city_hunt_check_in(%L,%L,%L,10)',
    hunt,l.lat+0.0005,l.lng),'too_far');
  result := public.city_hunt_check_in(hunt,l.lat,l.lng,10);
  assert result->>'pickup_radius_m'='30' and jsonb_array_length(result->'punches')=2;
  assert result#>'{punches,0,at}'='null'::jsonb;
  perform set_config('request.jwt.claim.sub',editor::text,true);

  markers := public.admin_city_hunt(hunt)->'quests';
  result := public.admin_city_hunt_save(hunt,'taipei','{"route_mode":"ordered","pickup_radius_m":75}',markers);
  assert result->>'pickup_radius_m'='75';
  select max(id) into change from private.admin_actions where target_type='city_hunt' and target_id=hunt;

  perform set_config('request.jwt.claim.sub',walker::text,true);
  perform pg_temp.on_foot_error(format('select public.city_hunt_quest_attempt(%L)',
    location||jsonb_build_object('quest_id',flags[2],'lat',l.lat+0.0005)),'too_far');
  assert public.city_hunt_quest_attempt(location||jsonb_build_object('quest_id',flags[2]))->>'done'='true';
  assert public.city_hunt_quest_attempt(location||jsonb_build_object('quest_id',flags[1]))->>'done'='true';
  result := public.city_hunt_finish(hunt,l.lat,l.lng,10);
  assert result#>>'{hunt,pickup_radius_m}'='30' and result#>>'{hunt,punches,0,at}' is not null;
  assert result#>>'{hunt,duration_s}' is not null;
  perform pg_temp.on_foot_error(format('select public.hunt_route_save(%L,%L,%L)',
    'city',hunt,points||jsonb_build_array(jsonb_build_object('t',9999,'lat',l.lat,'lng',l.lng))),'bad_route');
  perform pg_temp.on_foot_error(format('select public.hunt_route_save(%L,%L,%L)',
    'city',hunt,jsonb_build_array(points->0,jsonb_build_object('t',0.000001,'lat',0,'lng',0))),'bad_route');
  replay := (public.hunt_route_save('city',hunt,points)->>'id')::uuid;
  assert replay is not null and public.hunt_route_save('city',hunt,points)->>'id'=replay::text;
  assert (select count(*) from private.hunt_finished_runs where hunt_id=hunt and user_id=walker)=1;

  foreach actor in array array[friend,stranger] loop
    perform set_config('request.jwt.claim.sub',actor::text,true);
    perform public.city_hunt_join(hunt);
    assert public.hunt_routes('city',hunt)='[]'::jsonb;
    result := public.city_hunt_check_in(hunt,l.lat,l.lng,10);
    assert result->>'pickup_radius_m'='75' and result->>'route_mode'='ordered';
    perform pg_temp.on_foot_error(format('select public.city_hunt_quest_attempt(%L)',
      location||jsonb_build_object('quest_id',flags[2])),'locked');
    perform public.city_hunt_quest_attempt(location||jsonb_build_object('quest_id',flags[1]));
    perform public.city_hunt_quest_attempt(location||jsonb_build_object('quest_id',flags[2]));
    perform public.city_hunt_finish(hunt,l.lat,l.lng,10);
    if actor=friend then assert public.hunt_routes('city',hunt)->0->>'id'=replay::text;
    else assert public.hunt_routes('city',hunt)='[]'::jsonb; end if;
  end loop;
  perform pg_temp.on_foot_error(format('select public.hunt_route_delete(%L)',replay),'not_found');
  perform set_config('request.jwt.claim.sub',walker::text,true);
  perform public.hunt_route_delete(replay);
  assert public.hunt_routes('city',hunt)='[]'::jsonb;
  perform public.hunt_route_save('city',hunt,points);
  delete from public.city_hunt_quest_progress where hunt_id=hunt and user_id=walker;
  assert not exists(select from private.hunt_finished_runs where id=replay);

  perform set_config('request.jwt.claim.sub',editor::text,true);
  assert public.admin_undo(change)->>'pickup_radius_m'='30';
  -- Legacy Activity must reach the installed dispatcher after Release 3.
  select * into strict spawn_rule from private.vessel_spawn_rules where vessel='bubble-tea';
  perform public.admin_spawn_rule_set(spawn_rule.vessel,
    case when spawn_rule.rarity='common' then 'rare' else 'common' end,spawn_rule.habitat,
    spawn_rule.local_start_hour,spawn_rule.local_end_hour,spawn_rule.month_day_start,spawn_rule.month_day_end,
    'On foot rollback');
  select * into strict spawn_change from private.admin_actions a where a.actor=editor and a.action='spawn.rule';
  assert public.admin_undo(spawn_change.id)=to_jsonb(spawn_rule);
  assert (select to_jsonb(r) from private.vessel_spawn_rules r where r.vessel=spawn_rule.vessel)=spawn_change.before;
  private_draft := jsonb_build_object('name','On foot rollback','route_mode','ordered','style','orienteering',
    'leaderboard_visible',true,'starts_at',now()-interval '1 minute','ends_at',now()+interval '1 hour',
    'time_limit_min',20,'guide_mode','fixed','guide_lat',l.lat,'guide_lng',l.lng);
  private_id := public.private_hunt_create(private_draft)->>'id';
  quest := jsonb_build_object('type','arrive','name','Flag','ordinal',1,'points',5,
    'location_lat',l.lat,'location_lng',l.lng,'arrive_check','gps_qr');
  perform public.private_hunt_quest_save(private_id,quest);
  perform pg_temp.on_foot_error(format('select public.private_hunt_publish(%L)',private_id),'flags_only');
  select array_agg(id) into flags from public.private_hunt_quests where hunt_id=private_id;
  perform public.private_hunt_quest_save(private_id,quest||jsonb_build_object('id',flags[1],'arrive_check','gps'));
  code := public.private_hunt_publish(private_id)->>'join_code';
  foreach actor in array array[walker,stranger] loop
    perform set_config('request.jwt.claim.sub',actor::text,true);
    assert public.private_hunt_join_code(code)->>'style'='orienteering';
    perform public.private_hunt_start(private_id,l.lat,l.lng,10);
    result := public.private_hunt_quest_complete(flags[1],l.lat,l.lng,10,null,null);
    assert result#>>'{hunt,punches,0,at}' is not null;
    if actor=walker then
      first_start := (result#>>'{hunt,started_at}')::timestamptz;
      earlier := (public.hunt_route_save('private',private_id,points)->>'id')::uuid;
    else
      assert public.hunt_routes('private',private_id)->0->>'id'=earlier::text;
    end if;
  end loop;
  perform set_config('request.jwt.claim.sub',editor::text,true);
  perform public.private_hunt_reset(private_id);
  perform set_config('request.jwt.claim.sub',walker::text,true);
  assert public.hunt_routes('private',private_id)->0->>'id'=earlier::text;
  perform public.hunt_route_delete(earlier);
  perform public.private_hunt_start(private_id,l.lat,l.lng,10);
  perform pg_temp.on_foot_error(format('select public.hunt_route_save(%L,%L,%L)','private',private_id,points),'not_finished');
  assert public.hunt_route_save('private',private_id,points,first_start)->>'id'=earlier::text;
  assert public.hunt_routes('private',private_id)->0->>'started_at'=to_jsonb(first_start)#>>'{}';
  delete from private.admin_members where user_id=walker;
  delete from auth.users where id=walker;
  assert not exists(select from private.hunt_finished_runs where id=earlier);
end $$;

select 'On-foot hunt settings, snapshotted radius/order, timing, replay access, Undo and cleanup passed' as result;
