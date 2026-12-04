-- Supply the paths to the three held migrations with psql -v r4=... -v r5=... -v r6=...
\set ON_ERROR_STOP on
begin;
set local lock_timeout = '3s';
set local plpgsql.check_asserts = on;

-- Renaming a dispatcher preserves its OID. Snapshot its body and access context before DDL.
create temporary table rr_functions on commit drop as
select p.oid, p.proname, p.prosrc, p.proconfig, p.prosecdef
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('private', 'public') and (
  p.proname like 'admin_undo%' or p.proname in (
    'todays_hunt_fill', 'landmark_finish', 'corrupted_fight_start',
    'award_catch_copies', 'copies_per_catch'
  )
);

create temporary table rr_actions on commit drop as
select distinct on (action, target_type) action, target_type, id
from private.admin_actions
order by action, target_type, id desc;

\i :r4
\i :r5
\i :r6

do $verify$
declare
  player uuid := gen_random_uuid();
  center record;
  nearby jsonb;
  hunt_city text;
  smallest integer;
  first_day date := current_date + 2800;
  day_offset integer;
begin
  assert not exists (
    select 1 from rr_functions r left join pg_proc p on p.oid = r.oid
    where (p.prosrc, p.proconfig, p.prosecdef) is distinct from (r.prosrc, r.proconfig, r.prosecdef)
  ), 'A pre-existing dispatcher, scheduler, fight or award implementation changed';

  insert into auth.users (id, email) values (player, player || '@example.invalid');
  insert into public.profiles (id, name) values (player, 'Rollback check') on conflict do nothing;
  perform set_config('request.jwt.claim.sub', player::text, true);
  select * into strict center from private.todays_hunt_center('taipei');
  insert into public.corrupted_spots (city, timezone, lat, lng, habitat, source_ref)
  select 'Taipei', 'Asia/Taipei', center.lat, center.lng, 'square', 'qa:rollback:' || gen_random_uuid()
  from generate_series(1, 360);
  nearby := public.game_nearby(center.lat, center.lng, 10);
  assert jsonb_array_length(nearby->'spawns') > 0, 'No nearby spawn tested';
  assert not exists (
    select from jsonb_array_elements(nearby->'spawns') s
    where not (s ? 'tier') or (s->>'tier')::smallint is distinct from private.corrupted_spawn_tier(s->>'spawn_id')
  ), 'Incorrect or missing elite tier';

  -- Exhaust the smallest real pool in an unused future window, then require a repeat.
  select city, min(n) into strict hunt_city, smallest from (
    select c.name as city, p.type, count(*)::integer n
    from unnest(array['taipei', 'hongkong', 'macau', 'singapore']) as c(name)
    cross join lateral private.todays_hunt_pool(c.name) p
    group by c.name, p.type
  ) pools group by city having count(*) = 2 and min(n) between 1 and 29
  order by min(n), city limit 1;
  assert private.todays_hunt_date(hunt_city, now()) is not null;
  assert not exists (select from private.todays_hunt_schedule
    where city = hunt_city and hunt_date between first_day - 30 and first_day + smallest + 30);
  for day_offset in 0..smallest loop
    assert private.todays_hunt_fill(hunt_city, first_day + day_offset) is null, 'Scheduler refused a day';
  end loop;
  assert (select count(*) from private.todays_hunt_schedule where city = hunt_city
    and hunt_date between first_day and first_day + smallest) = 3 * (smallest + 1);
  assert exists (
    select r.pool_id from private.todays_hunt_schedule s join private.quest_rules r on r.id = s.quest_id
    where s.city = hunt_city and s.hunt_date between first_day and first_day + smallest and r.pool_id is not null
    group by r.pool_id having count(distinct r.id) > 1
  ), 'No reused pool item with fresh quest snapshots';
end
$verify$;

-- Check the routing decision without undoing a real user's action.
savepoint probe_dispatch;
create or replace function private.admin_undo_before_builder_cities(p_action_id bigint, p_note text default null)
returns jsonb language sql security definer set search_path = ''
as $$ select jsonb_build_object('legacy_action_id', p_action_id) $$;

do $routing$
declare
  item record;
  synthetic_id bigint := -1000;
begin
  for item in select * from rr_actions loop
    assert public.admin_undo(item.id) = jsonb_build_object('legacy_action_id', item.id),
      format('Legacy route lost for %s / %s', item.action, item.target_type);
  end loop;
  -- Also cover action literals in old handlers with no matching historical Activity row.
  for item in select distinct m[1] as action from rr_functions r
    cross join lateral regexp_matches(r.prosrc, '''([a-z_]+[.][a-z_.]+)''', 'g') m
    where r.proname like 'admin_undo%' and not exists (select from rr_actions a where a.action = m[1])
  loop
    synthetic_id := synthetic_id - 1;
    insert into private.admin_actions (id, actor, actor_snapshot, action, target_type, target_id, target_label)
      overriding system value values (synthetic_id, gen_random_uuid(), '{}', item.action, 'legacy_probe', '', '');
    assert public.admin_undo(synthetic_id) = jsonb_build_object('legacy_action_id', synthetic_id), item.action;
  end loop;
end
$routing$;
rollback to savepoint probe_dispatch;
rollback;
