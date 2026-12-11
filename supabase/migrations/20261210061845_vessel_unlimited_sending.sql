begin;

-- #279: ownership unlocks unlimited sending. The public send overloads (including
-- Trails and location locks) continue calling the existing private sender.

-- Serialize the group shape change with transactions using the previous hold
-- rules. A writing hold was an availability check, with no debit. Removing
-- the hold releases availability without changing any ownership balance.
lock table private.group_capsules, public.owned_vessels in access exclusive mode nowait;

create or replace function private.send_capsule(p_recipient uuid, p_vessel text, p_message text, p_hint text, p_open_at timestamp with time zone, p_place text DEFAULT NULL::text, p_drawing text DEFAULT NULL::text, p_photo text DEFAULT NULL::text, p_voice text DEFAULT NULL::text, p_voice_ms integer DEFAULT NULL::integer, p_kind text DEFAULT 'letter'::text, p_prediction text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v public.vessels; v_ed integer; pl public.places; v_voice_object uuid; v_prediction text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_kind is null or p_kind not in ('letter', 'prediction') then raise exception 'invalid capsule kind'; end if;
  if p_kind = 'prediction' then
    v_prediction := btrim(coalesce(p_prediction, ''), E' \t\n\r\f' || chr(11));
    if char_length(v_prediction) not between 1 and 140 then
      raise exception 'prediction must contain 1 to 140 characters';
    end if;
  elsif p_prediction is not null then
    raise exception 'letter cannot contain a prediction';
  end if;
  if p_recipient <> auth.uid() and not exists (
    select 1 from public.friendships where user_id = auth.uid() and friend_id = p_recipient
  ) then raise exception 'recipient is not a friend'; end if;
  select * into v from public.vessels where id = p_vessel for share;
  if v.id is null then raise exception 'unknown vessel'; end if;
  if v.id not in ('dome','bottle','envelope','tin') or v.earned_place is not null then
    select edition_no into v_ed from public.owned_vessels where user_id = auth.uid() and vessel = p_vessel;
    if not found then raise exception 'vessel not owned' using hint = 'not_owned'; end if;
  end if;
  if p_open_at <= now() then raise exception 'open time must be in the future'; end if;
  if p_place is not null then
    select * into pl from public.places where id = p_place;
    if pl.id is null then raise exception 'unknown place'; end if;
    if pl.brand_vessel is not null and pl.brand_vessel <> p_vessel then raise exception 'place needs brand vessel' using hint = 'brand_place'; end if;
  end if;
  if p_voice is null then
    if p_voice_ms is not null then raise exception 'voice duration without voice'; end if;
  else
    if p_voice !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(m4a|webm)$'
       or (storage.foldername(p_voice))[1] <> auth.uid()::text then
      raise exception 'invalid voice path';
    end if;
    if p_voice_ms is null or p_voice_ms < 500 or p_voice_ms > 60000 then
      raise exception 'invalid voice duration';
    end if;
    -- Serialize attachment attempts; UNIQUE is a final concurrent-reuse guard.
    select o.id into v_voice_object from storage.objects o
      where o.bucket_id = 'voice-notes' and o.name = p_voice
        and o.owner_id = auth.uid()::text
      for update;
    if v_voice_object is null then raise exception 'voice upload not found or not owned'; end if;
    if exists (select 1 from public.capsule_contents cc where cc.voice_path = p_voice) then
      raise exception 'voice already attached';
    end if;
  end if;
  insert into public.capsules (sender, recipient, vessel, hint, open_at, place, handwritten, edition_no, has_voice, kind)
    values (auth.uid(), p_recipient, p_vessel, coalesce(trim(p_hint), ''), p_open_at, p_place, p_drawing is not null, v_ed, p_voice is not null, p_kind)
    returning id into v_id;
  insert into public.capsule_contents (capsule_id, message, drawing, photo, voice_path, voice_ms, prediction)
    values (v_id, nullif(trim(coalesce(p_message, '')), ''), p_drawing, p_photo, p_voice, p_voice_ms, v_prediction);
  return v_id;
end $function$;

drop trigger guard_group_capsule_copy_holds on public.owned_vessels;
drop function private.guard_group_capsule_copy_holds();
drop function private.group_capsule_vessel(uuid, text, uuid);

create function private.group_capsule_vessel(p_user uuid, p_vessel text)
returns jsonb language plpgsql set search_path = '' as $$
declare
  vessel public.vessels;
  edition integer;
begin
  select * into vessel from public.vessels where id = p_vessel for share;
  if not found then return jsonb_build_object('error', 'unknown_vessel'); end if;
  if vessel.id not in ('dome', 'bottle', 'envelope', 'tin') or vessel.earned_place is not null then
    select edition_no into edition
      from public.owned_vessels where user_id = p_user and owned_vessels.vessel = p_vessel;
    if not found then return jsonb_build_object('error', 'vessel_not_owned'); end if;
  end if;
  return jsonb_build_object('edition_no', edition);
end;
$$;

revoke all on function private.group_capsule_vessel(uuid, text)
  from public, anon, authenticated, service_role;

-- Caller holds the group row lock. Deadline settlement still uses the writing deadline.
create or replace function private.group_capsule_settle(
  p_capsule private.group_capsules, p_manual boolean default false
)
returns jsonb language plpgsql set search_path = '' as $$
declare
  at_deadline boolean := p_capsule.writing_deadline <= clock_timestamp();
  vessel_result jsonb;
begin
  if p_capsule.status <> 'writing' or (not p_manual and not at_deadline) then
    return null;
  end if;
  if not exists (select 1 from private.group_capsule_pages where group_id = p_capsule.id) then
    if not at_deadline then return jsonb_build_object('error', 'no_pages'); end if;
    update private.group_capsules set status = 'cancelled' where id = p_capsule.id;
    return null;
  end if;

  vessel_result := private.group_capsule_vessel(p_capsule.organizer_id, p_capsule.vessel);
  if vessel_result ? 'error' then return vessel_result; end if;

  update private.group_capsules set
    status = 'sealed',
    sealed_at = case when at_deadline then p_capsule.writing_deadline else clock_timestamp() end,
    edition_no = (vessel_result ->> 'edition_no')::integer
    where id = p_capsule.id;
  return null;
end;
$$;

create or replace function public.create_group_capsule(
  p_name text, p_vessel text, p_open_at timestamptz, p_writing_deadline timestamptz,
  p_recipient_id uuid default null, p_invited uuid[] default '{}',
  p_message text default null, p_drawing text default null, p_photo text default null,
  p_voice_path text default null, p_voice_ms integer default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  name text := btrim(p_name, E' \t\r\n\f' || chr(11));
  capsule private.group_capsules;
  vessel_result jsonb;
begin
  if name is null or name = '' then raise exception 'name_required'; end if;
  if char_length(name) > 40 then raise exception 'name_too_long'; end if;
  if p_writing_deadline is null or p_open_at is null or not isfinite(p_writing_deadline)
     or not isfinite(p_open_at) or p_writing_deadline >= p_open_at then
    raise exception 'deadline_not_before_open';
  end if;
  if p_writing_deadline <= clock_timestamp() then raise exception 'deadline_not_future'; end if;
  if p_recipient_id = me then raise exception 'recipient_cannot_write'; end if;
  if p_recipient_id is not null and not exists (
    select 1 from public.friendships where user_id = me and friend_id = p_recipient_id
  ) then raise exception 'recipient_not_friend'; end if;
  vessel_result := private.group_capsule_vessel(me, p_vessel);
  if vessel_result ? 'error' then raise exception '%', vessel_result ->> 'error'; end if;

  insert into private.group_capsules (name, organizer_id, recipient_id, vessel, open_at, writing_deadline)
    values (name, me, p_recipient_id, p_vessel, p_open_at, p_writing_deadline) returning * into capsule;
  insert into private.group_capsule_writers (group_id, writer_id, joined_at)
    values (capsule.id, me, clock_timestamp());
  perform private.group_capsule_add_invites(capsule.id, me, p_recipient_id, p_invited);
  if num_nonnulls(nullif(btrim(p_message, E' \t\r\n\f' || chr(11)), ''),
      p_drawing, p_photo, p_voice_path, p_voice_ms) > 0 then
    perform private.group_capsule_store_page(capsule.id, me, p_message, p_drawing, p_photo, p_voice_path, p_voice_ms);
  end if;
  return jsonb_build_object('id', capsule.id, 'invite_code', capsule.invite_code);
end;
$$;

create or replace function public.cancel_group_capsule(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  capsule private.group_capsules := private.group_capsule_writer_lock(p_id, me);
  problem jsonb := private.group_capsule_writing_error(capsule);
begin
  if problem is not null then return problem; end if;
  if capsule.organizer_id <> me then raise exception 'organizer_only'; end if;
  update private.group_capsules set status = 'cancelled' where id = p_id;
  delete from private.group_capsule_pages where group_id = p_id;
  return jsonb_build_object('id', p_id, 'status', 'cancelled');
end;
$$;

alter table private.group_capsules drop column holds_copy;

commit;
