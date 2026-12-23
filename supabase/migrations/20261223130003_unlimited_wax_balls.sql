-- Held migration. Ship with UNLIMITED_BALLS_BACKEND. Stored stock remains
-- historical; older clients still use the returned wax count as a throw budget.
create function private.legacy_wax_stock(p_balance integer)
returns integer language sql immutable set search_path = '' as $$
  select greatest(p_balance,9999)
$$;
revoke all on function private.legacy_wax_stock(integer) from public,anon,authenticated,service_role;

create or replace function private.spend_fight_balls(
  p_result text,p_wax_used integer,p_gold_used integer,p_health integer,
  p_started_at timestamptz,p_player public.player_game
)
returns public.player_game language plpgsql set search_path = '' as $$
declare player public.player_game;
begin
  if p_result is null or p_result not in ('won','lost')
     or p_wax_used is null or p_gold_used is null or p_wax_used<0 or p_gold_used<0
    then raise exception 'rejected'; end if;
  if p_result='won' and p_wax_used+2::bigint*p_gold_used<p_health
    then raise exception 'not_enough_damage'; end if;
  if extract(epoch from clock_timestamp()-p_started_at)<(p_wax_used::bigint+p_gold_used)*0.8
    then raise exception 'too_soon'; end if;
  player := p_player;
  player.wax_balls := private.legacy_wax_stock(player.wax_balls);
  return player;
end $$;

create or replace function private.fight_spend_ball(p_ball text, p_player public.player_game)
returns public.player_game language plpgsql set search_path = '' as $$
declare player public.player_game := p_player;
begin
  player.wax_balls := private.legacy_wax_stock(player.wax_balls);
  return player;
end $$;

create or replace function private.fight_finish_receipt(p_kind text,p_fight uuid)
returns jsonb language plpgsql set search_path = '' as $$
declare accepted jsonb;
begin
  perform 1 from public.player_game where user_id=auth.uid() for update;
  if not found then raise exception 'expired'; end if;
  select r.response into accepted from private.fight_finish_receipts r
    where r.kind=p_kind and r.fight_id=p_fight and r.user_id=auth.uid();
  if accepted ? 'wax_balls' then
    return jsonb_set(accepted,'{wax_balls}',to_jsonb(private.legacy_wax_stock((accepted->>'wax_balls')::integer)));
  end if;
  return accepted;
end $$;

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
    max_health := case spawn_tier when 1 then 14 when 2 then 21
      else case target.rarity when 'common' then 10 when 'uncommon' then 12 else 14 end end;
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

create or replace function public.landmark_start(p_waypost uuid, p_lat double precision, p_lng double precision, p_accuracy double precision)
 RETURNS TABLE(attempt_id uuid, cracks integer, expires_at timestamp with time zone, max_health integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  cfg private.game_config;
  post public.public_capsule_spots;
  active public.landmark_attempts;
  started timestamptz;
begin
  perform private.track_position(p_lat,p_lng,p_accuracy);
  select * into strict cfg from private.game_config where singleton;
  select * into post from public.public_capsule_spots
    where id=p_waypost and game_enabled and kind='landmark';
  if not found or public.distance_m(p_lat,p_lng,post.lat,post.lng)>cfg.action_radius_m
    then raise exception 'too_far'; end if;

  started := clock_timestamp();
  select * into active from public.landmark_attempts a
    where a.user_id=auth.uid() and a.won_at is null and a.expires_at>started
    order by a.expires_at desc limit 1 for update;
  if found then
    if active.waypost_id<>p_waypost then raise exception 'active_attempt'; end if;
  else
    insert into public.landmark_attempts(user_id,waypost_id,cracks_left,max_health,started_at,expires_at)
      values(auth.uid(),p_waypost,post.fight_health,post.fight_health,started,
        started+make_interval(secs=>post.fight_seconds))
      returning * into active;
  end if;
  attempt_id := active.id;
  cracks := active.cracks_left;
  expires_at := active.expires_at;
  max_health := active.max_health;
  return next;
end $function$;

create or replace function public.landmark_hit(p_attempt uuid, p_lat double precision, p_lng double precision, p_accuracy double precision, p_ball text, p_ring double precision)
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
  wax_balls:=private.legacy_wax_stock(pg.wax_balls); gold_balls:=pg.gold_balls;
  return next;
end $function$;

create or replace function public.game_state()
returns table(xp bigint,level integer,xp_to_next bigint,wax_balls integer,
  gold_balls integer,first_catch_bonus_available boolean)
language plpgsql security definer set search_path = '' as $$
declare pg public.player_game; cfg private.game_config;
begin
  perform private.ensure_player(auth.uid());
  select * into pg from public.player_game where user_id=auth.uid();
  select * into cfg from private.game_config where singleton;
  xp := pg.xp;
  level := least(cfg.max_level,1+floor(sqrt(pg.xp::numeric/cfg.xp_level_factor))::integer);
  xp_to_next := case when level=cfg.max_level then 0
    else cfg.xp_level_factor::bigint*level*level-pg.xp end;
  wax_balls := private.legacy_wax_stock(pg.wax_balls); gold_balls := pg.gold_balls;
  first_catch_bonus_available := not exists (
    select 1 from public.xp_events e where e.user_id=auth.uid()
      and e.source='first_catch_day'
      and e.reference=(now() at time zone 'UTC')::date::text);
  return next;
end $$;

create or replace function public.waypost_spin(p_id uuid, p_lat double precision, p_lng double precision, p_accuracy double precision)
 RETURNS TABLE(wax_awarded integer, gold_awarded integer, xp_gained integer, wax_balls integer, gold_balls integer, cooldown_end timestamp with time zone, vessel_awarded text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare pg public.player_game; cfg private.game_config; post public.public_capsule_spots;
  last_spin timestamptz; spin_id uuid;
  points bigint; rewards jsonb; item jsonb; quantity integer; vessel_id text;
begin
  pg:=private.track_position(p_lat,p_lng,p_accuracy);
  select * into cfg from private.game_config where singleton;
  select * into post from public.public_capsule_spots where id=p_id and game_enabled and kind='common';
  if post.id is null then raise exception 'too_far'; end if;
  if public.distance_m(p_lat,p_lng,post.lat,post.lng)>cfg.action_radius_m
    then raise exception 'too_far'; end if;
  select max(spun_at) into last_spin from public.waypost_spins
    where user_id=auth.uid() and waypost_id=p_id;
  if last_spin+make_interval(secs=>cfg.spin_cooldown_seconds)>now()
    then raise exception 'cooldown'; end if;
  -- Capture pre-spin XP under the lock. If the spin fails later, the XP
  -- update rolls back with it. Bookkeeping errors must leave the spin payable.
  begin
    points := private.waypost_lock_xp(post.id);
    update private.waypost_xp set xp = xp + 1 where waypost_id = post.id;
  exception when others then
    raise warning 'waypost XP bookkeeping failed: %', sqlerrm;
  end;
  select items into strict rewards from private.waypost_levels
    where xp_from <= coalesce(points, (select xp from private.waypost_xp where waypost_id = post.id), 0)
    order by xp_from desc limit 1;
  wax_awarded := 0;
  gold_awarded := 0;
  vessel_awarded := null;
  -- Process named vessels in id order so concurrent spins lock numbered
  -- editions consistently, even if their levels list the drops differently.
  for item in
    select value from jsonb_array_elements(rewards) with ordinality
    where value->>'kind'='vessel'
    order by value->>'vessel' nulls last, ordinality
  loop
    if (item->'chance')::numeric < 100 and random() * 100 >= (item->'chance')::numeric then continue; end if;
    quantity := (item->'min')::integer +
      floor(random() * ((item->'max')::integer - (item->'min')::integer + 1))::integer;
    vessel_id := coalesce(item->>'vessel', private.waypost_rare_vessel(post.city_en));
    if vessel_id is not null and private.waypost_award_vessel(auth.uid(), vessel_id, quantity) then
      vessel_awarded := coalesce(vessel_awarded, vessel_id);
    end if;
  end loop;
  insert into public.waypost_spins(user_id,waypost_id,wax_awarded,gold_awarded)
    values(auth.uid(),p_id,wax_awarded,gold_awarded) returning id,spun_at
      into spin_id,cooldown_end;
  cooldown_end:=cooldown_end+make_interval(secs=>cfg.spin_cooldown_seconds);
  xp_gained:=private.award_xp(auth.uid(),'spin',spin_id::text,cfg.xp_spin);
  wax_balls:=private.legacy_wax_stock(pg.wax_balls); gold_balls:=pg.gold_balls;
  begin
    perform private.city_hunt_record_quest('spin',post.id,p_lat,p_lng);
  exception when others then
    raise warning 'hunt spin bookkeeping failed: %',sqlerrm;
  end;
  return next;
end $function$;

create or replace function private.city_puzzle_guess(p_city text, p_usd numeric)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_date date := private.city_puzzle_date(statement_timestamp());
  v_question public.city_puzzle_questions;
  v_play public.city_puzzle_plays;
  v_off double precision;
  v_gap double precision;
  v_hint text;
  v_state jsonb;
begin
  if v_user is null then raise exception 'not signed in'; end if;
  if p_usd is null or p_usd <= 0 or p_usd > 1000000 or scale(p_usd) > 2
    or p_city is null or p_city not in ('taipei', 'hongkong', 'macau', 'singapore') then
    raise exception 'bad_guess';
  end if;

  insert into public.city_puzzle_plays (user_id, city, play_date, question_id)
  select v_user, p_city, v_date, q.id
  from private.city_puzzle_question(p_city, v_date) q
  where q.id is not null
  on conflict (user_id, city, play_date) do nothing;

  select * into v_play from public.city_puzzle_plays
  where user_id = v_user and city = p_city and play_date = v_date
  for update;
  if not found then raise exception 'bad_guess'; end if;
  if v_play.done then raise exception 'already_done'; end if;

  select * into strict v_question from public.city_puzzle_questions where id = v_play.question_id;
  -- Use the client judge() operation order, including its floating-point slack.
  v_off := p_usd::double precision / round(v_question.local_price / v_question.usd_rate, 2)::double precision - 1;
  v_gap := abs(v_off) - 1e-9;
  v_play.won := v_gap <= 0.10;
  v_hint := case when v_play.won then 'solved' when v_off < 0 then 'higher' else 'lower' end;
  v_play.guesses := v_play.guesses || jsonb_build_array(jsonb_build_object(
    'usd', p_usd, 'hint', v_hint, 'close', v_gap <= 0.25
  ));
  v_play.done := v_play.won or jsonb_array_length(v_play.guesses) = 6;

  if v_play.done then
    v_play.reward := 0;
    perform private.ensure_player(v_user);
    select to_jsonb(s) - 'first_catch_bonus_available' into v_state from public.game_state() s;
  end if;

  update public.city_puzzle_plays
  set guesses = v_play.guesses, done = v_play.done, won = v_play.won, reward = v_play.reward
  where user_id = v_user and city = p_city and play_date = v_date;

  return jsonb_build_object(
    'puzzle', private.city_puzzle_object(v_question, v_play, v_date),
    'streak', private.city_puzzle_streak(v_user, v_date),
    'state', v_state
  );
end $$;

create or replace function public.city_hunt_finish(p_hunt text, p_lat double precision, p_lng double precision, p_accuracy double precision)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h public.hunts; p public.city_hunt_quest_progress;
  required_spin integer; required_restore integer; required_landmark integer;
  paid integer := 0; first_finish boolean;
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
  if public.distance_m(p_lat,p_lng,h.keeper_lat,h.keeper_lng)>coalesce(h.pickup_radius_m,100)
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
    if stickers_enabled then
      select private.city_key(r.id) into city_id from private.game_regions r where r.name_en = h.city_en;
      pack := private.open_latest_sticker_pack(auth.uid(), city_id);
    end if;
  elsif h.time_limit_min is not null and h.repeat_xp>0 then
    paid:=private.award_xp(auth.uid(),'hunt_repeat',h.id||':'||today::text,h.repeat_xp);
  end if;
  return jsonb_build_object('hunt',private.city_hunt_object(h.id,auth.uid()),
    'xp_gained',paid,'gold_gained',0,'state','finished','pack',pack);
end $function$;

create or replace function private.city_hunt_object(p_hunt text, p_user uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'id',h.id,'name_zh',h.name_zh,'name_en',h.name_en,
    'staff_only',h.status = 'staff',
    'style',run_hunt.style,'route_mode',run_hunt.route_mode,'pickup_radius_m',coalesce(run_hunt.pickup_radius_m,100),
    'punches',private.city_hunt_punches(p_user,
      case when not status.reset then p.checked_in_at end,
      case when status.reset or p.checked_in_at is null then private.city_hunt_active_quests(h.id)
        else (private.city_hunt_run(p)).quest_ids end),
    'duration_s',case when not status.reset and p.finished_at is not null
      then floor(extract(epoch from p.finished_at-p.checked_in_at))::integer end,
    'city_zh',h.city_zh,'city_en',h.city_en,
    'starts_at',h.starts_at,'ends_at',h.ends_at,
    'keeper',jsonb_build_object('lat',run_hunt.keeper_lat,'lng',run_hunt.keeper_lng),
    'keeper_spot_zh',h.keeper_spot_zh,'keeper_spot_en',h.keeper_spot_en,
    'area',jsonb_build_object('lat',run_hunt.area_lat,'lng',run_hunt.area_lng,'radius_m',run_hunt.area_radius_m),
    'landmark',h.landmark,
    'landmark_name_zh',s.name_zh,'landmark_name_en',s.name_en,
    'reward',jsonb_build_object('xp',run_hunt.reward_xp,'gold',0),
    'quests',coalesce((select jsonb_agg(jsonb_build_object('key',st.quest_type,'goal',st.goal,
      'count',case when status.reset or status.timed_out then 0
        else least(st.goal,case st.quest_type
          when 'checkin' then case when p.checked_in_at is null then 0 else 1 end
          when 'spin' then coalesce(p.spin_count,0)
          when 'restore' then coalesce(p.restore_count,0)
          when 'landmark' then coalesce(p.landmark_count,0)
          when 'return' then case when p.finished_at is null then 0 else 1 end end)
        end) order by st.ordinal)
      from public.city_hunt_quests st where st.hunt_id=h.id),'[]'),
    'joined_at',p.joined_at,
    'checked_in_at',case when not status.reset and not status.timed_out then p.checked_in_at end,
    'finished_at',case when not status.reset then p.finished_at end,
    'time_limit_min',run_hunt.time_limit_min,
    -- Keep the expired same-day deadline visible so the client can show "time's up".
    'run_started_at',case when run_hunt.time_limit_min is not null and not status.reset then p.checked_in_at end,
    'run_ends_at',case when run_hunt.time_limit_min is not null and not status.reset then deadline.ends_at end,
    'best_s',records.best_s,'today_s',records.today_s,
    'finished_today',coalesce(private.city_hunt_local_day(h,p.finished_at)=day.today,false))
  from public.hunts h
  join public.public_capsule_spots s on s.id=h.landmark
  left join public.city_hunt_quest_progress p on p.hunt_id=h.id and p.user_id=p_user
  cross join lateral (select private.city_hunt_local_day(h,now()) as today) day
  cross join lateral (select coalesce(h.reset_timezone is not null
    and private.city_hunt_local_day(h,p.checked_in_at)<day.today
    and (p.finished_at is null or s.time_limit_min is not null),false) as expired
    from private.city_hunt_run(p) s) day_reset
  cross join lateral private.city_hunt_run_hunt(h,
    case when not day_reset.expired then private.city_hunt_run(p) end) run_hunt
  cross join lateral (select private.city_hunt_run_end(run_hunt,p.checked_in_at) as ends_at) deadline
  cross join lateral (select
    day_reset.expired as reset,
    coalesce(run_hunt.time_limit_min is not null and p.finished_at is null and now()>=deadline.ends_at,false) as timed_out
  ) status
  cross join lateral (select min(r.duration_s) as best_s,
    min(r.duration_s) filter (where r.day=day.today) as today_s
    from public.city_hunt_runs r where r.hunt_id=h.id and r.user_id=p_user) records
  where h.id=p_hunt and private.city_hunt_visible(h,p_user)
$function$
;

CREATE OR REPLACE FUNCTION public.city_hunt_list(p_lat double precision, p_lng double precision)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_lat is null or p_lat not between -90 and 90 or p_lng is null or p_lng not between -180 and 180
    or p_lat::text in ('NaN','Infinity','-Infinity') or p_lng::text in ('NaN','Infinity','-Infinity')
    then raise exception 'too_far'; end if;
  select coalesce(jsonb_agg(private.city_hunt_object(h.id,auth.uid())
    order by case when h.starts_at<=now() then 0 else 1 end,
      public.distance_m(p_lat,p_lng,h.keeper_lat,h.keeper_lng),h.starts_at),'[]'::jsonb)
    into result from public.hunts h where private.city_hunt_visible(h,auth.uid()) and h.ends_at>now();
  return result;
end $function$
;

CREATE OR REPLACE FUNCTION private.city_hunt_record_quest(p_kind text, p_id uuid, p_lat double precision, p_lng double precision)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h public.hunts; p public.city_hunt_quest_progress; credited uuid; snapshot private.city_hunt_run_settings;
begin
  if p_kind='landmark' then
    begin perform private.quest_record_landmark(p_id,p_lat,p_lng);
    exception when others then raise warning 'located Landmark progress failed: %', SQLSTATE; end;
  end if;
  -- Separate exception boundary: private hunt bookkeeping cannot undo a catch or City Hunt credit.
  if p_kind='restore' then
    begin perform private.private_hunt_record_catch(p_id,p_lat,p_lng);
    exception when others then raise warning 'private hunt catch bookkeeping failed: %', SQLSTATE; end;
  end if;
  for h in select x.* from (select * from public.hunts where private.city_hunt_visible(hunts,auth.uid())) x
    where now()>=x.starts_at and now()<x.ends_at
      and public.distance_m(p_lat,p_lng,x.area_lat,x.area_lng)<=x.area_radius_m
      and (p_kind='spin' and exists (select 1 from public.public_capsule_spots s
        where s.id=p_id and s.kind='common' and s.game_enabled
          and public.distance_m(s.lat,s.lng,x.area_lat,x.area_lng)<=x.area_radius_m)
        or p_kind='restore' and exists (select 1 from public.corrupted_spots s
          where s.id=p_id and public.distance_m(s.lat,s.lng,x.area_lat,x.area_lng)<=x.area_radius_m)
        or p_kind='landmark')
  loop
    select * into p from public.city_hunt_quest_progress
      where hunt_id=h.id and user_id=auth.uid() for update;
    snapshot := private.city_hunt_run(p);
    if snapshot.run_at is null or snapshot.located_only then continue; end if;
    if p_kind='landmark' and not exists (select 1 from private.quest_rules r
      where r.id = any(snapshot.quest_ids) and r.landmark_id = p_id) then continue; end if;
    h := private.city_hunt_run_hunt(h,snapshot);
    if p.user_id is null or p.checked_in_at is null or p.finished_at is not null
      or now()>=private.city_hunt_run_end(h,p.checked_in_at) then continue; end if;
    if p_kind='spin' then
      insert into public.city_hunt_spin_credits(hunt_id,user_id,waypost_id)
        values(h.id,auth.uid(),p_id) on conflict do nothing returning waypost_id into credited;
      if credited is not null then
        update public.city_hunt_quest_progress set spin_count=spin_count+1
          where hunt_id=h.id and user_id=auth.uid();
      end if;
    elsif p_kind='restore' then
      update public.city_hunt_quest_progress set restore_count=restore_count+1
        where hunt_id=h.id and user_id=auth.uid();
    elsif p_kind='landmark' then
      update public.city_hunt_quest_progress set landmark_count=landmark_count+1
        where hunt_id=h.id and user_id=auth.uid();
    end if;
  end loop;
end $function$;

create or replace function public.todays_hunt_attempt(p_city text, p_ordinal integer, p_answer jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  local_day date;
  rule private.quest_rules;
  play private.todays_hunt_plays;
  result jsonb;
  ordinal_key text := p_ordinal::text;
  caught numeric;
  finished_now boolean;
  awarded_points integer;
begin
  if player is null then raise exception 'not authenticated'; end if;
  perform private.todays_hunt_date(p_city,statement_timestamp());
  if p_ordinal is null or p_ordinal not between 1 and 3 then raise exception 'bad_ordinal'; end if;
  -- Serialize across ordinals and across midnight for this player and city.
  perform pg_advisory_xact_lock(hashtextextended('todays-hunt-player:' || player || ':' || p_city,0));
  local_day := private.todays_hunt_date(p_city,clock_timestamp());
  perform pg_advisory_xact_lock_shared(private.todays_hunt_date_key(p_city,local_day));
  if private.todays_hunt_fill(p_city,local_day) is not null then raise exception 'hunt_unavailable'; end if;
  select * into play from private.todays_hunt_plays
  where user_id=player and city=p_city and hunt_date=local_day;
  if (play.results->ordinal_key->>'done')::boolean then raise exception 'already_done'; end if;
  if jsonb_typeof(p_answer) is distinct from 'object' then raise exception 'bad_answer'; end if;
  select r.* into strict rule from private.todays_hunt_schedule q
  join private.quest_rules r on r.id=q.quest_id
  where q.city=p_city and q.hunt_date=local_day and q.ordinal=p_ordinal;

  if rule.type = 'catch' then
    if jsonb_typeof(p_answer->'caught') is distinct from 'number' then raise exception 'bad_answer'; end if;
    caught := (p_answer->>'caught')::numeric;
    if caught < 0 or caught <> trunc(caught) then raise exception 'bad_answer'; end if;
    caught := least(caught,rule.catch_count);
    result := jsonb_build_object('ok',caught=rule.catch_count,'done',true);
  else
    result := private.quest_grade(rule,p_answer,
      3-coalesce((play.results->ordinal_key->>'tries_left')::int,3),null,statement_timestamp());
    if rule.type = 'question' then
      result := (result-'tries_left') || jsonb_build_object('done',true,'correct_answer',rule.correct_answer);
    end if;
  end if;
  awarded_points := case when not (result->>'done')::boolean then 0
    when (result->>'ok')::boolean then 10 else 2 end;
  result := result || jsonb_build_object('points',awarded_points);
  play.results := coalesce(play.results,'{}') || jsonb_build_object(ordinal_key,result);
  select count(*) = 3 into finished_now from jsonb_each(play.results) where (value->>'done')::boolean;
  insert into private.todays_hunt_plays(user_id,city,hunt_date,results,score,finished,streak)
  values (player,p_city,local_day,play.results,coalesce(play.score,0)+awarded_points,finished_now,
    case when finished_now then private.todays_hunt_streak(player,p_city,local_day)+1 else 0 end)
  on conflict (user_id,city,hunt_date) do update set
    (results,score,finished,streak) = (excluded.results,excluded.score,excluded.finished,excluded.streak);
  if finished_now then
    perform private.credit_sticker_coins(player, 'todays_hunt', p_city || ':' || to_char(local_day, 'YYYY-MM-DD'));
    perform private.credit_city_hunt_copies(player,p_city);
  end if;
  return result;
end $$;
