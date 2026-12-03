-- Run after map-builder-r3-checksums.sql and the held migration in the same
-- transaction. Roll back all fixture users, places, drafts and Activity rows.
create function pg_temp.r3_assert(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'R3: %',label; end if;
end $$;

create function pg_temp.r3_expect(statement text, message text) returns void language plpgsql as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlerrm = message then return; end if;
    raise exception 'expected %, got %',message,sqlerrm;
  end;
  raise exception 'expected %, statement succeeded',message;
end $$;

do $$
<<test>>
declare
  prefix constant text := 'r3-sql-' || gen_random_uuid();
  owner_id uuid := gen_random_uuid();
  admin_id uuid := gen_random_uuid();
  mod_id uuid := gen_random_uuid();
  viewer_id uuid := gen_random_uuid();
  old_player uuid := gen_random_uuid();
  fresh_player uuid := gen_random_uuid();
  member uuid;
  l public.public_capsule_spots;
  hk public.public_capsule_spots;
  xid constant text := 'xinyi-2026-11';
  hunt_id text;
  draft_id text;
  competing_id text;
  settings jsonb;
  quests jsonb;
  old_detail jsonb;
  new_detail jsonb;
  data jsonb;
  first_quest uuid;
  last_quest uuid;
  action_id bigint;
  schedule jsonb;
  question_id uuid := gen_random_uuid();
  price_id uuid := gen_random_uuid();
  missing_id uuid := gen_random_uuid();
  hk_question_id uuid := gen_random_uuid();
  staff_start timestamptz;
  private_id text;
  private_code text;
  private_draft jsonb;
  private_quest jsonb;
begin
  perform pg_temp.r3_assert((select count(*)=3 from r3_before),'all three legacy hunts exist');
  perform pg_temp.r3_assert((select count(*)=3 from public.hunts h join r3_before b on b.hunt_id=h.id
    where h.status='live'),'all three legacy hunts are Live');
  perform pg_temp.r3_assert(not exists(select * from r3_before except select * from pg_temp.r3_checksums()),
    'full legacy checksums after migration');
  foreach member in array array[owner_id,admin_id,mod_id,viewer_id,old_player,fresh_player] loop
    insert into auth.users(id,email) values(member,prefix||'-'||member||'@example.invalid');
    insert into public.profiles(id,name) values(member,'R3 SQL Test') on conflict do nothing;
  end loop;
  insert into private.admin_members(user_id,role) values
    (owner_id,'owner'),(admin_id,'admin'),(mod_id,'moderator'),(viewer_id,'viewer');
  select p.* into strict l from public.public_capsule_spots p join public.hunts h on h.landmark=p.id where h.id=xid;
  select p.* into strict hk from public.public_capsule_spots p join public.hunts h on h.landmark=p.id
    where h.id='hkust-2026-11';
  settings := jsonb_build_object('name_en',prefix,'landmark_id',l.id,
    'starts_at', now()-interval '1 hour','keeper',jsonb_build_object('lat',l.lat,'lng',l.lng));
  quests := jsonb_build_array(
    jsonb_build_object('type','arrive','lat',l.lat,'lng',l.lng,'name_zh','測試','name_en','First'),
    jsonb_build_object('type','landmark'));
  insert into private.question_pool (id,city,type,place_zh,place_en,location_lat,location_lng,
    prompt_zh,prompt_en,kind,currency,rate,source_url,checked_on,status)
  values (question_id,'taipei','question','測試','Fixture',l.lat,l.lng,'問題','Question','text',null,null,
      'https://example.invalid',current_date,'published'),
    (price_id,'taipei','price','測試','Fixture',l.lat,l.lng,'價錢','Price',null,'TWD',32,
      'https://example.invalid',current_date,'published'),
    (hk_question_id,'hongkong','question','測試','HK fixture',hk.lat,hk.lng,'問題','Question','text',null,null,
      'https://example.invalid',current_date,'published');
  insert into private.question_pool_secrets(id,answer,typed_aliases,usd,local_amount)
  values (question_id,'"fixture answer"','{alias}',null,null),(price_id,null,null,5,160),(hk_question_id,'"HK answer"',null,null,null);

  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  data := public.admin_city_hunt_save(null,'hong-kong',jsonb_build_object('name_en',prefix,'landmark_id',hk.id),
    jsonb_build_array(jsonb_build_object('type','question','pool_id',hk_question_id),quests->1));
  perform pg_temp.r3_assert(data#>>'{quests,0,correct_answer,text}'='HK answer','Hong Kong pool region mapping');
  -- Saved fixed settings must remain editable on all three migrated hunts,
  -- including Senado's existing circle. Roll these trial edits back in place.
  begin
    for data in select public.admin_city_hunt(b.hunt_id) from r3_before b loop
      perform pg_temp.r3_assert(public.admin_city_hunt_save(data->>'id',data->>'region',
        '{"reward_gold":17}',data->'quests')->>'reward_gold'='17','legacy hunt settings are editable');
    end loop;
    raise exception using errcode='P0002',message='rollback legacy trials';
  exception when no_data_found then
    if sqlerrm <> 'rollback legacy trials' then raise; end if;
  end;
  data := public.admin_city_hunt_save(null,'taipei',settings,quests);
  hunt_id := data->>'id';
  perform pg_temp.r3_assert(data->>'status'='draft' and data->>'ends_at'='infinity'
    and data->>'time_limit_min'='60' and data->>'reward_xp'='300'
    and data->>'reward_gold'='5' and data->>'repeat_xp'='50' and data#>>'{area,radius_m}'='1000','draft defaults');
  perform pg_temp.r3_assert(not exists(select from jsonb_array_elements(public.city_hunt_list(l.lat,l.lng))
    j where j->>'id'=hunt_id),'draft omitted even for owner');
  perform pg_temp.r3_expect(format('select public.admin_city_hunt_save(null,%L,%L,%L)',
    'taipei',settings||jsonb_build_object('landmark_id',missing_id),quests),'no_landmark');
  perform pg_temp.r3_expect(format('select public.admin_city_hunt_save(null,%L,%L,%L)',
    'taipei',settings||'{"area":{"lat":1,"lng":1}}'::jsonb,quests),'outside_border');
  perform pg_temp.r3_expect(format('select public.admin_city_hunt_save(null,%L,%L,%L)',
    'taipei',settings||'{"keeper":{"lat":1,"lng":1}}'::jsonb,quests),'outside_area');
  perform pg_temp.r3_expect(format('select public.admin_city_hunt_save(null,%L,%L,%L)',
    'taipei',settings,jsonb_build_array(quests->0)),'landmark_quest');
  perform pg_temp.r3_expect(format('select public.admin_city_hunt_save(null,%L,%L,%L)',
    'taipei',settings,(select jsonb_agg(quests->0) from generate_series(1,13))),'too_many_quests');
  perform pg_temp.r3_expect(format('select public.admin_city_hunt_save(null,%L,%L,%L)',
    'taipei',settings,jsonb_build_array(quests->1,jsonb_build_object('type','question','pool_id',missing_id))),'bad_pool');

  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  data := public.admin_city_hunt_set_status(hunt_id,'staff');
  perform pg_temp.r3_assert(data->>'status'='staff','admin may set Staff only');
  perform pg_temp.r3_expect(format('select public.admin_city_hunt_set_status(%L,%L)',hunt_id,'live'),'live_overlap');
  perform public.city_hunt_join(hunt_id);
  data := public.city_hunt_check_in(hunt_id,l.lat,l.lng,8);
  staff_start := (data->>'checked_in_at')::timestamptz;
  perform pg_temp.r3_assert(data->>'staff_only'='true' and jsonb_array_length(public.city_hunt_quests(hunt_id))=2,
    'staff member may play Staff only');
  perform pg_temp.r3_assert(exists(select from jsonb_array_elements(public.city_hunt_list(l.lat,l.lng))
    j where j->>'id'=hunt_id and j->>'staff_only'='true'),'Staff only appears with tag');

  foreach member in array array[mod_id,viewer_id,old_player] loop
    perform set_config('request.jwt.claim.sub',member::text,true);
    if member = old_player then
      perform pg_temp.r3_expect('select public.admin_city_hunts(''taipei'')','forbidden');
      perform pg_temp.r3_expect(format('select public.admin_city_hunt(%L)',hunt_id),'forbidden');
      perform pg_temp.r3_expect(format('select public.admin_city_hunt_reset_mine(%L)',hunt_id),'forbidden');
      perform pg_temp.r3_expect(format('select public.city_hunt_join(%L)',hunt_id),'unknown hunt');
      perform pg_temp.r3_expect(format('select public.city_hunt_check_in(%L,%L,%L,8)',hunt_id,l.lat,l.lng),'hunt closed');
      perform pg_temp.r3_expect(format('select public.city_hunt_finish(%L,%L,%L,8)',hunt_id,l.lat,l.lng),'hunt closed');
      perform pg_temp.r3_assert(public.city_hunt_quests(hunt_id)='[]' and not exists(
        select from jsonb_array_elements(public.city_hunt_list(l.lat,l.lng)) j where j->>'id'=hunt_id),
        'player cannot read Staff only');
    else
      perform pg_temp.r3_assert(public.admin_city_hunt(hunt_id)->>'status'='staff'
        and exists(select from jsonb_array_elements(public.admin_city_hunts('taipei')) j where j->>'id'=hunt_id),
        'read-only admin may read both admin RPCs');
      perform public.admin_city_hunt_reset_mine(hunt_id);
    end if;
    perform pg_temp.r3_expect(format('select public.admin_city_hunt_save(%L,%L,%L,%L)',
      hunt_id,'taipei',settings,quests),'forbidden');
    perform pg_temp.r3_expect(format('select public.admin_city_hunt_set_status(%L,%L)',hunt_id,'live'),'forbidden');
    perform pg_temp.r3_expect(format('select public.admin_city_hunt_delete(%L)',hunt_id),'forbidden');
    select max(id) into action_id from private.admin_actions where target_type='city_hunt' and target_id=hunt_id;
    perform pg_temp.r3_expect(format('select public.admin_undo(%s)',action_id),'forbidden');
  end loop;

  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  draft_id := public.admin_city_hunt_save(null,'taipei',settings,quests||jsonb_build_array(
    jsonb_build_object('type','question','pool_id',question_id,'correct_answer','override'),
    jsonb_build_object('type','price','pool_id',price_id)))->>'id';
  data := public.admin_city_hunt(draft_id);
  perform pg_temp.r3_assert(data#>>'{quests,2,correct_answer,text}'='fixture answer'
    and data#>>'{quests,3,correct_answer,usd}'='5','published pool grading copied on server');
  perform public.admin_city_hunt_delete(draft_id);
  select max(id) into action_id from private.admin_actions where target_type='city_hunt' and target_id=draft_id;
  perform pg_temp.r3_expect(format('select public.admin_city_hunt(%L)',draft_id),'not_found');
  perform pg_temp.r3_assert(public.admin_undo(action_id)->>'status'='draft','undo delete');
  perform pg_temp.r3_expect(format('select public.admin_undo(%s)',action_id),'stale');

  -- Temporarily leave the current Taipei hunt's window free. The fixture
  -- transaction restores its status and does not touch its progress.
  perform public.admin_city_hunt_set_status(xid,'staff');
  data := public.admin_city_hunt_set_status(hunt_id,'live');
  perform pg_temp.r3_assert(data->>'was_live'='true','publishing records first Live');
  perform pg_temp.r3_expect(format('select public.admin_city_hunt_delete(%L)',hunt_id),'was_live');
  select max(id) into action_id from private.admin_actions where target_type='city_hunt' and target_id=hunt_id;
  data := public.admin_undo(action_id);
  perform pg_temp.r3_assert(data->>'status'='staff' and data->>'was_live'='true','undo publish retains history');
  perform pg_temp.r3_expect(format('select public.admin_city_hunt_delete(%L)',hunt_id),'was_live');
  old_detail := public.admin_city_hunt_set_status(hunt_id,'live');

  schedule := jsonb_build_object('starts_at',now()-interval '2 hours','ends_at',now()-interval '1 hour');
  competing_id := public.admin_city_hunt_save(null,'taipei',settings||schedule,quests,'staff')->>'id';
  perform pg_temp.r3_assert(public.admin_city_hunt_set_status(competing_id,'live')->>'status'='live','touching dates do not overlap');
  perform pg_temp.r3_expect(format('select public.admin_city_hunt_save(%L,%L,%L,%L)',
    competing_id,'taipei',settings||'{"ends_at":"infinity"}'::jsonb,public.admin_city_hunt(competing_id)->'quests'),'live_overlap');

  perform set_config('request.jwt.claim.sub',old_player::text,true);
  perform public.city_hunt_join(hunt_id);
  perform public.city_hunt_check_in(hunt_id,l.lat,l.lng,8);
  data := public.city_hunt_quests(hunt_id);
  first_quest := (data#>>'{0,quest_id}')::uuid;
  last_quest := (data#>>'{1,quest_id}')::uuid;
  perform pg_temp.r3_assert(data#>>'{1,locked}'='true','later pin is locked');

  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  quests := jsonb_build_array((old_detail#>'{quests,0}')||'{"name_en":"Changed","points":7}'::jsonb,
    jsonb_build_object('type','arrive','name_zh','新增','name_en','Second','lat',l.lat,'lng',l.lng),old_detail#>'{quests,1}');
  new_detail := public.admin_city_hunt_save(hunt_id,'taipei',
    '{"time_limit_min":30,"reward_xp":411,"reward_gold":9,"repeat_xp":33,"keeper":{"spot_en":"New Keeper"}}',quests);
  select max(id) into action_id from private.admin_actions where target_type='city_hunt' and target_id=hunt_id;
  perform pg_temp.r3_assert(jsonb_array_length(new_detail->'quests')=3
    and new_detail#>>'{quests,0,id}'<>first_quest::text,'save creates a changed quest version');

  perform set_config('request.jwt.claim.sub',old_player::text,true);
  data := public.city_hunt_join(hunt_id);
  perform pg_temp.r3_assert(data->>'time_limit_min'='60' and data#>>'{reward,xp}'='300'
    and data->>'keeper_spot_en'='New Keeper','mid-run settings and immediate Keeper');
  data := public.city_hunt_quests(hunt_id);
  perform pg_temp.r3_assert(jsonb_array_length(data)=2 and data#>>'{0,quest_id}'=first_quest::text,
    'mid-run gets old quests');
  perform pg_temp.r3_assert(public.city_hunt_quest_attempt(jsonb_build_object(
    'quest_id',first_quest,'lat',l.lat,'lng',l.lng,'accuracy',8))->>'done'='true','old quest is playable');
  perform private.quest_record_landmark(l.id,l.lat,l.lng);
  data := public.city_hunt_finish(hunt_id,l.lat,l.lng,8);
  perform pg_temp.r3_assert(data->>'xp_gained'='300' and data->>'gold_gained'='5','finish pays the old reward');

  perform set_config('request.jwt.claim.sub',fresh_player::text,true);
  perform public.city_hunt_join(hunt_id);
  data := public.city_hunt_check_in(hunt_id,l.lat,l.lng,8);
  perform pg_temp.r3_assert(data->>'time_limit_min'='30' and data#>>'{reward,xp}'='411'
    and jsonb_array_length(public.city_hunt_quests(hunt_id))=3,'fresh run gets the new settings and quests');
  perform pg_temp.r3_expect(format('select public.city_hunt_quest_attempt(%L)',jsonb_build_object(
    'quest_id',first_quest,'lat',l.lat,'lng',l.lng,'accuracy',8)),'not_joined');

  -- Move the completed fixture run to yesterday to exercise the real daily
  -- reset, including a second check-in by the same player.
  update public.city_hunt_quest_progress p set joined_at=p.joined_at-interval '1 day',
    checked_in_at=p.checked_in_at-interval '1 day',finished_at=p.finished_at-interval '1 day'
    where p.hunt_id=test.hunt_id and p.user_id=old_player;
  update private.city_hunt_run_settings s set run_at=s.run_at-interval '1 day'
    where s.hunt_id=test.hunt_id and s.user_id=old_player;
  perform set_config('request.jwt.claim.sub',old_player::text,true);
  data := public.city_hunt_check_in(hunt_id,l.lat,l.lng,8);
  perform pg_temp.r3_assert(data->>'time_limit_min'='30' and jsonb_array_length(public.city_hunt_quests(hunt_id))=3,
    'daily reset starts a run with the latest settings');

  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  data := public.admin_city_hunt(hunt_id)->'funnel';
  perform pg_temp.r3_assert(data->>'joined'='2' and data->>'checked_in'='2' and data->>'finished'='1'
    and data#>>'{quests,0,done}'='1' and data#>>'{quests,1,done}'='0'
    and data#>>'{quests,2,done}'='1' and (data->>'median_s')::numeric>=0,'distinct public funnel');
  data := public.admin_undo(action_id);
  perform pg_temp.r3_assert(data->'quests'=old_detail->'quests' and data->>'time_limit_min'='60'
    and data->>'reward_xp'='300','Undo save restores exact quest IDs and settings');
  perform set_config('request.jwt.claim.sub',fresh_player::text,true);
  perform pg_temp.r3_assert(jsonb_array_length(public.city_hunt_quests(hunt_id))=3,
    'Undo preserves runs started on the undone version');

  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform public.city_hunt_quest_attempt(jsonb_build_object('quest_id',first_quest,'lat',l.lat,'lng',l.lng,'accuracy',8));
  perform private.quest_record_landmark(l.id,l.lat,l.lng);
  perform public.city_hunt_finish(hunt_id,l.lat,l.lng,8);
  insert into public.city_hunt_spin_credits
    select hunt_id,admin_id,w.id from public.public_capsule_spots w where w.kind='common' limit 1;
  perform public.admin_city_hunt_reset_mine(hunt_id);
  perform pg_temp.r3_assert(not exists(select from public.city_hunt_quest_progress p where p.hunt_id=test.hunt_id and p.user_id=admin_id)
    and not exists(select from private.city_hunt_located_progress p where p.quest_id=first_quest and p.user_id=admin_id)
    and not exists(select from public.city_hunt_spin_credits p where p.hunt_id=test.hunt_id and p.user_id=admin_id)
    and exists(select from public.city_hunt_quest_progress p where p.hunt_id=test.hunt_id and p.user_id=old_player)
    and exists(select from public.city_hunt_passport_stamps p where p.hunt_id=test.hunt_id and p.user_id=admin_id)
    and exists(select from public.xp_events p where p.reference=hunt_id and p.source='hunt' and p.user_id=admin_id)
    and exists(select from public.city_hunt_runs p where p.hunt_id=test.hunt_id and p.user_id=admin_id and p.started_at=staff_start),
    'reset clears only caller progress and keeps Passport, XP and time');

  -- Exercise the private organizer's original first-join lock through its RPCs.
  update public.profiles set can_create_hunts = true where id = admin_id;
  private_draft := jsonb_build_object('name',prefix,'route_mode','ordered','leaderboard_visible',true,
    'guide_mode','near','starts_at',now()-interval '1 hour','ends_at',now()+interval '1 hour','time_limit_min',60);
  private_quest := jsonb_build_object('type','arrive','name','Private stop','ordinal',1,'points',10,
    'location_lat',l.lat,'location_lng',l.lng);
  private_id := public.private_hunt_create(private_draft)->>'id';
  perform public.private_hunt_quest_save(private_id,private_quest);
  private_code := public.private_hunt_publish(private_id)->>'join_code';
  perform set_config('request.jwt.claim.sub',old_player::text,true);
  perform public.private_hunt_join_code(private_code);
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform pg_temp.r3_expect(format('select public.private_hunt_quest_save(%L,%L)',private_id,
    private_quest||'{"ordinal":2}'),'hunt_locked');

  perform public.admin_city_hunt_set_status(hunt_id,'staff');
  perform public.admin_city_hunt_set_status(competing_id,'staff');
  perform public.admin_city_hunt_set_status(xid,'live');
  perform pg_temp.r3_assert(not exists(select * from r3_before except select * from pg_temp.r3_checksums()),
    'full legacy checksums after fixtures');
end $$;

select 'R3 SQL assertions passed' as result, jsonb_object_agg(hunt_id,checksum) as legacy_checksums
from pg_temp.r3_checksums();
