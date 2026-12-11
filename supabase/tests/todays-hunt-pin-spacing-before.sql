-- Run before the held migration, inside the same rollback transaction.
create temporary table todays_hunt_spacing_fixture (
  hunt_date date primary key,
  played boolean not null,
  slots jsonb not null,
  player uuid not null
) on commit drop;

do $$
declare
  player_id uuid := gen_random_uuid();
  first_day date := private.todays_hunt_date('taipei',statement_timestamp()) + 80;
  day date;
  question_rule private.quest_rules;
  price_rule private.quest_rules;
  catch_rule private.quest_rules;
  pool_item uuid;
begin
  insert into auth.users(id,email)
    values (player_id,'tc-pin-spacing-' || player_id || '@example.invalid');
  insert into public.profiles(id,name) values (player_id,'Pin spacing rollback')
    on conflict(id) do nothing;
  insert into private.admin_members(user_id,role) values (player_id,'admin');

  select id into strict pool_item from private.todays_hunt_pool('taipei')
    where type='question' order by id limit 1;
  question_rule := private.quest_rule_from_pool(pool_item,'question');

  select id into strict pool_item from private.todays_hunt_pool('taipei')
    where type='price' order by id limit 1;
  price_rule := private.quest_rule_from_pool(pool_item,'price');
  price_rule.location_lat := question_rule.location_lat;
  price_rule.location_lng := question_rule.location_lng;

  select r.* into strict catch_rule
  from private.todays_hunt_schedule s join private.quest_rules r on r.id=s.quest_id
  where s.city='taipei' and s.ordinal=3
    and public.distance_m(question_rule.location_lat,question_rule.location_lng,r.location_lat,r.location_lng) >= 30
  order by s.hunt_date desc limit 1;

  for offset_days in 0..1 loop
    day := first_day + offset_days;
    question_rule.id := gen_random_uuid();
    price_rule.id := gen_random_uuid();
    catch_rule.id := gen_random_uuid();
    insert into private.quest_rules select question_rule.*;
    insert into private.quest_rules select price_rule.*;
    insert into private.quest_rules select catch_rule.*;
    insert into private.todays_hunt_schedule values
      ('taipei',day,1,question_rule.id),('taipei',day,2,price_rule.id),('taipei',day,3,catch_rule.id);
    insert into todays_hunt_spacing_fixture
      values (day,offset_days=1,private.todays_hunt_slots('taipei',day,array[1,2,3]),player_id);
  end loop;

  insert into private.todays_hunt_plays(user_id,city,hunt_date,results,score)
    values (player_id,'taipei',first_day+1,'{"1":{"done":true,"ok":true,"points":10}}',10);
end $$;
