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
const quests = sql(`
  insert into public.hunts (id, name_zh, name_en, city_zh, city_en, starts_at, ends_at,
    keeper_lat, keeper_lng, keeper_spot_zh, keeper_spot_en, area_lat, area_lng, area_radius_m,
    reward_xp, reward_gold, time_limit_min, kind, status, landmark, style, route_mode)
  select ${lit(city)}, '測試城市定向', 'City Replay Test', '台北', 'Taipei', now()-interval '1 hour',
    now()+interval '1 hour', lat, lng, '起點', 'Start', lat, lng, 500, 1, 0, 45,
    'system', 'live', id, 'orienteering', 'ordered'
  from public.public_capsule_spots where place='taipei101' and kind='landmark';
  insert into private.city_hunt_settings(hunt_id, located_only) values (${lit(city)}, true);
  with rules as (
    insert into private.quest_rules(type, location_lat, location_lng, name_zh, name_en)
    values ('arrive', ${lat}, ${lng}, '測試旗一', 'Test flag 1'), ('arrive', ${lat}, ${lng}, '測試旗二', 'Test flag 2')
    returning id, name_en
  )
  insert into private.city_hunt_located_quests(hunt_id, quest_id, ordinal, points, lineage_id)
  select ${lit(city)}, id, row_number() over (order by name_en), 1, id from rules returning quest_id;
`).split('\n')

async function finishCity(user, stops = quests) {
  await call(user, 'city_hunt_join', cityArgs)
  await call(user, 'city_hunt_check_in', { ...cityArgs, ...position })
  for (const quest_id of stops) {
    const attempt = await call(user, 'city_hunt_quest_attempt', { payload: { quest_id, lat, lng, accuracy: 10 } })
    assert.equal(attempt.done, true)
  }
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
assert.deepEqual(await call(organizer, 'my_replays'), [])
assert.deepEqual(await call(organizer, 'hunt_routes', cityRoute), [])
assert.deepEqual(await call(stranger, 'city_replays'), [])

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
assert.deepEqual(course.stops.map(stop => stop.quest_id), quests)
assert(course.stops.every(stop => stop.type === 'arrive'))
assert.equal(course.routes.length, 1)
const [route] = course.routes
assert.deepEqual(Object.keys(route).sort(), ['avatar', 'duration_s', 'id', 'name', 'points', 'punches', 'you'])
assert.deepEqual(route.points, points)
assert(route.punches.every(punch => Object.keys(punch).sort().join() === 'quest_id,t'))
assert.deepEqual(route.punches.map(punch => punch.quest_id), quests)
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

const cityView = async (user) => (await call(user, 'hunt_routes', cityRoute)).some(r => r.id === shared.id)
const isPublic = async () => (await call(stranger, 'city_replays')).some(h => h.routes.some(r => r.id === shared.id))
const mine = async () => call(walker, 'my_replays')
const sharedId = lit(shared.id)
const setShareAge = age => sql(`update private.hunt_finished_runs set shared_at=now()-interval ${lit(age)} where id=${sharedId};`)
sql(`insert into public.friendships(user_id,friend_id) values (${lit(organizer.id)},${lit(walker.id)});`)

setShareAge('30 days - 20 seconds')
assert(await isPublic())
assert(await cityView(organizer))
assert(await cityView(walker))
setShareAge('30 days + 20 seconds')
assert.equal(await isPublic(), false)
assert.equal(await cityView(organizer), false)
assert(await cityView(walker))
assert((await mine()).find(h => h.kind === 'city').playable)
setShareAge('1 hour')

await call(stranger, 'private_hunt_join_code', { p_code: join_code })
await call(stranger, 'private_hunt_start', { ...privateArgs, ...position })
await call(stranger, 'private_hunt_quest_complete', {
  ...position, p_quest: joined.quests[0].id, p_answer: null, p_qr: null,
})
sql(`update private.hunt_finished_runs set shared_at=now()-interval '90 days' where id=${lit(savedPrivate.id)};`)
assert((await call(stranger, 'hunt_routes', privateRoute)).some(r => r.id === savedPrivate.id))
sql(`update private.hunt_finished_runs set shared_at=now() where id=${lit(savedPrivate.id)};`)

// Version actual stops through the admin RPC. Retain the fixture's original
// geographic course between independent edits so each case is isolated.
sql(`insert into private.admin_members(user_id,role) values (${lit(organizer.id)},'owner');
  update public.hunts set ends_at=now()-interval '2 hours' where id='xinyi-2026-11';`)
const edit = (p_hunt, p_quests) => call(organizer, 'admin_city_hunt_save', {
  p_id: city, p_region: 'taipei', p_hunt, p_quests,
})
const original = (await call(organizer, 'admin_city_hunt', { p_id: city })).quests
const renamed = await edit({ name_en: 'Renamed City Replay Test', reward_xp: 2, time_limit_min: 50 },
  original.map((stop, i) => i === 0 ? { ...stop, name_en: 'Renamed flag' } : stop))
assert.notEqual(renamed.quests[0].id, original[0].id)
assert(await isPublic())
assert(await cityView(organizer))
assert((await mine()).find(h => h.kind === 'city').playable)

const expectOutdated = async () => {
  assert.equal(await isPublic(), false)
  assert.equal(await cityView(organizer), false)
  assert.equal(await cityView(walker), false)
  const outdated = (await mine()).find(h => h.routes[0].id === shared.id)
  assert.equal(outdated.playable, false)
  assert.deepEqual(outdated.routes[0].points, [])
  assert.deepEqual(outdated.routes[0].punches, [])
}
const restoreStops = () => sql(`select private.city_hunt_select_quests(${lit(city)},
  array[${renamed.quests.map(q => lit(q.id)).join(',')}]::uuid[]);`)
const moved = await edit({}, renamed.quests.map((q, i) => i === 0 ? { ...q, lat: lat + 0.0001 } : q))
await expectOutdated()
const freshWalker = await account('New Course Walker')
await finishCity(freshWalker, moved.quests.map(q => q.id))
const fresh = await call(freshWalker, 'hunt_route_save', { ...cityRoute, p_points: points })
sql(`insert into public.friendships(user_id,friend_id) values (${lit(organizer.id)},${lit(freshWalker.id)});`)
assert((await call(stranger, 'city_replays')).find(h => h.id === city).routes.some(r => r.id === fresh.id))
assert((await call(freshWalker, 'hunt_routes', cityRoute)).some(r => r.id === fresh.id))
assert.deepEqual(await call(organizer, 'hunt_routes', cityRoute), [], 'a past hunt card must not play a new course')
restoreStops()
await edit({}, [...renamed.quests, { type: 'arrive', lat, lng, name_zh: '新增旗', name_en: 'New flag' }])
await expectOutdated()
restoreStops()
await edit({}, [...renamed.quests].reverse())
await expectOutdated()
restoreStops()
assert(await isPublic())

// Build finished history as fixtures. Only the signed-in save calls may share it.
const runs = JSON.parse(sql(`
  with added as (
    insert into private.hunt_finished_runs(kind,hunt_id,user_id,started_at,finished_at,area,punches)
    select r.kind,r.hunt_id,r.user_id,now()-i*interval '1 day',now()-i*interval '1 day'+interval '1 minute',
      r.area,(select jsonb_agg(p || jsonb_build_object('at',now()-i*interval '1 day'+interval '30 seconds')
        order by (p->>'ordinal')::int) from jsonb_array_elements(r.punches) p)
    from generate_series(1,11) i
    join private.hunt_finished_runs r on r.id=case when i%2=0 then ${lit(shared.id)}::uuid else ${lit(savedPrivate.id)}::uuid end
    returning kind,hunt_id,started_at,id
  ), snapshots as (
    insert into private.city_hunt_run_settings(hunt_id,user_id,run_at,quest_ids,time_limit_min,
      reward_xp,reward_gold,repeat_xp,located_only,public_run,style,route_mode)
    select a.hunt_id,r.user_id,a.started_at,s.quest_ids,s.time_limit_min,
      s.reward_xp,s.reward_gold,s.repeat_xp,s.located_only,s.public_run,s.style,s.route_mode
    from added a
    join private.hunt_finished_runs r on r.id=${sharedId}
    join private.city_hunt_run_settings s on (s.hunt_id,s.user_id,s.run_at)=(r.hunt_id,r.user_id,r.started_at)
    where a.kind='city'
  )
  select jsonb_agg(to_jsonb(added) order by started_at desc) from added;
`))
const shareRun = r => call(walker, 'hunt_route_save', {
  p_kind: r.kind, p_hunt: r.hunt_id, p_started_at: r.started_at, p_points: points,
})
for (const r of runs.slice(0, 8)) assert.equal((await shareRun(r)).id, r.id)
assert.equal((await mine()).length, 10)
assert.equal((await mine()).at(-1).routes[0].id, shared.id)
const started = sql(`select started_at from private.hunt_finished_runs where id=${sharedId};`)
const originalFinish = sql(`select finished_at from private.hunt_finished_runs where id=${sharedId};`)
await shareRun(runs[8])
assert.equal((await mine()).length, 10)
assert(!(await mine()).some(h => h.routes[0].id === shared.id))
assert.equal(sql(`select finished_at from private.hunt_finished_runs where id=${sharedId} and shared_at is not null and points is null;`), originalFinish)
const dropped = await rpc(walker, 'hunt_route_save', { ...cityRoute, p_started_at: started, p_points: points })
assert(dropped.status >= 400)
assert.equal(dropped.data.message, 'replay_retired')

assert.notEqual(runs[9].kind, runs[10].kind)
await Promise.all(runs.slice(9).map(shareRun))
const latest = await mine()
assert.equal(latest.length, 10)
assert(latest.slice(0, 2).every(h => [runs[9].id, runs[10].id].includes(h.routes[0].id)))
assert.equal(sql(`select count(*) from private.hunt_finished_runs where user_id=${lit(walker.id)} and points is not null;`), '10')
assert.equal(sql(`select count(*) from private.hunt_finished_runs where user_id=${lit(walker.id)};`), '13')
assert.equal(sql(`select count(*) from private.hunt_finished_runs where id=${lit(old.id)} and shared_at is null and points is not null;`), '1')

assert.equal((await call(organizer, 'hunt_route_save', { ...cityRoute, p_points: points })).id, old.id)
const distinctRunners = (await call(stranger, 'city_replays')).find(h => h.id === city).routes.map(r => r.name).sort()
assert.deepEqual(distinctRunners, ['Replay Organizer', 'Replay Walker'])

sql(`update public.hunts set ends_at=now() where id=${lit(city)};
  update public.hunts set status='closed',hidden_at=now() where id=${lit(privateHunt)};`)
assert((await mine()).every(h => h.playable))
const current = latest[0].routes[0].id
const denied = await rpc(stranger, 'hunt_route_delete', { p_id: current })
assert(denied.status >= 400)
assert.equal(denied.data.message, 'not_found')
await call(walker, 'hunt_route_delete', { p_id: current })
assert.equal((await mine()).length, 9)
console.log('Real Auth checks passed: legacy saves, public and private visibility, 30-day expiry, course edits, closed hunts, one run per player, the cross-hunt cap, concurrent shares and rejected re-share.')
