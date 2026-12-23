-- Selected and adapted from Shutterstock's LDNOOBW English and Chinese lists,
-- Creative Commons Attribution 4.0, with local spelling and Cantonese additions.
-- https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words/tree/5faf2ba42d7b1c0977169ec3611df25a3c08eb13
-- https://creativecommons.org/licenses/by/4.0/
insert into private.blocked_words(word) values
  ('fuck'), ('fucked'), ('fucker'), ('fuckers'), ('fucking'), ('fucks'),
  ('motherfucker'), ('bitches'), ('cunt'),
  ('asshole'), ('dickhead'), ('cocksucker'), ('shit'), ('bullshit'), ('shithead'), ('shitty'),
  ('piece of shit'), ('slut'), ('whore'), ('faggot'), ('chink'), ('kike'),
  ('spic'), ('wetback'), ('gook'),
  ('幹你娘'), ('干你娘'), ('幹你媽'), ('干你妈'), ('操你媽'), ('操你妈'), ('操你娘'),
  ('他媽的'), ('他妈的'), ('傻逼'), ('傻屄'), ('狗日的'), ('狗雜種'), ('狗杂种'),
  ('臭婊子'), ('婊子'), ('賤貨'), ('贱货'), ('騷逼'), ('骚逼'), ('騷貨'), ('骚货'),
  ('雞巴'), ('鸡巴'),
  ('屌你老母'), ('屌你'), ('仆街'), ('臭閪'), ('冚家鏟'), ('冚家铲'), ('咸家鏟'), ('咸家铲')
on conflict(word) do nothing;

create function private.text_allowed(input text, profile_name boolean) returns boolean
language sql stable set search_path = '' as $$
  with folded as (
    select lower(normalize(coalesce(input, ''), NFKC)) as value
  ), message as (
    select value, translate(value, '013@$', 'oieas') as substitutions,
      regexp_replace(translate(value, '013@$', 'oieas'), '[^[:alnum:]]', '', 'g') as compact
    from folded
  ), words as (
    select regexp_replace(translate(lower(normalize(word, NFKC)), '013@$', 'oieas'),
      '[^[:alnum:]]', '', 'g') as compact
    from private.blocked_words
  )
  select not exists (
    select from words w cross join message m
    where case
      when w.compact = '' or strpos(m.compact, w.compact) = 0 then false
      -- Match substituted letters inside the word, but look for its boundaries
      -- before substitution so a digit or Han character can border it.
      when w.compact ~ '^[a-z]+$' then m.value ~ (
        '(^|[^a-zà-öø-ɏḀ-ỿ])' ||
        (select string_agg(case letter
          when 'o' then '[o0]' when 'i' then '[i1]' when 'e' then '[e3]'
          when 'a' then '[a@]' when 's' then '[s$]' else letter end, '[^[:alnum:]]*' order by n)
          from regexp_split_to_table(w.compact, '') with ordinality letters(letter,n)) ||
        '($|[^a-zà-öø-ɏḀ-ỿ])'
      )
      when profile_name then true
      -- In sentences a separator keeps neighbouring Chinese phrases apart.
      -- Individual spaces and symbols can still appear within a blocked word.
      else regexp_replace(m.substitutions, '[.]{2,}|[.][[:blank:]]+', '。', 'g')
        ~ array_to_string(regexp_split_to_array(w.compact, ''),
          E'[^[:alnum:],;:!?。！？、…\r\n\u2028\u2029]*')
    end
  );
$$;

revoke all on function private.text_allowed(text,boolean) from public, anon, authenticated, service_role;

create or replace function private.text_allowed(input text) returns boolean
language sql stable set search_path = '' as $$
  select private.text_allowed(input, false);
$$;

create function private.check_profile_name() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (tg_op = 'INSERT' or new.name is distinct from old.name) and not private.text_allowed(new.name, true) then
    raise exception 'blocked_words';
  end if;
  return null;
end $$;

revoke all on function private.check_profile_name() from public, anon, authenticated, service_role;

-- An upsert that saves another field reaches UPDATE, even when its INSERT
-- values include an existing name. Only check the operation that took place.
create trigger check_profile_name after insert or update of name on public.profiles
for each row execute function private.check_profile_name();
