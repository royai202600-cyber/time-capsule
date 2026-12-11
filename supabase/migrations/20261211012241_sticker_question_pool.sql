-- #294. A sticker link is city-scoped and independent of the CE1 vessel.
begin;

alter table private.question_pool
  add column sticker_id text,
  add constraint question_pool_sticker_fkey foreign key (city, sticker_id)
    references private.sticker_catalogue (city_id, vessel_id);
create index question_pool_sticker on private.question_pool (city, sticker_id)
  where sticker_id is not null;

-- admin_question_pool_list already projects p.* and automatically returns
-- sticker_id. Keep the existing save signature and Activity audit chain.
create or replace function public.admin_question_pool_save(payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  prior private.question_pool;
  saved private.question_pool;
  prior_secret private.question_pool_secrets;
  secret private.question_pool_secrets;
  target uuid := (payload->>'id')::uuid;
  choice numeric;
begin
  perform private.require_game_editor();
  if jsonb_typeof(payload) is distinct from 'object' then raise exception 'bad_rule'; end if;
  if target is not null then
    select * into prior from private.question_pool where id = target for update;
    if not found then raise exception 'not_found'; end if;
    select * into strict prior_secret from private.question_pool_secrets where id = target;
  end if;
  saved := jsonb_populate_record(prior,payload);
  saved.id := coalesce(target,gen_random_uuid());
  if saved.sticker_id is not null and (
    (payload ? 'sticker_id' and jsonb_typeof(payload->'sticker_id') <> 'string') or not exists (
      select 1 from private.sticker_catalogue s
      where (s.city_id, s.vessel_id) = (saved.city, saved.sticker_id)
        and (saved.type <> 'price' or s.kind = 'thing')
    )
  ) then raise exception 'invalid_sticker'; end if;
  saved.status := coalesce(prior.status,'draft');
  saved.legacy_price_id := prior.legacy_price_id;
  saved.outside_coverage := coalesce(saved.outside_coverage, false);
  secret := jsonb_populate_record(prior_secret,payload);
  secret.id := saved.id;
  if saved.type = 'price' then
    saved.kind := null;
    saved.choices := null;
    secret.answer := null;
    secret.typed_aliases := null;
    if saved.rate is null or saved.rate <= 0 or secret.local_amount is null then raise exception 'bad_rule'; end if;
    secret.usd := round(secret.local_amount / saved.rate,2);
  elsif saved.type = 'question' then
    saved.currency := null;
    saved.rate := null;
    secret.usd := null;
    secret.local_amount := null;
    if saved.kind = 'choice' then
      secret.typed_aliases := null;
      if jsonb_typeof(saved.choices) is distinct from 'array' or jsonb_typeof(secret.answer) is distinct from 'number'
      then raise exception 'bad_rule'; end if;
      choice := (secret.answer #>> '{}')::numeric;
      if choice <> trunc(choice) or choice < 0 or choice >= jsonb_array_length(saved.choices)
        or jsonb_array_length(saved.choices) not between 2 and 6
        or exists (select 1 from jsonb_array_elements(saved.choices) c
          where jsonb_typeof(c->'zh') is distinct from 'string' or jsonb_typeof(c->'en') is distinct from 'string'
            or length(btrim(c->>'zh')) not between 1 and 120 or length(btrim(c->>'en')) not between 1 and 120)
      then raise exception 'bad_rule'; end if;
      -- Rebuild choices so unknown client fields cannot enter a player payload.
      select jsonb_agg(jsonb_build_object('zh',c->>'zh','en',c->>'en') order by ord)
      into saved.choices from jsonb_array_elements(saved.choices) with ordinality as a(c,ord);
    elsif saved.kind = 'text' then
      saved.choices := null;
      if jsonb_typeof(secret.answer) is distinct from 'string'
        or length(btrim(secret.answer #>> '{}')) not between 1 and 120
        or cardinality(secret.typed_aliases) > 20
        or exists (select 1 from unnest(secret.typed_aliases) a where a is null or length(btrim(a)) not between 1 and 120)
      then raise exception 'bad_rule'; end if;
    else raise exception 'bad_rule';
    end if;
  else raise exception 'bad_rule';
  end if;
  begin
    insert into private.question_pool select saved.*
    on conflict (id) do update set
      (city,type,place_zh,place_en,location_lat,location_lng,prompt_zh,prompt_en,kind,choices,currency,rate,
       source_url,checked_on,photo,photo_credit,photo_license,photo_link,vessel,sticker_id) =
      (saved.city,saved.type,saved.place_zh,saved.place_en,saved.location_lat,saved.location_lng,
       saved.prompt_zh,saved.prompt_en,saved.kind,saved.choices,saved.currency,saved.rate,saved.source_url,
       saved.checked_on,saved.photo,saved.photo_credit,saved.photo_license,saved.photo_link,saved.vessel,saved.sticker_id);
    insert into private.question_pool_secrets select secret.*
    on conflict (id) do update set (answer,typed_aliases,usd,local_amount) =
      (secret.answer,secret.typed_aliases,secret.usd,secret.local_amount);
  exception when check_violation or not_null_violation then raise exception 'bad_rule';
  end;
  perform private.log_question_pool(case when target is null then 'question_pool.add' else 'question_pool.edit' end,
    saved.id,saved.prompt_en,case when target is not null then to_jsonb(prior) end,to_jsonb(saved),
    case when target is not null then to_jsonb(prior_secret) end);
  return to_jsonb(saved);
end $$;

create or replace function private.admin_undo_before_todays_hunt(p_action_id bigint, p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare event private.admin_actions;
declare prior private.question_pool;
declare restored private.question_pool;
declare secret private.question_pool_secrets;
begin
  select * into event from private.admin_actions where id = p_action_id;
  if event.target_type is distinct from 'question_pool' then
    return private.admin_undo_before_question_pool(p_action_id,p_note);
  end if;
  perform private.require_game_editor();
  if event.action not in ('question_pool.add','question_pool.edit','question_pool.status')
  then raise exception 'not_undoable'; end if;

  select * into prior from private.question_pool where id = event.target_id::uuid for update;
  if not found or (to_jsonb(prior) - 'sticker_id') is distinct from (event.after - 'sticker_id')
    or (event.after ? 'sticker_id' and (to_jsonb(prior)->'sticker_id') is distinct from (event.after->'sticker_id'))
    or exists (
    select 1 from private.admin_actions a where a.target_type = event.target_type
      and a.target_id = event.target_id and a.id > event.id
  ) then raise exception 'stale'; end if;

  if event.before is null then
    update private.question_pool set status = 'hidden' where id = prior.id returning * into restored;
  else
    restored := jsonb_populate_record(null::private.question_pool,event.before);
    -- Older Activity snapshots omit the link. Keep it when compatible with
    -- the city and type being restored.
    if not (event.before ? 'sticker_id') and exists (
      select 1 from private.sticker_catalogue s
      where (s.city_id, s.vessel_id) = (restored.city, prior.sticker_id)
        and (restored.type <> 'price' or s.kind = 'thing')
    ) then restored.sticker_id := prior.sticker_id; end if;
    select (jsonb_populate_record(null::private.question_pool_secrets,before)).*
    into secret from private.question_pool_audit_secrets where action_id = event.id;
    update private.question_pool set
      (city,type,place_zh,place_en,location_lat,location_lng,prompt_zh,prompt_en,kind,choices,currency,rate,
       source_url,checked_on,photo,photo_credit,photo_license,photo_link,vessel,status,sticker_id) =
      (restored.city,restored.type,restored.place_zh,restored.place_en,restored.location_lat,restored.location_lng,
       restored.prompt_zh,restored.prompt_en,restored.kind,restored.choices,restored.currency,restored.rate,
       restored.source_url,restored.checked_on,restored.photo,restored.photo_credit,restored.photo_license,
       restored.photo_link,restored.vessel,restored.status,restored.sticker_id)
    where id = prior.id;
    update private.question_pool_secrets set (answer,typed_aliases,usd,local_amount) =
      (secret.answer,secret.typed_aliases,secret.usd,secret.local_amount) where id = prior.id;
  end if;
  perform private.log_question_pool('undo',prior.id,prior.prompt_en,to_jsonb(prior),
    to_jsonb(restored) || jsonb_build_object('undo_of',event.id),null,p_note);
  return to_jsonb(restored);
end $$;

-- All four player contexts use this renderer. Only the presentation
-- metadata comes from the current pool row. Rules and answers stay frozen.
create or replace function private.quest_json(p_id uuid, p_ordinal int, r private.quest_rules,
  p_points int, p_done boolean, p_locked boolean, p_tries int)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'quest_id',p_id,'ordinal',p_ordinal,'type',r.type,
    'location_lat',r.location_lat,'location_lng',r.location_lng,
    'name_zh',r.name_zh,'name_en',r.name_en,'image',r.image,
    'points',p_points,'done',p_done,'locked',p_locked)
    || case when r.question is not null then jsonb_build_object('question',r.question) else '{}' end
    || case when r.price is not null then jsonb_build_object('price',r.price ||
       jsonb_build_object('tries_left',greatest(0,3-coalesce(p_tries,0)))) else '{}' end
    || case when r.catch_count is not null then jsonb_build_object('catch_count',r.catch_count) else '{}' end
    || case when r.landmark_id is not null then jsonb_build_object('landmark_id',r.landmark_id) else '{}' end
    || case when r.pool_id is not null and r.type in ('question', 'price') then coalesce((
      select jsonb_build_object('sticker', c.vessel_id, 'sticker_colour', c.colour)
      from private.question_pool p
      join private.sticker_catalogue c on (c.city_id, c.vessel_id) = (p.city, p.sticker_id)
      where p.id = r.pool_id
        and (r.type <> 'price' or c.kind = 'thing')
        and (select enabled from private.stickers_config where singleton)
    ), '{}'::jsonb) else '{}'::jsonb end
$$;

commit;
