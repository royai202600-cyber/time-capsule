-- Waves before the cutover must still resolve the same spawn, including during
-- the finish grace period. Wave numbers survive changes to the wave length.
do $$
declare first_wave bigint;
begin
  perform private.lock_game_edits();
  select wave + 1 into strict first_wave from private.game_wave_at(clock_timestamp());
  execute format(
    'create function private.game_flat_spawn_first_wave() returns bigint language sql immutable set search_path = '''' as %L',
    'select ' || first_wave || '::bigint');
end $$;

revoke all on function private.game_flat_spawn_first_wave() from public, anon, authenticated, service_role;

-- Eligibility remains in game_spawn_pool. The three lists are disjoint because
-- each vessel has one spawn rule. After the cutover each eligible vessel enters
-- the existing vessel choice once, and only the common tier can be returned.
create or replace function private.resolve_spawn_batch(p_spots uuid[], p_wave bigint, wave_end timestamptz,
  cfg private.game_config, pool private.game_spawn_pool, secret bytea)
returns table (spot uuid, spawn_id text, vessel text, rarity text, expires_at timestamptz)
language sql stable set search_path = '' as $$
  with wave_pool as materialized (
    select case when p_wave >= private.game_flat_spawn_first_wave()
      then row(pool.common || pool.uncommon || pool.rare, null, null)::private.game_spawn_pool
      else pool end as options
  ), seeds as materialized (
    select p.id, p.id::text || ':' || p_wave as seed from unnest(p_spots) p(id)
  ), shown as materialized (
    select s.*, case when p_wave < private.game_flat_spawn_first_wave()
      then private.game_roll(s.seed || ':rarity', secret) end as roll
    from seeds s where cfg.spawn_chance = 1 or private.game_roll(s.seed || ':show', secret) < cfg.spawn_chance
  ), choice as materialized (
    select s.*, case
      when s.roll is null then 'common'
      when s.roll < cfg.rarity_common_weight / w.total then 'common'
      when s.roll < (cfg.rarity_common_weight + cfg.rarity_uncommon_weight) / w.total then 'uncommon'
      else 'rare' end as tier
    from shown s cross join lateral (select
      (cfg.rarity_common_weight + cfg.rarity_uncommon_weight + cfg.rarity_rare_weight)::float8 as total) w
  ), eligible as materialized (
    select c.*, w.options, case when c.tier = 'rare' and (w.options).rare is not null then 'rare'
      when c.tier <> 'common' and (w.options).uncommon is not null then 'uncommon'
      when (w.options).common is not null then 'common'
      when (w.options).uncommon is not null then 'uncommon'
      when (w.options).rare is not null then 'rare' end as chosen
    from choice c cross join wave_pool w
  ), options as materialized (
    select e.*, case e.chosen when 'common' then (e.options).common
      when 'uncommon' then (e.options).uncommon else (e.options).rare end as vessels from eligible e
  )
  select o.id, o.seed, case when cardinality(o.vessels) = 1 then o.vessels[1] else (
    select v.id from unnest(o.vessels) v(id)
    order by pg_catalog.substr(extensions.hmac(pg_catalog.convert_to(o.seed || ':vessel:' || v.id, 'UTF8'),
      secret, 'sha256'), 1, 4), v.id limit 1
  ) end, o.chosen, wave_end
  from options o where o.vessels is not null;
$$;

-- Already issued quest spawns keep their id, vessel and expiry. Advertise
-- common odds to clients when they open one of these ordinary fights.
create or replace function private.quest_spawn_markers(p_lat double precision,p_lng double precision,p_radius double precision)
returns jsonb language sql stable set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'spawn_id','quest:'||s.id,'vessel',s.vessel,'rarity','common',
    'lat',s.location_lat,'lng',s.location_lng,'expires_at',s.expires_at,
    'attempts_left',cfg.max_attempts-coalesce(c.attempts,0),'already_caught',false,
    'quest_id',s.quest_id) order by s.quest_id,s.slot),'[]')
  from private.quest_spawns s cross join private.game_config cfg
  left join public.corrupted_catches c on c.user_id=s.user_id and c.spawn_id='quest:'||s.id
  where s.user_id=auth.uid() and cfg.singleton and private.quest_spawn_available(s)
    and public.distance_m(p_lat,p_lng,s.location_lat,s.location_lng)<=p_radius
    and coalesce(c.result,'pending')='pending' and coalesce(c.attempts,0)<cfg.max_attempts
$$;

create or replace function public.corrupted_fight_start(p_spawn text, p_lat double precision, p_lng double precision, p_accuracy double precision)
 RETURNS TABLE(fight_id uuid, health integer, max_health integer, expires_at timestamp with time zone, attempts_left integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  cfg private.game_config;
  target record;
  fight private.corrupted_fights;
  spawn_tier smallint;
begin
  perform private.track_position(p_lat,p_lng,p_accuracy);
  select * into strict cfg from private.game_config where singleton;
  select * into strict target from private.corrupted_target(p_spawn,p_lat,p_lng,cfg);
  delete from private.corrupted_fights f
    where f.user_id=auth.uid() and f.expires_at+interval '60 seconds'<=clock_timestamp();
  select * into fight from private.corrupted_fights where user_id=auth.uid() and spawn_id=p_spawn;
  if not found then
    spawn_tier := private.corrupted_spawn_tier(p_spawn);
    max_health := case spawn_tier when 1 then 14 when 2 then 21 else 10 end;
    insert into private.corrupted_fights(user_id,spawn_id,max_health,health,expires_at,tier)
      values(auth.uid(),p_spawn,max_health,max_health,target.expires_at,spawn_tier) returning * into fight;
  end if;
  fight_id := fight.id;
  health := fight.health;
  max_health := fight.max_health;
  expires_at := fight.expires_at+interval '60 seconds';
  attempts_left := target.attempts_left;
  return next;
end $function$;

-- Keep configured Spin odds, copy quantities and level items. Random vessel
-- items draw once from the distinct vessels assigned to the city.
create or replace function private.waypost_rare_vessel(p_city text)
returns text language sql volatile set search_path = '' as $$
  select r.vessel
  from private.game_wave_at(now()) w
  cross join lateral unnest(private.game_spawn_city_rules(private.game_spawn_at(w.starts_at), p_city)) r
  order by random() limit 1;
$$;

create or replace function private.city_checks (r private.game_regions)
  returns jsonb
  language sql
  stable
  set search_path = ''
  as $$
  select
    jsonb_build_object('border', coalesce(extensions.st_coveredby (r.border, extensions.st_buffer (c.outline, 0.000000001)), false), 'wayposts', (
        select
          count(*) >= 20 from public.public_capsule_spots w
        where
          w.city_en = r.city
          and w.kind = 'common'
          and w.status = 'live'), 'landmark', exists (
          select
          from public.public_capsule_spots w
          where
            w.city_en = r.city
            and w.kind = 'landmark'
            and w.status = 'live'
            and w.monument is not null
            and w.landmark_vessel is not null
            and w.landmark_stamp is not null), 'spawns', exists (
          select
          from public.corrupted_spots s
        where
          s.city = r.city
          and s.status = 'live')
      and (
        select
          count(distinct v.vessel) >= 3 from private.vessel_spawn_places p
        join private.vessel_spawn_rules v using (vessel)
      where
        p.region_id in (r.id, r.parent_id)), 'pool', (
        select
          count(*) filter (where type = 'question') >= 14
          and count(*) filter (where type = 'price') >= 14 from private.todays_hunt_pool (private.city_key (r.id))), 'calendar', (
          select
            count(*) = 42 from private.todays_hunt_schedule s
        where
          s.city = private.city_key (r.id)
          and s.hunt_date between (now() at time zone r.timezone)::date and (now() at time zone r.timezone)::date + 13))
  from
    private.game_map_coverage c
  where
    c.id = r.coverage_id
$$;
