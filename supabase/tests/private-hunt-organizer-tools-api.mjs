import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';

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
const sql = (statement) => execFileSync('docker', ['exec', 'supabase_db_time-capsule', 'psql',
  '-U', 'postgres', '-d', 'postgres', '-At', '-v', 'ON_ERROR_STOP=1', '-c', statement], { encoding: 'utf8' }).trim();

async function signIn(name) {
  const email = `d1-jwt-${randomUUID()}@example.invalid`;
  const password = randomUUID();
  const { user } = ok(await admin.auth.admin.createUser({ email, password, email_confirm: true }));
  accounts.push(user.id);
  const api = client(ANON_KEY);
  assert(ok(await api.auth.signInWithPassword({ email, password })).session.access_token);
  ok(await api.from('profiles').upsert({ id: user.id, name }));
  return { api, id: user.id };
}

let hunt;
try {
  const owner = await signIn('D1 owner');
  const coAdmin = await signIn('D1 co-admin');
  const nonFriend = await signIn('D1 non-friend');
  const stranger = await signIn('D1 stranger');
  sql(`update public.profiles set can_create_hunts = true where id = '${owner.id}';
    insert into public.friendships (user_id, friend_id) values ('${owner.id}', '${coAdmin.id}')`);

  const draft = {
    name: 'D1 local real JWT', guide_mode: 'fixed', guide_lat: 25, guide_lng: 121,
    route_mode: 'any', leaderboard_visible: false, time_limit_min: 30,
    starts_at: new Date(Date.now() - 60_000).toISOString(), ends_at: new Date(Date.now() + 3_600_000).toISOString(),
  };
  hunt = (await rpc(owner.api, 'private_hunt_create', { p_draft: draft })).id;
  const h = { p_hunt: hunt };
  const place = { p_lat: 25, p_lng: 121, p_accuracy: 10 };
  const first = { type: 'arrive', name: 'First', ordinal: 1, points: 11, location_lat: 25, location_lng: 121, arrive_check: 'gps_qr' };
  const second = { ...first, name: 'Second', ordinal: 2, points: 13, arrive_check: 'gps' };
  for (const quest of [first, second]) await rpc(owner.api, 'private_hunt_quest_save', { ...h, p_quest: quest });
  const { quests } = await rpc(owner.api, 'private_hunt_edit_state', h);
  assert.equal((await rpc(owner.api, 'private_hunt_organized'))[0].role, 'owner');
  await refuses(owner.api, 'private_hunt_admin_add', { ...h, p_user: nonFriend.id }, 'not_friend');
  await rpc(owner.api, 'private_hunt_admin_add', { ...h, p_user: coAdmin.id });
  assert.equal((await rpc(owner.api, 'private_hunt_admins', h))[0].user, coAdmin.id);
  assert.equal((await rpc(coAdmin.api, 'private_hunt_organized'))[0].role, 'co_admin');
  assert.equal((await rpc(coAdmin.api, 'private_hunt_edit_state', h)).role, 'co_admin');
  assert.equal((await rpc(coAdmin.api, 'private_hunt_edit_state', h)).quests[0].qr_token, quests[0].qr_token);
  await refuses(coAdmin.api, 'private_hunt_create', { p_draft: draft }, 'not allowed to create hunts');
  await refuses(coAdmin.api, 'private_hunt_delete', h, 'not allowed');
  await refuses(coAdmin.api, 'private_hunt_admin_remove', { ...h, p_user: coAdmin.id }, 'not allowed');
  await refuses(stranger.api, 'private_hunt_review', h, 'not allowed');
  await refuses(stranger.api, 'private_hunt_reset', h, 'not allowed');

  await rpc(coAdmin.api, 'private_hunt_update', { ...h, p_draft: { ...draft, name: 'Co-admin edit' } });
  const code = (await rpc(coAdmin.api, 'private_hunt_publish', h)).join_code;
  for (const player of [nonFriend, stranger]) {
    assert.equal((await rpc(player.api, 'private_hunt_join_code', { p_code: code })).started_at, null);
  }
  assert.equal((await rpc(coAdmin.api, 'private_hunt_review', h)).stats.joined, 2);
  assert.equal((await rpc(coAdmin.api, 'private_hunt_edit_state', h)).locked, false);
  await refuses(coAdmin.api, 'private_hunt_reorder', { ...h, p_order: [quests[0].id, quests[0].id] }, 'bad_order');
  const order = [quests[1].id, quests[0].id];
  await rpc(coAdmin.api, 'private_hunt_reorder', { ...h, p_order: order });
  assert.deepEqual((await rpc(owner.api, 'private_hunt_edit_state', h)).quests.map((q) => q.id), order);
  for (const player of [nonFriend, stranger]) await rpc(player.api, 'private_hunt_start', { ...h, ...place });
  await refuses(coAdmin.api, 'private_hunt_reorder', { ...h, p_order: order }, 'hunt_locked');
  assert.deepEqual(await rpc(coAdmin.api, 'private_hunt_reset', { ...h, p_user: stranger.id }), { reset: 1, locked: true });
  assert.deepEqual(await rpc(coAdmin.api, 'private_hunt_reset', h), { reset: 2, locked: false });
  await rpc(coAdmin.api, 'private_hunt_update', { ...h, p_draft: { ...draft, time_limit_min: 45 } });
  assert((await rpc(nonFriend.api, 'private_hunt_start', { ...h, ...place })).started_at);
  assert.equal((await rpc(owner.api, 'private_hunt_edit_state', h)).locked, true);

  // The previous client can still complete a GPS and QR quest and collect once.
  for (const quest of quests) await rpc(nonFriend.api, 'private_hunt_quest_complete', {
    p_quest: quest.id, ...place, p_answer: null, p_qr: quest.qr_token ?? null,
  });
  const collected = await rpc(nonFriend.api, 'private_hunt_collect_reward', { ...h, ...place });
  assert.equal(collected.points, 24);
  assert(collected.reward_collected_at);
  await rpc(owner.api, 'private_hunt_reset', { ...h, p_user: nonFriend.id });
  assert((await rpc(nonFriend.api, 'my_passport')).some((stamp) => stamp.place === hunt));
  const restarted = await rpc(nonFriend.api, 'private_hunt_start', { ...h, ...place });
  assert(restarted.started_at);
  assert.equal(restarted.reward_collected_at, null);

  await rpc(owner.api, 'private_hunt_admin_remove', { ...h, p_user: coAdmin.id });
  assert.deepEqual(await rpc(coAdmin.api, 'private_hunt_organized'), []);
  await refuses(coAdmin.api, 'private_hunt_edit_state', h, 'not allowed');
  await rpc(owner.api, 'private_hunt_delete', h);
  console.log('D1 owner, co-admin, non-friend, stranger and previous-client JWT checks passed.');
} finally {
  for (const id of accounts) ok(await admin.auth.admin.deleteUser(id));
  const ids = accounts.map((id) => `'${id}'`).join(',');
  if (accounts.length) {
    assert.equal(sql(`select count(*) from auth.users where id in (${ids})`), '0');
    assert.equal(sql(`select count(*) from public.profiles where id in (${ids})`), '0');
    if (hunt) assert.equal(sql(`select count(*) from public.hunts where id = '${hunt}'`), '0');
  }
}
