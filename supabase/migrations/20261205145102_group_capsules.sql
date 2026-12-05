-- Group capsules use their own rows. The existing capsules and its policies
-- continue to describe only the 1→1 flow.
create table private.group_capsules (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  organizer_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid references public.profiles(id) on delete cascade,
  vessel text not null references public.vessels(id),
  open_at timestamptz not null,
  writing_deadline timestamptz not null,
  created_at timestamptz not null default now(),
  status text not null default 'writing' check (status in ('writing', 'sealed', 'cancelled')),
  invite_code text not null unique default encode(extensions.gen_random_bytes(16), 'hex'),
  edition_no integer,
  holds_copy boolean not null default false,
  sealed_at timestamptz,
  seen_at timestamptz,
  opened_at timestamptz,
  check (recipient_id is distinct from organizer_id),
  check (isfinite(writing_deadline) and isfinite(open_at) and writing_deadline < open_at),
  check (not holds_copy or status = 'writing'),
  check ((status = 'sealed') = (sealed_at is not null)),
  check (seen_at is null or (recipient_id is not null and status = 'sealed')),
  check (opened_at is null or (seen_at is not null and opened_at >= open_at))
);
create index group_capsules_recipient_idx on private.group_capsules (recipient_id);
create index group_capsules_organizer_idx on private.group_capsules (organizer_id);
create index group_capsules_vessel_idx on private.group_capsules (vessel);
create index group_capsules_held_copy_idx on private.group_capsules (organizer_id, vessel) where holds_copy;

create table private.group_capsule_writers (
  group_id uuid not null references private.group_capsules(id) on delete cascade,
  writer_id uuid not null references public.profiles(id) on delete cascade,
  invited_at timestamptz not null default now(),
  joined_at timestamptz,
  removed_at timestamptz,
  opened_at timestamptz,
  primary key (group_id, writer_id)
);
create index group_capsule_writers_writer_idx on private.group_capsule_writers (writer_id, group_id);

create table private.group_capsule_pages (
  group_id uuid not null,
  writer_id uuid not null,
  message text check (char_length(message) between 1 and 500),
  drawing text check (drawing like 'data:image/png;base64,%' and length(drawing) <= 800000),
  photo text check (photo like 'data:image/jpeg;base64,%' and length(photo) <= 1500000),
  voice_path text unique,
  voice_ms integer check (voice_ms between 500 and 60000),
  primary key (group_id, writer_id),
  foreign key (group_id, writer_id)
    references private.group_capsule_writers(group_id, writer_id) on delete cascade,
  check ((voice_path is null) = (voice_ms is null)),
  check (num_nonnulls(message, drawing, photo, voice_path) > 0)
);

alter table private.group_capsules enable row level security;
alter table private.group_capsule_writers enable row level security;
alter table private.group_capsule_pages enable row level security;
revoke all on private.group_capsules, private.group_capsule_writers, private.group_capsule_pages
  from public, anon, authenticated, service_role;

create function private.group_capsule_user()
returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return auth.uid();
end;
$$;

create function private.group_capsule_is_writer(p_id uuid, p_user uuid)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from private.group_capsule_writers
    where group_id = p_id and writer_id = p_user and removed_at is null
  );
$$;

-- All room changes take this lock before touching writers, pages or inventory.
create function private.group_capsule_lock(p_id uuid)
returns private.group_capsules language plpgsql set search_path = '' as $$
declare capsule private.group_capsules;
begin
  select * into capsule from private.group_capsules where id = p_id for update;
  if not found then raise exception 'group_not_found'; end if;
  return capsule;
end;
$$;

create function private.group_capsule_vessel(p_user uuid, p_vessel text, p_sealing_group uuid default null)
returns jsonb language plpgsql set search_path = '' as $$
declare
  vessel public.vessels;
  edition integer;
  available integer;
begin
  -- Match the 1→1 starter, earned, numbered and finite-copy rules.
  select * into vessel from public.vessels where id = p_vessel for share;
  if not found then return jsonb_build_object('error', 'unknown_vessel'); end if;
  if vessel.id not in ('dome', 'bottle', 'envelope', 'tin') or vessel.earned_place is not null then
    select edition_no, copies into edition, available
      from public.owned_vessels where user_id = p_user and owned_vessels.vessel = p_vessel
      for update;
    if not found then return jsonb_build_object('error', 'vessel_not_owned'); end if;
  end if;
  if p_sealing_group is not null then
    if not vessel.unlimited_copies and coalesce(available, 0) <= 0 then
      return jsonb_build_object('error', 'no_copies');
    end if;
    update private.group_capsules set holds_copy = false where id = p_sealing_group;
    if not vessel.unlimited_copies then
      update public.owned_vessels set copies = copies - 1
        where user_id = p_user and owned_vessels.vessel = p_vessel;
    end if;
  elsif not vessel.unlimited_copies and coalesce(available, 0) <= (select count(*) from private.group_capsules
    where organizer_id = p_user and group_capsules.vessel = p_vessel and holds_copy) then
    return jsonb_build_object('error', 'no_copies');
  end if;
  return jsonb_build_object('edition_no', edition, 'holds_copy', not vessel.unlimited_copies);
end;
$$;

-- Drafts reserve availability without decrementing the balance. This guard
-- also covers a 1→1 send racing a reservation, using the existing no_copies error.
create function private.guard_group_capsule_copy_holds()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.copies < (select count(*) from private.group_capsules
     where organizer_id = old.user_id and vessel = old.vessel and holds_copy) then
    raise exception 'no_copies' using hint = 'no_copies';
  end if;
  return new;
end;
$$;
create trigger guard_group_capsule_copy_holds
  before update of copies on public.owned_vessels
  for each row when (new.copies < old.copies)
  execute function private.guard_group_capsule_copy_holds();

create function private.group_capsule_add_invites(
  p_id uuid, p_user uuid, p_recipient uuid, p_invited uuid[]
)
returns void language plpgsql set search_path = '' as $$
declare new_count integer;
begin
  if p_recipient = any(p_invited) then raise exception 'recipient_cannot_write'; end if;
  if exists (
    select 1 from unnest(p_invited) as invite(id)
    where invite.id is distinct from p_user and not exists (
      select 1 from public.friendships where user_id = p_user and friend_id = invite.id
    )
  ) then raise exception 'invitee_not_friend'; end if;

  if exists (
    select 1 from private.group_capsule_writers w
      join private.group_capsules c on c.id = w.group_id
    where w.group_id = p_id and w.writer_id = any(p_invited)
      and w.removed_at is not null and c.organizer_id <> p_user
  ) then raise exception 'writer_removed'; end if;

  select count(*) into new_count from (
    select writer_id from private.group_capsule_writers where group_id = p_id and removed_at is null
    union
    select unnest(p_invited)
  ) as roster;
  if new_count > 50 then raise exception 'too_many_writers'; end if;

  insert into private.group_capsule_writers (group_id, writer_id)
    select distinct p_id, invite.id from unnest(p_invited) as invite(id)
  on conflict (group_id, writer_id) do update
    set removed_at = null, invited_at = excluded.invited_at
    where group_capsule_writers.removed_at is not null;
end;
$$;

create function private.group_capsule_store_page(
  p_id uuid, p_user uuid, p_message text, p_drawing text, p_photo text,
  p_voice_path text, p_voice_ms integer
)
returns void language plpgsql set search_path = '' as $$
declare
  body text := nullif(btrim(p_message, E' \t\r\n\f' || chr(11)), '');
begin
  if num_nonnulls(body, p_drawing, p_photo, p_voice_path) = 0 then
    raise exception 'empty_page';
  end if;
  if char_length(body) > 500 then raise exception 'message_too_long'; end if;
  if p_drawing not like 'data:image/png;base64,%' or length(p_drawing) > 800000 then
    raise exception 'invalid_drawing';
  end if;
  if p_photo not like 'data:image/jpeg;base64,%' or length(p_photo) > 1500000 then
    raise exception 'invalid_photo';
  end if;
  if (p_voice_path is null) <> (p_voice_ms is null) or p_voice_ms not between 500 and 60000 then
    raise exception 'invalid_voice_duration';
  end if;
  if p_voice_path is not null then
    if p_voice_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(m4a|webm)$'
       or (storage.foldername(p_voice_path))[1] <> p_user::text then
      raise exception 'invalid_voice_path';
    end if;
    -- The existing 1→1 sender takes the same object lock before attaching voice.
    perform 1 from storage.objects
      where bucket_id = 'voice-notes' and name = p_voice_path and owner_id = p_user::text
      for update;
    if not found then raise exception 'voice_upload_not_owned'; end if;
    if exists (select 1 from public.capsule_contents where voice_path = p_voice_path)
       or exists (
         select 1 from private.group_capsule_pages where voice_path = p_voice_path
           and (group_id, writer_id) <> (p_id, p_user)
       ) then raise exception 'voice_already_attached'; end if;
  end if;

  update private.group_capsule_writers set joined_at = coalesce(joined_at, clock_timestamp())
    where group_id = p_id and writer_id = p_user;
  insert into private.group_capsule_pages (group_id, writer_id, message, drawing, photo, voice_path, voice_ms)
    values (p_id, p_user, body, p_drawing, p_photo, p_voice_path, p_voice_ms)
  on conflict (group_id, writer_id) do update set
    message = excluded.message, drawing = excluded.drawing, photo = excluded.photo,
    voice_path = excluded.voice_path, voice_ms = excluded.voice_ms;
end;
$$;

-- Prevent a group recording from becoming readable by a different 1→1
-- recipient. Existing send/Trail/prediction bodies, policies and grants stay as-is.
create function private.guard_group_capsule_voice_reuse()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from private.group_capsule_pages where voice_path = new.voice_path) then
    raise exception 'voice already attached';
  end if;
  return new;
end;
$$;
create trigger guard_group_capsule_voice_reuse
  before insert or update of voice_path on public.capsule_contents
  for each row when (new.voice_path is not null)
  execute function private.guard_group_capsule_voice_reuse();

create function private.can_read_group_capsule_voice(p_name text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.group_capsule_pages page
      join private.group_capsules capsule on capsule.id = page.group_id
    where page.voice_path = p_name and capsule.status = 'sealed' and (
      (capsule.recipient_id = auth.uid() and capsule.opened_at is not null)
      or (capsule.recipient_id is null and exists (
        select 1 from private.group_capsule_writers
        where group_id = capsule.id and writer_id = auth.uid() and opened_at is not null
      ))
    )
  );
$$;
create policy "voice-notes: opened group recipient only"
  on storage.objects for select to authenticated
  using (bucket_id = 'voice-notes' and private.can_read_group_capsule_voice(name));

-- Caller holds the capsule row lock. Auto-settlement records the deadline as
-- the seal time. The reservation is discharged in the same transaction as the
-- decrement. An empty room releases the reservation without spending it.
create function private.group_capsule_settle(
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
    update private.group_capsules set status = 'cancelled', holds_copy = false where id = p_capsule.id;
    return null;
  end if;

  vessel_result := private.group_capsule_vessel(p_capsule.organizer_id, p_capsule.vessel, p_capsule.id);
  if vessel_result ? 'error' then return vessel_result; end if;

  update private.group_capsules set
    status = 'sealed',
    sealed_at = case when at_deadline then p_capsule.writing_deadline else clock_timestamp() end,
    edition_no = (vessel_result ->> 'edition_no')::integer
    where id = p_capsule.id;
  return null;
end;
$$;

create function private.group_capsule_refresh(p_capsule private.group_capsules)
returns private.group_capsules language plpgsql set search_path = '' as $$
begin
  if p_capsule.status = 'writing' and p_capsule.writing_deadline <= clock_timestamp() then
    perform private.group_capsule_settle(p_capsule);
    select * into p_capsule from private.group_capsules where id = p_capsule.id;
  end if;
  return p_capsule;
end;
$$;

-- Return a state error as data so a lazy seal or cancellation commits even
-- when the operation requested in the same call is refused.
create function private.group_capsule_writing_error(p_capsule private.group_capsules)
returns jsonb language sql volatile set search_path = '' as $$
  select case
    when p_capsule.status <> 'writing' then jsonb_build_object('error', 'group_' || p_capsule.status)
    when p_capsule.writing_deadline <= clock_timestamp() then jsonb_build_object('error', 'writing_deadline_passed')
  end;
$$;

create function private.group_capsule_profile(p_id uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', id, 'name', name, 'avatar', avatar)
  from public.profiles where id = p_id;
$$;

create function private.group_capsule_card(p_capsule private.group_capsules, p_user uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', p_capsule.id,
    'name', p_capsule.name,
    'organizer', private.group_capsule_profile(p_capsule.organizer_id),
    'recipient', private.group_capsule_profile(p_capsule.recipient_id),
    'vessel', p_capsule.vessel,
    'edition_no', p_capsule.edition_no,
    'open_at', p_capsule.open_at,
    'writing_deadline', p_capsule.writing_deadline,
    'deadline_passed', p_capsule.writing_deadline <= statement_timestamp(),
    'status', p_capsule.status,
    'created_at', p_capsule.created_at,
    'sealed_at', p_capsule.sealed_at,
    'seen_at', case when p_capsule.recipient_id is not null then p_capsule.seen_at
                    else max(w.opened_at) filter (where w.writer_id = p_user) end,
    'opened_at', case when p_capsule.recipient_id is not null then p_capsule.opened_at
                      else max(w.opened_at) filter (where w.writer_id = p_user) end,
    'writer_count', count(w.writer_id),
    'page_count', count(page.writer_id),
    'i_joined', coalesce(bool_or(w.joined_at is not null) filter (where w.writer_id = p_user), false),
    'i_wrote', coalesce(bool_or(page.writer_id is not null) filter (where w.writer_id = p_user), false),
    'writers', coalesce(jsonb_agg(jsonb_build_object(
      'profile', private.group_capsule_profile(w.writer_id),
      'joined', w.joined_at is not null, 'wrote', page.writer_id is not null,
      'opened_at', w.opened_at
    ) order by (w.writer_id = p_capsule.organizer_id) desc, w.invited_at, w.writer_id), '[]'::jsonb)
  )
  from private.group_capsule_writers w
    left join private.group_capsule_pages page using (group_id, writer_id)
  where w.group_id = p_capsule.id and w.removed_at is null;
$$;

create function private.group_capsule_writer_lock(p_id uuid, p_user uuid)
returns private.group_capsules language plpgsql set search_path = '' as $$
declare capsule private.group_capsules;
begin
  if not private.group_capsule_is_writer(p_id, p_user) then raise exception 'group_not_found'; end if;
  capsule := private.group_capsule_lock(p_id);
  if not private.group_capsule_is_writer(p_id, p_user) then raise exception 'group_not_found'; end if;
  return private.group_capsule_refresh(capsule);
end;
$$;

create function public.create_group_capsule(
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

  insert into private.group_capsules (name, organizer_id, recipient_id, vessel, open_at, writing_deadline, holds_copy)
    values (name, me, p_recipient_id, p_vessel, p_open_at, p_writing_deadline,
      (vessel_result ->> 'holds_copy')::boolean) returning * into capsule;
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

create function public.group_capsule_room(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  capsule private.group_capsules;
  card jsonb;
begin
  capsule := private.group_capsule_writer_lock(p_id, me);
  card := private.group_capsule_card(capsule, me);
  return card || jsonb_build_object(
    'invite_code', capsule.invite_code,
    'may_seal', private.group_capsule_writing_error(capsule) is null and (
      capsule.organizer_id = me or (capsule.recipient_id is null and (card ->> 'i_joined')::boolean)
    )
  );
end;
$$;

create function private.group_capsule_by_code(p_code text, p_user uuid, p_joining boolean)
returns private.group_capsules language plpgsql set search_path = '' as $$
declare capsule private.group_capsules;
begin
  select * into capsule from private.group_capsules where invite_code = lower(btrim(p_code)) for update;
  if not found then raise exception 'group_not_found'; end if;
  if capsule.recipient_id = p_user then
    if p_joining then raise exception 'recipient_cannot_write'; end if;
    raise exception 'group_not_found';
  end if;
  if exists (
    select 1 from private.group_capsule_writers
    where group_id = capsule.id and writer_id = p_user and removed_at is not null
  ) then raise exception 'group_not_found'; end if;
  return private.group_capsule_refresh(capsule);
end;
$$;

create function public.group_capsule_invite_preview(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  capsule private.group_capsules := private.group_capsule_by_code(p_code, private.group_capsule_user(), false);
begin
  return jsonb_build_object(
    'name', capsule.name, 'organizer', private.group_capsule_profile(capsule.organizer_id),
    'recipient', private.group_capsule_profile(capsule.recipient_id),
    'open_at', capsule.open_at, 'writing_deadline', capsule.writing_deadline,
    'still_writing', private.group_capsule_writing_error(capsule) is null,
    'writer_count', (select count(*) from private.group_capsule_writers
      where group_id = capsule.id and removed_at is null)
  );
end;
$$;

create function public.join_group_capsule(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  capsule private.group_capsules := private.group_capsule_by_code(p_code, me, true);
  problem jsonb := private.group_capsule_writing_error(capsule);
begin
  if problem is not null then return problem; end if;
  if not private.group_capsule_is_writer(capsule.id, me)
     and (select count(*) from private.group_capsule_writers
          where group_id = capsule.id and removed_at is null) >= 50 then
    raise exception 'too_many_writers';
  end if;
  insert into private.group_capsule_writers (group_id, writer_id, joined_at)
    values (capsule.id, me, clock_timestamp())
  on conflict (group_id, writer_id) do update
    set joined_at = coalesce(group_capsule_writers.joined_at, excluded.joined_at);
  return jsonb_build_object('id', capsule.id);
end;
$$;

create function public.invite_group_capsule_friends(p_id uuid, p_invited uuid[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  capsule private.group_capsules := private.group_capsule_writer_lock(p_id, me);
  problem jsonb := private.group_capsule_writing_error(capsule);
begin
  if problem is not null then return problem; end if;
  perform private.group_capsule_add_invites(p_id, me, capsule.recipient_id, p_invited);
  return jsonb_build_object('id', p_id);
end;
$$;

create function public.write_group_capsule_page(
  p_id uuid, p_message text default null, p_drawing text default null, p_photo text default null,
  p_voice_path text default null, p_voice_ms integer default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  capsule private.group_capsules := private.group_capsule_writer_lock(p_id, me);
  problem jsonb := private.group_capsule_writing_error(capsule);
begin
  if problem is not null then return problem; end if;
  perform private.group_capsule_store_page(p_id, me, p_message, p_drawing, p_photo, p_voice_path, p_voice_ms);
  return jsonb_build_object('id', p_id);
end;
$$;

create function public.read_my_group_capsule_page(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  capsule private.group_capsules := private.group_capsule_writer_lock(p_id, me);
  problem jsonb := private.group_capsule_writing_error(capsule);
begin
  if problem is not null then return problem; end if;
  return (select to_jsonb(page) - 'group_id' from private.group_capsule_pages page
          where group_id = p_id and writer_id = me);
end;
$$;

create function public.leave_group_capsule(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  capsule private.group_capsules := private.group_capsule_writer_lock(p_id, me);
  problem jsonb := private.group_capsule_writing_error(capsule);
begin
  if problem is not null then return problem; end if;
  if capsule.organizer_id = me then raise exception 'organizer_cannot_leave'; end if;
  delete from private.group_capsule_writers where group_id = p_id and writer_id = me;
  return jsonb_build_object('id', p_id);
end;
$$;

create function public.remove_group_capsule_writer(p_id uuid, p_writer_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  capsule private.group_capsules := private.group_capsule_writer_lock(p_id, me);
  problem jsonb := private.group_capsule_writing_error(capsule);
begin
  if problem is not null then return problem; end if;
  if capsule.organizer_id <> me then raise exception 'organizer_only'; end if;
  if p_writer_id = me then raise exception 'organizer_cannot_leave'; end if;
  update private.group_capsule_writers set removed_at = clock_timestamp(), joined_at = null
    where group_id = p_id and writer_id = p_writer_id and removed_at is null;
  if not found then raise exception 'writer_not_found'; end if;
  delete from private.group_capsule_pages where group_id = p_id and writer_id = p_writer_id;
  return jsonb_build_object('id', p_id);
end;
$$;

create function public.cancel_group_capsule(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  capsule private.group_capsules := private.group_capsule_writer_lock(p_id, me);
  problem jsonb := private.group_capsule_writing_error(capsule);
begin
  if problem is not null then return problem; end if;
  if capsule.organizer_id <> me then raise exception 'organizer_only'; end if;
  update private.group_capsules set status = 'cancelled', holds_copy = false where id = p_id;
  delete from private.group_capsule_pages where group_id = p_id;
  return jsonb_build_object('id', p_id, 'status', 'cancelled');
end;
$$;

create function public.seal_group_capsule(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  capsule private.group_capsules := private.group_capsule_writer_lock(p_id, me);
  problem jsonb;
begin
  if capsule.organizer_id <> me and (capsule.recipient_id is not null or not exists (
    select 1 from private.group_capsule_writers
      where group_id = p_id and writer_id = me and joined_at is not null
  )) then
    return jsonb_build_object('error', 'seal_forbidden');
  end if;
  if capsule.status = 'cancelled' then return jsonb_build_object('error', 'group_cancelled'); end if;
  problem := private.group_capsule_settle(capsule, true);
  if problem is not null then return problem; end if;
  select * into capsule from private.group_capsules where id = p_id;
  return jsonb_build_object('id', p_id, 'status', capsule.status, 'sealed_at', capsule.sealed_at);
end;
$$;

create function public.list_group_capsules()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  candidates uuid[];
  candidate uuid;
begin
  -- Stable lock ordering when two users refresh an overlapping set of rooms.
  select array(
    select c.id from private.group_capsules c
    where c.status = 'writing' and c.writing_deadline <= clock_timestamp()
      and (c.recipient_id = me or c.id in (
        select group_id from private.group_capsule_writers where writer_id = me and removed_at is null
      ))
    order by c.organizer_id, c.vessel, c.id
    for update of c
  ) into candidates;
  foreach candidate in array candidates loop
    perform private.group_capsule_refresh(private.group_capsule_lock(candidate));
  end loop;

  return (
    select jsonb_build_object(
      'writing', coalesce(jsonb_agg(card order by c.created_at desc, c.id)
        filter (where c.status = 'writing' and visible.writer), '[]'::jsonb),
      'inbox', coalesce(jsonb_agg(card order by c.sealed_at desc, c.id)
        filter (where c.status = 'sealed' and visible.recipient), '[]'::jsonb),
      'sent', coalesce(jsonb_agg(card order by c.sealed_at desc, c.id)
        filter (where c.status = 'sealed' and visible.writer), '[]'::jsonb)
    )
    from (
      select id from private.group_capsules where recipient_id = me
      union
      select group_id from private.group_capsule_writers where writer_id = me and removed_at is null
    ) selected
    join private.group_capsules c using (id)
    cross join lateral (
      select private.group_capsule_is_writer(c.id, me) as writer,
        c.recipient_id = me or (c.recipient_id is null and exists (
          select 1 from private.group_capsule_pages where group_id = c.id and writer_id = me
        )) as recipient
    ) visible
    cross join lateral (select private.group_capsule_card(c, me) as card) cards
    where (c.status = 'writing' and visible.writer)
       or (c.status = 'sealed' and (visible.writer or visible.recipient))
  );
end;
$$;

create function public.open_group_capsule(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.group_capsule_user();
  capsule private.group_capsules;
  first_open timestamptz;
  opened_by jsonb := '[]'::jsonb;
  cfg private.game_config;
  waited_days integer;
begin
  if not exists (
    select 1 from private.group_capsules c where c.id = p_id and (c.recipient_id = me
      or (c.recipient_id is null and exists (
        select 1 from private.group_capsule_pages where group_id = p_id and writer_id = me
      )))
  ) then return jsonb_build_object('error', 'group_not_found'); end if;
  capsule := private.group_capsule_refresh(private.group_capsule_lock(p_id));
  if capsule.status <> 'sealed' then return jsonb_build_object('error', 'group_not_found'); end if;
  if capsule.recipient_id is null and not exists (
    select 1 from private.group_capsule_pages where group_id = p_id and writer_id = me
  ) then return jsonb_build_object('error', 'group_not_found'); end if;
  if capsule.open_at > clock_timestamp() then return jsonb_build_object('error', 'locked'); end if;

  if capsule.recipient_id is not null then
    first_open := capsule.opened_at;
    if first_open is null then
      first_open := clock_timestamp();
      update private.group_capsules set opened_at = first_open, seen_at = coalesce(seen_at, first_open)
        where id = p_id;
      -- Same waiting XP as an Anywhere 1→1 opening.
      begin
        select * into cfg from private.game_config where singleton;
        waited_days := least(cfg.xp_open_day_cap,
          floor(extract(epoch from first_open - capsule.sealed_at) / 86400)::integer);
        if waited_days >= cfg.xp_open_min_days then
          perform private.ensure_player(me);
          perform private.award_xp(me, 'capsule_open', p_id::text,
            cfg.xp_open_base + cfg.xp_open_per_day * waited_days);
        end if;
      exception when others then
        raise warning 'Time Capsule game rewards failed for group capsule %: %', p_id, sqlerrm;
      end;
    end if;
  else
    update private.group_capsule_writers set opened_at = coalesce(opened_at, clock_timestamp())
      where group_id = p_id and writer_id = me returning opened_at into first_open;
    select coalesce(jsonb_agg(jsonb_build_object(
      'profile', private.group_capsule_profile(writer_id), 'opened_at', opened_at
    ) order by opened_at, writer_id), '[]'::jsonb)
      into opened_by from private.group_capsule_writers where group_id = p_id and opened_at is not null;
  end if;

  return jsonb_build_object(
    'id', p_id, 'opened_at', first_open, 'opened_by', opened_by,
    'pages', (select coalesce(jsonb_agg((to_jsonb(page) - 'group_id')
      || jsonb_build_object('writer', private.group_capsule_profile(page.writer_id))
      order by (page.writer_id = capsule.organizer_id) desc, w.invited_at, page.writer_id), '[]'::jsonb)
      from private.group_capsule_pages page join private.group_capsule_writers w using (group_id, writer_id)
      where page.group_id = p_id)
  );
end;
$$;

revoke all on function private.group_capsule_user(), private.group_capsule_is_writer(uuid, uuid),
  private.group_capsule_lock(uuid), private.group_capsule_vessel(uuid, text, uuid),
  private.guard_group_capsule_copy_holds(),
  private.group_capsule_add_invites(uuid, uuid, uuid, uuid[]),
  private.group_capsule_store_page(uuid, uuid, text, text, text, text, integer),
  private.guard_group_capsule_voice_reuse(), private.can_read_group_capsule_voice(text),
  private.group_capsule_settle(private.group_capsules, boolean), private.group_capsule_refresh(private.group_capsules),
  private.group_capsule_writing_error(private.group_capsules), private.group_capsule_profile(uuid),
  private.group_capsule_card(private.group_capsules, uuid), private.group_capsule_by_code(text, uuid, boolean),
  private.group_capsule_writer_lock(uuid, uuid)
  from public, anon, authenticated, service_role;
grant execute on function private.can_read_group_capsule_voice(text) to authenticated;

revoke all on function
  public.create_group_capsule(text, text, timestamptz, timestamptz, uuid, uuid[], text, text, text, text, integer),
  public.group_capsule_room(uuid), public.group_capsule_invite_preview(text), public.join_group_capsule(text),
  public.invite_group_capsule_friends(uuid, uuid[]), public.write_group_capsule_page(uuid, text, text, text, text, integer),
  public.read_my_group_capsule_page(uuid), public.leave_group_capsule(uuid), public.remove_group_capsule_writer(uuid, uuid),
  public.cancel_group_capsule(uuid), public.seal_group_capsule(uuid), public.list_group_capsules(),
  public.open_group_capsule(uuid)
  from public, anon, authenticated, service_role;
grant execute on function
  public.create_group_capsule(text, text, timestamptz, timestamptz, uuid, uuid[], text, text, text, text, integer),
  public.group_capsule_room(uuid), public.group_capsule_invite_preview(text), public.join_group_capsule(text),
  public.invite_group_capsule_friends(uuid, uuid[]), public.write_group_capsule_page(uuid, text, text, text, text, integer),
  public.read_my_group_capsule_page(uuid), public.leave_group_capsule(uuid), public.remove_group_capsule_writer(uuid, uuid),
  public.cancel_group_capsule(uuid), public.seal_group_capsule(uuid), public.list_group_capsules(),
  public.open_group_capsule(uuid)
  to authenticated;
notify pgrst, 'reload schema';
