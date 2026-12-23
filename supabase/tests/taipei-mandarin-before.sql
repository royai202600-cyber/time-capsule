-- Run before the migration in the same rollback transaction as taipei-mandarin.sql.
-- Save edits with the real pre-Mandarin row shape in two cities.
create temp table mandarin_pre_migration_edits (
  editor uuid not null, target uuid not null, action bigint not null, original_prompt text not null
);
do $$
declare
  editor uuid := gen_random_uuid();
  question private.question_pool;
begin
  insert into auth.users(id, email) values (editor,editor || '@example.invalid');
  insert into public.profiles(id,name) values (editor,'Mandarin rollback') on conflict (id) do nothing;
  insert into private.admin_members(user_id,role) values (editor,'owner');
  perform set_config('request.jwt.claim.sub',editor::text,true);
  for question in
    select distinct on (city) * from private.question_pool
    where status = 'published' and (id = 'f81e36c8-679b-564b-b154-f6743c24d128'
      or (city = 'hongkong' and type = 'question'))
    order by city, id
  loop
    perform public.admin_question_pool_save(jsonb_build_object(
      'id',question.id,'prompt_en',question.prompt_en || ' (temporary edit)'));
    insert into mandarin_pre_migration_edits
      select editor, question.id, max(id), question.prompt_en from private.admin_actions
      where target_type = 'question_pool' and target_id = question.id::text;
  end loop;
  assert (select count(*) from mandarin_pre_migration_edits) = 2;
end $$;
