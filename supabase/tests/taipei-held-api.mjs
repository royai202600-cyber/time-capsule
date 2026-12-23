// Run against local Auth and REST on the isolated Taipei backend stack.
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
  'Run only with the original local database preserved')

function request(url, body, jwt, { method = 'POST', headers = [] } = {}) {
  const config = [
    'silent', 'show-error', 'max-time = 15', 'write-out = "\\n%{http_code}"',
    'header = "Content-Type: application/json"',
    `request = "${method}"`,
    ...headers.map(header => `header = "${header}"`),
    jwt && `header = "Authorization: Bearer ${jwt}"`,
    `url = "${url}"`, body === undefined ? null : `data = ${JSON.stringify(JSON.stringify(body))}`,
  ].filter(Boolean).join('\n')
  return new Promise((resolve, reject) => {
    const child = execFile('docker', ['exec', '-i', db, 'curl', '--config', '-'], (error, raw) => {
      if (error) return reject(error)
      try {
        const separator = raw.lastIndexOf('\n')
        resolve({ status: Number(raw.slice(separator + 1)), data: JSON.parse(raw.slice(0, separator) || 'null') })
      } catch (parseError) {
        reject(parseError)
      }
    })
    child.stdin.end(config)
  })
}

const rpc = (name, player, args = {}) => request(rest + '/rpc/' + name, args, player?.jwt)
async function ok(result) {
  const { status, data } = await result
  assert(status >= 200 && status < 300, JSON.stringify(data))
  return data
}

async function refuses(result, message) {
  const { status, data } = await result
  assert(status >= 400, JSON.stringify(data))
  if (message) assert.equal(data.message, message)
}

async function signIn(canCreate = false) {
  const id = randomUUID()
  const email = `taipei-held-jwt-${id}@example.invalid`
  const password = randomUUID()
  sql(`insert into auth.users(id,instance_id,aud,role,email,encrypted_password,email_confirmed_at,
      confirmation_token,recovery_token,email_change,email_change_token_new,created_at,updated_at)
    values ('${id}','00000000-0000-0000-0000-000000000000','authenticated','authenticated',
      '${email}',extensions.crypt('${password}',extensions.gen_salt('bf')),now(),'','','','',now(),now());
    insert into public.profiles(id,name,can_create_hunts) values ('${id}','Taipei held JWT fixture',${canCreate})
      on conflict(id) do update set can_create_hunts=excluded.can_create_hunts;
    insert into public.player_game(user_id,wax_balls,gold_balls) values ('${id}',0,0);`)
  const session = await ok(request(auth + '/token?grant_type=password', { email, password }))
  assert.equal(session.user.id, id)
  return { id, jwt: session.access_token }
}

async function checkProfileNames() {
  const email = `profile-name-jwt-${randomUUID()}@example.com`
  const password = randomUUID()
  const signup = await ok(request(auth + '/signup', { email, password }))
  const userId = (signup.user ?? signup).id
  assert(userId)
  assert.equal(sql(`select count(*) from public.profiles where id='${userId}'`), '0')
  // The local signup sends to the test mailbox. Confirm the fixture before login.
  sql(`update auth.users set email_confirmed_at=now() where id='${userId}'`)
  const session = await ok(request(auth + '/token?grant_type=password', { email, password }))
  assert.equal(session.user.id, userId)
  const profile = rest + '/profiles'
  const own = `${profile}?id=eq.${userId}`
  const update = (fields) => request(own, fields, session.access_token, { method: 'PATCH' })
  await refuses(request(profile, { id: userId, name: 'Ｆ.Ｕ.Ｃ.Ｋ' }, session.access_token), 'blocked_words')
  await ok(request(profile, { id: userId, name: 'Cassandra' }, session.access_token))
  for (const name of ['Dickson', 'Scunthorpe', 'Hancock', '陳志明', '张小明']) {
    await ok(update({ name }))
  }
  for (const name of [
    'M0th3rfuck3r', 'Ｂ１ＴＣＨ', '@ssh0le', '$h1t', '幹-你娘', '干你妈', '冚 家 鏟',
    '王fuck', 'fuck你', 'fuck123', '你個bitch', 'bitch88', 'bitches', 'fucks', 'fuckers', 'shitty',
  ]) {
    await refuses(update({ name }), 'blocked_words')
  }
  assert.equal(sql(`select name from public.profiles where id='${userId}'`), '张小明')

  // Reproduce an existing name that a later shared-list edit starts refusing.
  const legacy = `legacy fixture ${randomUUID().slice(0, 8)}`
  await ok(update({ name: legacy }))
  try {
    sql(`insert into private.blocked_words(word) values('${legacy}')`)
    await ok(update({ name: legacy, city: 'Taipei' }))
    await ok(update({ avatar: { set: 'illus', id: '03' } }))
    await ok(request(profile, { id: userId, name: legacy, city: 'Macau' }, session.access_token,
      { headers: ['Prefer: resolution=merge-duplicates'] }))
    assert.equal(sql(`select city || ':' || (avatar->>'id') from public.profiles where id='${userId}'`), 'Macau:03')
    await ok(update({ name: '何嘉欣' }))
    await refuses(update({ name: legacy }), 'blocked_words')
  } finally {
    sql(`delete from private.blocked_words where word='${legacy}'`)
  }
  console.log('Real JWT profile checks passed for signup, bilingual and disguised names, and legacy-name edits and upserts.')
}

try {
  const [host, walker, stranger] = await Promise.all([signIn(true), signIn(), signIn()])
  const city = { p_city: 'taipei' }
  const { id: post, lat, lng } = JSON.parse(sql("select jsonb_build_object('id',id,'lat',lat,'lng',lng) from public.public_capsule_spots where place='taipei101' and kind='landmark'"))
  const position = { p_lat: lat, p_lng: lng, p_accuracy: 10 }
  const start = Date.now()
  const { id: huntId } = await ok(rpc('private_hunt_create', host, { p_draft: {
    name: 'Taipei held JWT fixture', style: 'orienteering', route_mode: 'ordered',
    leaderboard_visible: true, starts_at: new Date(start - 60_000).toISOString(),
    ends_at: new Date(start + 3_600_000).toISOString(), time_limit_min: 20,
    guide_mode: 'fixed', guide_lat: lat, guide_lng: lng,
  } }))
  const hunt = { p_hunt: huntId }
  await ok(rpc('private_hunt_quest_save', host, { ...hunt, p_quest: {
    name: 'Flag', type: 'arrive', ordinal: 1, points: 5, location_lat: lat, location_lng: lng,
  } }))
  const { join_code } = await ok(rpc('private_hunt_publish', host, hunt))
  const joined = await ok(rpc('private_hunt_join_code', walker, { p_code: join_code }))
  assert.equal(joined.style, 'orienteering')
  const route = { p_kind: 'private', ...hunt }
  await refuses(rpc('hunt_route_save', stranger, { ...route, p_points: [] }), 'not_joined')
  const begun = await ok(rpc('private_hunt_start', walker, { ...hunt, ...position }))
  const completed = await ok(rpc('private_hunt_quest_complete', walker, {
    ...position, p_quest: joined.quests[0].id, p_answer: null, p_qr: null,
  }))
  assert(completed.hunt.punches[0].at)
  const points = [{ t: 0, lat, lng }, { t: 0.000001, lat, lng }]
  const firstReplay = await ok(rpc('hunt_route_save', walker, { ...route, p_points: points }))
  assert.equal((await ok(rpc('hunt_routes', walker, route)))[0].started_at, begun.started_at)
  assert.deepEqual(await ok(rpc('hunt_routes', stranger, route)), [])
  await refuses(rpc('hunt_route_delete', stranger, { p_id: firstReplay.id }), 'not_found')
  await ok(rpc('hunt_route_delete', walker, { p_id: firstReplay.id }))
  await ok(rpc('private_hunt_reset', host, hunt))
  await ok(rpc('private_hunt_start', walker, { ...hunt, ...position }))
  assert.deepEqual(await ok(rpc('hunt_route_save', walker,
    { ...route, p_started_at: begun.started_at, p_points: points })), firstReplay)

  await refuses(rpc('todays_hunt_board', null, city))
  await Promise.all([1, 2, 3, 4].map(() => ok(rpc('todays_hunt_start', walker, city))))
  assert.equal(sql(`select count(*) from private.todays_hunt_clocks where user_id='${walker.id}'`), '1')
  assert.equal(sql(`select count(*) from private.todays_hunt_plays where user_id='${walker.id}'`), '0')
  const before = await ok(rpc('todays_hunt_board', walker, city))
  assert.equal(before.find(row => row.you).score, 0)
  const slots = JSON.parse(sql(`select jsonb_agg(jsonb_build_object('ordinal',s.ordinal,'answer',
      case when r.type='catch' then jsonb_build_object('caught',r.catch_count) else r.correct_answer end) order by s.ordinal)
    from private.todays_hunt_schedule s join private.quest_rules r on r.id=s.quest_id
    where s.city='taipei' and s.hunt_date=private.todays_hunt_date('taipei',now())`))
  for (const { ordinal, answer } of slots) {
    assert.equal((await ok(rpc('todays_hunt_attempt', walker, { ...city, p_ordinal: ordinal, p_answer: answer }))).ok, true)
  }
  const entry = (await ok(rpc('todays_hunt_board', walker, city))).find(row => row.you)
  assert(entry.finished && Number.isInteger(entry.time_s) && Object.keys(entry).length === 7)
  assert.equal(entry.score, 30)
  assert.equal((await ok(rpc('my_city', walker, city))).coins, 40)
  await refuses(rpc('friend_city', stranger, { ...city, p_user: walker.id }), 'not_friends')
  const upgrade = { ...city, p_vessel: 'bubble-tea', p_request_id: randomUUID() }
  const responses = await Promise.all([1, 2, 3, 4].map(() => ok(rpc('upgrade_city_capsule', walker, upgrade))))
  assert(responses.every(result => result.coins === 20 && result.capsules[0].level === 2 && result.capsules[0].copies === 0))
  assert.equal((await ok(rpc('my_city', walker, { p_city: 'singapore' }))).coins, 20)

  assert.equal(sql(`select wax_balls from public.player_game where user_id='${walker.id}'`), '0')
  assert.equal((await ok(rpc('game_state', walker)))[0].wax_balls, 9999)
  const [attempt] = await ok(rpc('landmark_start', walker, { ...position, p_waypost: post }))
  assert(attempt.attempt_id)
  // Use the post-cutover policy in the disposable clone without waiting out a wave.
  sql(`create or replace function private.game_flat_spawn_first_wave()
    returns bigint language sql immutable set search_path='' as 'select 0::bigint';
    do $BODY$
    declare
      wave record;
      revision private.game_spawn_revisions;
    begin
      select * into strict wave from private.game_wave_at(now());
      revision:=private.game_spawn_at(wave.starts_at);
      revision.config.spawn_chance:=1;
      insert into private.game_spawn_revisions values(wave.starts_at,revision.config,revision.rules,revision.places)
      on conflict(starts_at) do update set config=excluded.config;
      insert into public.corrupted_spots(city,timezone,lat,lng,habitat,source_ref)
      select 'Taipei','Asia/Taipei',${lat},${lng},'square','qa:capsule-rarity-jwt:'||gen_random_uuid()
      from generate_series(1,420);
    end $BODY$;`)
  const nearby = await ok(rpc('game_nearby', walker, position))
  assert(nearby.spawns.length > 0 && nearby.spawns.every(spawn => spawn.rarity === 'common'))
  const targets = JSON.parse(sql(`select jsonb_object_agg(tier,spawn_id) from (
    select distinct on (tier) s.spawn_id, private.corrupted_spawn_tier(s.spawn_id) as tier
    from public.corrupted_spots p cross join private.game_wave_at(now()) w
    cross join lateral private.resolve_spawn(p.id,w.wave) s
    where p.source_ref like 'qa:capsule-rarity-jwt:%'
    order by tier,s.spawn_id
  ) spawns`))
  for (const [tier, health] of [[0, 10], [1, 14], [2, 21]]) {
    assert(targets[tier])
    const [fight] = await ok(rpc('corrupted_fight_start', walker, { p_spawn: targets[tier], ...position }))
    assert.equal(fight.health, health)
    assert.equal(fight.max_health, health)
  }
  const dropVessels = ['photo-strip', 'bubble-tea', 'bento']
  sql(`insert into private.admin_members(user_id,role) values('${host.id}','owner');
    insert into private.game_speed_allowlist(user_id) values('${walker.id}') on conflict do nothing;
    delete from private.vessel_spawn_places where region_id in
      (select id from private.game_regions where id='taipei'
        union select parent_id from private.game_regions where id='taipei');
    update private.vessel_spawn_rules set rarity='common' where vessel in ('photo-strip','bubble-tea','bento');
    insert into private.vessel_spawn_places(region_id,vessel)
      values ('taipei','photo-strip'),('taipei','bubble-tea'),('taipei','bento');
    select private.stage_game_spawn((select starts_at from private.game_wave_at(now())));
    update private.waypost_levels set items='[{"kind":"vessel","chance":100,"min":2,"max":2}]';`)
  const region = sql("select coverage_id from private.game_regions where id='taipei'")
  const readiness = await ok(rpc('admin_builder_cities', host, { p_region: region }))
  assert.equal(readiness.city.settings.id, 'taipei')
  assert.equal(readiness.city.checks.spawns, true)
  const waypost = JSON.parse(sql(`select to_jsonb(w) from public.public_capsule_spots w
    where city_en='Taipei' and kind='common' and game_enabled order by id limit 1`))
  const spin = { p_id: waypost.id, p_lat: waypost.lat, p_lng: waypost.lng, p_accuracy: 10 }
  const [drop] = await ok(rpc('waypost_spin', walker, spin))
  assert(dropVessels.includes(drop.vessel_awarded) && drop.xp_gained > 0)
  assert.equal(sql(`select copies from public.owned_vessels where user_id='${walker.id}' and vessel='${drop.vessel_awarded}'`), '2')
  await refuses(rpc('waypost_spin', walker, spin), 'cooldown')
  console.log('Real JWT checks passed for replay access, city upgrades, hunt timing, zero-stock fights, capsule health 10/14/21, Waypost drops and city readiness.')
  await checkProfileNames()
} finally {
  sql(`delete from private.admin_members where user_id in (
      select id from auth.users where email like 'taipei-held-jwt-%@example.invalid');
    delete from private.game_speed_allowlist where user_id in (
      select id from auth.users where email like 'taipei-held-jwt-%@example.invalid');
    delete from auth.users where email like 'taipei-held-jwt-%@example.invalid'
      or email like 'profile-name-jwt-%@example.com';
    delete from public.corrupted_spots where source_ref like 'qa:capsule-rarity-jwt:%';`)
  assert.equal(sql("select count(*) from auth.users where email like 'profile-name-jwt-%@example.com'"), '0')
  assert.equal(sql("select count(*) from public.profiles where name='Taipei held JWT fixture'"), '0')
  assert.equal(sql("select count(*) from public.hunts where name_en='Taipei held JWT fixture'"), '0')
}
