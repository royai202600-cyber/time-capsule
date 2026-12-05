-- A private hunt's organizer permissions and edit lock share its hunt row.
create table private.private_hunt_co_admins (
  hunt_id text not null references public.hunts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (hunt_id, user_id)
);
alter table private.private_hunt_co_admins enable row level security;
revoke all on private.private_hunt_co_admins from public, anon, authenticated;
create index private_hunt_co_admins_user_idx on private.private_hunt_co_admins (user_id, hunt_id);

create function private.private_hunt_role(h public.hunts)
returns text language sql stable set search_path = '' as $$
  select case
    when h.owner = auth.uid() then 'owner'
    when exists (select 1 from private.private_hunt_co_admins a
      where a.hunt_id = h.id and a.user_id = auth.uid()) then 'co_admin'
  end
$$;

create function private.private_hunt_locked(p_hunt text)
returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.private_hunt_members m
    where m.hunt_id = p_hunt and m.started_at is not null)
$$;

create function private.private_hunt_lock_managed(p_hunt text)
returns public.hunts language plpgsql set search_path = '' as $$
declare h public.hunts;
begin
  -- Acquire the same lock as writes and permission changes, before reading the role.
  select * into h from public.hunts where id = p_hunt and kind = 'private' for update;
  if not found or private.private_hunt_role(h) is null
  then raise exception 'not allowed' using errcode = '42501'; end if;
  return h;
end
$$;

revoke all on function private.private_hunt_role(public.hunts), private.private_hunt_locked(text),
  private.private_hunt_lock_managed(text) from public, anon, authenticated, service_role;

-- Collection belongs to the member, so it can survive a reset of the run.
alter table public.private_hunt_members drop constraint private_reward_finished;

-- Check the unique order at statement end so a permutation needs one UPDATE.
alter table public.private_hunt_quests
  drop constraint hunt_waypoints_hunt_id_ordinal_key,
  add constraint private_hunt_quests_hunt_id_ordinal_key unique (hunt_id, ordinal) deferrable initially immediate;

CREATE OR REPLACE FUNCTION private.private_hunt_apply_draft(p_hunt text, p_draft jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  h public.hunts := private.private_hunt_lock_managed(p_hunt);
  draft record;
begin
  if h.status = 'closed' or (h.status = 'published' and h.ends_at <= now())
  then raise exception 'closed'; end if;
  select * into draft from jsonb_to_record(p_draft) as d(
    name text, description text, cover text, route_mode text, leaderboard_visible boolean,
    starts_at timestamptz, ends_at timestamptz, time_limit_min integer, guide_mode text, guide_lat double precision, guide_lng double precision);
  draft.guide_mode := coalesce(draft.guide_mode,h.guide_mode);
  if not (p_draft ? 'guide_mode') then draft.guide_lat:=h.guide_lat; draft.guide_lng:=h.guide_lng; end if;
  if nullif(btrim(draft.name), '') is null then raise exception 'name required'; end if;
  if private.private_hunt_locked(h.id)
    and (h.starts_at, h.ends_at, h.route_mode, h.time_limit_min,h.guide_mode,h.guide_lat,h.guide_lng) is distinct from
        (draft.starts_at, draft.ends_at, draft.route_mode, draft.time_limit_min,draft.guide_mode,draft.guide_lat,draft.guide_lng)
  then raise exception 'hunt_locked' using errcode = 'PT409'; end if;
  update public.hunts set name_en = btrim(draft.name), name_zh = btrim(draft.name),
    description = coalesce(draft.description, ''), cover = draft.cover,
    route_mode = draft.route_mode, leaderboard_visible = draft.leaderboard_visible,
    starts_at = draft.starts_at, ends_at = draft.ends_at, time_limit_min = draft.time_limit_min, guide_mode=draft.guide_mode,guide_lat=draft.guide_lat,guide_lng=draft.guide_lng
  where id = h.id;
end $function$;

CREATE OR REPLACE FUNCTION public.private_hunt_publish(p_hunt text)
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
  if h.guide_mode='near' and not exists(select 1 from public.private_hunt_quests where hunt_id=h.id and location_lat is not null) then raise exception 'area_required'; end if;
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

CREATE OR REPLACE FUNCTION public.private_hunt_close(p_hunt text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h public.hunts := private.private_hunt_lock_managed(p_hunt);
begin
  update public.hunts set status = 'closed' where id = h.id;
end $function$;

CREATE OR REPLACE FUNCTION private.private_hunt_quest_save_legacy(p_hunt text, p_quest jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  h public.hunts := private.private_hunt_lock_managed(p_hunt);
  w public.private_hunt_quests;
  answer_text text;
  choice_list jsonb;
  quest_id uuid;
begin
  if h.status = 'closed' or (h.status = 'published' and h.ends_at <= now())
  then raise exception 'closed'; end if;
  if private.private_hunt_locked(h.id) then raise exception 'hunt_locked' using errcode = 'PT409'; end if;

  select * into w from jsonb_populate_record(null::public.private_hunt_quests, p_quest);
  quest_id := coalesce(w.id, gen_random_uuid());
  if w.id is not null and not exists (
    select 1 from public.private_hunt_quests where id = w.id and hunt_id = h.id
  ) then raise exception 'not allowed' using errcode = '42501'; end if;
  if w.id is null and exists (select 1 from public.private_hunt_quests where hunt_id = h.id offset 29)
  then raise exception 'too_many'; end if;

  if w.quest_type = 'puzzle' then
    if w.puzzle_kind is null then raise exception 'puzzle type required'; end if;
    answer_text := nullif(btrim(p_quest->>'answer'), '');
    if answer_text is null then
      select s.answer into answer_text from private.private_hunt_quest_secrets s where s.quest_id = w.id;
    end if;
    if answer_text is null or char_length(answer_text) > 80 then raise exception 'invalid answer'; end if;
    if w.puzzle_kind = 'choice' then
      if jsonb_typeof(w.choices) is distinct from 'array'
      then raise exception 'invalid choices'; end if;
      if jsonb_array_length(w.choices) > 6 or exists (
        select 1 from jsonb_array_elements(w.choices) c(value)
        where jsonb_typeof(c.value) <> 'string' or char_length(btrim(c.value #>> '{}')) > 80
      ) then raise exception 'invalid choices'; end if;
      select jsonb_agg(btrim(c.value) order by c.ordinality) into choice_list
      from jsonb_array_elements_text(w.choices) with ordinality c(value, ordinality)
      where btrim(c.value) <> '';
      if coalesce(jsonb_array_length(choice_list), 0) < 2 or not (choice_list ? answer_text)
      then raise exception 'invalid choices'; end if;
    end if;
  end if;

  insert into public.private_hunt_quests (
    id, hunt_id, ordinal, location_lat, location_lng, name, quest_type, points, description, image, puzzle_kind, choices, arrive_check, catch_count
  ) values (
    quest_id, h.id, w.ordinal, w.location_lat, w.location_lng, btrim(w.name), w.quest_type, w.points,
    coalesce(w.description, ''), coalesce(nullif(w.image, ''), 'tpl:park'),
    case when w.quest_type = 'puzzle' then w.puzzle_kind end, choice_list,
    case when w.quest_type = 'arrive' then coalesce(w.arrive_check, 'gps') else 'gps' end, w.catch_count
  )
  on conflict (id) do update set
    ordinal = excluded.ordinal, location_lat = excluded.location_lat, location_lng = excluded.location_lng, name = excluded.name,
    quest_type = excluded.quest_type, points = excluded.points, description = excluded.description,
    image = excluded.image, puzzle_kind = excluded.puzzle_kind, choices = excluded.choices,
    arrive_check = excluded.arrive_check, catch_count=excluded.catch_count;
  if w.quest_type = 'arrive' and w.arrive_check = 'gps_qr' then
    insert into private.private_hunt_quest_secrets as s (quest_id, qr_token)
    values (quest_id, encode(extensions.gen_random_bytes(16), 'hex'))
    on conflict on constraint hunt_waypoint_secrets_pkey do update
      set answer = null, qr_token = coalesce(s.qr_token, excluded.qr_token);
  elsif w.quest_type = 'puzzle' then
    insert into private.private_hunt_quest_secrets (quest_id, answer) values (quest_id, answer_text)
    on conflict on constraint hunt_waypoint_secrets_pkey do update set answer = excluded.answer, qr_token = null;
  else
    delete from private.private_hunt_quest_secrets s where s.quest_id = w.id;
  end if;
end $function$;

CREATE OR REPLACE FUNCTION public.private_hunt_quest_save(p_hunt text, p_quest jsonb)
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

CREATE OR REPLACE FUNCTION public.private_hunt_quest_delete(p_quest uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare h public.hunts;
begin
  h := private.private_hunt_lock_managed((select hunt_id from public.private_hunt_quests where id = p_quest));
  if h.status = 'closed' or (h.status = 'published' and h.ends_at <= now())
  then raise exception 'closed'; end if;
  if private.private_hunt_locked(h.id) then raise exception 'hunt_locked' using errcode = 'PT409'; end if;
  delete from public.private_hunt_quests where id = p_quest and hunt_id = h.id;
end $function$;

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

CREATE OR REPLACE FUNCTION public.private_hunt_review(p_hunt text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if not exists (select 1 from public.hunts h where h.id = p_hunt and h.kind = 'private' and private.private_hunt_role(h) is not null)
  then raise exception 'not allowed' using errcode = '42501'; end if;
  return (
    with members as (
      select p.id as "user", p.name, p.avatar, m.points, m.finished_at,
        extract(epoch from m.finished_at - m.started_at)::integer as duration_s,
        p.id = auth.uid() as you
      from public.private_hunt_members m join public.profiles p on p.id = m.user_id where m.hunt_id = p_hunt
    )
    select jsonb_build_object('members', coalesce(jsonb_agg(to_jsonb(m)
      order by points desc, duration_s nulls last, name, "user"), '[]'::jsonb),
      'stats', jsonb_build_object('joined', count(*), 'finished', count(finished_at),
        'per_quest', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'done',
          (select count(*) from public.private_hunt_quest_progress c where c.quest_id = w.id
            and c.completed_at is not null)) order by w.ordinal)
          from public.private_hunt_quests w where w.hunt_id = p_hunt), '[]'::jsonb)))
    from members m
  );
end $function$;

CREATE OR REPLACE FUNCTION public.private_hunt_organized()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select coalesce(jsonb_agg(private.private_hunt_draft(h) || jsonb_build_object(
    'id', h.id, 'role', private.private_hunt_role(h), 'status', h.status, 'join_code', h.join_code, 'area', private.private_hunt_area(h.id),
    'joined', (select count(*) from public.private_hunt_members m where m.hunt_id = h.id),
    'joined_at', null, 'finished_at', null, 'points', 0, 'preview', false,
    'quests', coalesce((select jsonb_agg(to_jsonb(w) - 'hunt_id' order by w.ordinal)
      from public.private_hunt_quests w where w.hunt_id = h.id), '[]'::jsonb))
    order by h.starts_at desc, h.id), '[]'::jsonb)
  from public.hunts h where h.kind = 'private' and private.private_hunt_role(h) is not null
$function$;

CREATE OR REPLACE FUNCTION private.can_access_hunt_media(object_name text, owner_only boolean)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.hunts h
    where h.id = (storage.foldername(object_name))[1] and h.kind = 'private'
      and (private.private_hunt_role(h) is not null or (not owner_only and h.hidden_at is null and exists (
        select 1 from public.private_hunt_members m where m.hunt_id = h.id and m.user_id = auth.uid()
      )))
  )
$function$;

-- Only the current run's collection status controls the older player screens.
-- The member row retains the original claim and Passport stamp across replays.
CREATE OR REPLACE FUNCTION private.private_hunt_player_object(h hunts, m private_hunt_members)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select private.private_hunt_draft(h) || jsonb_build_object(
    'id', h.id, 'join_code', h.join_code, 'status', h.status,
    'area', case when m.user_id is not null then private.private_hunt_area(h.id) end,
    'joined_at', m.joined_at, 'finished_at', m.finished_at, 'points', coalesce(m.points, 0),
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

create function public.private_hunt_reorder(p_hunt text, p_order uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  h public.hunts := private.private_hunt_lock_managed(p_hunt);
  quest_count integer;
begin
  if private.private_hunt_locked(h.id)
  then raise exception 'hunt_locked' using errcode = 'PT409'; end if;
  if h.status = 'closed' or (h.status = 'published' and h.ends_at <= now())
  then raise exception 'closed'; end if;
  select count(*) into quest_count from public.private_hunt_quests q where q.hunt_id = h.id;
  if p_order is null or coalesce(array_ndims(p_order), 1) <> 1
    or cardinality(p_order) <> quest_count
    or (select count(distinct requested.id) from unnest(p_order) as requested(id)
        join public.private_hunt_quests q on q.id = requested.id and q.hunt_id = h.id) <> quest_count
  then raise exception 'bad_order'; end if;

  update public.private_hunt_quests q
  set ordinal = requested.ordinality::integer
  from unnest(p_order) with ordinality as requested(id, ordinality)
  where q.hunt_id = h.id and q.id = requested.id and q.ordinal <> requested.ordinality;
end
$$;

create function public.private_hunt_reset(p_hunt text, p_user uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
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

  update public.private_hunt_members m
  set started_at = null, finished_at = null, points = 0
  where m.hunt_id = h.id and (p_user is null or m.user_id = p_user);
  get diagnostics affected = row_count;

  return jsonb_build_object('reset', affected, 'locked', private.private_hunt_locked(h.id));
end
$$;

create function public.private_hunt_admins(p_hunt text)
returns table ("user" uuid, name text, avatar jsonb, added_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.hunts h
      where h.id = p_hunt and h.kind = 'private' and private.private_hunt_role(h) is not null)
  then raise exception 'not allowed' using errcode = '42501'; end if;

  return query select p.id, p.name, p.avatar, a.added_at
  from private.private_hunt_co_admins a join public.profiles p on p.id = a.user_id
  where a.hunt_id = p_hunt order by a.added_at, a.user_id;
end
$$;

create function public.private_hunt_admin_add(p_hunt text, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare h public.hunts := private.private_hunt_lock_owned(p_hunt);
begin
  if not exists (select 1 from public.friendships f where f.user_id = h.owner and f.friend_id = p_user)
  then raise exception 'not_friend'; end if;
  if exists (select 1 from private.private_hunt_co_admins a where a.hunt_id = h.id and a.user_id = p_user)
  then return; end if;
  if (select count(*) from private.private_hunt_co_admins a where a.hunt_id = h.id) >= 3
  then raise exception 'too_many'; end if;

  insert into private.private_hunt_co_admins (hunt_id, user_id) values (h.id, p_user);
end
$$;

create function public.private_hunt_admin_remove(p_hunt text, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare h public.hunts := private.private_hunt_lock_owned(p_hunt);
begin
  delete from private.private_hunt_co_admins a where a.hunt_id = h.id and a.user_id = p_user;
end
$$;

create function public.private_hunt_delete(p_hunt text)
returns void language plpgsql security definer set search_path = '' as $$
declare h public.hunts := private.private_hunt_lock_owned(p_hunt);
begin
  delete from public.hunts where id = h.id;
end
$$;

revoke all on function public.private_hunt_reorder(text, uuid[]), public.private_hunt_reset(text, uuid),
  public.private_hunt_admins(text), public.private_hunt_admin_add(text, uuid), public.private_hunt_admin_remove(text, uuid),
  public.private_hunt_delete(text) from public, anon, authenticated, service_role;
grant execute on function public.private_hunt_reorder(text, uuid[]), public.private_hunt_reset(text, uuid),
  public.private_hunt_admins(text), public.private_hunt_admin_add(text, uuid), public.private_hunt_admin_remove(text, uuid),
  public.private_hunt_delete(text) to authenticated;
