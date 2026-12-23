-- Run in a transaction after applying the held migration and roll back all fixtures.
create function pg_temp.expect_event_error(statement text, expected text)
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
  owner_id uuid := gen_random_uuid();
  player_id uuid := gen_random_uuid();
  second_id uuid := gen_random_uuid();
  outsider_id uuid := gen_random_uuid();
  starts timestamptz := statement_timestamp() - interval '5 minutes';
  ends timestamptz := statement_timestamp() + interval '1 hour';
  opens timestamptz := ends + interval '20 days';
  draft jsonb;
  event_id text;
  foot_id text;
  code text;
  coords record;
  pin jsonb;
  arrive_id uuid;
  question_id uuid;
  price_id uuid;
  selection uuid;
  group_id uuid;
  next_group uuid;
  room private.group_capsules;
  roster jsonb;
  response jsonb;
  started timestamptz;
begin
  assert not has_function_privilege('anon', 'public.private_hunt_lobby(text)', 'execute');
  assert not has_function_privilege('anon', 'public.private_hunt_memory(text)', 'execute');
  assert not has_function_privilege('authenticated',
    'private.create_group_capsule_room(uuid,text,text,timestamptz,timestamptz,uuid)','execute');

  insert into auth.users(id,email)
    select u, 'group-event-rollback-' || u || '@example.invalid'
    from unnest(array[owner_id, player_id, second_id, outsider_id]) u;
  insert into public.profiles(id,name,can_create_hunts) values
    (owner_id,'Group event rollback owner',true),(player_id,'Group event rollback visitor',false),
    (second_id,'Group event rollback guest',false),(outsider_id,'Group event rollback stranger',false)
    on conflict (id) do update set can_create_hunts = excluded.can_create_hunts;

  select * into strict coords from private.todays_hunt_center('taipei');
  draft := jsonb_build_object('name', repeat('甲', 50), 'route_mode', 'ordered', 'leaderboard_visible', true,
    'starts_at', starts, 'ends_at', ends, 'time_limit_min', 20, 'guide_mode', 'fixed',
    'guide_lat', coords.lat, 'guide_lng', coords.lng, 'pickup_radius_m', 30);
  pin := jsonb_build_object('type','arrive','name','Event arrival','ordinal',1,'points',10,
    'location_lat', coords.lat, 'location_lng', coords.lng);

  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  event_id := public.private_hunt_create(draft || jsonb_build_object(
    'play_mode','from_home','capsule_open_at',opens))->>'id';
  perform public.private_hunt_update(event_id,draft);
  assert public.private_hunt_edit_state(event_id)#>>'{draft,play_mode}' = 'from_home';
  assert (public.private_hunt_edit_state(event_id)#>>'{draft,capsule_open_at}')::timestamptz = opens;
  perform public.private_hunt_quest_save(event_id,pin || '{"arrive_check":"gps_qr"}'::jsonb);
  perform pg_temp.expect_event_error(format('select public.private_hunt_publish(%L)',event_id),'from_home_qr');
  select id into strict arrive_id from public.private_hunt_quests where hunt_id = event_id;
  perform public.private_hunt_quest_save(event_id,pin || jsonb_build_object('id',arrive_id));
  perform public.private_hunt_quest_save(event_id,pin || '{"type":"catch","ordinal":2}'::jsonb);
  perform pg_temp.expect_event_error(format('select public.private_hunt_publish(%L)',event_id),'from_home_quest_type');
  perform public.private_hunt_quest_delete((select id from public.private_hunt_quests where hunt_id = event_id and ordinal = 2));

  select id into strict selection from private.todays_hunt_pool('taipei') where type = 'question' order by id limit 1;
  perform public.private_hunt_quest_save(event_id,pin || jsonb_build_object(
    'type','question','ordinal',2,'pool_id',selection));
  select id into strict selection from private.todays_hunt_pool('taipei') where type = 'price' order by id limit 1;
  perform public.private_hunt_quest_save(event_id,pin || jsonb_build_object(
    'type','price','ordinal',3,'pool_id',selection));
  select id into strict question_id from public.private_hunt_quests where hunt_id = event_id and ordinal = 2;
  select id into strict price_id from public.private_hunt_quests where hunt_id = event_id and ordinal = 3;
  perform public.private_hunt_update(event_id,draft || jsonb_build_object('capsule_open_at',ends));
  perform pg_temp.expect_event_error(format('select public.private_hunt_publish(%L)',event_id),'bad_capsule_open_at');
  perform public.private_hunt_update(event_id,draft || jsonb_build_object('capsule_open_at',opens));
  code := public.private_hunt_publish(event_id)->>'join_code';
  perform pg_temp.expect_event_error(format('select public.private_hunt_quest_save(%L,%L)',
    event_id,pin || '{"type":"catch","ordinal":4}'::jsonb),'from_home_quest_type');
  perform pg_temp.expect_event_error(format('select public.private_hunt_lobby(%L)',event_id),'not_joined');

  perform set_config('request.jwt.claim.sub',player_id::text,true);
  assert public.private_hunt_join_code(code)->>'play_mode' = 'from_home';
  perform pg_temp.expect_event_error(format('select public.private_hunt_memory(%L)',event_id),'not_started');
  response := public.private_hunt_start(event_id);
  started := (response->>'started_at')::timestamptz;
  assert started is not null and public.private_hunt_start(event_id)->>'started_at' = response->>'started_at';
  perform pg_temp.expect_event_error(format('select public.private_hunt_collect_reward(%L)',event_id),'not_finished');
  perform pg_temp.expect_event_error(format('select public.private_hunt_quest_attempt(%L)',
    jsonb_build_object('quest_id',question_id,'answer','{"choice":0}'::jsonb)),'locked');

  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  perform pg_temp.expect_event_error(format('select public.private_hunt_update(%L,%L)',
    event_id,draft || '{"play_mode":"on_foot"}'::jsonb),'hunt_locked');
  perform set_config('request.jwt.claim.sub',player_id::text,true);
  assert public.private_hunt_quest_complete(arrive_id,null,null,null,null,null)->>'points_gained' = '10';
  response := (select r.correct_answer from public.private_hunt_quests w join private.quest_rules r
    on r.id = w.rule_id where w.id = question_id);
  assert public.private_hunt_quest_attempt(jsonb_build_object('quest_id',question_id,
    'answer',jsonb_build_object('choice', ((response->>'choice')::int + 1) % 2)))->'done' = 'false'::jsonb;
  assert public.private_hunt_quest_attempt(jsonb_build_object('quest_id',question_id,'answer',response))->'ok' = 'true'::jsonb;
  response := (select r.correct_answer from public.private_hunt_quests w join private.quest_rules r
    on r.id = w.rule_id where w.id = price_id);
  assert public.private_hunt_quest_attempt(jsonb_build_object('quest_id',price_id,'answer',response))->'ok' = 'true'::jsonb;
  assert public.private_hunt_collect_reward(event_id)->>'points' = '30';
  assert public.private_hunt_collect_reward(event_id)->>'reward_collected_at' is not null;
  roster := public.private_hunt_lobby(event_id);
  assert jsonb_array_length(roster) = 1 and roster->0 @> jsonb_build_object(
    'id', player_id, 'started', true, 'finished', true);

  group_id := (public.private_hunt_memory(event_id)->>'id')::uuid;
  assert public.private_hunt_memory(event_id)->>'id' = group_id::text;
  select * into strict room from private.group_capsules where id = group_id;
  assert room.organizer_id = owner_id and room.recipient_id is null and room.vessel = 'envelope'
    and room.open_at = opens and room.writing_deadline = ends + interval '168 hours'
    and room.name = repeat('甲',40);
  assert public.group_capsule_room(group_id)->'invite_code' = 'null'::jsonb;
  assert public.group_capsule_room(group_id)->'may_seal' = 'false'::jsonb;
  assert public.seal_group_capsule(group_id)->>'error' = 'seal_forbidden';
  assert public.private_hunt_joined()->0->>'group_capsule_id' = group_id::text;
  perform public.write_group_capsule_page(group_id,'A memory from the hunt');

  perform set_config('request.jwt.claim.sub',outsider_id::text,true);
  assert public.private_hunt_preview(code)->>'group_capsule_id' = group_id::text;
  perform pg_temp.expect_event_error(format('select public.private_hunt_lobby(%L)',event_id),'not_joined');
  perform pg_temp.expect_event_error(format('select public.private_hunt_memory(%L)',event_id),'not_joined');
  perform pg_temp.expect_event_error(format('select public.join_group_capsule(%L)',room.invite_code),'group_not_found');
  perform set_config('request.jwt.claim.sub',second_id::text,true);
  perform public.private_hunt_join_code(code);
  perform public.private_hunt_start(event_id);
  assert public.private_hunt_memory(event_id)->>'id' = group_id::text;
  roster := public.private_hunt_lobby(event_id);
  assert jsonb_array_length(roster) = 2 and roster->1 @> jsonb_build_object(
    'id', second_id, 'started', true, 'finished', false);

  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  assert public.private_hunt_edit_state(event_id)#>>'{draft,group_capsule_id}' = group_id::text;
  perform pg_temp.expect_event_error(format('select public.invite_group_capsule_friends(%L,%L)',
    group_id,array[outsider_id]),'event_members_only');

  -- Individual resets keep the room. Reset all detaches it without reopening invitations.
  perform public.private_hunt_reset(event_id,second_id);
  assert (select group_capsule_id from public.hunts where id = event_id) = group_id;
  perform public.private_hunt_reset(event_id);
  assert (select group_capsule_id from public.hunts where id = event_id) is null;
  assert public.private_hunt_edit_state(event_id)->>'locked' = 'false';
  assert public.group_capsule_room(group_id)->'invite_code' = 'null'::jsonb;
  perform pg_temp.expect_event_error(format('select public.invite_group_capsule_friends(%L,%L)',
    group_id,array[outsider_id]),'event_members_only');
  perform public.private_hunt_update(event_id,draft || jsonb_build_object(
    'starts_at',starts + interval '1 minute','ends_at',opens + interval '1 hour',
    'capsule_open_at',opens + interval '1 day'));
  assert public.private_hunt_publish(event_id)->>'join_code' = code;

  perform set_config('request.jwt.claim.sub',outsider_id::text,true);
  perform pg_temp.expect_event_error(format('select public.join_group_capsule(%L)',room.invite_code),'group_not_found');
  perform public.private_hunt_join_code(code);
  perform public.private_hunt_start(event_id);
  next_group := (public.private_hunt_memory(event_id)->>'id')::uuid;
  assert next_group <> group_id;
  perform public.write_group_capsule_page(next_group,'The second event');
  assert not private.group_capsule_is_writer(next_group,player_id);
  assert not private.group_capsule_is_writer(group_id,outsider_id);
  assert (select group_capsule_id from public.hunts where id = event_id) = next_group;
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  assert public.seal_group_capsule(group_id)->>'status' = 'sealed';

  foot_id := public.private_hunt_create(draft)->>'id';
  perform public.private_hunt_quest_save(foot_id,pin);
  code := public.private_hunt_publish(foot_id)->>'join_code';
  perform set_config('request.jwt.claim.sub',player_id::text,true);
  assert public.private_hunt_join_code(code)->>'play_mode' = 'on_foot';
  perform pg_temp.expect_event_error(format('select public.private_hunt_start(%L)',foot_id),'too_far');
  perform public.private_hunt_start(foot_id,coords.lat,coords.lng,10);
  perform pg_temp.expect_event_error(format('select public.private_hunt_memory(%L)',foot_id),'memory_disabled');
  select id into strict arrive_id from public.private_hunt_quests where hunt_id = foot_id;
  perform pg_temp.expect_event_error(format('select public.private_hunt_quest_complete(%L,null,null,null,null,null)',
    arrive_id),'too_far');
  perform public.private_hunt_quest_complete(arrive_id,coords.lat,coords.lng,10,null,null);
  perform pg_temp.expect_event_error(format('select public.private_hunt_collect_reward(%L)',foot_id),'too_far');
  assert public.private_hunt_collect_reward(foot_id,coords.lat,coords.lng,10)->>'reward_collected_at' is not null;
end $$;

select 'Group event modes, membership, ordered attempts, reward, deadlines and organizer sealer passed' as result;
