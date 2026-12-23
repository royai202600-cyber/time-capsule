-- Run in a transaction after applying the held migration. Roll back all fixtures.
do $$
declare
  player uuid := gen_random_uuid();
  other_player uuid := gen_random_uuid();
  local_day date := private.todays_hunt_date('taipei', statement_timestamp());
  baseline jsonb;
  hunt jsonb;
  lesson jsonb;
  progress jsonb;
  pin record;
  expected jsonb;
  day_offset integer;
  fixture_rule private.quest_rules;
begin
  assert (select count(*) from private.mandarin_words where status = 'draft') = 30;
  assert (select count(*) from private.mandarin_lessons where status = 'draft') = 43;
  assert (select jsonb_object_agg(id, picture) from private.mandarin_words where picture is not null) =
    '{"beef-noodles":"beef-noodles","braised-pork-rice":"lu-rou-fan","bubble-tea":"bubble-tea"}'::jsonb;
  assert (select count(*) from private.question_pool where city = 'taipei' and status = 'published' and topic is not null) >= 79;
  assert not exists (select from private.question_pool where city <> 'taipei' and topic is not null);
  assert not has_function_privilege('anon', 'public.my_learning(text)', 'execute');
  assert not has_function_privilege('anon', 'public.todays_hunt_lesson_done(text,integer,text)', 'execute');
  assert not has_function_privilege('authenticated', 'private.todays_hunt_before_mandarin(text)', 'execute');
  assert not has_table_privilege('authenticated', 'private.todays_hunt_mandarin_completions', 'select');
  assert not has_table_privilege('authenticated', 'private.mandarin_lessons', 'select');

  insert into auth.users(id, email) values
    (player, player || '@example.invalid'), (other_player, other_player || '@example.invalid');
  insert into public.profiles(id, name) values (player, 'Mandarin rollback'), (other_player, 'Mandarin rollback')
    on conflict (id) do nothing;
  perform set_config('request.jwt.claim.sub', player::text, true);

  baseline := private.todays_hunt_before_mandarin('taipei');
  assert public.todays_hunt('taipei') = baseline, 'draft mode changed the old payload';
  assert not exists (select from private.todays_hunt_mandarin_lessons);
  progress := public.my_learning('taipei');
  assert progress->'words' = '[]'::jsonb and progress->'topics'->0 =
    '{"topic":"language","known":0,"total":0}'::jsonb;

  update private.mandarin_lessons set status = 'published' where id = 'listen-soy-milk';
  assert public.todays_hunt('taipei') = baseline, 'a lesson exposed draft tiles';
  update private.mandarin_words set status = 'published';
  hunt := public.todays_hunt('taipei');
  assert hunt#>>'{quests,0,lesson,lesson_id}' = 'listen-soy-milk';
  assert not (hunt#>'{quests,1}') ? 'lesson', 'one lesson appeared at two pins';

  update private.mandarin_lessons set status = 'published';
  assert (select count(*) from private.mandarin_lessons l
    where private.mandarin_lesson_payload(l) is not null) = 43;
  hunt := public.todays_hunt('taipei');
  assert hunt#>'{quests,0,lesson}' = '{"lesson_id":"listen-soy-milk","kind":"listen",
    "prompt_zh":"聽一聽，選出你聽到的詞。","prompt_en":"Listen and choose the word you hear.",
    "text_zh":"豆漿","text_pinyin":"dòujiāng","answer":["soy-milk"],"options":["soy-milk","tea","milk-tea"],
    "words":[
      {"id":"soy-milk","zh":"豆漿","pinyin":"dòujiāng","en":"soy milk","picture":null},
      {"id":"tea","zh":"茶","pinyin":"chá","en":"tea","picture":null},
      {"id":"milk-tea","zh":"奶茶","pinyin":"nǎichá","en":"milk tea","picture":null}
    ],"done":false}'::jsonb;
  assert hunt#>'{quests,1,lesson,done}' = 'false'::jsonb;
  assert hunt #- '{quests,0,lesson}' #- '{quests,1,lesson}' = baseline;
  assert public.todays_hunt('hongkong') = private.todays_hunt_before_mandarin('hongkong');

  perform set_config('request.jwt.claim.sub',other_player::text,true);
  assert public.todays_hunt('taipei') = hunt, 'players received different lessons';
  perform set_config('request.jwt.claim.sub',player::text,true);
  lesson := hunt#>'{quests,0,lesson}';
  begin
    perform public.todays_hunt_lesson_done('taipei', 2, lesson->>'lesson_id');
    raise exception 'wrong pin accepted';
  exception when raise_exception then
    if sqlerrm <> 'lesson_unavailable' then raise; end if;
  end;
  begin
    perform public.todays_hunt_lesson_done('taipei', 3, lesson->>'lesson_id');
    raise exception 'dungeon slot accepted';
  exception when raise_exception then
    if sqlerrm <> 'bad_ordinal' then raise; end if;
  end;

  assert public.todays_hunt_lesson_done('taipei', 1, lesson->>'lesson_id') = '{"done":true}'::jsonb;
  assert public.todays_hunt_lesson_done('taipei', 1, lesson->>'lesson_id') = '{"done":true}'::jsonb;
  assert (select count(*) from private.todays_hunt_mandarin_completions where user_id = player) = 1;
  assert not exists (select from private.todays_hunt_plays where user_id = player);
  assert not exists (select from private.sticker_wallets where user_id = player and gold_coins <> 0);
  assert public.todays_hunt('taipei')#>'{quests,0,lesson,done}' = 'true'::jsonb;
  assert (public.my_learning('taipei')->'words'->0->>'id') = 'soy-milk';
  assert jsonb_array_length(public.my_learning('taipei')->'words') = 1;

  -- The existing attempt path still grades and finishes the hunt without lessons.
  perform set_config('request.jwt.claim.sub',other_player::text,true);
  for pin in
    select s.ordinal, r.type, r.question, r.price, r.correct_answer, r.catch_count
    from private.todays_hunt_schedule s join private.quest_rules r on r.id = s.quest_id
    where s.city = 'taipei' and s.hunt_date = local_day order by s.ordinal
  loop
    case pin.type
      when 'question' then
        expected := jsonb_build_object('choice', pin.correct_answer->'choice');
      when 'price' then expected := jsonb_build_object('usd', pin.correct_answer->'usd');
      when 'catch' then expected := jsonb_build_object('caught', pin.catch_count);
    end case;
    assert public.todays_hunt_attempt('taipei', pin.ordinal, expected)->'ok' = 'true'::jsonb;
  end loop;
  progress := public.my_learning('taipei');
  assert progress->'words' = '[]'::jsonb;
  assert progress->'streak' = '1'::jsonb and progress->'hunts_done' = '1'::jsonb;
  assert public.todays_hunt('taipei')->'score' = '30'::jsonb;
  assert exists (select from public.player_game where user_id = other_player and wax_balls > 0);
  assert public.todays_hunt('taipei')#>'{quests,0,lesson,done}' = 'false'::jsonb;

  -- Past answers count by the published pool item, including old price snapshots.
  perform set_config('request.jwt.claim.sub', player::text, true);
  for day_offset in 0..2 loop
    select r.* into strict fixture_rule
    from private.quest_rules r join private.question_pool q on q.id = r.pool_id
    where q.city = 'taipei' and q.status = 'published'
      and q.topic = case when day_offset = 2 then 'city' else 'food' end
    order by q.id, r.id limit 1;
    fixture_rule.id := gen_random_uuid();
    insert into private.quest_rules values (fixture_rule.*);
    insert into private.todays_hunt_schedule(city, hunt_date, ordinal, quest_id)
      values ('taipei', date '2000-01-01' + day_offset, 1, fixture_rule.id);
    insert into private.todays_hunt_plays(user_id, city, hunt_date, results)
      values (player, 'taipei', date '2000-01-01' + day_offset,
        jsonb_build_object('1', jsonb_build_object('ok', day_offset <> 2, 'done', true)));
  end loop;
  progress := public.my_learning('taipei');
  assert progress#>'{topics,1,known}' = '1'::jsonb and progress#>'{topics,2,known}' = '0'::jsonb;
  assert progress#>'{topics,1,total}' = to_jsonb(
    (select count(*) from private.question_pool where city = 'taipei' and status = 'published' and topic = 'food')
  );

  -- A bookable lesson edited later retains its already-booked prompt and words.
  update private.mandarin_words set zh = '測試' where id = 'soy-milk';
  assert public.todays_hunt('taipei')#>>'{quests,0,lesson,text_zh}' = '豆漿';
  assert public.todays_hunt('taipei')#>>'{quests,0,lesson,words,0,zh}' = '豆漿';

  -- Independently forecast the 30-day rule and oldest fallback at every pin.
  for day_offset in 1..40 loop
    perform private.fill_todays_hunt_mandarin(local_day + day_offset);
  end loop;
  assert (select count(*) from private.todays_hunt_mandarin_lessons) = 82;
  assert not exists (
    select from private.todays_hunt_mandarin_lessons b
    join private.todays_hunt_mandarin_lessons other using (hunt_date)
    join private.mandarin_lessons l on l.id = b.lesson_id
    where b.ordinal = 2 and other.ordinal = 1 and (other.payload->'answer') ?| l.answer
  ), 'same-day lessons taught an overlapping answer word';
  assert not exists (
    select from private.todays_hunt_mandarin_lessons booked
    cross join lateral (
      select max(prior.hunt_date) as last_used from private.todays_hunt_mandarin_lessons prior
      where prior.lesson_id = booked.lesson_id and prior.hunt_date < booked.hunt_date
    ) used
    cross join private.mandarin_lessons candidate
    cross join lateral (
      select max(prior.hunt_date) as last_used from private.todays_hunt_mandarin_lessons prior
      where prior.lesson_id = candidate.id and prior.hunt_date < booked.hunt_date
    ) alternative
    where used.last_used >= booked.hunt_date - 30
      and (alternative.last_used is null or alternative.last_used < used.last_used)
      and not exists (
        select from private.todays_hunt_mandarin_lessons other
        where other.hunt_date = booked.hunt_date and other.ordinal < booked.ordinal
          and (other.lesson_id = candidate.id or (other.payload->'answer') ?| candidate.answer)
      )
  ), 'reused a lesson while an older one was still available';

  delete from auth.users where id = player;
  assert not exists (select from private.todays_hunt_mandarin_completions where user_id = player);
end $$;

-- The pre-migration fixture is optional for a standalone test after installation.
do $$
declare
  activity record;
  restored jsonb;
begin
  if to_regclass('pg_temp.mandarin_pre_migration_edits') is null then return; end if;
  for activity in select * from mandarin_pre_migration_edits loop
    perform set_config('request.jwt.claim.sub',activity.editor::text,true);
    restored := public.admin_undo(activity.action);
    assert restored->>'prompt_en' = activity.original_prompt;
    if restored->>'city' = 'taipei' then
      assert restored->>'topic' = 'food' and restored->>'word_id' = 'beef-noodles';
    else
      assert restored->'topic' = 'null'::jsonb and restored->'word_id' = 'null'::jsonb;
    end if;
  end loop;
end $$;

select 'Mandarin compatibility, rewards, Undo, account cascade and 41 days of rotation passed' as result;
