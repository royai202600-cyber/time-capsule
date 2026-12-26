-- Run after the candidate DDL in one transaction and roll back all fixtures.
do $$
declare
  player uuid := gen_random_uuid();
  other_player uuid := gen_random_uuid();
  attempt uuid := gen_random_uuid();
  today date := private.todays_hunt_date('taipei', statement_timestamp());
  booked private.todays_hunt_mandarin_lessons;
  target_count integer;
begin
  assert not has_function_privilege('anon', 'public.todays_hunt_lesson_miss(text,integer,text,uuid)', 'execute');
  assert has_function_privilege('authenticated', 'public.todays_hunt_lesson_miss(text,integer,text,uuid)', 'execute');
  assert not has_function_privilege('authenticated', 'private.require_todays_hunt_mandarin_booking(uuid,text,integer,text)', 'execute');
  assert not has_table_privilege('authenticated', 'private.todays_hunt_mandarin_misses', 'select');
  assert not has_table_privilege('authenticated', 'private.todays_hunt_mandarin_word_stats', 'select');

  -- Use today's snapshot if already booked. Otherwise keep this fixture's
  -- drafted build lesson unpublished and book it only inside the test.
  select * into booked from private.todays_hunt_mandarin_lessons
    where hunt_date = today order by jsonb_array_length(payload->'answer') desc limit 1;
  if not found then
    insert into private.todays_hunt_mandarin_lessons(hunt_date, ordinal, lesson_id, payload)
      select today, 1, id, jsonb_build_object('answer', answer)
      from private.mandarin_lessons where kind = 'build' order by id limit 1
      returning * into strict booked;
  end if;
  select count(distinct word_id) into target_count
    from jsonb_array_elements_text(booked.payload->'answer') as target(word_id);
  assert target_count > 0;

  insert into auth.users(id, email) values
    (player, player || '@example.invalid'), (other_player, other_player || '@example.invalid');
  insert into public.profiles(id, name) values
    (player, 'Lesson rollback fixture'), (other_player, 'Lesson rollback fixture')
    on conflict (id) do nothing;
  perform set_config('request.jwt.claim.sub', player::text, true);

  begin
    perform public.todays_hunt_lesson_miss('taipei', booked.ordinal, 'unbooked', attempt);
    raise exception 'unbooked lesson accepted';
  exception when raise_exception then
    if sqlerrm <> 'lesson_unavailable' then raise; end if;
  end;

  assert public.todays_hunt_lesson_miss('taipei', booked.ordinal, booked.lesson_id, attempt) =
    '{"recorded":true}'::jsonb;
  assert public.todays_hunt_lesson_miss('taipei', booked.ordinal, booked.lesson_id, attempt) =
    '{"recorded":true}'::jsonb;
  assert (select count(*) from private.todays_hunt_mandarin_misses where user_id = player) = 1;
  assert (select count(*) from private.todays_hunt_mandarin_word_stats
    where user_id = player and times_seen = 1 and times_right = 0 and times_missed = 1
      and last_seen = statement_timestamp()) = target_count;
  assert not exists (select from private.todays_hunt_mandarin_completions where user_id = player);

  assert public.todays_hunt_lesson_miss('taipei', booked.ordinal, booked.lesson_id, gen_random_uuid()) =
    '{"recorded":true}'::jsonb;
  assert public.todays_hunt_lesson_done('taipei', booked.ordinal, booked.lesson_id) = '{"done":true}'::jsonb;
  assert public.todays_hunt_lesson_done('taipei', booked.ordinal, booked.lesson_id) = '{"done":true}'::jsonb;
  assert (select count(*) from private.todays_hunt_mandarin_word_stats
    where user_id = player and times_seen = 1 and times_right = 1 and times_missed = 2) = target_count;
  assert not exists (select from private.todays_hunt_plays where user_id = player);
  assert not exists (select from private.sticker_wallets where user_id = player and gold_coins <> 0);
  assert not exists (select from private.todays_hunt_mandarin_word_stats where user_id = other_player);

  for i in 1..23 loop
    assert public.todays_hunt_lesson_miss('taipei', booked.ordinal, booked.lesson_id, gen_random_uuid()) =
      '{"recorded":true}'::jsonb;
  end loop;
  assert (select count(*) from private.todays_hunt_mandarin_misses where user_id = player) = 20;
  assert (select count(*) from private.todays_hunt_mandarin_word_stats
    where user_id = player and times_seen = 1 and times_right = 1 and times_missed = 20) = target_count;

  delete from auth.users where id = player;
  assert not exists (select from private.todays_hunt_mandarin_word_stats where user_id = player);
  assert not exists (select from private.todays_hunt_mandarin_misses where user_id = player);
  assert not exists (select from private.todays_hunt_mandarin_completions where user_id = player);
end $$;
