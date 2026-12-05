-- Run after the migration inside an explicit transaction, then roll back.
do $gc1$
declare
  organizer uuid := gen_random_uuid();
  author uuid := gen_random_uuid();
  recipient uuid := gen_random_uuid();
  stranger uuid := gen_random_uuid();
  one uuid;
  many uuid;
  empty uuid;
  code text;
  result jsonb;
  deadline timestamptz := now() + interval '1 day';
  opening timestamptz := now() + interval '2 days';
  fn regprocedure;
begin
  foreach fn in array array[
    'public.create_group_capsule(text,text,timestamptz,timestamptz,uuid,uuid[],text,text,text,text,integer)'::regprocedure,
    'public.open_group_capsule(uuid)'::regprocedure, 'public.list_group_capsules()'::regprocedure
  ] loop
    if has_function_privilege('anon', fn, 'execute')
       or has_function_privilege('service_role', fn, 'execute')
       or not has_function_privilege('authenticated', fn, 'execute') then
      raise exception 'incorrect group RPC grants: %', fn;
    end if;
  end loop;
  if has_table_privilege('authenticated', 'private.group_capsule_pages', 'select')
     or has_table_privilege('anon', 'private.group_capsule_pages', 'select')
     or has_table_privilege('authenticated', 'public.capsule_contents', 'select')
     or has_function_privilege('authenticated', 'private.group_capsule_lock(uuid)', 'execute') then
    raise exception 'private page data or row helpers are exposed';
  end if;

  insert into auth.users (id) values (organizer), (author), (recipient), (stranger);
  insert into public.profiles (id, name) values
    (organizer, 'GC1 rollback organizer'), (author, 'GC1 rollback author'),
    (recipient, 'GC1 rollback recipient'), (stranger, 'GC1 rollback stranger')
    on conflict (id) do nothing;
  insert into public.friendships (user_id, friend_id) values (organizer, author), (organizer, recipient);
  insert into public.owned_vessels (user_id, vessel, copies) values (organizer, 'musicbox', 2);

  perform set_config('request.jwt.claim.sub', organizer::text, true);
  result := public.create_group_capsule('GC1 rollback', 'musicbox', opening, deadline,
    recipient, array[author], 'Private first page');
  one := (result ->> 'id')::uuid;
  code := result ->> 'invite_code';
  result := public.create_group_capsule('GC1 empty', 'musicbox', opening, deadline);
  empty := (result ->> 'id')::uuid;
  if (select copies from public.owned_vessels where user_id = organizer and vessel = 'musicbox') <> 2 then
    raise exception 'a writing capsule spent a copy';
  end if;
  begin
    perform public.send_capsule(recipient, 'musicbox', 'would spend the held copy', '', opening);
    raise exception 'legacy send bypassed a reservation';
  exception when raise_exception then
    if sqlerrm <> 'no_copies' then raise; end if;
  end;
  if public.seal_group_capsule(empty) ->> 'error' is distinct from 'no_pages' then
    raise exception 'zero-page seal was accepted';
  end if;
  result := public.create_group_capsule('GC1 group', 'dome', opening, deadline, null, array[author], 'Second group');
  many := (result ->> 'id')::uuid;

  perform set_config('request.jwt.claim.sub', recipient::text, true);
  if public.list_group_capsules() <> '{"writing":[],"inbox":[],"sent":[]}'::jsonb
     or public.open_group_capsule(one) ->> 'error' is distinct from 'group_not_found' then
    raise exception 'writing capsule exposed to its recipient';
  end if;
  begin
    perform public.join_group_capsule(code);
    raise exception 'recipient joined their own group';
  exception when raise_exception then
    if sqlerrm <> 'recipient_cannot_write' then raise; end if;
  end;
  perform set_config('request.jwt.claim.sub', author::text, true);
  if public.group_capsule_room(one)::text like '%Private first page%'
     or public.read_my_group_capsule_page(one) is not null
     or public.seal_group_capsule(one) ->> 'error' is distinct from 'seal_forbidden' then
    raise exception 'another writer accessed private content or sealed n→1';
  end if;
  perform public.write_group_capsule_page(one, 'Private second page');
  perform public.write_group_capsule_page(many, 'Other contributor');
  if public.seal_group_capsule(many) ->> 'status' is distinct from 'sealed' then
    raise exception 'n→n contributor could not seal';
  end if;

  update private.group_capsules set writing_deadline = now() - interval '1 hour' where id in (one, empty);
  perform set_config('request.jwt.claim.sub', organizer::text, true);
  result := public.write_group_capsule_page(empty, 'Too late');
  if result ->> 'error' is distinct from 'group_cancelled'
     or (select status from private.group_capsules where id = empty) <> 'cancelled' then
    raise exception 'expired empty capsule was not cancelled';
  end if;

  perform set_config('request.jwt.claim.sub', recipient::text, true);
  result := public.list_group_capsules();
  if (result #>> '{inbox,0,id}')::uuid is distinct from one
     or public.open_group_capsule(one) ->> 'error' is distinct from 'locked' then
    raise exception 'deadline seal or time gate failed';
  end if;
  if (select sealed_at is distinct from writing_deadline from private.group_capsules where id = one)
     or (select copies from public.owned_vessels where user_id = organizer and vessel = 'musicbox') <> 1 then
    raise exception 'auto-seal did not spend exactly one copy on the deadline';
  end if;

  update private.group_capsules set writing_deadline = now() - interval '2 hours',
    open_at = now() - interval '1 hour' where id in (one, many);
  result := public.open_group_capsule(one);
  if jsonb_array_length(result -> 'pages') <> 2
     or (result #>> '{pages,0,writer_id}')::uuid is distinct from organizer
     or (public.open_group_capsule(one) ->> 'opened_at') is distinct from result ->> 'opened_at' then
    raise exception 'n→1 pages or opening receipt incorrect';
  end if;
  perform set_config('request.jwt.claim.sub', stranger::text, true);
  if public.open_group_capsule(one) ->> 'error' is distinct from 'group_not_found'
     or public.open_group_capsule(many) ->> 'error' is distinct from 'group_not_found'
     or public.list_group_capsules() <> '{"writing":[],"inbox":[],"sent":[]}'::jsonb then
    raise exception 'stranger can see or open a capsule';
  end if;
  perform set_config('request.jwt.claim.sub', organizer::text, true);
  result := public.open_group_capsule(many);
  if jsonb_array_length(result -> 'opened_by') <> 1 then raise exception 'first group opening incorrect'; end if;
  perform set_config('request.jwt.claim.sub', author::text, true);
  result := public.open_group_capsule(many);
  if jsonb_array_length(result -> 'opened_by') <> 2 then raise exception 'per-writer opening missing'; end if;
end
$gc1$;
