// Run on an isolated copy of the local Time Capsule database with the held
// migration loaded. Discard the copy when done.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const { ANON_KEY: anon, SERVICE_ROLE_KEY: service } = process.env;
assert(anon && service, 'Supply the local Supabase keys from supabase status');
const base = 'http://127.0.0.1:54321';
const sql = input => execFileSync('docker', [
  'exec', '-i', 'supabase_db_time-capsule', 'psql', '-U', 'postgres', '-qAt', '-v', 'ON_ERROR_STOP=1',
], { input, encoding: 'utf8' }).trim();
assert.equal(sql("select exists(select from pg_database where datname='awo_preserved_postgres') and to_regprocedure('public.my_test_walk()') is not null"), 't',
  'Use the isolated candidate database');

const prefix = 'awo-jwt-' + randomUUID();
const quote = value => "'" + value.replaceAll("'", "''") + "'";

async function request(path, body, { key = anon, jwt = key, method = 'POST' } = {}) {
  const res = await fetch(base + path, {
    method, headers: { apikey: key, Authorization: 'Bearer ' + jwt, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(15000),
  });
  const raw = await res.text();
  const data = raw ? JSON.parse(raw) : undefined;
  if (!res.ok) throw new Error(data?.message ?? data?.msg ?? raw);
  return data;
}

async function person(role) {
  const email = prefix + '-' + role + '@example.invalid';
  const password = randomUUID();
  const { id } = await request('/auth/v1/admin/users', { email, password, email_confirm: true }, { key: service });
  const { access_token: jwt } = await request('/auth/v1/token?grant_type=password', { email, password });
  sql(`insert into public.profiles(id,name) values(${quote(id)},${quote(role)}) on conflict do nothing;`);
  if (role !== 'player') {
    sql(`insert into private.admin_members(user_id,role) values(${quote(id)},${quote(role)});`);
  }
  return { id, jwt, email };
}

const rpc = (who, name, body) => request('/rest/v1/rpc/' + name, body, { jwt: who.jwt });
const [owner, admin, moderator, player] = await Promise.all(
  ['owner', 'admin', 'moderator', 'player'].map(person));
const myWalk = who => rpc(who, 'my_test_walk', {});
const grantWalk = p_on => rpc(owner, 'admin_member_set_test_walk', { p_user: admin.id, p_on });
const latest = async action => (await rpc(owner, 'admin_activity', { p_limit: 30, p_before: null }))
  .find(row => row.action === action);
const undo = action => rpc(owner, 'admin_undo', { p_action_id: action.id });
const organizers = () => rpc(owner, 'admin_organizers_list', {});
const add = p_email => rpc(owner, 'admin_organizer_add', { p_email });
const remove = p_user => rpc(owner, 'admin_organizer_remove', { p_user });

assert.equal(await myWalk(owner), true);
for (const who of [admin, moderator, player]) {
  assert.equal(await myWalk(who), false);
  await assert.rejects(rpc(who, 'admin_member_set_test_walk', { p_user: admin.id, p_on: true }), /forbidden/);
  await assert.rejects(rpc(who, 'admin_organizers_list', {}), /forbidden/);
  await assert.rejects(rpc(who, 'admin_organizer_add', { p_email: player.email }), /forbidden/);
  await assert.rejects(rpc(who, 'admin_organizer_remove', { p_user: player.id }), /forbidden/);
}
await assert.rejects(rpc({ jwt: anon }, 'my_test_walk', {}), /permission denied/);

const post = JSON.parse(sql(`select jsonb_build_object('id',id,'lat',lat,'lng',lng)
  from public.public_capsule_spots where status='live' and kind='common' and game_enabled
    and hidden_at is null and city_en='Taipei' order by id limit 1;`));
const farAway = { p_lat: 0, p_lng: 0, p_accuracy: 8 };
const atPost = { p_lat: post.lat, p_lng: post.lng, p_accuracy: 8 };
await rpc(admin, 'game_nearby', farAway);
await assert.rejects(rpc(admin, 'waypost_spin', { p_id: post.id, ...atPost }), /too_fast/);
await grantWalk(true);
assert.equal(await myWalk(admin), true);
assert.equal((await rpc(owner, 'admin_members_list', {})).find(row => row.id === admin.id).test_walk, true);
const spin = await rpc(admin, 'waypost_spin', { p_id: post.id, ...atPost });
assert.equal(typeof spin[0].wax_awarded, 'number');
await undo(await latest('member.test_walk'));
assert.equal(await myWalk(admin), false);
await assert.rejects(rpc(admin, 'game_nearby', farAway), /too_fast/);
await grantWalk(true);
await rpc(owner, 'admin_member_set_role', { p_user: admin.id, p_role: 'viewer' });
assert.equal(await myWalk(admin), false);
await rpc(owner, 'admin_member_set_role', { p_user: admin.id, p_role: 'admin' });
assert.equal(await myWalk(admin), false);
await grantWalk(true);
await rpc(owner, 'admin_member_remove', { p_user: admin.id });
assert.equal(await myWalk(admin), false);

await assert.rejects(add(prefix + '@example.invalid'), /not_found/);
await assert.rejects(remove(player.id), /not_found/);
await add(player.email);
await assert.rejects(add(player.email), /already_organizer/);
await undo(await latest('organizer.add'));
assert(!(await organizers()).some(row => row.id === player.id));
await add(player.email);

const draft = {
  name: 'Organizer JWT test', route_mode: 'ordered', leaderboard_visible: true, guide_mode: 'near',
  starts_at: new Date(Date.now() - 3600000).toISOString(), ends_at: new Date(Date.now() + 3600000).toISOString(),
  time_limit_min: 60,
};
const { id: hunt } = await rpc(player, 'private_hunt_create', { p_draft: draft });
const before = (await organizers()).find(row => row.id === player.id);
assert.equal(before.hunts, 1);
assert.equal(before.added_by, 'owner');
assert(before.added_at);
await remove(player.id);
await assert.rejects(rpc(player, 'private_hunt_create', { p_draft: draft }), /not allowed to create hunts/);
await rpc(player, 'private_hunt_update', { p_hunt: hunt, p_draft: { ...draft, name: 'Edited after revoke' } });
assert.equal((await rpc(player, 'private_hunt_edit_state', { p_hunt: hunt })).draft.name, 'Edited after revoke');
await undo(await latest('organizer.remove'));
assert.deepEqual((await organizers()).find(row => row.id === player.id), before);
console.log('Admin controls real-JWT assertions passed');
