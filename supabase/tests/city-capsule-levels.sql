-- Run after the held migration inside a rollback transaction.
create function pg_temp.city_level_error(statement text, expected text)
returns void language plpgsql as $$
begin
  begin execute statement;
  exception when others then
    if sqlerrm=expected then return; end if;
    raise exception 'expected %, got %',expected,sqlerrm;
  end;
  raise exception 'expected %, call succeeded',expected;
end $$;

do $$
<<fixture>>
declare
  player uuid := gen_random_uuid();
  contact uuid := gen_random_uuid();
  editor uuid := gen_random_uuid();
  actor uuid;
  city text;
  request_id uuid := gen_random_uuid();
  result jsonb;
  slot record;
  answer jsonb;
  local_day date;
  prior_coins integer := 0;
  activity bigint;
begin
  assert not has_function_privilege('anon','public.my_city(text)','execute');
  assert not has_table_privilege('authenticated','private.city_capsule_levels','select');
  assert (select count(*) from private.city_level_catalogue)=24;
  foreach actor in array array[player,contact,editor] loop
    insert into auth.users(id,email) values(actor,'city-levels-rollback-'||actor||'@example.invalid');
    insert into public.profiles(id,name) values(actor,'City levels rollback') on conflict do nothing;
  end loop;
  insert into private.admin_members(user_id,role) values(editor,'owner');
  perform set_config('request.jwt.claim.sub',player::text,true);
  perform pg_temp.city_level_error('select public.my_city(''tokyo'')','bad_city');
  perform pg_temp.city_level_error(format('select public.friend_city(%L,%L)','taipei',contact),'not_friends');
  update private.stickers_config set enabled=false,coins_todays_hunt=40 where singleton;

  foreach city in array array['taipei','hongkong','macau','singapore'] loop
    result := public.my_city(city);
    assert result->>'coins'=prior_coins::text and jsonb_array_length(result->'capsules')=6;
    assert result->'costs'='[20,40,80,160,320]'::jsonb and result->'copy_costs'='[2,4,8,16,32]'::jsonb;
    assert not exists(select from jsonb_array_elements(result->'capsules') a
      where (a->>'level',a->>'copies') is distinct from ('1','0'));
    result := public.todays_hunt(city);
    local_day := (result->>'date')::date;
    for slot in select s.ordinal,r.type,r.correct_answer,r.catch_count
      from private.todays_hunt_schedule s join private.quest_rules r on r.id=s.quest_id
      where s.city=fixture.city and s.hunt_date=local_day order by s.ordinal
    loop
      answer := case slot.type when 'catch' then jsonb_build_object('caught',slot.catch_count)
        else slot.correct_answer end;
      assert public.todays_hunt_attempt(city,slot.ordinal,answer)->>'ok'='true';
    end loop;
    assert public.todays_hunt(city)->>'finished'='true';
    prior_coins := prior_coins+40;
    result := public.my_city(city);
    assert result->>'coins'=prior_coins::text;
    assert result#>>'{capsules,0,copies}'='2' and result#>>'{capsules,1,copies}'='2'
      and result#>>'{capsules,2,copies}'='0';
    perform pg_temp.city_level_error(format('select public.todays_hunt_attempt(%L,3,%L)',city,'{"caught":0}'),'already_done');
    assert (select count(*) from private.sticker_coin_events e where e.user_id=player and e.source='todays_hunt')=prior_coins/40;
  end loop;

  perform pg_temp.city_level_error(format('select public.upgrade_city_capsule(%L,%L,%L)',
    'taipei','teapot',gen_random_uuid()),'insufficient_copies');
  update private.sticker_wallets set gold_coins=0 where user_id=player;
  perform pg_temp.city_level_error(format('select public.upgrade_city_capsule(%L,%L,%L)',
    'taipei','bubble-tea',request_id),'insufficient_coins');
  update private.sticker_wallets set gold_coins=160 where user_id=player;
  update private.city_capsule_levels set copies=3 where user_id=player and city_id='taipei' and vessel_id='bubble-tea';
  result := public.upgrade_city_capsule('taipei','bubble-tea',request_id);
  assert result->>'coins'='140' and result#>>'{capsules,0,level}'='2' and result#>>'{capsules,0,copies}'='1';
  assert public.upgrade_city_capsule('taipei','bubble-tea',request_id)=result;
  assert public.my_city('singapore')->>'coins'='140';
  perform pg_temp.city_level_error(format('select public.upgrade_city_capsule(%L,%L,%L)',
    'taipei','bubble-tea',gen_random_uuid()),'city_level');
  assert not exists(select from public.owned_vessels where user_id=player and vessel='bubble-tea');

  -- Lowest level first, then the fullest unfinished bar, then map order.
  insert into private.city_capsule_levels(user_id,city_id,vessel_id,level,copies)
  select player,city_id,vessel_id,case when ordinal=1 then 6 when ordinal=5 then 2 else 1 end,
    case when ordinal in (3,4,5) then 1 else 100 end
  from private.city_level_catalogue where city_id='taipei'
  on conflict(user_id,city_id,vessel_id) do update set level=excluded.level,copies=excluded.copies;
  perform private.credit_city_hunt_copies(player,'taipei');
  result := public.my_city('taipei');
  assert result#>>'{capsules,2,copies}'='3' and result#>>'{capsules,3,copies}'='3' and result#>>'{capsules,4,copies}'='1';
  perform private.credit_city_hunt_copies(player,'taipei');
  assert public.my_city('taipei')#>>'{capsules,4,copies}'='3';
  perform private.credit_city_hunt_copies(player,'taipei');
  assert public.my_city('taipei')#>>'{capsules,4,copies}'='5';
  perform private.credit_city_hunt_copies(player,'taipei');
  assert public.my_city('taipei')#>>'{capsules,4,copies}'='5';
  perform pg_temp.city_level_error(format('select public.upgrade_city_capsule(%L,%L,%L)',
    'taipei','bubble-tea',gen_random_uuid()),'top_level');

  insert into public.friendships(user_id,friend_id) values(contact,player),(player,contact);
  perform set_config('request.jwt.claim.sub',contact::text,true);
  result := public.friend_city('taipei',player);
  assert not (result ? 'coins') and not exists(select from jsonb_array_elements(result->'capsules') a where a ? 'copies');
  perform pg_temp.city_level_error('select public.admin_city_level_settings()','forbidden');

  perform set_config('request.jwt.claim.sub',editor::text,true);
  assert public.admin_city_level_settings_save(array[10,20,40,80,160],array[1,2,4,8,16])->'costs'='[10,20,40,80,160]'::jsonb;
  select max(id) into activity from private.admin_actions where target_type='city_level_settings';
  assert public.admin_undo(activity)->'copy_costs'='[2,4,8,16,32]'::jsonb;
  perform pg_temp.city_level_error('select public.admin_city_level_settings_save(array[0,2,4,8,16],array[1,2,4,8,16])','bad_costs');
end $$;

select 'Four city levels, shared purse, hunt copy ordering, privacy and cost Undo passed' as result;
