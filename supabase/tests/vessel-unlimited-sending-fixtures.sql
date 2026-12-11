-- Run before the held migration body in a test transaction. Omit the
-- migration file’s outer BEGIN and COMMIT for the rollback test.
create temp table tc279_users (id uuid primary key, label text not null);
insert into tc279_users values
  (gen_random_uuid(), 'sender'), (gen_random_uuid(), 'friend'), (gen_random_uuid(), 'stranger');
grant select on tc279_users to authenticated;

insert into auth.users (id, email)
select id, 'tc279-' || id || '@example.invalid' from tc279_users;
insert into public.profiles (id, name)
select id, 'Held test ' || label from tc279_users on conflict do nothing;
insert into public.friendships (user_id, friend_id)
select s.id, f.id from tc279_users s, tc279_users f where s.label = 'sender' and f.label = 'friend';
insert into public.owned_vessels (user_id, vessel, copies)
select id, 'photo-strip', 2 from tc279_users where label = 'sender';

create temp table tc279_state (label text primary key, id uuid);
grant select, insert on tc279_state to authenticated;
select set_config('request.jwt.claim.sub', id::text, true) from tc279_users where label = 'sender';
set local role authenticated;
-- Actual old rooms: one copy was already spent and a second room still holds
-- availability against the one remaining stored copy.
insert into tc279_state
select 'spent', (public.create_group_capsule('Previously sealed', 'photo-strip', now() + interval '2 days',
  now() + interval '1 day', p_message => 'Previously sealed page')->>'id')::uuid;
select public.seal_group_capsule(id) from tc279_state where label = 'spent';
insert into tc279_state
select 'held', (public.create_group_capsule('Previously held', 'photo-strip', now() + interval '2 days',
  now() + interval '1 day', p_message => 'Previously held page')->>'id')::uuid;
reset role;
do $$
begin
  if (select copies from public.owned_vessels where user_id = auth.uid() and vessel = 'photo-strip') <> 1
    or not exists (select 1 from private.group_capsules c join tc279_state t using (id)
      where t.label = 'held' and c.holds_copy)
  then raise exception 'Old availability hold fixture was not established'; end if;
end;
$$;
create temp table tc279_public_grants as
select oid, proacl from pg_proc where pronamespace = 'public'::regnamespace
  and (proname in ('send_capsule', 'open_capsule', 'create_group_capsule', 'seal_group_capsule',
    'write_group_capsule_page', 'cancel_group_capsule', 'open_group_capsule', 'rack_leave'));
