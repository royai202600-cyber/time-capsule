-- Held Release 4. City copies and levels are separate from vessel ownership.
create table private.city_level_settings (
  singleton boolean primary key default true check (singleton),
  costs integer[] not null check (
    cardinality(costs)=5 and array_ndims(costs)=1 and array_lower(costs,1)=1
    and array_position(costs,null) is null and 0 < all(costs)
  ),
  copy_costs integer[] not null check (
    cardinality(copy_costs)=5 and array_ndims(copy_costs)=1 and array_lower(copy_costs,1)=1
    and array_position(copy_costs,null) is null and 0 < all(copy_costs)
  )
);
insert into private.city_level_settings(costs,copy_costs)
values (array[20,40,80,160,320],array[2,4,8,16,32]);

create table private.city_level_catalogue (
  city_id text not null check (city_id in ('taipei','hongkong','macau','singapore')),
  vessel_id text not null,
  ordinal smallint not null check (ordinal between 1 and 6),
  primary key (city_id,vessel_id),
  unique (city_id,ordinal)
);

-- IDs match the app art keys, even when there is no Shop catalogue row.
insert into private.city_level_catalogue(city_id,vessel_id,ordinal) values
  ('taipei','bubble-tea',1), ('taipei','pineapple-cake',2), ('taipei','teapot',3),
  ('taipei','sky-lantern',4), ('taipei','bamboo-tower',5), ('taipei','north-gate',6),
  ('hongkong','bolo-bun',1), ('hongkong','dim-sum-steamer',2), ('hongkong','tram',3),
  ('hongkong','rwb-bag',4), ('hongkong','clock-tower',5), ('hongkong','red-bird',6),
  ('macau','egg-tart',1), ('macau','rooster',2), ('macau','pedicab',3),
  ('macau','candy-box',4), ('macau','lighthouse',5), ('macau','senado-fountain',6),
  ('singapore','tiffin',1), ('singapore','kamcheng',2), ('singapore','orchid',3),
  ('singapore','lucky-stars',4), ('singapore','durian',5), ('singapore','lionfish-fountain',6);

create table private.city_capsule_levels (
  user_id uuid not null references public.profiles(id) on delete cascade,
  city_id text not null,
  vessel_id text not null,
  level smallint not null default 1 check (level between 1 and 6),
  copies integer not null default 0 check (copies >= 0),
  primary key (user_id,city_id,vessel_id),
  foreign key (city_id,vessel_id) references private.city_level_catalogue(city_id,vessel_id)
);

create table private.city_level_requests (
  user_id uuid not null references public.profiles(id) on delete cascade,
  request_id uuid not null,
  primary key (user_id,request_id)
);

alter table private.city_level_settings enable row level security;
alter table private.city_level_catalogue enable row level security;
alter table private.city_capsule_levels enable row level security;
alter table private.city_level_requests enable row level security;
revoke all on private.city_level_settings,private.city_level_catalogue,
  private.city_capsule_levels,private.city_level_requests from public,anon,authenticated,service_role;

create function private.city_level_state(p_city text,p_user uuid,p_private boolean)
returns jsonb language plpgsql stable set search_path = '' as $$
declare result jsonb;
begin
  if not exists (select from private.city_level_catalogue where city_id=p_city)
  then raise exception 'bad_city'; end if;
  select jsonb_build_object('city_id',p_city,'costs',cfg.costs,'copy_costs',cfg.copy_costs,
    'capsules',(select jsonb_agg(
      jsonb_build_object('vessel_id',c.vessel_id,'level',coalesce(l.level,1))
      || case when p_private then jsonb_build_object('copies',coalesce(l.copies,0)) else '{}'::jsonb end
      order by c.ordinal)
      from private.city_level_catalogue c left join private.city_capsule_levels l
      on (l.user_id,l.city_id,l.vessel_id)=(p_user,c.city_id,c.vessel_id)
      where c.city_id=p_city))
    || case when p_private then jsonb_build_object('coins',coalesce((
      select gold_coins from private.sticker_wallets where user_id=p_user
    ),0)) else '{}'::jsonb end into result
  from private.city_level_settings cfg where cfg.singleton;
  return result;
end $$;

create function public.my_city(p_city text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  return private.city_level_state(p_city,auth.uid(),true);
end $$;

create function public.friend_city(p_city text,p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_allowed'; end if;
  if not exists (select from public.friendships where (user_id,friend_id)=(auth.uid(),p_user))
  then raise exception 'not_friends'; end if;
  return private.city_level_state(p_city,p_user,false);
end $$;

create function public.upgrade_city_capsule(p_city text,p_vessel text,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  purse bigint;
  capsule private.city_capsule_levels;
  lowest integer;
  cfg private.city_level_settings;
begin
  if player is null then raise exception 'not_allowed'; end if;
  if p_request_id is null then raise exception 'bad_request'; end if;
  if not exists (select from private.city_level_catalogue where city_id=p_city)
  then raise exception 'bad_city'; end if;
  if not exists (select from private.city_level_catalogue where (city_id,vessel_id)=(p_city,p_vessel))
  then raise exception 'bad_vessel'; end if;

  -- Sticker purchases, coin awards and city upgrades share this purse lock.
  insert into private.sticker_wallets(user_id) values (player) on conflict do nothing;
  select gold_coins into strict purse from private.sticker_wallets where user_id=player for update;
  if exists (select from private.city_level_requests where (user_id,request_id)=(player,p_request_id))
  then return private.city_level_state(p_city,player,true); end if;

  select * into capsule from private.city_capsule_levels
    where (user_id,city_id,vessel_id)=(player,p_city,p_vessel);
  capsule.level := coalesce(capsule.level,1);
  capsule.copies := coalesce(capsule.copies,0);
  if capsule.level=6 then raise exception 'top_level'; end if;
  select min(coalesce(l.level,1)) into lowest
  from private.city_level_catalogue c left join private.city_capsule_levels l
    on (l.user_id,l.city_id,l.vessel_id)=(player,c.city_id,c.vessel_id)
  where c.city_id=p_city;
  if capsule.level>lowest then raise exception 'city_level'; end if;
  select * into strict cfg from private.city_level_settings where singleton;
  if capsule.copies<cfg.copy_costs[capsule.level] then raise exception 'insufficient_copies'; end if;
  if purse<cfg.costs[capsule.level] then raise exception 'insufficient_coins'; end if;

  update private.sticker_wallets set gold_coins=gold_coins-cfg.costs[capsule.level] where user_id=player;
  update private.city_capsule_levels set level=level+1,copies=copies-cfg.copy_costs[capsule.level]
    where (user_id,city_id,vessel_id)=(player,p_city,p_vessel);
  insert into private.city_level_requests(user_id,request_id) values (player,p_request_id);
  return private.city_level_state(p_city,player,true);
end $$;

-- The existing attempt locks the player/city/day and calls this only on the
-- transition to finished, after the coin credit has locked the shared purse.
create function private.credit_city_hunt_copies(p_user uuid,p_city text)
returns void language sql set search_path = '' as $$
  insert into private.city_capsule_levels as levels(user_id,city_id,vessel_id,copies)
  select p_user,c.city_id,c.vessel_id,2
  from private.city_level_catalogue c
  cross join private.city_level_settings cfg
  left join private.city_capsule_levels l
    on (l.user_id,l.city_id,l.vessel_id)=(p_user,c.city_id,c.vessel_id)
  where c.city_id=p_city and coalesce(l.level,1)<6
    and coalesce(l.copies,0)<cfg.copy_costs[coalesce(l.level,1)]
  order by coalesce(l.level,1),coalesce(l.copies,0) desc,c.ordinal limit 2
  on conflict (user_id,city_id,vessel_id) do update set copies=levels.copies+excluded.copies
$$;

create function public.admin_city_level_settings()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.admin_can('read') then raise exception 'forbidden'; end if;
  return (select to_jsonb(c)-'singleton' from private.city_level_settings c where c.singleton);
end $$;

create function public.admin_city_level_settings_save(p_costs integer[],p_copy_costs integer[],p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  prior private.city_level_settings;
  saved private.city_level_settings;
begin
  perform private.require_game_editor();
  select * into strict prior from private.city_level_settings where singleton for update;
  begin
    update private.city_level_settings set costs=p_costs,copy_costs=p_copy_costs where singleton returning * into saved;
  exception when check_violation or not_null_violation then raise exception 'bad_costs';
  end;
  if prior is distinct from saved then
    perform private.admin_log('city_level.settings','city_level_settings','settings','City level costs',
      to_jsonb(prior),to_jsonb(saved),p_note);
  end if;
  return to_jsonb(saved)-'singleton';
end $$;

alter function public.admin_undo(bigint,text) rename to admin_undo_before_city_levels;
alter function public.admin_undo_before_city_levels(bigint,text) set schema private;

create function public.admin_undo(p_action_id bigint,p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  event private.admin_actions;
  prior private.city_level_settings;
  restored private.city_level_settings;
begin
  select * into event from private.admin_actions where id=p_action_id;
  if event.target_type is distinct from 'city_level_settings'
  then return private.admin_undo_before_city_levels(p_action_id,p_note); end if;
  perform private.require_game_editor();
  if event.action<>'city_level.settings' then raise exception 'not_undoable'; end if;
  select * into strict prior from private.city_level_settings where singleton for update;
  if to_jsonb(prior) is distinct from event.after or exists (
    select from private.admin_actions where target_type=event.target_type and target_id=event.target_id and id>event.id
  ) then raise exception 'stale'; end if;
  restored := jsonb_populate_record(null::private.city_level_settings,event.before);
  update private.city_level_settings set costs=restored.costs,copy_costs=restored.copy_costs where singleton;
  perform private.admin_log('undo',event.target_type,event.target_id,event.target_label,
    to_jsonb(prior),to_jsonb(restored)||jsonb_build_object('undo_of',event.id),p_note);
  return to_jsonb(restored)-'singleton';
end $$;

revoke all on function private.city_level_state(text,uuid,boolean),private.credit_city_hunt_copies(uuid,text),
  private.admin_undo_before_city_levels(bigint,text) from public,anon,authenticated,service_role;
revoke all on function public.my_city(text),public.friend_city(text,uuid),public.upgrade_city_capsule(text,text,uuid),
  public.admin_city_level_settings(),public.admin_city_level_settings_save(integer[],integer[],text),
  public.admin_undo(bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.my_city(text),public.friend_city(text,uuid),public.upgrade_city_capsule(text,text,uuid),
  public.admin_city_level_settings(),public.admin_city_level_settings_save(integer[],integer[],text),
  public.admin_undo(bigint,text) to authenticated;

create or replace function private.credit_sticker_coins(p_user uuid, p_source text, p_reference text)
returns void language plpgsql set search_path = '' as $$
declare amount_to_add integer;
begin
  select case p_source
    when 'todays_hunt' then coins_todays_hunt
    when 'landmark_win' then coins_landmark
    when 'catch' then coins_catch
    when 'spin' then coins_spin
  end into amount_to_add
  from private.stickers_config where singleton and (enabled or p_source='todays_hunt');
  if amount_to_add is null then return; end if;

  insert into private.sticker_coin_events (user_id, source, reference, amount)
    values (p_user, p_source, p_reference, amount_to_add)
    on conflict (user_id, source, reference) do nothing;
  if found then
    insert into private.sticker_wallets as w (user_id, gold_coins) values (p_user, amount_to_add)
      on conflict (user_id) do update set gold_coins = w.gold_coins + excluded.gold_coins;
  end if;
end;
$$;

create or replace function public.todays_hunt_attempt(p_city text, p_ordinal integer, p_answer jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  local_day date;
  rule private.quest_rules;
  play private.todays_hunt_plays;
  result jsonb;
  ordinal_key text := p_ordinal::text;
  caught numeric;
  finished_now boolean;
  awarded_points integer;
begin
  if player is null then raise exception 'not authenticated'; end if;
  perform private.todays_hunt_date(p_city,statement_timestamp());
  if p_ordinal is null or p_ordinal not between 1 and 3 then raise exception 'bad_ordinal'; end if;
  -- Serialize across ordinals and across midnight for this player and city.
  perform pg_advisory_xact_lock(hashtextextended('todays-hunt-player:' || player || ':' || p_city,0));
  local_day := private.todays_hunt_date(p_city,clock_timestamp());
  perform pg_advisory_xact_lock_shared(private.todays_hunt_date_key(p_city,local_day));
  if private.todays_hunt_fill(p_city,local_day) is not null then raise exception 'hunt_unavailable'; end if;
  select * into play from private.todays_hunt_plays
  where user_id=player and city=p_city and hunt_date=local_day;
  if (play.results->ordinal_key->>'done')::boolean then raise exception 'already_done'; end if;
  if jsonb_typeof(p_answer) is distinct from 'object' then raise exception 'bad_answer'; end if;
  select r.* into strict rule from private.todays_hunt_schedule q
  join private.quest_rules r on r.id=q.quest_id
  where q.city=p_city and q.hunt_date=local_day and q.ordinal=p_ordinal;

  if rule.type = 'catch' then
    if jsonb_typeof(p_answer->'caught') is distinct from 'number' then raise exception 'bad_answer'; end if;
    caught := (p_answer->>'caught')::numeric;
    if caught < 0 or caught <> trunc(caught) then raise exception 'bad_answer'; end if;
    caught := least(caught,rule.catch_count);
    result := jsonb_build_object('ok',caught=rule.catch_count,'done',true);
  else
    result := private.quest_grade(rule,p_answer,
      3-coalesce((play.results->ordinal_key->>'tries_left')::int,3),null,statement_timestamp());
    if rule.type = 'question' then
      result := (result-'tries_left') || jsonb_build_object('done',true,'correct_answer',rule.correct_answer);
    end if;
  end if;
  awarded_points := case when not (result->>'done')::boolean then 0
    when (result->>'ok')::boolean then 10 else 2 end;
  result := result || jsonb_build_object('points',awarded_points);
  play.results := coalesce(play.results,'{}') || jsonb_build_object(ordinal_key,result);
  select count(*) = 3 into finished_now from jsonb_each(play.results) where (value->>'done')::boolean;
  insert into private.todays_hunt_plays(user_id,city,hunt_date,results,score,finished,streak)
  values (player,p_city,local_day,play.results,coalesce(play.score,0)+awarded_points,finished_now,
    case when finished_now then private.todays_hunt_streak(player,p_city,local_day)+1 else 0 end)
  on conflict (user_id,city,hunt_date) do update set
    (results,score,finished,streak) = (excluded.results,excluded.score,excluded.finished,excluded.streak);
  if finished_now then
    perform private.ensure_player(player);
    update public.player_game set wax_balls=wax_balls+3 where user_id=player;
    perform private.credit_sticker_coins(player, 'todays_hunt', p_city || ':' || to_char(local_day, 'YYYY-MM-DD'));
    perform private.credit_city_hunt_copies(player,p_city);
  end if;
  return result;
end $$;
