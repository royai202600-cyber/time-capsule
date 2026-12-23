-- Run before the profile-name migration inside a rollback.
create temp table profile_name_fixture(id uuid) on commit drop;
insert into profile_name_fixture values(gen_random_uuid());

insert into auth.users(id,email)
select id,'profile-name-rollback-'||id||'@example.invalid' from profile_name_fixture;
insert into public.profiles(id,name)
select id,'Ｆ.Ｕ.Ｃ.Ｋ' from profile_name_fixture;
