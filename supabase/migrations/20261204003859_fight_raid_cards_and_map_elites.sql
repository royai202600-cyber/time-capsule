-- Held for F4/F5 review. Keep the old Landmark contract for flag-off and older clients.
alter table public.landmark_attempts add column raid_cards jsonb;

alter table private.corrupted_fights
  add column tier smallint not null default 0 check (tier between 0 and 2),
  drop constraint corrupted_fights_max_health_check,
  add constraint corrupted_fights_max_health_check check (max_health between 3 and 21);

-- Use the same keyed roll in the public spawn payload and the authoritative start.
-- A small fraction of ordinary candidates near a natural blue become yellow in dense waves.
create function private.corrupted_spawn_tier(p_spawn text)
returns smallint
language plpgsql stable set search_path = '' as $$
declare
  roll double precision;
  spot public.corrupted_spots;
  wave bigint;
  neighbors integer;
  natural_blue boolean;
begin
  if p_spawn is null or p_spawn like 'quest:%' then return 0; end if;
  roll := private.game_roll(p_spawn || ':elite');
  if roll < 0.025 then return 2; end if;
  if roll < 0.025 + 1.0 / 12 then return 1; end if;
  if roll >= 0.025 + 1.0 / 12 + 0.035 then return 0; end if;

  wave := split_part(p_spawn, ':', 2)::bigint;
  select * into spot from public.corrupted_spots where id = split_part(p_spawn, ':', 1)::uuid;
  if not found then return 0; end if;

  -- Count releases for the whole wave, so a pack does not change as other players catch it.
  select count(*), coalesce(bool_or(private.game_roll(r.spawn_id || ':elite') >= 0.025
      and private.game_roll(r.spawn_id || ':elite') < 0.025 + 1.0 / 12), false)
    into neighbors, natural_blue
  from public.corrupted_spots nearby
  cross join lateral private.resolve_spawn(nearby.id, wave) r
  where nearby.id <> spot.id and nearby.city = spot.city
    and nearby.hidden_at is null and nearby.source_ref not like 'qa:roy-taipei-game:%'
    and nearby.lat between spot.lat - 0.001 and spot.lat + 0.001
    and nearby.lng between spot.lng - 0.001 / cos(radians(spot.lat)) and spot.lng + 0.001 / cos(radians(spot.lat))
    and public.distance_m(spot.lat, spot.lng, nearby.lat, nearby.lng) between 28 and 85;

  if neighbors >= 3 and natural_blue then return 2; end if;
  return 0;
end $$;

revoke all on function private.corrupted_spawn_tier(text) from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.game_nearby(p_lat double precision, p_lng double precision, p_accuracy double precision)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare cfg private.game_config; result_spawns jsonb; result_wayposts jsonb; wave bigint; wave_start timestamptz; nearby_target integer; candidate jsonb; pass integer; spawn_candidates jsonb; attempt_spawns jsonb;
begin
  perform private.track_position(p_lat,p_lng,p_accuracy);
  select * into cfg from private.game_config where singleton;
  select w.wave, w.starts_at into wave, wave_start from private.game_wave_at(now()) w;
  nearby_target := ((private.game_spawn_at(wave_start)).config).nearby_spawn_target;
  -- Eligible positions are static public paths; releases are derived only for this request.
  select coalesce(jsonb_agg(jsonb_build_object(
      'spawn_id',s.spawn_id,'vessel',s.vessel,'rarity',s.rarity,
      'lat',p.lat,'lng',p.lng,'expires_at',s.expires_at,
      'attempts_left',greatest(0,cfg.max_attempts-coalesce(c.attempts,0)),
      'already_caught',coalesce(c.result='caught',false))),'[]'::jsonb) into spawn_candidates
    from public.corrupted_spots p
    cross join lateral private.resolve_spawn(p.id,wave) s
    left join public.corrupted_catches c on c.user_id=auth.uid() and c.spawn_id=s.spawn_id
    where p.lat between p_lat-cfg.action_radius_m/110000.0 and p_lat+cfg.action_radius_m/110000.0
      and p.lng between p_lng-cfg.action_radius_m/(110000.0*cos(radians(p_lat))) and p_lng+cfg.action_radius_m/(110000.0*cos(radians(p_lat)))
      and public.distance_m(p_lat,p_lng,p.lat,p.lng)<=cfg.action_radius_m
      and p.hidden_at is null
      and p.source_ref not like 'qa:roy-taipei-game:%'
      and s.expires_at>now()
;
  result_spawns := '[]'::jsonb;
  -- Stable wave-specific shuffles avoid a ring/grid. Retry spacing so one unlucky
  -- early pick does not unnecessarily reduce the count in a narrow public corridor.
  for pass in 0..7 loop
    attempt_spawns := '[]'::jsonb;
    for candidate in select value from jsonb_array_elements(spawn_candidates)
      order by case when pass=7 then (value->>'lat')::double precision
        else private.game_roll((value->>'spawn_id')||':nearby:'||pass) end,value->>'spawn_id'
    loop
      if exists(select 1 from jsonb_array_elements(attempt_spawns) chosen
        where public.distance_m((candidate->>'lat')::double precision,(candidate->>'lng')::double precision,
          (chosen->>'lat')::double precision,(chosen->>'lng')::double precision)<28) then continue;end if;
      attempt_spawns := attempt_spawns || jsonb_build_array(candidate);
      exit when jsonb_array_length(attempt_spawns)>=nearby_target;
    end loop;
    if jsonb_array_length(attempt_spawns)>jsonb_array_length(result_spawns) then result_spawns:=attempt_spawns;end if;
    exit when jsonb_array_length(result_spawns)>=nearby_target;
  end loop;
  -- Choose the wave's batch before hiding caught/exhausted releases.
  -- Removing one must leave a vacancy until the next wave, rather than refill it.
  select coalesce(jsonb_agg(value),'[]'::jsonb) into result_spawns
  from jsonb_array_elements(result_spawns)
  where not (value->>'already_caught')::boolean and (value->>'attempts_left')::integer>0;
  -- Use a conservative longitude bound at the poleward edge of the search.
  -- Shift the bound by a full turn for positions near the antimeridian.
  with bounds as (
    select 5000 / 110000.0 as lat_delta,
      case when abs(p_lat) + 5000 / 110000.0 >= 90 then 180
        else least(180, 5000 / (110000.0 * cos(radians(abs(p_lat) + 5000 / 110000.0))))
      end as lng_delta
  ), nearby as (
    select s.*, public.distance_m(p_lat,p_lng,s.lat,s.lng) as distance
    from public.public_capsule_spots s cross join bounds b
    where s.game_enabled and s.hidden_at is null
      and s.lat between p_lat-b.lat_delta and p_lat+b.lat_delta
      and (s.lng between p_lng-b.lng_delta and p_lng+b.lng_delta
        or s.lng between p_lng-b.lng_delta+360 and p_lng+b.lng_delta+360
        or s.lng between p_lng-b.lng_delta-360 and p_lng+b.lng_delta-360)
      and public.distance_m(p_lat,p_lng,s.lat,s.lng)<=5000
  ), shown as (
    select * from nearby where kind='landmark'
    union all
    (select * from nearby where kind='common' order by distance,id limit 200)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',s.id,'kind',s.kind,'name_zh',s.name_zh,'name_en',s.name_en,
    'city_zh',s.city_zh,'city_en',s.city_en,'place',s.place,
    'lat',s.lat,'lng',s.lng,'scene',s.scene,'photo',s.photo,
    'cooldown_end',case when s.kind='common'
      then (select max(spun_at)+make_interval(secs=>cfg.spin_cooldown_seconds)
        from public.waypost_spins x where x.user_id=auth.uid() and x.waypost_id=s.id)
      else null end)
    || case when s.kind = 'landmark'
      then jsonb_build_object('monument',s.monument,'vessel',s.landmark_vessel,'stamp',s.landmark_stamp)
      else '{}'::jsonb end
    order by s.distance,s.id),'[]'::jsonb) into result_wayposts
  from shown s;
  select coalesce(jsonb_agg(spawn.value || jsonb_build_object('tier',
    private.corrupted_spawn_tier(spawn.value->>'spawn_id')) order by spawn.position),'[]'::jsonb)
  into result_spawns
  from jsonb_array_elements(result_spawns || private.quest_spawn_markers(p_lat,p_lng,cfg.action_radius_m))
    with ordinality as spawn(value, position);
  return jsonb_build_object('spawns',result_spawns,'wayposts',result_wayposts);
end $function$;

CREATE OR REPLACE FUNCTION public.corrupted_fight_start(p_spawn text, p_lat double precision, p_lng double precision, p_accuracy double precision)
 RETURNS TABLE(fight_id uuid, health integer, max_health integer, expires_at timestamp with time zone, attempts_left integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  player public.player_game;
  cfg private.game_config;
  target record;
  fight private.corrupted_fights;
  spawn_tier smallint;
begin
  player := private.track_position(p_lat,p_lng,p_accuracy);
  select * into strict cfg from private.game_config where singleton;
  select * into strict target from private.corrupted_target(p_spawn,p_lat,p_lng,cfg);
  delete from private.corrupted_fights f
    where f.user_id=auth.uid() and f.expires_at+interval '60 seconds'<=clock_timestamp();
  select * into fight from private.corrupted_fights where user_id=auth.uid() and spawn_id=p_spawn;
  if not found then
    spawn_tier := private.corrupted_spawn_tier(p_spawn);
    max_health := case spawn_tier when 1 then 14 when 2 then 21
      else case target.rarity when 'common' then 10 when 'uncommon' then 12 else 14 end end;
    insert into private.corrupted_fights(user_id,spawn_id,max_health,health,expires_at,tier)
      values(auth.uid(),p_spawn,max_health,max_health,target.expires_at,spawn_tier) returning * into fight;
  end if;
  if player.wax_balls + 2::bigint * player.gold_balls < fight.health then
    raise exception 'no_balls';
  end if;
  fight_id := fight.id;
  health := fight.health;
  max_health := fight.max_health;
  expires_at := fight.expires_at+interval '60 seconds';
  attempts_left := target.attempts_left;
  return next;
end $function$;

CREATE OR REPLACE FUNCTION private.award_catch_copies(p_user uuid, p_vessel text, p_tier smallint)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  is_unlimited boolean;
  award integer;
  balance integer;
begin
  select v.unlimited_copies into strict is_unlimited from public.vessels v where v.id = p_vessel for share;
  if is_unlimited then
    insert into public.owned_vessels(user_id, vessel, copies)
      values (p_user, p_vessel, null) on conflict (user_id, vessel) do nothing;
    return null;
  end if;
  award := private.copies_per_catch(p_user) * (1 + p_tier);
  insert into public.owned_vessels as o(user_id, vessel, copies)
    values (p_user, p_vessel, award)
    on conflict (user_id, vessel) do update
      set copies = least(o.copies::bigint + excluded.copies, 2147483647)::integer
    returning o.copies into balance;
  return balance;
end $function$;

create or replace function private.award_catch_copies(p_user uuid, p_vessel text)
returns integer language sql set search_path = '' as $$
  select private.award_catch_copies(p_user, p_vessel, 0::smallint);
$$;

CREATE OR REPLACE FUNCTION private.finish_corrupted_try(p_spawn text, p_vessel text, p_spot_id uuid, p_quest private.quest_spawns, p_lat double precision, p_lng double precision, p_restored boolean, p_attempts_left integer, p_config private.game_config, p_tier smallint)
 RETURNS TABLE(copies integer, stars integer, is_new boolean, xp_gained integer)
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  insert into public.corrupted_catches(user_id,spawn_id,attempts,result,vessel,caught_at)
    values(auth.uid(),p_spawn,1,
      case when p_restored then 'caught' when p_attempts_left=0 then 'failed' else 'pending' end,
      p_vessel,case when p_restored then now() end)
    on conflict (user_id,spawn_id) do update
      set attempts=corrupted_catches.attempts+1, result=excluded.result, caught_at=excluded.caught_at;

  is_new := false;
  xp_gained := 0;
  if p_restored then
    is_new := not exists (select 1 from public.owned_vessels
      where user_id=auth.uid() and vessel=p_vessel);
    copies := private.award_catch_copies(auth.uid(),p_vessel,p_tier);
    stars := 1; -- Compatibility field for older apps.
    xp_gained := private.award_xp(auth.uid(),'catch',p_spawn,p_config.xp_catch);
    if is_new then
      xp_gained := xp_gained+private.award_xp(auth.uid(),'new_vessel',p_vessel,p_config.xp_new_vessel);
    end if;
    xp_gained := xp_gained+private.award_xp(auth.uid(),'first_catch_day',
      (now() at time zone 'UTC')::date::text,p_config.xp_first_daily_catch);
    begin
      if p_quest.id is not null then
        perform private.quest_record_catch(p_quest);
      else
        perform private.city_hunt_record_quest('restore',p_spot_id,p_lat,p_lng);
      end if;
    exception when others then
      raise warning 'hunt restore bookkeeping failed: %',sqlerrm;
    end;
  end if;
  return next;
end $function$;

-- The old throw RPC retains its regular reward and the existing hunt bookkeeping.
create or replace function private.finish_corrupted_try(
  p_spawn text, p_vessel text, p_spot_id uuid, p_quest private.quest_spawns,
  p_lat double precision, p_lng double precision, p_restored boolean,
  p_attempts_left integer, p_config private.game_config
)
returns table(copies integer, stars integer, is_new boolean, xp_gained integer)
language sql set search_path = '' as $$
  select * from private.finish_corrupted_try(p_spawn, p_vessel, p_spot_id, p_quest,
    p_lat, p_lng, p_restored, p_attempts_left, p_config, 0::smallint);
$$;

revoke all on function private.award_catch_copies(uuid,text,smallint),
  private.finish_corrupted_try(text,text,uuid,private.quest_spawns,double precision,double precision,boolean,integer,private.game_config,smallint)
  from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.corrupted_fight_finish(p_fight uuid, p_result text, p_wax_used integer, p_gold_used integer, p_lat double precision, p_lng double precision, p_accuracy double precision)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  player public.player_game;
  cfg private.game_config;
  target record;
  fight private.corrupted_fights;
  reward record;
  response jsonb;
begin
  response := private.fight_finish_receipt('corrupted',p_fight);
  if response is not null then return response; end if;

  select * into fight from private.corrupted_fights where id=p_fight and user_id=auth.uid() for update;
  if not found or fight.started_at>=fight.expires_at
     or fight.expires_at+interval '60 seconds'<=clock_timestamp()
    then raise exception 'expired'; end if;
  player := private.track_position(p_lat,p_lng,p_accuracy);
  select * into strict cfg from private.game_config where singleton;
  select * into strict target from private.corrupted_target(fight.spawn_id,p_lat,p_lng,cfg,fight.started_at);
  player := private.spend_fight_balls(p_result,p_wax_used,p_gold_used,fight.health,fight.started_at,player);
  select * into strict reward from private.finish_corrupted_try(fight.spawn_id,target.vessel,target.spot_id,target.quest_spawn,
    p_lat,p_lng,p_result='won',target.attempts_left-1,cfg,fight.tier);
  response := jsonb_build_object('result',p_result,'vessel',target.vessel,
    'copies',reward.copies,'stars',reward.stars,'is_new',reward.is_new,'xp_gained',reward.xp_gained,
    'wax_balls',player.wax_balls,'gold_balls',player.gold_balls,'attempts_left',target.attempts_left-1);
  delete from private.corrupted_fights where id=p_fight;
  insert into private.fight_finish_receipts values('corrupted',p_fight,auth.uid(),response);
  return response;
end $function$;

CREATE OR REPLACE FUNCTION public.landmark_finish(p_fight uuid, p_result text, p_wax_used integer, p_gold_used integer, p_lat double precision, p_lng double precision, p_accuracy double precision, p_cards jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  response jsonb;
  player public.player_game;
  cfg private.game_config;
  attempt public.landmark_attempts;
  post public.public_capsule_spots;
  target record;
  reward text;
  is_new boolean := false;
  xp_gained integer := 0;
  stars integer := 0;
  picks integer;
  hard integer;
  required_damage integer;
  damage_cap bigint;
begin
  response := private.fight_finish_receipt('landmark',p_fight);
  if response is not null then return response; end if;

  player := private.track_position(p_lat,p_lng,p_accuracy);
  select * into strict cfg from private.game_config where singleton;
  select * into strict target from private.active_landmark_attempt(p_fight,p_lat,p_lng,cfg);
  attempt := target.attempt;
  post := target.waypost;
  required_damage := attempt.cracks_left;
  if p_cards is not null then
    if jsonb_typeof(p_cards) <> 'object' then raise exception 'bad_cards'; end if;
    if exists (
      select 1 from jsonb_each(p_cards)
      where key not in ('homing','frequent','hard','restore','shield')
        or jsonb_typeof(value) <> 'number' or value::text not in ('1','2')
    ) then raise exception 'bad_cards'; end if;
    select coalesce(sum(value::int),0) into picks from jsonb_each_text(p_cards);
    if picks > 2 then raise exception 'bad_cards'; end if;

    hard := coalesce((p_cards->>'hard')::integer,0);
    -- Each spent ball can produce at most three hits. Use the supplied ball types
    -- and the claimed Hard Hit level to bound damage, even when the actual gates differ.
    damage_cap := 3 * (p_wax_used::bigint * (1 + hard) + p_gold_used::bigint * (2 + hard));
    if picks > 0 and damage_cap < attempt.cracks_left - (attempt.max_health * (3 - picks) / 3) then
      raise exception 'bad_cards';
    end if;
    if p_result = 'won' and damage_cap < required_damage then raise exception 'not_enough_damage'; end if;
    required_damage := 1;
  end if;
  player := private.spend_fight_balls(p_result,p_wax_used,p_gold_used,required_damage,attempt.started_at,player);
  if p_cards is not null then
    update public.landmark_attempts set raid_cards = p_cards where id = p_fight;
  end if;
  if p_result='won' then
    update public.landmark_attempts set cracks_left=0,won_at=clock_timestamp() where id=p_fight;
    reward := post.landmark_vessel;
    select a.is_new, a.stars, a.xp_gained into is_new, stars, xp_gained
    from private.award_landmark_win(post,cfg.xp_landmark) a;
    begin
      perform private.city_hunt_record_quest('landmark',post.id,p_lat,p_lng);
    exception when others then
      raise warning 'hunt landmark bookkeeping failed: %',sqlerrm;
    end;
  else
    update public.landmark_attempts set expires_at=least(expires_at,clock_timestamp()) where id=p_fight;
  end if;
  response := jsonb_build_object('result',p_result,'vessel',reward,'copies',null,
    'stars',stars,'is_new',is_new,'xp_gained',xp_gained,
    'wax_balls',player.wax_balls,'gold_balls',player.gold_balls,'attempts_left',0);
  insert into private.fight_finish_receipts values('landmark',p_fight,auth.uid(),response);
  return response;
end $function$;

revoke all on function public.landmark_finish(uuid,text,integer,integer,double precision,double precision,double precision,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.landmark_finish(uuid,text,integer,integer,double precision,double precision,double precision,jsonb)
  to authenticated;

-- Calls without p_cards continue to use the full legacy damage floor.
create or replace function public.landmark_finish(
  p_fight uuid, p_result text, p_wax_used integer, p_gold_used integer,
  p_lat double precision, p_lng double precision, p_accuracy double precision
)
returns jsonb language sql security definer set search_path = '' as $$
  select public.landmark_finish(p_fight, p_result, p_wax_used, p_gold_used, p_lat, p_lng, p_accuracy, null::jsonb);
$$;

notify pgrst, 'reload schema';
