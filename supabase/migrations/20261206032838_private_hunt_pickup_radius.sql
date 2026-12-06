-- Existing private hunts and City Hunts keep NULL. Only the private-hunt create
-- RPC supplies an explicit default, so older drafts and City Hunt writes keep working.
alter table public.hunts add column pickup_radius_m integer
  constraint hunts_pickup_radius_check check (pickup_radius_m between 20 and 100 and pickup_radius_m % 5 = 0);

create function private.hunt_pickup_radius(h public.hunts)
returns integer
language sql stable set search_path = '' as $$
  select least(coalesce(h.pickup_radius_m, cfg.action_radius_m), cfg.action_radius_m)
  from private.game_config cfg where cfg.singleton
$$;

create function private.quest_at_pin(
  r private.quest_rules, p_lat double precision, p_lng double precision,
  p_accuracy double precision, p_radius_m integer
)
returns boolean
language sql stable set search_path = '' as $$
  select coalesce(p_lat between -90 and 90 and p_lng between -180 and 180
    and p_accuracy > 0 and p_accuracy <= 200 and
    public.distance_m(p_lat,p_lng,r.location_lat,r.location_lng) <=
      coalesce(p_radius_m, (select action_radius_m from private.game_config where singleton)), false)
$$;

revoke all on function private.hunt_pickup_radius(public.hunts),
  private.quest_at_pin(private.quest_rules,double precision,double precision,double precision,integer)
  from public, anon, authenticated, service_role;

-- Keep the shared four-argument contract at the configured default.
CREATE OR REPLACE FUNCTION private.quest_at_pin(r private.quest_rules, p_lat double precision, p_lng double precision, p_accuracy double precision)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select private.quest_at_pin(r,p_lat,p_lng,p_accuracy,null::integer)
$function$;

CREATE OR REPLACE FUNCTION private.private_hunt_apply_draft(p_hunt text, p_draft jsonb)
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
    starts_at timestamptz, ends_at timestamptz, time_limit_min integer, guide_mode text, guide_lat double precision, guide_lng double precision, pickup_radius_m integer);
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

  -- Joining and changing the radius both lock the hunt row. The other editing
  -- controls continue to use the existing first-start lock.
  if draft.pickup_radius_m is distinct from h.pickup_radius_m
    and exists (select 1 from public.private_hunt_members m where m.hunt_id=h.id)
  then raise exception 'hunt_locked' using errcode = 'PT409'; end if;
  if private.private_hunt_locked(h.id)
    and (h.starts_at, h.ends_at, h.route_mode, h.time_limit_min,h.guide_mode,h.guide_lat,h.guide_lng) is distinct from
        (draft.starts_at, draft.ends_at, draft.route_mode, draft.time_limit_min,draft.guide_mode,draft.guide_lat,draft.guide_lng)
  then raise exception 'hunt_locked' using errcode = 'PT409'; end if;
  if (isfinite(draft.starts_at) and isfinite(draft.ends_at)
    and draft.ends_at > now() and draft.ends_at > draft.starts_at) is not true
  then raise exception 'bad_window'; end if;
  update public.hunts set name_en = btrim(draft.name), name_zh = btrim(draft.name),
    description = coalesce(draft.description, ''), cover = draft.cover,
    route_mode = draft.route_mode, leaderboard_visible = draft.leaderboard_visible,
    starts_at = draft.starts_at, ends_at = draft.ends_at, time_limit_min = draft.time_limit_min, guide_mode=draft.guide_mode,guide_lat=draft.guide_lat,guide_lng=draft.guide_lng,
    pickup_radius_m = draft.pickup_radius_m
  where id = h.id;
end $function$;

CREATE OR REPLACE FUNCTION public.private_hunt_create(p_draft jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  hunt_id text := gen_random_uuid()::text;
begin
  -- The profile row serializes creates for this organizer.
  perform 1 from public.profiles where id = auth.uid() and can_create_hunts for update;
  if not found then raise exception 'not allowed to create hunts' using errcode = '42501'; end if;
  if exists (select 1 from public.hunts where owner = auth.uid() and kind = 'private'
    and (status = 'draft' or (status = 'published' and ends_at > now())) offset 2)
  then raise exception 'too_many'; end if;
  insert into public.hunts (id, owner, kind, status, name_en, name_zh, starts_at, ends_at, pickup_radius_m)
  values (hunt_id, auth.uid(), 'private', 'draft', 'Draft', 'Draft', now(), now() + interval '1 day', 100);
  perform private.private_hunt_apply_draft(hunt_id, p_draft);
  return jsonb_build_object('id', hunt_id);
end $function$;

CREATE OR REPLACE FUNCTION private.private_hunt_draft(h hunts)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'name', h.name_en, 'description', h.description, 'cover', h.cover, 'route_mode', h.route_mode,
    'leaderboard_visible', h.leaderboard_visible, 'starts_at', h.starts_at, 'ends_at', h.ends_at,
    'time_limit_min', h.time_limit_min, 'guide_mode',h.guide_mode,'guide_lat',h.guide_lat,'guide_lng',h.guide_lng,
    'pickup_radius_m',coalesce(h.pickup_radius_m,100))
$function$;

CREATE OR REPLACE FUNCTION public.private_hunt_edit_state(p_hunt text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h public.hunts;
begin
  select * into h from public.hunts hunt where id = p_hunt and kind = 'private' and private.private_hunt_role(hunt) is not null;
  if not found then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object('draft', private.private_hunt_draft(h), 'status', h.status, 'code', h.join_code,
    'locked', private.private_hunt_locked(h.id), 'role', private.private_hunt_role(h),
    'pickup_radius_locked', exists (select 1 from public.private_hunt_members m where m.hunt_id=h.id),
    'quests', coalesce((select jsonb_agg(
      (to_jsonb(w) - 'hunt_id' - 'rule_id') || jsonb_build_object(
        'puzzle_kind', coalesce(w.puzzle_kind, 'choice'),
        'choices', coalesce(w.choices, '[]'::jsonb), 'answer', '')
      || case when r.id is null then '{}'::jsonb else
        private.quest_json(w.id,w.ordinal,r,w.points,false,false,0)
        || jsonb_strip_nulls(jsonb_build_object('pool_id',r.pool_id)) end
      || case when s.qr_token is null then '{}'::jsonb else jsonb_build_object('qr_token', s.qr_token) end
      order by w.ordinal)
      from public.private_hunt_quests w left join private.private_hunt_quest_secrets s on s.quest_id = w.id
      left join private.quest_rules r on r.id=w.rule_id
      where w.hunt_id = h.id), '[]'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION private.private_hunt_at_guide(h hunts, p_lat double precision, p_lng double precision, p_accuracy double precision)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select coalesce(p_lat between -90 and 90 and p_lng between -180 and 180 and p_accuracy>0 and p_accuracy<=200 and
 case when h.guide_mode='fixed' then public.distance_m(p_lat,p_lng,h.guide_lat,h.guide_lng)<=private.hunt_pickup_radius(h)
 else public.distance_m(p_lat,p_lng,(a->>'lat')::double precision,(a->>'lng')::double precision)<=(a->>'radius_m')::double precision end,false)
 from (select private.private_hunt_area(h.id) a) area
$function$;

CREATE OR REPLACE FUNCTION public.private_hunt_quest_complete(p_quest uuid, p_lat double precision, p_lng double precision, p_accuracy double precision, p_answer text, p_qr text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  h public.hunts;
  m public.private_hunt_members;
  w public.private_hunt_quests;
  c public.private_hunt_quest_progress;
  secret private.private_hunt_quest_secrets;
  checked_at timestamptz;
  answer text;
  attempts integer;
  retry_at timestamptz;
  error_message text;
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  -- Lock in hunt/member order so joining, closing and reporting see a consistent run.
  select * into h from public.hunts
  where id = (select hunt_id from public.private_hunt_quests where id = p_quest)
    and kind = 'private' for share;
  if not found or h.hidden_at is not null then raise exception 'not_joined'; end if;
  select * into m from public.private_hunt_members where hunt_id = h.id and user_id = auth.uid() for update;
  if not found then raise exception 'not_joined'; end if;
  select * into w from public.private_hunt_quests where id = p_quest and hunt_id = h.id;
  if not found then raise exception 'not_joined'; end if;
  select * into c from public.private_hunt_quest_progress where quest_id = w.id and user_id = m.user_id;

  checked_at := clock_timestamp();
  if h.status <> 'published' then raise exception 'closed'; end if;
  if m.started_at is null or checked_at < greatest(m.started_at,h.starts_at) then raise exception 'not_started'; end if;
  if w.quest_type in ('restore','catch') then raise exception 'catch_required'; end if;
  if w.quest_type not in ('arrive','puzzle') then raise exception 'bad_rule'; end if;
  if c.completed_at is not null then raise exception 'already_done'; end if;
  if checked_at >= least(h.ends_at, m.started_at + make_interval(mins => h.time_limit_min))
  then raise exception 'time_up'; end if;
  if h.route_mode = 'ordered' and exists (
    select 1 from public.private_hunt_quests earlier
    where earlier.hunt_id = h.id and earlier.ordinal < w.ordinal and not exists (
      select 1 from public.private_hunt_quest_progress done where done.quest_id = earlier.id
        and done.user_id = m.user_id and done.completed_at is not null
    )
  ) then raise exception 'locked'; end if;

  if (p_lat between -90 and 90 and p_lng between -180 and 180
      and p_accuracy > 0 and p_accuracy <= 200) is not true
  then raise exception 'too_far'; end if;
  if (public.distance_m(p_lat, p_lng, w.location_lat, w.location_lng) <=
      private.hunt_pickup_radius(h)) is not true
  then raise exception 'too_far'; end if;

  if w.arrive_check = 'gps_qr' or w.quest_type = 'puzzle' then
    select * into secret from private.private_hunt_quest_secrets where quest_id = w.id;
  end if;
  if w.arrive_check = 'gps_qr' and (
    secret.qr_token is null or lower(regexp_replace(btrim(p_qr), '^timecapsule://quest/', '', 'i') collate "C")
      is distinct from lower(secret.qr_token collate "C")
  ) then raise exception 'wrong_qr'; end if;

  if w.quest_type = 'puzzle' then
    answer := private.private_hunt_normalize_answer(p_answer);
    if c.wait_until > checked_at then
      raise exception 'no_tries' using detail = jsonb_build_object(
        'tries_left', 0, 'wait_s', ceil(extract(epoch from c.wait_until - checked_at)))::text;
    end if;
    if coalesce(answer, '') = '' or answer is distinct from private.private_hunt_normalize_answer(secret.answer) then
      attempts := case when c.wait_until is not null then 1 else coalesce(c.tries, 0) + 1 end;
      if attempts >= 3 then retry_at := checked_at + interval '60 seconds'; end if;
      insert into public.private_hunt_quest_progress (hunt_id, quest_id, user_id, tries, wait_until)
      values (h.id, w.id, m.user_id, attempts, retry_at)
      on conflict (quest_id, user_id) do update set tries = excluded.tries, wait_until = excluded.wait_until;

      -- Raising an exception here would roll back the attempt. PostgREST can
      -- return the normal error shape and a 400 status while committing the row.
      error_message := case when retry_at is null then 'wrong_answer' else 'no_tries' end;
      perform set_config('response.status', '400', true);
      return jsonb_build_object('message', error_message, 'code', 'P0001', 'hint', null,
        'details', jsonb_build_object('tries_left', greatest(0, 3 - attempts),
          'wait_s', case when retry_at is null then 0 else 60 end)::text);
    end if;
  end if;

  insert into public.private_hunt_quest_progress (hunt_id, quest_id, user_id, completed_at)
  values (h.id, w.id, m.user_id, checked_at)
  on conflict (quest_id, user_id) do update set completed_at = excluded.completed_at, tries = 0, wait_until = null;

  update public.private_hunt_members as member set points = member.points + w.points,
    finished_at = case when not exists (
      select 1 from public.private_hunt_quests wp where wp.hunt_id = h.id and not exists (
        select 1 from public.private_hunt_quest_progress done where done.quest_id = wp.id
          and done.user_id = m.user_id and done.completed_at is not null
      )
    ) then checked_at end
  where member.hunt_id = h.id and member.user_id = m.user_id returning * into m;

  return jsonb_build_object('hunt', private.private_hunt_player_object(h, m),
    'points_gained', w.points, 'tries_left', 3, 'wait_s', 0);
end $function$;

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
  if not private.quest_at_pin(r,lat,lng,accuracy,private.hunt_pickup_radius(h)) then raise exception 'too_far'; end if;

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

CREATE OR REPLACE FUNCTION public.quest_dungeon_start(payload jsonb)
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
      (select private.hunt_pickup_radius(h) from public.hunts h
       where quest_context = 'private_hunt' and h.id = site.hunt_id)) is not true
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

CREATE OR REPLACE FUNCTION public.quest_dungeon_finish(payload jsonb)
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
      case when attempt.context = 'private_hunt' then private.hunt_pickup_radius(h) end) is not true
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

CREATE OR REPLACE FUNCTION private.quest_record_landmark(p_post uuid, p_lat double precision, p_lng double precision)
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
      or private.city_quest_done(q,p) then continue; end if;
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
