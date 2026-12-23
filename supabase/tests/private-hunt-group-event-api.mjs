// Run with local Auth and REST pointed at the isolated group event database.
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'

const db = 'supabase_db_time-capsule'
const auth = 'http://supabase_auth_time-capsule:9999'
const rest = 'http://supabase_rest_time-capsule:3000'
const sql = (input, database = 'postgres') => execFileSync('docker', ['exec', '-i', db,
  'psql', '-U', 'postgres', '-d', database, '-XqAt', '-v', 'ON_ERROR_STOP=1'],
{ input, encoding: 'utf8' }).trim()

assert.equal(sql("select exists(select from pg_database where datname='tc_taipei_preserved_postgres')", 'template1'), 't',
  'Run only with the original database preserved')

function request(url, body, jwt) {
  const config = [
    'silent', 'show-error', 'max-time = 12', 'write-out = "\\n%{http_code}"',
    'header = "Content-Type: application/json"',
    jwt && `header = "Authorization: Bearer ${jwt}"`,
    `url = "${url}"`, `data = ${JSON.stringify(JSON.stringify(body))}`,
  ].filter(Boolean).join('\n')
  return new Promise((resolve, reject) => {
    const child = execFile('docker', ['exec', '-i', db, 'curl', '--config', '-'], (error, output) => {
      if (error) return reject(error)
      try {
        const last = output.lastIndexOf('\n')
        resolve({ body: JSON.parse(output.slice(0, last) || 'null'), status: Number(output.slice(last + 1)) })
      } catch (parseError) {
        reject(parseError)
      }
    })
    child.stdin.end(config)
  })
}

async function ok(result) {
  const { body, status } = await result
  assert(status >= 200 && status < 300, JSON.stringify(body))
  return body
}

async function refuses(result, message) {
  const { body, status } = await result
  assert(status >= 400, JSON.stringify(body))
  if (message) assert.equal(body.message, message)
}

async function signIn(canCreate = false) {
  const id = randomUUID()
  const email = `tc-event-jwt-${id}@example.invalid`
  const password = randomUUID()
  sql(`insert into auth.users(id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      confirmation_token, recovery_token, email_change, email_change_token_new, created_at, updated_at)
    values ('${id}', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      '${email}', extensions.crypt('${password}', extensions.gen_salt('bf')),
      now(), '', '', '', '', now(), now());
    insert into public.profiles(id,name,can_create_hunts) values ('${id}', 'Group event JWT fixture', ${canCreate})
      on conflict (id) do update set can_create_hunts=excluded.can_create_hunts;`)
  const session = await ok(request(auth + '/token?grant_type=password', { email, password }))
  assert.equal(session.user.id, id)
  return { id, jwt: session.access_token }
}

const rpc = (name, user, args) => request(rest + '/rpc/' + name, args, user?.jwt)

try {
  const [host, first, second, outsider] = await Promise.all([signIn(true), signIn(), signIn(), signIn()])
  const now = Date.now()
  const ends = new Date(now + 3_600_000).toISOString()
  const opens = new Date(now + 2 * 3_600_000).toISOString()
  const { id: hunt } = await ok(rpc('private_hunt_create', host, { p_draft: {
    name: 'Group event JWT fixture', play_mode: 'from_home', capsule_open_at: opens,
    starts_at: new Date(now - 60_000).toISOString(), ends_at: ends,
    route_mode: 'ordered', leaderboard_visible: true, time_limit_min: 20,
  } }))
  const target = { p_hunt: hunt }
  await ok(rpc('private_hunt_quest_save', host, {
    ...target, p_quest: { type: 'arrive', name: 'Arrive', ordinal: 1, points: 10,
      location_lat: 25.034, location_lng: 121.564 },
  }))
  const { join_code: code } = await ok(rpc('private_hunt_publish', host, target))
  await refuses(rpc('private_hunt_lobby', null, target))
  await refuses(rpc('private_hunt_memory', outsider, target), 'not_joined')
  for (const player of [first, second]) {
    assert.equal((await ok(rpc('private_hunt_join_code', player, { p_code: code }))).play_mode, 'from_home')
    await refuses(rpc('private_hunt_memory', player, target), 'not_started')
    await ok(rpc('private_hunt_start', player, target))
  }

  const requests = [first, second, first, second].map(player => ok(rpc('private_hunt_memory', player, target)))
  const [room, ...repeats] = await Promise.all(requests)
  assert(repeats.every(result => result.id === room.id))
  assert.equal(sql(`select count(*) from private.group_capsules where organizer_id='${host.id}'`), '1')
  assert.equal(sql(`select count(*) from private.group_capsule_writers where group_id='${room.id}'`), '3')
  const summary = await ok(rpc('group_capsule_room', first, { p_id: room.id }))
  assert.equal(summary.invite_code, null)
  assert.equal(summary.may_seal, false)
  assert.equal(Date.parse(summary.writing_deadline), Date.parse(opens) - 1000)
  const lobby = await ok(rpc('private_hunt_lobby', first, target))
  assert.deepEqual(lobby.map(person => [person.id, person.started, person.finished]),
    [[first.id, true, false], [second.id, true, false]])
  assert.equal((await ok(rpc('private_hunt_joined', first, {})))[0].group_capsule_id, room.id)
  await refuses(rpc('group_capsule_room', outsider, { p_id: room.id }), 'group_not_found')
  console.log('Group event real JWT checks passed for concurrent creation, both writers, the lobby and deadline.')
} finally {
  sql("delete from auth.users where email like 'tc-event-jwt-%@example.invalid';")
  assert.equal(sql("select count(*) from public.profiles where name='Group event JWT fixture'"), '0')
  assert.equal(sql("select count(*) from public.hunts where name_en='Group event JWT fixture'"), '0')
  assert.equal(sql("select count(*) from private.group_capsules where name='Group event JWT fixture'"), '0')
}
