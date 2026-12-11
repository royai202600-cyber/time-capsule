-- #280: Sticker economy. Enable only with the approved art and app.
begin;

create table private.stickers_config (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false, -- STICKERS_BACKEND
  coins_todays_hunt integer not null default 40 check (coins_todays_hunt > 0),
  coins_landmark integer not null default 60 check (coins_landmark > 0),
  coins_catch integer not null default 10 check (coins_catch > 0),
  coins_spin integer not null default 5 check (coins_spin > 0),
  pack_cost integer not null default 100 check (pack_cost > 0),
  pack_size integer not null default 3 check (pack_size > 0),
  grey_weight integer not null default 8500 check (grey_weight > 0),
  blue_weight integer not null default 1200 check (blue_weight > 0),
  yellow_weight integer not null default 270 check (yellow_weight > 0),
  orange_weight integer not null default 30 check (orange_weight > 0),
  board_limit integer not null default 30 check (board_limit > 0),
  check (grey_weight + blue_weight + yellow_weight + orange_weight = 10000)
);
insert into private.stickers_config default values;

create type private.sticker_colour as enum ('grey', 'blue', 'yellow', 'orange');

-- Sticker IDs use the art slugs. Illustrated subjects need not have a vessel
-- in the capsule shop. Map Builder still controls city visibility.
create table private.sticker_catalogue (
  city_id text not null,
  vessel_id text not null,
  art_key text generated always as (vessel_id) stored,
  colour private.sticker_colour not null,
  kind text not null default 'thing' check (kind in ('thing', 'phrase')),
  primary key (city_id, vessel_id)
);
insert into private.sticker_catalogue (city_id, vessel_id, colour) values
  ('taipei', 'beef-noodles', 'grey'), ('taipei', 'soup-dumplings', 'grey'),
  ('taipei', 'pineapple-cake', 'grey'), ('taipei', 'bubble-tea', 'blue'),
  ('taipei', 'sky-lantern', 'yellow'), ('taipei', 'taipei-101', 'orange'),
  ('hongkong', 'egg-waffle', 'grey'), ('hongkong', 'milk-tea', 'grey'),
  ('hongkong', 'har-gow', 'grey'), ('hongkong', 'bolo-bun', 'blue'),
  ('hongkong', 'harbour-ferry', 'yellow'), ('hongkong', 'tram', 'orange'),
  ('macau', 'almond-cookie', 'grey'), ('macau', 'pork-chop-bun', 'grey'),
  ('macau', 'rooster', 'grey'), ('macau', 'egg-tart', 'blue'),
  ('macau', 'pedicab', 'yellow'), ('macau', 'st-pauls', 'orange'),
  ('singapore', 'kaya-toast', 'grey'), ('singapore', 'ice-kacang', 'grey'),
  ('singapore', 'chilli-crab', 'grey'), ('singapore', 'durian', 'blue'),
  ('singapore', 'orchid', 'yellow'), ('singapore', 'merlion', 'orange'),
  -- The three existing Staff-only series use common, uncommon, rare and
  -- Landmark order until their art is reviewed.
  ('tokyo', 'ramen', 'grey'), ('tokyo', 'lucky-cat', 'blue'),
  ('tokyo', 'arcade', 'yellow'), ('tokyo', 'gate-lantern', 'orange'),
  ('seoul', 'photo-strip', 'grey'), ('seoul', 'love-padlock', 'blue'),
  ('seoul', 'instant-camera', 'yellow'), ('seoul', 'palace-pavilion', 'orange'),
  ('beijing', 'tanghulu', 'grey'), ('beijing', 'opera-mask', 'blue'),
  ('beijing', 'cloisonne-vase', 'yellow'), ('beijing', 'gate-lacquer', 'orange');

-- Four reviewed city additions. Reserve artwork has no catalogue row.
insert into private.sticker_catalogue (city_id, vessel_id, colour, kind) values
  ('taipei', 'lu-rou-fan', 'grey', 'thing'),
  ('taipei', 'phrase-zan', 'grey', 'phrase'),
  ('taipei', 'phrase-to-sia', 'grey', 'phrase'),
  ('taipei', 'mango-ice', 'blue', 'thing'),
  ('taipei', 'phrase-tsiah-pa-bue', 'blue', 'phrase'),
  ('taipei', 'phrase-koo-tsui', 'yellow', 'phrase'),
  ('hongkong', 'fish-balls', 'grey', 'thing'),
  ('hongkong', 'phrase-add-oil', 'grey', 'phrase'),
  ('hongkong', 'phrase-m-goi', 'grey', 'phrase'),
  ('hongkong', 'minibus', 'blue', 'thing'),
  ('hongkong', 'phrase-do-ze', 'blue', 'phrase'),
  ('hongkong', 'phrase-yum-cha', 'yellow', 'phrase'),
  ('macau', 'serradura', 'grey', 'thing'),
  ('macau', 'phrase-obrigado', 'grey', 'phrase'),
  ('macau', 'phrase-zou-san', 'grey', 'phrase'),
  ('macau', 'azulejo', 'blue', 'thing'),
  ('macau', 'phrase-hou-zeng', 'blue', 'phrase'),
  ('macau', 'phrase-saudade', 'yellow', 'phrase'),
  ('singapore', 'chicken-rice', 'grey', 'thing'),
  ('singapore', 'phrase-can-lah', 'grey', 'phrase'),
  ('singapore', 'phrase-shiok', 'grey', 'phrase'),
  ('singapore', 'kopi', 'blue', 'thing'),
  ('singapore', 'phrase-terima-kasih', 'blue', 'phrase'),
  ('singapore', 'phrase-chope', 'yellow', 'phrase');

create table private.sticker_wallets (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  gold_coins bigint not null default 0 check (gold_coins >= 0)
);
create table private.sticker_coin_events (
  user_id uuid not null references public.profiles(id) on delete cascade,
  source text not null,
  reference text not null,
  amount integer not null check (amount > 0),
  primary key (user_id, source, reference)
);
create table private.owned_stickers (
  user_id uuid not null references public.profiles(id) on delete cascade,
  city_id text not null,
  vessel_id text not null,
  copies integer not null check (copies >= 0),
  primary key (user_id, city_id, vessel_id),
  foreign key (city_id, vessel_id) references private.sticker_catalogue
);
create table private.sticker_pack_receipts (
  user_id uuid not null references public.profiles(id) on delete cascade,
  request_id uuid not null,
  city_id text not null,
  receipt jsonb not null,
  primary key (user_id, request_id)
);
create table private.waypost_stickers (
  waypost_id uuid not null references public.public_capsule_spots(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  city_id text not null,
  vessel_id text not null,
  x double precision not null check (x between 0 and 100),
  y double precision not null check (y between 0 and 100),
  rotation double precision not null check (rotation between -180 and 180),
  placed_at timestamptz not null default clock_timestamp(),
  primary key (waypost_id, user_id),
  foreign key (city_id, vessel_id) references private.sticker_catalogue
);
create index waypost_stickers_recent on private.waypost_stickers (waypost_id, placed_at desc, user_id);
create index waypost_stickers_user on private.waypost_stickers (user_id);

alter table private.stickers_config enable row level security;
alter table private.sticker_catalogue enable row level security;
alter table private.sticker_wallets enable row level security;
alter table private.sticker_coin_events enable row level security;
alter table private.owned_stickers enable row level security;
alter table private.sticker_pack_receipts enable row level security;
alter table private.waypost_stickers enable row level security;
revoke all on private.stickers_config, private.sticker_catalogue, private.sticker_wallets,
  private.sticker_coin_events, private.owned_stickers, private.sticker_pack_receipts, private.waypost_stickers
  from public, anon, authenticated, service_role;

-- The existing XP award supplies the source and reference for catch, Landmark
-- and spin. Today's Hunt already has a stable city/date completion identity.
-- The ledger also permits the first eligible win after activation at a
-- Landmark whose XP was earned before stickers went live.
create function private.credit_sticker_coins(p_user uuid, p_source text, p_reference text)
returns void language plpgsql set search_path = '' as $$
declare amount_to_add integer;
begin
  select case p_source
    when 'todays_hunt' then coins_todays_hunt
    when 'landmark_win' then coins_landmark
    when 'catch' then coins_catch
    when 'spin' then coins_spin
  end into amount_to_add
  from private.stickers_config where singleton and enabled;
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

create function private.require_stickers()
returns private.stickers_config language plpgsql stable set search_path = '' as $$
declare config private.stickers_config;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into strict config from private.stickers_config where singleton;
  if not config.enabled then raise exception 'stickers_disabled'; end if;
  return config;
end;
$$;

create function private.sticker_city_visible(p_city_id text)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from private.game_regions r
    where private.city_key(r.id) = p_city_id and r.coverage_id is not null
      and (r.city_status = 'live' or (r.city_status = 'staff' and private.admin_can('read')))
  );
$$;

create function private.add_sticker_copies(
  p_user uuid, p_city_id text, p_vessel_id text, p_copies integer
)
returns integer language sql set search_path = '' as $$
  insert into private.owned_stickers as s (user_id, city_id, vessel_id, copies)
    values (p_user, p_city_id, p_vessel_id, p_copies)
    on conflict (user_id, city_id, vessel_id) do update set copies = s.copies + excluded.copies
    returning copies;
$$;

create function private.spend_sticker_copies(
  p_user uuid, p_city_id text, p_vessel_id text, p_copies integer
)
returns integer language plpgsql set search_path = '' as $$
declare remaining integer;
begin
  update private.owned_stickers
    set copies = copies - p_copies
    where user_id = p_user and city_id = p_city_id and vessel_id = p_vessel_id
      and copies >= p_copies
    returning copies into remaining;
  if not found then raise exception 'insufficient_stickers'; end if;
  return remaining;
end;
$$;

create function public.sticker_catalogue()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare config private.stickers_config := private.require_stickers();
begin
  return jsonb_build_object(
    'cities', coalesce((
      select jsonb_agg(jsonb_build_object(
        'city_id', c.city_id, 'name_zh', r.name_zh, 'name_en', r.name_en, 'stickers', c.stickers
      ) order by c.city_id)
      from (
        select city_id, jsonb_agg(jsonb_build_object(
          'vessel_id', vessel_id, 'art_key', art_key, 'colour', colour, 'kind', kind
        ) order by vessel_id) as stickers
        from private.sticker_catalogue
        group by city_id
      ) c
      join private.game_regions r on private.city_key(r.id) = c.city_id
      where private.sticker_city_visible(c.city_id)
    ), '[]'::jsonb),
    'pack', jsonb_build_object('cost', config.pack_cost, 'size', config.pack_size, 'odds',
      jsonb_build_object('grey', config.grey_weight / 100.0, 'blue', config.blue_weight / 100.0,
        'yellow', config.yellow_weight / 100.0, 'orange', config.orange_weight / 100.0)),
    'coin_rewards', jsonb_build_object('todays_hunt', config.coins_todays_hunt,
      'landmark', config.coins_landmark, 'catch', config.coins_catch, 'spin', config.coins_spin)
  );
end;
$$;

create function public.sticker_wallet()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  perform private.require_stickers();
  return jsonb_build_object(
    'gold_coins', coalesce((select gold_coins from private.sticker_wallets where user_id = actor), 0),
    'owned', coalesce((
      select jsonb_agg((to_jsonb(s) - 'user_id') || jsonb_build_object(
        'art_key', c.art_key, 'colour', c.colour, 'kind', c.kind) order by s.city_id, s.vessel_id)
      from private.owned_stickers s join private.sticker_catalogue c using (city_id, vessel_id)
      where s.user_id = actor
    ), '[]'::jsonb)
  );
end;
$$;

-- The buy and reward paths share this opener. Its wallet lock serializes
-- inventory updates and first-copy status for simultaneous opens.
create function private.open_sticker_pack(p_user uuid, p_city_id text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  config private.stickers_config := private.require_stickers();
  balance bigint;
  sticker private.sticker_catalogue;
  results jsonb := '[]';
  roll integer;
  rolled_tier private.sticker_colour;
  is_new boolean;
  copies integer;
begin
  if not private.sticker_city_visible(p_city_id) or not exists (
    select 1 from private.sticker_catalogue where city_id = p_city_id
  ) then return null; end if;

  insert into private.sticker_wallets (user_id) values (p_user) on conflict do nothing;
  select gold_coins into strict balance from private.sticker_wallets where user_id = p_user for update;

  for i in 1..config.pack_size loop
    roll := floor(random() * 10000)::integer;
    rolled_tier := case
      when roll < config.grey_weight then 'grey'
      when roll < config.grey_weight + config.blue_weight then 'blue'
      when roll < config.grey_weight + config.blue_weight + config.yellow_weight then 'yellow'
      else 'orange'
    end;

    -- Prefer the rolled tier, then the nearest lower one. A series with no
    -- lower tier uses its lowest available tier.
    select * into strict sticker
    from private.sticker_catalogue where city_id = p_city_id
    order by case when colour <= rolled_tier then colour end desc nulls last,
      case when colour > rolled_tier then colour end asc nulls last, random()
    limit 1;

    is_new := not exists (
      select 1 from private.owned_stickers
      where user_id = p_user and city_id = p_city_id and vessel_id = sticker.vessel_id
    );
    copies := private.add_sticker_copies(p_user, p_city_id, sticker.vessel_id, 1);
    results := results || jsonb_build_array(jsonb_build_object('city_id', p_city_id,
      'vessel_id', sticker.vessel_id, 'art_key', sticker.art_key, 'colour', sticker.colour, 'kind', sticker.kind,
      'copies', copies, 'is_new', is_new));
  end loop;
  return jsonb_build_object('gold_coins', balance, 'stickers', results);
end;
$$;

create function public.buy_sticker_pack(p_city_id text, p_request_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  config private.stickers_config := private.require_stickers();
  actor uuid := auth.uid();
  balance bigint;
  previous private.sticker_pack_receipts;
  result jsonb;
begin
  if p_request_id is null then raise exception 'invalid_pack_request'; end if;

  select gold_coins into balance from private.sticker_wallets where user_id = actor for update;
  select * into previous from private.sticker_pack_receipts
    where user_id = actor and request_id = p_request_id;
  if found then
    if previous.city_id is distinct from p_city_id then raise exception 'invalid_pack_request'; end if;
    return previous.receipt;
  end if;
  if not private.sticker_city_visible(p_city_id) or not exists (
    select 1 from private.sticker_catalogue where city_id = p_city_id
  ) then raise exception 'invalid_sticker_city'; end if;
  if coalesce(balance, 0) < config.pack_cost then raise exception 'insufficient_coins'; end if;

  update private.sticker_wallets set gold_coins = gold_coins - config.pack_cost where user_id = actor;
  result := private.open_sticker_pack(actor, p_city_id);
  if result is null then raise exception 'invalid_sticker_city'; end if;
  insert into private.sticker_pack_receipts (user_id, request_id, city_id, receipt)
    values (actor, p_request_id, p_city_id, result);
  return result;
end;
$$;

create function private.sticker_waypost_visible(p_post public.public_capsule_spots)
returns boolean language sql stable set search_path = '' as $$
  select p_post.kind = 'common' and p_post.game_enabled and p_post.hidden_at is null
    and p_post.status = 'live' and private.builder_city_visible(p_post.city_en);
$$;

create function private.check_sticker_waypost_reach(
  p_id uuid, p_lat double precision, p_lng double precision, p_accuracy double precision
)
returns void language plpgsql set search_path = '' as $$
declare post public.public_capsule_spots;
begin
  perform private.track_position(p_lat, p_lng, p_accuracy);
  select * into post from public.public_capsule_spots where id = p_id for share;
  if not found or not private.sticker_waypost_visible(post) or
    public.distance_m(p_lat, p_lng, post.lat, post.lng) >
      (select action_radius_m from private.game_config where singleton)
  then raise exception 'too_far'; end if;
end;
$$;

create function private.sticker_placement_json(p_row private.waypost_stickers)
returns jsonb language sql stable set search_path = '' as $$
  select (to_jsonb(p_row) - 'user_id') || jsonb_build_object(
    'art_key', c.art_key, 'colour', c.colour, 'kind', c.kind, 'is_mine', p_row.user_id = auth.uid(),
    'placer', jsonb_build_object('id', p.id, 'name', p.name, 'avatar', p.avatar)
  )
  from private.sticker_catalogue c join public.profiles p on p.id = p_row.user_id
  where (c.city_id, c.vessel_id) = (p_row.city_id, p_row.vessel_id);
$$;

create function private.sticker_waypost_count(p_id uuid)
returns bigint language sql stable set search_path = '' as $$
  select count(*) from private.waypost_stickers s
  where s.waypost_id = p_id and private.sticker_city_visible(s.city_id);
$$;

create function public.place_waypost_sticker(
  p_waypost_id uuid, p_city_id text, p_vessel_id text,
  p_x double precision, p_y double precision, p_rotation double precision,
  p_lat double precision, p_lng double precision, p_accuracy double precision
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  placement private.waypost_stickers;
  remaining integer;
begin
  perform private.require_stickers();
  if not coalesce(p_x between 0 and 100 and p_y between 0 and 100 and p_rotation between -180 and 180, false)
  then raise exception 'invalid_sticker_placement'; end if;

  perform private.check_sticker_waypost_reach(p_waypost_id, p_lat, p_lng, p_accuracy);
  if not private.sticker_city_visible(p_city_id) or not exists (
    select 1 from private.sticker_catalogue where city_id = p_city_id and vessel_id = p_vessel_id
  ) then raise exception 'invalid_sticker'; end if;

  remaining := private.spend_sticker_copies(actor, p_city_id, p_vessel_id, 1);
  insert into private.waypost_stickers (waypost_id, user_id, city_id, vessel_id, x, y, rotation)
    values (p_waypost_id, actor, p_city_id, p_vessel_id, p_x, p_y, p_rotation)
    on conflict (waypost_id, user_id) do update set
      (city_id, vessel_id, x, y, rotation, placed_at) = (
        excluded.city_id, excluded.vessel_id, excluded.x, excluded.y, excluded.rotation, excluded.placed_at
      )
    returning * into placement;
  return jsonb_build_object('placement', private.sticker_placement_json(placement),
    'copies', remaining, 'count', private.sticker_waypost_count(p_waypost_id));
end;
$$;

create function public.waypost_sticker_board(
  p_waypost_id uuid, p_lat double precision, p_lng double precision, p_accuracy double precision
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare config private.stickers_config := private.require_stickers();
begin
  perform private.check_sticker_waypost_reach(p_waypost_id, p_lat, p_lng, p_accuracy);
  return jsonb_build_object(
    'count', private.sticker_waypost_count(p_waypost_id),
    'placements', coalesce((
      select jsonb_agg(private.sticker_placement_json(s.placement) order by s.placed_at desc, s.user_id)
      from (
        select w as placement, w.placed_at, w.user_id from private.waypost_stickers w
        where w.waypost_id = p_waypost_id and private.sticker_city_visible(w.city_id)
        order by w.placed_at desc, w.user_id limit config.board_limit
      ) s
    ), '[]'::jsonb)
  );
end;
$$;

create function public.waypost_sticker_counts(p_waypost_ids uuid[])
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_stickers();
  if cardinality(p_waypost_ids) > 500 then raise exception 'invalid_wayposts'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('waypost_id', w.id,
      'count', private.sticker_waypost_count(w.id)) order by w.id)
    from public.public_capsule_spots w
    where w.id = any(p_waypost_ids) and private.sticker_waypost_visible(w)
  ), '[]'::jsonb);
end;
$$;

revoke all on function private.credit_sticker_coins(uuid, text, text), private.require_stickers(),
  private.sticker_city_visible(text), private.add_sticker_copies(uuid, text, text, integer),
  private.spend_sticker_copies(uuid, text, text, integer), private.open_sticker_pack(uuid, text),
  private.sticker_waypost_visible(public.public_capsule_spots),
  private.check_sticker_waypost_reach(uuid, double precision, double precision, double precision),
  private.sticker_placement_json(private.waypost_stickers), private.sticker_waypost_count(uuid)
  from public, anon, authenticated, service_role;

revoke all on function public.sticker_catalogue(), public.sticker_wallet(), public.buy_sticker_pack(text, uuid),
  public.place_waypost_sticker(uuid, text, text, double precision, double precision, double precision,
    double precision, double precision, double precision),
  public.waypost_sticker_board(uuid, double precision, double precision, double precision),
  public.waypost_sticker_counts(uuid[])
  from public, anon, authenticated, service_role;

grant execute on function public.sticker_catalogue(), public.sticker_wallet(), public.buy_sticker_pack(text, uuid),
  public.place_waypost_sticker(uuid, text, text, double precision, double precision, double precision,
    double precision, double precision, double precision),
  public.waypost_sticker_board(uuid, double precision, double precision, double precision),
  public.waypost_sticker_counts(uuid[])
  to authenticated;

create or replace function private.award_xp(p_user uuid,p_source text,p_reference text,p_amount integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare paid integer;
begin
  if p_user is null or p_user <> auth.uid() or p_amount <= 0 then
    raise exception 'rejected'; end if;
  insert into public.xp_events(user_id,source,reference,amount)
    values(p_user,p_source,p_reference,p_amount)
    on conflict (user_id,source,reference) do nothing returning amount into paid;
  if paid is not null then
    update public.player_game set xp=xp+paid where user_id=p_user;
  end if;
  if p_source in ('catch', 'landmark_win', 'spin') then
    perform private.credit_sticker_coins(p_user, p_source, p_reference);
  end if;
  return coalesce(paid,0);
end $$;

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
  end if;
  return result;
end $$;

-- Tier edits are editorial changes. Ownership and placements reference the
-- catalogue row, so there are no player rows to rewrite or undo.
create function public.admin_sticker_tier_save(p_city_id text, p_vessel_id text, p_colour text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  prior private.sticker_catalogue;
  saved private.sticker_catalogue;
begin
  perform private.require_game_editor();
  if not coalesce(p_colour in ('grey', 'blue', 'yellow', 'orange'), false)
  then raise exception 'invalid_sticker_tier'; end if;
  select * into prior from private.sticker_catalogue
    where city_id = p_city_id and vessel_id = p_vessel_id for update;
  if not found then raise exception 'invalid_sticker'; end if;
  if prior.colour::text = p_colour then return to_jsonb(prior); end if;

  update private.sticker_catalogue
    set colour = p_colour::private.sticker_colour
    where city_id = p_city_id and vessel_id = p_vessel_id returning * into saved;
  perform private.admin_log('sticker.tier', 'sticker_catalogue', prior.city_id || '/' || prior.vessel_id,
    prior.art_key, to_jsonb(prior), to_jsonb(saved));
  return to_jsonb(saved);
end;
$$;

alter function public.admin_undo(bigint, text) rename to admin_undo_before_sticker_tiers;
alter function public.admin_undo_before_sticker_tiers(bigint, text) set schema private;
revoke all on function private.admin_undo_before_sticker_tiers(bigint, text)
  from public, anon, authenticated, service_role;

create function public.admin_undo(p_action_id bigint, p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  event private.admin_actions;
  prior private.sticker_catalogue;
  restored private.sticker_catalogue;
begin
  select * into event from private.admin_actions where id = p_action_id;
  if event.target_type is distinct from 'sticker_catalogue' then
    return private.admin_undo_before_sticker_tiers(p_action_id, p_note);
  end if;
  perform private.require_game_editor();
  if event.action <> 'sticker.tier' then raise exception 'not_undoable'; end if;

  select * into prior from private.sticker_catalogue
    where city_id = (event.after->>'city_id') and vessel_id = (event.after->>'vessel_id') for update;
  if not found or to_jsonb(prior) is distinct from event.after or exists (
    select 1 from private.admin_actions a where a.target_type = event.target_type
      and a.target_id = event.target_id and a.id > event.id
  ) then raise exception 'stale'; end if;
  update private.sticker_catalogue
    set colour = (event.before->>'colour')::private.sticker_colour
    where city_id = prior.city_id and vessel_id = prior.vessel_id returning * into restored;
  perform private.admin_log('undo', event.target_type, event.target_id, event.target_label,
    to_jsonb(prior), to_jsonb(restored) || jsonb_build_object('undo_of',event.id), p_note);
  return to_jsonb(restored);
end;
$$;

revoke all on function public.admin_sticker_tier_save(text, text, text), public.admin_undo(bigint, text)
  from public, anon, authenticated, service_role;
grant execute on function public.admin_sticker_tier_save(text, text, text), public.admin_undo(bigint, text)
  to authenticated;

commit;
