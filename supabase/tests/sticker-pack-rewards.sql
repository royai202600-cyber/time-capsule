-- Use the two held migrations and sticker-pack-reward-fixtures.sql in one
-- isolated transaction. The outer caller rolls back the fixture data and DDL.
do $test$
declare
  old_player uuid := gen_random_uuid();
  player uuid := gen_random_uuid();
  before jsonb;
  legacy jsonb;
  fixture jsonb;
  result jsonb;
  award jsonb;
  retry jsonb;
  wallet jsonb;
  coins integer;
  north double precision;
  east double precision;
  new_fight uuid;
  legacy_hitter uuid := gen_random_uuid();
  hit record;
begin
  insert into auth.users(id,email)
  select u, 'tc286-'||u||'@example.invalid' from unnest(array[old_player, player, legacy_hitter]) u;
  insert into public.profiles(id,name)
  select u, 'Pack reward test' from unnest(array[old_player, player, legacy_hitter]) u on conflict do nothing;

  legacy := pg_temp.tc286_fixture(old_player);
  fixture := pg_temp.tc286_fixture(player);
  perform set_config('request.jwt.claim.sub',old_player::text,true);
  north := (legacy->>'lat')::float8; east := (legacy->>'lng')::float8;
  result := public.landmark_finish((legacy->>'fight')::uuid,'won',3,0,north,east,8);
  assert result->'pack' = 'null'::jsonb and result->>'vessel' = legacy->>'vessel';
  result := public.city_hunt_finish(legacy->>'city',north,east,8);
  assert result->'pack' = 'null'::jsonb and result->>'gold_gained' = '4' and result->>'xp_gained' = '71';
  assert public.private_hunt_collect_reward(legacy->>'inside')->'pack' = 'null'::jsonb;
  perform public.open_capsule((legacy->>'letter')::uuid,
    (legacy->>'letter_lat')::float8,(legacy->>'letter_lng')::float8,8);
  select jsonb_agg(p order by p.place,p.how_earned) into before from public.my_passport() p;
  assert jsonb_array_length(before) = 4;
  assert not exists (select 1 from private.sticker_reward_claims where user_id=old_player);

  update private.stickers_config set enabled = true where singleton;
  -- Older earned stamps still block a second original reward after activation.
  insert into public.landmark_attempts(user_id,waypost_id,cracks_left,max_health,started_at,expires_at)
  values (old_player,(legacy->>'landmark')::uuid,3,20,now()-interval '10 seconds',now()+interval '2 minutes')
  returning id into new_fight;
  result := public.landmark_finish(new_fight,'won',3,0,north,east,8);
  assert result->'pack' = 'null'::jsonb and result->>'stars' = '2';
  update public.city_hunt_quest_progress set finished_at=null where hunt_id=legacy->>'city' and user_id=old_player;
  result := public.city_hunt_finish(legacy->>'city',north,east,8);
  assert result->'pack' = 'null'::jsonb and result->>'gold_gained' = '0' and result->>'xp_gained' = '0';
  assert public.private_hunt_collect_reward(legacy->>'inside')->'pack' = 'null'::jsonb;
  assert (select jsonb_agg(p order by p.place,p.how_earned) from public.my_passport() p) = before;

  perform set_config('request.jwt.claim.sub',player::text,true);
  north := (fixture->>'lat')::float8; east := (fixture->>'lng')::float8;
  award := public.landmark_finish((fixture->>'fight')::uuid,'won',3,0,north,east,8,'{}');
  assert award->>'result' = 'won' and award->>'vessel' = fixture->>'vessel' and award->>'wax_balls' = '57';
  assert (award->>'xp_gained')::integer = (select xp_landmark from private.game_config where singleton);
  assert (select landmark_copies from public.owned_vessels where user_id=player and vessel=fixture->>'vessel') = 1;
  coins := 73 + (select coins_landmark from private.stickers_config where singleton);
  assert jsonb_array_length(award#>'{pack,stickers}') = 3 and (award#>>'{pack,gold_coins}')::integer = coins;
  assert not exists (select 1 from jsonb_array_elements(award#>'{pack,stickers}') s
    where s->>'series' is distinct from '2');
  retry := public.landmark_finish((fixture->>'fight')::uuid,'won',3,0,north,east,8,'{}');
  assert retry - 'pack' = award - 'pack' and retry->'pack' = 'null'::jsonb;
  insert into public.landmark_attempts(user_id,waypost_id,cracks_left,max_health,started_at,expires_at)
  values (player,(fixture->>'landmark')::uuid,3,20,now()-interval '10 seconds',now()+interval '2 minutes')
  returning id into new_fight;
  result := public.landmark_finish(new_fight,'won',3,0,north,east,8);
  assert result->'pack' = 'null'::jsonb and result->>'stars' = '2';

  result := public.city_hunt_finish(fixture->>'city',north,east,8);
  assert result->>'xp_gained' = '71' and result->>'gold_gained' = '4';
  assert jsonb_array_length(result#>'{pack,stickers}') = 3 and (result#>>'{pack,gold_coins}')::integer = coins;
  assert not exists (select 1 from jsonb_array_elements(result#>'{pack,stickers}') s
    where s->>'series' is distinct from '2');
  retry := public.city_hunt_finish(fixture->>'city',north,east,8);
  assert retry->'pack' = 'null'::jsonb and retry->>'xp_gained' = '0' and retry->>'gold_gained' = '0';
  assert (select gold_balls=9 and wax_balls=54 from public.player_game where user_id=player);

  result := public.private_hunt_collect_reward(fixture->>'inside');
  assert result->>'reward_collected_at' is not null;
  assert jsonb_array_length(result#>'{pack,stickers}') = 3 and (result#>>'{pack,gold_coins}')::integer = coins;
  assert not exists (select 1 from jsonb_array_elements(result#>'{pack,stickers}') s
    where s->>'series' is distinct from '2');
  assert public.private_hunt_collect_reward(fixture->>'inside')->'pack' = 'null'::jsonb;
  result := public.private_hunt_collect_reward(fixture->>'outside',north,east,8);
  assert result->>'reward_collected_at' is not null and result->'pack' = 'null'::jsonb;

  perform public.open_capsule((fixture->>'letter')::uuid,
    (fixture->>'letter_lat')::float8,(fixture->>'letter_lng')::float8,8);
  wallet := public.sticker_wallet();
  assert (wallet->>'gold_coins')::integer = coins;
  assert (select sum((s->>'copies')::integer) from jsonb_array_elements(wallet->'owned') s) = 9;
  assert not exists (select 1 from jsonb_array_elements(wallet->'owned') s
    where s->>'series' is distinct from '2');
  assert (select count(*) from private.sticker_reward_claims where user_id=player) = 4;
  assert not exists (select 1 from public.my_passport());
  assert not exists (select 1 from private.landmark_passport_stamps where user_id=player);
  assert not exists (select 1 from public.city_hunt_passport_stamps where user_id=player);
  assert not exists (select 1 from public.passport_stamps where user_id=player);

  -- The older throw-by-throw Landmark endpoint also returns its first pack.
  fixture := pg_temp.tc286_fixture(legacy_hitter);
  perform set_config('request.jwt.claim.sub',legacy_hitter::text,true);
  update public.landmark_attempts set cracks_left=1 where id=(fixture->>'fight')::uuid;
  select * into strict hit from public.landmark_hit((fixture->>'fight')::uuid,
    (fixture->>'lat')::float8,(fixture->>'lng')::float8,8,'wax',1.0);
  assert hit.result='won' and jsonb_array_length(hit.pack->'stickers')=3;
  assert not exists (select 1 from jsonb_array_elements(hit.pack->'stickers') s
    where s->>'series' is distinct from '2');
  assert not exists (select 1 from public.my_passport());
  assert not has_function_privilege('authenticated','private.claim_sticker_reward(text,text)','EXECUTE');
  assert not has_table_privilege('authenticated','private.sticker_reward_claims','INSERT');
end;
$test$;
select 'PASS Landmark, City Hunt and private hunt pack and Passport rollbacks' as result;
