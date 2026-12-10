-- Shared fixtures for the transaction tests and signed-in local RPC checks.
create function pg_temp.tc286_fixture(p_user uuid)
returns jsonb language plpgsql as $$
declare
  lm public.public_capsule_spots;
  opening_place public.places;
  city_hunt text := 'tc286-city-' || p_user;
  inside_hunt text := 'tc286-inside-' || p_user;
  outside_hunt text := 'tc286-outside-' || p_user;
  fight uuid;
  letter uuid;
begin
  select * into strict lm from public.public_capsule_spots
  where kind='landmark' and city_en='Taipei' and game_enabled and hidden_at is null and status='live'
    and landmark_vessel is not null order by id limit 1;
  select * into strict opening_place from public.places
  where id is distinct from lm.place order by id limit 1;
  insert into public.player_game(user_id,wax_balls,gold_balls) values (p_user,60,5);
  insert into private.game_speed_allowlist(user_id) values (p_user) on conflict do nothing;
  insert into private.sticker_wallets(user_id,gold_coins) values (p_user,73);
  insert into public.landmark_attempts(user_id,waypost_id,cracks_left,max_health,started_at,expires_at)
  values (p_user,lm.id,3,20,now()-interval '10 seconds',now()+interval '2 minutes') returning id into fight;

  insert into public.hunts(id,name_zh,name_en,city_zh,city_en,starts_at,ends_at,keeper_lat,keeper_lng,keeper_spot_zh,keeper_spot_en,
    area_lat,area_lng,area_radius_m,landmark,reward_xp,reward_gold,kind,status)
  values (city_hunt,'Test','Test','台北','Taipei',now()-interval '2 hours',now()+interval '2 hours',
    lm.lat,lm.lng,'Keeper','Keeper',lm.lat,lm.lng,1500,lm.id,71,4,'system','live');
  insert into public.city_hunt_quests(hunt_id,quest_type,ordinal,goal)
  values (city_hunt,'spin',1,1),(city_hunt,'restore',2,1),(city_hunt,'landmark',3,1);
  insert into public.city_hunt_quest_progress(hunt_id,user_id,joined_at,checked_in_at,spin_count,restore_count,landmark_count)
  values (city_hunt,p_user,now()-interval '2 minutes',now()-interval '1 minute',1,1,1);

  insert into public.hunts(id,name_zh,name_en,starts_at,ends_at,kind,owner,status)
  values
    (inside_hunt,'Test','Test',now()-interval '3 hours',now()-interval '1 hour','private',p_user,'closed'),
    (outside_hunt,'Test','Test',now()-interval '3 hours',now()-interval '1 hour','private',p_user,'closed');
  insert into public.private_hunt_quests(hunt_id,ordinal,location_lat,location_lng,name,quest_type,points)
  values (inside_hunt,1,lm.lat,lm.lng,'Arrive','arrive',10),(outside_hunt,1,0,0,'Arrive','arrive',10);
  insert into public.private_hunt_members(hunt_id,user_id,joined_at,started_at,finished_at,points)
  select h,p_user,now()-interval '3 hours',now()-interval '2 hours',now()-interval '90 minutes',10
  from unnest(array[inside_hunt,outside_hunt]) h;

  insert into public.capsules(sender,recipient,vessel,place,sealed_at,open_at)
  values (p_user,p_user,'dome',opening_place.id,now()-interval '2 days',now()-interval '1 day')
  returning id into letter;
  insert into public.capsule_contents(capsule_id,message) values (letter,'Test letter');
  return jsonb_build_object('landmark',lm.id,'lat',lm.lat,'lng',lm.lng,'vessel',lm.landmark_vessel,
    'fight',fight,'city',city_hunt,'inside',inside_hunt,'outside',outside_hunt,
    'letter',letter,'letter_lat',opening_place.lat,'letter_lng',opening_place.lng);
end;
$$;
