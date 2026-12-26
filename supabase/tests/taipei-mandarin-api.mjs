// Run with the existing local Auth and REST services pointed at the isolated
// Mandarin test database and the original database preserved under its test name.
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { promisify } from 'node:util'

const db = 'supabase_db_time-capsule'
const rest = 'http://supabase_rest_time-capsule:3000'
const auth = 'http://supabase_auth_time-capsule:9999'
const run = promisify(execFile)
const checkMisses = process.argv.includes('--learning-misses')
const sql = (input, database = 'postgres') => execFileSync('docker', ['exec', '-i', db,
  'psql', '-U', 'postgres', '-d', database, '-XqAt', '-v', 'ON_ERROR_STOP=1'],
{ input, encoding: 'utf8' }).trim()

assert.equal(sql("select exists(select from pg_database where datname='tc_taipei_preserved_postgres')", 'template1'), 't',
  'Run only with the original database preserved')

function request(url, body, jwt) {
  const config = [
    'silent', 'show-error', 'max-time = 15', 'write-out = "\\n%{http_code}"',
    'header = "Content-Type: application/json"',
    jwt && `header = "Authorization: Bearer ${jwt}"`,
    `url = "${url}"`,
    body !== undefined && `data = ${JSON.stringify(JSON.stringify(body))}`,
  ].filter(Boolean).join('\n')
  return new Promise((resolve, reject) => {
    const child = execFile('docker', ['exec', '-i', db, 'curl', '--config', '-'], (error, raw) => {
      if (error) return reject(error)
      try {
        const newline = raw.lastIndexOf('\n')
        resolve({ status: Number(raw.slice(newline + 1)), body: JSON.parse(raw.slice(0, newline) || 'null') })
      } catch (parseError) {
        reject(parseError)
      }
    })
    child.stdin.end(config)
  })
}

async function ok(result) {
  const { status, body } = await result
  assert(status >= 200 && status < 300, JSON.stringify(body))
  return body
}

async function expectError(result, message) {
  const { status, body } = await result
  assert(status >= 400, JSON.stringify(body))
  if (message) assert.equal(body.message, message)
}

async function player() {
  const id = randomUUID()
  const email = `mandarin-test-${id}@example.invalid`
  const password = randomUUID()
  sql(`insert into auth.users(id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      confirmation_token, recovery_token, email_change, email_change_token_new, created_at, updated_at)
    values ('${id}', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
      '${email}', extensions.crypt('${password}', extensions.gen_salt('bf')),
      now(), '', '', '', '', now(), now());
    insert into public.profiles(id, name) values ('${id}', 'Mandarin JWT fixture') on conflict (id) do nothing;`)
  const session = await ok(request(auth + '/token?grant_type=password', { email, password }))
  assert.equal(session.user.id, id)
  return { id, jwt: session.access_token }
}

const rpc = (name, jwt, body) => request(rest + '/rpc/' + name, body, jwt)
const city = { p_city: 'taipei' }
const wordStats = user => JSON.parse(sql(`
  select coalesce(jsonb_agg(to_jsonb(s) order by s.word_id), '[]')
  from private.todays_hunt_mandarin_word_stats s where s.user_id = '${user.id}'`))

try {
  const [first, second] = await Promise.all([player(), player()])
  await expectError(rpc('my_learning', null, city))
  await expectError(request(rest + '/todays_hunt_mandarin_completions?select=*', undefined, first.jwt))
  await expectError(rpc('my_learning', first.jwt, { p_city: 'macau' }), 'bad_city')

  const draft = await ok(rpc('todays_hunt', first.jwt, city))
  assert(draft.quests.every(quest => !quest.lesson))

  sql("update private.mandarin_words set status='published'; update private.mandarin_lessons set status='published';")
  const [hunt, otherHunt] = await Promise.all([first, second].map(user => ok(rpc('todays_hunt', user.jwt, city))))
  assert.deepEqual(hunt, otherHunt)
  const [one, two, three] = hunt.quests
  assert(one.lesson && two.lesson && !three.lesson)
  assert.notEqual(one.lesson.lesson_id, two.lesson.lesson_id)

  const args = { ...city, p_ordinal: 1, p_lesson_id: one.lesson.lesson_id }
  await expectError(rpc('todays_hunt_lesson_done', first.jwt,
    { ...args, p_lesson_id: two.lesson.lesson_id }), 'lesson_unavailable')
  await expectError(rpc('todays_hunt_lesson_done', first.jwt, { ...args, p_ordinal: 3 }), 'bad_ordinal')

  if (checkMisses) {
    const miss = (jwt, payload) => rpc('todays_hunt_lesson_miss', jwt, payload)
    const missArgs = { ...args, p_attempt_id: randomUUID() }
    await expectError(miss(null, missArgs))
    await expectError(miss(first.jwt, { ...missArgs, p_city: 'hongkong' }), 'bad_city')
    await expectError(miss(first.jwt, { ...missArgs, p_ordinal: 3 }), 'bad_ordinal')
    await expectError(miss(first.jwt, { ...missArgs, p_lesson_id: two.lesson.lesson_id }), 'lesson_unavailable')
    await expectError(miss(first.jwt, { ...missArgs, p_attempt_id: null }), 'bad_attempt_id')
    await expectError(request(rest + '/todays_hunt_mandarin_misses?select=*', undefined, first.jwt))
    await expectError(request(rest + '/todays_hunt_mandarin_word_stats?select=*', undefined, first.jwt))

    for (const result of await Promise.all(Array.from({ length: 5 }, () => ok(miss(first.jwt, missArgs))))) {
      assert.deepEqual(result, { recorded: true })
    }
    const firstMiss = wordStats(first)
    assert.deepEqual(firstMiss.map(row => row.word_id), [...new Set(one.lesson.answer)].sort())
    assert(firstMiss.length > 0 && firstMiss.every(row => row.times_seen === 1 &&
      row.times_right === 0 && row.times_missed === 1 && Number.isFinite(Date.parse(row.last_seen))))
    assert.deepEqual(wordStats(second), [])
    assert.deepEqual(await ok(miss(first.jwt, missArgs)), { recorded: true })
    assert.deepEqual(wordStats(first), firstMiss)
    assert.deepEqual(await ok(miss(first.jwt, { ...missArgs, p_attempt_id: randomUUID() })), { recorded: true })
    assert.deepEqual(await ok(miss(second.jwt, missArgs)), { recorded: true })
    const otherMiss = wordStats(second)
    assert.equal(otherMiss.length, firstMiss.length)
    assert(otherMiss.every(row => row.times_missed === 1))
    assert.equal((await ok(rpc('todays_hunt', first.jwt, city))).quests[0].lesson.done, false)
  }

  for (const result of await Promise.all(Array.from({ length: 5 },
    () => ok(rpc('todays_hunt_lesson_done', first.jwt, args))))) {
    assert.deepEqual(result, { done: true })
  }

  const progress = await ok(rpc('my_learning', first.jwt, city))
  assert.deepEqual(progress.words.map(word => word.id).sort(), [...one.lesson.answer].sort())
  assert(progress.words.every(word => Number.isFinite(Date.parse(word.learned_at))))
  assert.equal(progress.streak, 0)
  assert.equal(progress.hunts_done, 0)
  assert.equal(progress.topics[0].known, progress.words.length)
  assert.equal(progress.topics[0].total, 30)
  assert.deepEqual((await ok(rpc('my_learning', second.jwt, city))).words, [])
  assert.equal((await ok(rpc('todays_hunt', first.jwt, city))).quests[0].lesson.done, true)
  assert.equal((await ok(rpc('todays_hunt', second.jwt, city))).quests[0].lesson.done, false)
  assert.equal(sql(`select count(*) from private.todays_hunt_mandarin_completions where user_id='${first.id}'`), '1')
  assert.equal(sql(`select count(*) from private.todays_hunt_plays where user_id='${first.id}'`), '0')
  assert.equal(sql(`select count(*) from private.sticker_wallets where user_id='${first.id}' and gold_coins<>0`), '0')

  if (checkMisses) {
    const correctAfterMiss = wordStats(first)
    assert(correctAfterMiss.length > 0 && correctAfterMiss.every(row => row.times_seen === 1 &&
      row.times_right === 1 && row.times_missed === 2))
    assert.equal(correctAfterMiss[0].last_seen, sql(`
      select to_jsonb(completed_at) #>> '{}' from private.todays_hunt_mandarin_completions
      where user_id = '${first.id}'`))
    assert.deepEqual(await ok(rpc('todays_hunt_lesson_done', first.jwt, args)), { done: true })
    assert.deepEqual(wordStats(first), correctAfterMiss)

    // Twenty-two new, concurrent taps compete for the remaining 18 slots.
    const capped = await Promise.all(Array.from({ length: 22 }, () =>
      ok(rpc('todays_hunt_lesson_miss', first.jwt, { ...args, p_attempt_id: randomUUID() }))))
    assert(capped.every(result => result.recorded === true))
    assert.equal(sql(`select count(*) from private.todays_hunt_mandarin_misses where user_id = '${first.id}'`), '20')
    assert(wordStats(first).every(row => row.times_seen === 1 && row.times_right === 1 && row.times_missed === 20))
    assert.deepEqual(await ok(rpc('todays_hunt_lesson_miss', first.jwt,
      { ...args, p_ordinal: 2, p_lesson_id: two.lesson.lesson_id, p_attempt_id: randomUUID() })),
    { recorded: true })
    assert.equal(sql(`select count(*) from private.todays_hunt_mandarin_misses
      where user_id = '${first.id}' and ordinal = 2`), '1')

    sql(`delete from public.profiles where id = '${second.id}'`)
    await expectError(rpc('todays_hunt_lesson_miss', second.jwt,
      { ...args, p_attempt_id: randomUUID() }), 'profile_required')
    assert.deepEqual(wordStats(second), [])
  }

  await run('docker', ['exec', db, 'psql', '-U', 'postgres', '-d', 'postgres', '-XqAt',
    '-v', 'ON_ERROR_STOP=1', '-c', `delete from auth.users where id in ('${first.id}','${second.id}')`])
  assert.equal(sql("select count(*) from auth.users where email like 'mandarin-test-%@example.invalid'"), '0')
  assert.equal(sql("select count(*) from public.profiles where name='Mandarin JWT fixture'"), '0')
  assert.equal(sql('select count(*) from private.todays_hunt_mandarin_completions'), '0')
  if (checkMisses) {
    assert.equal(sql('select count(*) from private.todays_hunt_mandarin_misses'), '0')
    assert.equal(sql('select count(*) from private.todays_hunt_mandarin_word_stats'), '0')
    console.log('Learning misses real JWT checks passed for concurrent retries, privacy, counters, and account deletion.')
  }
  console.log('Mandarin real JWT checks passed for two players, concurrent booking and completion, access, and cleanup.')
} finally {
  sql("delete from auth.users where email like 'mandarin-test-%@example.invalid';")
}
