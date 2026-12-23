-- Run after dodge-fight-fixtures.sql, before the rarity migration, in one transaction.
create temp table capsule_rarity_before on commit drop as
select pg_temp.dodge_fixture() fixture, w.wave, w.ends_at, gen_random_uuid() player
from private.game_wave_at(now()) w;

do $$
begin
  if (select ends_at from capsule_rarity_before) <= clock_timestamp() + interval '5 seconds' then
    raise exception 'capsule rarity test needs five seconds in the current wave';
  end if;
end $$;

-- Ensure all three combat tiers are represented independently of the fixture rolls.
insert into public.corrupted_spots(city,timezone,lat,lng,habitat,source_ref)
select 'Taipei','Asia/Taipei',(fixture->>'lat')::float8,(fixture->>'lng')::float8,'square',
  'qa:df1:rarity:'||gen_random_uuid()
from capsule_rarity_before cross join generate_series(1,300);

create temp table capsule_rarity_releases on commit drop as
select s.*, private.corrupted_spawn_tier(s.spawn_id) tier
from capsule_rarity_before b cross join public.corrupted_spots p
cross join lateral private.resolve_spawn(p.id,b.wave) s
where p.source_ref like 'qa:df1:%';

do $$
declare
  b capsule_rarity_before;
  s record;
  old_rule private.vessel_spawn_rules;
  initial_fight record;
begin
  select * into strict b from capsule_rarity_before;
  insert into auth.users(id,email) values(b.player,'capsule-rarity-rollback-'||b.player||'@example.invalid');
  insert into public.profiles(id,name,can_create_hunts) values(b.player,'Capsule rarity rollback',true)
    on conflict(id) do update set can_create_hunts=true;
  insert into private.admin_members(user_id,role) values(b.player,'owner');
  insert into public.player_game(user_id,wax_balls,gold_balls) values(b.player,0,0);
  perform set_config('request.jwt.claim.sub',b.player::text,true);
  select * into s from capsule_rarity_releases where tier=0 and rarity='rare' order by spawn_id limit 1;
  select * into strict initial_fight from public.corrupted_fight_start(s.spawn_id,
    (b.fixture->>'lat')::float8,(b.fixture->>'lng')::float8,10);
  assert initial_fight.health=14;
  update private.corrupted_fights set health=9 where id=initial_fight.fight_id;

  select * into strict old_rule from private.vessel_spawn_rules where vessel='bubble-tea';
  perform public.admin_spawn_rule_set(old_rule.vessel,case when old_rule.rarity='common' then 'rare' else 'common' end,
    old_rule.habitat,old_rule.local_start_hour,old_rule.local_end_hour,old_rule.month_day_start,old_rule.month_day_end,
    'Capsule rarity rollback');
end $$;
