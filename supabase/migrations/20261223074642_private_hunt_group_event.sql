-- Release 2, held for Roy. Group events use the existing private hunt and
-- group capsule workflows.
alter table public.hunts
  add column play_mode text not null default 'on_foot'
    check (play_mode = 'on_foot' or (kind = 'private' and play_mode = 'from_home')),
  add column capsule_open_at timestamptz
    check (capsule_open_at is null or (kind = 'private' and isfinite(capsule_open_at))),
  add column group_capsule_id uuid unique references private.group_capsules(id) on delete set null;

-- City Hunt Activity snapshots predate the private event fields.
create or replace function private.city_hunt_snapshot(p_id text)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('hunt',to_jsonb(h) - array['play_mode','capsule_open_at','group_capsule_id'],
    'quests',private.city_hunt_active_quests(h.id),
    'located_only',s.located_only,'was_live',s.first_live_at is not null)
  from public.hunts h join private.city_hunt_settings s on s.hunt_id = h.id where h.id = p_id
$$;

-- A completed event can be reset without reopening its capsule to general invites.
alter table private.group_capsules add column event_room boolean not null default false;

create function private.check_from_home_quest(p_type text, p_arrive_check text)
returns void language plpgsql immutable set search_path = '' as $$
begin
  -- Older private hunts store their local question as a puzzle quest.
  if p_type is null or p_type not in ('arrive', 'question', 'puzzle', 'price') then
    raise exception 'from_home_quest_type';
  end if;
  if p_arrive_check = 'gps_qr' then
    raise exception 'from_home_qr';
  end if;
end $$;

create function private.check_from_home_route(p_hunt text)
returns void language plpgsql stable set search_path = '' as $$
declare
  quest record;
begin
  for quest in select quest_type, arrive_check from public.private_hunt_quests where hunt_id = p_hunt loop
    perform private.check_from_home_quest(quest.quest_type, quest.arrive_check);
  end loop;
end $$;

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
    play_mode text, capsule_open_at timestamptz);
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
  if not (p_draft ? 'capsule_open_at') then draft.capsule_open_at := h.capsule_open_at; end if;
  if h.group_capsule_id is not null and draft.capsule_open_at is distinct from h.capsule_open_at
  then raise exception 'memory_locked' using errcode = 'PT409'; end if;
  if draft.capsule_open_at is not null
    and (not isfinite(draft.capsule_open_at)
      or (h.status = 'published' and draft.capsule_open_at <= draft.ends_at))
  then raise exception 'bad_capsule_open_at'; end if;

  if private.private_hunt_locked(h.id)
    and (h.starts_at, h.ends_at, h.route_mode, h.time_limit_min,h.guide_mode,h.guide_lat,h.guide_lng,h.pickup_radius_m,
         h.play_mode,h.capsule_open_at) is distinct from
        (draft.starts_at, draft.ends_at, draft.route_mode, draft.time_limit_min,draft.guide_mode,draft.guide_lat,draft.guide_lng,draft.pickup_radius_m,
         draft.play_mode,draft.capsule_open_at)
  then raise exception 'hunt_locked' using errcode = 'PT409'; end if;
  if (isfinite(draft.starts_at) and isfinite(draft.ends_at)
    and draft.ends_at > now() and draft.ends_at > draft.starts_at) is not true
  then raise exception 'bad_window'; end if;
  if h.status = 'published' and draft.play_mode = 'from_home' then
    perform private.check_from_home_route(h.id);
  end if;
  update public.hunts set name_en = btrim(draft.name), name_zh = btrim(draft.name),
    description = coalesce(draft.description, ''), cover = draft.cover,
    route_mode = draft.route_mode, leaderboard_visible = draft.leaderboard_visible,
    starts_at = draft.starts_at, ends_at = draft.ends_at, time_limit_min = draft.time_limit_min, guide_mode=draft.guide_mode,guide_lat=draft.guide_lat,guide_lng=draft.guide_lng,
    pickup_radius_m = draft.pickup_radius_m,
    play_mode = draft.play_mode, capsule_open_at = draft.capsule_open_at
  where id = h.id;
end $function$;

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
    'play_mode', h.play_mode, 'capsule_open_at', h.capsule_open_at)
    || case when h.group_capsule_id is not null then jsonb_build_object('group_capsule_id', h.group_capsule_id)
      else '{}'::jsonb end
$function$;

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

create or replace function private.private_hunt_at_guide(h hunts, p_lat double precision, p_lng double precision, p_accuracy double precision)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select h.play_mode = 'from_home' or coalesce(p_lat between -90 and 90 and p_lng between -180 and 180 and p_accuracy>0 and p_accuracy<=200 and
 case when h.guide_mode='fixed' then public.distance_m(p_lat,p_lng,h.guide_lat,h.guide_lng)<=private.hunt_pickup_radius(h)
 else public.distance_m(p_lat,p_lng,(a->>'lat')::double precision,(a->>'lng')::double precision)<=(a->>'radius_m')::double precision end,false)
 from (select private.private_hunt_area(h.id) a) area
$function$;

create or replace function public.private_hunt_start(p_hunt text,p_lat double precision default null,
  p_lng double precision default null,p_accuracy double precision default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare h public.hunts; m public.private_hunt_members; at_time timestamptz;
begin
 if auth.uid() is null then raise exception 'not_allowed'; end if;
 select * into h from public.hunts where id=p_hunt and kind='private' and hidden_at is null for share;
 if not found then raise exception 'not_joined'; end if;
 select * into m from public.private_hunt_members where hunt_id=h.id and user_id=auth.uid() for update;
 if not found then raise exception 'not_joined'; end if;
 at_time:=clock_timestamp();
 if h.status<>'published' or at_time>=h.ends_at then raise exception 'closed'; end if;
 if at_time<h.starts_at then raise exception 'not_started'; end if;
 if not private.private_hunt_at_guide(h,p_lat,p_lng,p_accuracy) then raise exception 'too_far'; end if;
 -- Retrying cannot restart or extend a timer.
 if m.started_at is null then
 update public.private_hunt_members set started_at=greatest(at_time,h.starts_at) where hunt_id=h.id and user_id=m.user_id returning * into m;
 end if;
 return private.private_hunt_player_object(h,m);
end $$;

create or replace function public.private_hunt_quest_complete(p_quest uuid, p_lat double precision, p_lng double precision, p_accuracy double precision, p_answer text, p_qr text)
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

  if h.play_mode = 'from_home' then
    perform private.check_from_home_quest(w.quest_type, w.arrive_check);
  else
    if (p_lat between -90 and 90 and p_lng between -180 and 180
        and p_accuracy > 0 and p_accuracy <= 200) is not true
    then raise exception 'too_far'; end if;
    if (public.distance_m(p_lat, p_lng, w.location_lat, w.location_lng) <=
        private.hunt_pickup_radius(h)) is not true
    then raise exception 'too_far'; end if;
  end if;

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

create or replace function public.private_hunt_quest_attempt(payload jsonb)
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
  if h.play_mode = 'from_home' then
    perform private.check_from_home_quest(r.type::text, w.arrive_check);
  elsif not private.quest_at_pin(r,lat,lng,accuracy,private.hunt_pickup_radius(h)) then
    raise exception 'too_far';
  end if;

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

create function private.create_group_capsule_room(
  p_organizer uuid, p_name text, p_vessel text, p_open_at timestamptz,
  p_writing_deadline timestamptz, p_recipient_id uuid
)
returns private.group_capsules language plpgsql set search_path = '' as $$
declare
  name text := btrim(p_name, E' \t\r\n\f' || chr(11));
  capsule private.group_capsules;
  vessel_result jsonb;
begin
  if name is null or name = '' then raise exception 'name_required'; end if;
  if char_length(name) > 40 then raise exception 'name_too_long'; end if;
  if p_writing_deadline is null or p_open_at is null or not isfinite(p_writing_deadline)
     or not isfinite(p_open_at) or p_writing_deadline >= p_open_at then
    raise exception 'deadline_not_before_open';
  end if;
  if p_writing_deadline <= clock_timestamp() then raise exception 'deadline_not_future'; end if;
  if p_recipient_id = p_organizer then raise exception 'recipient_cannot_write'; end if;
  if p_recipient_id is not null and not exists (
    select 1 from public.friendships where user_id = p_organizer and friend_id = p_recipient_id
  ) then raise exception 'recipient_not_friend'; end if;
  vessel_result := private.group_capsule_vessel(p_organizer, p_vessel);
  if vessel_result ? 'error' then raise exception '%', vessel_result ->> 'error'; end if;

  insert into private.group_capsules (name, organizer_id, recipient_id, vessel, open_at, writing_deadline)
    values (name, p_organizer, p_recipient_id, p_vessel, p_open_at, p_writing_deadline) returning * into capsule;
  insert into private.group_capsule_writers (group_id, writer_id, joined_at)
    values (capsule.id, p_organizer, clock_timestamp());
  return capsule;
end;
$$;

create or replace function public.create_group_capsule(
  p_name text, p_vessel text, p_open_at timestamptz, p_writing_deadline timestamptz,
  p_recipient_id uuid default null, p_invited uuid[] default '{}',
  p_message text default null, p_drawing text default null, p_photo text default null,
  p_voice_path text default null, p_voice_ms integer default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  capsule private.group_capsules := private.create_group_capsule_room(
    me, p_name, p_vessel, p_open_at, p_writing_deadline, p_recipient_id);
begin
  perform private.group_capsule_add_invites(capsule.id, me, p_recipient_id, p_invited);
  if num_nonnulls(nullif(btrim(p_message, E' \t\r\n\f' || chr(11)), ''),
      p_drawing, p_photo, p_voice_path, p_voice_ms) > 0 then
    perform private.group_capsule_store_page(capsule.id, me, p_message, p_drawing, p_photo, p_voice_path, p_voice_ms);
  end if;
  return jsonb_build_object('id', capsule.id, 'invite_code', capsule.invite_code);
end;
$$;

create function private.join_group_capsule_writer(p_capsule private.group_capsules, p_writer uuid)
returns jsonb language plpgsql set search_path = '' as $$
declare
  problem jsonb := private.group_capsule_writing_error(p_capsule);
begin
  if problem is not null then return problem; end if;
  if not private.group_capsule_is_writer(p_capsule.id, p_writer)
     and (select count(*) from private.group_capsule_writers
          where group_id = p_capsule.id and removed_at is null) >= 50 then
    raise exception 'too_many_writers';
  end if;
  insert into private.group_capsule_writers (group_id, writer_id, joined_at)
    values (p_capsule.id, p_writer, clock_timestamp())
    on conflict (group_id, writer_id) do update
    set joined_at = coalesce(group_capsule_writers.joined_at, excluded.joined_at);
  return jsonb_build_object('id', p_capsule.id);
end $$;

create or replace function public.join_group_capsule(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  capsule private.group_capsules := private.group_capsule_by_code(p_code, me, true);
begin
  return private.join_group_capsule_writer(capsule, me);
end;
$$;

create or replace function private.group_capsule_by_code(p_code text, p_user uuid, p_joining boolean)
returns private.group_capsules language plpgsql set search_path = '' as $$
declare capsule private.group_capsules;
begin
  select * into capsule from private.group_capsules where invite_code = lower(btrim(p_code)) for update;
  if not found or capsule.event_room
  then raise exception 'group_not_found'; end if;
  if capsule.recipient_id = p_user then
    if p_joining then raise exception 'recipient_cannot_write'; end if;
    raise exception 'group_not_found';
  end if;
  if exists (
    select 1 from private.group_capsule_writers
    where group_id = capsule.id and writer_id = p_user and removed_at is not null
  ) then raise exception 'group_not_found'; end if;
  return private.group_capsule_refresh(capsule);
end;
$$;

create or replace function public.invite_group_capsule_friends(p_id uuid, p_invited uuid[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  capsule private.group_capsules := private.group_capsule_writer_lock(p_id, me);
  problem jsonb := private.group_capsule_writing_error(capsule);
begin
  if problem is not null then return problem; end if;
  if capsule.event_room
  then raise exception 'event_members_only'; end if;
  perform private.group_capsule_add_invites(p_id, me, capsule.recipient_id, p_invited);
  return jsonb_build_object('id', p_id);
end;
$$;

create or replace function public.group_capsule_room(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  capsule private.group_capsules;
  card jsonb;
begin
  capsule := private.group_capsule_writer_lock(p_id, me);
  card := private.group_capsule_card(capsule, me);
  return card || jsonb_build_object(
    'invite_code', case when not capsule.event_room then capsule.invite_code end,
    'may_seal', capsule.organizer_id = me and private.group_capsule_writing_error(capsule) is null
  );
end;
$$;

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
  if p_user is null and h.group_capsule_id is not null then
    update public.hunts set group_capsule_id = null where id = h.id;
  end if;

  return jsonb_build_object('reset', affected, 'locked', private.private_hunt_locked(h.id));
end
$function$;

create function public.private_hunt_lobby(p_hunt text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  if not exists (
    select from public.hunts h join public.private_hunt_members m on m.hunt_id = h.id
    where h.id = p_hunt and h.kind = 'private' and h.hidden_at is null and m.user_id = (select auth.uid())
  ) then raise exception 'not_joined'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name, 'avatar', p.avatar,
      'started', m.started_at is not null, 'finished', m.finished_at is not null
    ) order by m.joined_at, m.user_id)
    from public.private_hunt_members m join public.profiles p on p.id = m.user_id
    where m.hunt_id = p_hunt
  ), '[]'::jsonb);
end $$;

create function public.private_hunt_memory(p_hunt text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  player uuid := private.group_capsule_user();
  hunt public.hunts;
  member public.private_hunt_members;
  capsule private.group_capsules;
  deadline timestamptz;
begin
  -- The hunt row serializes room creation and has the same lock order as
  -- other hunt writes. The group lock serializes changes to its writer list.
  select * into hunt from public.hunts
    where id = p_hunt and kind = 'private' and hidden_at is null for update;
  select * into member from public.private_hunt_members
    where hunt_id = hunt.id and user_id = player for share;
  if not found then raise exception 'not_joined'; end if;
  if member.started_at is null then raise exception 'not_started'; end if;
  if hunt.capsule_open_at is null then raise exception 'memory_disabled'; end if;

  if hunt.group_capsule_id is null then
    deadline := least(hunt.ends_at + interval '168 hours', hunt.capsule_open_at - interval '1 second');
    if deadline <= clock_timestamp() then raise exception 'writing_deadline_passed'; end if;
    capsule := private.create_group_capsule_room(
      hunt.owner, left(hunt.name_en, 40), 'envelope', hunt.capsule_open_at, deadline, null);
    update private.group_capsules set event_room = true where id = capsule.id returning * into capsule;
    update public.hunts set group_capsule_id = capsule.id where id = hunt.id;
  else
    capsule := private.group_capsule_refresh(private.group_capsule_lock(hunt.group_capsule_id));
  end if;

  if exists (
    select from private.group_capsule_writers
    where group_id = capsule.id and writer_id = player and removed_at is not null
  ) then raise exception 'writer_removed'; end if;
  if private.group_capsule_is_writer(capsule.id, player) then
    return jsonb_build_object('id', capsule.id);
  end if;
  return private.join_group_capsule_writer(capsule, player);
end $$;

revoke all on function private.check_from_home_quest(text, text),
  private.check_from_home_route(text),
  private.create_group_capsule_room(uuid, text, text, timestamptz, timestamptz, uuid),
  private.join_group_capsule_writer(private.group_capsules, uuid)
  from public, anon, authenticated, service_role;
revoke all on function public.private_hunt_lobby(text), public.private_hunt_memory(text)
  from public, anon, authenticated, service_role;
grant execute on function public.private_hunt_lobby(text), public.private_hunt_memory(text) to authenticated;
