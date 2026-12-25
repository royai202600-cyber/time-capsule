// Run on the disposable local clone of main. This applies the held migration to that clone only.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'

const base = 'http://127.0.0.1:54321'
const db = 'supabase_db_time-capsule'
const sql = input => execFileSync('docker', ['exec', '-i', db, 'psql', '-XqAt', '-U', 'postgres',
  '-d', 'postgres', '-v', 'ON_ERROR_STOP=1'], { input, encoding: 'utf8' }).trim()
assert.equal(sql("select count(*) from pg_database where datname = 'tc_city_replays_preserved' and not datallowconn"), '1')
assert.equal(sql("select to_regprocedure('public.city_replays()') is null"), 't')

const localKey = name => execFileSync('docker', ['exec', 'supabase_storage_time-capsule', 'printenv', name],
  { encoding: 'utf8' }).trim()
const anon = localKey('ANON_KEY')
const service = localKey('SERVICE_KEY')

async function post(path, body, key = anon, jwt = key) {
  const response = await fetch(base + path, {
    method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(15_000),
    headers: { apikey: key, authorization: 'Bearer ' + jwt, 'content-type': 'application/json' },
  })
  const text = await response.text()
  return { status: response.status, data: text ? JSON.parse(text) : null }
}

function ok({ status, data }) {
  assert(status >= 200 && status < 300, JSON.stringify(data))
  return data
}

const rpc = (user, name, args = {}) => post('/rest/v1/rpc/' + name, args, anon, user?.jwt)
const call = async (user, name, args) => ok(await rpc(user, name, args))
const lit = value => "'" + String(value).replaceAll("'", "''") + "'"

async function account(name, canCreate = false) {
  const email = 'public-city-replay-' + randomUUID() + '@example.test'
  const password = randomUUID()
  const { id } = ok(await post('/auth/v1/admin/users', { email, password, email_confirm: true }, service))
  const session = ok(await post('/auth/v1/token?grant_type=password', { email, password }))
  assert.equal(session.user.id, id)
  sql(`insert into public.profiles(id, name, can_create_hunts, avatar)
    values (${lit(id)}, ${lit(name)}, ${canCreate}, jsonb_build_object(
      'set', 'illus', 'id', '03', 'user_id', ${lit(id)}, 'date', '2026-12-25'))
    on conflict (id) do update set name=excluded.name, can_create_hunts=excluded.can_create_hunts, avatar=excluded.avatar;
    insert into public.player_game(user_id, wax_balls, gold_balls) values (${lit(id)}, 0, 0) on conflict (user_id) do nothing;`)
  return { id, jwt: session.access_token }
}

const { lat, lng } = JSON.parse(sql(`select jsonb_build_object('lat',lat,'lng',lng)
  from public.public_capsule_spots where place='taipei101' and kind='landmark';`))
const position = { p_lat: lat, p_lng: lng, p_accuracy: 10 }
const points = [{ t: 0, lat, lng }, { t: 0.000001, lat, lng }]

const city = 'public-city-replay-' + randomUUID()
const cityArgs = { p_hunt: city }
const cityRoute = { ...cityArgs, p_kind: 'city' }
const quest = sql(`
  insert into public.hunts (id, name_zh, name_en, city_zh, city_en, starts_at, ends_at,
    keeper_lat, keeper_lng, keeper_spot_zh, keeper_spot_en, area_lat, area_lng, area_radius_m,
    reward_xp, reward_gold, time_limit_min, kind, status, landmark, style, route_mode)
  select ${lit(city)}, '測試城市定向', 'City Replay Test', '台北', 'Taipei', now()-interval '1 hour',
    now()+interval '1 hour', lat, lng, '起點', 'Start', lat, lng, 500, 1, 0, 45,
    'system', 'live', id, 'orienteering', 'ordered'
  from public.public_capsule_spots where place='taipei101' and kind='landmark';
  insert into private.city_hunt_settings(hunt_id, located_only) values (${lit(city)}, true);
  with rule as (
    insert into private.quest_rules(type, location_lat, location_lng, name_zh, name_en)
    values ('arrive', ${lat}, ${lng}, '測試旗', 'Test flag') returning id
  )
  insert into private.city_hunt_located_quests(hunt_id, quest_id, ordinal, points, lineage_id)
  select ${lit(city)}, id, 1, 1, id from rule returning quest_id;
`)

async function finishCity(user) {
  await call(user, 'city_hunt_join', cityArgs)
  await call(user, 'city_hunt_check_in', { ...cityArgs, ...position })
  const attempt = await call(user, 'city_hunt_quest_attempt', { payload: {
    quest_id: quest, lat, lng, accuracy: 10,
  } })
  assert.equal(attempt.done, true)
  assert.equal((await call(user, 'city_hunt_finish', { ...cityArgs, ...position })).state, 'finished')
}

const organizer = await account('Replay Organizer', true)
const walker = await account('Replay Walker')
const stranger = await account('Replay Stranger')
await finishCity(organizer)
const old = await call(organizer, 'hunt_route_save', { ...cityRoute, p_points: points })

const migration = readFileSync(new URL('../migrations/20261225061300_public_city_replays.sql', import.meta.url), 'utf8')
sql(`begin; ${migration} notify pgrst, 'reload schema'; commit;`)
for (let attempt = 0; attempt < 20; attempt++) {
  const result = await rpc(stranger, 'city_replays')
  if (result.status === 200) break
  assert.equal(result.data.code, 'PGRST202', JSON.stringify(result))
  await sleep(150)
}

for (const feed of ['city_replays', 'my_replays']) {
  assert((await rpc(null, feed)).status >= 400)
  assert.deepEqual(await call(stranger, feed), [])
}
assert.equal((await call(organizer, 'my_replays'))[0].routes[0].id, old.id)
assert.deepEqual(await call(stranger, 'city_replays'), [])
assert((await call(organizer, 'hunt_routes', cityRoute)).some(route => route.id === old.id))

await finishCity(walker)
assert.deepEqual(await call(stranger, 'city_replays'), [])
const shared = await call(walker, 'hunt_route_save', {
  ...cityRoute, p_points: points.map(point => ({ ...point, user_id: walker.id, date: '2026-12-25' })),
})
const feed = await call(stranger, 'city_replays')
assert.equal(feed.length, 1)
assert.deepEqual(feed, await call(stranger, 'city_replays'))
const [course] = feed
assert.equal(course.id, city)
assert.equal(course.area.radius_m, 500)
assert.deepEqual(course.stops, [{ quest_id: quest, ordinal: 1, name_zh: '測試旗',
  name_en: 'Test flag', lat, lng, type: 'arrive' }])
assert.equal(course.routes.length, 1)
const [route] = course.routes
assert.deepEqual(Object.keys(route).sort(), ['avatar', 'duration_s', 'id', 'name', 'points', 'punches', 'you'])
assert.deepEqual(route.points, points)
assert.deepEqual(route.punches.map(punch => Object.keys(punch).sort()), [['quest_id', 't']])
assert.equal(route.punches[0].quest_id, quest)
assert.equal(route.id, shared.id)
assert.equal(route.name, 'Replay Walker')
assert.deepEqual(route.avatar, { set: 'illus', id: '03' })
assert.equal(route.you, false)
assert.equal((await call(walker, 'city_replays'))[0].routes[0].you, true)
assert(!JSON.stringify(feed).includes(walker.id))
assert(!JSON.stringify(feed).includes('2026-12-25'))
assert.deepEqual(await call(stranger, 'hunt_routes', cityRoute), [])

const relative = hours => new Date(Date.now() + hours * 3_600_000).toISOString()
const { id: privateHunt } = await call(organizer, 'private_hunt_create', { p_draft: {
  name: 'Private Replay Test', style: 'orienteering', route_mode: 'ordered', time_limit_min: 30, leaderboard_visible: false,
  starts_at: relative(-1), ends_at: relative(1), guide_mode: 'fixed', guide_lat: lat, guide_lng: lng,
} })
const privateArgs = { p_hunt: privateHunt }
const privateRoute = { ...privateArgs, p_kind: 'private' }
await call(organizer, 'private_hunt_quest_save', { ...privateArgs, p_quest: {
  name: 'Flag', type: 'arrive', ordinal: 1, points: 5, location_lat: lat, location_lng: lng,
} })
const { join_code } = await call(organizer, 'private_hunt_publish', privateArgs)
const joined = await call(walker, 'private_hunt_join_code', { p_code: join_code })
await call(walker, 'private_hunt_start', { ...privateArgs, ...position })
const completed = await call(walker, 'private_hunt_quest_complete', {
  ...position, p_quest: joined.quests[0].id, p_answer: null, p_qr: null,
})
assert(completed.hunt.punches[0].at)
const savedPrivate = await call(walker, 'hunt_route_save', { ...privateRoute, p_points: points })
assert.equal((await call(walker, 'hunt_routes', privateRoute))[0].id, savedPrivate.id)
assert.deepEqual(await call(stranger, 'hunt_routes', privateRoute), [])
assert.deepEqual(await call(stranger, 'city_replays'), feed)
assert.deepEqual(await call(stranger, 'my_replays'), [])
const owned = await call(walker, 'my_replays')
assert.deepEqual(owned.map(entry => [entry.kind, entry.routes[0].id]), [
  ['private', savedPrivate.id], ['city', shared.id],
])
assert(owned.every(entry => entry.routes.length === 1 && entry.routes[0].you))
assert.equal(owned[0].name_zh, owned[0].name_en)
assert.equal(owned[0].stops[0].type, 'arrive')

const denied = await rpc(stranger, 'hunt_route_delete', { p_id: shared.id })
assert(denied.status >= 400)
assert.equal(denied.data.message, 'not_found')
await call(walker, 'hunt_route_delete', { p_id: shared.id })
assert.deepEqual(await call(stranger, 'city_replays'), [])
assert.deepEqual(await call(walker, 'my_replays'), [owned[0]])
assert.deepEqual(await call(walker, 'hunt_route_save', { ...cityRoute, p_points: points }), shared)
assert.deepEqual(await call(stranger, 'city_replays'), feed)

sql(`update public.hunts set ends_at=now() where id=${lit(city)};
  update public.hunts set status='closed', hidden_at=now() where id=${lit(privateHunt)};`)
assert.deepEqual(await call(walker, 'my_replays'), owned)
assert.deepEqual(await call(stranger, 'city_replays'), feed)
sql(`update public.hunts set hidden_at=now() where id=${lit(city)};`)
assert.deepEqual(await call(stranger, 'city_replays'), [])
assert.deepEqual(await call(walker, 'my_replays'), owned)

await call(walker, 'hunt_route_delete', { p_id: shared.id })
assert.deepEqual(await call(stranger, 'city_replays'), [])
assert.deepEqual(await call(walker, 'my_replays'), [owned[0]])
sql(`update public.hunts set hidden_at=null where id=${lit(city)};`)
assert.deepEqual(await call(stranger, 'city_replays'), [], 'deleted replay stays gone when hunt is visible again')
await call(walker, 'hunt_route_delete', { p_id: savedPrivate.id })
assert.deepEqual(await call(walker, 'my_replays'), [])
assert((await call(organizer, 'hunt_routes', cityRoute)).some(replay => replay.id === old.id))
await call(organizer, 'hunt_route_delete', { p_id: old.id })
assert.deepEqual(await call(organizer, 'my_replays'), [])
console.log('Real Auth JWT checks passed for a stranger, the owner, anonymous access, old saves, unshared runs, private runs, owner history across closed and hidden hunts, and immediate removal.')
