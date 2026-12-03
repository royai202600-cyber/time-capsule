-- Run psql from the repository root against a disposable local database with R4 applied.
\set ON_ERROR_STOP on
\set fixture `cat docs/fixtures/tokyo-starter.json`
begin;
insert into auth.users(id,email) values ('00000000-0000-4000-9000-000000000001','r4-owner@example.invalid'),('00000000-0000-4000-9000-000000000002','r4-admin@example.invalid');
insert into public.profiles(id,name) select id,'Review' from auth.users where email like 'r4-%@example.invalid';
insert into private.admin_members(user_id,role) values ('00000000-0000-4000-9000-000000000001','owner'),('00000000-0000-4000-9000-000000000002','admin');
select set_config('request.jwt.claim.sub','00000000-0000-4000-9000-000000000001',true);
select public.admin_builder_city_save('tokyo','{"name_zh":"東京","name_en":"Tokyo","center_lat":35.7148,"center_lng":139.7967,"timezone":"Asia/Tokyo","currency":"JPY","usd_rate":150,"start_zoom":15}');
select public.admin_starter_import('tokyo',:'fixture'::jsonb);
select public.admin_starter_review(array(select id from private.city_suggestions where region='tokyo'),true);
savepoint undo_check;
select public.admin_undo((select max(a.id) from private.admin_actions a join private.city_suggestions s on s.id::text=a.target_id where s.item->>'type'='landmark' and a.action='starter.review'));
do $$begin
 if exists(select from public.public_capsule_spots where city_en='Tokyo' and kind='landmark' and status<>'deleted') then raise exception 'Landmark cell still occupied after Undo'; end if;
 perform public.admin_starter_review(array(select id from private.city_suggestions where region='tokyo' and status='pending' and item->>'type'='landmark'),true);
end $$;
rollback to undo_check;
do $$declare q uuid; i int; d int; issue text;begin
 for q in select id from private.question_pool where city='tokyo' loop perform public.admin_question_pool_set_status(q,'published'); end loop;
 update public.public_capsule_spots set status='live',game_enabled=true,hidden_at=null where city_en='Tokyo';
 update public.corrupted_spots set status='live',hidden_at=null where city='Tokyo';
 for i in 0..19 loop perform private.create_map_waypost('tokyo',35.704+(i/5)*0.0028,139.79+(i%5)*0.0033,'測試','Review '||i,'square',null,null,'live'); end loop;
 insert into private.vessel_spawn_places(region_id,vessel) select 'tokyo',min(vessel) from private.vessel_spawn_rules group by rarity;
 for d in 0..13 loop issue:=private.todays_hunt_fill('tokyo',(now() at time zone 'Asia/Tokyo')::date+d); if issue is not null then raise exception 'calendar day %: %',d,issue; end if; end loop;
end $$;
select private.city_checks(r) from private.game_regions r where id='tokyo';
select public.admin_builder_city_status('tokyo','staff');
select set_config('request.jwt.claim.sub','00000000-0000-4000-9000-000000000003',true);
do $$ begin if exists(select from jsonb_array_elements(public.journey_builder_cities()) v where v->>'id'='tokyo') then raise exception 'player saw staff city'; end if; end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-9000-000000000002',true);
do $$ begin if not exists(select from jsonb_array_elements(public.journey_builder_cities()) v where v->>'id'='tokyo' and v->>'state'='staff') then raise exception 'admin missing city'; end if;
 begin perform public.admin_builder_city_status('tokyo','live'); raise exception 'non-owner accepted'; exception when raise_exception then if sqlerrm<>'forbidden' then raise; end if; end;end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-9000-000000000001',true);
select public.admin_builder_city_status('tokyo','live');
select public.admin_undo((select max(id) from private.admin_actions where action='city.status'));
do $$begin if (select city_status from private.game_regions where id='tokyo')<>'staff' then raise exception 'undo status';end if;end $$;
rollback;
