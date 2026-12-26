-- Keep each submitted miss once per player and client attempt ID.
create table private.todays_hunt_mandarin_misses (
  user_id uuid not null references public.profiles(id) on delete cascade,
  attempt_id uuid not null,
  hunt_date date not null,
  ordinal integer not null,
  missed_at timestamptz not null default statement_timestamp(),
  primary key (user_id, attempt_id),
  foreign key (hunt_date, ordinal)
    references private.todays_hunt_mandarin_lessons(hunt_date, ordinal)
);

create index todays_hunt_mandarin_misses_booking_idx
  on private.todays_hunt_mandarin_misses(user_id, hunt_date, ordinal);

alter table private.todays_hunt_mandarin_misses enable row level security;
revoke all on private.todays_hunt_mandarin_misses
  from public, anon, authenticated, service_role;

-- Use the booked answer, including each target in a build lesson. One booking
-- counts as seen once when answered, even if a player misses and then gets it right.
-- The existing completion rows also supply historical correct answers.
create view private.todays_hunt_mandarin_word_stats
with (security_invoker = true) as
with attempts as (
  select user_id, hunt_date, ordinal, completed_at as answered_at, true as correct
  from private.todays_hunt_mandarin_completions
  union all
  select user_id, hunt_date, ordinal, missed_at, false
  from private.todays_hunt_mandarin_misses
)
select a.user_id, w.word_id,
  count(distinct (a.hunt_date, a.ordinal)) as times_seen,
  count(*) filter (where a.correct) as times_right,
  count(*) filter (where not a.correct) as times_missed,
  max(a.answered_at) as last_seen
from attempts a
join private.todays_hunt_mandarin_lessons b using (hunt_date, ordinal)
cross join lateral (
  select distinct word_id
  from jsonb_array_elements_text(b.payload->'answer') as answer(word_id)
) w
group by a.user_id, w.word_id;

revoke all on private.todays_hunt_mandarin_word_stats
  from public, anon, authenticated, service_role;

create function private.require_todays_hunt_mandarin_booking(
  p_player uuid, p_city text, p_ordinal integer, p_lesson_id text
)
returns date language plpgsql set search_path = '' as $$
declare
  local_day date;
begin
  if p_player is null then raise exception 'not authenticated'; end if;
  if p_city is distinct from 'taipei' then raise exception 'bad_city'; end if;
  if p_ordinal is null or p_ordinal not in (1, 2) then raise exception 'bad_ordinal'; end if;
  local_day := private.todays_hunt_date(p_city, statement_timestamp());
  if not exists (
    select from private.todays_hunt_mandarin_lessons
    where hunt_date = local_day and ordinal = p_ordinal and lesson_id = p_lesson_id
  ) then raise exception 'lesson_unavailable'; end if;
  if not exists (select from public.profiles where id = p_player) then
    raise exception 'profile_required';
  end if;
  return local_day;
end $$;

revoke all on function private.require_todays_hunt_mandarin_booking(uuid, text, integer, text)
  from public, anon, authenticated, service_role;

create or replace function public.todays_hunt_lesson_done(p_city text, p_ordinal integer, p_lesson_id text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  local_day date := private.require_todays_hunt_mandarin_booking(player, p_city, p_ordinal, p_lesson_id);
begin
  insert into private.todays_hunt_mandarin_completions(user_id, hunt_date, ordinal)
    values (player, local_day, p_ordinal) on conflict do nothing;
  return jsonb_build_object('done', true);
end $$;

create function public.todays_hunt_lesson_miss(
  p_city text, p_ordinal integer, p_lesson_id text, p_attempt_id uuid
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  local_day date := private.require_todays_hunt_mandarin_booking(player, p_city, p_ordinal, p_lesson_id);
begin
  if p_attempt_id is null then raise exception 'bad_attempt_id'; end if;

  -- Serialize count and insert for this player and booking across concurrent taps.
  perform pg_advisory_xact_lock(hashtextextended(
    'mandarin-miss:' || player::text || ':' || (local_day - date '2000-01-01') || ':' || p_ordinal, 0
  ));
  if (select count(*) from private.todays_hunt_mandarin_misses
      where user_id = player and hunt_date = local_day and ordinal = p_ordinal) < 20 then
    insert into private.todays_hunt_mandarin_misses(user_id, attempt_id, hunt_date, ordinal)
      values (player, p_attempt_id, local_day, p_ordinal)
      on conflict (user_id, attempt_id) do nothing;
  end if;
  return jsonb_build_object('recorded', true);
end $$;

revoke all on function public.todays_hunt_lesson_miss(text, integer, text, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.todays_hunt_lesson_miss(text, integer, text, uuid) to authenticated;
