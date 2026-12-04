-- Held R6. Each RPC projects only the fields its caller may see.
create function public.admin_private_hunts ()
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
      coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'name', h.name_en, 'organizer', private.admin_person (h.owner), 'state', case when h.hidden_at is not null then
              'hidden'
            when h.status = 'closed'
              or (h.status = 'published'
                and h.ends_at <= now()) then
              'ended'
            else
              h.status
            end, 'players', n.players, 'finishes', n.finishes, 'reports', (
              select
                count(*)
              from private.private_hunt_reports r
              where
                r.hunt_id = h.id))
          order by h.starts_at desc, h.id), '[]')
    from
      public.hunts h
    cross join lateral (
      select
        count(*) players,
        count(m.finished_at) finishes
      from
        public.private_hunt_members m
      where
        m.hunt_id = h.id) n
    where
      h.kind = 'private');
end
$$;

create function public.admin_private_hunt_detail (p_id text)
  returns jsonb
  language plpgsql
  stable
  security definer
  set search_path = ''
  as $$
declare
  h public.hunts;
  players jsonb;
begin
  if not private.admin_can ('read') then
    raise exception 'forbidden';
  end if;
  select
    * into strict h
  from
    public.hunts
  where
    id = p_id
    and kind = 'private';
  if private.admin_can ('queue') then
    select
      coalesce(jsonb_agg(jsonb_build_object('person', private.admin_person (m.user_id), 'points', m.points, 'finished', m.finished_at, 'steps', coalesce((
              select
                jsonb_object_agg(g.quest_id, jsonb_build_object('done', g.completed_at is not null, 'tries', g.tries, 'caught', g.catch_count))
              from public.private_hunt_quest_progress g
              where
                g.user_id = m.user_id
                and g.hunt_id = m.hunt_id), '{}'::jsonb))
        order by m.joined_at, m.user_id), '[]') into players
    from
      public.private_hunt_members m
    where
      m.hunt_id = h.id;
  end if;
  return jsonb_build_object('id', h.id, 'name', h.name_en, 'hidden', h.hidden_at is not null, 'guide', jsonb_build_object('mode', h.guide_mode, 'lat', h.guide_lat, 'lng', h.guide_lng), 'quests', (
      select
        coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'ordinal', q.ordinal, 'name', q.name, 'type', q.quest_type, 'lat', q.location_lat, 'lng', q.location_lng, 'description', q.description)
        order by q.ordinal), '[]')
      from public.private_hunt_quests q
      where
        q.hunt_id = h.id), 'players', players);
end
$$;

create function public.admin_private_hunt_answers (p_id text)
  returns jsonb
  language plpgsql
  security definer
  set search_path = ''
  as $$
declare
  h public.hunts;
begin
  perform
    private.require_game_editor ();
  select
    * into strict h
  from
    public.hunts
  where
    id = p_id
    and kind = 'private';
  perform
    private.admin_log ('hunt.answers_view', 'private_hunt_answers', p_id, h.name_en, null, null);
  return (
    select
      coalesce(jsonb_object_agg(q.id, jsonb_strip_nulls (jsonb_build_object('answer', coalesce(r.correct_answer, to_jsonb (s.answer)), 'aliases', r.typed_aliases, 'currency', r.price ->> 'currency', 'label', case when r.correct_answer ? 'choice' then
                r.question -> 'choices' -> ((r.correct_answer ->> 'choice')::integer)
              end))), '{}')
    from
      public.private_hunt_quests q
    left join private.quest_rules r on r.id = q.rule_id
    left join private.private_hunt_quest_secrets s on s.quest_id = q.id
  where
    q.hunt_id = h.id
    and (r.correct_answer is not null
      or s.answer is not null));
end
$$;

create function public.admin_private_hunt_visibility (p_id text, p_hidden boolean)
  returns void
  language plpgsql
  security definer
  set search_path = ''
  as $$
declare
  h public.hunts;
  prior timestamptz;
begin
  if not private.admin_can ('queue') or p_hidden is null then
    raise exception 'forbidden';
  end if;
  select
    * into strict h
  from
    public.hunts
  where
    id = p_id
    and kind = 'private'
  for update;
  if (h.hidden_at is not null) = p_hidden then
    return;
  end if;
  prior := h.hidden_at;
  update
    public.hunts
  set
    hidden_at = case when p_hidden then
      clock_timestamp()
    end
  where
    id = p_id
  returning
    * into h;
  perform
    private.admin_log ('hunt.visibility', 'hunt', p_id, h.name_en, jsonb_build_object('hidden_at', prior), jsonb_build_object('hidden_at', h.hidden_at));
end
$$;

alter function public.admin_undo (bigint, text) rename to admin_undo_before_watch;

alter function public.admin_undo_before_watch (bigint, text) set schema private;

revoke all on function private.admin_undo_before_watch (bigint, text) from public, anon, authenticated, service_role;

create function public.admin_undo (p_action_id bigint, p_note text default null)
  returns jsonb
  language plpgsql
  security definer
  set search_path = ''
  as $$
declare
  e private.admin_actions;
  h public.hunts;
begin
  select
    * into e
  from
    private.admin_actions
  where
    id = p_action_id;
  if e.action is distinct from 'hunt.visibility' then
    return private.admin_undo_before_watch (p_action_id, p_note);
  end if;
  if not private.admin_can ('queue') then
    raise exception 'forbidden';
  end if;
  select
    * into strict h
  from
    public.hunts
  where
    id = e.target_id
    and kind = 'private'
  for update;
  if h.hidden_at is distinct from (e.after ->> 'hidden_at')::timestamptz or exists (
  select
  from
    private.admin_actions a
  where
    a.target_type = 'hunt' and a.target_id = h.id and a.id > e.id) then
    raise exception 'stale';
  end if;
  update
    public.hunts
  set
    hidden_at = (e.before ->> 'hidden_at')::timestamptz
  where
    id = h.id;
  perform
    private.admin_log ('undo', 'hunt', h.id, h.name_en, e.after, e.before || jsonb_build_object('undo_of', e.id), p_note);
  return e.before;
end
$$;

create function public.admin_question_bank (p_city text default null, p_type text default null, p_status text default null, p_located boolean default null, p_used boolean default null, p_cursor uuid default null)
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
  return ( with candidates as materialized (
      select
        p.*
      from
        private.question_pool p
      where (
        p_city is null
        or p.city = p_city
)
      and (
        p_type is null
        or p.type = p_type
)
      and (
        p_status is null
        or p.status = p_status
)
      and (
        p_located is null
        or (
          p.location_lat is not null
) = p_located
)
      and (
        p_cursor is null
        or p.id > p_cursor
)
),
    templates as materialized (
      select
        stop ->> 'pool_id' as pool_id,
        t ->> 'template_id' as id
      from (
        select distinct
          city
        from
          candidates
) c
      cross join lateral jsonb_array_elements(
        public.route_templates (
          c.city
)
) t
      cross join lateral jsonb_array_elements(
        t -> 'stops'
) stop
),
    items as (
      select
        p.id,
        to_jsonb (p) || jsonb_build_object('uses', u.uses, 'needs_recheck', coalesce(p.checked_on < (current_date - interval '6 months')::date, false)) as item
      from
        candidates p
        cross join lateral (
          select
            private.question_pool_uses (p.id) || coalesce((
              select
                jsonb_agg(jsonb_build_object('context', 'todays_hunt', 'id', s.hunt_date)
                order by s.hunt_date)
              from private.todays_hunt_schedule s
              join private.quest_rules r on r.id = s.quest_id
            where
              r.pool_id = p.id), '[]') || coalesce((
              select
                jsonb_agg(jsonb_build_object('context', 'route_template', 'id', t.id)
                order by t.id)
              from templates t
            where
              t.pool_id = p.id::text), '[]') as uses) u
        where
          p_used is null
          or (jsonb_array_length(u.uses) > 0) = p_used
        order by
          p.id
        limit 51),
      page as (
        select
          *
        from
          items
        order by
          id
        limit 50
)
      select
        jsonb_build_object('items', coalesce(jsonb_agg(item order by id), '[]'), 'next_cursor', case when (
            select
              count(*)
            from items) > 50 then
            (array_agg(id order by id desc))[1]
          end)
      from
        page);
end
$$;

revoke all on function public.admin_private_hunts () from public, anon, authenticated, service_role;

grant execute on function public.admin_private_hunts () to authenticated;

revoke all on function public.admin_private_hunt_detail (text) from public, anon, authenticated, service_role;

grant execute on function public.admin_private_hunt_detail (text) to authenticated;

revoke all on function public.admin_private_hunt_answers (text) from public, anon, authenticated, service_role;

grant execute on function public.admin_private_hunt_answers (text) to authenticated;

revoke all on function public.admin_private_hunt_visibility (text, boolean) from public, anon, authenticated, service_role;

grant execute on function public.admin_private_hunt_visibility (text, boolean) to authenticated;

revoke all on function public.admin_question_bank (text, text, text, boolean, boolean, uuid) from public, anon, authenticated, service_role;

grant execute on function public.admin_question_bank (text, text, text, boolean, boolean, uuid) to authenticated;

revoke all on function public.admin_undo (bigint, text) from public, anon, authenticated, service_role;

grant execute on function public.admin_undo (bigint, text) to authenticated;
