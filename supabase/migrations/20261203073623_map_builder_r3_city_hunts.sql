-- Map Builder R3. Run snapshots and retired quest rules remain server-only.
alter table public.hunts drop constraint hunts_status_check;
update public.hunts set status = 'live' where kind = 'system' and status = 'published';
alter table public.hunts add constraint hunts_status_check check (
    (kind = 'private' and status in ('draft','published','closed'))
    or (kind = 'system' and status in ('draft','staff','live')));

create table private.city_hunt_settings (
  hunt_id text primary key references public.hunts(id) on delete cascade,
  first_live_at timestamptz,
  located_only boolean not null default false
);
insert into private.city_hunt_settings (hunt_id, first_live_at)
select id, starts_at from public.hunts where kind = 'system' and status = 'live';

alter table private.city_hunt_located_quests
  drop constraint city_hunt_located_quests_hunt_id_ordinal_key,
  add column retired_at timestamptz,
  add column lineage_id uuid;
create unique index city_hunt_current_ordinal
  on private.city_hunt_located_quests(hunt_id,ordinal) where retired_at is null;
create index city_hunt_all_quests on private.city_hunt_located_quests(hunt_id);

create table private.city_hunt_run_settings (
  hunt_id text not null references public.hunts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  run_at timestamptz not null,
  quest_ids uuid[] not null,
  time_limit_min integer,
  reward_xp integer not null,
  reward_gold integer not null,
  repeat_xp integer not null,
  located_only boolean not null,
  public_run boolean not null,
  primary key (hunt_id,user_id,run_at)
);

-- Keep funnel history across check-ins, including when located progress is reused.
create table private.city_hunt_funnel_events (
  hunt_id text not null references public.hunts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  event text not null,
  event_at timestamptz not null,
  duration_s integer,
  primary key (hunt_id,user_id,event,event_at)
);
alter table private.city_hunt_settings enable row level security;
alter table private.city_hunt_run_settings enable row level security;
alter table private.city_hunt_funnel_events enable row level security;
revoke all on private.city_hunt_settings, private.city_hunt_run_settings, private.city_hunt_funnel_events
  from public, anon, authenticated, service_role;

create function private.city_hunt_active_quests(p_hunt text)
returns uuid[] language sql stable set search_path = '' as $$
  select coalesce(array_agg(q.quest_id order by q.ordinal), '{}')
  from private.city_hunt_located_quests q
  where q.hunt_id = p_hunt and q.retired_at is null
$$;

insert into private.city_hunt_run_settings
select h.id, p.user_id, p.checked_in_at, private.city_hunt_active_quests(h.id),
  h.time_limit_min, h.reward_xp, h.reward_gold, h.repeat_xp, false,
  not exists (select 1 from private.admin_members a where a.user_id = p.user_id)
from public.city_hunt_quest_progress p
join public.hunts h on h.id = p.hunt_id and h.status = 'live'
where p.checked_in_at is not null;

create function private.city_hunt_visible(h public.hunts, p_user uuid)
returns boolean language sql stable set search_path = '' as $$
  select h.kind = 'system' and h.hidden_at is null and
    (h.status = 'live' or (h.status = 'staff' and exists
      (select 1 from private.admin_members a where a.user_id = p_user)))
$$;

create function private.city_hunt_run(p public.city_hunt_quest_progress)
returns private.city_hunt_run_settings language sql stable set search_path = '' as $$
  select s.* from private.city_hunt_run_settings s
  where s.hunt_id = p.hunt_id and s.user_id = p.user_id and s.run_at = p.checked_in_at
$$;

create function private.city_hunt_run_hunt(h public.hunts, s private.city_hunt_run_settings)
returns public.hunts language plpgsql immutable set search_path = '' as $$
begin
  if s.run_at is not null then
    h.time_limit_min := s.time_limit_min;
    h.reward_xp := s.reward_xp;
    h.reward_gold := s.reward_gold;
    h.repeat_xp := s.repeat_xp;
  end if;
  return h;
end $$;

create function private.city_hunt_record_located_completion()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.completed_at is not null then
    insert into private.city_hunt_funnel_events (hunt_id,user_id,event,event_at)
    select q.hunt_id,new.user_id,coalesce(q.lineage_id,q.quest_id)::text,new.run_at
    from private.city_hunt_located_quests q
    join private.city_hunt_run_settings s on s.hunt_id = q.hunt_id and s.user_id = new.user_id
      and s.run_at = new.run_at and s.public_run and q.quest_id = any(s.quest_ids)
    where q.quest_id = new.quest_id
    on conflict do nothing;
  end if;
  return new;
end $$;

-- Seed what the old tables still record. Later runs are captured as events.
insert into private.city_hunt_funnel_events (hunt_id,user_id,event,event_at,duration_s)
select p.hunt_id,p.user_id,'joined',greatest(p.joined_at,s.first_live_at),null::integer
from public.city_hunt_quest_progress p join private.city_hunt_settings s using (hunt_id)
where not exists (select 1 from private.admin_members a where a.user_id = p.user_id)
union all
select r.hunt_id,r.user_id,'checked_in',greatest(r.run_at,s.first_live_at),null
from private.city_hunt_run_settings r join private.city_hunt_settings s using (hunt_id) where r.public_run
union all
select r.hunt_id,r.user_id,'checked_in',greatest(r.started_at,s.first_live_at),null
from public.city_hunt_runs r join private.city_hunt_settings s using (hunt_id)
where not exists (select 1 from private.admin_members a where a.user_id = r.user_id)
union all
select r.hunt_id,r.user_id,'finished',greatest(r.finished_at,s.first_live_at),r.duration_s
from public.city_hunt_runs r join private.city_hunt_settings s using (hunt_id)
where not exists (select 1 from private.admin_members a where a.user_id = r.user_id)
union all
select p.hunt_id,p.user_id,'finished',greatest(p.finished_at,s.first_live_at),
  floor(extract(epoch from p.finished_at - p.checked_in_at))::integer
from public.city_hunt_quest_progress p join private.city_hunt_settings s using (hunt_id)
where p.finished_at is not null and not exists (select 1 from private.admin_members a where a.user_id = p.user_id)
union all
select q.hunt_id,c.user_id,q.quest_id::text,greatest(c.run_at,s.first_live_at),null
from private.city_hunt_located_progress c join private.city_hunt_located_quests q using (quest_id)
join private.city_hunt_settings s using (hunt_id)
where c.completed_at is not null and not exists (select 1 from private.admin_members a where a.user_id = c.user_id)
union all
select q.hunt_id,p.user_id,q.quest_id::text,greatest(p.checked_in_at,s.first_live_at),null
from private.city_hunt_located_quests q join private.city_hunt_settings s using (hunt_id)
join public.city_hunt_quest_progress p using (hunt_id)
where p.checked_in_at is not null and private.city_quest_done(q,p)
  and not exists (select 1 from private.admin_members a where a.user_id = p.user_id)
on conflict do nothing;

create trigger city_hunt_funnel_quest after insert or update of completed_at
on private.city_hunt_located_progress for each row execute function private.city_hunt_record_located_completion();

create or replace function public.city_hunt_join(p_hunt text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare h public.hunts;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into h from public.hunts where id = p_hunt and private.city_hunt_visible(hunts,auth.uid()) for share;
  if not found then raise exception 'unknown hunt'; end if;
  if h.ends_at <= now() then raise exception 'hunt closed'; end if;
  insert into public.city_hunt_quest_progress(hunt_id,user_id) values(h.id,auth.uid())
    on conflict do nothing;
  if found and h.status = 'live' and not private.admin_can('read') then
    insert into private.city_hunt_funnel_events(hunt_id,user_id,event,event_at)
    values(h.id,auth.uid(),'joined',clock_timestamp()) on conflict do nothing;
  end if;
  return private.city_hunt_object(h.id,auth.uid());
end $$;

create or replace function public.city_hunt_check_in(p_hunt text, p_lat double precision,
  p_lng double precision, p_accuracy double precision)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  h public.hunts;
  run_hunt public.hunts;
  p public.city_hunt_quest_progress;
  cfg private.game_config;
  started timestamptz;
  eligible boolean;
  located_only boolean;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into h from public.hunts where id = p_hunt and private.city_hunt_visible(hunts,auth.uid()) for share;
  if not found or now() < h.starts_at or now() >= h.ends_at then raise exception 'hunt closed'; end if;
  perform private.track_position(p_lat,p_lng,p_accuracy);
  select * into cfg from private.game_config where singleton;
  if public.distance_m(p_lat,p_lng,h.keeper_lat,h.keeper_lng) > cfg.action_radius_m then raise exception 'too_far'; end if;
  select * into p from public.city_hunt_quest_progress where hunt_id = h.id and user_id = auth.uid() for update;
  if not found then raise exception 'join first'; end if;
  run_hunt := private.city_hunt_run_hunt(h,private.city_hunt_run(p));

  if p.checked_in_at is null
    or (h.reset_timezone is not null and (p.finished_at is null or run_hunt.time_limit_min is not null)
      and private.city_hunt_local_day(h,p.checked_in_at) < private.city_hunt_local_day(h,now()))
    or (run_hunt.time_limit_min is not null and p.finished_at is null
      and now() >= private.city_hunt_run_end(run_hunt,p.checked_in_at)) then
    started := clock_timestamp();
    eligible := h.status = 'live' and not private.admin_can('read');
    select s.located_only into strict located_only from private.city_hunt_settings s where s.hunt_id = h.id;
    insert into private.city_hunt_run_settings values (h.id,auth.uid(),started,
      private.city_hunt_active_quests(h.id),h.time_limit_min,h.reward_xp,h.reward_gold,h.repeat_xp,located_only,eligible);
    delete from public.city_hunt_spin_credits where hunt_id = h.id and user_id = auth.uid();
    update public.city_hunt_quest_progress set checked_in_at = started, finished_at = null,
      spin_count = 0, restore_count = 0, landmark_count = 0,
      located_run_at = case when located_only then started end
    where hunt_id = h.id and user_id = auth.uid();
    if eligible then
      insert into private.city_hunt_funnel_events(hunt_id,user_id,event,event_at)
      values(h.id,auth.uid(),'joined',started),(h.id,auth.uid(),'checked_in',started) on conflict do nothing;
    end if;
  end if;
  return private.city_hunt_object(h.id,auth.uid());
end $$;

create or replace function private.city_quest_locked(h public.hunts,q private.city_hunt_located_quests,
  p public.city_hunt_quest_progress)
returns boolean language sql stable set search_path = '' as $$
  select not coalesce(private.city_hunt_visible(h,p.user_id),false)
    or now() < h.starts_at or now() >= h.ends_at or p.checked_in_at is null or p.finished_at is not null
    or now() >= private.city_hunt_run_end(private.city_hunt_run_hunt(h,s),p.checked_in_at)
    or not coalesce(q.quest_id = any(s.quest_ids),false)
    or exists(select 1 from private.city_hunt_located_quests e
      where e.quest_id = any(s.quest_ids) and e.ordinal < q.ordinal and not private.city_quest_done(e,p))
  from private.city_hunt_run(p) s
$$;

create or replace function public.city_hunt_quests(hunt_id text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  return coalesce((
    select jsonb_agg(private.quest_json(q.quest_id,q.ordinal,r,q.points,d.done,
      not d.done and private.city_quest_locked(h,q,p),c.tries) order by q.ordinal)
    from public.hunts h
    join public.city_hunt_quest_progress p on p.hunt_id = h.id and p.user_id = auth.uid()
    cross join lateral private.city_hunt_run(p) s
    join private.city_hunt_located_quests q on q.quest_id = any(s.quest_ids)
    join private.quest_rules r on r.id = q.quest_id
    left join private.city_hunt_located_progress c on c.quest_id = q.quest_id
      and c.user_id = p.user_id and c.run_at = p.checked_in_at
    cross join lateral (select private.city_quest_done(q,p) as done) d
    where h.id = city_hunt_quests.hunt_id and private.city_hunt_visible(h,auth.uid())
  ),'[]');
end $$;

create or replace function public.city_hunt_quest_attempt(payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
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
  if not private.quest_at_pin(r,lat,lng,accuracy) then raise exception 'too_far'; end if;
  if p.located_run_at is distinct from p.checked_in_at then
    -- Snapshot carried legacy progress once when a run first uses the new pins.
    -- Legacy actions after this point cannot advance located quests.
    insert into private.city_hunt_located_progress(quest_id,user_id,run_at,caught,completed_at)
    select e.quest_id,auth.uid(),p.checked_in_at,
      case when e.legacy_type='restore' and p.checked_in_at<e.available_since
        then least(coalesce(e.legacy_goal,0),p.restore_count) else 0 end,
      case when private.city_quest_done(e,p) then p.checked_in_at end
    from private.city_hunt_located_quests e where e.quest_id = any(snapshot.quest_ids)
    on conflict(quest_id,user_id) do update set run_at=excluded.run_at,tries=0,wait_until=null,
      caught=excluded.caught,completed_at=excluded.completed_at;
    update public.city_hunt_quest_progress set located_run_at=checked_in_at
      where hunt_id=h.id and user_id=auth.uid() returning * into p;
  end if;
  if private.city_quest_done(q,p) then raise exception 'already_done'; end if;
  if private.city_quest_locked(h,q,p) then raise exception 'locked'; end if;

  select * into c from private.city_hunt_located_progress
    where quest_id=q.quest_id and user_id=auth.uid() and run_at=p.checked_in_at;
  result:=private.quest_grade(r,payload->'answer',coalesce(c.tries,0),c.wait_until,clock_timestamp());
  if r.type='catch' then
    perform private.quest_start_spawns('city_hunt',q.quest_id,r,p.checked_in_at,r.catch_count-coalesce(c.caught,0),
      private.city_hunt_run_end(h,p.checked_in_at));
  elsif (result->>'done')::boolean or r.type in ('question','price') then
    insert into private.city_hunt_located_progress(quest_id,user_id,run_at,tries,wait_until,completed_at)
    values(q.quest_id,auth.uid(),p.checked_in_at,3-coalesce((result->>'tries_left')::int,3),
      case when r.type='question' and not (result->>'done')::boolean and (result->>'tries_left')::int=0
        then clock_timestamp()+interval '60 seconds' end,
      case when (result->>'done')::boolean then clock_timestamp() end)
    on conflict(quest_id,user_id) do update set run_at=excluded.run_at,tries=excluded.tries,
      wait_until=excluded.wait_until,completed_at=excluded.completed_at;
  end if;
  return result || jsonb_build_object('points',case when (result->>'done')::boolean and (result->>'ok')::boolean then q.points else 0 end);
end $$;

CREATE OR REPLACE FUNCTION public.city_hunt_finish(p_hunt text, p_lat double precision, p_lng double precision, p_accuracy double precision)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h public.hunts; p public.city_hunt_quest_progress; cfg private.game_config;
  required_spin integer; required_restore integer; required_landmark integer;
  paid integer := 0; gold integer := 0; first_finish boolean;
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
  if p.finished_at is not null then raise exception 'already finished'; end if;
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

  insert into public.city_hunt_passport_stamps(hunt_id,user_id,first_at)
    values(h.id,auth.uid(),finished) on conflict do nothing;
  first_finish:=found;
  if first_finish then
    paid:=private.award_xp(auth.uid(),'hunt',h.id,h.reward_xp);
    gold:=h.reward_gold;
    update public.player_game set gold_balls=gold_balls+gold where user_id=auth.uid();
  elsif h.time_limit_min is not null and h.repeat_xp>0 then
    paid:=private.award_xp(auth.uid(),'hunt_repeat',h.id||':'||today::text,h.repeat_xp);
  end if;
  return jsonb_build_object('hunt',private.city_hunt_object(h.id,auth.uid()),
    'xp_gained',paid,'gold_gained',gold,'state','finished');
end $function$
;

CREATE OR REPLACE FUNCTION private.city_hunt_object(p_hunt text, p_user uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'id',h.id,'name_zh',h.name_zh,'name_en',h.name_en,
    'staff_only',h.status = 'staff',
    'city_zh',h.city_zh,'city_en',h.city_en,
    'starts_at',h.starts_at,'ends_at',h.ends_at,
    'keeper',jsonb_build_object('lat',h.keeper_lat,'lng',h.keeper_lng),
    'keeper_spot_zh',h.keeper_spot_zh,'keeper_spot_en',h.keeper_spot_en,
    'area',jsonb_build_object('lat',h.area_lat,'lng',h.area_lng,'radius_m',h.area_radius_m),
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

CREATE OR REPLACE FUNCTION public.admin_city_map(p_region text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  city private.game_regions;
begin
  if not private.admin_can('read') then raise exception 'forbidden'; end if;
  select * into city from private.game_regions where id = p_region and center_lat is not null;
  if not found then raise exception 'not_found'; end if;

  return (
    with wave as materialized (select * from private.admin_wave(city.city))
    select jsonb_build_object(
      'region', private.admin_region(city, (select count(*) from wave where not caught)),
      'wayposts', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'name_zh', p.name_zh, 'name_en', p.name_en, 'lat', p.lat, 'lng', p.lng,
        'kind', p.kind, 'game_enabled', p.game_enabled, 'source_ref', p.source_ref,
        'scene', p.scene, 'hidden_at', p.hidden_at, 'place', p.place,
        'status', p.status, 's2_cell17', p.s2_cell17, 'photo', p.photo, 'photo_credit', p.photo_credit
      ) || case when p.kind = 'landmark' then jsonb_build_object('landmark', private.landmark_fields(p))
        else '{}'::jsonb end order by p.id), '[]'::jsonb)
        from public.public_capsule_spots p where p.city_en = city.city and p.status <> 'deleted'),
      'spots', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'lat', p.lat, 'lng', p.lng, 'habitat', p.habitat, 'hidden_at', p.hidden_at, 'status', p.status
      ) order by p.id), '[]'::jsonb) from public.corrupted_spots p
        where p.city = city.city and p.status <> 'deleted' and p.source_ref not like 'qa:roy-taipei-game:%'),
      'wave', (select coalesce(jsonb_agg(to_jsonb(w) order by w.spot), '[]'::jsonb) from wave w),
      'keepers', (select coalesce(jsonb_agg(jsonb_build_object(
        'hunt', h.id, 'name_zh', h.keeper_spot_zh, 'name_en', h.keeper_spot_en,
        'lat', h.keeper_lat, 'lng', h.keeper_lng, 'landmark', h.landmark
      ) order by h.id), '[]'::jsonb) from public.hunts h
        where h.kind = 'system' and h.city_en = city.city and h.status = 'live'
          and h.starts_at <= now() and now() < h.ends_at),
      'private_quests', (select coalesce(jsonb_agg(to_jsonb(q) order by q.hunt, q.id), '[]'::jsonb)
        from private.admin_region_quests(city) q)
    )
  );
end;
$function$;

CREATE OR REPLACE FUNCTION private.admin_region(p_region private.game_regions, p_out_now bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'id', p_region.id, 'country_zh', p_region.country_zh, 'country_en', p_region.country_en,
    'name_zh', p_region.name_zh, 'name_en', p_region.name_en, 'timezone', p_region.timezone,
    'center', jsonb_build_object('lat', p_region.center_lat, 'lng', p_region.center_lng),
    'border', extensions.st_asgeojson(p_region.border, 15, 0)::jsonb,
    'wayposts', jsonb_build_object('common', w.common, 'landmark', w.landmark),
    'cells_used', (select count(distinct p.s2_cell17) from public.public_capsule_spots p
      where p.city_en = p_region.city and p.status <> 'deleted'),
    'drafts', (select count(*) from public.public_capsule_spots p
      where p.city_en = p_region.city and p.status = 'draft')
      + (select count(*) from public.corrupted_spots p where p.city = p_region.city and p.status = 'draft'),
    'idle_14d', w.idle_14d,
    'corrupted_spots', (select count(*) from public.corrupted_spots p
      where p.city = p_region.city and p.hidden_at is null and p.source_ref not like 'qa:roy-taipei-game:%'),
    'capsule_spots', (select count(*) from public.public_capsule_spots p where p.city_en = p_region.city and p.public_drop and p.hidden_at is null),
    'vessels', (select coalesce(jsonb_agg(v.id order by case r.rarity
      when 'common' then 1 when 'uncommon' then 2 else 3 end, v.sort, v.id), '[]'::jsonb)
      from private.vessel_spawn_rules r join public.vessels v on v.id = r.vessel
      where exists (select 1 from private.vessel_spawn_places a where a.vessel = r.vessel
        and a.region_id in (p_region.id, p_region.parent_id))),
    'out_now', p_out_now,
    'city_hunts_live', (select count(*) from public.hunts h
      where h.kind = 'system' and h.city_en = p_region.city and h.status = 'live'
        and h.starts_at <= now() and now() < h.ends_at),
    'private_hunts', (select count(distinct q.hunt) from private.admin_region_quests(p_region) q),
    'coverage', jsonb_build_object('covered', b.id is not null, 'bytes', b.bytes, 'built_at', b.built_at)
  )
  from (values (p_region.coverage_id)) as area(id)
  left join private.game_map_coverage b on b.id = area.id
  cross join lateral (
    select count(*) filter (where p.kind = 'common') as common,
      count(*) filter (where p.kind = 'landmark') as landmark,
      count(*) filter (where p.kind = 'common' and not exists (
        select 1 from public.waypost_spins s
        where s.waypost_id = p.id and s.spun_at >= now() - interval '14 days'
      )) as idle_14d
    from public.public_capsule_spots p where p.city_en = p_region.city and p.game_enabled and p.hidden_at is null
  ) w;
$function$;

create or replace function private.assert_map_builder_hunts(p_exclude uuid[] default '{}')
returns void language plpgsql stable set search_path = '' as $$
begin
  if exists (
    select 1 from public.hunts h
    where h.kind = 'system' and h.status = 'live' and h.hidden_at is null
      and h.ends_at > now()
      and (select count(*) from public.public_capsule_spots p
        where p.kind = 'common' and p.status = 'live' and not (p.id = any(p_exclude))
          and public.distance_m(p.lat, p.lng, h.area_lat, h.area_lng) <= h.area_radius_m)
      < coalesce((select max(q.goal) from public.city_hunt_quests q
        where q.hunt_id = h.id and q.quest_type = 'spin'), 0)
  ) or exists (
    select 1 from (values ('taipei'), ('hongkong'), ('macau'), ('singapore')) as cities(city)
    where not exists (
      select 1 from private.todays_hunt_center(cities.city) c
      join public.public_capsule_spots p on public.distance_m(c.lat, c.lng, p.lat, p.lng) <= 1500
      where p.kind = 'common' and p.status = 'live' and not (p.id = any(p_exclude))
    )
  ) then raise exception 'hunt_needs_wayposts'; end if;
end;
$$;

create or replace function private.admin_waypost_hunts(p_lat double precision, p_lng double precision, p_id uuid)
returns table (id text, name_zh text, name_en text, wayposts_left bigint, wayposts_needed integer)
language sql stable set search_path = '' as $$
  select h.id, h.name_zh, h.name_en,
    (select count(*) from public.public_capsule_spots p where p.game_enabled and p.kind = 'common'
      and p.id is distinct from p_id
      and public.distance_m(p.lat, p.lng, h.area_lat, h.area_lng) <= h.area_radius_m),
    coalesce((select max(q.goal) from public.city_hunt_quests q where q.hunt_id = h.id and q.quest_type = 'spin'), 0)
  from public.hunts h
  where h.kind = 'system' and h.status = 'live' and h.hidden_at is null
    and h.starts_at <= now() and now() < h.ends_at
    and public.distance_m(p_lat, p_lng, h.area_lat, h.area_lng) <= h.area_radius_m;
$$;

-- Reset can remove a player's current progress while keeping historical times.
alter table public.city_hunt_runs
  drop constraint hunt_runs_hunt_id_user_id_fkey,
  add foreign key (hunt_id) references public.hunts(id) on delete cascade,
  add foreign key (user_id) references public.profiles(id) on delete cascade;
create index city_hunt_runs_user on public.city_hunt_runs(user_id);
create index city_hunt_run_settings_user on private.city_hunt_run_settings(user_id);
create index city_hunt_funnel_events_user on private.city_hunt_funnel_events(user_id);
create index city_hunt_activity_target on private.admin_actions(target_id,id desc)
  where target_type = 'city_hunt';

create function private.city_hunt_funnel(p_hunt text)
returns jsonb language sql stable set search_path = '' as $$
  with events as materialized (
    select e.* from private.city_hunt_funnel_events e
    join private.city_hunt_settings s on s.hunt_id = e.hunt_id and e.event_at >= s.first_live_at
    where e.hunt_id = p_hunt
      and not exists (select 1 from private.admin_members a where a.user_id = e.user_id)
  ), counts as (
    select event,count(distinct user_id) as players from events group by event
  )
  select jsonb_build_object(
    'joined',coalesce((select players from counts where event = 'joined'),0),
    'checked_in',coalesce((select players from counts where event = 'checked_in'),0),
    'finished',coalesce((select players from counts where event = 'finished'),0),
    'quests',coalesce((select jsonb_agg(jsonb_build_object('id',q.quest_id,'done',coalesce(c.players,0))
      order by q.ordinal) from private.city_hunt_located_quests q
      left join counts c on c.event = coalesce(q.lineage_id,q.quest_id)::text
      where q.hunt_id = p_hunt and q.retired_at is null),'[]'),
    'median_s',(select percentile_cont(0.5) within group (order by duration_s)
      from events where event = 'finished'))
$$;

create function public.admin_city_hunts(p_region text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.admin_can('read') then raise exception 'forbidden'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id',h.id,'name_zh',h.name_zh,'name_en',h.name_en,
      'status',h.status,'landmark',jsonb_build_object('id',l.id,'name_zh',l.name_zh,'name_en',l.name_en),
      'quest_count',cardinality(private.city_hunt_active_quests(h.id)),
      'players_today',stats.players_today,'finishes',stats.finishes,
      'starts_at',h.starts_at,'ends_at',h.ends_at) order by h.starts_at desc,h.id)
    from private.game_regions c
    join public.hunts h on h.city_en = c.city and h.kind = 'system' and h.hidden_at is null
    join public.public_capsule_spots l on l.id = h.landmark
    join private.city_hunt_settings s on s.hunt_id = h.id
    cross join lateral (
      select count(distinct e.user_id) filter (
        where e.event in ('joined','checked_in') and e.event_at >= date_trunc('day',now(),c.timezone)) as players_today,
        count(distinct e.user_id) filter (where e.event = 'finished') as finishes
      from private.city_hunt_funnel_events e
      where e.hunt_id = h.id and e.event_at >= s.first_live_at
        and not exists (select 1 from private.admin_members a where a.user_id = e.user_id)
    ) stats where c.id = p_region
  ),'[]');
end $$;

create function public.admin_city_hunt(p_id text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb;
begin
  if not private.admin_can('read') then raise exception 'forbidden'; end if;
  select jsonb_build_object('id',h.id,'region',c.id,'name_zh',h.name_zh,'name_en',h.name_en,
    'status',h.status,'was_live',s.first_live_at is not null,'starts_at',h.starts_at,'ends_at',h.ends_at,
    'time_limit_min',h.time_limit_min,'reward_xp',h.reward_xp,'reward_gold',h.reward_gold,
    'repeat_xp',h.repeat_xp,'landmark_id',h.landmark,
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

create function private.city_hunt_lock_edit(p_id text)
returns public.hunts language plpgsql set search_path = '' as $$
declare h public.hunts;
begin
  perform private.require_game_editor();
  perform private.lock_game_edits();
  if p_id is not null then
    select * into h from public.hunts where id = p_id and kind = 'system' for update;
    if not found then raise exception 'not_found'; end if;
  end if;
  return h;
end $$;

create function private.city_hunt_snapshot(p_id text)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('hunt',to_jsonb(h),'quests',private.city_hunt_active_quests(h.id),
    'located_only',s.located_only,'was_live',s.first_live_at is not null)
  from public.hunts h join private.city_hunt_settings s on s.hunt_id = h.id where h.id = p_id
$$;

create function private.city_hunt_assert_overlap(h public.hunts)
returns void language plpgsql set search_path = '' as $$
begin
  if h.status = 'live' and h.hidden_at is null and exists (
    select 1 from public.hunts other
    where other.kind = 'system' and other.id <> h.id and other.status = 'live'
      and other.hidden_at is null and other.city_en = h.city_en
      and other.starts_at < h.ends_at and h.starts_at < other.ends_at
  ) then raise exception 'live_overlap'; end if;
end $$;

create function private.city_hunt_point_in_area(h public.hunts,lat double precision,lng double precision)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(lat between -90 and 90 and lng between -180 and 180
    and public.distance_m(h.area_lat,h.area_lng,lat,lng) <= h.area_radius_m,false)
$$;

create function private.city_hunt_landmark(h public.hunts)
returns public.public_capsule_spots language plpgsql stable set search_path = '' as $$
declare l public.public_capsule_spots;
begin
  select * into l from public.public_capsule_spots
  where id = h.landmark and city_en = h.city_en and kind = 'landmark' and status = 'live'
    and game_enabled and hidden_at is null;
  if not found then raise exception 'no_landmark'; end if;
  return l;
end $$;

create function private.city_hunt_validate_area(h public.hunts,c private.game_regions,p_check_circle boolean)
returns void language plpgsql stable set search_path = '' as $$
declare center extensions.geography;
begin
  if h.area_radius_m not between 300 and 3000 or h.area_radius_m is null then
    raise exception 'outside_area';
  end if;
  if not private.admin_inside_border(c.id,h.area_lat,h.area_lng) then raise exception 'outside_border'; end if;
  center := extensions.st_setsrid(extensions.st_makepoint(h.area_lng,h.area_lat),4326)::extensions.geography;
  if p_check_circle and extensions.st_dwithin(center,extensions.st_boundary(c.border)::extensions.geography,h.area_radius_m)
    then raise exception 'outside_border'; end if;
  if not private.city_hunt_point_in_area(h,h.keeper_lat,h.keeper_lng) then raise exception 'outside_area'; end if;
end $$;

create function private.city_hunt_store(h public.hunts)
returns void language plpgsql set search_path = '' as $$
begin
  perform private.city_hunt_assert_overlap(h);
  update public.hunts set
    name_zh = h.name_zh, name_en = h.name_en, status = h.status, hidden_at = h.hidden_at,
    starts_at = h.starts_at, ends_at = h.ends_at, time_limit_min = h.time_limit_min,
    reward_xp = h.reward_xp, reward_gold = h.reward_gold, repeat_xp = h.repeat_xp,
    landmark = h.landmark, area_lat = h.area_lat, area_lng = h.area_lng, area_radius_m = h.area_radius_m,
    keeper_lat = h.keeper_lat, keeper_lng = h.keeper_lng, keeper_spot_zh = h.keeper_spot_zh,
    keeper_spot_en = h.keeper_spot_en
  where id = h.id;
end $$;

create function private.city_hunt_select_quests(p_id text,p_ids uuid[])
returns void language plpgsql set search_path = '' as $$
begin
  update private.city_hunt_located_quests set retired_at = clock_timestamp()
    where hunt_id = p_id and retired_at is null and quest_id <> all(p_ids);
  update private.city_hunt_located_quests set retired_at = null
    where hunt_id = p_id and retired_at is not null and quest_id = any(p_ids);
end $$;

create function private.city_hunt_save_quests(h public.hunts,c private.game_regions,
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
  if jsonb_array_length(p_quests) > 12 then raise exception 'too_many_quests'; end if;
  for item in select value from jsonb_array_elements(p_quests) loop
    position := position + 1;
    if jsonb_typeof(item) is distinct from 'object' or not coalesce(item->>'type' in
      ('arrive','question','price','catch','landmark'),false) then raise exception 'bad_quest'; end if;
    quest_kind := (item->>'type')::private.quest_type;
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
  if landmarks <> 1 then raise exception 'landmark_quest'; end if;
  return chosen;
end $$;

create function public.admin_city_hunt_save(p_id text,p_region text,p_hunt jsonb,p_quests jsonb,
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
      keeper_lat,keeper_lng,keeper_spot_zh,keeper_spot_en)
    values (h.id,'system',h.status,h.name_zh,h.name_en,c.name_zh,c.city,c.timezone,h.starts_at,h.ends_at,
      h.time_limit_min,h.reward_xp,h.reward_gold,h.repeat_xp,h.landmark,h.area_lat,h.area_lng,h.area_radius_m,
      h.keeper_lat,h.keeper_lng,h.keeper_spot_zh,h.keeper_spot_en);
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

create function public.admin_city_hunt_set_status(p_id text,p_status text,p_note text default null)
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
      if not private.city_hunt_point_in_area(h,l.lat,l.lng) then raise exception 'outside_area'; end if;
    end if;
    update private.city_hunt_settings set first_live_at = coalesce(first_live_at,clock_timestamp())
      where hunt_id = h.id;
  end if;
  perform private.city_hunt_store(h);
  perform private.admin_log('city_hunt.status','city_hunt',h.id,h.name_en,prior,private.city_hunt_snapshot(h.id),p_note);
  return public.admin_city_hunt(h.id);
end $$;

create function public.admin_city_hunt_delete(p_id text,p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  h public.hunts := private.city_hunt_lock_edit(p_id);
  prior jsonb;
begin
  if h.id is null or h.hidden_at is not null then raise exception 'not_found'; end if;
  prior := private.city_hunt_snapshot(h.id);
  if (prior->>'was_live')::boolean then raise exception 'was_live'; end if;
  h.hidden_at := clock_timestamp();
  perform private.city_hunt_store(h);
  perform private.admin_log('city_hunt.delete','city_hunt',h.id,h.name_en,prior,private.city_hunt_snapshot(h.id),p_note);
end $$;

create function public.admin_city_hunt_reset_mine(p_id text)
returns void language plpgsql security definer set search_path = '' as $$
declare h public.hunts;
begin
  if not private.admin_can('read') then raise exception 'forbidden'; end if;
  select * into h from public.hunts where id = p_id and kind = 'system' and hidden_at is null for share;
  if not found then raise exception 'not_found'; end if;
  perform 1 from public.city_hunt_quest_progress where hunt_id = p_id and user_id = auth.uid() for update;
  delete from private.quest_spawns s using private.city_hunt_located_quests q
    where q.hunt_id = p_id and q.quest_id = s.quest_id and s.context = 'city_hunt' and s.user_id = auth.uid();
  delete from private.city_hunt_located_progress p using private.city_hunt_located_quests q
    where q.hunt_id = p_id and q.quest_id = p.quest_id and p.user_id = auth.uid();
  delete from public.city_hunt_quest_progress where hunt_id = p_id and user_id = auth.uid();
  -- The progress FK removes spin credits. Historical times, stamps and XP awards stay.
  perform private.admin_log('city_hunt.reset_mine','city_hunt',h.id,h.name_en,null,null,null);
end $$;

-- Preserve the existing Undo handlers and dispatch City Hunt events separately.
alter function public.admin_undo(bigint,text) rename to admin_undo_before_city_hunts;
alter function public.admin_undo_before_city_hunts(bigint,text) set schema private;
revoke all on function private.admin_undo_before_city_hunts(bigint,text) from public,anon,authenticated,service_role;

create function public.admin_undo(p_action_id bigint,p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  event private.admin_actions;
  h public.hunts;
  current_state jsonb;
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
  if current_state is distinct from event.after or exists (
    select 1 from private.admin_actions a where a.target_type = 'city_hunt'
      and a.target_id = h.id and a.id > event.id and a.action <> 'city_hunt.reset_mine'
  ) then raise exception 'stale'; end if;

  if event.before is null then
    h.hidden_at := clock_timestamp();
  else
    h := jsonb_populate_record(null::public.hunts,event.before->'hunt');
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

revoke all on function public.admin_city_hunts(text),public.admin_city_hunt(text),
  public.admin_city_hunt_save(text,text,jsonb,jsonb,text,text),public.admin_city_hunt_set_status(text,text,text),
  public.admin_city_hunt_delete(text,text),public.admin_city_hunt_reset_mine(text),public.admin_undo(bigint,text)
  from public,anon,authenticated,service_role;
grant execute on function public.admin_city_hunts(text),public.admin_city_hunt(text),
  public.admin_city_hunt_save(text,text,jsonb,jsonb,text,text),public.admin_city_hunt_set_status(text,text,text),
  public.admin_city_hunt_delete(text,text),public.admin_city_hunt_reset_mine(text),public.admin_undo(bigint,text)
  to authenticated;

revoke all on function private.city_hunt_active_quests(text),private.city_hunt_visible(public.hunts,uuid),
  private.city_hunt_run(public.city_hunt_quest_progress),private.city_hunt_run_hunt(public.hunts,private.city_hunt_run_settings),
  private.city_hunt_record_located_completion(),private.city_hunt_funnel(text),private.city_hunt_lock_edit(text),
  private.city_hunt_snapshot(text),private.city_hunt_assert_overlap(public.hunts),
  private.city_hunt_point_in_area(public.hunts,double precision,double precision),private.city_hunt_landmark(public.hunts),
  private.city_hunt_validate_area(public.hunts,private.game_regions,boolean),private.city_hunt_store(public.hunts),
  private.city_hunt_select_quests(text,uuid[]),
  private.city_hunt_save_quests(public.hunts,private.game_regions,public.public_capsule_spots,jsonb)
  from public,anon,authenticated,service_role;
