-- Run after the migration in the same transaction, then roll back.
create function pg_temp.expect_extension_error(statement text, expected text)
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
  tester uuid := gen_random_uuid();
  player uuid := gen_random_uuid();
  stranger uuid := gen_random_uuid();
  account uuid;
  hunt text;
  code text;
  first_id uuid;
  second_id uuid;
  catch_id uuid;
  expired_end timestamptz := now() - interval '5 minutes';
  extended_end timestamptz := now() + interval '2 hours';
  draft jsonb := jsonb_build_object(
    'name','Private Hunt Extension Rollback','route_mode','any','leaderboard_visible',false,
    'guide_mode','fixed','guide_lat',25.03366,'guide_lng',121.56456,
    'starts_at',now()-interval '1 hour','ends_at',now()+interval '1 hour','time_limit_min',30);
  first_quest jsonb := '{"type":"arrive","name":"First","ordinal":1,"points":11,"location_lat":25.03366,"location_lng":121.56456}';
  second_quest jsonb := first_quest || '{"name":"Second","ordinal":2,"points":13}';
  catch_quest jsonb := first_quest || '{"type":"catch","name":"Catch","ordinal":3,"catch_count":3}';
  extension jsonb := draft || jsonb_build_object('starts_at',now()-interval '10 minutes','ends_at',extended_end);
begin
  foreach account in array array[organizer,co_admin,tester,player,stranger] loop
    insert into auth.users(id,email) values(account,'hunt-extension-rollback-'||account||'@example.invalid');
    insert into public.profiles(id,name,can_create_hunts)
    values(account,'Extension rollback',account=organizer)
    on conflict(id) do update set can_create_hunts=excluded.can_create_hunts;
  end loop;
  insert into public.friendships(user_id,friend_id) values(organizer,co_admin);

  perform set_config('request.jwt.claim.sub',organizer::text,true);
  hunt := public.private_hunt_create(draft)->>'id';
  perform public.private_hunt_admin_add(hunt,co_admin);
  perform public.private_hunt_quest_save(hunt,first_quest);
  perform public.private_hunt_quest_save(hunt,second_quest);
  perform public.private_hunt_quest_save(hunt,catch_quest);
  select id into strict first_id from public.private_hunt_quests where hunt_id=hunt and ordinal=1;
  select id into strict second_id from public.private_hunt_quests where hunt_id=hunt and ordinal=2;
  select id into strict catch_id from public.private_hunt_quests where hunt_id=hunt and ordinal=3;
  code := public.private_hunt_publish(hunt)->>'join_code';

  perform set_config('request.jwt.claim.sub',tester::text,true);
  perform public.private_hunt_join_code(code);
  perform public.private_hunt_start(hunt,25.03366,121.56456,10);
  perform public.private_hunt_quest_complete(first_id,25.03366,121.56456,10,null,null);
  update public.hunts set ends_at=expired_end where id=hunt;

  perform set_config('request.jwt.claim.sub',organizer::text,true);
  assert public.private_hunt_edit_state(hunt)->>'locked'='true';
  perform pg_temp.expect_extension_error(format('select public.private_hunt_update(%L,%L)',hunt,extension),'hunt_locked');
  perform pg_temp.expect_extension_error(format('select public.private_hunt_quest_save(%L,%L)',hunt,first_quest),'hunt_locked');
  perform pg_temp.expect_extension_error(format('select public.private_hunt_quest_delete(%L)',catch_id),'hunt_locked');
  perform pg_temp.expect_extension_error(format('select public.private_hunt_reorder(%L,%L)',hunt,array[first_id,second_id,catch_id]),'hunt_locked');
  perform pg_temp.expect_extension_error(format('select public.private_hunt_publish(%L)',hunt),'not_ready');
  assert public.private_hunt_reset(hunt)='{"reset":1,"locked":false}';
  assert not exists(select from public.private_hunt_quest_progress where hunt_id=hunt);

  perform pg_temp.expect_extension_error(format('select public.private_hunt_update(%L,%L)',hunt,
    draft||jsonb_build_object('ends_at',expired_end)),'bad_window');
  perform pg_temp.expect_extension_error(format('select public.private_hunt_update(%L,%L)',hunt,
    draft||jsonb_build_object('starts_at',extended_end,'ends_at',extended_end-interval '1 minute')),'bad_window');
  perform pg_temp.expect_extension_error(format('select public.private_hunt_update(%L,%L)',hunt,
    draft||jsonb_build_object('ends_at',now())),'bad_window');
  assert (select h.ends_at=expired_end and h.status='published' from public.hunts h where h.id=hunt);
  perform pg_temp.expect_extension_error(format('select public.private_hunt_publish(%L)',hunt),'not_ready');

  perform set_config('request.jwt.claim.sub',stranger::text,true);
  perform pg_temp.expect_extension_error(format('select public.private_hunt_update(%L,%L)',hunt,extension),'not allowed');
  perform pg_temp.expect_extension_error(format('select public.private_hunt_publish(%L)',hunt),'not allowed');
  perform pg_temp.expect_extension_error(format('select public.private_hunt_quest_save(%L,%L)',hunt,first_quest),'not allowed');
  perform pg_temp.expect_extension_error(format('select public.private_hunt_quest_delete(%L)',catch_id),'not allowed');
  perform pg_temp.expect_extension_error(format('select public.private_hunt_reorder(%L,%L)',hunt,array[first_id,second_id,catch_id]),'not allowed');

  perform set_config('request.jwt.claim.sub',organizer::text,true);
  perform public.private_hunt_quest_save(hunt,first_quest||jsonb_build_object('id',first_id,'name','First edited'));
  perform public.private_hunt_quest_save(hunt,catch_quest||jsonb_build_object('id',catch_id,'name','Catch edited'));
  assert (select name='First edited' from public.private_hunt_quests where id=first_id);
  assert (select name='Catch edited' from public.private_hunt_quests where id=catch_id);
  perform public.private_hunt_quest_delete(catch_id);
  perform public.private_hunt_reorder(hunt,array[second_id,first_id]);
  assert not exists(select from public.private_hunt_quests where id=catch_id);
  assert (select ordinal=1 from public.private_hunt_quests where id=second_id);
  perform public.private_hunt_update(hunt,extension);
  assert (select h.ends_at=extended_end and h.status='published' from public.hunts h where h.id=hunt);
  assert public.private_hunt_publish(hunt)->>'join_code'=code;

  perform set_config('request.jwt.claim.sub',player::text,true);
  assert public.private_hunt_join_code(code)->>'joined_at' is not null;
  assert public.private_hunt_start(hunt,25.03366,121.56456,10)->>'started_at' is not null;
  perform public.private_hunt_quest_complete(second_id,25.03366,121.56456,10,null,null);
  perform public.private_hunt_quest_complete(first_id,25.03366,121.56456,10,null,null);
  assert (select points=24 from public.private_hunt_members where hunt_id=hunt and user_id=player);

  perform set_config('request.jwt.claim.sub',co_admin::text,true);
  assert public.private_hunt_edit_state(hunt)->>'role'='co_admin';
  perform pg_temp.expect_extension_error(format('select public.private_hunt_update(%L,%L)',hunt,
    extension||jsonb_build_object('ends_at',extended_end+interval '1 hour')),'hunt_locked');
  assert public.private_hunt_reset(hunt)='{"reset":2,"locked":false}';
  update public.hunts set ends_at=expired_end where id=hunt;
  perform public.private_hunt_update(hunt,extension);
  assert public.private_hunt_publish(hunt)->>'join_code'=code;
  perform pg_temp.expect_extension_error(format('select public.private_hunt_delete(%L)',hunt),'not allowed');

  perform set_config('request.jwt.claim.sub',organizer::text,true);
  perform public.private_hunt_close(hunt);
  perform pg_temp.expect_extension_error(format('select public.private_hunt_update(%L,%L)',hunt,extension),'closed');
  perform pg_temp.expect_extension_error(format('select public.private_hunt_quest_save(%L,%L)',hunt,first_quest),'closed');
  perform pg_temp.expect_extension_error(format('select public.private_hunt_quest_delete(%L)',first_id),'closed');
  perform pg_temp.expect_extension_error(format('select public.private_hunt_reorder(%L,%L)',hunt,array[second_id,first_id]),'closed');
  perform pg_temp.expect_extension_error(format('select public.private_hunt_publish(%L)',hunt),'not_ready');
end
$$;

select 'Expired hunt extension, reset, Update, quest edits, play, locks and roles passed' as result;
