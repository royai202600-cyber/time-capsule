-- #286: Switch Passport rewards to opened packs of the newest sticker series.
-- The existing STICKERS_BACKEND setting remains off.
begin;

-- History is required where a Landmark or City Hunt previously used a stamp
-- to record its first claim. Private-hunt claims also record which membership
-- rewards use stickers so my_passport only shows historical stamp claims.
create table private.sticker_reward_claims (
  user_id uuid not null references public.profiles(id) on delete cascade,
  source text not null check (source in ('landmark', 'city_hunt', 'private_hunt')),
  reference text not null,
  primary key (user_id, source, reference)
);
alter table private.sticker_reward_claims enable row level security;
revoke all on private.sticker_reward_claims from public, anon, authenticated, service_role;

create function private.sticker_rewards_enabled()
returns boolean language sql stable set search_path = '' as $$
  select enabled from private.stickers_config where singleton;
$$;

create function private.claim_sticker_reward(p_source text, p_reference text)
returns boolean language plpgsql set search_path = '' as $$
begin
  insert into private.sticker_reward_claims (user_id, source, reference)
    values (auth.uid(), p_source, p_reference) on conflict do nothing;
  return found;
end;
$$;

-- Reward eligibility still follows the source city's visibility. The pack
-- itself is a series pack and draws from all of its visible cities.
create function private.open_latest_sticker_pack(p_user uuid, p_source_city text)
returns jsonb language sql set search_path = '' as $$
  select case when private.sticker_city_visible(p_source_city)
    then private.open_sticker_pack(p_user, (select max(series) from private.sticker_packs)) end;
$$;

revoke all on function private.sticker_rewards_enabled(), private.claim_sticker_reward(text, text),
  private.open_latest_sticker_pack(uuid, text)
  from public, anon, authenticated, service_role;

-- Both Landmark fight entry points return the additional pack field.
drop function public.landmark_hit(uuid, double precision, double precision, double precision, text, double precision);
drop function private.award_landmark_win(public.public_capsule_spots, integer);

CREATE OR REPLACE FUNCTION private.award_landmark_win(p_post public.public_capsule_spots, p_xp integer)
 RETURNS TABLE(is_new boolean, stars integer, xp_gained integer, pack jsonb)
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  reward text := p_post.landmark_vessel;
  legacy_place text := p_post.place;
  won_copies integer;
  city_id text;
begin
  is_new := not exists (select from public.owned_vessels o where o.user_id = auth.uid() and o.vessel = reward);
  insert into public.owned_vessels as o (user_id, vessel, copies, landmark_copies)
    values (auth.uid(), reward, null, 1)
    on conflict on constraint owned_vessels_pkey do update
      set landmark_copies = greatest(1, o.landmark_copies) + 1
    returning landmark_copies into won_copies;
  stars := least(won_copies, 5);

  xp_gained := private.award_xp(auth.uid(), 'landmark_win', coalesce(legacy_place, p_post.id::text), p_xp);
  if private.sticker_rewards_enabled() then
    if not exists (select 1 from private.landmark_passport_stamps
        where user_id = auth.uid() and waypost_id = p_post.id)
      and not exists (select 1 from public.passport_stamps
        where user_id = auth.uid() and place = legacy_place and how_earned = 'landmark')
      and private.claim_sticker_reward('landmark', p_post.id::text)
    then
      select private.city_key(r.id) into city_id from private.game_regions r where r.name_en = p_post.city_en;
      pack := private.open_latest_sticker_pack(auth.uid(), city_id);
    end if;
  elsif not exists (select 1 from private.sticker_reward_claims
    where user_id = auth.uid() and source = 'landmark' and reference = p_post.id::text)
  then
    if legacy_place is not null then
      insert into public.passport_stamps(user_id, place, first_at, how_earned)
        values (auth.uid(), legacy_place, now(), 'landmark') on conflict (user_id, place) do nothing;
    end if;
    insert into private.landmark_passport_stamps(user_id, waypost_id, stamp, first_at)
      values (auth.uid(), p_post.id, p_post.landmark_stamp,
        coalesce((select s.first_at from public.passport_stamps s
          where s.user_id = auth.uid() and s.place = legacy_place), now()))
      on conflict (user_id, waypost_id) do nothing;
  end if;
  return next;
end;
$function$;

CREATE OR REPLACE FUNCTION public.landmark_finish(p_fight uuid, p_result text, p_wax_used integer, p_gold_used integer, p_lat double precision, p_lng double precision, p_accuracy double precision, p_cards jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  response jsonb;
  pack jsonb;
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
  if response is not null then return response || jsonb_build_object('pack', null); end if;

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
    select a.is_new, a.stars, a.xp_gained, a.pack into is_new, stars, xp_gained, pack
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
    'wax_balls',player.wax_balls,'gold_balls',player.gold_balls,'attempts_left',0,'pack',pack);
  insert into private.fight_finish_receipts values('landmark',p_fight,auth.uid(),response);
  return response;
end $function$;

CREATE OR REPLACE FUNCTION public.landmark_hit(p_attempt uuid, p_lat double precision, p_lng double precision, p_accuracy double precision, p_ball text, p_ring double precision)
 RETURNS TABLE(result text, cracks integer, expires_at timestamp with time zone, vessel text, copies integer, stars integer, is_new boolean, xp_gained integer, wax_balls integer, gold_balls integer, pack jsonb)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare pg public.player_game; cfg private.game_config; active public.landmark_attempts;
  post public.public_capsule_spots; damage integer;
begin
  if p_ball is null or p_ball not in ('wax','gold') or p_ring is null
    or p_ring::text in ('NaN','Infinity','-Infinity')
    then raise exception 'rejected'; end if;
  pg:=private.track_position(p_lat,p_lng,p_accuracy);
  select * into cfg from private.game_config where singleton;
  select * into active from public.landmark_attempts
    where id=p_attempt and user_id=auth.uid() for update;
  if active.id is null or active.expires_at<=now() or active.won_at is not null
    then raise exception 'expired'; end if;
  select * into post from public.public_capsule_spots
    where id=active.waypost_id and game_enabled and kind='landmark';
  if post.id is null or public.distance_m(p_lat,p_lng,post.lat,post.lng)>cfg.action_radius_m
    then raise exception 'too_far'; end if;
  if (p_ball='wax' and pg.wax_balls<1) or (p_ball='gold' and pg.gold_balls<1)
    then raise exception 'no_balls'; end if;
  update public.player_game set
    wax_balls=public.player_game.wax_balls-case when p_ball='wax' then 1 else 0 end,
    gold_balls=public.player_game.gold_balls-case when p_ball='gold' then 1 else 0 end
    where user_id=auth.uid() returning * into pg;
  damage:=case when p_ball='gold' or
    least(1.0,greatest(0.0,p_ring))>=cfg.landmark_strong_ring
    then cfg.landmark_strong_damage else cfg.landmark_normal_damage end;
  update public.landmark_attempts
    set cracks_left=greatest(0,cracks_left-damage),
      won_at=case when cracks_left<=damage then now() else null end
    where id=p_attempt returning cracks_left,public.landmark_attempts.expires_at
      into cracks,expires_at;
  result:='hit'; vessel:=null; copies:=null; stars:=null; is_new:=false; xp_gained:=0;
  if cracks=0 then
    vessel := post.landmark_vessel;
    select a.is_new, a.stars, a.xp_gained, a.pack into is_new, stars, xp_gained, pack
    from private.award_landmark_win(post,cfg.xp_landmark) a;
    result:='won';
    begin
      perform private.city_hunt_record_quest('landmark',post.id,p_lat,p_lng);
    exception when others then
      raise warning 'hunt landmark bookkeeping failed: %',sqlerrm;
    end;
  end if;
  wax_balls:=pg.wax_balls; gold_balls:=pg.gold_balls;
  return next;
end $function$;

CREATE OR REPLACE FUNCTION public.city_hunt_finish(p_hunt text, p_lat double precision, p_lng double precision, p_accuracy double precision)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h public.hunts; p public.city_hunt_quest_progress; cfg private.game_config;
  required_spin integer; required_restore integer; required_landmark integer;
  paid integer := 0; gold integer := 0; first_finish boolean;
  stickers_enabled boolean := private.sticker_rewards_enabled();
  pack jsonb;
  city_id text;
  today date;
  snapshot private.city_hunt_run_settings;
  finished timestamptz;
  elapsed integer;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into h from public.hunts where id=p_hunt and private.city_hunt_visible(hunts,auth.uid()) for share;
  if h.id is null or now()<h.starts_at or now()>=h.ends_at then raise exception 'hunt closed'; end if;
  if not exists (select 1 from public.city_hunt_quest_progress where hunt_id=h.id and user_id=auth.uid())
    then raise exception 'check in first'; end if;
  perform private.track_position(p_lat,p_lng,p_accuracy);
  select * into p from public.city_hunt_quest_progress where hunt_id=h.id and user_id=auth.uid() for update;
  snapshot := private.city_hunt_run(p);
  h := private.city_hunt_run_hunt(h,snapshot);
  today:=private.city_hunt_local_day(h,now());
  if p.checked_in_at is null
    or (h.reset_timezone is not null and (p.finished_at is null or h.time_limit_min is not null)
      and private.city_hunt_local_day(h,p.checked_in_at)<today) then raise exception 'check in first'; end if;
  if p.finished_at is not null then
    if not stickers_enabled then raise exception 'already finished'; end if;
    return jsonb_build_object('hunt',private.city_hunt_object(h.id,auth.uid()),
      'xp_gained',0,'gold_gained',0,'state','finished','pack',null);
  end if;
  if h.time_limit_min is not null and now()>=private.city_hunt_run_end(h,p.checked_in_at)
    then raise exception 'time_up' using hint = 'time_up'; end if;
  select max(goal) filter (where quest_type='spin'),max(goal) filter (where quest_type='restore'),
    max(goal) filter (where quest_type='landmark') into required_spin,required_restore,required_landmark
    from public.city_hunt_quests where hunt_id=h.id;
  if snapshot.located_only or p.located_run_at=p.checked_in_at then
    if exists (select 1 from private.city_hunt_located_quests q
      where q.quest_id = any(snapshot.quest_ids) and not private.city_quest_done(q,p))
    then raise exception 'hunt incomplete'; end if;
  elsif required_spin is null or required_restore is null or required_landmark is null
    or p.spin_count<required_spin or p.restore_count<required_restore
    or p.landmark_count<required_landmark then raise exception 'hunt incomplete'; end if;
  select * into cfg from private.game_config where singleton;
  if public.distance_m(p_lat,p_lng,h.keeper_lat,h.keeper_lng)>cfg.action_radius_m
    then raise exception 'too_far'; end if;

  finished := clock_timestamp();
  elapsed := floor(extract(epoch from finished-p.checked_in_at))::integer;
  if h.time_limit_min is not null then
    insert into public.city_hunt_runs(hunt_id,user_id,day,started_at,finished_at,duration_s)
      values(h.id,auth.uid(),today,p.checked_in_at,finished,elapsed)
      on conflict (hunt_id,user_id,day) do nothing;
  end if;
  if snapshot.public_run then
    insert into private.city_hunt_funnel_events(hunt_id,user_id,event,event_at,duration_s)
    values(h.id,auth.uid(),'finished',finished,elapsed);
    -- Legacy clients can finish using counters without attempting any located pins.
    insert into private.city_hunt_funnel_events(hunt_id,user_id,event,event_at)
    select h.id,auth.uid(),coalesce(q.lineage_id,q.quest_id)::text,p.checked_in_at
    from private.city_hunt_located_quests q
    where q.quest_id = any(snapshot.quest_ids) and private.city_quest_done(q,p)
    on conflict do nothing;
  end if;
  update public.city_hunt_quest_progress set finished_at=finished
    where hunt_id=h.id and user_id=auth.uid();

  first_finish := false;
  if stickers_enabled then
    if not exists (select 1 from public.city_hunt_passport_stamps where hunt_id = h.id and user_id = auth.uid()) then
      first_finish := private.claim_sticker_reward('city_hunt', h.id);
    end if;
  elsif not exists (select 1 from private.sticker_reward_claims
    where user_id = auth.uid() and source = 'city_hunt' and reference = h.id)
  then
    insert into public.city_hunt_passport_stamps(hunt_id,user_id,first_at)
      values(h.id,auth.uid(),finished) on conflict do nothing;
    first_finish := found;
  end if;
  if first_finish then
    paid:=private.award_xp(auth.uid(),'hunt',h.id,h.reward_xp);
    gold:=h.reward_gold;
    update public.player_game set gold_balls=gold_balls+gold where user_id=auth.uid();
    if stickers_enabled then
      select private.city_key(r.id) into city_id from private.game_regions r where r.name_en = h.city_en;
      pack := private.open_latest_sticker_pack(auth.uid(), city_id);
    end if;
  elsif h.time_limit_min is not null and h.repeat_xp>0 then
    paid:=private.award_xp(auth.uid(),'hunt_repeat',h.id||':'||today::text,h.repeat_xp);
  end if;
  return jsonb_build_object('hunt',private.city_hunt_object(h.id,auth.uid()),
    'xp_gained',paid,'gold_gained',gold,'state','finished','pack',pack);
end $function$;

CREATE OR REPLACE FUNCTION public.private_hunt_collect_reward(p_hunt text, p_lat double precision DEFAULT NULL::double precision, p_lng double precision DEFAULT NULL::double precision, p_accuracy double precision DEFAULT NULL::double precision)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h public.hunts; m public.private_hunt_members;
  pack jsonb; area jsonb; city_id text;
begin
 if auth.uid() is null then raise exception 'not_allowed'; end if;
 select * into h from public.hunts where id=p_hunt and kind='private' and hidden_at is null for share;
 if not found then raise exception 'not_joined'; end if;
 select * into m from public.private_hunt_members where hunt_id=h.id and user_id=auth.uid() for update;
 if not found then raise exception 'not_joined'; end if;
 if m.finished_at is null then raise exception 'not_finished'; end if;
 if m.reward_collected_at is null then
  -- After the scheduled end or early close, finished players may claim anywhere.
  if clock_timestamp()<h.ends_at and h.status<>'closed'
     and not private.private_hunt_at_guide(h,p_lat,p_lng,p_accuracy) then raise exception 'too_far'; end if;
  update public.private_hunt_members set reward_collected_at=clock_timestamp() where hunt_id=h.id and user_id=m.user_id returning * into m;
  if private.sticker_rewards_enabled() and private.claim_sticker_reward('private_hunt', h.id) then
    area := private.private_hunt_area(h.id);
    select private.city_key(r.id) into city_id from private.game_regions r
    where private.sticker_city_visible(private.city_key(r.id))
      and private.admin_inside_border(r.id, (area->>'lat')::float8, (area->>'lng')::float8)
    order by extensions.st_area(r.border), r.id limit 1;
    pack := private.open_latest_sticker_pack(auth.uid(), city_id);
  end if;
 end if;
 return private.private_hunt_player_object(h,m) || jsonb_build_object('pack',pack);
end $function$;

CREATE OR REPLACE FUNCTION public.my_passport()
 RETURNS TABLE(place text, name_zh text, name_en text, city_zh text, city_en text, first_at timestamp with time zone, how_earned text, stamp text, landmark uuid)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  return query
    select q.place, q.name_zh, q.name_en, q.city_zh, q.city_en, q.first_at, q.how_earned, q.stamp, q.waypost_id
    from (
      select coalesce(w.place,w.id::text) as place, w.name_zh, w.name_en, w.city_zh, w.city_en,
        s.first_at, 'landmark'::text as how_earned, w.landmark_stamp as stamp, s.waypost_id, coalesce(p.sort,2147483647) as place_sort
      from private.landmark_passport_stamps s join public.public_capsule_spots w on w.id=s.waypost_id
      left join public.places p on p.id=w.place
      where s.user_id=auth.uid()
      union all
      select p.id,p.name_zh,p.name_en,p.city_zh,p.city_en,
        s.first_at,s.how_earned,null::text,null::uuid,p.sort
      from public.passport_stamps s join public.places p on p.id=s.place
      where s.user_id=auth.uid() and not exists (
        select from private.landmark_passport_stamps l
        join public.public_capsule_spots w on w.id=l.waypost_id
        where l.user_id=s.user_id and w.place=s.place
      )
      union all
      select h.id,h.name_zh,h.name_en,h.city_zh,h.city_en,
        s.first_at,'hunt'::text,null::text,null::uuid,2147483647
      from public.city_hunt_passport_stamps s join public.hunts h on h.id=s.hunt_id
      where s.user_id=auth.uid()
      union all
      select h.id,h.name_zh,h.name_en,''::text,''::text,
        m.reward_collected_at,'private_hunt'::text,null::text,null::uuid,2147483647
      from public.private_hunt_members m join public.hunts h on h.id=m.hunt_id
      where m.user_id=auth.uid() and m.reward_collected_at is not null and h.kind='private'
        and not exists (select 1 from private.sticker_reward_claims c
          where c.user_id = m.user_id and c.source = 'private_hunt' and c.reference = m.hunt_id)
    ) q order by q.first_at,q.place_sort,q.place;
end;
$function$;

CREATE OR REPLACE FUNCTION public.open_capsule(p_id uuid, p_lat double precision DEFAULT NULL::double precision, p_lng double precision DEFAULT NULL::double precision, p_accuracy double precision DEFAULT NULL::double precision)
 RETURNS TABLE(message text, drawing text, photo text, opened_at timestamp with time zone, gift_code text, voice_path text, voice_ms integer, prediction text, verdict boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare c public.capsules; pl public.places; d double precision; g text;
  cfg private.game_config; waited_days integer;
begin
  select * into c from public.capsules
    where id = p_id and recipient = auth.uid() for update;
  if c.id is null then raise exception 'capsule not found'; end if;
  if c.opened_at is null then
    if c.open_at > now() then raise exception 'not yet' using hint = 'locked'; end if;
    if c.route_done <> c.route_total then raise exception 'route incomplete' using hint = 'route_locked'; end if;
    if c.place is not null or c.place_lat is not null then
      if c.place is not null then
        select * into strict pl from public.places where id = c.place;
      end if;
      if p_lat is null or p_lng is null then raise exception 'location needed' using hint = 'no_location'; end if;
      if p_lat < -90 or p_lat > 90 or p_lng < -180 or p_lng > 180 then
        raise exception 'invalid location' using hint = 'no_location';
      end if;
      if p_accuracy is null or p_accuracy <= 0 or p_accuracy > 200 then
        raise exception 'location not accurate enough' using hint = 'inaccurate';
      end if;
      d := public.distance_m(p_lat, p_lng, coalesce(c.place_lat, pl.lat), coalesce(c.place_lng, pl.lng));
      if d > coalesce(pl.radius_m, 100) then raise exception 'too far: % m', round(d) using hint = 'far'; end if;
      if pl.brand_vessel is not null and pl.brand_vessel = c.vessel then
        g := 'AUR-' || lpad(coalesce(c.edition_no, 0)::text, 3, '0') || '-' || upper(substr(md5(random()::text || c.id::text), 1, 4));
      end if;
    end if;
    update public.capsules
      set opened_at = now(), seen_at = coalesce(seen_at, now()),
          opened_lat = p_lat, opened_lng = p_lng,
          opened_distance_m = case when d is null then null else round(d) end,
          gift_code = g
      where id = p_id
      returning * into c;
    if c.place is not null then
      insert into public.owned_vessels (user_id, vessel, copies)
        select c.recipient, v.id, null::integer from public.vessels v where v.earned_place = c.place
        on conflict (user_id, vessel) do nothing;
    end if;
    begin
      -- Older place-locked capsules still open and grant their existing
      -- vessel and XP rewards. The sticker switch ends new Passport stamps.
      if c.place is not null and not private.sticker_rewards_enabled() then
      insert into public.passport_stamps(user_id,place,first_at,how_earned)
        values(c.recipient,c.place,c.opened_at,'capsule')
        on conflict (user_id,place) do nothing;
      end if;
    select * into cfg from private.game_config where singleton;
    waited_days:=least(cfg.xp_open_day_cap,
      floor(extract(epoch from c.opened_at-c.sealed_at)/86400)::integer);
    if waited_days>=cfg.xp_open_min_days then
      perform private.ensure_player(c.recipient);
      perform private.award_xp(c.recipient,'capsule_open',c.id::text,
        cfg.xp_open_base+cfg.xp_open_per_day*waited_days);
    end if;
    exception when others then
      raise warning 'Time Capsule game rewards failed for capsule %: %',c.id,sqlerrm;
    end;
  end if;
  return query select cc.message, cc.drawing, cc.photo, c.opened_at, c.gift_code, cc.voice_path, cc.voice_ms, cc.prediction, c.verdict
    from public.capsule_contents cc where cc.capsule_id = p_id;
end $function$;

revoke all on function private.award_landmark_win(public.public_capsule_spots, integer)
  from public, anon, authenticated, service_role;
revoke all on function public.landmark_hit(uuid, double precision, double precision, double precision, text, double precision)
  from public, anon, authenticated, service_role;
grant execute on function public.landmark_hit(uuid, double precision, double precision, double precision, text, double precision)
  to authenticated, service_role;

commit;
