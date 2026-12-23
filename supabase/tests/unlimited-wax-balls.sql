-- Run with dodge-fight-fixtures.sql after the held migration inside a rollback.
create function pg_temp.wax_error(statement text, expected text)
returns void language plpgsql as $$
begin
  begin execute statement;
  exception when others then
    if sqlerrm=expected then return; end if;
    raise exception 'expected %, got %',expected,sqlerrm;
  end;
  raise exception 'expected %, call succeeded',expected;
end $$;

do $$
declare
  fixture jsonb := pg_temp.dodge_fixture();
  player uuid := gen_random_uuid();
  other_player uuid := gen_random_uuid();
  legacy uuid := gen_random_uuid();
  spin_player uuid := gen_random_uuid();
  city_player uuid := gen_random_uuid();
  actor uuid;
  post uuid := (fixture->>'waypost')::uuid;
  lat double precision := (fixture->>'lat')::double precision;
  lng double precision := (fixture->>'lng')::double precision;
  spawn text;
  fight record;
  attempt record;
  spin record;
  common public.public_capsule_spots;
  puzzle public.city_puzzle_questions;
  outcome jsonb;
  hunt text;
  flag uuid;
  slot record;
  answer jsonb;
  before_coins bigint;
  city_day date := private.todays_hunt_date('taipei',statement_timestamp());
begin
  foreach actor in array array[player,other_player,legacy,spin_player,city_player] loop
    insert into auth.users(id,email) values(actor,'unlimited-wax-rollback-'||actor||'@example.invalid');
    insert into public.profiles(id,name) values(actor,'Unlimited wax rollback') on conflict do nothing;
    insert into public.player_game(user_id,wax_balls,gold_balls) values(actor,0,0);
  end loop;
  update private.stickers_config set enabled=true,coins_todays_hunt=40,coins_spin=5 where singleton;
  perform set_config('request.jwt.claim.sub',player::text,true);
  assert (select wax_balls from public.game_state())=9999;
  select id into strict spawn from jsonb_array_elements_text(fixture->'spawns'->'common') s(id)
  where private.corrupted_spawn_tier(id)=0 order by id limit 1;
  select * into strict fight from public.corrupted_fight_start(spawn,lat,lng,10);
  assert fight.health=10;
  perform pg_temp.wax_error(format('select public.corrupted_fight_finish(%L,%L,10,0,%L,%L,10)',
    fight.fight_id,'won',lat,lng),'too_soon');
  perform set_config('request.jwt.claim.sub',other_player::text,true);
  perform pg_temp.wax_error(format('select public.corrupted_fight_finish(%L,%L,10,0,%L,%L,10)',
    fight.fight_id,'won',lat,lng),'expired');
  perform set_config('request.jwt.claim.sub',player::text,true);
  update private.corrupted_fights set started_at=clock_timestamp()-interval '20 seconds' where id=fight.fight_id;
  perform pg_temp.wax_error(format('select public.corrupted_fight_finish(%L,%L,1,0,%L,%L,10)',
    fight.fight_id,'won',lat,lng),'not_enough_damage');
  outcome := public.corrupted_fight_finish(fight.fight_id,'won',0,5,lat,lng,10);
  assert outcome->>'result'='won' and outcome->>'wax_balls'='9999' and outcome->>'gold_balls'='0';
  assert outcome=public.corrupted_fight_finish(fight.fight_id,'lost',0,0,0,0,10);
  assert exists (select from public.owned_vessels where user_id=player and vessel=outcome->>'vessel');
  assert (select wax_balls=0 and gold_balls=0 from public.player_game where user_id=player);

  select * into strict attempt from public.landmark_start(post,lat,lng,10);
  update public.landmark_attempts set started_at=clock_timestamp()-interval '65 seconds' where id=attempt.attempt_id;
  perform pg_temp.wax_error(format('select public.landmark_finish(%L,%L,1,0,%L,%L,10)',
    attempt.attempt_id,'won',lat,lng),'not_enough_damage');
  outcome := public.landmark_finish(attempt.attempt_id,'won',attempt.max_health,0,lat,lng,10);
  assert outcome->>'result'='won' and outcome->>'vessel' is not null;
  assert (select wax_balls=0 and gold_balls=0 from public.player_game where user_id=player);

  perform set_config('request.jwt.claim.sub',legacy::text,true);
  select * into strict attempt from public.landmark_start(post,lat,lng,10);
  outcome := (select to_jsonb(r) from public.landmark_hit(attempt.attempt_id,lat,lng,10,'gold',1) r);
  assert outcome->>'result'='hit' and outcome->>'wax_balls'='9999';
  outcome := (select to_jsonb(r) from public.corrupted_throw(fixture#>>'{spawns,common,1}',lat,lng,10,'wax',1,false) r);
  assert outcome->>'result'='miss' and outcome->>'wax_balls'='9999';
  assert (select wax_balls=0 and gold_balls=0 from public.player_game where user_id=legacy);

  perform set_config('request.jwt.claim.sub',spin_player::text,true);
  select * into strict common from public.public_capsule_spots
    where game_enabled and kind='common' and city_en='Taipei' order by id limit 1;
  update private.waypost_levels set items='[
    {"kind":"wax","chance":100,"min":4,"max":4},
    {"kind":"gold","chance":100,"min":2,"max":2},
    {"kind":"vessel","chance":100,"min":1,"max":1,"vessel":"bubble-tea"}
  ]';
  select * into strict spin from public.waypost_spin(common.id,common.lat,common.lng,10);
  assert spin.wax_awarded=0 and spin.gold_awarded=0 and spin.xp_gained>0 and spin.vessel_awarded='bubble-tea';
  assert public.my_city('taipei')->>'coins'='5';
  perform pg_temp.wax_error(format('select public.waypost_spin(%L,%L,%L,10)',
    common.id,common.lat,common.lng),'cooldown');

  select * into strict puzzle from private.city_puzzle_question('taipei',private.city_puzzle_date(now()));
  outcome := public.city_puzzle_guess('taipei',round(puzzle.local_price/puzzle.usd_rate,2));
  assert outcome#>>'{puzzle,won}'='true' and outcome#>>'{puzzle,reward}'='0';
  assert (select wax_balls=0 and gold_balls=0 from public.player_game where user_id=spin_player);
  before_coins := (public.my_city('taipei')->>'coins')::bigint;
  perform public.todays_hunt('taipei');
  for slot in select s.ordinal,r.type,r.correct_answer,r.catch_count
    from private.todays_hunt_schedule s join private.quest_rules r on r.id=s.quest_id
    where s.city='taipei' and s.hunt_date=city_day order by s.ordinal
  loop
    answer := case slot.type when 'catch' then jsonb_build_object('caught',slot.catch_count) else slot.correct_answer end;
    perform public.todays_hunt_attempt('taipei',slot.ordinal,answer);
  end loop;
  assert (public.my_city('taipei')->>'coins')::bigint=before_coins+40;
  assert public.my_city('taipei')#>>'{capsules,0,copies}'='2';
  assert (select wax_balls=0 and gold_balls=0 from public.player_game where user_id=spin_player);

  perform set_config('request.jwt.claim.sub',city_player::text,true);
  insert into private.admin_members(user_id,role) values(city_player,'owner');
  outcome := public.admin_city_hunt_save(null,'taipei',
    jsonb_build_object('name_en','Unlimited wax rollback','landmark_id',post,'style','orienteering',
      'reward_gold',5,'starts_at',now()-interval '1 hour'),
    jsonb_build_array(jsonb_build_object('type','arrive','lat',lat,'lng',lng,'name_zh','旗','name_en','Flag')),'staff');
  hunt := outcome->>'id';
  flag := (outcome#>>'{quests,0,id}')::uuid;
  perform public.city_hunt_join(hunt);
  perform public.city_hunt_check_in(hunt,lat,lng,10);
  perform public.city_hunt_quest_attempt(jsonb_build_object('quest_id',flag,'lat',lat,'lng',lng,'accuracy',10));
  outcome := public.city_hunt_finish(hunt,lat,lng,10);
  assert outcome->>'xp_gained'='300' and outcome->>'gold_gained'='0';
  assert jsonb_typeof(outcome->'pack')='object';
  assert (select wax_balls=0 and gold_balls=0 from public.player_game where user_id=city_player);
end $$;

select 'Unlimited stock, old and new fights, reward compatibility and cooldowns passed' as result;
