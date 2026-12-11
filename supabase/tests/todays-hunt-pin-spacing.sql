-- Run after the held migration, in the transaction that created the fixtures.
do $$
declare
  unplayed todays_hunt_spacing_fixture;
  played todays_hunt_spacing_fixture;
  event private.admin_actions;
  question_pool_id uuid;
  price_pool_id uuid;
  alternatives uuid[];
  price_rule private.quest_rules;
  test_day date;
  booked jsonb;
  result jsonb;
begin
  select * into strict unplayed from todays_hunt_spacing_fixture f where not f.played;
  select * into strict played from todays_hunt_spacing_fixture f where f.played;
  booked := private.todays_hunt_slots('taipei',unplayed.hunt_date,array[1,2,3]);
  assert booked->>'1'=unplayed.slots->>'1' and booked->>'2'<>unplayed.slots->>'2'
    and booked->>'3'=unplayed.slots->>'3', 'Rebook should replace only the clashing price';
  assert (select min(public.distance_m(a.location_lat,a.location_lng,b.location_lat,b.location_lng))
    from jsonb_each_text(booked) x join jsonb_each_text(booked) y on x.key<y.key
    join private.quest_rules a on a.id=x.value::uuid
    join private.quest_rules b on b.id=y.value::uuid) >= 30, 'Rebooked pins are too close';
  assert private.todays_hunt_slots('taipei',played.hunt_date,array[1,2,3])=played.slots;
  assert exists (select 1 from private.todays_hunt_plays p where p.user_id=played.player
    and p.city='taipei' and p.hunt_date=played.hunt_date and p.score=10
    and p.results='{"1":{"done":true,"ok":true,"points":10}}');
  assert not exists (select 1 from private.admin_actions a
    where a.action='todays_hunt.rebook' and a.target_id='taipei/' || played.hunt_date);

  select * into strict event from private.admin_actions a
    where a.action='todays_hunt.rebook' and a.target_id='taipei/' || unplayed.hunt_date;
  assert event.before=unplayed.slots and event.after=booked;
  perform set_config('request.jwt.claim.sub',unplayed.player::text,true);
  insert into private.todays_hunt_plays(user_id,city,hunt_date)
    values (unplayed.player,'taipei',unplayed.hunt_date);
  begin
    perform public.admin_undo(event.id,'Pin spacing must retain played days');
    assert false, 'Undo unexpectedly accepted a played date';
  exception when raise_exception then assert sqlerrm='day_started'; end;
  assert private.todays_hunt_slots('taipei',unplayed.hunt_date,array[1,2,3])=booked;
  delete from private.todays_hunt_plays p where p.user_id=unplayed.player
    and p.city='taipei' and p.hunt_date=unplayed.hunt_date;
  perform public.admin_undo(event.id,'Pin spacing rollback');
  assert private.todays_hunt_slots('taipei',unplayed.hunt_date,array[1,2,3])=unplayed.slots;
  assert exists (select 1 from private.admin_actions a where a.action='undo'
    and a.target_id=event.target_id and a.after->>'undo_of'=event.id::text);
  begin
    perform public.admin_undo(event.id,'Pin spacing repeated Undo');
    assert false, 'Undo unexpectedly accepted a stale event';
  exception when raise_exception then assert sqlerrm='stale'; end;

  -- Isolate the published pool to prove the reason and all-or-nothing booking.
  select pool_id into strict question_pool_id from private.quest_rules where id=(unplayed.slots->>'1')::uuid;
  select pool_id into strict price_pool_id from private.quest_rules where id=(unplayed.slots->>'2')::uuid;
  select array_agg(id order by id) into alternatives
  from (
    select p.id from private.todays_hunt_pool('taipei') p
    join private.question_pool q on q.id=question_pool_id
    where p.type='price' and p.id<>price_pool_id
      and public.distance_m(p.location_lat,p.location_lng,q.location_lat,q.location_lng) >= 30
    order by p.id limit 2
  ) eligible;
  assert cardinality(alternatives)=2;
  update private.question_pool set status='draft' where city='taipei' and status='published'
    and id not in (question_pool_id,price_pool_id);
  update private.question_pool p
    set (location_lat,location_lng)=(q.location_lat,q.location_lng)
    from private.question_pool q where p.id=price_pool_id and q.id=question_pool_id;
  result := public.admin_todays_hunt_calendar('taipei',played.hunt_date+1,1)->0;
  assert result->>'unavailable_reason'='pin_spacing' and result->'quests'='[]'::jsonb;
  assert not exists (select 1 from private.todays_hunt_schedule s
    where s.city='taipei' and s.hunt_date=played.hunt_date+1);
  update private.question_pool set status='draft' where id=price_pool_id;
  result := public.admin_todays_hunt_calendar('taipei',played.hunt_date+1,1)->0;
  assert result->>'unavailable_reason'='missing_price' and result->'quests'='[]'::jsonb;

  -- Prefer the fresh alternative first. After both have recent bookings,
  -- the older booking wins among those that clear the spacing check.
  test_day := played.hunt_date+15;
  update private.question_pool set status='published'
    where id=price_pool_id or id=any(alternatives);
  price_rule := private.quest_rule_from_pool(alternatives[1],'price');
  price_rule.id := gen_random_uuid();
  insert into private.quest_rules select price_rule.*;
  insert into private.todays_hunt_schedule values ('taipei',test_day-5,2,price_rule.id);
  result := public.admin_todays_hunt_calendar('taipei',test_day,1)->0;
  assert result->'quests'->1->>'pool_id'=alternatives[2]::text, 'A fresh separated item should win';
  result := public.admin_todays_hunt_calendar('taipei',test_day+1,1)->0;
  assert result->'quests'->1->>'pool_id'=alternatives[1]::text, 'Use the oldest booking that clears spacing';
end $$;

select 'Pin spacing re-pick, played protection, Activity Undo, calendar reasons and oldest-booking fallback passed' as result;
