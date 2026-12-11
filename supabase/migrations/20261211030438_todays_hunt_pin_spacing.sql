-- Today’s Hunt keeps a clear gap between the three automatically booked pins.
-- Repair existing unplayed clashes and keep their originals for Activity Undo.
begin;

create function private.todays_hunt_pin_clear(
  p_lat double precision, p_lng double precision, p_picked private.quest_rules[]
)
returns boolean language sql immutable set search_path = '' as $$
  select not exists (
    select 1 from unnest(p_picked) r
    where public.distance_m(p_lat, p_lng, r.location_lat, r.location_lng) < 30
  )
$$;

revoke all on function private.todays_hunt_pin_clear(double precision, double precision, private.quest_rules[])
  from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.todays_hunt_fill(p_city text, p_date date)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  rules private.quest_rules[] := '{}';
  picked private.quest_rules[];
  rule private.quest_rules;
  quest_type private.quest_type;
  pos integer;
  pick uuid;
  pin public.public_capsule_spots;
begin
  if not exists (select 1 from private.todays_hunt_center(p_city)) then
    return 'missing_landmark';
  end if;
  if (select count(*) from private.todays_hunt_schedule where city=p_city and hunt_date=p_date) = 3 then
    return null;
  end if;
  perform private.todays_hunt_lock(p_city);
  select coalesce(array_agg(r order by d.ordinal), '{}') into picked
  from private.todays_hunt_schedule d join private.quest_rules r on r.id=d.quest_id
  where d.city=p_city and d.hunt_date=p_date;

  for pos in 1..3 loop
    if exists (select 1 from private.todays_hunt_schedule
               where city=p_city and hunt_date=p_date and ordinal=pos) then
      continue;
    end if;
    quest_type := (array['question','price','catch']::private.quest_type[])[pos];
    if quest_type = 'catch' then
      select w.* into pin from public.public_capsule_spots w
      cross join private.todays_hunt_center(p_city) c
      where w.kind='common' and w.game_enabled and w.hidden_at is null
        and public.distance_m(c.lat,c.lng,w.lat,w.lng) <= 1500
        and private.todays_hunt_pin_clear(w.lat, w.lng, picked)
      order by md5(p_city || ':' || (p_date - date '2000-01-01') || ':' || w.id), w.id
      limit 1;
      if not found then
        if exists (
          select 1 from public.public_capsule_spots w
          cross join private.todays_hunt_center(p_city) c
          where w.kind='common' and w.game_enabled and w.hidden_at is null
            and public.distance_m(c.lat,c.lng,w.lat,w.lng) <= 1500
        ) then return 'pin_spacing'; end if;
        return 'missing_catch_pin';
      end if;
      rule := null;
      rule.type := 'catch';
      rule.location_lat := pin.lat;
      rule.location_lng := pin.lng;
      rule.name_zh := pin.name_zh;
      rule.name_en := pin.name_en;
      rule.catch_count := 3;
    else
      select p.id into pick from private.todays_hunt_pool(p_city) p
      where p.type=quest_type::text
        and private.todays_hunt_pin_clear(p.location_lat, p.location_lng, picked)
        and not exists (
        select 1 from private.todays_hunt_schedule d join private.quest_rules r on r.id=d.quest_id
        where d.city=p_city and d.hunt_date between p_date-30 and p_date+30 and r.pool_id=p.id
      )
      order by md5(p_city || ':' || (p_date - date '2000-01-01') || ':' ||
        coalesce(p.legacy_price_id::text,p.id::text)), p.id
      limit 1;
      if not found then
        -- Reuse the least recently booked eligible item when the 30-day window is full.
        select p.id into pick
        from private.todays_hunt_pool(p_city) p
        cross join lateral (
          select max(d.hunt_date) as last_booked
          from private.todays_hunt_schedule d
          join private.quest_rules r on r.id=d.quest_id
          where d.city=p_city and d.hunt_date<=p_date and r.pool_id=p.id
        ) usage
        where p.type=quest_type::text and usage.last_booked is distinct from p_date
          and private.todays_hunt_pin_clear(p.location_lat, p.location_lng, picked)
        order by usage.last_booked asc nulls first, p.id
        limit 1;
        if not found then
          if exists (
            select 1 from private.todays_hunt_pool(p_city) p
            where p.type=quest_type::text and not exists (
              select 1 from private.todays_hunt_schedule d join private.quest_rules r on r.id=d.quest_id
              where d.city=p_city and d.hunt_date=p_date and r.pool_id=p.id
            )
          ) then return 'pin_spacing'; end if;
          return 'missing_' || quest_type::text;
        end if;
      end if;
      rule := private.quest_rule_from_pool(pick,quest_type);
    end if;
    picked := array_append(picked, rule);
    rules[pos] := rule;
  end loop;
  -- Check the final coordinates, including existing slots and any pool item
  -- edited between the candidate query and the saved snapshot.
  if exists (
    select 1 from unnest(picked) with ordinality a
    join unnest(picked) with ordinality b on a.ordinality < b.ordinality
    where public.distance_m(a.location_lat, a.location_lng, b.location_lat, b.location_lng) < 30
  ) then return 'pin_spacing'; end if;
  for pos in 1..3 loop
    rule := rules[pos];
    if rule.type is null then continue; end if;
    rule.id := gen_random_uuid();
    insert into private.quest_rules select rule.*;
    insert into private.todays_hunt_schedule values (p_city,p_date,pos,rule.id);
  end loop;
  return null;
end $function$;

-- This is the Today’s Hunt handler in the existing Activity Undo chain.
create or replace function private.admin_undo_before_spin_reward(p_action_id bigint,p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  event private.admin_actions;
  hunt_city text;
  day date;
  today date;
  ordinals integer[];
begin
  select * into event from private.admin_actions where id=p_action_id;
  if event.target_type is distinct from 'todays_hunt' then
    return private.admin_undo_before_todays_hunt(p_action_id,p_note);
  end if;
  perform private.require_game_editor();
  if event.action not in ('todays_hunt.set','todays_hunt.swap','todays_hunt.rebook') then raise exception 'not_undoable'; end if;
  hunt_city := split_part(event.target_id,'/',1);
  day := split_part(event.target_id,'/',2)::date;
  if event.action = 'todays_hunt.rebook' then
    perform pg_advisory_xact_lock(private.todays_hunt_date_key(hunt_city,day));
    perform private.todays_hunt_lock(hunt_city);
    today := private.todays_hunt_date(hunt_city,clock_timestamp());
    if day < today or exists (
      select 1 from private.todays_hunt_plays p where p.city=hunt_city and p.hunt_date=day
    ) then raise exception 'day_started'; end if;
  else
    perform private.todays_hunt_lock_future(hunt_city,day);
  end if;
  select array_agg(key::int) into ordinals from jsonb_object_keys(event.after) as keys(key);
  if private.todays_hunt_slots(hunt_city,day,ordinals) is distinct from event.after
    or exists (select 1 from private.admin_actions a where a.target_type='todays_hunt'
      and a.target_id=event.target_id and a.after->>'undo_of'=event.id::text)
  then raise exception 'stale'; end if;
  perform private.todays_hunt_write_slots(hunt_city,day,event.before);
  perform private.admin_log('undo','todays_hunt',event.target_id,event.target_label,
    event.after,event.before || jsonb_build_object('undo_of',event.id),p_note);
  return private.todays_hunt_admin_day(hunt_city,day,coalesce(day=today,false),null);
end $$;

-- The city lock freezes bookings during the scan. A date lock is tried
-- without waiting so an in-flight player or editor cannot deadlock with us.
-- A busy date aborts the transaction and the release can retry.
do $rebook$
declare
  ordinals constant integer[] := array[1, 2, 3];
  empty_day constant jsonb := '{"1":null,"2":null,"3":null}';
  system_actor constant uuid := '00000000-0000-0000-0000-000000000000';
  region record;
  day date;
  slot record;
  rule private.quest_rules;
  picked private.quest_rules[];
  clear_slots jsonb;
  original jsonb;
  fill_reason text;
begin
  for region in
    select private.city_key(r.id) as city, r.timezone
    from private.game_regions r
    where r.timezone is not null
    order by r.id
  loop
    perform private.todays_hunt_lock(region.city);
    for day in
      select distinct a.hunt_date
      from private.todays_hunt_schedule a
      join private.todays_hunt_schedule b on b.city=a.city and b.hunt_date=a.hunt_date
        and a.ordinal < b.ordinal
      join private.quest_rules ra on ra.id=a.quest_id
      join private.quest_rules rb on rb.id=b.quest_id
      where a.city=region.city
        and a.hunt_date >= (clock_timestamp() at time zone region.timezone)::date
        and public.distance_m(ra.location_lat, ra.location_lng, rb.location_lat, rb.location_lng) < 30
        and not exists (
          select 1 from private.todays_hunt_plays p where p.city=a.city and p.hunt_date=a.hunt_date
        )
      order by a.hunt_date
    loop
      if not pg_try_advisory_xact_lock(private.todays_hunt_date_key(region.city,day)) then
        raise exception 'Today''s Hunt is in use in % on %. Retry the migration.', region.city, day;
      end if;
      if day < (clock_timestamp() at time zone region.timezone)::date or exists (
        select 1 from private.todays_hunt_plays p where p.city=region.city and p.hunt_date=day
      ) then continue; end if;

      original := private.todays_hunt_slots(region.city,day,ordinals);
      picked := '{}';
      clear_slots := '{}';
      for slot in
        select d.ordinal, r as rule
        from private.todays_hunt_schedule d join private.quest_rules r on r.id=d.quest_id
        where d.city=region.city and d.hunt_date=day order by d.ordinal
      loop
        rule := slot.rule;
        if private.todays_hunt_pin_clear(rule.location_lat,rule.location_lng,picked) then
          picked := array_append(picked,rule);
        else
          clear_slots := clear_slots || jsonb_build_object(slot.ordinal::text,null);
        end if;
      end loop;

      -- Keep already booked, non-clashing slots. If those fixed choices
      -- leave no legal replacement, try booking the whole day normally.
      perform private.todays_hunt_write_slots(region.city,day,clear_slots);
      fill_reason := private.todays_hunt_fill(region.city,day);
      if fill_reason is not null then
        perform private.todays_hunt_write_slots(region.city,day,empty_day);
        fill_reason := private.todays_hunt_fill(region.city,day);
      end if;

      insert into private.admin_actions
        (actor,actor_snapshot,action,target_type,target_id,target_label,before,after,note)
      values (system_actor,jsonb_build_object('id',system_actor,'name','Today''s Hunt migration','avatar',null),
        'todays_hunt.rebook','todays_hunt',region.city || '/' || to_char(day,'YYYY-MM-DD'),
        region.city || ' ' || to_char(day,'YYYY-MM-DD'),original,
        private.todays_hunt_slots(region.city,day,ordinals),
        concat_ws(' ', '20261211030438: maintain 30 m between quest pins.', fill_reason));
    end loop;
  end loop;
end;
$rebook$;

commit;
