-- Capture the original data in the rollback transaction before loading the held migrations.
create temp table tc294_before as select
  (select jsonb_object_agg(id, to_jsonb(p)) from private.question_pool p) as pool,
  (select jsonb_agg(to_jsonb(s) order by id) from private.question_pool_secrets s) as secrets,
  (select jsonb_agg(to_jsonb(s) order by city,hunt_date,ordinal) from private.todays_hunt_schedule s) as schedule,
  (select md5(string_agg(to_jsonb(s)::text,'' order by user_id,city,hunt_date)) from private.todays_hunt_plays s) as plays,
  pg_get_functiondef('private.todays_hunt_fill(text,date)'::regprocedure) as scheduler;
