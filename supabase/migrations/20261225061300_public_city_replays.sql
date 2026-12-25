-- Presence of a share timestamp records consent. Earlier saves stay unshared.
alter table private.hunt_finished_runs add column shared_at timestamptz;

create index hunt_finished_runs_shared_user_idx on private.hunt_finished_runs (user_id,shared_at desc,id desc)
  where shared_at is not null and points is not null;
create index hunt_finished_runs_public_city_idx on private.hunt_finished_runs (hunt_id,shared_at)
  where kind='city' and shared_at is not null and points is not null;

-- Map Builder keeps previous quest versions. Their lineage survives a
-- rename, while the version records the type and the location for the run.
create function private.city_replay_current_course(h public.hunts)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_array(h.style,h.route_mode,
    jsonb_build_object('lat',h.area_lat,'lng',h.area_lng,'radius_m',h.area_radius_m),
    coalesce(jsonb_agg(
      jsonb_build_array(coalesce(q.lineage_id,q.quest_id),q.ordinal,r.location_lat,r.location_lng,r.type)
      order by q.ordinal
    ),'[]'::jsonb))
  from private.city_hunt_located_quests q
  join private.quest_rules r on r.id=q.quest_id
  where q.hunt_id=h.id and q.retired_at is null
$$;

create function private.city_replay_walked_course(r private.hunt_finished_runs)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_array(s.style,s.route_mode,r.area,coalesce((
    select jsonb_agg(jsonb_build_array(coalesce(q.lineage_id,q.quest_id),
      punch->'ordinal',punch->'lat',punch->'lng',rule.type) order by (punch->>'ordinal')::integer)
    from jsonb_array_elements(r.punches) punch
    left join private.city_hunt_located_quests q on q.quest_id=(punch->>'quest_id')::uuid and q.hunt_id=r.hunt_id
    left join private.quest_rules rule on rule.id=q.quest_id
  ),'[]'::jsonb))
  from private.city_hunt_run_settings s
  where (s.hunt_id,s.user_id,s.run_at)=(r.hunt_id,r.user_id,r.started_at)
$$;

-- Give the readers the same allowlisted payload. The timestamps only supply
-- relative punch and finish times.
create function private.hunt_replay_stops(p_kind text, p_stops jsonb)
returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'quest_id', q->'quest_id', 'ordinal', q->'ordinal',
    'name_zh', q->'name_zh', 'name_en', q->'name_en',
    'lat', q->'lat', 'lng', q->'lng', 'type', coalesce(rule.type::text, pq.quest_type::text)
  ) order by (q->>'ordinal')::integer, q->>'quest_id'), '[]'::jsonb)
  from jsonb_array_elements(p_stops) q
  left join private.quest_rules rule on p_kind = 'city' and rule.id = (q->>'quest_id')::uuid
  left join public.private_hunt_quests pq on p_kind = 'private' and pq.id = (q->>'quest_id')::uuid
$$;

create function private.hunt_replay_route(
  r private.hunt_finished_runs, p public.profiles, player uuid,
  playable boolean default true, course_stops jsonb default '[]'::jsonb
)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', r.id, 'name', p.name,
    'avatar', case when p.avatar->>'set' = 'illus' and p.avatar->>'id' ~ '^[0-9]{2}$'
      then jsonb_build_object('set', 'illus', 'id', p.avatar->>'id') end,
    'you', r.user_id = player,
    'duration_s', floor(extract(epoch from r.finished_at - r.started_at))::integer,
    'points', case when playable then r.points else '[]'::jsonb end,
    'punches', case when playable then coalesce((
      select jsonb_agg(jsonb_build_object(
        'quest_id', coalesce(stop->'quest_id',q->'quest_id'),
        't', floor(extract(epoch from (q->>'at')::timestamptz - r.started_at))::integer
      ) order by (q->>'ordinal')::integer)
      from jsonb_array_elements(r.punches) q
      left join jsonb_array_elements(course_stops) stop on stop->'ordinal'=q->'ordinal'
      where q->>'at' is not null
    ), '[]'::jsonb) else '[]'::jsonb end
  )
$$;

revoke all on function private.city_replay_current_course(public.hunts),
  private.city_replay_walked_course(private.hunt_finished_runs), private.hunt_replay_stops(text,jsonb),
  private.hunt_replay_route(private.hunt_finished_runs,public.profiles,uuid,boolean,jsonb)
  from public, anon, authenticated, service_role;

create function public.city_replays()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  day_seed text := ((now() at time zone 'Asia/Taipei')::date - date '2000-01-01')::text;
begin
  if player is null then raise exception 'not_allowed'; end if;

  return coalesce((
    with recent as materialized (
      select r.id,r.hunt_id,r.user_id,md5(day_seed || ':' || r.id::text) as draw
      from private.hunt_finished_runs r
      where r.kind='city' and r.shared_at>now()-interval '720 hours' and r.points is not null
    ), courses as materialized (
      select h.id,private.city_replay_current_course(h) as course
      from public.hunts h
      where h.kind='system' and h.status='live' and h.hidden_at is null
        and exists (select from recent r where r.hunt_id=h.id)
    ), eligible as materialized (
      select recent.*
      from recent
      join courses c on c.id=recent.hunt_id
      join private.hunt_finished_runs r on r.id=recent.id
      where private.city_replay_walked_course(r)=c.course
    ), picked_hunts as (
      select distinct hunt_id,md5(day_seed || ':' || hunt_id) as draw
      from eligible
      order by draw,hunt_id
      limit 10
    )
    select jsonb_agg(jsonb_build_object(
      'id',h.id,'name_zh',h.name_zh,'name_en',h.name_en,'style',h.style,'route_mode',h.route_mode,
      'area',jsonb_build_object('lat',sample.area->'lat','lng',sample.area->'lng','radius_m',sample.area->'radius_m'),
      'stops',private.hunt_replay_stops('city',sample.punches),
      'routes',(
        select jsonb_agg(private.hunt_replay_route(r,p,player,course_stops=>sample.punches) order by picked.ordinal)
        from unnest(draw.ids) with ordinality picked(id,ordinal)
        join private.hunt_finished_runs r on r.id=picked.id
        join public.profiles p on p.id=r.user_id
      )
    ) order by picked_hunt.draw,h.id)
    from picked_hunts picked_hunt
    join public.hunts h on h.id=picked_hunt.hunt_id
    cross join lateral (
      select array(
        select runner.id
        from (
          select distinct on (e.user_id) e.id,e.draw
          from eligible e where e.hunt_id=h.id
          order by e.user_id,e.draw,e.id
        ) runner
        order by runner.draw,runner.id
        limit 4
      ) as ids
    ) draw
    -- Use the first picked run's stops. Match punch IDs to those stops
    -- when another run used an earlier version with the same course.
    join private.hunt_finished_runs sample on sample.id=draw.ids[1]
  ),'[]'::jsonb);
end
$$;

create function public.my_replays()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
begin
  if player is null then raise exception 'not_allowed'; end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', h.id, 'kind', r.kind, 'playable', course.playable,
      'name_zh', case when r.kind = 'private' then h.name_en else h.name_zh end,
      'name_en', h.name_en,
      'style', case when r.kind = 'city' then coalesce(s.style, 'challenge') else h.style end,
      'route_mode', case when r.kind = 'city' then coalesce(s.route_mode, 'ordered') else h.route_mode end,
      'area', jsonb_build_object('lat', r.area->'lat', 'lng', r.area->'lng', 'radius_m', r.area->'radius_m'),
      'stops', private.hunt_replay_stops(r.kind, r.punches),
      'routes', jsonb_build_array(private.hunt_replay_route(r, p, player, course.playable))
    ) order by r.shared_at desc,r.id desc)
    from (
      select id from private.hunt_finished_runs
      where user_id=player and shared_at is not null and points is not null
      order by shared_at desc,id desc
      limit 10
    ) latest
    join private.hunt_finished_runs r on r.id=latest.id
    join public.hunts h on h.id = r.hunt_id
    join public.profiles p on p.id = r.user_id
    left join private.city_hunt_run_settings s
      on r.kind = 'city' and (s.hunt_id, s.user_id, s.run_at) = (r.hunt_id, r.user_id, r.started_at)
    cross join lateral (
      select r.kind='private' or coalesce(private.city_replay_walked_course(r)=private.city_replay_current_course(h),false) as playable
    ) course
  ), '[]'::jsonb);
end
$$;

-- Retain membership checks and the older hunt-card response shape.
create or replace function public.hunt_routes(p_kind text,p_hunt text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  membership record;
  course jsonb;
  viewer_stops jsonb := '[]'::jsonb;
begin
  if player is null then raise exception 'not_allowed'; end if;
  if p_kind is null or p_kind not in ('private','city') then raise exception 'bad_hunt_kind'; end if;
  select * into membership from private.hunt_replay_member(p_kind,p_hunt,player);
  if not found then return '[]'::jsonb; end if;

  if p_kind='city' then
    select private.city_replay_current_course(h) into course from public.hunts h where h.id=p_hunt;
    select r.punches into viewer_stops from private.hunt_finished_runs r
    where (r.kind,r.hunt_id,r.user_id,r.started_at)=('city',p_hunt,player,membership.started_at)
      and private.city_replay_walked_course(r)=course;
    -- This RPC supplies routes for the stops already on the player's card.
    -- The public feed is where they can watch new runs with a different course.
    if membership.finished_at is not null and not found then return '[]'::jsonb; end if;
  end if;

  return coalesce((
    select jsonb_agg(private.hunt_replay_route(r,p,player,course_stops=>viewer_stops)
      || jsonb_build_object('user',r.user_id,'avatar',p.avatar,'started_at',r.started_at)
      order by r.finished_at-r.started_at,r.id)
    from private.hunt_finished_runs r join public.profiles p on p.id=r.user_id
    where r.kind=p_kind and r.hunt_id=p_hunt and r.shared_at is not null and r.points is not null
      and (p_kind='private' or private.city_replay_walked_course(r)=course)
      and (r.user_id=player or (membership.finished_at is not null and (p_kind='private'
        or (r.shared_at>now()-interval '720 hours' and exists (
          select from public.friendships f where (f.user_id,f.friend_id)=(player,r.user_id)
        )))))
  ),'[]'::jsonb);
end
$$;

create or replace function public.hunt_route_save(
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
  -- Lock once per player across both hunt kinds, before locking any run.
  perform from public.profiles where id=player for no key update;
  select * into saved from private.hunt_finished_runs
    where (kind,hunt_id,user_id,started_at)=(p_kind,p_hunt,player,coalesce(p_started_at,membership.started_at))
    for update;
  if not found then raise exception 'not_finished'; end if;
  if saved.shared_at is not null then
    if saved.points is null then raise exception 'replay_retired'; end if;
    return jsonb_build_object('id',saved.id);
  end if;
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
  ), shared_at=clock_timestamp() where id=saved.id;

  -- Keep the share timestamp as a record of a retired replay. Its finished
  -- run remains intact, but a retry cannot put its points back.
  update private.hunt_finished_runs set points=null
  where id in (
    select id from private.hunt_finished_runs
    where user_id=player and shared_at is not null and points is not null
    order by shared_at desc,id desc
    offset 10
  );
  return jsonb_build_object('id',saved.id);
end $$;

revoke all on function public.city_replays(), public.my_replays() from public, anon, authenticated, service_role;
grant execute on function public.city_replays(), public.my_replays() to authenticated;
