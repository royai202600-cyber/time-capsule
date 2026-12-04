CREATE OR REPLACE FUNCTION public.private_hunt_create(p_draft jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  hunt_id text := gen_random_uuid()::text;
begin
  -- The profile row serializes creates for this organizer.
  perform 1 from public.profiles where id = auth.uid() and can_create_hunts for update;
  if not found then raise exception 'not allowed to create hunts' using errcode = '42501'; end if;
  if exists (select 1 from public.hunts where owner = auth.uid() and kind = 'private'
    and (status = 'draft' or (status = 'published' and ends_at > now())) offset 4)
  then raise exception 'too_many'; end if;
  insert into public.hunts (id, owner, kind, status, name_en, name_zh, starts_at, ends_at)
  values (hunt_id, auth.uid(), 'private', 'draft', 'Draft', 'Draft', now(), now() + interval '1 day');
  perform private.private_hunt_apply_draft(hunt_id, p_draft);
  return jsonb_build_object('id', hunt_id);
end $function$;
