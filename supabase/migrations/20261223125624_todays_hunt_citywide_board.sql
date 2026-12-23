-- Held leaderboard migration. A clock alone is not a play or a streak day.
create table private.todays_hunt_clocks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  city text not null,
  hunt_date date not null,
  started_at timestamptz not null,
  finished_at timestamptz check (finished_at >= started_at),
  primary key (user_id,city,hunt_date)
);
alter table private.todays_hunt_clocks enable row level security;
revoke all on private.todays_hunt_clocks from public,anon,authenticated,service_role;
create index todays_hunt_plays_board on private.todays_hunt_plays(city,hunt_date,score desc,user_id);

create function public.todays_hunt_start(p_city text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  local_day date;
  started timestamptz;
begin
  if player is null then raise exception 'not authenticated'; end if;
  perform private.todays_hunt_date(p_city,statement_timestamp());
  -- Serialize against the existing attempt path, including at local midnight.
  perform pg_advisory_xact_lock(hashtextextended('todays-hunt-player:' || player || ':' || p_city,0));
  started := clock_timestamp();
  local_day := private.todays_hunt_date(p_city,started);
  perform pg_advisory_xact_lock_shared(private.todays_hunt_date_key(p_city,local_day));
  if private.todays_hunt_fill(p_city,local_day) is not null then raise exception 'hunt_unavailable'; end if;
  if exists (select from private.todays_hunt_plays
    where (user_id,city,hunt_date)=(player,p_city,local_day) and finished)
  then return; end if;
  insert into private.todays_hunt_clocks(user_id,city,hunt_date,started_at)
    values (player,p_city,local_day,started) on conflict do nothing;
end $$;

create function private.finish_todays_hunt_clock()
returns trigger language plpgsql set search_path = '' as $$
begin
  update private.todays_hunt_clocks set finished_at=clock_timestamp()
  where (user_id,city,hunt_date)=(new.user_id,new.city,new.hunt_date) and finished_at is null;
  return new;
end $$;
create trigger finish_todays_hunt_clock
  after insert or update of finished on private.todays_hunt_plays
  for each row when (new.finished) execute function private.finish_todays_hunt_clock();

create function public.todays_hunt_board(p_city text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  player uuid := auth.uid();
  local_day date;
  board jsonb;
begin
  if player is null then raise exception 'not authenticated'; end if;
  local_day := private.todays_hunt_date(p_city,statement_timestamp());
  if not exists (select from private.todays_hunt_center(p_city)) then raise exception 'hunt_unavailable'; end if;

  with current_day as (
    select p.user_id,p.score,p.finished,
      case when p.finished then floor(extract(epoch from c.finished_at-c.started_at))::integer end as time_s
    from private.todays_hunt_plays p
    left join private.todays_hunt_clocks c using (user_id,city,hunt_date)
    where p.city=p_city and p.hunt_date=local_day
  ), ranked as (
    select *,rank() over(order by score desc,time_s nulls last) as rank,
      row_number() over(order by score desc,time_s nulls last,user_id) as position
    from current_day
  ), shown as (
    select user_id,score,finished,time_s,rank from ranked where position<=50 or user_id=player
    union all
    select player,0,false,null,(select count(*)+1 from current_day where score>0 or time_s is not null)
    where not exists (select from ranked where user_id=player)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'rank',s.rank,'name',coalesce(p.name,''),'avatar',p.avatar,'score',s.score,
    'finished',s.finished,'you',s.user_id=player,'time_s',s.time_s
  ) order by s.score desc,s.time_s nulls last,s.user_id),'[]'::jsonb) into board
  from shown s left join public.profiles p on p.id=s.user_id;
  return board;
end $$;

revoke all on function private.finish_todays_hunt_clock() from public,anon,authenticated,service_role;
revoke all on function public.todays_hunt_start(text),public.todays_hunt_board(text) from public,anon,authenticated,service_role;
grant execute on function public.todays_hunt_start(text),public.todays_hunt_board(text) to authenticated;
