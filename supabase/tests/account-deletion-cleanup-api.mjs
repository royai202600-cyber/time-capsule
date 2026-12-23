// Run against a disposable local copy of the database with main's migrations.
// The script applies the held fix to that copy between the two Auth API passes.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'

const base = 'http://127.0.0.1:54321'
const db = 'supabase_db_time-capsule'
const storage = 'supabase_storage_time-capsule'
const localKey = name => execFileSync('docker', ['exec', storage, 'printenv', name], { encoding: 'utf8' }).trim()
const anon = localKey('ANON_KEY')
const service = localKey('SERVICE_KEY')
const migration = readFileSync(new URL('../migrations/20261223164008_fix_account_deletion_cleanup.sql', import.meta.url), 'utf8')
const sql = input => execFileSync('docker', ['exec', '-i', db, 'psql', '-XqAt', '-U', 'postgres',
  '-d', 'postgres', '-v', 'ON_ERROR_STOP=1'], { input, encoding: 'utf8' }).trim()

async function request(path, { key = anon, jwt = key, body, method = body === undefined ? 'GET' : 'POST' } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: { apikey: key, authorization: 'Bearer ' + jwt, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  })
  const text = await response.text()
  return { status: response.status, data: text ? JSON.parse(text) : null }
}

function ok(result) {
  assert(result.status >= 200 && result.status < 300, JSON.stringify(result))
  return result.data
}

const rpc = (user, name, body) => request('/rest/v1/rpc/' + name, { jwt: user.jwt, body })
const call = async (user, name, body) => ok(await rpc(user, name, body))
const remove = id => request('/auth/v1/admin/users/' + id, { key: service, method: 'DELETE' })
const count = (table, filter) => Number(sql(`select count(*) from ${table} where ${filter};`))
const accounts = []

async function account(name) {
  const email = 'account-cleanup-' + randomUUID() + '@example.test'
  const password = randomUUID()
  const { id } = ok(await request('/auth/v1/admin/users', {
    key: service, body: { email, password, email_confirm: true },
  }))
  accounts.push(id)
  const session = ok(await request('/auth/v1/token?grant_type=password', { body: { email, password } }))
  assert.equal(session.user.id, id)
  sql(`insert into public.profiles (id, name, can_create_hunts) values ('${id}', '${name}', true)
    on conflict (id) do update set name = excluded.name, can_create_hunts = excluded.can_create_hunts;`)
  return { id, jwt: session.access_token }
}

const point = { location_lat: 25.033667, location_lng: 121.564810 }
const future = hours => new Date(Date.now() + hours * 3_600_000).toISOString()

async function hunt(owner) {
  const { id } = await call(owner, 'private_hunt_create', {
    p_draft: { name: 'Account cleanup fixture', guide_mode: 'fixed',
      guide_lat: point.location_lat, guide_lng: point.location_lng, route_mode: 'any',
      leaderboard_visible: false, time_limit_min: 20, starts_at: future(-1), ends_at: future(1) },
  })
  return id
}

async function trail(sender, recipient) {
  sql(`insert into public.friendships (user_id, friend_id) values ('${sender.id}', '${recipient.id}');`)
  const capsule = await call(sender, 'send_capsule', {
    p_recipient: recipient.id, p_vessel: 'dome', p_hint: '', p_message: 'Trail cleanup fixture',
    p_open_at: future(24), p_route: [{ type: 'arrive', name: 'Trail stop', ...point }],
  })
  const stop = sql(`select quest_id from private.capsule_route_stops where capsule_id = '${capsule}';`)
  assert.match(stop, /^[0-9a-f-]{36}$/)
  return { capsule, stop }
}

function spawn(context, quest, player) {
  sql(`insert into private.quest_spawns
    (context, quest_id, user_id, run_at, slot, expires_at, location_lat, location_lng, vessel, rarity)
    values ('${context}', '${quest}', '${player.id}', now(), 1, now() + interval '1 hour',
      ${point.location_lat}, ${point.location_lng}, 'dome', 'common');`)
}

function accountCount(id, expected) {
  for (const table of ['auth.users', 'public.profiles']) assert.equal(count(table, `id = '${id}'`), expected, table)
}

function huntCount(id, expected) {
  assert.equal(count('public.hunts', `id = '${id}'`), expected, 'hunt')
}

function questCount(context, quest, rule, expected) {
  assert.equal(count('private.quest_rules', `id = '${rule}'`), expected, 'quest rule')
  assert.equal(count('private.quest_spawns', `context = '${context}' and quest_id = '${quest}'`), expected, 'quest spawn')
}

function trailCount({ capsule, stop }, expected) {
  assert.equal(count('public.capsules', `id = '${capsule}'`), expected, 'Trail capsule')
  assert.equal(count('public.capsule_contents', `capsule_id = '${capsule}'`), expected, 'Trail contents')
  assert.equal(count('private.capsule_route_stops', `capsule_id = '${capsule}'`), expected, 'Trail stop')
  questCount('route', stop, stop, expected)
}

function stampCount(huntId, user, expected) {
  assert.equal(count('public.city_hunt_passport_stamps', `hunt_id = '${huntId}' and user_id = '${user.id}'`), expected, 'stamp')
}

assert.equal(count('pg_database', "datname = 'tc_account_delete_preserved' and not datallowconn"), 1,
  'Use the disposable local database. Its preserved original must have connections disabled.')
assert.equal(sql("select prosecdef from pg_proc where oid = 'private.delete_private_quest_rule()'::regprocedure;"), 'f',
  'Start before the held migration')

const survivor = await account('Cleanup surviving player')
const organizer = await account('Cleanup quest organizer')
const sender = await account('Cleanup Trail sender')
const recipient = await account('Cleanup Trail recipient')
const stamped = await account('Cleanup stamped organizer')
const rpcOwner = await account('Cleanup hunt delete organizer')
const questHunt = await hunt(organizer)
await call(organizer, 'private_hunt_quest_save', { p_hunt: questHunt,
  p_quest: { type: 'catch', name: 'Cleanup quest', ordinal: 1, points: 10, catch_count: 1, ...point } })
const [quest, rule] = sql(`select id, rule_id from public.private_hunt_quests where hunt_id = '${questHunt}';`).split('|')
assert.match(rule, /^[0-9a-f-]{36}$/)
spawn('private_hunt', quest, survivor)

const senderTrail = await trail(sender, survivor)
const recipientTrail = await trail(survivor, recipient)
for (const { stop } of [senderTrail, recipientTrail]) spawn('route', stop, survivor)

const stampedHunt = await hunt(stamped)
const rpcHunt = await hunt(rpcOwner)
const otherHunt = await hunt(survivor)
sql(`insert into public.city_hunt_passport_stamps (hunt_id, user_id, first_at)
  values ('${stampedHunt}', '${survivor.id}', now()), ('${rpcHunt}', '${survivor.id}', now()),
    ('${otherHunt}', '${survivor.id}', now());`)

const cases = [
  ['private hunt organizer with quests', organizer, expected => {
    huntCount(questHunt, expected)
    assert.equal(count('public.private_hunt_quests', `hunt_id = '${questHunt}'`), expected)
    questCount('private_hunt', quest, rule, expected)
  }],
  ['Trail sender', sender, expected => trailCount(senderTrail, expected)],
  ['Trail recipient', recipient, expected => trailCount(recipientTrail, expected)],
  ['organizer with another player’s stamp', stamped, expected => {
    huntCount(stampedHunt, expected)
    stampCount(stampedHunt, survivor, expected)
  }],
]

const mode = 'private_hunt_delete'
for (const [label, user, check] of cases) {
  const result = await remove(user.id)
  assert.equal(result.status, 500, JSON.stringify(result))
  accountCount(user.id, 1)
  check(1)
  console.log(`Before: ${label}, Auth HTTP 500 (${user.id})`)
}
const blocked = await rpc(rpcOwner, mode, { p_hunt: rpcHunt })
assert.equal(blocked.data?.code, '23503', JSON.stringify(blocked))
huntCount(rpcHunt, 1)
stampCount(rpcHunt, survivor, 1)
console.log('Before: owner private_hunt_delete refused by the stamp FK (23503)')

sql('begin;\n' + migration + '\ncommit;')

for (const [label, user, check] of cases) {
  const result = await remove(user.id)
  ok(result)
  accountCount(user.id, 0)
  check(0)
  accountCount(survivor.id, 1)
  stampCount(otherHunt, survivor, 1)
  console.log(`After: ${label}, Auth HTTP ${result.status}, exact fixture rows removed`)
}
await call(rpcOwner, mode, { p_hunt: rpcHunt })
huntCount(rpcHunt, 0)
stampCount(rpcHunt, survivor, 0)
accountCount(rpcOwner.id, 1)
accountCount(survivor.id, 1)
stampCount(otherHunt, survivor, 1)
console.log('After: owner private_hunt_delete succeeds and leaves both accounts and the unrelated stamp')

for (const user of [rpcOwner, survivor]) ok(await remove(user.id))
for (const id of accounts) accountCount(id, 0)
huntCount(otherHunt, 0)
stampCount(otherHunt, survivor, 0)
console.log('All six disposable accounts and their hunt, Trail, quest and stamp fixtures are gone')
