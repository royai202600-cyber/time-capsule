-- Old saves were for friends. A new Share action is required for public replays.
alter table private.hunt_finished_runs
  add column publicly_shared boolean not null default false;

create function private.mark_city_replay_shared()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.publicly_shared := coalesce(new.points is not null and new.user_id = auth.uid(), false);
  return new;
end
$$;

create trigger mark_city_replay_shared
before update of points on private.hunt_finished_runs
for each row when (new.kind = 'city' and (old.points is null or new.points is null))
execute function private.mark_city_replay_shared();

revoke all on function private.mark_city_replay_shared() from public, anon, authenticated, service_role;

create index hunt_finished_runs_public_city_idx on private.hunt_finished_runs (hunt_id)
  where kind = 'city' and publicly_shared and points is not null;

-- Give both readers the same allowlisted payload. The timestamps only supply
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
  r private.hunt_finished_runs, p public.profiles, player uuid
)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', r.id, 'name', p.name,
    'avatar', case when p.avatar->>'set' = 'illus' and p.avatar->>'id' ~ '^[0-9]{2}$'
      then jsonb_build_object('set', 'illus', 'id', p.avatar->>'id') end,
    'you', r.user_id = player,
    'duration_s', floor(extract(epoch from r.finished_at - r.started_at))::integer,
    'points', r.points,
    'punches', coalesce((
      select jsonb_agg(jsonb_build_object(
        'quest_id', q->'quest_id',
        't', floor(extract(epoch from (q->>'at')::timestamptz - r.started_at))::integer
      ) order by (q->>'ordinal')::integer)
      from jsonb_array_elements(r.punches) q where q->>'at' is not null
    ), '[]'::jsonb)
  )
$$;

revoke all on function private.hunt_replay_stops(text, jsonb),
  private.hunt_replay_route(private.hunt_finished_runs, public.profiles, uuid)
  from public, anon, authenticated, service_role;

create function public.city_replays()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  -- A date seed makes repeated opens agree, with a new draw at Taipei midnight.
  day_seed text := ((now() at time zone 'Asia/Taipei')::date - date '2000-01-01')::text;
begin
  if player is null then raise exception 'not_allowed'; end if;

  return coalesce((
    with eligible as (
      select r.id, r.hunt_id
      from private.hunt_finished_runs r
      join public.hunts h on h.id = r.hunt_id
      where r.kind = 'city' and r.publicly_shared and r.points is not null
        and h.kind = 'system' and h.status = 'live' and h.hidden_at is null
    ), picked_hunts as (
      select distinct hunt_id, md5(day_seed || ':' || hunt_id) as draw
      from eligible
      order by draw, hunt_id
      limit 10
    ), courses as (
      select r.id, r.hunt_id, coalesce(s.style, 'challenge') as style,
        coalesce(s.route_mode, 'ordered') as route_mode, r.area,
        (select jsonb_agg(q - 'at' order by (q->>'ordinal')::integer, q->>'quest_id')
         from jsonb_array_elements(r.punches) q) as stops,
        md5(day_seed || ':' || r.id::text) as draw
      from picked_hunts h
      join eligible e using (hunt_id)
      join private.hunt_finished_runs r on r.id = e.id
      left join private.city_hunt_run_settings s on (s.hunt_id, s.user_id, s.run_at) = (r.hunt_id, r.user_id, r.started_at)
    ), picked_courses as (
      -- Use the course from the first sampled run. Only comparable runs can join it.
      select distinct on (hunt_id) *
      from courses
      order by hunt_id, draw, id
    )
    select jsonb_agg(jsonb_build_object(
      'id', h.id, 'name_zh', h.name_zh, 'name_en', h.name_en,
      'style', c.style, 'route_mode', c.route_mode,
      'area', jsonb_build_object('lat', c.area->'lat', 'lng', c.area->'lng', 'radius_m', c.area->'radius_m'),
      'stops', private.hunt_replay_stops('city', c.stops),
      'routes', (
        select jsonb_agg(private.hunt_replay_route(r, p, player) order by picked.draw, picked.id)
        from (
          select v.id, v.draw
          from courses v
          where v.hunt_id = c.hunt_id and v.style = c.style and v.route_mode = c.route_mode
            and v.area = c.area and v.stops is not distinct from c.stops
          order by v.draw, v.id
          limit 4
        ) picked
        join private.hunt_finished_runs r on r.id = picked.id
        join public.profiles p on p.id = r.user_id
      )
    ) order by picked_hunt.draw, c.hunt_id)
    from picked_courses c
    join picked_hunts picked_hunt using (hunt_id)
    join public.hunts h on h.id = c.hunt_id
  ), '[]'::jsonb);
end
$$;

-- Owners can find and take down earlier shares even after a hunt leaves the listings.
create function public.my_replays()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
begin
  if player is null then raise exception 'not_allowed'; end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', h.id, 'kind', r.kind,
      'name_zh', case when r.kind = 'private' then h.name_en else h.name_zh end,
      'name_en', h.name_en,
      'style', case when r.kind = 'city' then coalesce(s.style, 'challenge') else h.style end,
      'route_mode', case when r.kind = 'city' then coalesce(s.route_mode, 'ordered') else h.route_mode end,
      'area', jsonb_build_object('lat', r.area->'lat', 'lng', r.area->'lng', 'radius_m', r.area->'radius_m'),
      'stops', private.hunt_replay_stops(r.kind, r.punches),
      'routes', jsonb_build_array(private.hunt_replay_route(r, p, player))
    ) order by r.started_at desc, r.id)
    from private.hunt_finished_runs r
    join public.hunts h on h.id = r.hunt_id
    join public.profiles p on p.id = r.user_id
    left join private.city_hunt_run_settings s
      on r.kind = 'city' and (s.hunt_id, s.user_id, s.run_at) = (r.hunt_id, r.user_id, r.started_at)
    where r.user_id = player and r.points is not null
  ), '[]'::jsonb);
end
$$;

revoke all on function public.city_replays(), public.my_replays() from public, anon, authenticated, service_role;
grant execute on function public.city_replays(), public.my_replays() to authenticated;
