-- Run after the held sticker migration in the same rollback transaction.
create temp table tc280_users (id uuid primary key, label text not null unique);
insert into tc280_users values
  (gen_random_uuid(), 'player'), (gen_random_uuid(), 'other'), (gen_random_uuid(), 'editor');
grant select on tc280_users to authenticated;
insert into auth.users (id, email)
select id, 'tc280-' || id || '@example.invalid' from tc280_users;
insert into public.profiles (id, name, avatar)
select id, 'Sticker ' || label, '{"set":"illus","id":"reader"}' from tc280_users
on conflict (id) do update set name = excluded.name, avatar = excluded.avatar;
insert into private.admin_members (user_id, role)
select id, 'owner' from tc280_users where label = 'editor';

create temp table tc280_waypost as
select w.id, w.lat, w.lng from public.public_capsule_spots w
where w.kind = 'common' and w.city_en = 'Taipei' and w.game_enabled and w.status = 'live'
  and w.hidden_at is null order by w.id limit 1;
grant select on tc280_waypost to authenticated;

create function pg_temp.tc280_expect(query text, reason text) returns void language plpgsql as $$
begin
  begin
    execute query;
  exception when others then
    if sqlerrm = reason then return; end if;
    raise;
  end;
  raise exception 'Expected error %', reason;
end;
$$;

select set_config('request.jwt.claim.sub', id::text, true) from tc280_users where label = 'player';
select private.ensure_player(auth.uid());
select private.award_xp(auth.uid(), 'landmark_win', 'tc280:before-enable', 1);
set local role authenticated;
select pg_temp.tc280_expect('select public.sticker_wallet()', 'stickers_disabled');
reset role;

do $$
begin
  if (select count(*) from private.sticker_catalogue) <> 36 or exists (
    select 1 from private.sticker_catalogue where vessel_id = 'landmark-keepsake'
  ) then raise exception 'Shared reward entered a city sticker series'; end if;
  if exists (select 1 from private.sticker_coin_events where user_id = auth.uid())
  then raise exception 'Disabled feature paid coins'; end if;
end;
$$;
update private.stickers_config set enabled = true where singleton;

-- Actual XP credit path and original reference behavior. Repeat across each
-- source and verify an unrelated award has no sticker currency.
select private.award_xp(auth.uid(), 'landmark_win', 'tc280:before-enable', 1);
select private.award_xp(auth.uid(), 'landmark_win', 'tc280:before-enable', 1);
select private.award_xp(auth.uid(), 'catch', 'tc280:catch', 1);
select private.award_xp(auth.uid(), 'catch', 'tc280:catch', 1);
select private.award_xp(auth.uid(), 'new_vessel', 'tc280:ignored', 1);

set local role authenticated;
do $$
declare
  post tc280_waypost;
begin
  select * into strict post from tc280_waypost;
  perform public.waypost_spin(post.id, post.lat, post.lng, 5);
  perform public.todays_hunt('taipei');
end;
$$;
reset role;

create temp table tc280_hunt as
select q.ordinal, q.quest_id, r.pool_id, r.type,
  case r.type when 'catch' then jsonb_build_object('caught', r.catch_count)
    when 'price' then jsonb_build_object('usd', r.correct_answer->'usd')
    else r.correct_answer end as answer
from private.todays_hunt_schedule q join private.quest_rules r on r.id = q.quest_id
where q.city = 'taipei' and q.hunt_date = private.todays_hunt_date('taipei', now());
grant select on tc280_hunt to authenticated;

set local role authenticated;
do $$
declare
  q record;
  catalogue jsonb := public.sticker_catalogue();
  receipt jsonb;
  after_buy jsonb;
  i jsonb;
  seen text[] := '{}';
  request_id uuid := gen_random_uuid();
begin
  if catalogue ? 'level_ups' or to_regprocedure('public.level_up_sticker(text,text,text)') is not null
    or (catalogue->'pack') is distinct from
    '{"cost":100,"size":3,"odds":{"grey":85,"blue":12,"yellow":2.7,"orange":0.3}}'
    or (catalogue->'coin_rewards') is distinct from '{"todays_hunt":40,"landmark":60,"catch":10,"spin":5}'
    or exists (select 1 from jsonb_array_elements(catalogue->'cities') c
      where c->>'city_id' in ('tokyo','seoul','beijing'))
    or exists (select 1 from jsonb_array_elements(catalogue->'cities') c
      where jsonb_array_length(c->'stickers') <> 6)
    or exists (select 1 from jsonb_array_elements(catalogue->'cities') c
      cross join lateral jsonb_array_elements(c->'stickers') s
      where s->>'vessel_id' in ('landmark-keepsake', 'north-gate'))
  then raise exception 'Catalogue defaults or city visibility are wrong: %', catalogue; end if;
  for q in select * from tc280_hunt order by ordinal loop
    if not (public.todays_hunt_attempt('taipei', q.ordinal, q.answer)->>'done')::boolean
    then raise exception 'Fixture quest did not finish'; end if;
  end loop;
  perform pg_temp.tc280_expect(
    format('select public.todays_hunt_attempt(%L,1,%L::jsonb)', 'taipei', '{}'), 'already_done');
  if not (public.todays_hunt('taipei')->>'finished')::boolean or
    (public.sticker_wallet()->>'gold_coins')::integer is distinct from 115
  then raise exception 'Expected one reward for each source'; end if;

  receipt := public.buy_sticker_pack('taipei', request_id);
  if jsonb_array_length(receipt->'stickers') <> 3 or (receipt->>'gold_coins')::integer <> 15
  then raise exception 'Pack cost or size incorrect: %', receipt; end if;
  for i in select value from jsonb_array_elements(receipt->'stickers') loop
    if i->>'city_id' <> 'taipei' or i->>'colour' not in ('grey','blue','yellow','orange')
      or i->>'art_key' is distinct from i->>'vessel_id'
      or (i->>'is_new')::boolean is distinct from (not (i->>'vessel_id' = any(seen)))
    then raise exception 'Pack roll shape incorrect: %', i; end if;
    seen := array_append(seen, i->>'vessel_id');
  end loop;
  after_buy := public.sticker_wallet();
  if (select sum((s->>'copies')::integer) from jsonb_array_elements(after_buy->'owned') s) <> 3
    or public.buy_sticker_pack('taipei', request_id) is distinct from receipt
    or public.sticker_wallet() is distinct from after_buy
  then raise exception 'Pack retry charged twice'; end if;
  perform pg_temp.tc280_expect('select public.buy_sticker_pack(''taipei'',gen_random_uuid())', 'insufficient_coins');
  perform pg_temp.tc280_expect('select public.buy_sticker_pack(''beijing'',gen_random_uuid())', 'invalid_sticker_city');
end;
$$;
reset role;

do $$
declare grants_expected integer := 4;
begin
  if (select count(*) from private.sticker_coin_events where user_id = auth.uid()) <> grants_expected
  then raise exception 'Unexpected sticker reward event count'; end if;
end;
$$;
select private.add_sticker_copies(auth.uid(), 'taipei', 'bubble-tea', 12);
update public.player_game set last_position_at = null where user_id = auth.uid();

set local role authenticated;
do $$
declare
  post tc280_waypost;
  result jsonb;
  qty integer := (select (s->>'copies')::integer from jsonb_array_elements(public.sticker_wallet()->'owned') s
                  where s->>'vessel_id' = 'bubble-tea');
begin
  select * into strict post from tc280_waypost;
  perform pg_temp.tc280_expect(
    'select public.admin_sticker_tier_save(''taipei'',''bubble-tea'',''grey'')', 'forbidden');
  perform pg_temp.tc280_expect(format(
    'select public.place_waypost_sticker(%L,''taipei'',''bubble-tea'',50,50,0,%s,%s,5)',
    post.id, post.lat + 0.001, post.lng), 'too_far');
  perform pg_temp.tc280_expect(format(
    'select public.place_waypost_sticker(%L,''taipei'',''bubble-tea'',101,50,0,%s,%s,5)',
    post.id, post.lat, post.lng), 'invalid_sticker_placement');

  result := public.place_waypost_sticker(post.id,'taipei','bubble-tea',50,45,-10,post.lat,post.lng,5);
  if result#>>'{placement,placer,name}' is distinct from 'Sticker player'
    or result#>>'{placement,placer,avatar,set}' is distinct from 'illus'
    or result#>>'{placement,is_mine}' is distinct from 'true' or (result->>'count')::integer <> 1
    or result#>>'{placement,colour}' <> 'blue' or (result->>'copies')::integer <> qty - 1
  then raise exception 'Placement shape was wrong: %', result; end if;
  result := public.place_waypost_sticker(post.id,'taipei','bubble-tea',55,47,12,post.lat,post.lng,5);
  if (result->>'count')::integer <> 1 or result#>>'{placement,colour}' <> 'blue'
    or (result->>'copies')::integer <> qty - 2 or public.sticker_wallet()->>'gold_coins' <> '15'
  then raise exception 'A second placement did not replace the first: %', result; end if;
  result := public.waypost_sticker_board(post.id,post.lat,post.lng,5);
  if jsonb_array_length(result->'placements') <> 1 or result#>>'{placements,0,x}' <> '55'
  then raise exception 'Wrong board read: %', result; end if;
  if has_table_privilege(current_user,'private.owned_stickers','SELECT')
    or has_table_privilege(current_user,'private.waypost_stickers','UPDATE')
    or has_table_privilege(current_user,'private.sticker_wallets','UPDATE')
    or has_function_privilege(current_user,'private.credit_sticker_coins(uuid,text,text)','EXECUTE')
  then raise exception 'Players have direct economy access'; end if;
end;
$$;

select set_config('request.jwt.claim.sub', id::text, true) from tc280_users where label = 'other';
do $$
declare
  post tc280_waypost;
  wallet jsonb := public.sticker_wallet();
begin
  select * into strict post from tc280_waypost;
  if wallet is distinct from '{"gold_coins":0,"owned":[]}'
    or public.waypost_sticker_counts(array[post.id, post.id])#>>'{0,count}' is distinct from '1'
    or public.waypost_sticker_board(post.id,post.lat,post.lng,5)#>>'{placements,0,is_mine}' is distinct from 'false'
  then raise exception 'Another player received private data or could not read the board'; end if;
  perform pg_temp.tc280_expect(format(
    'select public.place_waypost_sticker(%L,''taipei'',''bubble-tea'',50,50,0,%s,%s,5)',
    post.id, post.lat, post.lng), 'insufficient_stickers');
end;
$$;
reset role;

-- Test the pool save and the full Activity Undo chain in effect on main.
select set_config('request.jwt.claim.sub', id::text, true) from tc280_users where label = 'editor';
do $$
declare
  target uuid;
  ordinal integer;
  before_sticker text;
  next_sticker text;
  action_id bigint;
  result jsonb;
begin
  select q.pool_id, q.ordinal into strict target, ordinal from tc280_hunt q
    where q.pool_id is not null order by q.ordinal limit 1;
  select sticker into before_sticker from private.question_pool where id = target;
  next_sticker := case when before_sticker = 'bubble-tea' then 'sky-lantern' else 'bubble-tea' end;
  perform pg_temp.tc280_expect(format('select public.admin_question_pool_save(%L::jsonb)',
    jsonb_build_object('id', target, 'sticker', 'orchid')), 'invalid_sticker');

  result := public.admin_question_pool_save(jsonb_build_object('id', target, 'sticker', next_sticker));
  if result->>'sticker' is distinct from next_sticker
    or public.todays_hunt('taipei')->'quests'->(ordinal - 1)->>'sticker' is distinct from next_sticker
  then raise exception 'Pool edit did not reach Today''s Hunt'; end if;
  select a.id into strict action_id from private.admin_actions a
    where a.actor = auth.uid() and a.target_id = target::text and a.action = 'question_pool.edit';
  if public.admin_undo(action_id)->>'sticker' is distinct from before_sticker
  then raise exception 'Activity Undo did not restore the prior sticker'; end if;
  result := public.admin_question_pool_save(jsonb_build_object('id', target, 'sticker', null));
  if result->>'sticker' is not null then raise exception 'Explicit null did not clear the sticker'; end if;
end;
$$;

-- Test many draws through the common opener without debiting coins. Random
-- results are checked against broad bounds to tolerate normal variation.
do $$
declare
  qty integer;
  distribution jsonb;
begin
  perform set_config('request.jwt.claim.sub', (select id::text from tc280_users where label = 'other'), true);
  with packs as materialized (
    select private.open_sticker_pack(auth.uid(),'taipei') as pack from generate_series(1,4000)
  ), tiers as (
    select s->>'colour' as tier, count(*) as draws
    from packs cross join lateral jsonb_array_elements(pack->'stickers') s
    group by 1
  )
  select jsonb_object_agg(tier,draws) into distribution from tiers;
  select sum(copies) into qty from private.owned_stickers where user_id = auth.uid();
  if qty <> 12000
    or coalesce((distribution->>'grey')::integer,0) not between 9950 and 10450
    or coalesce((distribution->>'blue')::integer,0) not between 1260 and 1620
    or coalesce((distribution->>'yellow')::integer,0) not between 242 and 405
    or coalesce((distribution->>'orange')::integer,0) not between 14 and 62
    or (public.sticker_wallet()->>'gold_coins')::integer <> 0
    or (select count(*) from private.owned_stickers where user_id = auth.uid()) <> 6
  then raise exception 'Fixed-tier draws, duplicates or balances are incorrect: %', distribution; end if;
  raise notice 'Fixed-tier distribution: %', distribution;
end;
$$;

select set_config('request.jwt.claim.sub', id::text, true) from tc280_users where label = 'editor';
set local role authenticated;
do $$
declare
  edit_id bigint;
  post tc280_waypost;
begin
  select * into strict post from tc280_waypost;
  if public.admin_sticker_tier_save('taipei','bubble-tea','yellow')->>'colour' <> 'yellow'
    or public.waypost_sticker_board(post.id,post.lat,post.lng,5)#>>'{placements,0,colour}' <> 'yellow'
  then raise exception 'Catalogue edit did not reach the existing placement'; end if;
  select (a->>'id')::bigint into strict edit_id from jsonb_array_elements(public.admin_activity(10,null)) a
    where a->>'target_type' = 'sticker_catalogue' and a->>'target_id' = 'taipei/bubble-tea' and a->>'action' = 'sticker.tier';
  if public.admin_undo(edit_id)->>'colour' <> 'blue'
    or public.waypost_sticker_board(post.id,post.lat,post.lng,5)#>>'{placements,0,colour}' <> 'blue'
  then raise exception 'Tier Undo did not restore the existing placement'; end if;
  perform pg_temp.tc280_expect(format('select public.admin_undo(%s)',edit_id),'stale');
end;
$$;
reset role;

-- Force almost all rolls to orange with orange and yellow unassigned. The
-- nearest lower tier is blue. The three grey entries remain available.
update private.sticker_catalogue set colour = 'blue'
where city_id = 'taipei' and colour in ('orange','yellow');
update private.stickers_config set grey_weight=1, blue_weight=1, yellow_weight=1, orange_weight=9997 where singleton;
do $$
declare pack jsonb;
begin
  pack := private.open_sticker_pack(auth.uid(),'taipei');
  if not exists (select 1 from jsonb_array_elements(pack->'stickers') s where s->>'colour' = 'blue')
    or exists (select 1 from jsonb_array_elements(pack->'stickers') s where s->>'colour' not in ('grey','blue'))
  then raise exception 'Roll did not fall back to blue: %', pack; end if;
end;
$$;
