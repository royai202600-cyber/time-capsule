-- Run after the held migration inside a rollback transaction.
do $$
declare
  starter uuid := gen_random_uuid();
  outsider uuid := gen_random_uuid();
  day date := private.todays_hunt_date('taipei',statement_timestamp());
  started timestamptz;
  before_friends jsonb;
  board jsonb;
  row jsonb;
  slot record;
  answer jsonb;
  actor uuid;
  i integer;
begin
  assert not has_function_privilege('anon','public.todays_hunt_board(text)','execute');
  assert not has_table_privilege('authenticated','private.todays_hunt_clocks','select');
  insert into auth.users(id,email) values
    (starter,'hunt-board-starter-'||starter||'@example.invalid'),
    (outsider,'hunt-board-caller-'||outsider||'@example.invalid');
  insert into public.profiles(id,name) values(starter,'Board rollback starter'),(outsider,'Board rollback caller')
    on conflict do nothing;

  perform set_config('request.jwt.claim.sub',starter::text,true);
  before_friends := public.todays_hunt_friends('taipei');
  perform public.todays_hunt_start('taipei');
  select started_at into strict started from private.todays_hunt_clocks where user_id=starter and hunt_date=day;
  perform public.todays_hunt_start('taipei');
  assert (select started_at from private.todays_hunt_clocks where user_id=starter and hunt_date=day)=started;
  assert not exists(select from private.todays_hunt_plays where user_id=starter);
  assert public.todays_hunt_friends('taipei')=before_friends;
  assert private.todays_hunt_streak(starter,'taipei',day)=0;
  perform set_config('request.jwt.claim.sub',outsider::text,true);
  assert not exists(select from jsonb_array_elements(public.todays_hunt_board('taipei')) a where a->>'name'='Board rollback starter');

  perform set_config('request.jwt.claim.sub',starter::text,true);
  for slot in select s.ordinal,r.type,r.correct_answer,r.catch_count
    from private.todays_hunt_schedule s join private.quest_rules r on r.id=s.quest_id
    where s.city='taipei' and s.hunt_date=day order by s.ordinal
  loop
    answer := case slot.type when 'catch' then jsonb_build_object('caught',slot.catch_count) else slot.correct_answer end;
    assert public.todays_hunt_attempt('taipei',slot.ordinal,answer)->>'done'='true';
    if slot.ordinal<3 then
      assert (select finished_at from private.todays_hunt_clocks where user_id=starter and hunt_date=day) is null;
    end if;
  end loop;
  row := (select r from jsonb_array_elements(public.todays_hunt_board('taipei')) r where r->>'you'='true');
  assert row->>'finished'='true' and row->>'time_s' is not null;
  -- Use exact durations for the rank cases below.
  update private.todays_hunt_clocks set finished_at=started_at+interval '10 seconds' where user_id=starter;

  for i in 1..53 loop
    actor := gen_random_uuid();
    insert into auth.users(id,email) values(actor,'hunt-board-fixture-'||actor||'@example.invalid');
    insert into public.profiles(id,name) values(actor,'Board rollback '||i) on conflict do nothing;
    insert into private.todays_hunt_plays(user_id,city,hunt_date,score,finished)
      values(actor,'taipei',day,case when i<=4 then 30 else 29 end,true);
    if i<=2 then
      insert into private.todays_hunt_clocks(user_id,city,hunt_date,started_at,finished_at)
        values(actor,'taipei',day,now()-interval '1 minute',now()-interval '50 seconds');
    end if;
  end loop;
  perform set_config('request.jwt.claim.sub',outsider::text,true);
  board := public.todays_hunt_board('taipei');
  assert jsonb_array_length(board)=51;
  for i in 0..2 loop
    assert board->i->>'rank'='1' and board->i->>'time_s'='10';
  end loop;
  assert board->3->>'rank'='4' and board->3->'time_s'='null'::jsonb;
  assert board->4->>'rank'='4';
  row := (select r from jsonb_array_elements(board) r where r->>'you'='true');
  assert row->>'score'='0' and not (row ? 'user_id') and not (row ? 'streak');
  assert (select count(*) from jsonb_object_keys(row))=7;
  assert (row->>'rank')::bigint=(select count(*)+1 from private.todays_hunt_plays
    where city='taipei' and hunt_date=day and score>0);
  perform public.todays_hunt_start('taipei');
  assert public.todays_hunt_board('taipei')=board;

  perform public.todays_hunt_start('hongkong');
  assert not exists(select from private.todays_hunt_plays where user_id=outsider);
  assert (select count(*) from private.todays_hunt_clocks where user_id=outsider)=2;
end $$;
select 'Citywide ranks, speed ties, null times, top 50 and separate server clocks passed' as result;
