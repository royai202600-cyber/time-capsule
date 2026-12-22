-- Run after the publication migration in the same rollback transaction as the baseline.
create temp table tc294_seed as
select p.*,s.answer
from private.question_pool p join private.question_pool_secrets s using(id)
where not coalesce((select pool from tc294_before) ? p.id::text,false);

do $$
begin
  if exists (
    select 1 from tc294_before a where
      a.pool is distinct from (select jsonb_object_agg(id,to_jsonb(p))
        from private.question_pool p where a.pool ? p.id::text)
      or a.secrets is distinct from (select jsonb_agg(to_jsonb(s) order by s.id)
        from private.question_pool_secrets s where a.pool ? s.id::text)
      or a.schedule is distinct from (select jsonb_agg(to_jsonb(s) order by city,hunt_date,ordinal) from private.todays_hunt_schedule s)
      or a.plays is distinct from (select md5(string_agg(to_jsonb(s)::text,'' order by user_id,city,hunt_date)) from private.todays_hunt_plays s)
      or a.scheduler is distinct from pg_get_functiondef('private.todays_hunt_fill(text,date)'::regprocedure)
  ) then raise exception 'Existing pool, answers, bookings, plays, or scheduler changed'; end if;

  if (select count(*) from tc294_seed) <> 96
    or exists (
      select 1 from tc294_seed p
      left join lateral private.todays_hunt_center(p.city) c on true
      where p.sticker_id is null or p.status <> 'published' or p.type <> 'question' or p.kind <> 'choice'
        or p.city not in ('taipei','hongkong','macau','singapore')
        or p.checked_on is distinct from date '2026-12-11'
        or p.source_url not like 'https://%' or c.lat is null
        or p.location_lat is null or p.location_lng is null
        or jsonb_array_length(p.choices) is distinct from 3
        or public.distance_m(c.lat,c.lng,p.location_lat,p.location_lng) not between 0 and 1500
        or jsonb_typeof(p.answer) is distinct from 'number'
        or (p.answer #>> '{}')::int not between 0 and 2
        or not exists (select from private.todays_hunt_pool(p.city) eligible where eligible.id=p.id)
    )
    or (select count(*) from (
      select city from tc294_seed group by city having count(*)=24
    ) cities) <> 4
    or (select count(*) from (
      select city,sticker_id from tc294_seed group by city,sticker_id having count(*)=2
    ) paired) <> 48
    or exists (
      select city,location_lat,location_lng from tc294_seed
      group by city,location_lat,location_lng having count(*)>4
    )
    or (select count(*) from (
      select city,answer from tc294_seed group by city,answer having count(*)=8
    ) balanced) <> 12
  then raise exception 'Published seed, answer balance, pin distribution, or scheduling eligibility is wrong'; end if;
end $$;

select city,count(*) as published,max(round(public.distance_m(c.lat,c.lng,s.location_lat,s.location_lng))) as farthest_m
from tc294_seed s cross join lateral private.todays_hunt_center(s.city) c group by city order by city;

-- Book only as-yet unbooked future dates in the rollback transaction with the real scheduler.
create temp table tc294_forecast (city text, hunt_date date, primary key(city,hunt_date));
do $$
declare
  city_id text;
  day date;
  first_day date;
  reason text;
begin
  for city_id,first_day in
    select private.city_key(r.id),(statement_timestamp() at time zone r.timezone)::date+1
    from private.game_regions r
    where r.city_status in ('live','staff')
      and exists (select from private.todays_hunt_center(private.city_key(r.id)))
    order by r.id
  loop
    for offset_days in 0..39 loop
      day := first_day+offset_days;
      if exists (select from private.todays_hunt_schedule s where s.city=city_id and s.hunt_date=day) then
        continue;
      end if;
      reason := private.todays_hunt_fill(city_id,day);
      if reason is not null then raise exception 'Cannot book % %: %',city_id,day,reason; end if;
      insert into tc294_forecast values (city_id,day);
    end loop;
  end loop;

  if (select count(distinct city) from tc294_forecast) < 4 or exists (
    select 1 from tc294_forecast f
    where (select count(*) from private.todays_hunt_schedule s
      where s.city=f.city and s.hunt_date=f.hunt_date) <> 3
  ) or exists (
    select 1 from tc294_forecast f
    join private.todays_hunt_schedule a using(city,hunt_date)
    join private.todays_hunt_schedule b on b.city=f.city and b.hunt_date=f.hunt_date and a.ordinal<b.ordinal
    join private.quest_rules ra on ra.id=a.quest_id
    join private.quest_rules rb on rb.id=b.quest_id
    where public.distance_m(ra.location_lat,ra.location_lng,rb.location_lat,rb.location_lng)<30
  ) then raise exception 'Future dates have incomplete or clashing pins'; end if;
end $$;

select f.city,count(distinct f.hunt_date) as forecast_days,
  min(public.distance_m(ra.location_lat,ra.location_lng,rb.location_lat,rb.location_lng)) as closest_pair_m
from tc294_forecast f
join private.todays_hunt_schedule a using(city,hunt_date)
join private.todays_hunt_schedule b on b.city=f.city and b.hunt_date=f.hunt_date and a.ordinal<b.ordinal
join private.quest_rules ra on ra.id=a.quest_id
join private.quest_rules rb on rb.id=b.quest_id
group by f.city order by f.city;

create temp table tc294_people (id uuid primary key, label text not null);
insert into tc294_people values (gen_random_uuid(), 'editor'), (gen_random_uuid(), 'player');
insert into auth.users(id,email) select id, 'tc294-'||id||'@example.invalid' from tc294_people;
insert into public.profiles(id,name) select id,'TC294 '||label from tc294_people on conflict (id) do nothing;
insert into private.admin_members(user_id,role) select id,'owner' from tc294_people where label='editor';
grant select on tc294_people to authenticated;

select set_config('request.jwt.claim.sub',(select id::text from tc294_people where label='editor'),true);
update private.stickers_config set enabled = true where singleton;

do $$
declare
  picked_pool uuid := (select id from private.question_pool
    where city='taipei' and sticker_id='phrase-zan' order by id limit 1);
  activity bigint;
  saved jsonb;
  row_on_page jsonb;
  old_day jsonb;
  sticker_day jsonb;
  today date;
  player uuid := (select id from tc294_people where label='player');
  answer jsonb;
  owned_before jsonb;
begin
  -- Preserve the booked control under a real JWT even on an empty local calendar.
  update private.question_pool set status='draft'
    where id in (select id from tc294_seed where city='taipei');
  old_day := public.todays_hunt('taipei');
  update private.question_pool set status='published'
    where id in (select id from tc294_seed where city='taipei');
  if exists (select 1 from jsonb_array_elements(old_day->'quests') q where q ? 'sticker') then
    raise exception 'Existing unlinked day gained a sticker field'; end if;

  begin
    update private.question_pool set sticker_id='phrase-zou-san' where id=picked_pool;
    raise exception 'Direct update accepted a cross-city sticker';
  exception when foreign_key_violation then null;
  end;
  begin
    perform public.admin_question_pool_save(jsonb_build_object('id',picked_pool,'sticker_id','phrase-zou-san'));
    raise exception 'Admin save accepted a cross-city sticker';
  exception when raise_exception then
    if sqlerrm <> 'invalid_sticker' then raise; end if;
  end;

  saved := public.admin_question_pool_save(jsonb_build_object('id',picked_pool,'sticker_id','phrase-to-sia'));
  select id into strict activity from private.admin_actions
    where target_id=picked_pool::text and action='question_pool.edit' order by id desc limit 1;
  if saved->>'sticker_id' is distinct from 'phrase-to-sia' or saved ? 'answer'
    or public.admin_undo(activity)->>'sticker_id' is distinct from 'phrase-zan'
  then raise exception 'Admin save or Activity Undo lost the sticker or exposed the answer'; end if;

  saved := public.admin_question_pool_save(jsonb_build_object('id',picked_pool,'sticker_id',null));
  select id into strict activity from private.admin_actions
    where target_id=picked_pool::text and action='question_pool.edit' order by id desc limit 1;
  if saved->>'sticker_id' is not null or public.admin_undo(activity)->>'sticker_id' is distinct from 'phrase-zan'
  then raise exception 'Clear and Undo did not round-trip'; end if;

  select q into row_on_page
  from jsonb_array_elements(public.admin_question_pool_list('taipei','published',(
    select max(id::text)::uuid from private.question_pool where city='taipei' and status='published' and id<picked_pool
  ))->'items') q where (q->>'id')::uuid=picked_pool;
  if row_on_page->>'sticker_id' is distinct from 'phrase-zan' or row_on_page ? 'answer' then
    raise exception 'Admin list omitted metadata or exposed the answer'; end if;

  -- Keep the Taipei control unchanged. Test booking on Macau, where a single
  -- sticker question is eligible in this rollback transaction.
  today := private.todays_hunt_date('macau',statement_timestamp());
  select id into strict picked_pool from private.question_pool where city='macau'
    and sticker_id='phrase-zou-san' order by id limit 1;
  update private.question_pool set status='draft' where city='macau' and type='question'
    and id<>picked_pool and status='published';
  delete from private.todays_hunt_schedule where city='macau' and hunt_date=today;
  perform set_config('request.jwt.claim.sub',player::text,true);
  sticker_day := public.todays_hunt('macau');
  if sticker_day#>>'{quests,0,sticker}' is distinct from 'phrase-zou-san'
    or sticker_day#>>'{quests,0,sticker_colour}' is distinct from 'grey'
    or sticker_day->'quests'->0 ? 'correct_answer'
    or sticker_day->'quests'->2 ? 'sticker'
    or exists (
      select 1 from private.todays_hunt_schedule d join private.quest_rules r on r.id=d.quest_id
      where d.city='macau' and d.hunt_date=today and d.ordinal=1 and r.pool_id is distinct from picked_pool
    )
  then raise exception 'Freshly booked day returned the wrong sticker or exposed the answer'; end if;
  if public.todays_hunt('taipei') is distinct from old_day then
    raise exception 'Unlinked control day changed'; end if;

  select jsonb_build_object('choice',s.answer) into strict answer
  from private.question_pool_secrets s where id=picked_pool;
  owned_before := public.sticker_wallet()->'owned';
  saved := public.todays_hunt_attempt('macau',1,answer);
  if saved->>'ok' is distinct from 'true' or saved->'correct_answer' is distinct from answer
    or saved ? 'sticker' or public.sticker_wallet()->'owned' is distinct from owned_before
  then raise exception 'Answer shape or reward changed'; end if;
end $$;

select 'Sticker payloads, admin list/edit/Undo, and answers passed' as result;
