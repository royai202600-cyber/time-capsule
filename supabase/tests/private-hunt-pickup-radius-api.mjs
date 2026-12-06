import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { setTimeout as sleep } from 'node:timers/promises';

const require = createRequire(new URL('../../mobile/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');
const { API_URL, ANON_KEY, SERVICE_ROLE_KEY } = process.env;
assert.equal(new URL(API_URL).origin, 'http://127.0.0.1:54321', 'local Supabase only');

const client = (key) => createClient(API_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
const admin = client(SERVICE_ROLE_KEY);
const tag = randomUUID().slice(0, 8);
const accounts = [];
const hunts = [];
const ok = ({ data, error }) => {
  assert.ifError(error);
  return data;
};
const rpc = async (user, name, args) => ok(await user.rpc(name, args));
const refuses = async (user, name, args, message, code = 'P0001') => {
  const { error } = await user.rpc(name, args);
  assert.equal(error?.message, message, name);
  assert.equal(error?.code, code, name);
};
const sql = (statement) => execFileSync('docker', [
  'exec', 'supabase_db_time-capsule', 'psql', '-U', 'supabase_admin', '-d', 'postgres',
  '-qAt', '-v', 'ON_ERROR_STOP=1', '-c', statement,
], { encoding: 'utf8' }).trim();
const literals = (ids) => ids.length ? ids.map((id) => `'${id}'`).join(',') : 'null';

async function signIn(name) {
  const email = `pickup-jwt-${tag}-${randomUUID()}@example.invalid`;
  const password = randomUUID();
  const { user } = ok(await admin.auth.admin.createUser({ email, password, email_confirm: true }));
  accounts.push(user.id);
  const api = client(ANON_KEY);
  assert(ok(await api.auth.signInWithPassword({ email, password })).session.access_token);
  ok(await api.from('profiles').upsert({ id: user.id, name }));
  return { api, id: user.id };
}

try {
  const owner = await signIn('Pickup organizer');
  const player = await signIn('Pickup player');
  const { id: landmark, lat, lng } = JSON.parse(sql(`select jsonb_build_object('id',id,'lat',lat,'lng',lng)
    from public.public_capsule_spots where place='taipei101' and kind='landmark'`));
  const at = (metres) => ({ lat: lat + metres / 111195, lng, accuracy: 10 });
  const gps = (metres) => ({ p_lat: at(metres).lat, p_lng: lng, p_accuracy: 10 });
  const draft = {
    name: `Pickup JWT ${tag}`, guide_mode: 'fixed', guide_lat: lat, guide_lng: lng, route_mode: 'any',
    leaderboard_visible: false, time_limit_min: 30,
    starts_at: new Date(Date.now() - 60_000).toISOString(), ends_at: new Date(Date.now() + 3_600_000).toISOString(),
  };
  const where = { location_lat: lat, location_lng: lng, name: 'Pickup JWT stop', points: 11 };
  sql(`update public.profiles set can_create_hunts=true where id='${owner.id}';
    insert into private.admin_members(user_id,role) values ('${owner.id}','admin'),('${player.id}','viewer');`);

  for (const invalid of [15, 31, 105]) {
    await refuses(owner.api, 'private_hunt_create', { p_draft: { ...draft, pickup_radius_m: invalid } }, 'bad_pickup_radius');
  }
  const small = (await rpc(owner.api, 'private_hunt_create', { p_draft: { ...draft, pickup_radius_m: 35 } })).id;
  hunts.push(small);
  const h = { p_hunt: small };
  const state = () => rpc(owner.api, 'private_hunt_edit_state', h);
  const edit = (patch) => ({ ...h, p_draft: { ...draft, ...patch } });
  await rpc(owner.api, 'private_hunt_update', edit({ pickup_radius_m: 30 }));
  await rpc(owner.api, 'private_hunt_update', edit({ description: 'Saved by an old client' }));
  assert.equal((await state()).draft.pickup_radius_m, 30);
  assert.equal((await state()).locked, false);
  await refuses(owner.api, 'private_hunt_update', edit({ pickup_radius_m: 101 }), 'bad_pickup_radius');
  for (const [i, type] of ['arrive', 'arrive', 'catch'].entries()) {
    await rpc(owner.api, 'private_hunt_quest_save', { ...h, p_quest: { ...where, type, ordinal: i + 1 } });
  }
  const { join_code } = await rpc(owner.api, 'private_hunt_publish', h);
  const joined = await rpc(player.api, 'private_hunt_join_code', { p_code: join_code });
  assert.equal(joined.pickup_radius_m, 30);
  const [arrive, shared, dungeon] = joined.quests;
  const afterJoin = await state();
  assert.equal(afterJoin.locked, false);
  assert.equal(Object.hasOwn(afterJoin, 'pickup_radius_locked'), false);
  await rpc(owner.api, 'private_hunt_update', edit({ pickup_radius_m: 35 }));
  assert.equal((await state()).draft.pickup_radius_m, 35);
  await rpc(owner.api, 'private_hunt_update', edit({ pickup_radius_m: 30 }));

  await refuses(player.api, 'private_hunt_start', { ...h, ...gps(40) }, 'too_far');
  assert((await rpc(player.api, 'private_hunt_start', { ...h, ...gps(25) })).started_at);
  assert.equal((await state()).locked, true);
  await rpc(owner.api, 'private_hunt_update', edit({ pickup_radius_m: 30, description: 'Saved after starting' }));
  assert.equal((await state()).draft.description, 'Saved after starting');
  await refuses(owner.api, 'private_hunt_update', edit({ pickup_radius_m: 35 }), 'hunt_locked', 'PT409');
  const complete = (quest, metres) => ({ p_quest: quest.id, ...gps(metres), p_answer: null, p_qr: null });
  await refuses(player.api, 'private_hunt_quest_complete', complete(arrive, 40), 'too_far');
  assert.equal((await rpc(player.api, 'private_hunt_quest_complete', complete(arrive, 25))).points_gained, 11);
  const sharedAt = (metres) => ({ payload: { quest_id: shared.id, ...at(metres) } });
  await refuses(player.api, 'private_hunt_quest_attempt', sharedAt(40), 'too_far');
  assert.equal((await rpc(player.api, 'private_hunt_quest_attempt', sharedAt(25))).done, true);
  const dungeonAt = (metres) => ({ payload: { context: 'private_hunt', quest_id: dungeon.id, ...at(metres) } });
  await refuses(player.api, 'quest_dungeon_start', dungeonAt(40), 'too_far');
  const attempt = await rpc(player.api, 'quest_dungeon_start', dungeonAt(25));
  const finish = (metres) => ({ payload: { attempt_id: attempt.attempt_id, won: true, ...at(metres) } });
  await sleep(attempt.min_seconds * 1000 + 100);
  await refuses(player.api, 'quest_dungeon_finish', finish(40), 'too_far');
  assert.equal((await rpc(player.api, 'quest_dungeon_finish', finish(25))).done, true);
  await refuses(player.api, 'private_hunt_collect_reward', { ...h, ...gps(40) }, 'too_far');
  assert((await rpc(player.api, 'private_hunt_collect_reward', { ...h, ...gps(25) })).reward_collected_at);
  assert.equal((await rpc(owner.api, 'private_hunt_reset', h)).locked, false);
  assert.equal(sql(`select count(*) from public.private_hunt_members where hunt_id='${small}' and user_id='${player.id}'`), '1');
  await rpc(owner.api, 'private_hunt_update', edit({ pickup_radius_m: 40 }));
  assert.equal((await state()).draft.pickup_radius_m, 40);

  const standard = (await rpc(owner.api, 'private_hunt_create', { p_draft: draft })).id;
  hunts.push(standard);
  const standardHunt = { p_hunt: standard };
  assert.equal(sql(`select pickup_radius_m from public.hunts where id='${standard}'`), '100');
  await rpc(owner.api, 'private_hunt_quest_save', { ...standardHunt, p_quest: { ...where, type: 'arrive', ordinal: 1 } });
  const standardCode = (await rpc(owner.api, 'private_hunt_publish', standardHunt)).join_code;
  const standardJoin = await rpc(player.api, 'private_hunt_join_code', { p_code: standardCode });
  assert.equal(standardJoin.pickup_radius_m, 100);
  await rpc(player.api, 'private_hunt_start', { ...standardHunt, ...gps(90) });
  assert.equal((await rpc(player.api, 'private_hunt_quest_complete', complete(standardJoin.quests[0], 90))).points_gained, 11);

  const city = (await rpc(owner.api, 'admin_city_hunt_save', {
    p_id: null, p_region: 'taipei',
    p_hunt: { name_en: `Pickup JWT city ${tag}`, name_zh: '驗證步行範圍', landmark_id: landmark,
      starts_at: draft.starts_at, ends_at: draft.ends_at },
    p_quests: [{ ...at(0), type: 'arrive', name_zh: '抵達', name_en: 'Arrive', points: 13 }, { type: 'landmark' }],
  })).id;
  hunts.push(city);
  assert.equal(sql(`select pickup_radius_m is null from public.hunts where id='${city}'`), 't');
  await rpc(owner.api, 'admin_city_hunt_set_status', { p_id: city, p_status: 'staff' });
  await rpc(player.api, 'city_hunt_join', { p_hunt: city });
  await rpc(player.api, 'city_hunt_check_in', { p_hunt: city, ...gps(0) });
  const [cityArrive] = await rpc(player.api, 'city_hunt_quests', { hunt_id: city });
  const result = await rpc(player.api, 'city_hunt_quest_attempt', { payload: { quest_id: cityArrive.quest_id, ...at(90) } });
  assert.equal(result.points, 13);
  assert.equal(result.done, true);
  console.log('Real-JWT checks passed at 25/40 m on the 30 m hunt, including guide, shared quest, and dungeon start and finish. Both defaults passed at 90 m. Joining allowed edits, the first start locked the radius, and Reset all unlocked it.');
} finally {
  const ids = literals(accounts);
  const huntIds = literals(hunts);
  const rules = JSON.parse(sql(`select coalesce(jsonb_agg(id),'[]') from (
    select rule_id id from public.private_hunt_quests where hunt_id in (${huntIds}) and rule_id is not null
    union
    select quest_id from private.city_hunt_located_quests where hunt_id in (${huntIds})
  ) rules`));
  const quests = JSON.parse(sql(`select coalesce(jsonb_agg(id),'[]') from public.private_hunt_quests where hunt_id in (${huntIds})`));
  sql(`begin;
    delete from private.admin_members where user_id in (${ids});
    alter table private.admin_actions disable trigger admin_audit_append_only;
    delete from private.admin_actions where actor in (${ids}) and target_id in (${huntIds});
    alter table private.admin_actions enable trigger admin_audit_append_only;
    delete from public.hunts where id in (${huntIds});
    delete from private.quest_rules where id in (${literals(rules)});
    commit;`);
  for (const id of accounts) ok(await admin.auth.admin.deleteUser(id));
  const authAudit = `payload->>'actor_id' in (${ids}) or payload #>> '{traits,user_id}' in (${ids})
    or payload::text like '%pickup-jwt-${tag}-%'`;
  sql(`delete from auth.audit_log_entries where ${authAudit}`);
  const refs = literals([...accounts, ...hunts, ...rules, ...quests]);
  const audit = sql(`begin;
    create temp table pickup_fixture_counts(amount bigint) on commit drop;
    do $$
    declare c record; matches bigint;
    begin
      for c in select x.table_schema,x.table_name,x.column_name from information_schema.columns x
        join information_schema.tables t using(table_catalog,table_schema,table_name)
        where t.table_type='BASE TABLE' and x.table_schema in ('auth','public','private','storage')
          and x.data_type in ('uuid','text','character varying')
          and x.column_name in ('id','hunt_id','quest_id','rule_id','target_id','target_user_id','owner_id',
            'user_id','author_id','actor','actor_id','recipient','recipient_id','sender','added_by','granted_by',
            'profile','owner','user','inviter','invitee','created_by','player_id','reporter','friend_id','requester','capsule_id','place')
      loop
        execute format('select count(*) from %I.%I where %I::text = any($1)',c.table_schema,c.table_name,c.column_name)
          into matches using array[${refs}]::text[];
        insert into pickup_fixture_counts values(matches);
      end loop;
    end $$;
    select jsonb_build_object('checks',count(*),'references',coalesce(sum(amount),0),
      'emails',(select count(*) from auth.users where email like 'pickup-jwt-${tag}-%'),
      'auth_audit',(select count(*) from auth.audit_log_entries where ${authAudit})) from pickup_fixture_counts;
    commit;`);
  const cleanup = JSON.parse(audit);
  assert.equal(cleanup.references, 0);
  assert.equal(cleanup.emails, 0);
  assert.equal(cleanup.auth_audit, 0);
  console.log(`Removed local pickup fixtures with zero remaining rows across ${cleanup.checks} reference checks.`);
}
