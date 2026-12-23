-- Auth cascades reach these trigger functions without access to the private schema.
alter function private.delete_private_quest_rule() security definer;
alter function private.delete_capsule_route_stop() security definer;

revoke execute on function private.delete_private_quest_rule(), private.delete_capsule_route_stop()
  from public, anon, authenticated, service_role;

alter table public.city_hunt_passport_stamps
  drop constraint hunt_passport_stamps_hunt_id_fkey,
  add constraint hunt_passport_stamps_hunt_id_fkey
    foreign key (hunt_id) references public.hunts(id) on delete cascade;
