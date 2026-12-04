CREATE OR REPLACE FUNCTION private.todays_hunt_fill(p_city text, p_date date)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  rules private.quest_rules[] := '{}';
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
      order by md5(p_city || ':' || (p_date - date '2000-01-01') || ':' || w.id), w.id
      limit 1;
      if not found then return 'missing_catch_pin'; end if;
      rule := null;
      rule.type := 'catch';
      rule.location_lat := pin.lat;
      rule.location_lng := pin.lng;
      rule.name_zh := pin.name_zh;
      rule.name_en := pin.name_en;
      rule.catch_count := 3;
    else
      select p.id into pick from private.todays_hunt_pool(p_city) p
      where p.type=quest_type::text and not exists (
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
        order by usage.last_booked asc nulls first, p.id
        limit 1;
        if not found then return 'missing_' || quest_type::text; end if;
      end if;
      rule := private.quest_rule_from_pool(pick,quest_type);
    end if;
    rules[pos] := rule;
  end loop;
  for pos in 1..3 loop
    rule := rules[pos];
    if rule.type is null then continue; end if;
    rule.id := gen_random_uuid();
    insert into private.quest_rules select rule.*;
    insert into private.todays_hunt_schedule values (p_city,p_date,pos,rule.id);
  end loop;
  return null;
end $function$;
