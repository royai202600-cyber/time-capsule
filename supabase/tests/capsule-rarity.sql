-- Run after capsule-rarity-before.sql and the rarity migration, then roll back.
do $$
declare
  b capsule_rarity_before;
  source record;
  spot record;
  fight record;
  sample record;
  actor uuid := gen_random_uuid();
  lat float8;
  lng float8;
  preview jsonb;
  old_rule private.vessel_spawn_rules;
  action private.admin_actions;
  cutoff bigint := private.game_flat_spawn_first_wave();
  cfg private.game_config;
  eligible private.game_spawn_pool;
  hunt text;
  quest uuid;
  rule private.quest_rules;
  run_started timestamptz;
  spawn private.quest_spawns;
begin
  select * into strict b from capsule_rarity_before;
  assert cutoff=b.wave+1;
  lat := (b.fixture->>'lat')::float8;
  lng := (b.fixture->>'lng')::float8;
  assert not exists (
    select from capsule_rarity_releases original
    left join lateral private.resolve_spawn(split_part(original.spawn_id,':',1)::uuid,b.wave) now on true
    where (now.spawn_id,now.vessel,now.rarity,now.expires_at,private.corrupted_spawn_tier(now.spawn_id))
      is distinct from (original.spawn_id,original.vessel,original.rarity,original.expires_at,original.tier)
  ), 'current wave changed';
  assert exists (
    select from capsule_rarity_releases s
    cross join lateral private.resolve_spawn(split_part(s.spawn_id,':',1)::uuid,cutoff) next
    where next.spawn_id is not null and next.rarity='common'
  );

  perform set_config('request.jwt.claim.sub',b.player::text,true);
  select * into source from capsule_rarity_releases where tier=0 and rarity='rare' order by spawn_id limit 1;
  select * into strict fight from public.corrupted_fight_start(source.spawn_id,lat,lng,10);
  assert fight.max_health=14 and fight.health=9;
  update private.corrupted_fights set started_at=least(expires_at,clock_timestamp())-interval '30 seconds'
    where id=fight.fight_id;
  assert public.corrupted_fight_finish(fight.fight_id,'won',9,0,lat,lng,10)->>'vessel'=source.vessel;

  select * into strict action from private.admin_actions a where a.actor=b.player and a.action='spawn.rule';
  assert public.admin_undo(action.id)=action.before;
  select * into strict old_rule from private.vessel_spawn_rules where vessel='bubble-tea';
  assert to_jsonb(old_rule)=action.before;
  preview := public.admin_spawn_preview(jsonb_build_object('call','rule','args',jsonb_build_object(
    'p_vessel',old_rule.vessel,'p_rarity',action.after->>'rarity','p_habitat',old_rule.habitat,
    'p_start_hour',old_rule.local_start_hour,'p_end_hour',old_rule.local_end_hour,
    'p_md_start',old_rule.month_day_start,'p_md_end',old_rule.month_day_end)));
  assert jsonb_array_length(preview->'regions')>0 and not exists (
    select from jsonb_array_elements(preview->'regions') r where r->'before' is distinct from r->'after'
  );

  select * into strict cfg from private.game_config where singleton;
  cfg.spawn_chance:=1;
  cfg.rarity_common_weight:=1;
  cfg.rarity_uncommon_weight:=1;
  cfg.rarity_rare_weight:=1000;
  eligible:=private.game_spawn_pool(array[
    row('photo-strip','common',null,null,null,null,null)::private.vessel_spawn_rules,
    row('bubble-tea','uncommon','square',22,2,'12-21','01-07')::private.vessel_spawn_rules,
    row('bento','rare',null,null,null,null,null)::private.vessel_spawn_rules,
    row('excluded-habitat','rare','water',null,null,null,null)::private.vessel_spawn_rules,
    row('excluded-hour','rare',null,6,10,null,null)::private.vessel_spawn_rules,
    row('excluded-date','rare',null,null,null,'06-01','07-01')::private.vessel_spawn_rules
  ],'square','2026-12-23 01:30');
  assert (eligible.common,eligible.uncommon,eligible.rare)
    is not distinct from (array['photo-strip'],array['bubble-tea'],array['bento']);
  select count(*) total, count(distinct r.vessel) vessels, bool_and(r.rarity='common') common,
    min(r.n) min_hits,max(r.n) max_hits into sample
  from (
    select vessel,rarity,count(*) n
    from private.resolve_spawn_batch(array(select md5(i::text)::uuid from generate_series(1,1500) i),
      cutoff,b.ends_at+interval '5 minutes',cfg,eligible,(select secret from private.game_secret where singleton))
    group by vessel,rarity
  ) r;
  assert sample.total=3 and sample.vessels=3 and sample.common and sample.min_hits>370 and sample.max_hits<630;
  cfg.spawn_chance:=0;
  assert not exists (select from private.resolve_spawn_batch(array[gen_random_uuid()],cutoff,b.ends_at, cfg,
    eligible,(select secret from private.game_secret where singleton)));

  insert into auth.users(id,email) values(actor,'capsule-rarity-rollback-'||actor||'@example.invalid');
  insert into public.profiles(id,name) values(actor,'Capsule rarity rollback') on conflict do nothing;
  insert into public.player_game(user_id,wax_balls,gold_balls) values(actor,0,0);
  perform set_config('request.jwt.claim.sub',actor::text,true);
  for spot in select distinct on (tier) spawn_id,tier from capsule_rarity_releases
    order by tier,spawn_id loop
    select * into strict fight from public.corrupted_fight_start(spot.spawn_id,lat,lng,10);
    assert fight.health=case spot.tier when 1 then 14 when 2 then 21 else 10 end;
  end loop;
  assert (select count(distinct tier) from private.corrupted_fights where user_id=actor)=3;

  perform set_config('request.jwt.claim.sub',b.player::text,true);
  hunt:=public.private_hunt_create(jsonb_build_object('name','Capsule rarity rollback','route_mode','ordered',
    'leaderboard_visible',false,'starts_at',now()-interval '1 hour','ends_at',now()+interval '1 hour',
    'guide_mode','fixed','guide_lat',lat,'guide_lng',lng))->>'id';
  perform public.private_hunt_quest_save(hunt,jsonb_build_object('name','Catch','type','catch','ordinal',1,
    'points',10,'catch_count',1,'location_lat',lat,'location_lng',lng));
  select id into strict quest from public.private_hunt_quests where hunt_id=hunt;
  preview:=public.private_hunt_publish(hunt);
  perform set_config('request.jwt.claim.sub',actor::text,true);
  perform public.private_hunt_join_code(preview->>'join_code');
  perform public.private_hunt_start(hunt,lat,lng,10);
  select r.* into strict rule from public.private_hunt_quests q join private.quest_rules r on r.id=q.rule_id where q.id=quest;
  select started_at into strict run_started from public.private_hunt_members where hunt_id=hunt and user_id=actor;
  perform private.quest_start_spawns('private_hunt',quest,rule,run_started,1,now()+interval '10 minutes');
  update private.quest_spawns set rarity='rare' where quest_id=quest and user_id=actor returning * into strict spawn;
  assert exists (select 1 from jsonb_array_elements(public.game_nearby(lat,lng,10)->'spawns') s
    where s->>'spawn_id'='quest:'||spawn.id and s->>'vessel'=spawn.vessel and s->>'rarity'='common');
  select * into strict fight from public.corrupted_fight_start('quest:'||spawn.id,lat,lng,10);
  assert fight.health=10 and fight.max_health=10;
  assert (select rarity from private.quest_spawns where id=spawn.id)='rare';
end $$;

select 'Rarity cutover, uniform eligible vessels, health, in-flight finish, old quest markers and Activity Undo passed' as result;

do $$
declare
  b capsule_rarity_before;
  city private.game_regions;
  vessels text[] := array['photo-strip','bubble-tea','bento'];
  post public.public_capsule_spots;
  spin record;
  drops record;
  prior_copies jsonb;
begin
  select * into strict b from capsule_rarity_before;
  perform set_config('request.jwt.claim.sub',b.player::text,true);
  select * into strict city from private.game_regions r where id='taipei';
  delete from private.vessel_spawn_places where region_id in (city.id,city.parent_id);
  update private.vessel_spawn_rules set rarity='common' where vessel=any(vessels);
  insert into private.vessel_spawn_places(region_id,vessel)
    select city.id,v from unnest(vessels[1:2]) v;
  assert private.city_checks(city)->>'spawns'='false';
  insert into private.vessel_spawn_places(region_id,vessel) values(city.id,vessels[3]);
  assert private.city_checks(city)->>'spawns'='true';
  assert (select count(distinct r.rarity) from private.vessel_spawn_places p
    join private.vessel_spawn_rules r using(vessel) where p.region_id in (city.id,city.parent_id))=1;

  -- Pin this fixture to the wave currently used by Spin.
  perform private.stage_game_spawn((select w.starts_at from private.game_wave_at(now()) w));
  select count(*) as vessels, min(n) as min_hits,max(n) as max_hits into drops
  from (select vessel,count(*) n from (
    select private.waypost_rare_vessel(city.city) as vessel from generate_series(1,900)
  ) draws group by vessel) counts;
  assert drops.vessels=3 and drops.min_hits>200 and drops.max_hits<400;

  select * into strict post from public.public_capsule_spots
    where city_en=city.city and kind='common' and game_enabled order by id limit 1;
  update private.waypost_levels set items='[{"kind":"vessel","chance":100,"min":2,"max":2}]';
  insert into private.game_speed_allowlist(user_id) values(b.player) on conflict do nothing;
  select jsonb_object_agg(o.vessel,o.copies) into prior_copies from public.owned_vessels o where o.user_id=b.player;
  select * into strict spin from public.waypost_spin(post.id,post.lat,post.lng,10);
  assert spin.vessel_awarded=any(vessels) and spin.xp_gained>0;
  assert (select copies from public.owned_vessels where user_id=b.player and vessel=spin.vessel_awarded)
    = coalesce((prior_copies->>spin.vessel_awarded)::integer,0) + 2;
  assert spin.cooldown_end>now();
end $$;

select 'City checks and random Waypost vessel rewards passed with one old rarity' as result;
