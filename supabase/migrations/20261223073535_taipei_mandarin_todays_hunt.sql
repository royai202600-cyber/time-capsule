-- Taipei Mandarin for Today's Hunt. Held for review and Roy's release approval.
-- Words and lessons ship as drafts and are published only after reader review.
create table private.mandarin_words (
  id text primary key,
  zh text not null,
  pinyin text not null,
  en text not null,
  picture text,
  status text not null default 'draft' check (status in ('draft', 'published'))
);

create table private.mandarin_lessons (
  id text primary key,
  kind text not null check (kind in ('listen', 'build', 'sign')),
  prompt_zh text not null,
  prompt_en text not null,
  text_zh text not null,
  text_pinyin text not null,
  answer text[] not null,
  options text[] not null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  check (array_position(answer, null) is null and array_position(options, null) is null),
  check (answer <@ options),
  check (
    (kind in ('listen', 'sign') and cardinality(answer) = 1 and cardinality(options) = 3)
    or (kind = 'build' and cardinality(answer) >= 2 and cardinality(options) = cardinality(answer) + 1)
  )
);

-- Taipei only. Keep the lesson as it was offered for the day, even if the
-- catalogue is edited. This calendar never changes the original quest schedule.
create table private.todays_hunt_mandarin_lessons (
  hunt_date date not null,
  ordinal integer not null check (ordinal in (1, 2)),
  lesson_id text not null references private.mandarin_lessons(id),
  payload jsonb not null,
  primary key (hunt_date, ordinal),
  unique (lesson_id, hunt_date)
);

create table private.todays_hunt_mandarin_completions (
  user_id uuid not null references public.profiles(id) on delete cascade,
  hunt_date date not null,
  ordinal integer not null,
  completed_at timestamptz not null default statement_timestamp(),
  primary key (user_id, hunt_date, ordinal),
  foreign key (hunt_date, ordinal)
    references private.todays_hunt_mandarin_lessons(hunt_date, ordinal)
);

alter table private.mandarin_words enable row level security;
alter table private.mandarin_lessons enable row level security;
alter table private.todays_hunt_mandarin_lessons enable row level security;
alter table private.todays_hunt_mandarin_completions enable row level security;
revoke all on private.mandarin_words, private.mandarin_lessons,
  private.todays_hunt_mandarin_lessons, private.todays_hunt_mandarin_completions
  from public, anon, authenticated, service_role;

alter table private.question_pool
  add column topic text check (topic in ('language', 'food', 'city')),
  add column word_id text references private.mandarin_words(id);

create function private.mandarin_lesson_payload(p_lesson private.mandarin_lessons)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'lesson_id', p_lesson.id, 'kind', p_lesson.kind,
    'prompt_zh', p_lesson.prompt_zh, 'prompt_en', p_lesson.prompt_en,
    'text_zh', p_lesson.text_zh, 'text_pinyin', p_lesson.text_pinyin,
    'answer', p_lesson.answer, 'options', p_lesson.options,
    'words', jsonb_agg(jsonb_build_object(
      'id', w.id, 'zh', w.zh, 'pinyin', w.pinyin, 'en', w.en, 'picture', w.picture
    ) order by tile.position)
  )
  from unnest(p_lesson.options) with ordinality as tile(word_id, position)
  join private.mandarin_words w on w.id = tile.word_id and w.status = 'published'
  having count(distinct w.id) = cardinality(p_lesson.options)
$$;

create function private.fill_todays_hunt_mandarin(p_date date)
returns void language plpgsql set search_path = '' as $$
declare
  pin integer;
  booked private.todays_hunt_mandarin_lessons;
begin
  if (select count(*) from private.todays_hunt_mandarin_lessons where hunt_date = p_date) = 2
     or not exists (select from private.mandarin_lessons where status = 'published')
  then return; end if;

  -- Serialize the first booking and a booking across Taipei midnight.
  perform pg_advisory_xact_lock(hashtextextended('taipei-mandarin-lessons', 0));
  for pin in 1..2 loop
    continue when exists (
      select from private.todays_hunt_mandarin_lessons
      where hunt_date = p_date and ordinal = pin
    );
    with candidates as materialized (
      select l.id, private.mandarin_lesson_payload(l) as payload,
        (select max(b.hunt_date) from private.todays_hunt_mandarin_lessons b
          where b.lesson_id = l.id and b.hunt_date < p_date) as last_used
      from private.mandarin_lessons l
      where l.status = 'published'
        and not exists (
          select from private.todays_hunt_mandarin_lessons b
          where b.hunt_date = p_date and (
            b.lesson_id = l.id or (b.payload->'answer') ?| l.answer
          )
        )
    )
    select p_date, pin, id, payload into booked
    from candidates
    where payload is not null
    order by
      case when last_used >= p_date - 30 then 1 else 0 end,
      case when last_used >= p_date - 30 then last_used end,
      hashtextextended(id || ':' || (p_date - date '2000-01-01') || ':' || pin, 0), id
    limit 1;

    exit when not found;
    insert into private.todays_hunt_mandarin_lessons values (booked.*);
  end loop;
end $$;

revoke all on function private.mandarin_lesson_payload(private.mandarin_lessons),
  private.fill_todays_hunt_mandarin(date) from public, anon, authenticated, service_role;

-- Preserve the original RPC contract and eligibility checks. The wrapper adds
-- only the optional lesson field to Taipei's first two quest objects.
alter function public.todays_hunt(text) set schema private;
alter function private.todays_hunt(text) rename to todays_hunt_before_mandarin;
revoke all on function private.todays_hunt_before_mandarin(text)
  from public, anon, authenticated, service_role;

create function public.todays_hunt(p_city text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  hunt jsonb := private.todays_hunt_before_mandarin(p_city);
  local_day date := (hunt->>'date')::date;
  quests jsonb;
begin
  if p_city <> 'taipei' then return hunt; end if;

  perform private.fill_todays_hunt_mandarin(local_day);
  select jsonb_agg(
    q.quest || case when b.lesson_id is null then '{}'::jsonb
      else jsonb_build_object('lesson', b.payload || jsonb_build_object('done', c.user_id is not null))
    end
    order by q.position
  ) into quests
  from jsonb_array_elements(hunt->'quests') with ordinality as q(quest, position)
  left join private.todays_hunt_mandarin_lessons b on b.hunt_date = local_day and b.ordinal = (q.quest->>'ordinal')::integer
  left join private.todays_hunt_mandarin_completions c
    on (c.user_id, c.hunt_date, c.ordinal) = ((select auth.uid()), b.hunt_date, b.ordinal);

  return jsonb_set(hunt, '{quests}', quests);
end $$;

create function public.todays_hunt_lesson_done(p_city text, p_ordinal integer, p_lesson_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  local_day date;
begin
  if player is null then raise exception 'not authenticated'; end if;
  if p_city is distinct from 'taipei' then raise exception 'bad_city'; end if;
  if p_ordinal is null or p_ordinal not in (1, 2) then raise exception 'bad_ordinal'; end if;
  local_day := private.todays_hunt_date(p_city, statement_timestamp());
  if not exists (
    select from private.todays_hunt_mandarin_lessons
    where hunt_date = local_day and ordinal = p_ordinal and lesson_id = p_lesson_id
  ) then raise exception 'lesson_unavailable'; end if;
  if not exists (select from public.profiles where id = player) then
    raise exception 'profile_required';
  end if;

  insert into private.todays_hunt_mandarin_completions(user_id, hunt_date, ordinal)
    values (player, local_day, p_ordinal) on conflict do nothing;
  return jsonb_build_object('done', true);
end $$;

create function public.my_learning(p_city text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  local_day date;
  progress jsonb;
begin
  if player is null then raise exception 'not authenticated'; end if;
  if p_city is distinct from 'taipei' then raise exception 'bad_city'; end if;
  local_day := private.todays_hunt_date(p_city, statement_timestamp());

  with learned as (
    select a.word_id, min(c.completed_at) as learned_at
    from private.todays_hunt_mandarin_completions c
    join private.todays_hunt_mandarin_lessons b using (hunt_date, ordinal)
    cross join lateral jsonb_array_elements_text(b.payload->'answer') as a(word_id)
    where c.user_id = player
    group by a.word_id
  ), vocabulary as (
    select w.id, w.zh, w.pinyin, w.en, w.picture, l.learned_at
    from private.mandarin_words w
    left join learned l on l.word_id = w.id
    where w.status = 'published'
  ), correctly_answered as (
    select distinct r.pool_id
    from private.todays_hunt_plays p
    join private.todays_hunt_schedule s using (city, hunt_date)
    join private.quest_rules r on r.id = s.quest_id
    where p.user_id = player and p.city = p_city
      and p.results->s.ordinal::text->'ok' = 'true'::jsonb
      and r.pool_id is not null
  ), topics as (
    select 'language' as topic, count(learned_at) as known, count(*) as total, 1 as position
    from vocabulary
    union all
    select t.topic, count(c.pool_id), count(q.id), t.position
    from (values ('food', 2), ('city', 3)) as t(topic, position)
    left join private.question_pool q on q.city = p_city and q.status = 'published' and q.topic = t.topic
    left join correctly_answered c on c.pool_id = q.id
    group by t.topic, t.position
  )
  select jsonb_build_object(
    'words', (select coalesce(jsonb_agg(to_jsonb(v) order by v.learned_at, v.id), '[]'::jsonb)
      from vocabulary v where v.learned_at is not null),
    'topics', (select jsonb_agg(to_jsonb(t) - 'position' order by t.position) from topics t),
    'streak', private.todays_hunt_streak(player, p_city, local_day),
    'hunts_done', (select count(*) from private.todays_hunt_plays
      where user_id = player and city = p_city and finished)
  ) into progress;

  return progress;
end $$;

revoke all on function public.todays_hunt(text),
  public.todays_hunt_lesson_done(text, integer, text), public.my_learning(text)
  from public, anon, authenticated, service_role;
grant execute on function public.todays_hunt(text),
  public.todays_hunt_lesson_done(text, integer, text), public.my_learning(text) to authenticated;

create or replace function private.admin_undo_before_todays_hunt(p_action_id bigint, p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare event private.admin_actions;
declare prior private.question_pool;
declare restored private.question_pool;
declare secret private.question_pool_secrets;
begin
  select * into event from private.admin_actions where id = p_action_id;
  if event.target_type is distinct from 'question_pool' then
    return private.admin_undo_before_question_pool(p_action_id,p_note);
  end if;
  perform private.require_game_editor();
  if event.action not in ('question_pool.add','question_pool.edit','question_pool.status')
  then raise exception 'not_undoable'; end if;

  select * into prior from private.question_pool where id = event.target_id::uuid for update;
  -- Keep older Activity snapshots comparable after a metadata migration.
  if not found or (to_jsonb(prior) - array['sticker_id', 'topic', 'word_id'])
      is distinct from (event.after - array['sticker_id', 'topic', 'word_id'])
    or (event.after ? 'topic' and prior.topic is distinct from event.after->>'topic')
    or (event.after ? 'word_id' and prior.word_id is distinct from event.after->>'word_id')
    or (event.after ? 'sticker_id' and (to_jsonb(prior)->'sticker_id') is distinct from (event.after->'sticker_id'))
    or exists (
    select 1 from private.admin_actions a where a.target_type = event.target_type
      and a.target_id = event.target_id and a.id > event.id
  ) then raise exception 'stale'; end if;

  if event.before is null then
    update private.question_pool set status = 'hidden' where id = prior.id returning * into restored;
  else
    restored := jsonb_populate_record(null::private.question_pool,event.before);
    -- Older Activity snapshots omit the link. Keep it when compatible with
    -- the city and type being restored.
    if not (event.before ? 'sticker_id') and exists (
      select 1 from private.sticker_catalogue s
      where (s.city_id, s.vessel_id) = (restored.city, prior.sticker_id)
        and (restored.type <> 'price' or s.kind = 'thing')
    ) then restored.sticker_id := prior.sticker_id; end if;
    select (jsonb_populate_record(null::private.question_pool_secrets,before)).*
    into secret from private.question_pool_audit_secrets where action_id = event.id;
    update private.question_pool set
      (city,type,place_zh,place_en,location_lat,location_lng,prompt_zh,prompt_en,kind,choices,currency,rate,
       source_url,checked_on,photo,photo_credit,photo_license,photo_link,vessel,status,sticker_id) =
      (restored.city,restored.type,restored.place_zh,restored.place_en,restored.location_lat,restored.location_lng,
       restored.prompt_zh,restored.prompt_en,restored.kind,restored.choices,restored.currency,restored.rate,
       restored.source_url,restored.checked_on,restored.photo,restored.photo_credit,restored.photo_license,
       restored.photo_link,restored.vessel,restored.status,restored.sticker_id)
    where id = prior.id returning * into restored;
    update private.question_pool_secrets set (answer,typed_aliases,usd,local_amount) =
      (secret.answer,secret.typed_aliases,secret.usd,secret.local_amount) where id = prior.id;
  end if;
  perform private.log_question_pool('undo',prior.id,prior.prompt_en,to_jsonb(prior),
    to_jsonb(restored) || jsonb_build_object('undo_of',event.id),null,p_note);
  return to_jsonb(restored);
end $$;

insert into private.mandarin_words(id, zh, pinyin, en, picture) values
  ('soy-milk', '豆漿', 'dòujiāng', 'soy milk', null),
  ('egg-crepe', '蛋餅', 'dànbǐng', 'egg crepe', null),
  ('rice-roll', '飯糰', 'fàntuán', 'rice roll', null),
  ('beef-noodles', '牛肉麵', 'niúròumiàn', 'beef noodles', 'beef-noodles'),
  ('braised-pork-rice', '魯肉飯', 'lǔròufàn', 'braised pork rice', 'lu-rou-fan'),
  ('tea', '茶', 'chá', 'tea', null),
  ('milk-tea', '奶茶', 'nǎichá', 'milk tea', null),
  ('bubble-tea', '珍珠奶茶', 'zhēnzhū nǎichá', 'bubble tea', 'bubble-tea'),
  ('id-like', '我要', 'wǒ yào', 'I''d like', null),
  ('hot', '熱的', 'rè de', 'hot', null),
  ('iced', '冰的', 'bīng de', 'iced', null),
  ('for-here', '內用', 'nèiyòng', 'for here', null),
  ('to-go', '外帶', 'wàidài', 'to go', null),
  ('how-much', '多少錢', 'duōshǎo qián', 'how much?', null),
  ('one-hundred', '一百', 'yìbǎi', 'one hundred', null),
  ('two-hundred', '兩百', 'liǎngbǎi', 'two hundred', null),
  ('three-hundred', '三百', 'sānbǎi', 'three hundred', null),
  ('too-expensive', '太貴了', 'tài guì le', 'too expensive', null),
  ('cheap', '便宜', 'piányí', 'cheap', null),
  ('metro-station', '捷運站', 'jiéyùnzhàn', 'metro station', null),
  ('exit', '出口', 'chūkǒu', 'exit', null),
  ('toilet', '廁所', 'cèsuǒ', 'toilet', null),
  ('where-is-it', '在哪裡', 'zài nǎlǐ', 'where is it?', null),
  ('turn-left', '左轉', 'zuǒzhuǎn', 'turn left', null),
  ('turn-right', '右轉', 'yòuzhuǎn', 'turn right', null),
  ('go-straight', '直走', 'zhízǒu', 'go straight', null),
  ('hello', '你好', 'nǐ hǎo', 'hello', null),
  ('thank-you', '謝謝', 'xièxie', 'thank you', null),
  ('delicious', '好吃', 'hǎochī', 'delicious', null),
  ('goodbye', '再見', 'zàijiàn', 'goodbye', null);

insert into private.mandarin_lessons(id, kind, prompt_zh, prompt_en, text_zh, text_pinyin, answer, options) values
  ('listen-soy-milk', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '豆漿', 'dòujiāng', array['soy-milk'], array['soy-milk', 'tea', 'milk-tea']),
  ('listen-egg-crepe', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '蛋餅', 'dànbǐng', array['egg-crepe'], array['rice-roll', 'egg-crepe', 'braised-pork-rice']),
  ('listen-rice-roll', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '飯糰', 'fàntuán', array['rice-roll'], array['egg-crepe', 'beef-noodles', 'rice-roll']),
  ('listen-beef-noodles', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '牛肉麵', 'niúròumiàn', array['beef-noodles'], array['beef-noodles', 'braised-pork-rice', 'rice-roll']),
  ('listen-braised-pork-rice', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '魯肉飯', 'lǔròufàn', array['braised-pork-rice'], array['egg-crepe', 'braised-pork-rice', 'beef-noodles']),
  ('listen-tea', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '茶', 'chá', array['tea'], array['soy-milk', 'bubble-tea', 'tea']),
  ('listen-milk-tea', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '奶茶', 'nǎichá', array['milk-tea'], array['milk-tea', 'tea', 'bubble-tea']),
  ('listen-bubble-tea', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '珍珠奶茶', 'zhēnzhū nǎichá', array['bubble-tea'], array['soy-milk', 'bubble-tea', 'milk-tea']),
  ('listen-id-like', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '我要', 'wǒ yào', array['id-like'], array['for-here', 'to-go', 'id-like']),
  ('listen-hot', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '熱的', 'rè de', array['hot'], array['hot', 'iced', 'delicious']),
  ('listen-iced', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '冰的', 'bīng de', array['iced'], array['delicious', 'iced', 'hot']),
  ('listen-for-here', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '內用', 'nèiyòng', array['for-here'], array['id-like', 'to-go', 'for-here']),
  ('listen-to-go', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '外帶', 'wàidài', array['to-go'], array['to-go', 'for-here', 'id-like']),
  ('listen-how-much', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '多少錢', 'duōshǎo qián', array['how-much'], array['too-expensive', 'how-much', 'cheap']),
  ('listen-one-hundred', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '一百', 'yìbǎi', array['one-hundred'], array['two-hundred', 'three-hundred', 'one-hundred']),
  ('listen-two-hundred', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '兩百', 'liǎngbǎi', array['two-hundred'], array['two-hundred', 'three-hundred', 'one-hundred']),
  ('listen-three-hundred', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '三百', 'sānbǎi', array['three-hundred'], array['one-hundred', 'three-hundred', 'two-hundred']),
  ('listen-too-expensive', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '太貴了', 'tài guì le', array['too-expensive'], array['cheap', 'how-much', 'too-expensive']),
  ('listen-cheap', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '便宜', 'piányí', array['cheap'], array['cheap', 'how-much', 'too-expensive']),
  ('listen-metro-station', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '捷運站', 'jiéyùnzhàn', array['metro-station'], array['exit', 'metro-station', 'toilet']),
  ('listen-exit', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '出口', 'chūkǒu', array['exit'], array['toilet', 'metro-station', 'exit']),
  ('listen-toilet', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '廁所', 'cèsuǒ', array['toilet'], array['toilet', 'metro-station', 'exit']),
  ('listen-where-is-it', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '在哪裡', 'zài nǎlǐ', array['where-is-it'], array['turn-left', 'where-is-it', 'go-straight']),
  ('listen-turn-left', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '左轉', 'zuǒzhuǎn', array['turn-left'], array['turn-right', 'go-straight', 'turn-left']),
  ('listen-turn-right', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '右轉', 'yòuzhuǎn', array['turn-right'], array['turn-right', 'go-straight', 'turn-left']),
  ('listen-go-straight', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '直走', 'zhízǒu', array['go-straight'], array['turn-left', 'go-straight', 'turn-right']),
  ('listen-hello', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '你好', 'nǐ hǎo', array['hello'], array['thank-you', 'goodbye', 'hello']),
  ('listen-thank-you', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '謝謝', 'xièxie', array['thank-you'], array['thank-you', 'goodbye', 'hello']),
  ('listen-delicious', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '好吃', 'hǎochī', array['delicious'], array['hot', 'delicious', 'iced']),
  ('listen-goodbye', 'listen', '聽一聽，選出你聽到的詞。', 'Listen and choose the word you hear.', '再見', 'zàijiàn', array['goodbye'], array['hello', 'thank-you', 'goodbye']),
  ('build-order-soy-milk', 'build', '我想點一杯豆漿。', 'I''d like soy milk.', '我要豆漿', 'Wǒ yào dòujiāng.', array['id-like', 'soy-milk'], array['soy-milk', 'id-like', 'go-straight']),
  ('build-order-beef-noodles', 'build', '我想點一碗牛肉麵。', 'I''d like beef noodles.', '我要牛肉麵', 'Wǒ yào niúròumiàn.', array['id-like', 'beef-noodles'], array['exit', 'id-like', 'beef-noodles']),
  ('build-order-braised-pork-rice', 'build', '我想點一碗魯肉飯。', 'I''d like braised pork rice.', '我要魯肉飯', 'Wǒ yào lǔròufàn.', array['id-like', 'braised-pork-rice'], array['braised-pork-rice', 'turn-left', 'id-like']),
  ('build-price-bubble-tea', 'build', '問一杯珍珠奶茶的價格。', 'How much is bubble tea?', '珍珠奶茶多少錢', 'Zhēnzhū nǎichá duōshǎo qián?', array['bubble-tea', 'how-much'], array['how-much', 'bubble-tea', 'hello']),
  ('build-find-toilet', 'build', '問洗手間的位置。', 'Where is the toilet?', '廁所在哪裡', 'Cèsuǒ zài nǎlǐ?', array['toilet', 'where-is-it'], array['thank-you', 'toilet', 'where-is-it']),
  ('build-find-metro', 'build', '問捷運站的位置。', 'Where is the metro station?', '捷運站在哪裡', 'Jiéyùnzhàn zài nǎlǐ?', array['metro-station', 'where-is-it'], array['where-is-it', 'soy-milk', 'metro-station']),
  ('build-thank-for-food', 'build', '道謝，再稱讚食物的味道。', 'Thank you. Delicious!', '謝謝，好吃', 'Xièxie, hǎochī.', array['thank-you', 'delicious'], array['delicious', 'thank-you', 'turn-right']),
  ('sign-exit', 'sign', '讀招牌，選出正確的意思。', 'Read the sign and choose what it means.', '出口', 'chūkǒu', array['exit'], array['metro-station', 'exit', 'toilet']),
  ('sign-toilet', 'sign', '讀招牌，選出正確的意思。', 'Read the sign and choose what it means.', '廁所', 'cèsuǒ', array['toilet'], array['exit', 'metro-station', 'toilet']),
  ('sign-metro-station', 'sign', '讀招牌，選出正確的意思。', 'Read the sign and choose what it means.', '捷運站', 'jiéyùnzhàn', array['metro-station'], array['metro-station', 'toilet', 'exit']),
  ('sign-beef-noodles', 'sign', '讀招牌，選出正確的意思。', 'Read the sign and choose what it means.', '牛肉麵', 'niúròumiàn', array['beef-noodles'], array['braised-pork-rice', 'beef-noodles', 'rice-roll']),
  ('sign-braised-pork-rice', 'sign', '讀招牌，選出正確的意思。', 'Read the sign and choose what it means.', '魯肉飯', 'lǔròufàn', array['braised-pork-rice'], array['rice-roll', 'beef-noodles', 'braised-pork-rice']),
  ('sign-bubble-tea', 'sign', '讀招牌，選出正確的意思。', 'Read the sign and choose what it means.', '珍珠奶茶', 'zhēnzhū nǎichá', array['bubble-tea'], array['bubble-tea', 'tea', 'milk-tea']);

-- Review inventory: docs/review/taipei-mandarin.md. CE1 prices use their stable
-- CE1 id because question_pool assigned their UUIDs separately per database.
with tags(id, legacy_price_id, topic, word_id) as (
  values
    (null::uuid, 20, 'food', null),
    (null::uuid, 13, 'food', 'beef-noodles'),
    (null::uuid, 9, 'city', null),
    (null::uuid, 14, 'city', null),
    (null::uuid, 11, 'city', null),
    (null::uuid, 1, 'food', 'bubble-tea'),
    (null::uuid, 18, 'food', 'tea'),
    (null::uuid, 4, 'city', null),
    (null::uuid, 19, 'food', null),
    (null::uuid, 7, 'city', null),
    (null::uuid, 10, 'city', null),
    (null::uuid, 2, 'food', null),
    (null::uuid, 3, 'food', null),
    (null::uuid, 16, 'city', null),
    (null::uuid, 6, 'city', null),
    ('39fce1f7-6c57-50a7-9019-5fc550b863f8'::uuid, null, 'food', null),
    ('a29c612b-19c3-5f5a-aae0-8bc7003b84f0'::uuid, null, 'food', null),
    (null::uuid, 8, 'city', null),
    (null::uuid, 12, 'city', null),
    ('b1b61cf9-32f3-52b5-ab2f-8d03aee577d0'::uuid, null, 'food', null),
    ('1e31c674-4f58-5c4a-92cc-a7a341911041'::uuid, null, 'food', null),
    ('1f91221f-c858-5ba2-ae3a-101546d2cc06'::uuid, null, 'city', null),
    ('77238757-4b5d-50f8-88a3-b296fa003677'::uuid, null, 'city', null),
    ('2c29ce54-0301-56f0-83da-7f231f2f639b'::uuid, null, 'city', null),
    ('174441a0-a3bb-52f0-b594-34b76aefceed'::uuid, null, 'city', null),
    (null::uuid, 5, 'city', null),
    (null::uuid, 15, 'food', null),
    ('c70c914a-fc5c-5bb7-ae7a-a12050ed1ad9'::uuid, null, 'food', 'bubble-tea'),
    (null::uuid, 17, 'food', null),
    ('260be35e-6838-5185-bba3-34c66fb7db7b'::uuid, null, 'city', null),
    ('b0f4255e-2869-5408-95c0-c5af0f953854'::uuid, null, 'language', null),
    ('b0c579cd-ae73-5c62-afaa-30d7c18d54e8'::uuid, null, 'language', null),
    ('37a3e90b-0f99-5d12-a7ee-c799fbe3d0bb'::uuid, null, 'city', null),
    ('a3c0c71f-d141-5cee-acaf-3e00c118339b'::uuid, null, 'city', null),
    ('aaabb719-629a-5421-8f35-aae6c058e5ac'::uuid, null, 'city', null),
    ('ea3a123a-0260-5cbd-b8a5-f7b4cc154e7e'::uuid, null, 'food', null),
    ('417a864d-043b-58c8-9d98-1cae93f11826'::uuid, null, 'city', null),
    ('a7595343-39de-5946-a024-7791b554379a'::uuid, null, 'city', null),
    ('625e5be7-09d3-5ace-af84-ba8ac8596498'::uuid, null, 'city', null),
    ('6d50a45e-0308-57a7-8790-eb2700dc89b4'::uuid, null, 'language', null),
    ('492d5a70-e1e4-5df5-80cb-01f1ba5d96ff'::uuid, null, 'city', null),
    ('473eefe0-fbcc-5c2c-a95a-669194ba4fb8'::uuid, null, 'city', null),
    ('f81e36c8-679b-564b-b154-f6743c24d128'::uuid, null, 'food', 'beef-noodles'),
    ('3cbe7b4c-d115-5b8a-9345-fa29fb9e612c'::uuid, null, 'language', null),
    ('ec966987-9933-527b-a267-d2335bff6475'::uuid, null, 'city', null),
    ('8e586122-a26a-5dbd-a21c-c314e16c7af4'::uuid, null, 'city', null),
    ('d40d5987-3f1f-503d-ab43-4479940c260b'::uuid, null, 'city', null),
    ('94caf253-b8b3-51b7-a6b9-daf12928ba4f'::uuid, null, 'language', null),
    ('e430904f-88f3-552f-9653-99fb874b5292'::uuid, null, 'food', 'milk-tea'),
    ('2efdb493-fde6-5fd3-a3c4-a558bd701fcf'::uuid, null, 'food', 'braised-pork-rice'),
    ('a5e20ffd-6171-5403-befc-dbe050e25473'::uuid, null, 'food', null),
    ('946211f2-c558-53cf-8f41-f5b590b517b2'::uuid, null, 'city', null),
    ('66174daf-ab30-5d9a-86fc-5615b754783d'::uuid, null, 'city', null),
    ('9f35897e-3b8a-5652-bae0-93c4559dbeda'::uuid, null, 'city', null),
    ('8dde810e-0f3c-5b36-b78e-cc75b0c42685'::uuid, null, 'city', null),
    ('469a2143-dece-5547-b975-ed950e3402c7'::uuid, null, 'city', null),
    ('c1fc6de3-c300-50d7-a384-42e271a4a436'::uuid, null, 'food', 'bubble-tea'),
    ('95dfe54d-6891-5506-8684-45b9b779f4fc'::uuid, null, 'food', 'beef-noodles'),
    ('fef616f5-5c4a-5fa8-98ca-b7ee2bea551e'::uuid, null, 'city', null),
    ('b36626d1-6648-59ac-8ef6-f4cfe2eb449a'::uuid, null, 'food', null),
    ('451fdb34-9729-5794-a7ec-9f37454b4445'::uuid, null, 'city', null),
    ('508de935-9382-5d22-9e39-9ad28135d8df'::uuid, null, 'city', null),
    ('47bf5c98-9c69-55bd-a7cb-7519c2c31086'::uuid, null, 'food', null),
    ('e2a66807-abe9-57d4-89c4-ef221f07cc08'::uuid, null, 'city', null),
    ('b495457c-3d97-5c8b-9651-2a412365b3c7'::uuid, null, 'city', null),
    ('51bdcc30-d1d6-58f4-a592-4055c38d51be'::uuid, null, 'city', null),
    ('5b69c87e-b9a0-592a-8d47-d5d4cd1674a1'::uuid, null, 'food', null),
    ('18295e80-f33c-5690-8447-c57c306d45e6'::uuid, null, 'language', null),
    ('dc13afe7-fbf5-53ea-8732-8cb67aabf78a'::uuid, null, 'food', null),
    ('4b6ae1fa-c295-53a6-a25d-7648c6809874'::uuid, null, 'city', null),
    ('38e83502-9c03-542a-8631-ebbb7b383bce'::uuid, null, 'city', null),
    ('e434aa58-8218-587b-82a3-4930f2003220'::uuid, null, 'city', null),
    ('edf4f824-1bb2-5737-9034-a0893bb29ba5'::uuid, null, 'city', null),
    ('4596fd96-528f-54ef-9013-3459c4caed18'::uuid, null, 'city', null),
    ('63936dac-bdb3-5882-9017-b93d7a7764d8'::uuid, null, 'language', null),
    ('8c0e8919-d56e-5477-bc97-db3b6f8e5295'::uuid, null, 'city', null),
    ('459f5958-e45b-5b5c-83ff-f50bedc562f0'::uuid, null, 'city', null),
    ('f4c269cd-069a-5fb6-b798-1027a7c25ff7'::uuid, null, 'food', 'braised-pork-rice'),
    ('722c2802-49ea-5dab-a126-86aafb568670'::uuid, null, 'language', null)
)
update private.question_pool q set (topic, word_id) = (tags.topic, tags.word_id)
from tags
where q.city = 'taipei' and q.status = 'published'
  and (q.id = tags.id or q.legacy_price_id = tags.legacy_price_id);
