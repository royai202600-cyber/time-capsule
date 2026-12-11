-- Run after vessel-unlimited-sending-fixtures.sql and the held migration.
do $$
begin
  if exists (select 1 from tc279_public_grants old left join pg_proc new on new.oid = old.oid
    where new.oid is null or old.proacl is distinct from new.proacl)
  then raise exception 'Public RPC grants changed'; end if;
  if exists (select 1 from pg_attribute where attrelid = 'private.group_capsules'::regclass
    and attname = 'holds_copy' and not attisdropped)
  then raise exception 'Old availability holds remain'; end if;
  if (select copies from public.owned_vessels where user_id = auth.uid() and vessel = 'photo-strip') <> 1
  then raise exception 'Clearing a hold changed the stored balance or refunded a sealed room'; end if;
end;
$$;
update public.owned_vessels set copies = 0 where user_id = auth.uid() and vessel = 'photo-strip';

set local role authenticated;
do $$
declare
  friend_id uuid := (select id from tc279_users where label = 'friend');
  open_at timestamptz := now() + interval '2 days';
  deadline timestamptz := now() + interval '1 day';
  room uuid;
  brand_edition integer;
  brand uuid;
begin
  insert into tc279_state values
    ('friend', public.send_capsule(friend_id, 'photo-strip', 'Friend letter', '', open_at)),
    ('self', public.send_capsule(auth.uid(), 'photo-strip', 'Future me', '', open_at)),
    ('point', public.send_capsule(friend_id, 'photo-strip', 'Point letter', '', open_at,
      25.03::float8, 121.56::float8, 'Point')),
    ('trail', public.send_capsule(friend_id, 'photo-strip', 'Trail letter', '', open_at,
      p_route => '[{"type":"arrive","name":"Test stop","location_lat":25.04,"location_lng":121.56}]')),
    ('starter', public.send_capsule(auth.uid(), 'dome', 'Starter letter', '', open_at));

  room := (public.create_group_capsule('Zero-copy group', 'photo-strip', open_at, deadline, friend_id)->>'id')::uuid;
  insert into tc279_state values ('group', room);
  if public.group_capsule_room(room)->>'status' is distinct from 'writing'
    or public.write_group_capsule_page(room, p_message => 'Group letter')->>'id' is distinct from room::text
    or public.seal_group_capsule(room)->>'status' is distinct from 'sealed'
  then raise exception 'Group creation, writing or sealing failed'; end if;
  room := (public.create_group_capsule('Cancel after writing', 'photo-strip', open_at, deadline)->>'id')::uuid;
  perform public.write_group_capsule_page(room, p_message => 'Cancelled letter');
  if public.cancel_group_capsule(room)->>'status' is distinct from 'cancelled'
  then raise exception 'Group cancellation failed'; end if;
  if public.seal_group_capsule((select id from tc279_state where label = 'held'))->>'status' is distinct from 'sealed'
  then raise exception 'Existing held room failed to seal at zero copies'; end if;

  begin
    perform public.send_capsule(friend_id, 'ramen', 'Unowned', '', open_at);
    raise exception 'Unowned send succeeded';
  exception when raise_exception then
    if sqlerrm <> 'vessel not owned' then raise; end if;
  end;
  begin
    perform public.create_group_capsule('Unowned', 'ramen', open_at, deadline);
    raise exception 'Unowned group succeeded';
  exception when raise_exception then
    if sqlerrm <> 'vessel_not_owned' then raise; end if;
  end;
  if public.open_group_capsule((select id from tc279_state where label = 'group'))->>'error'
    is distinct from 'group_not_found'
  then raise exception 'Sender read recipient-only pages'; end if;

  brand_edition := public.acquire_vessel('maison');
  if brand_edition is null or (select copies from public.my_collection() where vessel = 'maison') is distinct from 10
  then raise exception 'Numbered Shop vessel did not start at 10'; end if;
  for i in 1..2 loop
    brand := public.send_capsule(friend_id, 'maison', 'Numbered brand letter', '', open_at);
    if (select edition_no from public.capsules where id = brand) is distinct from brand_edition
    then raise exception 'Numbered send changed edition'; end if;
  end loop;
  if (select copies from public.my_collection() where vessel = 'photo-strip') is distinct from 0
    or (select copies from public.my_collection() where vessel = 'maison') is distinct from 10
  then raise exception 'Send changed an owned vessel balance'; end if;
end;
$$;

select set_config('request.jwt.claim.sub', id::text, true) from tc279_users where label = 'stranger';
do $$
begin
  if exists (select 1 from public.capsules where id = (select id from tc279_state where label = 'friend'))
    or has_table_privilege(current_user, 'public.capsule_contents', 'SELECT')
    or has_table_privilege(current_user, 'private.group_capsule_pages', 'SELECT')
  then raise exception 'Sealed content or metadata became visible'; end if;
end;
$$;
select set_config('request.jwt.claim.sub', id::text, true) from tc279_users where label = 'friend';
do $$
begin
  begin
    perform public.open_capsule((select id from tc279_state where label = 'friend'));
    raise exception 'Opened before unlock';
  exception when raise_exception then
    if sqlerrm <> 'not yet' then raise; end if;
  end;
  if public.open_group_capsule((select id from tc279_state where label = 'group'))->>'error'
    is distinct from 'locked'
  then raise exception 'Opened group before unlock'; end if;
end;
$$;
reset role;

update public.capsules set open_at = now() - interval '1 minute'
  where id = (select id from tc279_state where label = 'friend');
update private.group_capsules
  set open_at = now() - interval '1 minute', writing_deadline = now() - interval '1 hour'
  where id = (select id from tc279_state where label = 'group');

set local role authenticated;
do $$
begin
  if (select message from public.open_capsule((select id from tc279_state where label = 'friend'))) is distinct from 'Friend letter'
    or public.open_group_capsule((select id from tc279_state where label = 'group'))#>>'{pages,0,message}'
      is distinct from 'Group letter'
  then raise exception 'The recipient did not receive the sealed content'; end if;
end;
$$;
reset role;

select set_config('request.jwt.claim.sub', id::text, true) from tc279_users where label = 'sender';
do $$
declare cfg private.game_config := (select c from private.game_config c where singleton);
declare result record;
begin
  perform private.ensure_player(auth.uid());
  select * into strict result from private.finish_corrupted_try(
    'tc279:' || auth.uid(), 'photo-strip', null::uuid, null::private.quest_spawns, 25.04, 121.56,
    true, 2, cfg, 0::smallint);
  if result.copies is distinct from 3 then raise exception 'Regular catch did not add 3 copies'; end if;
end;
$$;
