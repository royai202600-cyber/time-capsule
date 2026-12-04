-- Read after R4, including inside the held migration's rollback transaction.
with cities as (
  select r.id, r.city, c.outline
  from private.game_regions r
  join private.game_map_coverage c on c.id = r.coverage_id
  where r.id in ('taipei', 'hong-kong', 'macau', 'singapore')
), inventory as (
  select c.id as city, case when s.kind = 'landmark' then 'Landmark' else 'Waypost' end as kind,
    s.id, s.name_en as label, s.status::text, s.lat, s.lng, c.outline
  from cities c join public.public_capsule_spots s on s.city_en = c.city
  union all
  select c.id, 'Corrupted Capsule spot', s.id, s.source_ref, s.status::text, s.lat, s.lng, c.outline
  from cities c join public.corrupted_spots s on s.city = c.city
  union all
  select c.id, 'Located question', q.id, q.prompt_en, q.status::text, q.location_lat, q.location_lng, c.outline
  from cities c join private.question_pool q on q.city = private.city_key(c.id)
  where q.location_lat is not null and q.location_lng is not null
), checked as (
  select *, extensions.st_covers(outline, extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)) as inside
  from inventory
)
select city, kind, count(*) as checked, count(*) filter (where not inside) as outside,
  coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', label, 'status', status, 'lat', lat, 'lng', lng)
    order by id) filter (where not inside), '[]'::jsonb) as exceptions
from checked group by city, kind order by city, kind;
