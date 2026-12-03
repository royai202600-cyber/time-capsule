-- Run in one transaction after the held migration, then ROLLBACK.
create function pg_temp.awo_assert(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'admin controls: %',label; end if;
end $$;

create function pg_temp.awo_expect(statement text, message text) returns void language plpgsql as $$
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
declare
  owner_id uuid := gen_random_uuid();
  admin_id uuid := gen_random_uuid();
  mod_id uuid := gen_random_uuid();
  viewer_id uuid := gen_random_uuid();
  player_id uuid := gen_random_uuid();
  pending_id uuid := gen_random_uuid();
  legacy_id uuid := gen_random_uuid();
  account uuid;
  prefix constant text := 'awo-sql-' || gen_random_uuid();
  email text := prefix || '-' || player_id || '@example.invalid';
  pending_email text := prefix || '-' || pending_id || '@example.invalid';
  before_allowlist jsonb;
  event_id bigint;
  organizer jsonb;
  post public.public_capsule_spots;
  hunt_id text;
  draft jsonb := jsonb_build_object('name','Organizer test','route_mode','ordered',
    'leaderboard_visible',true,'guide_mode','near','starts_at',now()-interval '1 hour',
    'ends_at',now()+interval '1 hour','time_limit_min',60);
begin
  select coalesce(jsonb_agg(to_jsonb(a) order by user_id),'[]') into before_allowlist from private.game_speed_allowlist a;
  foreach account in array array[owner_id,admin_id,mod_id,viewer_id,player_id,pending_id,legacy_id] loop
    insert into auth.users(id,email) values(account,prefix||'-'||account||'@example.invalid');
    if account <> pending_id then
      insert into public.profiles(id,name,can_create_hunts) values(account,
        case when account = owner_id then 'Test owner' else 'Test player' end,account = legacy_id)
      on conflict (id) do update set can_create_hunts = excluded.can_create_hunts;
    end if;
  end loop;
  insert into private.admin_members(user_id,role) values
    (owner_id,'owner'),(admin_id,'admin'),(mod_id,'moderator'),(viewer_id,'viewer');
  foreach account in array array[admin_id,mod_id,viewer_id,player_id] loop
    perform set_config('request.jwt.claim.sub',account::text,true);
    perform pg_temp.awo_assert(not public.my_test_walk(),'ungranted account cannot walk');
    perform pg_temp.awo_expect(format('select public.admin_member_set_test_walk(%L,true)',admin_id),'forbidden');
    perform pg_temp.awo_expect('select public.admin_organizers_list()','forbidden');
    perform pg_temp.awo_expect(format('select public.admin_organizer_add(%L)',email),'forbidden');
    perform pg_temp.awo_expect(format('select public.admin_organizer_remove(%L)',player_id),'forbidden');
  end loop;

  perform pg_temp.awo_assert(not has_function_privilege('anon','public.my_test_walk()','execute')
    and not has_function_privilege('anon','public.admin_organizers_list()','execute')
    and not has_table_privilege('authenticated','private.hunt_organizer_grants','select')
    and not has_column_privilege('authenticated','public.profiles','can_create_hunts','update'),
    'permissions and grant storage');
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  perform pg_temp.awo_assert(public.my_test_walk(),'owner may always walk');
  perform pg_temp.awo_expect(format('select public.admin_member_set_test_walk(%L,false)',owner_id),'forbidden');
  perform pg_temp.awo_expect(format('select public.admin_member_set_test_walk(%L,true)',mod_id),'forbidden');
  perform pg_temp.awo_expect(format('select public.admin_member_set_test_walk(%L,true)',viewer_id),'forbidden');
  perform pg_temp.awo_expect(format('select public.admin_member_set_test_walk(%L,true)',player_id),'not_found');
  perform pg_temp.awo_assert(exists (select from jsonb_array_elements(public.admin_members_list()) m
    where m->>'id' = owner_id::text and m->>'test_walk'='true'),'member list reports owner permission');
  select * into strict post from public.public_capsule_spots
    where status='live' and kind='common' and game_enabled and hidden_at is null and city_en='Taipei'
    order by id limit 1;
  perform public.game_nearby(0,0,8);
  perform public.game_nearby(post.lat,post.lng,8);

  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform public.game_nearby(0,0,8);
  perform pg_temp.awo_expect(format('select public.waypost_spin(%L,%L,%L,8)',post.id,post.lat,post.lng),'too_fast');
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  perform public.admin_member_set_test_walk(admin_id,true);
  select max(id) into event_id from private.admin_actions where action='member.test_walk' and target_id=admin_id::text;
  perform public.admin_member_set_test_walk(admin_id,true);
  perform pg_temp.awo_assert(event_id=(select max(id) from private.admin_actions
    where action='member.test_walk' and target_id=admin_id::text),'same tick is idempotent');
  perform pg_temp.awo_assert(exists (select from jsonb_array_elements(public.admin_members_list()) m
    where m->>'id' = admin_id::text and m->>'test_walk'='true'),'member list reports admin tick');
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform pg_temp.awo_assert(public.my_test_walk(),'tick grants access');
  perform pg_temp.awo_expect(format('select public.admin_undo(%L)',event_id),'forbidden');
  perform public.waypost_spin(post.id,post.lat,post.lng,8);
  perform pg_temp.awo_expect(format('select public.waypost_spin(%L,0,0,8)',post.id),'too_far');

  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  perform pg_temp.awo_assert(public.admin_undo(event_id)->>'test_walk'='false','Undo grant');
  perform pg_temp.awo_expect(format('select public.admin_undo(%L)',event_id),'stale');
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform pg_temp.awo_assert(not public.my_test_walk(),'Undo removed access');
  perform pg_temp.awo_expect('select public.game_nearby(0,0,8)','too_fast');

  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  perform public.admin_member_set_test_walk(admin_id,true);
  perform public.admin_member_set_test_walk(admin_id,false);
  select max(id) into event_id from private.admin_actions where action='member.test_walk' and target_id=admin_id::text;
  perform pg_temp.awo_assert(public.admin_undo(event_id)->>'test_walk'='true','Undo untick');
  perform public.admin_member_set_role(admin_id,'moderator');
  perform pg_temp.awo_assert(not (select test_walk from private.admin_members where user_id=admin_id),'moderator clears tick');
  perform public.admin_member_set_role(admin_id,'admin');
  perform public.admin_member_set_test_walk(admin_id,true);
  select max(id) into event_id from private.admin_actions where action='member.test_walk' and target_id=admin_id::text;
  perform public.admin_member_set_role(admin_id,'viewer');
  perform pg_temp.awo_expect(format('select public.admin_undo(%L)',event_id),'stale');
  perform pg_temp.awo_assert(not (select test_walk from private.admin_members where user_id=admin_id),'viewer clears tick');
  perform public.admin_member_set_role(admin_id,'admin');
  perform public.admin_member_set_test_walk(admin_id,true);
  perform public.admin_member_remove(admin_id);
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform pg_temp.awo_assert(not public.my_test_walk(),'removal revokes permission');
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  perform public.admin_member_add(prefix||'-'||admin_id||'@example.invalid','admin');
  perform pg_temp.awo_assert(not (select test_walk from private.admin_members where user_id=admin_id),'re-adding starts unticked');

  select o into organizer from jsonb_array_elements(public.admin_organizers_list()) o where o->>'id'=legacy_id::text;
  perform pg_temp.awo_assert(organizer->>'added_by' is null and organizer->>'added_at' is null,'manual grant metadata');
  perform pg_temp.awo_expect(format('select public.admin_organizer_add(%L)',prefix||'@example.invalid'),'not_found');
  perform pg_temp.awo_expect(format('select public.admin_organizer_remove(%L)',player_id),'not_found');
  perform public.admin_organizer_add(' '||upper(email)||' ');
  select max(id) into event_id from private.admin_actions where action='organizer.add' and target_id=player_id::text;
  perform pg_temp.awo_expect(format('select public.admin_organizer_add(%L)',email),'already_organizer');
  perform pg_temp.awo_assert(public.admin_undo(event_id)->>'enabled'='false','Undo add');
  perform public.admin_organizer_add(email);
  select o into organizer from jsonb_array_elements(public.admin_organizers_list()) o where o->>'id'=player_id::text;
  perform pg_temp.awo_assert(organizer->>'added_by'='Test owner' and organizer->>'added_at' is not null
    and organizer->>'hunts'='0','organizer metadata and zero hunts');

  perform set_config('request.jwt.claim.sub',player_id::text,true);
  hunt_id := public.private_hunt_create(draft)->>'id';
  perform public.private_hunt_quest_save(hunt_id,jsonb_build_object('type','arrive','name','Stop',
    'ordinal',1,'points',10,'location_lat',post.lat,'location_lng',post.lng));
  perform public.private_hunt_publish(hunt_id);
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  perform pg_temp.awo_assert(exists (select from jsonb_array_elements(public.admin_organizers_list()) o
    where o->>'id'=player_id::text and o->>'hunts'='1'),'counts existing private hunts');
  perform public.admin_organizer_remove(player_id);
  select max(id) into event_id from private.admin_actions where action='organizer.remove' and target_id=player_id::text;
  perform set_config('request.jwt.claim.sub',player_id::text,true);
  perform pg_temp.awo_expect(format('select public.private_hunt_create(%L)',draft),'not allowed to create hunts');
  perform pg_temp.awo_expect(format('select public.admin_undo(%L)',event_id),'forbidden');
  perform public.private_hunt_update(hunt_id,draft||'{"name":"Renamed after revoke"}');
  perform pg_temp.awo_assert(exists(select from public.hunts where id=hunt_id and kind='private'
    and status='published' and name_en='Renamed after revoke'),'published hunt remains editable');

  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  perform pg_temp.awo_assert(public.admin_undo(event_id)->>'enabled'='true','Undo removal');
  perform pg_temp.awo_assert(exists (select from jsonb_array_elements(public.admin_organizers_list()) o
    where o->>'id'=player_id::text and o->>'added_at'=organizer->>'added_at'
      and o->>'added_by'=organizer->>'added_by'),'Undo restores original grant metadata');

  perform public.admin_organizer_add(pending_email);
  perform pg_temp.awo_assert(not exists(select from public.profiles where id=pending_id),'grant does not create a profile');
  perform pg_temp.awo_assert(exists(select from jsonb_array_elements(public.admin_organizers_list()) o
    where o->>'id'=pending_id::text and o->>'hunts'='0'),'pending organizer is listed');
  insert into public.profiles(id,name) values(pending_id,'Later profile');
  perform pg_temp.awo_assert((select can_create_hunts from public.profiles where id=pending_id),
    'profile setup picks up the grant');
  perform pg_temp.awo_assert(before_allowlist = (select coalesce(jsonb_agg(to_jsonb(a) order by user_id),'[]')
    from private.game_speed_allowlist a),'dedicated allowlist is preserved');
end $$;
select 'Admin controls rollback assertions passed' as result;
