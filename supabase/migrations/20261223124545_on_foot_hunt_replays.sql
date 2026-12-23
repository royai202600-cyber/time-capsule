-- Held Release 3. Existing City Hunts already enforce ordered play.
alter table public.hunts add column style text not null default 'challenge'
  check (style in ('challenge','orienteering'));
update public.hunts set route_mode = 'ordered' where kind = 'system' and route_mode <> 'ordered';

alter table private.city_hunt_run_settings
  add column style text not null default 'challenge',
  add column route_mode text not null default 'ordered',
  add column pickup_radius_m integer not null default 100,
  add column area_lat double precision,
  add column area_lng double precision,
  add column area_radius_m integer,
  add column keeper_lat double precision,
  add column keeper_lng double precision;

update private.city_hunt_run_settings s set
  (area_lat,area_lng,area_radius_m,keeper_lat,keeper_lng) =
  (h.area_lat,h.area_lng,h.area_radius_m,h.keeper_lat,h.keeper_lng)
from public.hunts h where h.id = s.hunt_id;

create function private.city_hunt_punches(p_user uuid, p_run timestamptz, p_quests uuid[])
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'quest_id', q.quest_id, 'ordinal', q.ordinal, 'name_zh', r.name_zh, 'name_en', r.name_en,
    'lat', r.location_lat, 'lng', r.location_lng, 'at', c.completed_at
  ) order by q.ordinal), '[]'::jsonb)
  from private.city_hunt_located_quests q
  join private.quest_rules r on r.id = q.quest_id
  left join private.city_hunt_located_progress c
    on (c.quest_id,c.user_id,c.run_at) = (q.quest_id,p_user,p_run)
  where q.quest_id = any(p_quests)
$$;

create function private.private_hunt_punches(p_hunt text, p_user uuid)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'quest_id', q.id, 'ordinal', q.ordinal, 'name_zh', coalesce(r.name_zh,q.name),
    'name_en', coalesce(r.name_en,q.name), 'lat', q.location_lat, 'lng', q.location_lng,
    'at', c.completed_at
  ) order by q.ordinal), '[]'::jsonb)
  from public.private_hunt_quests q
  left join private.quest_rules r on r.id = q.rule_id
  left join public.private_hunt_quest_progress c on c.quest_id = q.id and c.user_id = p_user
  where q.hunt_id = p_hunt and q.location_lat is not null
$$;

create function private.check_orienteering_route(p_hunt text)
returns void language plpgsql stable set search_path = '' as $$
begin
  if exists (select from public.private_hunt_quests
    where hunt_id = p_hunt and (quest_type <> 'arrive' or arrive_check <> 'gps'))
  then raise exception 'flags_only'; end if;
end $$;

create function private.city_run_pickup_radius(p_hunt text,p_user uuid,p_run timestamptz)
returns integer language sql stable set search_path = '' as $$
  select coalesce((select s.pickup_radius_m from private.city_hunt_run_settings s
    where (s.hunt_id,s.user_id,s.run_at)=(p_hunt,p_user,p_run)),100)
$$;

create or replace function private.city_hunt_run_hunt(h public.hunts, s private.city_hunt_run_settings)
returns public.hunts language plpgsql immutable set search_path = '' as $$
begin
  if s.run_at is not null then
    h.style := s.style;
    h.route_mode := s.route_mode;
    h.pickup_radius_m := s.pickup_radius_m;
    h.area_lat := coalesce(s.area_lat,h.area_lat);
    h.area_lng := coalesce(s.area_lng,h.area_lng);
    h.area_radius_m := coalesce(s.area_radius_m,h.area_radius_m);
    h.keeper_lat := coalesce(s.keeper_lat,h.keeper_lat);
    h.keeper_lng := coalesce(s.keeper_lng,h.keeper_lng);
    h.time_limit_min := s.time_limit_min;
    h.reward_xp := s.reward_xp;
    h.reward_gold := s.reward_gold;
    h.repeat_xp := s.repeat_xp;
  end if;
  return h;
end $$;

create or replace function public.city_hunt_check_in(p_hunt text, p_lat double precision,
  p_lng double precision, p_accuracy double precision)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  h public.hunts;
  run_hunt public.hunts;
  p public.city_hunt_quest_progress;
  started timestamptz;
  eligible boolean;
  located_only boolean;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into h from public.hunts where id = p_hunt and private.city_hunt_visible(hunts,auth.uid()) for share;
  if not found or now() < h.starts_at or now() >= h.ends_at then raise exception 'hunt closed'; end if;
  perform private.track_position(p_lat,p_lng,p_accuracy);
  select * into p from public.city_hunt_quest_progress where hunt_id = h.id and user_id = auth.uid() for update;
  if not found then raise exception 'join first'; end if;
  run_hunt := private.city_hunt_run_hunt(h,private.city_hunt_run(p));

  if p.checked_in_at is null
    or (h.reset_timezone is not null and (p.finished_at is null or run_hunt.time_limit_min is not null)
      and private.city_hunt_local_day(h,p.checked_in_at) < private.city_hunt_local_day(h,now()))
    or (run_hunt.time_limit_min is not null and p.finished_at is null
      and now() >= private.city_hunt_run_end(run_hunt,p.checked_in_at)) then
    if public.distance_m(p_lat,p_lng,h.keeper_lat,h.keeper_lng) > coalesce(h.pickup_radius_m,100)
    then raise exception 'too_far'; end if;
    started := clock_timestamp();
    eligible := h.status = 'live' and not private.admin_can('read');
    select s.located_only into strict located_only from private.city_hunt_settings s where s.hunt_id = h.id;
    insert into private.city_hunt_run_settings
      (hunt_id,user_id,run_at,quest_ids,time_limit_min,reward_xp,reward_gold,repeat_xp,located_only,public_run,
       style,route_mode,pickup_radius_m,area_lat,area_lng,area_radius_m,keeper_lat,keeper_lng)
    values (h.id,auth.uid(),started,private.city_hunt_active_quests(h.id),
      h.time_limit_min,h.reward_xp,h.reward_gold,h.repeat_xp,located_only,eligible,
      h.style,h.route_mode,coalesce(h.pickup_radius_m,100),h.area_lat,h.area_lng,h.area_radius_m,h.keeper_lat,h.keeper_lng);
    delete from public.city_hunt_spin_credits where hunt_id = h.id and user_id = auth.uid();
    update public.city_hunt_quest_progress set checked_in_at = started, finished_at = null,
      spin_count = 0, restore_count = 0, landmark_count = 0,
      located_run_at = case when located_only then started end
    where hunt_id = h.id and user_id = auth.uid();
    if eligible then
      insert into private.city_hunt_funnel_events(hunt_id,user_id,event,event_at)
      values(h.id,auth.uid(),'joined',started),(h.id,auth.uid(),'checked_in',started) on conflict do nothing;
    end if;
  elsif public.distance_m(p_lat,p_lng,run_hunt.keeper_lat,run_hunt.keeper_lng) > coalesce(run_hunt.pickup_radius_m,100)
  then raise exception 'too_far'; end if;
  return private.city_hunt_object(h.id,auth.uid());
end $$;

create or replace function private.city_quest_locked(h public.hunts,q private.city_hunt_located_quests,
  p public.city_hunt_quest_progress)
returns boolean language sql stable set search_path = '' as $$
  select not coalesce(private.city_hunt_visible(h,p.user_id),false)
    or now() < h.starts_at or now() >= h.ends_at or p.checked_in_at is null or p.finished_at is not null
    or now() >= private.city_hunt_run_end(private.city_hunt_run_hunt(h,s),p.checked_in_at)
    or not coalesce(q.quest_id = any(s.quest_ids),false)
    or (s.route_mode = 'ordered' and exists(select 1 from private.city_hunt_located_quests e
      where e.quest_id = any(s.quest_ids) and e.ordinal < q.ordinal and not private.city_quest_done(e,p)))
  from private.city_hunt_run(p) s
$$;

create or replace function public.city_hunt_quest_attempt(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h public.hunts;
declare p public.city_hunt_quest_progress;
declare snapshot private.city_hunt_run_settings;
declare q private.city_hunt_located_quests;
declare c private.city_hunt_located_progress;
declare r private.quest_rules;
declare result jsonb;
declare lat double precision := (payload->>'lat')::double precision;
declare lng double precision := (payload->>'lng')::double precision;
declare accuracy double precision := (payload->>'accuracy')::double precision;
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  select * into q from private.city_hunt_located_quests where quest_id=(payload->>'quest_id')::uuid;
  select * into h from public.hunts where id=q.hunt_id and private.city_hunt_visible(hunts,auth.uid()) for share;
  if not found then raise exception 'not_joined'; end if;
  select * into p from public.city_hunt_quest_progress where hunt_id=h.id and user_id=auth.uid() for update;
  if not found then raise exception 'not_joined'; end if;
  if now()>=h.ends_at then raise exception 'closed'; end if;
  if p.checked_in_at is null or now()<h.starts_at then raise exception 'not_started'; end if;
  snapshot := private.city_hunt_run(p);
  if not coalesce(q.quest_id = any(snapshot.quest_ids),false) then raise exception 'not_joined'; end if;
  h := private.city_hunt_run_hunt(h,snapshot);
  if now()>=private.city_hunt_run_end(h,p.checked_in_at) then raise exception 'time_up'; end if;
  if p.finished_at is not null then raise exception 'already_done'; end if;

  select * into strict r from private.quest_rules where id=q.quest_id;
  if not private.quest_at_pin(r,lat,lng,accuracy,coalesce(h.pickup_radius_m,100)) then raise exception 'too_far'; end if;
  if r.type = 'catch' then raise exception 'bad_rule'; end if;
  p := private.city_hunt_prepare_located_progress(p, snapshot);
  if private.city_quest_done(q,p) then raise exception 'already_done'; end if;
  if private.city_quest_locked(h,q,p) then raise exception 'locked'; end if;

  select * into c from private.city_hunt_located_progress
    where quest_id=q.quest_id and user_id=auth.uid() and run_at=p.checked_in_at;
  result:=private.quest_grade(r,payload->'answer',coalesce(c.tries,0),c.wait_until,clock_timestamp());
  if (result->>'done')::boolean or r.type in ('question','price') then
    insert into private.city_hunt_located_progress(quest_id,user_id,run_at,tries,wait_until,completed_at)
    values(q.quest_id,auth.uid(),p.checked_in_at,3-coalesce((result->>'tries_left')::int,3),
      case when r.type='question' and not (result->>'done')::boolean and (result->>'tries_left')::int=0
        then clock_timestamp()+interval '60 seconds' end,
      case when (result->>'done')::boolean then clock_timestamp() end)
    on conflict(quest_id,user_id) do update set run_at=excluded.run_at,tries=excluded.tries,
      wait_until=excluded.wait_until,completed_at=excluded.completed_at;
  end if;
  return result || jsonb_build_object('points',case when (result->>'done')::boolean and (result->>'ok')::boolean then q.points else 0 end);
end $function$;

create or replace function public.city_hunt_finish(p_hunt text, p_lat double precision, p_lng double precision, p_accuracy double precision)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h public.hunts; p public.city_hunt_quest_progress;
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
    'reward',jsonb_build_object('xp',run_hunt.reward_xp,'gold',run_hunt.reward_gold),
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

create or replace function public.admin_city_hunt(p_id text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not private.admin_can('read') then raise exception 'forbidden'; end if;
  select jsonb_build_object('id',h.id,'region',c.id,'name_zh',h.name_zh,'name_en',h.name_en,
    'status',h.status,'was_live',s.first_live_at is not null,'starts_at',h.starts_at,'ends_at',h.ends_at,
    'time_limit_min',h.time_limit_min,'reward_xp',h.reward_xp,'reward_gold',h.reward_gold,
    'repeat_xp',h.repeat_xp,'landmark_id',h.landmark,
    'style', h.style, 'route_mode', h.route_mode, 'pickup_radius_m', coalesce(h.pickup_radius_m,100),
    'area',jsonb_build_object('lat',h.area_lat,'lng',h.area_lng,'radius_m',h.area_radius_m),
    'keeper',jsonb_build_object('lat',h.keeper_lat,'lng',h.keeper_lng,
      'spot_zh',h.keeper_spot_zh,'spot_en',h.keeper_spot_en),
    'quests',(select coalesce(jsonb_agg(jsonb_build_object('id',q.quest_id,'ordinal',q.ordinal,
      'type',r.type,'lat',r.location_lat,'lng',r.location_lng,'name_zh',r.name_zh,'name_en',r.name_en,
      'image',r.image,'points',q.points,'pool_id',r.pool_id,'question',r.question,'price',r.price,
      'correct_answer',r.correct_answer,'typed_aliases',r.typed_aliases,'catch_count',r.catch_count)
      order by q.ordinal),'[]')
      from private.city_hunt_located_quests q join private.quest_rules r on r.id = q.quest_id
      where q.hunt_id = h.id and q.retired_at is null),
    'funnel',private.city_hunt_funnel(h.id)) into result
  from public.hunts h join private.game_regions c on c.city = h.city_en
  join private.city_hunt_settings s on s.hunt_id = h.id
  where h.id = p_id and h.kind = 'system' and h.hidden_at is null;
  if not found then raise exception 'not_found'; end if;
  return result;
end $$;

create or replace function private.city_hunt_store(h public.hunts)
returns void language plpgsql set search_path = '' as $$
begin
  perform private.city_hunt_assert_overlap(h);
  update public.hunts set
    name_zh = h.name_zh, name_en = h.name_en, status = h.status, hidden_at = h.hidden_at,
    starts_at = h.starts_at, ends_at = h.ends_at, time_limit_min = h.time_limit_min,
    reward_xp = h.reward_xp, reward_gold = h.reward_gold, repeat_xp = h.repeat_xp,
    style = h.style, route_mode = h.route_mode, pickup_radius_m = h.pickup_radius_m,
    landmark = h.landmark, area_lat = h.area_lat, area_lng = h.area_lng, area_radius_m = h.area_radius_m,
    keeper_lat = h.keeper_lat, keeper_lng = h.keeper_lng, keeper_spot_zh = h.keeper_spot_zh,
    keeper_spot_en = h.keeper_spot_en
  where id = h.id;
end $$;

create or replace function private.city_hunt_save_quests(h public.hunts,c private.game_regions,
  l public.public_capsule_spots,p_quests jsonb)
returns uuid[] language plpgsql set search_path = '' as $$
declare
  item jsonb;
  quest_kind private.quest_type;
  rule private.quest_rules;
  previous private.quest_rules;
  old private.city_hunt_located_quests;
  chosen uuid[] := '{}';
  seen uuid[] := '{}';
  supplied_id uuid;
  points integer;
  position integer := 0;
  landmarks integer := 0;
begin
  if jsonb_typeof(p_quests) is distinct from 'array' then raise exception 'bad_quests'; end if;
  if jsonb_array_length(p_quests) = 0 then raise exception 'bad_quests'; end if;
  if jsonb_array_length(p_quests) > 12 then raise exception 'too_many_quests'; end if;
  for item in select value from jsonb_array_elements(p_quests) loop
    position := position + 1;
    if jsonb_typeof(item) is distinct from 'object' or not coalesce(item->>'type' in
      ('arrive','question','price','catch','landmark'),false) then raise exception 'bad_quest'; end if;
    quest_kind := (item->>'type')::private.quest_type;
    if h.style = 'orienteering' and quest_kind <> 'arrive' then raise exception 'flags_only'; end if;
    supplied_id := (item->>'id')::uuid;
    old := null;
    previous := null;
    if supplied_id is not null then
      if supplied_id = any(seen) then raise exception 'bad_quest'; end if;
      seen := array_append(seen,supplied_id);
      select * into old from private.city_hunt_located_quests
        where quest_id = supplied_id and hunt_id = h.id and retired_at is null;
      if not found then raise exception 'bad_quest'; end if;
      select * into strict previous from private.quest_rules where id = supplied_id;
    end if;
    points := coalesce((item->>'points')::integer,old.points,0);
    if points < 0 then raise exception 'bad_quest'; end if;

    rule := null;
    if quest_kind in ('question','price') then
      if not exists (select 1 from private.question_pool p join private.question_pool_secrets s using (id)
        where p.id = (item->>'pool_id')::uuid and p.type = quest_kind::text
          and p.city = case c.id when 'hong-kong' then 'hongkong' else c.id end
          and p.status = 'published' and p.location_lat is not null and p.location_lng is not null)
      then raise exception 'bad_pool'; end if;
      rule := private.quest_rule_from_pool((item->>'pool_id')::uuid,quest_kind);
    else
      rule.type := quest_kind;
      rule.name_zh := nullif(btrim(item->>'name_zh'),'');
      rule.name_en := nullif(btrim(item->>'name_en'),'');
      rule.image := item->>'image';
      if quest_kind = 'landmark' then
        landmarks := landmarks + 1;
        if item ? 'landmark_id' and (item->>'landmark_id')::uuid is distinct from l.id
          then raise exception 'landmark_quest'; end if;
        rule.landmark_id := l.id;
        rule.location_lat := l.lat;
        rule.location_lng := l.lng;
        rule.name_zh := coalesce(rule.name_zh,l.name_zh);
        rule.name_en := coalesce(rule.name_en,l.name_en);
      else
        rule.location_lat := (item->>'lat')::double precision;
        rule.location_lng := (item->>'lng')::double precision;
        if quest_kind = 'catch' then
          rule.catch_count := coalesce((item->>'catch_count')::integer,1);
          if rule.catch_count not between 1 and 5 then raise exception 'bad_quest'; end if;
        end if;
      end if;
    end if;
    if not private.city_hunt_point_in_area(h,rule.location_lat,rule.location_lng) then raise exception 'outside_area'; end if;
    if rule.name_zh is null or rule.name_en is null then raise exception 'bad_quest'; end if;

    rule.id := supplied_id;
    if old.quest_id is null or old.ordinal <> position or old.points <> points or rule is distinct from previous then
      rule.id := gen_random_uuid();
      insert into private.quest_rules select (rule).*;
      -- Activate after the whole ordered set is known. Running players retain the previous IDs.
      insert into private.city_hunt_located_quests(hunt_id,quest_id,ordinal,points,retired_at,lineage_id)
      values(h.id,rule.id,position,points,clock_timestamp(),coalesce(old.lineage_id,old.quest_id));
    end if;
    chosen := array_append(chosen,rule.id);
  end loop;
  if h.style = 'challenge' and landmarks <> 1 then raise exception 'landmark_quest'; end if;
  return chosen;
end $$;

create or replace function public.admin_city_hunt_save(p_id text,p_region text,p_hunt jsonb,p_quests jsonb,
  p_status text default null,p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  h public.hunts := private.city_hunt_lock_edit(p_id);
  c private.game_regions;
  l public.public_capsule_spots;
  prior jsonb;
  slug text;
  base_id text;
  suffix integer := 1;
  ids uuid[];
begin
  select * into c from private.game_regions where id = p_region and center_lat is not null and border is not null;
  if not found or (p_id is not null and (h.city_en is distinct from c.city or h.hidden_at is not null))
    then raise exception 'not_found'; end if;
  if jsonb_typeof(p_hunt) is distinct from 'object' then raise exception 'bad_hunt'; end if;
  if p_id is not null then prior := private.city_hunt_snapshot(p_id); end if;
  if p_id is null then
    if coalesce(p_status,'draft') not in ('draft','staff') then raise exception 'bad_status'; end if;
    h.status := coalesce(p_status,'draft');
  elsif p_status is not null and p_status <> h.status then
    if h.status not in ('draft','staff') or p_status not in ('draft','staff') then raise exception 'bad_status'; end if;
    h.status := p_status;
  end if;
  h.style := coalesce(p_hunt->>'style',h.style,'challenge');
  h.route_mode := coalesce(p_hunt->>'route_mode',h.route_mode,'ordered');
  h.pickup_radius_m := coalesce((p_hunt->>'pickup_radius_m')::integer,h.pickup_radius_m,100);
  if h.style not in ('challenge','orienteering') then raise exception 'bad_style'; end if;
  if h.route_mode not in ('any','ordered') then raise exception 'bad_route_mode'; end if;
  if h.pickup_radius_m not between 20 and 100 or h.pickup_radius_m % 5 <> 0
  then raise exception 'bad_pickup_radius'; end if;
  h.city_en := c.city;
  h.name_zh := coalesce(nullif(btrim(p_hunt->>'name_zh'),''),h.name_zh,c.name_zh || '城市定向');
  h.name_en := coalesce(nullif(btrim(p_hunt->>'name_en'),''),h.name_en,c.name_en || ' City Hunt');
  h.starts_at := coalesce((p_hunt->>'starts_at')::timestamptz,h.starts_at,clock_timestamp());
  h.ends_at := coalesce((p_hunt->>'ends_at')::timestamptz,h.ends_at,'infinity');
  h.time_limit_min := coalesce((p_hunt->>'time_limit_min')::integer,h.time_limit_min,60);
  h.reward_xp := coalesce((p_hunt->>'reward_xp')::integer,h.reward_xp,300);
  h.reward_gold := coalesce((p_hunt->>'reward_gold')::integer,h.reward_gold,5);
  h.repeat_xp := coalesce((p_hunt->>'repeat_xp')::integer,h.repeat_xp,50);
  if not isfinite(h.starts_at) or h.ends_at <= h.starts_at or h.time_limit_min < 1
    or h.reward_xp < 1 or h.reward_gold < 0 or h.repeat_xp < 0 then raise exception 'bad_hunt'; end if;
  h.landmark := coalesce((p_hunt->>'landmark_id')::uuid,h.landmark);
  l := private.city_hunt_landmark(h);
  h.area_lat := coalesce((p_hunt#>>'{area,lat}')::double precision,h.area_lat,l.lat);
  h.area_lng := coalesce((p_hunt#>>'{area,lng}')::double precision,h.area_lng,l.lng);
  h.area_radius_m := coalesce((p_hunt#>>'{area,radius_m}')::integer,h.area_radius_m,1000);
  h.keeper_lat := coalesce((p_hunt#>>'{keeper,lat}')::double precision,h.keeper_lat,l.lat);
  h.keeper_lng := coalesce((p_hunt#>>'{keeper,lng}')::double precision,h.keeper_lng,l.lng);
  h.keeper_spot_zh := coalesce(nullif(btrim(p_hunt#>>'{keeper,spot_zh}'),''),h.keeper_spot_zh,l.name_zh);
  h.keeper_spot_en := coalesce(nullif(btrim(p_hunt#>>'{keeper,spot_en}'),''),h.keeper_spot_en,l.name_en);
  -- Existing circles can cross the mapped city border (Senado does).
  -- Validate the full circle when it is first drawn or its geometry changes.
  perform private.city_hunt_validate_area(h,c,p_id is null or
    (h.area_lat,h.area_lng,h.area_radius_m) is distinct from
    ((prior#>>'{hunt,area_lat}')::double precision,(prior#>>'{hunt,area_lng}')::double precision,
      (prior#>>'{hunt,area_radius_m}')::integer));

  if p_id is null then
    slug := trim(both '-' from regexp_replace(lower(h.name_en),'[^a-z0-9]+','-','g'));
    base_id := c.id || '-' || coalesce(nullif(left(slug,60),''),'hunt') || '-' ||
      to_char(h.starts_at at time zone c.timezone,'YYYYMM');
    h.id := base_id;
    while exists (select 1 from public.hunts where id = h.id) loop
      suffix := suffix + 1;
      h.id := base_id || '-' || suffix;
    end loop;
    insert into public.hunts(id,kind,status,name_zh,name_en,city_zh,city_en,reset_timezone,starts_at,ends_at,
      time_limit_min,reward_xp,reward_gold,repeat_xp,landmark,area_lat,area_lng,area_radius_m,
      keeper_lat,keeper_lng,keeper_spot_zh,keeper_spot_en,style,route_mode,pickup_radius_m)
    values (h.id,'system',h.status,h.name_zh,h.name_en,c.name_zh,c.city,c.timezone,h.starts_at,h.ends_at,
      h.time_limit_min,h.reward_xp,h.reward_gold,h.repeat_xp,h.landmark,h.area_lat,h.area_lng,h.area_radius_m,
      h.keeper_lat,h.keeper_lng,h.keeper_spot_zh,h.keeper_spot_en,h.style,h.route_mode,h.pickup_radius_m);
    insert into private.city_hunt_settings(hunt_id,located_only) values(h.id,true);
  else
    perform private.city_hunt_store(h);
    update private.city_hunt_settings set located_only = true where hunt_id = h.id;
  end if;
  ids := private.city_hunt_save_quests(h,c,l,p_quests);
  perform private.city_hunt_select_quests(h.id,ids);
  perform private.admin_log('city_hunt.save','city_hunt',h.id,h.name_en,prior,private.city_hunt_snapshot(h.id),p_note);
  return public.admin_city_hunt(h.id);
end $$;

create or replace function public.admin_city_hunt_set_status(p_id text,p_status text,p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  h public.hunts := private.city_hunt_lock_edit(p_id);
  c private.game_regions;
  l public.public_capsule_spots;
  prior jsonb;
begin
  if h.id is null or h.hidden_at is not null then raise exception 'not_found'; end if;
  if not coalesce((h.status,p_status) in (('draft','staff'),('staff','draft'),
    ('staff','live'),('live','staff')),false) then raise exception 'bad_status'; end if;
  prior := private.city_hunt_snapshot(h.id);
  h.status := p_status;
  if p_status = 'live' then
    perform private.city_hunt_assert_overlap(h);
    l := private.city_hunt_landmark(h);
    -- Earlier City Hunts may use areas outside the newly enforced border.
    -- Keep their existing settings publishable when returning from Staff only.
    if not (prior->>'was_live')::boolean then
      select * into strict c from private.game_regions where city = h.city_en;
      perform private.city_hunt_validate_area(h,c,true);
      if h.style = 'challenge' and not private.city_hunt_point_in_area(h,l.lat,l.lng) then raise exception 'outside_area'; end if;
    end if;
    update private.city_hunt_settings set first_live_at = coalesce(first_live_at,clock_timestamp())
      where hunt_id = h.id;
  end if;
  perform private.city_hunt_store(h);
  perform private.admin_log('city_hunt.status','city_hunt',h.id,h.name_en,prior,private.city_hunt_snapshot(h.id),p_note);
  return public.admin_city_hunt(h.id);
end $$;

create or replace function private.admin_undo_before_walk_organizers(p_action_id bigint,p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  event private.admin_actions;
  h public.hunts;
  current_state jsonb;
  expected_state jsonb;
  old_ids uuid[];
  result jsonb;
begin
  select * into event from private.admin_actions where id = p_action_id;
  if event.target_type is distinct from 'city_hunt' then
    return private.admin_undo_before_city_hunts(p_action_id,p_note);
  end if;
  h := private.city_hunt_lock_edit(event.target_id);
  if event.action not in ('city_hunt.save','city_hunt.status','city_hunt.delete')
    then raise exception 'not_undoable'; end if;
  current_state := private.city_hunt_snapshot(h.id);
  expected_state := event.after;
  -- Previous City Hunt snapshots recorded the unused route_mode column as any.
  -- Those hunts enforced ordered play and had no style choice.
  if not (expected_state->'hunt' ? 'style') then
    expected_state := jsonb_set(expected_state, '{hunt,style}', '"challenge"');
    expected_state := jsonb_set(expected_state, '{hunt,route_mode}', '"ordered"');
  end if;
  if not (expected_state->'hunt' ? 'pickup_radius_m') then
    expected_state := jsonb_set(expected_state, '{hunt,pickup_radius_m}', 'null');
  end if;
  if current_state is distinct from expected_state or exists (
    select 1 from private.admin_actions a where a.target_type = 'city_hunt'
      and a.target_id = h.id and a.id > event.id and a.action <> 'city_hunt.reset_mine'
  ) then raise exception 'stale'; end if;

  if event.before is null then
    h.hidden_at := clock_timestamp();
  else
    h := jsonb_populate_record(null::public.hunts,event.before->'hunt');
    if h.style is null then h.style := 'challenge'; h.route_mode := 'ordered'; end if;
    select array(select jsonb_array_elements_text(event.before->'quests')::uuid) into old_ids;
    perform private.city_hunt_select_quests(h.id,old_ids);
    update private.city_hunt_settings set located_only = (event.before->>'located_only')::boolean
      where hunt_id = h.id;
    -- Once a hunt has been Live it remains historically Live even after Undo.
  end if;
  perform private.city_hunt_store(h);
  perform private.admin_log('undo','city_hunt',h.id,h.name_en,current_state,
    private.city_hunt_snapshot(h.id) || jsonb_build_object('undo_of',event.id),p_note);
  if h.hidden_at is null then result := public.admin_city_hunt(h.id);
  else result := jsonb_build_object('id',h.id,'deleted',true); end if;
  return result;
end $$;

create or replace function private.private_hunt_draft(h hunts)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'name', h.name_en, 'description', h.description, 'cover', h.cover, 'route_mode', h.route_mode,
    'leaderboard_visible', h.leaderboard_visible, 'starts_at', h.starts_at, 'ends_at', h.ends_at,
    'time_limit_min', h.time_limit_min, 'guide_mode',h.guide_mode,'guide_lat',h.guide_lat,'guide_lng',h.guide_lng,
    'pickup_radius_m',coalesce(h.pickup_radius_m,100),
    'style', h.style, 'play_mode', h.play_mode, 'capsule_open_at', h.capsule_open_at)
    || case when h.group_capsule_id is not null then jsonb_build_object('group_capsule_id', h.group_capsule_id)
      else '{}'::jsonb end
$function$;

create or replace function private.private_hunt_apply_draft(p_hunt text, p_draft jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  h public.hunts := private.private_hunt_lock_managed(p_hunt);
  draft record;
begin
  if h.status = 'closed'
  then raise exception 'closed'; end if;
  select * into draft from jsonb_to_record(p_draft) as d(
    name text, description text, cover text, route_mode text, leaderboard_visible boolean,
    starts_at timestamptz, ends_at timestamptz, time_limit_min integer, guide_mode text, guide_lat double precision, guide_lng double precision, pickup_radius_m integer,
    play_mode text, capsule_open_at timestamptz, style text);
  draft.guide_mode := coalesce(draft.guide_mode,h.guide_mode);
  if not (p_draft ? 'guide_mode') then draft.guide_lat:=h.guide_lat; draft.guide_lng:=h.guide_lng; end if;
  if nullif(btrim(draft.name), '') is null then raise exception 'name required'; end if;
  -- A missing or null draft value keeps the stored radius. Keep a legacy NULL
  -- when the new client sends the same effective 100 m.
  draft.pickup_radius_m := coalesce(draft.pickup_radius_m,h.pickup_radius_m);
  if draft.pickup_radius_m is not null
    and (draft.pickup_radius_m not between 20 and 100 or draft.pickup_radius_m % 5 <> 0)
  then raise exception 'bad_pickup_radius'; end if;
  if coalesce(draft.pickup_radius_m,100) = coalesce(h.pickup_radius_m,100)
  then draft.pickup_radius_m := h.pickup_radius_m; end if;

  if p_draft ? 'play_mode' and (draft.play_mode is null or draft.play_mode not in ('on_foot', 'from_home'))
  then raise exception 'bad_play_mode'; end if;
  draft.play_mode := coalesce(draft.play_mode, h.play_mode);
  draft.style := coalesce(draft.style,h.style);
  if draft.style not in ('challenge','orienteering') then raise exception 'bad_style'; end if;
  if draft.style = 'orienteering' and draft.play_mode <> 'on_foot' then raise exception 'on_foot_required'; end if;
  if not (p_draft ? 'capsule_open_at') then draft.capsule_open_at := h.capsule_open_at; end if;
  if h.group_capsule_id is not null and draft.capsule_open_at is distinct from h.capsule_open_at
  then raise exception 'memory_locked' using errcode = 'PT409'; end if;
  if draft.capsule_open_at is not null
    and (not isfinite(draft.capsule_open_at)
      or (h.status = 'published' and draft.capsule_open_at <= draft.ends_at))
  then raise exception 'bad_capsule_open_at'; end if;

  if private.private_hunt_locked(h.id)
    and (h.starts_at, h.ends_at, h.route_mode, h.time_limit_min,h.guide_mode,h.guide_lat,h.guide_lng,h.pickup_radius_m,
         h.play_mode,h.capsule_open_at,h.style) is distinct from
        (draft.starts_at, draft.ends_at, draft.route_mode, draft.time_limit_min,draft.guide_mode,draft.guide_lat,draft.guide_lng,draft.pickup_radius_m,
         draft.play_mode,draft.capsule_open_at,draft.style)
  then raise exception 'hunt_locked' using errcode = 'PT409'; end if;
  if (isfinite(draft.starts_at) and isfinite(draft.ends_at)
    and draft.ends_at > now() and draft.ends_at > draft.starts_at) is not true
  then raise exception 'bad_window'; end if;
  if h.status = 'published' and draft.play_mode = 'from_home' then
    perform private.check_from_home_route(h.id);
  end if;
  if h.status = 'published' and draft.style = 'orienteering' then
    perform private.check_orienteering_route(h.id);
  end if;
  update public.hunts set name_en = btrim(draft.name), name_zh = btrim(draft.name),
    description = coalesce(draft.description, ''), cover = draft.cover,
    route_mode = draft.route_mode, leaderboard_visible = draft.leaderboard_visible,
    starts_at = draft.starts_at, ends_at = draft.ends_at, time_limit_min = draft.time_limit_min, guide_mode=draft.guide_mode,guide_lat=draft.guide_lat,guide_lng=draft.guide_lng,
    pickup_radius_m = draft.pickup_radius_m,
    play_mode = draft.play_mode, capsule_open_at = draft.capsule_open_at, style = draft.style
  where id = h.id;
end $function$;

create or replace function public.private_hunt_publish(p_hunt text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  h public.hunts := private.private_hunt_lock_managed(p_hunt);
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea;
  code text;
begin
  if h.status = 'closed' or h.ends_at <= now()
     or not exists (select 1 from public.private_hunt_quests where hunt_id = h.id)
  then raise exception 'not_ready'; end if;
  if h.capsule_open_at <= h.ends_at then raise exception 'bad_capsule_open_at'; end if;
  if h.style = 'orienteering' then perform private.check_orienteering_route(h.id); end if;
  if h.play_mode = 'from_home' then perform private.check_from_home_route(h.id); end if;
  if h.play_mode = 'on_foot' and h.guide_mode='near' and not exists(select 1 from public.private_hunt_quests where hunt_id=h.id and location_lat is not null) then raise exception 'area_required'; end if;
  if h.join_code is not null then
    return jsonb_build_object('join_code', h.join_code);
  end if;
  for attempt in 1..8 loop
    bytes := extensions.gen_random_bytes(6);
    select string_agg(substr(alphabet, 1 + get_byte(bytes, i) % 32, 1), '' order by i)
      into code from generate_series(0, 5) i;
    begin
      update public.hunts set status = 'published', join_code = code where id = h.id;
      return jsonb_build_object('join_code', code);
    exception when unique_violation then
      -- Another hunt owns this code. Draw a fresh one.
    end;
  end loop;
  raise exception 'could not allocate join code';
end $function$;

create or replace function public.private_hunt_quest_save(p_hunt text, p_quest jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h public.hunts;
declare w public.private_hunt_quests;
declare existing public.private_hunt_quests;
declare r private.quest_rules;
declare post public.public_capsule_spots;
declare requested text := coalesce(p_quest->>'type',p_quest->>'quest_type');
declare pool uuid := (p_quest->>'pool_id')::uuid;
begin
  h:=private.private_hunt_lock_managed(p_hunt);
  if requested is null or requested not in ('arrive','puzzle','question','price','catch','landmark')
  then raise exception 'bad_rule'; end if;
  if h.status='closed' or (h.status='published' and h.ends_at<=now()) then raise exception 'closed'; end if;
  if private.private_hunt_locked(h.id) then raise exception 'hunt_locked' using errcode='PT409'; end if;
  w:=jsonb_populate_record(null::public.private_hunt_quests,p_quest);
  if w.id is not null then
    select * into existing from public.private_hunt_quests where id=w.id and hunt_id=h.id;
    if not found then raise exception 'not allowed' using errcode='42501'; end if;
  elsif exists(select 1 from public.private_hunt_quests where hunt_id=h.id offset 29)
  then raise exception 'too_many';
  end if;

  if h.status = 'published' and h.style = 'orienteering'
    and (requested <> 'arrive' or w.arrive_check = 'gps_qr')
  then raise exception 'flags_only'; end if;
  if h.status = 'published' and h.play_mode = 'from_home' then
    perform private.check_from_home_quest(requested, w.arrive_check);
  end if;
  if requested in ('arrive','puzzle') then
    if (w.location_lat between -90 and 90 and w.location_lng between -180 and 180) is not true
    then raise exception 'bad_rule'; end if;
    perform private.private_hunt_quest_save_legacy(p_hunt,
      p_quest || jsonb_build_object('quest_type',requested,'name',coalesce(w.name,p_quest->>'name_en'),'catch_count',null));
    if existing.rule_id is not null then
      update public.private_hunt_quests set rule_id=null where id=existing.id;
      delete from private.quest_rules where id=existing.rule_id;
    end if;
    return;
  end if;

  if requested in ('question','price') then
    r:=private.quest_rule_from_pool(pool,requested::private.quest_type);
  else
    if (w.location_lat between -90 and 90 and w.location_lng between -180 and 180) is not true
    then raise exception 'bad_rule'; end if;
    r.type:=requested::private.quest_type;
    r.location_lat:=w.location_lat;
    r.location_lng:=w.location_lng;
    if requested='landmark' then
      select * into post from public.public_capsule_spots
      where kind='landmark' and game_enabled and hidden_at is null
        and (p_quest->>'landmark_id' is null or id=(p_quest->>'landmark_id')::uuid)
        and public.distance_m(lat,lng,w.location_lat,w.location_lng)<=2000
      order by public.distance_m(lat,lng,w.location_lat,w.location_lng),id limit 1;
      if post.id is null then raise exception 'bad_rule'; end if;
      r.landmark_id:=post.id;
      r.location_lat:=post.lat;
      r.location_lng:=post.lng;
      r.name_zh:=post.name_zh;
      r.name_en:=post.name_en;
    else
      r.catch_count:=coalesce(w.catch_count,3);
      if r.catch_count not between 1 and 5 then raise exception 'bad_rule'; end if;
    end if;
  end if;
  r.name_en:=coalesce(nullif(btrim(p_quest->>'name_en'),''),nullif(btrim(w.name),''),r.name_en);
  r.name_zh:=coalesce(nullif(btrim(p_quest->>'name_zh'),''),r.name_zh,r.name_en);
  r.image:=coalesce(nullif(w.image,''),r.image,'tpl:park');
  if r.name_en is null or w.ordinal is null or w.points is null then raise exception 'bad_rule'; end if;
  r.id:=gen_random_uuid();
  w.id:=coalesce(w.id,gen_random_uuid());
  insert into private.quest_rules select r.*;
  insert into public.private_hunt_quests
    (id,hunt_id,ordinal,location_lat,location_lng,name,quest_type,points,description,image,arrive_check,catch_count,rule_id)
  values(w.id,h.id,w.ordinal,r.location_lat,r.location_lng,left(r.name_en,60),requested,w.points,
    coalesce(w.description,''),coalesce(nullif(w.image,''),'tpl:park'),'gps',r.catch_count,r.id)
  on conflict(id) do update set
    (ordinal,location_lat,location_lng,name,quest_type,points,description,image,arrive_check,catch_count,rule_id,puzzle_kind,choices)=
    (excluded.ordinal,excluded.location_lat,excluded.location_lng,excluded.name,excluded.quest_type,
     excluded.points,excluded.description,excluded.image,excluded.arrive_check,excluded.catch_count,excluded.rule_id,null,null);
  delete from private.private_hunt_quest_secrets where quest_id=w.id;
  delete from private.quest_rules where id=existing.rule_id;
end $function$;

create or replace function private.private_hunt_player_object(h hunts, m private_hunt_members)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select private.private_hunt_draft(h) || jsonb_build_object(
    'id', h.id, 'join_code', h.join_code, 'status', h.status,
    'area', case when m.user_id is not null then private.private_hunt_area(h.id) end,
    'joined_at', m.joined_at, 'finished_at', m.finished_at, 'points', coalesce(m.points, 0),
    'punches',case when m.user_id is not null then private.private_hunt_punches(h.id,m.user_id) else '[]'::jsonb end,
    'duration_s',case when m.finished_at is not null
      then floor(extract(epoch from m.finished_at-m.started_at))::integer end,
    'reward_collected_at',case when m.finished_at is not null then m.reward_collected_at end, 'started_at',m.started_at, 'run_started_at', m.started_at,
    'run_ends_at', case when m.started_at is not null then
      least(h.ends_at, m.started_at + make_interval(mins => h.time_limit_min)) end,
    'quests', coalesce((
      select jsonb_agg((to_jsonb(w) - 'hunt_id' - 'rule_id') || jsonb_build_object(
        'caught_count',coalesce(c.catch_count,0), 'done_at', c.completed_at, 'tries', coalesce(c.tries, 0), 'wait_until', c.wait_until)
        || case when w.quest_type='restore' then '{}'::jsonb else
          private.quest_json(w.id,w.ordinal,private.private_quest_rule(w),w.points,c.completed_at is not null,
            c.completed_at is null and private.private_quest_is_locked(h,m,w.ordinal),c.tries) end
        order by w.ordinal)
      from public.private_hunt_quests w
      left join public.private_hunt_quest_progress c on c.quest_id = w.id and c.user_id = m.user_id
      where w.hunt_id = h.id and m.user_id is not null
    ), '[]'::jsonb),
    -- A preview preserves the older empty quests array. The shared array
    -- describes pins from a valid invite, locked until the player starts.
    'quest_objects',coalesce((
      select jsonb_agg(private.quest_json(w.id,w.ordinal,private.private_quest_rule(w),w.points,
        c.completed_at is not null,
        c.completed_at is null and private.private_quest_is_locked(h,m,w.ordinal),c.tries) order by w.ordinal)
      from public.private_hunt_quests w
      left join public.private_hunt_quest_progress c on c.quest_id=w.id and c.user_id=m.user_id
      where w.hunt_id=h.id and w.quest_type<>'restore'
    ),'[]'::jsonb))
$function$;

create or replace function public.quest_dungeon_start(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  player uuid := auth.uid();
  quest_context text := payload->>'context';
  selected_quest uuid := (payload->>'quest_id')::uuid;
  site private.quest_dungeon_site;
  attempt private.quest_dungeon_attempts;
begin
  if player is null then raise exception 'not_allowed'; end if;
  site := private.quest_dungeon_at(quest_context, selected_quest, (payload->>'capsule_id')::uuid);
  if private.quest_at_pin(site.rule, (payload->>'lat')::double precision,
      (payload->>'lng')::double precision, (payload->>'accuracy')::double precision,
      case quest_context
        when 'private_hunt' then (select private.hunt_pickup_radius(h) from public.hunts h where h.id = site.hunt_id)
        when 'city_hunt' then private.city_run_pickup_radius(site.hunt_id,player,site.run_at)
      end) is not true
  then raise exception 'too_far'; end if;

  delete from private.quest_dungeon_attempts a
  where a.user_id = player and a.context = quest_context and a.quest_id = selected_quest
    and a.finished_at is null and a.run_at <> site.run_at;
  select a.* into attempt from private.quest_dungeon_attempts a
  where a.user_id = player and a.context = quest_context and a.quest_id = selected_quest and a.finished_at is null;

  if not found then
    insert into private.quest_dungeon_attempts (user_id, context, quest_id, hunt_id, capsule_id, run_at, started_at)
    values (player, quest_context, selected_quest, site.hunt_id, site.capsule_id, site.run_at, clock_timestamp())
    returning * into attempt;
  end if;
  return jsonb_build_object('attempt_id', attempt.id, 'min_seconds', 4);
end
$function$;

create or replace function public.quest_dungeon_finish(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  player uuid := auth.uid();
  attempt_id uuid := (payload->>'attempt_id')::uuid;
  won boolean;
  attempt private.quest_dungeon_attempts;
  site private.quest_dungeon_site;
  h public.hunts;
  w public.private_hunt_quests;
  p public.city_hunt_quest_progress;
  stop private.capsule_route_stops;
  at_time timestamptz;
begin
  if player is null then raise exception 'not_allowed'; end if;
  if jsonb_typeof(payload->'won') is distinct from 'boolean' then raise exception 'bad_rule'; end if;
  won := (payload->>'won')::boolean;
  select * into attempt from private.quest_dungeon_attempts a where a.id = attempt_id and a.user_id = player;
  if not found then raise exception 'not_started'; end if;
  if attempt.finished_at is not null then raise exception 'already_done'; end if;

  site := private.quest_dungeon_at(attempt.context, attempt.quest_id, attempt.capsule_id);
  -- Re-read after taking the parent lock. Reset and finish use the same lock order.
  select * into attempt from private.quest_dungeon_attempts a where a.id = attempt_id and a.user_id = player for update;
  if not found or attempt.run_at <> site.run_at then raise exception 'not_started'; end if;
  if attempt.finished_at is not null then raise exception 'already_done'; end if;
  if attempt.context = 'private_hunt' then
    select * into strict h from public.hunts where id = site.hunt_id;
  end if;
  if private.quest_at_pin(site.rule, (payload->>'lat')::double precision,
      (payload->>'lng')::double precision, (payload->>'accuracy')::double precision,
      case attempt.context
        when 'private_hunt' then private.hunt_pickup_radius(h)
        when 'city_hunt' then private.city_run_pickup_radius(site.hunt_id,player,site.run_at)
      end) is not true
  then raise exception 'too_far'; end if;
  at_time := clock_timestamp();
  if at_time < attempt.started_at + interval '4 seconds' then raise exception 'too_fast'; end if;

  if won then
    case attempt.context
    when 'private_hunt' then
      select * into strict w from public.private_hunt_quests where id = attempt.quest_id and hunt_id = h.id;
      perform private.private_quest_finish(h, w, at_time, site.points, 0);
    when 'route' then
      select * into strict stop from private.capsule_route_stops
        where quest_id = attempt.quest_id and capsule_id = site.capsule_id;
      perform private.complete_capsule_route_stop(stop);
    when 'city_hunt' then
      select * into strict p from public.city_hunt_quest_progress where hunt_id = site.hunt_id and user_id = player;
      p := private.city_hunt_prepare_located_progress(p, private.city_hunt_run(p));
      insert into private.city_hunt_located_progress (quest_id, user_id, run_at, caught, completed_at)
      values (attempt.quest_id, player, site.run_at, (site.rule).catch_count, at_time)
      on conflict (quest_id, user_id) do update set
        run_at = excluded.run_at, tries = 0, wait_until = null,
        caught = excluded.caught, completed_at = excluded.completed_at;
    end case;
  end if;

  update private.quest_dungeon_attempts set finished_at = at_time where id = attempt.id;
  return jsonb_build_object('ok', won, 'done', won, 'points', case when won then site.points else 0 end);
end
$function$;

create or replace function private.quest_record_landmark(p_post uuid, p_lat double precision, p_lng double precision)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare w public.private_hunt_quests;
declare q private.city_hunt_located_quests;
declare h public.hunts;
declare m public.private_hunt_members;
declare p public.city_hunt_quest_progress;
declare route_stop private.capsule_route_stops;
declare sealed public.capsules;
declare route_rule private.quest_rules;
begin
  for w in select wp.* from public.private_hunt_quests wp join private.quest_rules r on r.id=wp.rule_id
    join public.private_hunt_members member on member.hunt_id=wp.hunt_id and member.user_id=auth.uid()
    where r.landmark_id=p_post order by wp.hunt_id,wp.ordinal
  loop
    select * into h from public.hunts where id=w.hunt_id and hidden_at is null for share;
    if not found then continue; end if;
    select * into m from public.private_hunt_members where hunt_id=h.id and user_id=auth.uid() for update;
    if not found or private.private_quest_is_locked(h,m,w.ordinal) or m.finished_at is not null
      or not private.quest_at_pin(private.private_quest_rule(w),p_lat,p_lng,1,private.hunt_pickup_radius(h))
    then continue; end if;
    perform private.private_quest_finish(h,w,clock_timestamp(),w.points,0);
  end loop;

  for q in select cq.* from private.city_hunt_located_quests cq join private.quest_rules r on r.id=cq.quest_id
    join public.city_hunt_quest_progress progress on progress.hunt_id=cq.hunt_id and progress.user_id=auth.uid()
    where r.landmark_id=p_post
  loop
    select * into h from public.hunts where id=q.hunt_id;
    select * into p from public.city_hunt_quest_progress where hunt_id=h.id and user_id=auth.uid() for update;
    if p.located_run_at is distinct from p.checked_in_at or private.city_quest_locked(h,q,p)
      or private.city_quest_done(q,p)
      or not private.quest_at_pin((select r from private.quest_rules r where r.id=q.quest_id),
        p_lat,p_lng,1,private.city_run_pickup_radius(h.id,p.user_id,p.checked_in_at))
    then continue; end if;
    insert into private.city_hunt_located_progress(quest_id,user_id,run_at,completed_at)
    values(q.quest_id,auth.uid(),p.checked_in_at,clock_timestamp())
    on conflict(quest_id,user_id) do update set run_at=excluded.run_at,completed_at=excluded.completed_at;
  end loop;

  for route_stop in
    select s.* from private.capsule_route_stops s
    join private.quest_rules r on r.id=s.quest_id
    join public.capsules c on c.id=s.capsule_id
    where c.recipient=auth.uid() and r.landmark_id=p_post
      and s.ordinal=c.route_done+1 and s.activated_at is not null and s.completed_at is null
    order by c.id
  loop
    select * into sealed from public.capsules where id=route_stop.capsule_id and recipient=auth.uid() for update;
    if not found or route_stop.ordinal<>sealed.route_done+1 then continue; end if;
    select * into strict route_rule from private.quest_rules where id=route_stop.quest_id;
    if private.quest_at_pin(route_rule,p_lat,p_lng,1) then
      perform private.complete_capsule_route_stop(route_stop);
    end if;
  end loop;
end $function$;

-- Keep server-generated run summaries after a later run reuses the progress
-- rows. GPS points are written only by the player's explicit save call.
create table private.hunt_finished_runs (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('private','city')),
  hunt_id text not null references public.hunts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  started_at timestamptz not null,
  finished_at timestamptz not null check (finished_at >= started_at),
  area jsonb,
  punches jsonb not null,
  points jsonb,
  unique (kind,hunt_id,user_id,started_at)
);
create index hunt_finished_runs_user_idx on private.hunt_finished_runs(user_id);
alter table private.hunt_finished_runs enable row level security;
revoke all on private.hunt_finished_runs from public,anon,authenticated,service_role;

create function private.record_hunt_finish(
  p_kind text,p_hunt text,p_user uuid,p_start timestamptz,p_finish timestamptz
)
returns void language plpgsql set search_path = '' as $$
declare
  area jsonb;
  punches jsonb;
begin
  if p_start is null or p_finish is null then return; end if;
  if p_kind = 'private' then
    if not exists (select from public.hunts where id=p_hunt and play_mode='on_foot') then return; end if;
    area := private.private_hunt_area(p_hunt);
    punches := private.private_hunt_punches(p_hunt,p_user);
  else
    select jsonb_build_object('lat',h.area_lat,'lng',h.area_lng,'radius_m',h.area_radius_m),
      private.city_hunt_punches(p_user,p_start,s.quest_ids) into area,punches
    from public.hunts base
    cross join lateral private.city_hunt_run_hunt(base,(
      select s from private.city_hunt_run_settings s
      where (s.hunt_id,s.user_id,s.run_at)=(p_hunt,p_user,p_start)
    )) h
    left join private.city_hunt_run_settings s
      on (s.hunt_id,s.user_id,s.run_at)=(p_hunt,p_user,p_start)
    where base.id=p_hunt;
  end if;
  insert into private.hunt_finished_runs(kind,hunt_id,user_id,started_at,finished_at,area,punches)
    values (p_kind,p_hunt,p_user,p_start,p_finish,area,coalesce(punches,'[]'::jsonb))
    on conflict (kind,hunt_id,user_id,started_at) do nothing;
end $$;

create function private.hunt_finish_history()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    delete from private.hunt_finished_runs
    where (kind,hunt_id,user_id)=(tg_argv[0],old.hunt_id,old.user_id);
    return old;
  end if;
  if new.finished_at is not null and new.finished_at is distinct from old.finished_at then
    if tg_argv[0] = 'private' then
      perform private.record_hunt_finish('private',new.hunt_id,new.user_id,new.started_at,new.finished_at);
    else
      perform private.record_hunt_finish('city',new.hunt_id,new.user_id,new.checked_in_at,new.finished_at);
    end if;
  end if;
  return new;
end $$;

create trigger private_hunt_finished_run after update of finished_at or delete
  on public.private_hunt_members for each row execute function private.hunt_finish_history('private');
create trigger city_hunt_finished_run after update of finished_at or delete
  on public.city_hunt_quest_progress for each row execute function private.hunt_finish_history('city');

-- Only the current completed run still has its original quest progress.
select private.record_hunt_finish('private',hunt_id,user_id,started_at,finished_at)
from public.private_hunt_members where finished_at is not null and started_at is not null;
select private.record_hunt_finish('city',hunt_id,user_id,checked_in_at,finished_at)
from public.city_hunt_quest_progress where finished_at is not null and checked_in_at is not null;

create function private.hunt_replay_member(p_kind text,p_hunt text,p_user uuid)
returns table(started_at timestamptz, finished_at timestamptz)
language sql stable set search_path = '' as $$
  select m.started_at,m.finished_at
  from public.private_hunt_members m join public.hunts h on h.id=m.hunt_id
  where p_kind='private' and m.hunt_id=p_hunt and m.user_id=p_user
    and h.hidden_at is null and h.play_mode='on_foot'
  union all
  select m.checked_in_at,m.finished_at
  from public.city_hunt_quest_progress m join public.hunts h on h.id=m.hunt_id
  where p_kind='city' and m.hunt_id=p_hunt and m.user_id=p_user
    and private.city_hunt_visible(h,p_user)
$$;

create function public.hunt_routes(p_kind text,p_hunt text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  finished timestamptz;
begin
  if player is null then raise exception 'not_allowed'; end if;
  if p_kind is null or p_kind not in ('private','city') then raise exception 'bad_hunt_kind'; end if;
  select m.finished_at into finished from private.hunt_replay_member(p_kind,p_hunt,player) m;
  if not found then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id',r.id,'user',r.user_id,'name',p.name,'avatar',p.avatar,'you',r.user_id=player,
      'started_at',r.started_at,'duration_s',floor(extract(epoch from r.finished_at-r.started_at))::integer,
      'points',r.points,'punches',coalesce((
        select jsonb_agg(jsonb_build_object('quest_id',q->>'quest_id',
          't',floor(extract(epoch from (q->>'at')::timestamptz-r.started_at))::integer)
          order by (q->>'ordinal')::integer)
        from jsonb_array_elements(r.punches) q where q->>'at' is not null
      ),'[]'::jsonb)
    ) order by r.finished_at-r.started_at,r.id)
    from private.hunt_finished_runs r join public.profiles p on p.id=r.user_id
    where r.kind=p_kind and r.hunt_id=p_hunt and r.points is not null
      and (r.user_id=player or (finished is not null and (p_kind='private' or exists (
        select from public.friendships f where (f.user_id,f.friend_id)=(player,r.user_id)
      ))))
  ),'[]'::jsonb);
end $$;

create function public.hunt_route_save(
  p_kind text,p_hunt text,p_points jsonb,p_started_at timestamptz default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  membership record;
  saved private.hunt_finished_runs;
  point jsonb;
  elapsed numeric;
  point_time numeric;
  previous_time numeric := -1;
  latitude numeric;
  longitude numeric;
begin
  if player is null then raise exception 'not_allowed'; end if;
  if p_kind is null or p_kind not in ('private','city') then raise exception 'bad_hunt_kind'; end if;
  select * into membership from private.hunt_replay_member(p_kind,p_hunt,player);
  if not found then raise exception 'not_joined'; end if;
  if p_started_at is null and membership.finished_at is null then raise exception 'not_finished'; end if;
  select * into saved from private.hunt_finished_runs
    where (kind,hunt_id,user_id,started_at)=(p_kind,p_hunt,player,coalesce(p_started_at,membership.started_at))
    for update;
  if not found then raise exception 'not_finished'; end if;
  if saved.points is not null then return jsonb_build_object('id',saved.id); end if;
  if jsonb_typeof(p_points) is distinct from 'array' then raise exception 'bad_route'; end if;
  if jsonb_array_length(p_points) not between 2 and 2000 or saved.area is null then raise exception 'bad_route'; end if;
  elapsed := extract(epoch from saved.finished_at-saved.started_at);
  for point in select value from jsonb_array_elements(p_points) loop
    if jsonb_typeof(point->'t') is distinct from 'number'
      or jsonb_typeof(point->'lat') is distinct from 'number'
      or jsonb_typeof(point->'lng') is distinct from 'number'
    then raise exception 'bad_route'; end if;
    point_time := (point->>'t')::numeric;
    latitude := (point->>'lat')::numeric;
    longitude := (point->>'lng')::numeric;
    if point_time < 0 or point_time > elapsed or point_time <= previous_time
      or latitude not between -90 and 90 or longitude not between -180 and 180
    then raise exception 'bad_route'; end if;
    if (public.distance_m((saved.area->>'lat')::double precision,(saved.area->>'lng')::double precision,
      latitude::double precision,longitude::double precision) <= (saved.area->>'radius_m')::double precision) is not true
    then raise exception 'bad_route'; end if;
    previous_time := point_time;
  end loop;
  -- Store only the three fields in the contract.
  update private.hunt_finished_runs set points = (
    select jsonb_agg(jsonb_build_object('t',p->'t','lat',p->'lat','lng',p->'lng') order by n)
    from jsonb_array_elements(p_points) with ordinality x(p,n)
  ) where id=saved.id;
  return jsonb_build_object('id',saved.id);
end $$;

create function public.hunt_route_delete(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  update private.hunt_finished_runs set points=null where id=p_id and user_id=auth.uid();
  if not found then raise exception 'not_found'; end if;
end $$;

create function public.hunt_finished_runs(p_kind text,p_hunt text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
begin
  if player is null then raise exception 'not_allowed'; end if;
  if p_kind is null or p_kind not in ('private','city') then raise exception 'bad_hunt_kind'; end if;
  if not exists (select from private.hunt_replay_member(p_kind,p_hunt,player)) then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('started_at',r.started_at,'finished_at',r.finished_at,
      'duration_s',floor(extract(epoch from r.finished_at-r.started_at))::integer,
      'punches',r.punches,'route_id',case when r.points is not null then r.id end) order by r.started_at desc)
    from private.hunt_finished_runs r where (r.kind,r.hunt_id,r.user_id)=(p_kind,p_hunt,player)
  ),'[]'::jsonb);
end $$;

revoke all on function private.city_hunt_punches(uuid,timestamptz,uuid[]),
  private.private_hunt_punches(text,uuid), private.check_orienteering_route(text),
  private.city_run_pickup_radius(text,uuid,timestamptz),
  private.record_hunt_finish(text,text,uuid,timestamptz,timestamptz), private.hunt_finish_history(),
  private.hunt_replay_member(text,text,uuid) from public,anon,authenticated,service_role;
revoke all on function public.hunt_routes(text,text),public.hunt_route_save(text,text,jsonb,timestamptz),
  public.hunt_route_delete(uuid),public.hunt_finished_runs(text,text) from public,anon,authenticated,service_role;
grant execute on function public.hunt_routes(text,text),public.hunt_route_save(text,text,jsonb,timestamptz),
  public.hunt_route_delete(uuid),public.hunt_finished_runs(text,text) to authenticated;
