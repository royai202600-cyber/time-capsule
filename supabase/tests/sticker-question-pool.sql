-- Run in a rollback transaction, after loading the held catalogue, pool link
-- and draft seed. Run sticker-question-pool-baseline.sql before the migrations.
do $$
begin
  if exists (
    select 1 from tc294_before a where
      a.pool is distinct from (select jsonb_object_agg(id,to_jsonb(p)-'sticker_id')
        from private.question_pool p where p.sticker_id is null)
      or a.secrets is distinct from (select jsonb_agg(to_jsonb(s) order by s.id)
        from private.question_pool_secrets s join private.question_pool p using(id) where p.sticker_id is null)
      or a.schedule is distinct from (select jsonb_agg(to_jsonb(s) order by city,hunt_date,ordinal) from private.todays_hunt_schedule s)
      or a.plays is distinct from (select md5(string_agg(to_jsonb(s)::text,'' order by user_id,city,hunt_date)) from private.todays_hunt_plays s)
      or a.scheduler is distinct from pg_get_functiondef('private.todays_hunt_fill(text,date)'::regprocedure)
  ) then raise exception 'Existing pool, keys, schedule, plays, or scheduler changed'; end if;
end $$;

do $$
begin
  if (select count(*) from private.question_pool where sticker_id is not null) <> 96
    or exists (
      select 1 from private.question_pool p
      left join private.question_pool_secrets s using (id)
      left join lateral private.todays_hunt_center(p.city) c on true
      where p.sticker_id is not null and (
        p.status <> 'draft' or p.type <> 'question' or p.kind <> 'choice'
        or p.checked_on is distinct from date '2026-12-11'
        or p.source_url is null or c.lat is null
        or p.location_lat is null or p.location_lng is null
        or jsonb_array_length(p.choices) is distinct from 3
        or public.distance_m(c.lat,c.lng,p.location_lat,p.location_lng) not between 0 and 1500
        or jsonb_typeof(s.answer) is distinct from 'number'
        or (s.answer #>> '{}')::int not between 0 and jsonb_array_length(p.choices) - 1
      )
    )
    or (select count(*) from (
      select city, sticker_id from private.question_pool where sticker_id is not null
      group by city, sticker_id having count(*) = 2
    ) paired) <> 48
    or exists (
      select city, location_lat, location_lng from private.question_pool where sticker_id is not null
      group by city, location_lat, location_lng having count(*) > 4
    )
    or (select count(*) from (
      select p.city, s.answer
      from private.question_pool p join private.question_pool_secrets s using (id)
      where p.sticker_id is not null
      group by p.city, s.answer having count(*) = 8
    ) balanced) <> 12
    or exists (
      select 1 from (values ('taipei'), ('hongkong'), ('macau'), ('singapore')) cities(city)
      cross join lateral private.todays_hunt_pool(cities.city) p
      where p.sticker_id is not null
    )
  then raise exception 'Draft seed, answer balance, pin distribution, or scheduling eligibility is wrong'; end if;
end $$;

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
  old_day jsonb := public.todays_hunt('taipei');
  sticker_day jsonb;
  today date;
  player uuid := (select id from tc294_people where label='player');
  answer jsonb;
  owned_before jsonb;
begin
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
  from jsonb_array_elements(public.admin_question_pool_list('taipei','draft',(
    select max(id::text)::uuid from private.question_pool where city='taipei' and status='draft' and id<picked_pool
  ))->'items') q where (q->>'id')::uuid=picked_pool;
  if row_on_page->>'sticker_id' is distinct from 'phrase-zan' or row_on_page ? 'answer' then
    raise exception 'Admin list omitted metadata or exposed the answer'; end if;

  perform public.admin_question_pool_set_status(picked_pool, 'published');
  -- Keep the Taipei control unchanged. Test booking on Macau, where a single
  -- sticker question is eligible in this rollback transaction.
  today := private.todays_hunt_date('macau',statement_timestamp());
  select id into strict picked_pool from private.question_pool where city='macau'
    and sticker_id='phrase-zou-san' order by id limit 1;
  perform public.admin_question_pool_set_status(picked_pool, 'published');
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
