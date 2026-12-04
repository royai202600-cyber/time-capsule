-- Run after dodge-fight-fixtures.sql and the held migration, inside a rollback transaction.
create function pg_temp.expect_raid_error(statement text, expected text)
returns void language plpgsql as $$
begin
  execute statement;
  raise exception 'Expected %', expected;
exception when others then
  if sqlerrm <> expected then raise; end if;
end $$;

do $test$
declare
  fixture jsonb := pg_temp.dodge_fixture();
  player uuid := gen_random_uuid();
  rival uuid := gen_random_uuid();
  post uuid := (fixture->>'waypost')::uuid;
  north double precision := (fixture->>'lat')::double precision;
  east double precision := (fixture->>'lng')::double precision;
  base_copies integer := private.copies_per_catch(player);
  spawn text;
  target_vessel text;
  elite_tier integer;
  starting record;
  resumed record;
  attempt record;
  cards jsonb := '{"hard":1,"shield":1}';
  receipt jsonb;
  before_stock int;
  prior_copies int;
  damage int;
  wave_id bigint;
  position_payload jsonb;
  bad_cards jsonb;
  pack_blue uuid;
  pack_yellow uuid;
begin
  insert into auth.users(id,email) values
    (player,'f4f5-'||player||'@example.invalid'), (rival,'f4f5-'||rival||'@example.invalid');
  insert into public.profiles(id,name) values (player,'Raid test'),(rival,'Other player') on conflict do nothing;
  insert into public.player_game(user_id,wax_balls,gold_balls) values (player,150,20),(rival,150,20);
  perform set_config('request.jwt.claim.sub',player::text,true);

  select * into strict attempt from public.landmark_start(post,north,east,10);
  update public.landmark_attempts set started_at=clock_timestamp()-interval '70 seconds' where id=attempt.attempt_id;
  perform pg_temp.expect_raid_error(format('select public.landmark_finish(%L,''won'',8,0,%L,%L,10)',
    attempt.attempt_id,north,east),'not_enough_damage');
  foreach bad_cards in array array['[]','null','{"hard":"1"}','{"hard":1.5}','{"hard":0}',
    '{"heal":1}','{"hard":3}','{"hard":2,"shield":1}']::jsonb[] loop
    perform pg_temp.expect_raid_error(format('select public.landmark_finish(%L,''won'',8,0,%L,%L,10,%L::jsonb)',
      attempt.attempt_id,north,east,bad_cards),'bad_cards');
  end loop;
  perform pg_temp.expect_raid_error(format('select public.landmark_finish(%L,''lost'',0,0,%L,%L,10,%L::jsonb)',
    attempt.attempt_id,north,east,cards),'bad_cards');
  perform pg_temp.expect_raid_error(format('select public.landmark_finish(%L,''won'',8,0,%L,%L,10,''{}''::jsonb)',
    attempt.attempt_id,north,east),'not_enough_damage');

  perform set_config('request.jwt.claim.sub',rival::text,true);
  perform pg_temp.expect_raid_error(format('select public.landmark_finish(%L,''won'',8,0,%L,%L,10,%L::jsonb)',
    attempt.attempt_id,north,east,cards),'expired');
  perform set_config('request.jwt.claim.sub',player::text,true);
  select wax_balls into before_stock from public.player_game where user_id=player;
  receipt := public.landmark_finish(attempt.attempt_id,'won',8,0,north,east,10,cards);
  assert receipt->>'result'='won';
  assert (select raid_cards from public.landmark_attempts where id=attempt.attempt_id)=cards;
  assert public.landmark_finish(attempt.attempt_id,'won',8,0,north,east,10,cards)=receipt;
  assert (select wax_balls from public.player_game where user_id=player)=before_stock-8;

  select wave into wave_id from private.game_wave_at(now());
  -- Extra co-located test spots leave the map's ordinary spacing logic in control.
  insert into public.corrupted_spots(city,timezone,lat,lng,habitat,source_ref)
    select 'Taipei','Asia/Taipei',north,east,'square','qa:f5:'||gen_random_uuid()
    from generate_series(1,360);
  position_payload := public.game_nearby(north,east,10);
  assert jsonb_array_length(position_payload->'spawns')>0;
  assert not exists (select 1 from jsonb_array_elements(position_payload->'spawns') s
    where (s->>'tier')::smallint is distinct from private.corrupted_spawn_tier(s->>'spawn_id'));
  assert private.corrupted_spawn_tier('quest:00000000-0000-0000-0000-000000000000')=0;

  -- Select eligible seeded rolls for the pack, then give them three separated neighbors.
  with candidates as materialized (select gen_random_uuid() id from generate_series(1,500)),
    rolls as materialized (select id, private.game_roll(id::text || ':' || wave_id || ':elite') roll from candidates)
  select (select id from rolls where roll >= 0.025 and roll < 0.025 + 1.0 / 12 limit 1),
    (select id from rolls where roll >= 0.025 + 1.0 / 12 and roll < 0.025 + 1.0 / 12 + 0.035 limit 1)
  into pack_blue, pack_yellow;
  insert into public.corrupted_spots(id,city,timezone,lat,lng,habitat,source_ref) values
    (pack_yellow,'Taipei','Asia/Taipei',north,east,'square','qa:pack:'||pack_yellow),
    (pack_blue,'Taipei','Asia/Taipei',north+.0004,east,'square','qa:pack:'||pack_blue),
    (gen_random_uuid(),'Taipei','Asia/Taipei',north-.0004,east,'square','qa:pack:'||gen_random_uuid()),
    (gen_random_uuid(),'Taipei','Asia/Taipei',north,east+.0004,'square','qa:pack:'||gen_random_uuid());
  assert private.corrupted_spawn_tier(pack_blue::text || ':' || wave_id)=1;
  assert private.corrupted_spawn_tier(pack_yellow::text || ':' || wave_id)=2;

  for elite_tier in 0..2 loop
    select s.spawn_id,s.vessel into strict spawn,target_vessel
      from public.corrupted_spots p
      cross join lateral private.resolve_spawn(p.id,wave_id) s
      join public.vessels v on v.id=s.vessel and not v.unlimited_copies
      where p.source_ref like 'qa:f5:%' and private.corrupted_spawn_tier(s.spawn_id)=elite_tier
        and (elite_tier<>0 or s.rarity='common')
      order by s.spawn_id limit 1;
    damage := (array[10,14,21])[elite_tier+1];
    select * into strict starting from public.corrupted_fight_start(spawn,north,east,10);
    select * into strict resumed from public.corrupted_fight_start(spawn,north,east,10);
    assert starting.fight_id=resumed.fight_id and starting.max_health=damage and resumed.health=damage;
    assert (select tier from private.corrupted_fights where id=starting.fight_id)=elite_tier;
    update private.corrupted_fights set started_at=clock_timestamp()-interval '35 seconds' where id=starting.fight_id;
    perform pg_temp.expect_raid_error(format('select public.corrupted_fight_finish(%L,''won'',%s,0,%L,%L,10)',
      starting.fight_id,damage-1,north,east),'not_enough_damage');
    select coalesce((select copies from public.owned_vessels where user_id=player and vessel=target_vessel),0)
      into prior_copies;
    receipt := public.corrupted_fight_finish(starting.fight_id,'won',damage,0,north,east,10);
    assert receipt->>'result'='won';
    assert (receipt->>'copies')::integer=prior_copies+base_copies*(1+elite_tier);
    assert public.corrupted_fight_finish(starting.fight_id,'won',damage,0,north,east,10)=receipt;
  end loop;

  assert not has_function_privilege('anon','public.landmark_finish(uuid,text,integer,integer,double precision,double precision,double precision,jsonb)','execute');
  assert not has_function_privilege('authenticated','private.corrupted_spawn_tier(text)','execute');
end $test$;

select 'PASS: raid validation and legacy settlement, stable spawn tiers, elite health, rewards and receipts' as result;
