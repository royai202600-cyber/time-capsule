-- An elapsed window closes play. An explicit close ends organizer edits.
-- Reset still clears the first-start lock before the window or quests can change.
-- Publish already checks the latest saved end under the same hunt row lock.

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
    starts_at timestamptz, ends_at timestamptz, time_limit_min integer, guide_mode text, guide_lat double precision, guide_lng double precision);
  draft.guide_mode := coalesce(draft.guide_mode,h.guide_mode);
  if not (p_draft ? 'guide_mode') then draft.guide_lat:=h.guide_lat; draft.guide_lng:=h.guide_lng; end if;
  if nullif(btrim(draft.name), '') is null then raise exception 'name required'; end if;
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
    starts_at = draft.starts_at, ends_at = draft.ends_at, time_limit_min = draft.time_limit_min, guide_mode=draft.guide_mode,guide_lat=draft.guide_lat,guide_lng=draft.guide_lng
  where id = h.id;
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
  if h.status = 'closed'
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
  if h.status='closed' then raise exception 'closed'; end if;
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
  if h.status = 'closed'
  then raise exception 'closed'; end if;
  if private.private_hunt_locked(h.id) then raise exception 'hunt_locked' using errcode = 'PT409'; end if;
  delete from public.private_hunt_quests where id = p_quest and hunt_id = h.id;
end $function$;

create or replace function public.private_hunt_reorder(p_hunt text, p_order uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare
  h public.hunts := private.private_hunt_lock_managed(p_hunt);
  quest_count integer;
begin
  if private.private_hunt_locked(h.id)
  then raise exception 'hunt_locked' using errcode = 'PT409'; end if;
  if h.status = 'closed'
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
