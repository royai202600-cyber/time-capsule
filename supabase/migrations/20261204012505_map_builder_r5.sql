alter table public.vessels
  add column pack_shop boolean not null default false;

-- Held. Draft files are private and immutable once submitted.
create table private.city_vessel_ideas (
  id text primary key check (id ~ '^[a-z][a-z0-9-]{1,55}$'),
  region text not null,
  name_zh text not null,
  name_en text not null,
  kind text not null,
  description_zh text not null,
  description_en text not null,
  tier text not null check (tier in ('common', 'uncommon', 'rare', 'earned')),
  reference_url text not null check (reference_url ~ '^https://'),
  opening text not null,
  idle text not null
);

create table private.vessel_packs (
  id uuid primary key default gen_random_uuid (),
  idea text not null references private.city_vessel_ideas (id),
  style text not null default 'classic' check (style = 'classic'),
  author uuid not null references auth.users,
  state text not null default 'uploading' check (state in ('uploading', 'review', 'returned', 'approved', 'published')),
  motion jsonb,
  note text,
  placement jsonb,
  created_at timestamptz not null default now()
);

create index vessel_packs_idea on private.vessel_packs (idea, created_at desc);

create unique index vessel_packs_one_live on private.vessel_packs (idea)
where
  state = 'published';

alter table private.city_vessel_ideas enable row level security;

alter table private.vessel_packs enable row level security;

revoke all on private.city_vessel_ideas, private.vessel_packs from public, anon, authenticated, service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('vessel-packs', 'vessel-packs', false, 4194304, array['image/webp', 'application/json']);

create function private.pack_path_allowed (path text, writing boolean)
  returns boolean
  language sql
  stable
  security definer
  set search_path = ''
  as $$
  select
    exists (
      select
      from
        private.vessel_packs p
      where
        split_part(path, '/', 1) = p.style
        and split_part(path, '/', 2) = p.id::text
        and path ~ '^classic/[0-9a-f-]{36}/([a-z][a-z0-9-]{0,64}\.webp|motion\.json)$'
        and case when writing then
          private.admin_can ('edit')
          and p.author = auth.uid ()
          and p.state = 'uploading'
        else
          (p.state = 'published'
            or private.admin_can ('read'))
        end)
$$;

revoke all on function private.pack_path_allowed (text, boolean) from public, anon, authenticated, service_role;

grant execute on function private.pack_path_allowed (text, boolean) to authenticated;

create policy vessel_pack_insert on storage.objects
  for insert to authenticated
    with check (bucket_id = 'vessel-packs'
    and private.pack_path_allowed (name, true));

create policy vessel_pack_read on storage.objects
  for select to authenticated
    using (bucket_id = 'vessel-packs'
      and private.pack_path_allowed (name, false));

create policy vessel_pack_discard on storage.objects
  for delete to authenticated
    using (bucket_id = 'vessel-packs'
      and private.pack_path_allowed (name, true));

-- R5 also works on its own branch. Import accepted R4 vessel suggestions when that release is present.
create function private.pack_starter_ideas ()
  returns setof private.city_vessel_ideas
  language plpgsql
  stable
  set search_path = ''
  as $$
begin
  if to_regclass('private.city_suggestions') is not null then
    return query execute $ideas$
      select
        'idea-' || s.id::text,
        s.region,
        s.item ->> 'name_zh',
        s.item ->> 'name_en',
        coalesce(s.item ->> 'kind', 'craft'),
        coalesce(s.item ->> 'description_zh', s.item ->> 'name_zh'),
        coalesce(s.item ->> 'description_en', s.item ->> 'description', s.item ->> 'name_en'),
        coalesce(s.item ->> 'tier', 'common'),
        s.item ->> 'reference_url',
        coalesce(s.item ->> 'opening', 'Lift'),
        coalesce(s.item ->> 'idle', 'Sway')
      from private.city_suggestions s
      where s.status = 'accepted'
        and s.item ->> 'type' = 'vessel'
        and s.item ->> 'reference_url' ~ '^https://'
        and not exists (
          select from private.city_vessel_ideas i where i.id = 'idea-' || s.id::text
        )
    $ideas$;
  end if;
end
$$;

revoke all on function private.pack_starter_ideas () from public, anon, authenticated, service_role;

create function public.admin_vessel_ideas ()
  returns jsonb
  language plpgsql
  stable
  security definer
  set search_path = ''
  as $$
begin
  if not private.admin_can ('read') then
    raise exception 'forbidden';
  end if;
  return (
    select
      coalesce(jsonb_agg(to_jsonb (i) || jsonb_build_object('done', exists (
              select
              from public.vessels
              where
                id = i.id), 'packs', coalesce((
                select
                  jsonb_agg(to_jsonb (p) - 'author' order by p.created_at desc)
                from private.vessel_packs p
              where
                p.idea = i.id), '[]'::jsonb))
        order by i.region, i.name_en), '[]')
    from (
      select
        *
      from
        private.city_vessel_ideas
      union all
      select
        *
      from
        private.pack_starter_ideas ()) i);
end
$$;

create function public.admin_pack_begin (p_idea text)
  returns uuid
  language plpgsql
  security definer
  set search_path = ''
  as $$
declare
  pack uuid;
begin
  perform
    private.require_game_editor ();
  if exists (
    select
    from
      public.vessels
    where
      id = p_idea) then
  raise exception 'existing_vessel';
end if;
insert into private.city_vessel_ideas
select
  *
from
  private.pack_starter_ideas ()
where
  id = p_idea
on conflict
  do nothing;
insert into private.vessel_packs (idea, author)
  values (p_idea, auth.uid ())
returning
  id into pack;
  return pack;
end
$$;

create function public.admin_pack_abandon (p_id uuid)
  returns void
  language plpgsql
  security definer
  set search_path = ''
  as $$
begin
  perform
    private.require_game_editor ();
  delete from private.vessel_packs p
  where p.id = p_id
    and p.state = 'uploading'
    and p.author = auth.uid ()
    and not exists (
      select
      from
        storage.objects o
      where
        o.bucket_id = 'vessel-packs'
        and split_part(o.name, '/', 2) = p.id::text);
end
$$;

revoke all on function public.admin_pack_abandon (uuid) from public, anon, authenticated, service_role;

grant execute on function public.admin_pack_abandon (uuid) to authenticated;

create function private.pack_point (p jsonb)
  returns boolean
  language sql
  immutable
  set search_path = ''
  as $$
  select
    coalesce(jsonb_typeof(p -> 'x') = 'number'
      and jsonb_typeof(p -> 'y') = 'number'
      and (p ->> 'x')::numeric between 0 and 1024
      and (p ->> 'y')::numeric between 0 and 1024, false)
$$;

create function private.pack_idle (terms jsonb)
  returns boolean
  language plpgsql
  immutable
  set search_path = ''
  as $$
declare
  term jsonb;
  field text;
begin
  if jsonb_typeof(terms) is distinct from 'array' or jsonb_array_length(terms) > 24 then
    return false;
  end if;
  for term in
  select
    value
  from
    jsonb_array_elements(terms)
    loop
      if coalesce(term ->> 'type', '')
  not in ('sway', 'bob', 'float', 'breathe', 'peek', 'spin', 'tick', 'drift', 'glow') then
        return false;
      end if;
      foreach field in array array['amount', 'deg', 'base', 'range', 'readyBase', 'readyRange', 'flicker', 'turns'] loop
        if term ? field and jsonb_typeof(term -> field) is distinct from 'number' then
          return false;
        end if;
      end loop;
      if term ->> 'type' in ('bob', 'float', 'breathe', 'drift') and not term ? 'amount' then
        return false;
      end if;
      if term ->> 'type' in ('sway', 'peek', 'tick') and not term ? 'deg' then
        return false;
      end if;
      if term ->> 'type' = 'glow' and not (term ?& array['base', 'range']) then
        return false;
      end if;
      if (term ? 'pivot' or term ->> 'type' = 'peek') and not private.pack_point (term -> 'pivot') then
        return false;
      end if;
    end loop;
  return true;
end
$$;

revoke all on function private.pack_idle (jsonb), private.pack_point (jsonb) from public, anon, authenticated, service_role;

create function public.admin_pack_submit (p_id uuid, p_motion text)
  returns void
  language plpgsql
  security definer
  set search_path = ''
  as $$
declare
  p private.vessel_packs;
  m jsonb := p_motion::jsonb;
  layer jsonb;
  files text[] := array['assembled.webp', 'crack.webp', 'preview-40.webp', 'preview-120.webp', 'motion.json'];
  fname text;
  meta jsonb;
  k jsonb;
begin
  perform
    private.require_game_editor ();
  select
    * into strict p
  from
    private.vessel_packs
  where
    id = p_id
  for update;
  if p.author <> auth.uid () or p.state <> 'uploading' then
    raise exception 'bad_state';
  end if;
  if not private.pack_idle (coalesce(m -> 'idle', '[]'::jsonb)) or not private.pack_point (m -> 'mouth') or (m ? 'sparkle' and not private.pack_point (m -> 'sparkle')) or (m ? 'glint' and m ->> 'glint' is distinct from 'glint.webp') then
    raise exception 'bad_motion';
  end if;
  if length(p_motion) > 65536 or jsonb_typeof(m -> 'layers') is distinct from 'array' or jsonb_array_length(m -> 'layers')
    not between 2 and 24 or coalesce(m ->> 'opening', '')
    not in ('A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K') or coalesce((m ->> 'idleMs')::int, 0)
    not between 1000 and 30000 or coalesce((m ->> 'baseY')::int, -1)
    not between 0 and 1024 or coalesce((m -> 'mouth' ->> 'x')::int, -1)
    not between 0 and 1024 or coalesce((m -> 'mouth' ->> 'y')::int, -1)
    not between 0 and 1024 then
    raise exception 'bad_motion';
  end if;
  for layer in
  select
    value
  from
    jsonb_array_elements(m -> 'layers')
    loop
      if coalesce(layer ->> 'name', '') !~ '^[a-z][a-z0-9-]{0,40}$' or coalesce(layer->>'role','')
  not in ('static', 'hinge', 'lift', 'fade', 'slide', 'twist', 'split', 'door', 'pop') then
        raise exception 'bad_layer';
      end if;
      if not private.pack_idle (coalesce(layer -> 'idle', '[]'::jsonb)) or (layer ? 'pivot' and not private.pack_point (layer -> 'pivot')) then
        raise exception 'bad_layer';
      end if;
      fname := 'layer-' || (layer ->> 'name') || '.webp';
      if fname = any (files) then
        raise exception 'duplicate_layer';
      end if;
      files := array_append(files, fname);
      if layer ->> 'role' <> 'static' and (jsonb_typeof(layer -> 'open') is distinct from 'array' or jsonb_array_length(layer -> 'open')
        not between 1 and 32) then
        raise exception 'bad_keyframes';
      end if;
      for k in
      select
        value
      from
        jsonb_array_elements(layer -> 'open')
        loop
          if exists (
            select
            from
              jsonb_each(k)
            where
              key not in ('at', 'x', 'y', 'rotate', 'scaleX', 'scaleY', 'scale', 'opacity')
              or jsonb_typeof(value) <> 'number') then
          raise exception 'bad_keyframe';
        end if;
      if jsonb_typeof(k -> 'at') is distinct from 'number' or (k ->> 'at')::numeric not between 0 and 1 then
        raise exception 'bad_keyframe';
      end if;
    end loop;
end loop;
  if m ->> 'glint' = 'glint.webp' then
    files := array_append(files, 'glint.webp');
  end if;
  foreach fname in array files loop
    select
      metadata into meta
    from
      storage.objects
    where
      bucket_id = 'vessel-packs'
      and name = 'classic/' || p_id || '/' || fname for share;
    if not found or coalesce((meta ->> 'size')::int, 0)
      not between 1 and 4194304 or meta ->> 'mimetype' is distinct from (
      case when fname = 'motion.json' then
        'application/json'
      else
        'image/webp'
      end) then
    raise exception 'missing_asset: %', fname;
    end if;
    if fname = 'motion.json' and trim(both '"' from meta ->> 'eTag') is distinct from md5(p_motion) then
      raise exception 'motion_mismatch';
    end if;
  end loop;
  update
    private.vessel_packs
  set
    state = 'review',
    motion = m
  where
    id = p.id;
  perform
    private.admin_log ('pack.submit', 'vessel_pack', p.id::text, p.idea, to_jsonb (p), (
        select
          to_jsonb (v)
        from private.vessel_packs v
        where
          id = p.id));
end
$$;

create function public.admin_pack_review (p_id uuid, p_approve boolean, p_note text default null)
  returns void
  language plpgsql
  security definer
  set search_path = ''
  as $$
declare
  p private.vessel_packs;
begin
  perform
    private.require_game_editor ();
  if p_approve and not private.admin_can ('members') then
    raise exception 'forbidden';
  end if;
  if p_approve is null or (not p_approve and nullif (trim(p_note), '') is null) then
    raise exception 'note_required';
  end if;
  select
    * into strict p
  from
    private.vessel_packs
  where
    id = p_id
    and state = 'review'
  for update;
  update
    private.vessel_packs
  set
    state = case when p_approve then
      'approved'
    else
      'returned'
    end,
    note = p_note
  where
    id = p_id;
  perform
    private.admin_log ('pack.review', 'vessel_pack', p.id::text, p.idea, to_jsonb (p), (
        select
          to_jsonb (v)
        from private.vessel_packs v
        where
          id = p.id), p_note);
end
$$;

create function private.pack_placement_snapshot (p_idea text)
  returns jsonb
  language sql
  stable
  set search_path = ''
  as $$
  select
    jsonb_build_object('vessel', (
        select
          to_jsonb (v)
        from public.vessels v
        where
          id = p_idea), 'rule', (
          select
            to_jsonb (r)
          from private.vessel_spawn_rules r
          where
            vessel = p_idea), 'places', (
            select
              jsonb_agg(to_jsonb (p)
            order by p.region_id)
            from private.vessel_spawn_places p
          where
            vessel = p_idea))
$$;

revoke all on function private.pack_placement_snapshot (text) from public, anon, authenticated, service_role;

create function public.admin_pack_publish (p_id uuid, p_target jsonb)
  returns void
  language plpgsql
  security definer
  set search_path = ''
  as $$
declare
  p private.vessel_packs;
  placement text := p_target ->> 'kind';
  w public.public_capsule_spots;
  prior_vessel text;
begin
  perform
    private.require_game_editor ();
  perform
    private.lock_game_edits ();
  select
    * into strict p
  from
    private.vessel_packs
  where
    id = p_id
    and state = 'approved'
  for update;
  if placement is null or placement not in ('shop', 'spawn', 'landmark') then
    raise exception 'bad_target';
  end if;
  if placement = 'landmark' then
    select
      * into strict w
    from
      public.public_capsule_spots
    where
      id = (p_target ->> 'landmark')::uuid
      and kind = 'landmark'
      and status <> 'deleted'
    for update;
    prior_vessel := w.landmark_vessel;
  end if;
  insert into public.vessels (id, price_mop, sort, earned_only, unlimited_copies, pack_shop)
    values (p.idea, case when placement = 'shop' then
        (p_target ->> 'price')::int
      when placement = 'spawn' then
        case p_target ->> 'tier'
        when 'rare' then
          38
        when 'uncommon' then
          22
        else
          12
        end
      else
        0
      end, (
        select
          max(sort) + 1
        from
          public.vessels),
        placement = 'landmark',
        placement = 'landmark',
        placement = 'shop');
  if placement = 'shop' and (p_target ->> 'price')::int < 0 then
    raise exception 'bad_price';
  end if;
  if placement = 'spawn' then
    if jsonb_typeof(p_target -> 'regions') is distinct from 'array' or jsonb_array_length(p_target -> 'regions') = 0 then
      raise exception 'pick_city';
    end if;
    insert into private.vessel_spawn_rules (vessel, rarity, local_start_hour, local_end_hour, month_day_start, month_day_end)
      values (p.idea, p_target ->> 'tier', (p_target ->> 'fromHour')::int, (p_target ->> 'toHour')::int, p_target ->> 'fromDate', p_target ->> 'toDate');
    insert into private.vessel_spawn_places (region_id, vessel)
    select distinct
      value,
      p.idea
    from
      jsonb_array_elements_text(p_target -> 'regions');
  elsif placement = 'landmark' then
    update
      public.public_capsule_spots
    set
      landmark_vessel = p.idea
    where
      id = w.id;
  end if;
  update
    private.vessel_packs
  set
    state = 'published',
    placement = p_target || jsonb_build_object('prior_vessel', prior_vessel, 'snapshot', private.pack_placement_snapshot (p.idea))
  where
    id = p.id;
  perform
    private.admin_log ('pack.publish', 'vessel_pack', p.id::text, p.idea, to_jsonb (p), (
        select
          to_jsonb (v)
        from private.vessel_packs v
        where
          id = p.id));
end
$$;

create function public.player_vessel_packs ()
  returns jsonb
  language sql
  stable
  security definer
  set search_path = ''
  as $$
  select
    coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'idea', i.id, 'name_zh', i.name_zh, 'name_en', i.name_en, 'description_zh', i.description_zh, 'description_en', i.description_en, 'motion', p.motion, 'price', v.price_mop)), '[]')
  from
    private.vessel_packs p
    join private.city_vessel_ideas i on i.id = p.idea
    join public.vessels v on v.id = i.id
  where
    p.state = 'published'
$$;

alter function public.admin_undo (bigint, text) rename to admin_undo_before_vessel_packs;

alter function public.admin_undo_before_vessel_packs (bigint, text) set schema private;

revoke all on function private.admin_undo_before_vessel_packs (bigint, text) from public, anon, authenticated, service_role;

create function public.admin_undo (p_action_id bigint, p_note text default null)
  returns jsonb
  language plpgsql
  security definer
  set search_path = ''
  as $$
declare
  e private.admin_actions;
  p private.vessel_packs;
  prior private.vessel_packs;
begin
  select
    * into e
  from
    private.admin_actions
  where
    id = p_action_id;
  if e.target_type is distinct from 'vessel_pack' then
    return private.admin_undo_before_vessel_packs (p_action_id, p_note);
  end if;
  perform
    private.require_game_editor ();
  perform
    private.lock_game_edits ();
  select
    * into strict p
  from
    private.vessel_packs
  where
    id = e.target_id::uuid
  for update;
  if to_jsonb (p) is distinct from e.after or exists (
    select
    from
      private.admin_actions a
    where
      a.target_type = e.target_type and a.target_id = e.target_id and a.id > e.id) then
    raise exception 'stale';
  end if;
  if p.state = 'approved' and not private.admin_can ('members') then
    raise exception 'forbidden';
  end if;
  prior := jsonb_populate_record(null::private.vessel_packs, e.before);
  if e.action = 'pack.publish' then
    if private.pack_placement_snapshot (p.idea) is distinct from p.placement -> 'snapshot' then
      raise exception 'stale';
    end if;
    if p.placement ->> 'kind' = 'landmark' then
      update
        public.public_capsule_spots
      set
        landmark_vessel = p.placement ->> 'prior_vessel'
      where
        id = (p.placement ->> 'landmark')::uuid
        and landmark_vessel = p.idea;
      if not found then
        raise exception 'stale';
      end if;
    end if;
    delete from private.vessel_spawn_places
    where vessel = p.idea;
    delete from private.vessel_spawn_rules
    where vessel = p.idea;
    delete from public.vessels
    where id = p.idea;
  end if;
  update
    private.vessel_packs
  set
    state = prior.state,
    motion = prior.motion,
    note = prior.note,
    placement = prior.placement
  where
    id = p.id;
  perform
    private.admin_log ('undo', e.target_type, e.target_id, e.target_label, e.after, e.before || jsonb_build_object('undo_of', e.id), p_note);
  return e.before;
end
$$;

insert into private.city_vessel_ideas
values
  ('marble-soda', 'taipei', '彈珠汽水', 'Marble soda', 'food', '老式玻璃汽水瓶，收窄的瓶頸裡卡著一顆彈珠。', 'The old-school glass soda bottle with a marble sealed in its pinched neck, from night markets and corner shops', 'common', 'https://en.wikipedia.org/wiki/Codd-neck_bottle', 'D: the marble pops down, the cap lifts and the rolled letter slides up (bottle, cap, letter)', 'Bubbles drift'),
  ('diabolo', 'taipei', '扯鈴', 'Diabolo', 'craft', '台灣校園常見的雙杯扯鈴，附有兩根握棒和一條棉線。', 'The two-cup spinning folk toy with its sticks and string, a Taiwanese school-fair favourite', 'uncommon', 'https://en.wikipedia.org/wiki/Diabolo', 'H: the two cups twist apart at the axle, the letter is rolled in the middle (left cup, right cup, letter)', 'Slow spin'),
  ('blue-magpie', 'taipei', '台灣藍鵲', 'Formosan blue magpie', 'craft', '長尾台灣藍鵲，藍色羽毛襯著鮮紅的鳥喙。', 'A ceramic figure of Taiwan''s long-tailed blue magpie', 'rare', 'https://en.wikipedia.org/wiki/Taiwan_blue_magpie', 'C: the back lifts off as a lid (body, back)', 'Tail sway'),
  ('egg-waffle', 'hong-kong', '雞蛋仔', 'Egg waffle', 'food', '一底金黃的香港雞蛋仔，圓鼓鼓的蛋格盛在紙袋裡。', 'A bubbly golden egg-waffle sheet rolled into a paper cone, the street snack', 'common', 'https://en.wikipedia.org/wiki/Egg_waffle', 'K: the letter pops up from the cone''s mouth (cone, waffle, letter)', 'Steam drifts'),
  ('bird-cage', 'hong-kong', '雀籠', 'Songbird cage', 'craft', '一個竹製雀籠，掛著提鉤，籠內有小巧的飼料杯。', 'A round bamboo songbird cage like those on Yuen Po Street, empty, with a small porcelain water cup', 'uncommon', 'https://en.wikipedia.org/wiki/Yuen_Po_Street_Bird_Garden', 'J: the little door swings open, the letter perches inside (cage, door)', 'Gentle sway on its hook'),
  ('junk-boat', 'hong-kong', '紅帆船', 'Red-sail junk', 'craft', '掛著紅帆的傳統中式木船，航行在維多利亞港。', 'A wooden junk with red battened sails on Victoria Harbour', 'rare', 'https://en.wikipedia.org/wiki/Junk_(ship)', 'A: the sails fold down on the mast hinge, the letter lies on deck (hull, sails)', 'Bob on water'),
  ('kopi-bag', 'singapore', '咖啡袋', 'Kopi in a bag', 'food', '透明膠袋裝著冰咖啡，袋口繫著提繩。', 'Hawker-style iced kopi in a clear plastic bag tied with a string handle', 'common', 'https://en.wikipedia.org/wiki/Kopi', 'The string knot fades, then K: the letter pops up (bag, knot, letter)', 'Small sway, ice glint'),
  ('beaded-slipper', 'singapore', '娘惹珠鞋', 'Peranakan beaded slipper', 'craft', '娘惹傳統珠繡拖鞋，鞋面以細珠繡出花紋。', 'A kasut manek, the hand-beaded Peranakan slipper with a floral pattern', 'uncommon', 'https://en.wikipedia.org/wiki/Peranakans', 'F: the letter slides out of the toe (slipper, letter)', 'Sparkle on the beads'),
  ('bumboat', 'singapore', '駁船', 'River bumboat', 'craft', '新加坡河上的木造駁船，船首畫著眼睛，上方搭著遮棚。', 'A wooden Singapore River bumboat with painted eyes on the bow and a canopy', 'rare', 'https://en.wikipedia.org/wiki/Bumboat', 'B: the canopy lifts (boat, canopy)', 'Bob on water'),
  ('almond-cookie', 'macau', '杏仁餅', 'Almond cookies', 'food', '幾塊圓形澳門杏仁餅疊在一起，以緞帶束好。', 'A short stack of round Macau almond cookies tied with a ribbon', 'common', 'https://en.wikipedia.org/wiki/Almond_biscuit', 'The ribbon fades, then B: the top cookies lift off, the letter is in the hollow (stack, ribbon, top)', 'Breathe, crumb sparkle'),
  ('sardine-can', 'macau', '葡國沙甸魚罐頭', 'Portuguese sardine can', 'food', '澳門手信店常見的葡國沙甸魚罐頭，罐身印著繽紛圖案。', 'The colourful Portuguese sardine can sold in Macau''s souvenir shops: here the can itself is the signature', 'uncommon', 'https://en.wikipedia.org/wiki/Canned_fish', 'A: the ring-pull lid rolls back, the letter lies among the sardines (can, lid)', 'Glint on the tin'),
  ('street-lamp', 'macau', '葡式街燈', 'Portuguese street lamp', 'craft', '氹仔和舊城區常見的黑色鑄鐵葡式街燈。', 'The black cast-iron lamp posts of Taipa Village and the old town', 'rare', 'https://en.wikipedia.org/wiki/Taipa_Village', 'C: the lantern cap lifts, warm light spills out (post, lantern cap, glow)', 'Glow flickers');

revoke all on function public.admin_vessel_ideas () from public, anon, authenticated, service_role;

grant execute on function public.admin_vessel_ideas () to authenticated;

revoke all on function public.admin_pack_begin (text) from public, anon, authenticated, service_role;

grant execute on function public.admin_pack_begin (text) to authenticated;

revoke all on function public.admin_pack_submit (uuid, text) from public, anon, authenticated, service_role;

grant execute on function public.admin_pack_submit (uuid, text) to authenticated;

revoke all on function public.admin_pack_review (uuid, boolean, text) from public, anon, authenticated, service_role;

grant execute on function public.admin_pack_review (uuid, boolean, text) to authenticated;

revoke all on function public.admin_pack_publish (uuid, jsonb) from public, anon, authenticated, service_role;

grant execute on function public.admin_pack_publish (uuid, jsonb) to authenticated;

revoke all on function public.player_vessel_packs () from public, anon, authenticated, service_role;

grant execute on function public.player_vessel_packs () to authenticated;

revoke all on function public.admin_undo (bigint, text) from public, anon, authenticated, service_role;

grant execute on function public.admin_undo (bigint, text) to authenticated;


CREATE OR REPLACE FUNCTION public.acquire_vessel(p_vessel text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v public.vessels; n integer;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into v from public.vessels where id = p_vessel for share;
  if v.id is null then raise exception 'unknown vessel'; end if;
  if v.earned_only or v.earned_place is not null then raise exception 'vessel must be earned' using hint = 'earned_only'; end if;
  if v.brand is null and v.edition_total is null and not v.pack_shop then
    raise exception 'vessel must be collected' using hint = 'collect_only';
  end if;
  if exists (select 1 from public.owned_vessels where user_id = auth.uid() and vessel = p_vessel) then
    raise exception 'already owned' using hint = 'owned';
  end if;
  if v.edition_total is not null then
    perform pg_advisory_xact_lock(hashtext('vessel:' || p_vessel));   -- number editions one at a time
    select coalesce(max(edition_no), 0) + 1 into n from public.owned_vessels where vessel = p_vessel;
    if n > v.edition_total then raise exception 'sold out' using hint = 'sold_out'; end if;
  end if;
  insert into public.owned_vessels (user_id, vessel, edition_no, copies)
    values (auth.uid(), p_vessel, n, case when v.unlimited_copies then null else 10 end);
  return n;
end $function$;
