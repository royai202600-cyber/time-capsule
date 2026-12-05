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
const accounts = [];
const ok = ({ data, error }) => {
  assert.ifError(error);
  return data;
};
const rpc = async (user, name, args) => ok(await user.rpc(name, args));
const refuses = async (user, name, args, message) => assert.equal((await user.rpc(name, args)).error?.message, message);
const sql = (statement) => execFileSync('docker', ['exec', 'supabase_db_time-capsule', 'psql', '-U', 'supabase_admin',
  '-d', 'postgres', '-At', '-v', 'ON_ERROR_STOP=1', '-c', statement], { encoding: 'utf8' }).trim();

async function signIn(name) {
  const email = `d2-jwt-${randomUUID()}@example.invalid`;
  const password = randomUUID();
  const { user } = ok(await admin.auth.admin.createUser({ email, password, email_confirm: true }));
  accounts.push(user.id);
  const connection = client(ANON_KEY);
  assert(ok(await connection.auth.signInWithPassword({ email, password })).session.access_token);
  ok(await connection.from('profiles').upsert({ id: user.id, name }));
  return { api: connection, id: user.id };
}

let privateHunt;
let cityHunt;
let capsule;
try {
  const owner = await signIn('D2 organizer');
  const player = await signIn('D2 player');
  const outsider = await signIn('D2 outsider');
  const { id: landmark, lat, lng } = JSON.parse(sql(`select jsonb_build_object('id',id,'lat',lat,'lng',lng)
    from public.public_capsule_spots where place='taipei101' and kind='landmark'`));
  const at = { lat, lng, accuracy: 10 };
  const gps = { p_lat: lat, p_lng: lng, p_accuracy: 10 };
  const where = { location_lat: lat, location_lng: lng, name: 'Dungeon JWT stop' };
  sql(`update public.profiles set can_create_hunts = true where id = '${owner.id}';
    insert into private.admin_members(user_id,role) values ('${owner.id}','admin'),('${player.id}','viewer');
    insert into public.friendships(user_id,friend_id) values ('${owner.id}','${player.id}'),('${player.id}','${owner.id}')`);

  privateHunt = (await rpc(owner.api, 'private_hunt_create', { p_draft: {
    name: 'Dungeon JWT private', guide_mode: 'fixed', guide_lat: lat, guide_lng: lng, route_mode: 'ordered',
    leaderboard_visible: false, time_limit_min: 30, starts_at: new Date(Date.now() - 60_000).toISOString(),
    ends_at: new Date(Date.now() + 3_600_000).toISOString(),
  } })).id;
  const privateArgs = { p_hunt: privateHunt };
  for (const [i, type] of ['arrive', 'catch'].entries()) {
    await rpc(owner.api, 'private_hunt_quest_save', {
      ...privateArgs, p_quest: { ...where, type, ordinal: i + 1, points: 11 + i * 8 },
    });
  }
  const { join_code } = await rpc(owner.api, 'private_hunt_publish', privateArgs);
  const joined = await rpc(player.api, 'private_hunt_join_code', { p_code: join_code });
  const [privateArrive, privateCatch] = joined.quests;
  await rpc(player.api, 'private_hunt_start', { ...privateArgs, ...gps });
  await rpc(player.api, 'private_hunt_quest_complete', { p_quest: privateArrive.id, ...gps, p_answer: null, p_qr: null });

  capsule = await rpc(owner.api, 'send_capsule', {
    p_recipient: player.id, p_vessel: 'dome', p_message: 'Dungeon JWT letter', p_hint: '',
    p_open_at: new Date(Date.now() + 3_600_000).toISOString(),
    p_route: [{ ...where, type: 'arrive' }, { ...where, type: 'catch', catch_count: 3 }],
  });
  const [routeArrive, routeCatch] = await rpc(player.api, 'route_progress', { p_capsule: capsule });
  await rpc(player.api, 'route_attempt', { p_capsule: capsule, p_payload: { ...at, quest_id: routeArrive.quest_id } });

  cityHunt = (await rpc(owner.api, 'admin_city_hunt_save', {
    p_id: null, p_region: 'taipei',
    p_hunt: { name_en: 'Dungeon JWT city', name_zh: '地城測試', landmark_id: landmark,
      starts_at: new Date(Date.now() - 60_000).toISOString(), ends_at: new Date(Date.now() + 3_600_000).toISOString() },
    p_quests: [
      { ...at, type: 'arrive', name_zh: '抵達', name_en: 'Arrive', points: 11 },
      { ...at, type: 'catch', name_zh: '地城', name_en: 'Dungeon', points: 23 },
      { type: 'landmark' },
    ],
  })).id;
  await rpc(owner.api, 'admin_city_hunt_set_status', { p_id: cityHunt, p_status: 'staff' });
  await rpc(player.api, 'city_hunt_join', { p_hunt: cityHunt });
  await rpc(player.api, 'city_hunt_check_in', { p_hunt: cityHunt, ...gps });
  const [cityArrive, cityCatch] = await rpc(player.api, 'city_hunt_quests', { hunt_id: cityHunt });
  await rpc(player.api, 'city_hunt_quest_attempt', { payload: { ...at, quest_id: cityArrive.quest_id } });
  await rpc(player.api, 'game_state');
  sql(`update public.player_game set wax_balls=0,gold_balls=0 where user_id='${player.id}'`);
  const balance = () => sql(`select jsonb_build_array(g.wax_balls,g.gold_balls) from public.player_game g where user_id='${player.id}'`);
  const before = balance();
  const targets = [
    { context: 'private_hunt', quest_id: privateCatch.id, points: 19 },
    { context: 'route', quest_id: routeCatch.quest_id, capsule_id: capsule, points: 0 },
    { context: 'city_hunt', quest_id: cityCatch.quest_id, points: 23 },
  ];
  await refuses(player.api, 'private_hunt_quest_attempt', { payload: { ...at, quest_id: privateCatch.id } }, 'bad_rule');
  await refuses(player.api, 'route_attempt', { p_capsule: capsule, p_payload: { ...at, quest_id: routeCatch.quest_id } }, 'bad_rule');
  await refuses(player.api, 'city_hunt_quest_attempt', { payload: { ...at, quest_id: cityCatch.quest_id } }, 'bad_rule');

  async function start(target) {
    const { points, ...payload } = target;
    return rpc(player.api, 'quest_dungeon_start', { payload: { ...at, ...payload } });
  }
  const finishes = (attempt, won) => ({ payload: { ...at, attempt_id: attempt.attempt_id, won } });
  const attempts = [];
  for (const target of targets) {
    const { points, ...request } = target;
    await refuses(outsider.api, 'quest_dungeon_start', { payload: { ...at, ...request } }, 'not_joined');
    await refuses(player.api, 'quest_dungeon_start', { payload: { ...at, ...request, accuracy: 201 } }, 'too_far');
    const attempt = await start(target);
    await refuses(player.api, 'quest_dungeon_finish', finishes(attempt, true), 'too_fast');
    assert.deepEqual(await start(target), attempt);
    attempts.push(attempt);
  }
  const waitFor = (runs) => sleep(Math.max(...runs.map((a) => a.min_seconds)) * 1_000 + 100);
  await waitFor(attempts);
  for (const attempt of attempts) {
    await refuses(player.api, 'quest_dungeon_finish',
      { payload: { ...finishes(attempt, true).payload, accuracy: 201 } }, 'too_far');
    assert.deepEqual(await rpc(player.api, 'quest_dungeon_finish', finishes(attempt, false)), { ok: false, done: false, points: 0 });
    await refuses(player.api, 'quest_dungeon_finish', finishes(attempt, true), 'already_done');
  }
  const retries = await Promise.all(targets.map(start));
  await waitFor(retries);
  for (const [i, target] of targets.entries()) {
    assert.notEqual(retries[i].attempt_id, attempts[i].attempt_id);
    // Two in-flight submissions still award one completion.
    const responses = await Promise.all([1, 2].map(() => player.api.rpc('quest_dungeon_finish', finishes(retries[i], true))));
    assert.deepEqual(responses.filter((r) => !r.error).map((r) => r.data), [{ ok: true, done: true, points: target.points }]);
    assert.equal(responses.find((r) => r.error)?.error.message, 'already_done');
    const { points, ...request } = target;
    await refuses(player.api, 'quest_dungeon_start', { payload: { ...at, ...request } }, 'already_done');
  }
  assert.equal(balance(), before);
  assert.equal(sql(`select count(*) from private.quest_spawns where user_id = '${player.id}'`), '0');
  assert.equal((await rpc(player.api, 'private_hunt_joined')).find((hunt) => hunt.id === privateHunt).points, 30);
  assert((await rpc(player.api, 'route_progress', { p_capsule: capsule })).every((quest) => quest.done));
  assert((await rpc(player.api, 'city_hunt_quests', { hunt_id: cityHunt }))[1].done);
  console.log('Real-JWT dungeon runs passed in private hunts, routes and City Hunts with zero balls.');
} finally {
  if (cityHunt) sql(`delete from public.hunts where id='${cityHunt}'`);
  if (privateHunt) sql(`delete from public.hunts where id='${privateHunt}'`);
  if (capsule) sql(`delete from public.capsules where id='${capsule}'`);
  if (accounts.length) {
    const ids = accounts.map((id) => `'${id}'`).join(',');
    sql(`delete from private.admin_members where user_id in (${ids})`);
    for (const user of accounts) ok(await admin.auth.admin.deleteUser(user));
    assert.equal(sql(`select count(*) from auth.users where id in (${ids})`), '0');
    assert.equal(sql(`select count(*) from private.quest_dungeon_attempts where user_id in (${ids})`), '0');
  }
}
