// Use the local Time Capsule stack with the held migration loaded into an
// isolated copy of its database. The copy is discarded after these checks.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

const { ANON_KEY: anon, SERVICE_ROLE_KEY: service } = process.env;
assert(anon && service, 'Supply the two local Supabase keys from supabase status');
const base = 'http://127.0.0.1:54321';
const sql = input => execFileSync('docker', [
  'exec', '-i', 'supabase_db_time-capsule', 'psql', '-U', 'postgres', '-qAt', '-v', 'ON_ERROR_STOP=1',
], { input, encoding: 'utf8' }).trim();
assert.equal(sql("select exists(select from pg_database where datname='r3_preserved_postgres') and to_regprocedure('public.admin_city_hunt(text)') is not null"), 't',
  'Load the held migration into the isolated Time Capsule database first');

const prefix = 'r3-jwt-' + randomUUID();
const quote = s => "'" + String(s).replaceAll("'", "''") + "'";

async function request(path, body, { key = anon, jwt = key, method = 'POST' } = {}) {
  const response = await fetch(base + path, {
    method, headers: { apikey: key, Authorization: 'Bearer ' + jwt, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(15000),
  });
  const raw = await response.text();
  const data = raw ? JSON.parse(raw) : undefined;
  if (!response.ok) throw new Error(data?.message ?? data?.msg ?? raw);
  return data;
}

async function person(role) {
  const email = prefix + '-' + role + '@example.invalid';
  const password = randomUUID();
  const { id } = await request('/auth/v1/admin/users', { email, password, email_confirm: true }, { key: service });
  const { access_token: jwt } = await request('/auth/v1/token?grant_type=password', { email, password });
  sql(`insert into public.profiles(id,name) values (${quote(id)},'R3 JWT Test') on conflict do nothing;`);
  if (role !== 'player') {
    sql(`insert into private.admin_members(user_id,role) values (${quote(id)},${quote(role)});`);
  }
  return jwt;
}

const rpc = (jwt, name, body) => request('/rest/v1/rpc/' + name, body, { jwt });
const [admin, viewer, player] = await Promise.all([person('admin'), person('viewer'), person('player')]);
const pin = JSON.parse(sql(`select jsonb_build_object('id',l.id,'lat',l.lat,'lng',l.lng)
  from public.hunts h join public.public_capsule_spots l on l.id=h.landmark where h.id='xinyi-2026-11';`));
const hunt = { name_en: prefix, landmark_id: pin.id };
const quests = [
  { type: 'arrive', lat: pin.lat, lng: pin.lng, name_zh: '測試', name_en: 'First' },
  { type: 'landmark' },
];
const save = (jwt, p_id, p_hunt, p_quests) =>
  rpc(jwt, 'admin_city_hunt_save', { p_id, p_region: 'taipei', p_hunt, p_quests });
const detail = (jwt, p_id) => rpc(jwt, 'admin_city_hunt', { p_id });
const status = (jwt, p_id, p_status) => rpc(jwt, 'admin_city_hunt_set_status', { p_id, p_status });
const huntList = jwt => rpc(jwt, 'city_hunt_list', { p_lat: pin.lat, p_lng: pin.lng });
const questList = (jwt, hunt_id) => rpc(jwt, 'city_hunt_quests', { hunt_id });
const join = (jwt, p_hunt) => rpc(jwt, 'city_hunt_join', { p_hunt });
const checkIn = (jwt, p_hunt) => rpc(jwt, 'city_hunt_check_in', { p_hunt, p_lat: pin.lat, p_lng: pin.lng, p_accuracy: 8 });

const draft = await save(admin, null, hunt, quests);
const id = draft.id;
assert.equal(draft.status, 'draft');
assert(!(await huntList(admin)).some(h => h.id === id));
assert.equal((await detail(viewer, id)).id, id);
await assert.rejects(detail(player, id), /forbidden/);
await assert.rejects(save(viewer, id, hunt, quests), /forbidden/);
await assert.rejects(rpc(anon, 'admin_city_hunt', { p_id: id }), /permission denied/);

await status(admin, id, 'staff');
const staffHunt = (await huntList(admin)).find(h => h.id === id);
assert.equal(staffHunt.staff_only, true);
assert.deepEqual(staffHunt.quests, []);
assert(!(await huntList(player)).some(h => h.id === id));
assert.deepEqual(await questList(player, id), []);
await assert.rejects(join(player, id), /unknown hunt/);
await assert.rejects(status(admin, id, 'live'), /live_overlap/);
await join(admin, id);
assert.equal((await checkIn(admin, id)).staff_only, true);
const original = await questList(admin, id);
assert.equal(original.length, 2);
assert.equal(original[1].locked, true);

await status(admin, 'xinyi-2026-11', 'staff');
await status(admin, id, 'live');
await join(player, id);
assert.equal((await checkIn(player, id)).time_limit_min, 60);
const changedQuests = draft.quests.map((q, index) => index === 0 ? { ...q, name_en: 'New first' } : q);
const edited = await save(admin, id, { time_limit_min: 30 }, changedQuests);
assert.notEqual(edited.quests[0].id, original[0].quest_id);
assert.deepEqual(await questList(player, id), original);
await rpc(admin, 'admin_city_hunt_reset_mine', { p_id: id });
await join(admin, id);
assert.equal((await checkIn(admin, id)).time_limit_min, 30);
assert.equal((await questList(admin, id))[0].quest_id, edited.quests[0].id);
assert.equal((await detail(admin, id)).funnel.joined, 1);
await status(admin, id, 'staff');
await status(admin, 'xinyi-2026-11', 'live');
console.log('R3 real-JWT assertions passed');
