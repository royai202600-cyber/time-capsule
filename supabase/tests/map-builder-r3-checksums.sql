-- Run inside BEGIN, before the held migration. Call r3_checksums() again
-- after the candidate and fixtures. The only normalized legacy field is status.
create function pg_temp.r3_checksums() returns table (hunt_id text, checksum text)
language sql as $$
  select h.id, md5(jsonb_build_array(
    to_jsonb(h) || jsonb_build_object('status', case h.status when 'live' then 'published' else h.status end),
    (select jsonb_agg(to_jsonb(q) order by q.ordinal) from public.city_hunt_quests q where q.hunt_id=h.id),
    (select jsonb_agg((to_jsonb(q) - array['retired_at','lineage_id']) order by q.ordinal)
      from private.city_hunt_located_quests q where q.hunt_id=h.id),
    (select jsonb_agg(to_jsonb(r) order by r.id) from private.quest_rules r
      join private.city_hunt_located_quests q on q.quest_id=r.id where q.hunt_id=h.id),
    (select jsonb_agg(to_jsonb(p) order by p.user_id) from public.city_hunt_quest_progress p where p.hunt_id=h.id),
    (select jsonb_agg(to_jsonb(p) order by p.quest_id,p.user_id) from private.city_hunt_located_progress p
      join private.city_hunt_located_quests q on q.quest_id=p.quest_id where q.hunt_id=h.id),
    (select jsonb_agg(to_jsonb(p) order by p.user_id,p.waypost_id) from public.city_hunt_spin_credits p where p.hunt_id=h.id),
    (select jsonb_agg(to_jsonb(p) order by p.user_id) from public.city_hunt_passport_stamps p where p.hunt_id=h.id),
    (select jsonb_agg(to_jsonb(p) order by p.user_id,p.day) from public.city_hunt_runs p where p.hunt_id=h.id),
    (select jsonb_agg(to_jsonb(p) order by p.user_id,p.source,p.reference) from public.xp_events p
      where (p.source='hunt' and p.reference=h.id) or (p.source='hunt_repeat' and p.reference like h.id||':%'))
  )::text)
  from public.hunts h where h.id in ('xinyi-2026-11','senado-square-2026-11','hkust-2026-11')
$$;
create temp table r3_before on commit drop as select * from pg_temp.r3_checksums();
