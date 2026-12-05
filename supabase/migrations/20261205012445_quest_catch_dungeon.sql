-- Pin dungeons settle quest progress only. They never change game inventory.
create table private.quest_dungeon_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  context text not null check (context in ('private_hunt', 'route', 'city_hunt')),
  quest_id uuid not null,
  hunt_id text references public.hunts(id) on delete cascade,
  capsule_id uuid references public.capsules(id) on delete cascade,
  run_at timestamptz not null,
  started_at timestamptz not null,
  finished_at timestamptz,
  check ((context = 'route' and capsule_id is not null and hunt_id is null)
    or (context <> 'route' and hunt_id is not null and capsule_id is null))
);
alter table private.quest_dungeon_attempts enable row level security;
revoke all on private.quest_dungeon_attempts from public, anon, authenticated, service_role;
create unique index quest_dungeon_active_idx on private.quest_dungeon_attempts (user_id, context, quest_id)
  where finished_at is null;
create index quest_dungeon_hunt_idx on private.quest_dungeon_attempts (hunt_id) where hunt_id is not null;
create index quest_dungeon_capsule_idx on private.quest_dungeon_attempts (capsule_id) where capsule_id is not null;
create index quest_dungeon_user_idx on private.quest_dungeon_attempts (user_id);

create type private.quest_dungeon_site as (
  hunt_id text,
  capsule_id uuid,
  run_at timestamptz,
  points integer,
  rule private.quest_rules
);

-- Lock the parent and player progress in the same order as the ordinary quest RPCs.
-- Both start and finish check the live run before using an attempt row.
create function private.quest_dungeon_at(p_context text, p_quest uuid, p_capsule uuid)
returns private.quest_dungeon_site language plpgsql set search_path = '' as $$
declare
  h public.hunts;
  member public.private_hunt_members;
  w public.private_hunt_quests;
  city_player public.city_hunt_quest_progress;
  version private.city_hunt_run_settings;
  city_quest private.city_hunt_located_quests;
  capsule public.capsules;
  stop private.capsule_route_stops;
  site private.quest_dungeon_site;
  at_time timestamptz;
begin
  if p_quest is null then raise exception 'bad_rule'; end if;

  case p_context
  when 'private_hunt' then
    select * into w from public.private_hunt_quests where id = p_quest;
    select * into h from public.hunts
      where id = w.hunt_id and kind = 'private' and hidden_at is null for share;
    if not found then raise exception 'not_joined'; end if;
    select * into member from public.private_hunt_members
      where hunt_id = h.id and user_id = auth.uid() for update;
    if not found then raise exception 'not_joined'; end if;
    select * into w from public.private_hunt_quests where id = p_quest and hunt_id = h.id;
    if not found then raise exception 'bad_rule'; end if;
    at_time := clock_timestamp();
    if h.status <> 'published' then raise exception 'closed'; end if;
    if member.started_at is null or at_time < greatest(member.started_at, h.starts_at)
    then raise exception 'not_started'; end if;
    if at_time >= least(h.ends_at, member.started_at + make_interval(mins => h.time_limit_min))
    then raise exception 'time_up'; end if;
    if exists (select 1 from public.private_hunt_quest_progress p
        where p.quest_id = w.id and p.user_id = auth.uid() and p.completed_at is not null)
    then raise exception 'already_done'; end if;
    if private.private_quest_is_locked(h, member, w.ordinal) then raise exception 'locked'; end if;
    site.hunt_id := h.id;
    site.run_at := member.started_at;
    site.points := w.points;
    site.rule := private.private_quest_rule(w);

  when 'route' then
    select * into capsule from public.capsules
      where id = p_capsule and recipient = auth.uid() for update;
    if not found then raise exception 'not_joined'; end if;
    select * into stop from private.capsule_route_stops
      where capsule_id = capsule.id and quest_id = p_quest;
    if not found then raise exception 'bad_rule'; end if;
    if stop.completed_at is not null then raise exception 'already_done'; end if;
    if stop.ordinal <> capsule.route_done + 1 then raise exception 'locked'; end if;
    site.capsule_id := capsule.id;
    site.run_at := capsule.sealed_at;
    -- Routes award progress toward opening the capsule, with zero quest points.
    site.points := 0;
    site.rule := (select r from private.quest_rules r where r.id = stop.quest_id);

  when 'city_hunt' then
    select * into city_quest from private.city_hunt_located_quests where quest_id = p_quest;
    select * into h from public.hunts
      where id = city_quest.hunt_id and private.city_hunt_visible(hunts, auth.uid()) for share;
    if not found then raise exception 'not_joined'; end if;
    select * into city_player from public.city_hunt_quest_progress
      where hunt_id = h.id and user_id = auth.uid() for update;
    if not found then raise exception 'not_joined'; end if;
    at_time := clock_timestamp();
    if at_time >= h.ends_at then raise exception 'closed'; end if;
    if city_player.checked_in_at is null or at_time < h.starts_at
    then raise exception 'not_started'; end if;
    version := private.city_hunt_run(city_player);
    if not coalesce(p_quest = any(version.quest_ids), false) then raise exception 'not_joined'; end if;
    h := private.city_hunt_run_hunt(h, version);
    if at_time >= private.city_hunt_run_end(h, city_player.checked_in_at)
    then raise exception 'time_up'; end if;
    if city_player.finished_at is not null or private.city_quest_done(city_quest, city_player)
    then raise exception 'already_done'; end if;
    if private.city_quest_locked(h, city_quest, city_player) then raise exception 'locked'; end if;
    site.hunt_id := h.id;
    site.run_at := city_player.checked_in_at;
    site.points := city_quest.points;
    site.rule := (select r from private.quest_rules r where r.id = city_quest.quest_id);

  else raise exception 'bad_rule';
  end case;

  if (site.rule).type is distinct from 'catch'::private.quest_type then raise exception 'bad_rule'; end if;
  return site;
end
$$;

create function private.city_hunt_prepare_located_progress(
  p public.city_hunt_quest_progress, snapshot private.city_hunt_run_settings)
returns public.city_hunt_quest_progress language plpgsql set search_path = '' as $$
begin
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
      where hunt_id=p.hunt_id and user_id=auth.uid() returning * into p;
  end if;
  return p;
end
$$;

create function public.quest_dungeon_start(payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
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
      (payload->>'lng')::double precision, (payload->>'accuracy')::double precision) is not true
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
$$;

create function public.quest_dungeon_finish(payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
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
  if private.quest_at_pin(site.rule, (payload->>'lat')::double precision,
      (payload->>'lng')::double precision, (payload->>'accuracy')::double precision) is not true
  then raise exception 'too_far'; end if;
  at_time := clock_timestamp();
  if at_time < attempt.started_at + interval '4 seconds' then raise exception 'too_fast'; end if;

  if won then
    case attempt.context
    when 'private_hunt' then
      select * into strict h from public.hunts where id = site.hunt_id;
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
$$;

-- Existing Corrupted Capsules and fight receipts are left intact. Use the dungeon
-- RPC for new catch quests while keeping all other shared attempt paths.
CREATE OR REPLACE FUNCTION public.private_hunt_quest_attempt(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h public.hunts;
declare m public.private_hunt_members;
declare w public.private_hunt_quests;
declare c public.private_hunt_quest_progress;
declare r private.quest_rules;
declare result jsonb;
declare a jsonb := payload->'answer';
declare lat double precision := (payload->>'lat')::double precision;
declare lng double precision := (payload->>'lng')::double precision;
declare accuracy double precision := (payload->>'accuracy')::double precision;
declare choice numeric;
declare submitted text;
declare at_time timestamptz;
declare return_points integer;
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  select * into w from public.private_hunt_quests where id=(payload->>'quest_id')::uuid;
  select * into h from public.hunts where id=w.hunt_id and kind='private' and hidden_at is null for share;
  select * into m from public.private_hunt_members where hunt_id=h.id and user_id=auth.uid() for update;
  if not found then raise exception 'not_joined'; end if;
  -- Re-read the quest after taking the hunt lock.
  select * into strict w from public.private_hunt_quests where id=w.id and hunt_id=h.id;
  select * into c from public.private_hunt_quest_progress where quest_id=w.id and user_id=auth.uid();
  at_time:=clock_timestamp();
  if h.status<>'published' then raise exception 'closed'; end if;
  if m.started_at is null or at_time<greatest(m.started_at,h.starts_at) then raise exception 'not_started'; end if;
  if at_time>=least(h.ends_at,m.started_at+make_interval(mins=>h.time_limit_min)) then raise exception 'time_up'; end if;
  if c.completed_at is not null then raise exception 'already_done'; end if;
  if private.private_quest_is_locked(h,m,w.ordinal) then raise exception 'locked'; end if;
  if w.quest_type='restore' then raise exception 'catch_required'; end if;
  r:=private.private_quest_rule(w);
  if not private.quest_at_pin(r,lat,lng,accuracy) then raise exception 'too_far'; end if;

  if w.rule_id is null then
    if w.quest_type='puzzle' then
      if w.puzzle_kind='choice' then
        if jsonb_typeof(a->'choice') is distinct from 'number' then raise exception 'bad_answer'; end if;
        choice:=(a->>'choice')::numeric;
        if choice<>trunc(choice) or choice<0 or choice>=jsonb_array_length(w.choices) then raise exception 'bad_answer'; end if;
        submitted:=w.choices->>(choice::int);
      else
        if jsonb_typeof(a->'text') is distinct from 'string' or length(btrim(a->>'text')) not between 1 and 120
        then raise exception 'bad_answer'; end if;
        submitted:=a->>'text';
      end if;
    end if;
    result:=public.private_hunt_quest_complete(w.id,lat,lng,accuracy,submitted,a->>'qr');
    if result ? 'message' then
      perform set_config('response.status','200',true);
      return jsonb_build_object('ok',false,'done',false,'points',0,'tries_left',
        (result->>'details')::jsonb->'tries_left');
    end if;
    return jsonb_strip_nulls(jsonb_build_object('ok',true,'done',true,'points',w.points,
      'correct_answer',case when w.quest_type='puzzle' then
        case when w.puzzle_kind='choice' then jsonb_build_object('choice',choice)
        else (select jsonb_build_object('text',answer) from private.private_hunt_quest_secrets where quest_id=w.id) end
      end));
  end if;

  result:=private.quest_grade(r,a,coalesce(c.tries,0),c.wait_until,at_time);
  if r.type = 'catch' then raise exception 'bad_rule';
  elsif (result->>'done')::boolean then
    return_points:=case when (result->>'ok')::boolean then w.points else 0 end;
    perform private.private_quest_finish(h,w,at_time,return_points,3-coalesce((result->>'tries_left')::int,3));
    return result || jsonb_build_object('points',return_points);
  elsif r.type in ('question','price') then
    insert into public.private_hunt_quest_progress(hunt_id,quest_id,user_id,tries,wait_until)
    values(h.id,w.id,auth.uid(),3-(result->>'tries_left')::int,
      case when r.type='question' and (result->>'tries_left')::int=0 then at_time+interval '60 seconds' end)
    on conflict(quest_id,user_id) do update set tries=excluded.tries,wait_until=excluded.wait_until;
  end if;
  return result;
end $function$;

CREATE OR REPLACE FUNCTION public.route_attempt(p_capsule uuid, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  capsule public.capsules;
  stop private.capsule_route_stops;
  rule private.quest_rules;
  result jsonb;
begin
  select * into capsule from public.capsules where id=p_capsule and recipient=auth.uid() for update;
  if not found then raise exception 'capsule not found'; end if;
  select * into stop from private.capsule_route_stops
    where capsule_id=capsule.id and quest_id=(p_payload->>'quest_id')::uuid;
  if not found then raise exception 'bad_rule'; end if;
  if stop.completed_at is not null then raise exception 'already_done'; end if;
  if stop.ordinal<>capsule.route_done+1 then raise exception 'locked'; end if;

  select * into strict rule from private.quest_rules where id=stop.quest_id;
  if not private.quest_at_pin(rule,(p_payload->>'lat')::double precision,
    (p_payload->>'lng')::double precision,(p_payload->>'accuracy')::double precision)
  then raise exception 'too_far'; end if;

  result := private.quest_grade(rule,p_payload->'answer',stop.tries,stop.wait_until,clock_timestamp());
  if rule.type = 'catch' then raise exception 'bad_rule';
  elsif rule.type='landmark' then
    update private.capsule_route_stops set activated_at=coalesce(activated_at,clock_timestamp())
      where quest_id=stop.quest_id;
  elsif rule.type in ('question','price') then
    update private.capsule_route_stops set tries=3-(result->>'tries_left')::int,
      wait_until=case when rule.type='question' and not (result->>'done')::boolean
        and (result->>'tries_left')::int=0 then clock_timestamp()+interval '60 seconds' end
      where quest_id=stop.quest_id;
  end if;
  if (result->>'done')::boolean then perform private.complete_capsule_route_stop(stop); end if;
  return result;
end $function$;

CREATE OR REPLACE FUNCTION public.city_hunt_quest_attempt(payload jsonb)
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
  if not private.quest_at_pin(r,lat,lng,accuracy) then raise exception 'too_far'; end if;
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

CREATE OR REPLACE FUNCTION public.private_hunt_reset(p_hunt text, p_user uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  h public.hunts := private.private_hunt_lock_managed(p_hunt);
  affected integer;
begin
  -- Player actions take a share lock on the hunt before they change run progress.
  delete from public.private_hunt_quest_progress p
  where p.hunt_id = h.id and (p_user is null or p.user_id = p_user);

  -- Removing each spawn also invalidates its fight. Previously settled rewards
  -- and receipts stay historical. New runs get fresh spawn identifiers.
  delete from private.quest_spawns s using public.private_hunt_quests q
  where q.hunt_id = h.id and s.quest_id = q.id and s.context = 'private_hunt'
    and (p_user is null or s.user_id = p_user);

  delete from private.quest_dungeon_attempts a
  where a.hunt_id = h.id and a.context = 'private_hunt' and (p_user is null or a.user_id = p_user);

  update public.private_hunt_members m
  set started_at = null, finished_at = null, points = 0
  where m.hunt_id = h.id and (p_user is null or m.user_id = p_user);
  get diagnostics affected = row_count;

  return jsonb_build_object('reset', affected, 'locked', private.private_hunt_locked(h.id));
end
$function$;

revoke all on function private.quest_dungeon_at(text, uuid, uuid),
  private.city_hunt_prepare_located_progress(public.city_hunt_quest_progress, private.city_hunt_run_settings)
  from public, anon, authenticated, service_role;
revoke all on function public.quest_dungeon_start(jsonb), public.quest_dungeon_finish(jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.quest_dungeon_start(jsonb), public.quest_dungeon_finish(jsonb) to authenticated;
