alter table private.admin_members add column test_walk boolean not null default false,
  add constraint admin_member_test_walk_admin_only check (role = 'admin' or not test_walk);

create function private.clear_admin_test_walk()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.role <> 'admin' then new.test_walk := false; end if;
  return new;
end $$;

create trigger clear_admin_test_walk before update of role on private.admin_members
for each row execute function private.clear_admin_test_walk();

create function public.my_test_walk()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admin_members m where m.user_id = auth.uid()
    and (m.role = 'owner' or (m.role = 'admin' and m.test_walk)))
$$;

create function private.admin_lock_owner()
returns void language plpgsql set search_path = '' as $$
begin
  if not private.admin_can('members') then raise exception 'forbidden'; end if;
  -- This is the same lock used by membership edits. Recheck after waiting.
  lock table private.admin_members in share row exclusive mode;
  if not private.admin_can('members') then raise exception 'forbidden'; end if;
end $$;

create or replace function public.admin_members_list() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.admin_can('members') then raise exception 'forbidden'; end if;
  return (
    select coalesce(jsonb_agg(private.admin_person(m.user_id) || jsonb_build_object(
      'email',u.email,'role',m.role,'added_by',adder.name,'added_at',m.added_at,
      'test_walk',m.role = 'owner' or m.test_walk
    ) order by m.added_at,m.user_id),'[]')
    from private.admin_members m
    join auth.users u on u.id = m.user_id
    left join public.profiles adder on adder.id = m.added_by
  );
end $$;

create function public.admin_member_set_test_walk(p_user uuid,p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare m private.admin_members;
begin
  perform private.admin_lock_owner();
  select * into m from private.admin_members where user_id = p_user;
  if not found then raise exception 'not_found'; end if;
  if m.role <> 'admin' or p_on is null then raise exception 'forbidden'; end if;
  if m.test_walk = p_on then return; end if;
  update private.admin_members set test_walk = p_on where user_id = p_user;
  perform private.admin_log('member.test_walk','member',p_user::text,
    (select name from public.profiles where id = p_user),
    jsonb_build_object('test_walk',m.test_walk),jsonb_build_object('test_walk',p_on));
end $$;

-- A grant can be created after sign-up and before the player creates a profile.
-- Keep the existing flag as the private hunt creation check.
create table private.hunt_organizer_grants (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_by uuid not null,
  added_at timestamptz not null
);
alter table private.hunt_organizer_grants enable row level security;
revoke all on private.hunt_organizer_grants from public,anon,authenticated,service_role;

create function private.apply_hunt_organizer_grant()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Serialize profile setup with a grant or revocation on the Auth account.
  perform 1 from auth.users where id = new.id for share;
  if exists (select 1 from private.hunt_organizer_grants g where g.user_id = new.id) then
    new.can_create_hunts := true;
  end if;
  return new;
end $$;

create trigger apply_hunt_organizer_grant before insert on public.profiles
for each row execute function private.apply_hunt_organizer_grant();

create function private.admin_organizer_state(p_user uuid)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('enabled',coalesce(p.can_create_hunts,false) or g.user_id is not null,
    'grant',case when g.user_id is not null then to_jsonb(g) end)
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join private.hunt_organizer_grants g on g.user_id = u.id
  where u.id = p_user
$$;

create function private.admin_organizer_write(p_user uuid,p_state jsonb)
returns void language plpgsql set search_path = '' as $$
begin
  if jsonb_typeof(p_state->'grant') = 'object' then
    insert into private.hunt_organizer_grants(user_id,added_by,added_at)
    values(p_user,(p_state#>>'{grant,added_by}')::uuid,(p_state#>>'{grant,added_at}')::timestamptz)
    on conflict (user_id) do update set added_by = excluded.added_by, added_at = excluded.added_at;
  else
    delete from private.hunt_organizer_grants where user_id = p_user;
  end if;
  update public.profiles set can_create_hunts = (p_state->>'enabled')::boolean where id = p_user;
end $$;

create function public.admin_organizers_list()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.admin_can('members') then raise exception 'forbidden'; end if;
  return (
    with organizers as (
      select p.id from public.profiles p where p.can_create_hunts
      union select g.user_id from private.hunt_organizer_grants g
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',u.id,'name',coalesce(p.name,u.email),'avatar',coalesce(p.avatar,'{}'),
      'email',u.email,'hunts',(select count(*) from public.hunts h where h.kind = 'private' and h.owner = u.id),
      'added_by',adder.name,'added_at',g.added_at
    ) order by g.added_at nulls first,u.id),'[]')
    from organizers o join auth.users u on u.id = o.id
    left join public.profiles p on p.id = o.id
    left join private.hunt_organizer_grants g on g.user_id = o.id
    left join public.profiles adder on adder.id = g.added_by
  );
end $$;

create function public.admin_organizer_add(p_email text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  prior jsonb;
begin
  perform private.admin_lock_owner();
  select u.id into target from auth.users u where lower(u.email) = lower(btrim(p_email))
    and not exists (select 1 from auth.users other where lower(other.email) = lower(u.email) and other.id <> u.id)
  for no key update;
  if not found then raise exception 'not_found'; end if;
  prior := private.admin_organizer_state(target);
  if (prior->>'enabled')::boolean then raise exception 'already_organizer'; end if;
  perform private.admin_organizer_write(target,jsonb_build_object('enabled',true,'grant',
    jsonb_build_object('added_by',auth.uid(),'added_at',clock_timestamp())));
  perform private.admin_log('organizer.add','organizer',target::text,
    coalesce((select p.name from public.profiles p where p.id = target),'Organizer'),
    prior,private.admin_organizer_state(target));
end $$;

create function public.admin_organizer_remove(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare prior jsonb;
begin
  perform private.admin_lock_owner();
  perform 1 from auth.users where id = p_user for no key update;
  prior := private.admin_organizer_state(p_user);
  if not coalesce((prior->>'enabled')::boolean,false) then raise exception 'not_found'; end if;
  perform private.admin_organizer_write(p_user,'{"enabled":false,"grant":null}');
  perform private.admin_log('organizer.remove','organizer',p_user::text,
    coalesce((select p.name from public.profiles p where p.id = p_user),'Organizer'),
    prior,private.admin_organizer_state(p_user));
end $$;

alter function public.admin_undo(bigint,text) rename to admin_undo_before_walk_organizers;
alter function public.admin_undo_before_walk_organizers(bigint,text) set schema private;
revoke all on function private.admin_undo_before_walk_organizers(bigint,text)
  from public,anon,authenticated,service_role;

create function public.admin_undo(p_action_id bigint,p_note text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  event private.admin_actions;
  target uuid;
  m private.admin_members;
  current_state jsonb;
  restored jsonb;
begin
  select * into event from private.admin_actions where id = p_action_id;
  if not coalesce(event.action in ('member.test_walk','organizer.add','organizer.remove'),false) then
    return private.admin_undo_before_walk_organizers(p_action_id,p_note);
  end if;
  perform private.admin_lock_owner();
  if exists (select 1 from private.admin_actions a
    where a.target_type = event.target_type and a.target_id = event.target_id and a.id > event.id)
  then raise exception 'stale'; end if;
  target := event.target_id::uuid;
  if event.action = 'member.test_walk' then
    select * into m from private.admin_members where user_id = target;
    current_state := jsonb_build_object('test_walk',m.test_walk);
    if m.role is distinct from 'admin' or current_state is distinct from event.after then raise exception 'stale'; end if;
    update private.admin_members set test_walk = (event.before->>'test_walk')::boolean where user_id = target;
    restored := event.before;
  else
    perform 1 from auth.users where id = target for no key update;
    current_state := private.admin_organizer_state(target);
    if current_state is distinct from event.after then raise exception 'stale'; end if;
    perform private.admin_organizer_write(target,event.before);
    restored := private.admin_organizer_state(target);
  end if;
  perform private.admin_log('undo',event.target_type,event.target_id,event.target_label,current_state,
    restored || jsonb_build_object('undo_of',event.id),p_note);
  return restored;
end $$;

revoke all on function private.clear_admin_test_walk(),private.admin_lock_owner(),
  private.apply_hunt_organizer_grant(),private.admin_organizer_state(uuid),private.admin_organizer_write(uuid,jsonb)
  from public,anon,authenticated,service_role;
revoke all on function public.my_test_walk(),public.admin_member_set_test_walk(uuid,boolean),
  public.admin_organizers_list(),public.admin_organizer_add(text),public.admin_organizer_remove(uuid),
  public.admin_undo(bigint,text) from public,anon,authenticated,service_role;
grant execute on function public.my_test_walk(),public.admin_member_set_test_walk(uuid,boolean),
  public.admin_organizers_list(),public.admin_organizer_add(text),public.admin_organizer_remove(uuid),
  public.admin_undo(bigint,text) to authenticated;

-- Keep all position and action-radius checks; extend only the speed exemption.
create or replace function private.track_position(
  p_lat double precision,p_lng double precision,p_accuracy double precision
)
returns public.player_game language plpgsql security definer set search_path = '' as $$
declare pg public.player_game; cfg private.game_config; elapsed double precision;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into cfg from private.game_config where singleton;
  if p_lat is null or p_lng is null or p_lat < -90 or p_lat > 90
    or p_lng < -180 or p_lng > 180 or p_accuracy is null
    or p_accuracy <= 0 or p_accuracy > cfg.max_accuracy_m
    then raise exception 'too_far'; end if;
  perform private.ensure_player(auth.uid());
  select * into pg from public.player_game where user_id = auth.uid() for update;
  if pg.last_position_at is not null
    and pg.last_position_at > clock_timestamp()-make_interval(secs=>cfg.speed_window_seconds)
    and public.distance_m(pg.last_lat,pg.last_lng,p_lat,p_lng)>=cfg.speed_ignore_m
    and not exists (select 1 from private.game_speed_allowlist where user_id = auth.uid())
    and not public.my_test_walk() then
    elapsed := greatest(extract(epoch from clock_timestamp() - pg.last_position_at),0.001);
    if public.distance_m(pg.last_lat,pg.last_lng,p_lat,p_lng) / elapsed > cfg.max_speed_mps
      then raise exception 'too_fast'; end if;
  end if;
  update public.player_game set last_lat=p_lat,last_lng=p_lng,
    last_position_at=clock_timestamp() where user_id=auth.uid() returning * into pg;
  return pg;
end $$;
