// Run with the GC1 migration installed in the existing local Time Capsule stack.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHmac, randomUUID } from 'node:crypto'

const base = 'http://127.0.0.1:54321'
const db = 'supabase_db_time-capsule'
const storage = 'supabase_storage_time-capsule'
const localKey = name => execFileSync('docker', ['exec', storage, 'printenv', name], { encoding: 'utf8' }).trim()
const anon = localKey('ANON_KEY')
const service = localKey('SERVICE_KEY')
// Some existing local Storage containers accept only the legacy HMAC signing
// key, even though GoTrue and PostgREST use asymmetric session JWTs.
const storageSecret = localKey('AUTH_JWT_SECRET')
function storageJwt(user) {
  const claims = JSON.parse(Buffer.from(user.jwt.split('.')[1], 'base64url'))
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url')
  const signature = createHmac('sha256', storageSecret).update(header + '.' + payload).digest('base64url')
  return header + '.' + payload + '.' + signature
}
const sql = input => execFileSync('docker', ['exec', '-i', db, 'psql', '-XqAt', '-U', 'postgres',
  '-v', 'ON_ERROR_STOP=1'], { input, encoding: 'utf8' }).trim()

async function request(path, { jwt = anon, apiKey = anon, body, method = body === undefined ? 'GET' : 'POST',
  contentType = 'application/json' } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { apikey: apiKey, authorization: 'Bearer ' + jwt, 'content-type': contentType },
    body: body === undefined || contentType !== 'application/json' ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  })
  const text = await res.text()
  return { status: res.status, data: text ? JSON.parse(text) : null }
}
function ok(result) {
  assert(result.status >= 200 && result.status < 300, JSON.stringify(result))
  return result.data
}
const rpc = (user, name, body = {}) => request('/rest/v1/rpc/' + name, { jwt: user?.jwt, body })
const call = async (user, name, body) => ok(await rpc(user, name, body))
async function rejected(user, name, body, code) {
  const result = await rpc(user, name, body)
  const actual = result.status >= 400 ? result.data?.message : result.data?.error
  assert.equal(actual, code, JSON.stringify(result))
}
const admin = { jwt: service, apiKey: service }
const fixtureUsers = []
const uploads = []
const rosterFixtures = []

async function user(name) {
  const email = 'gc1-' + randomUUID() + '@example.test'
  const password = randomUUID()
  const created = ok(await request('/auth/v1/admin/users', {
    ...admin, body: { email, password, email_confirm: true },
  }))
  fixtureUsers.push(created.id)
  const session = ok(await request('/auth/v1/token?grant_type=password', { body: { email, password } }))
  assert.equal(session.user.id, created.id)
  assert.equal(session.access_token.split('.').length, 3)
  sql(`insert into public.profiles (id, name) values ('${created.id}', '${name}') on conflict (id) do nothing;`)
  return { id: created.id, jwt: session.access_token }
}

const openAt = new Date(Date.now() + 86_400_000 * 2).toISOString()
const deadline = new Date(Date.now() + 86_400_000).toISOString()
const createArgs = { p_name: 'GC1 test', p_vessel: 'dome', p_open_at: openAt, p_writing_deadline: deadline }
const create = (u, extra) => call(u, 'create_group_capsule', { ...createArgs, ...extra })
const byId = id => ({ p_id: id })
const byCode = group => ({ p_code: group.invite_code })
const room = (u, id) => call(u, 'group_capsule_room', byId(id))
const write = (u, id, text, extra) => call(u, 'write_group_capsule_page', { ...byId(id), p_message: text, ...extra })
const lists = u => call(u, 'list_group_capsules')
const hasCard = (list, id) => list.some(card => card.id === id)
const open = (u, id) => call(u, 'open_group_capsule', byId(id))
const expire = (...ids) => sql(`update private.group_capsules set writing_deadline = now() - interval '1 hour'
  where id in (${ids.map(id => "'" + id + "'").join(',')});`)
const reachOpenTime = (...ids) => sql(`update private.group_capsules set writing_deadline = now() - interval '2 hours',
  open_at = now() - interval '1 hour' where id in (${ids.map(id => "'" + id + "'").join(',')});`)

async function uploadVoice(u) {
  const path = u.id + '/' + randomUUID() + '.webm'
  ok(await request('/storage/v1/object/voice-notes/' + path, {
    jwt: storageJwt(u), contentType: 'audio/webm', body: new Uint8Array([0x1a, 0x45, 0xdf, 0xa3]),
  }))
  uploads.push(path)
  return path
}
const signVoice = (u, path) => request('/storage/v1/object/sign/voice-notes/' + path, {
  jwt: storageJwt(u), body: { expiresIn: 60 },
})
async function cannotSignVoice(u, path) {
  const result = await signVoice(u, path)
  assert(result.status >= 400, JSON.stringify(result))
}

try {
  const owner = await user('GC1 organizer')
  const writer = await user('GC1 writer')
  const recipient = await user('GC1 recipient')
  const linkWriter = await user('GC1 link writer')
  const stranger = await user('GC1 stranger')
  sql(`insert into public.friendships(user_id, friend_id) values
    ('${owner.id}', '${writer.id}'), ('${owner.id}', '${recipient.id}'), ('${writer.id}', '${stranger.id}');
    insert into public.owned_vessels(user_id, vessel, copies) values ('${owner.id}', 'musicbox', 1);`)
  const copies = () => Number(sql(`select copies from public.owned_vessels
    where user_id = '${owner.id}' and vessel = 'musicbox';`))

  assert((await rpc(null, 'list_group_capsules')).status >= 400)
  await rejected(owner, 'create_group_capsule', { ...createArgs, p_name: ' \t\n ' }, 'name_required')
  await rejected(owner, 'create_group_capsule', { ...createArgs, p_name: '字'.repeat(41) }, 'name_too_long')
  await rejected(owner, 'create_group_capsule', { ...createArgs, p_writing_deadline: openAt }, 'deadline_not_before_open')
  await rejected(owner, 'create_group_capsule', { ...createArgs, p_vessel: 'lantern' }, 'vessel_not_owned')
  await rejected(owner, 'create_group_capsule', { ...createArgs, p_recipient_id: stranger.id }, 'recipient_not_friend')
  await rejected(owner, 'create_group_capsule', { ...createArgs, p_invited: [stranger.id] }, 'invitee_not_friend')
  await rejected(owner, 'create_group_capsule', {
    ...createArgs, p_recipient_id: recipient.id, p_invited: [recipient.id],
  }, 'recipient_cannot_write')

  const one = await create(owner, {
    p_name: '字'.repeat(40), p_recipient_id: recipient.id, p_invited: [writer.id, writer.id], p_message: 'Organizer page',
  })
  assert.match(one.invite_code, /^[0-9a-f]{32}$/)
  const initial = await room(writer, one.id)
  assert.equal(initial.writer_count, 2)
  assert.equal(initial.page_count, 1)
  assert.equal(initial.i_joined, false)
  assert.equal(initial.may_seal, false)
  assert(!JSON.stringify(initial).includes('Organizer page'))
  assert.deepEqual(await lists(recipient), { writing: [], inbox: [], sent: [] })
  assert.deepEqual(await lists(stranger), { writing: [], inbox: [], sent: [] })
  assert(hasCard((await lists(writer)).writing, one.id))
  assert(!JSON.stringify(await lists(writer)).includes(one.invite_code))
  await rejected(recipient, 'group_capsule_room', byId(one.id), 'group_not_found')
  await rejected(recipient, 'group_capsule_invite_preview', byCode(one), 'group_not_found')
  await rejected(recipient, 'join_group_capsule', byCode(one), 'recipient_cannot_write')
  await rejected(recipient, 'open_group_capsule', byId(one.id), 'group_not_found')
  await rejected(stranger, 'open_group_capsule', byId(one.id), 'group_not_found')
  assert.deepEqual(ok(await request('/rest/v1/capsules?id=eq.' + one.id, { jwt: recipient.jwt })), [])
  for (const actor of [owner, writer, recipient, stranger]) {
    assert((await request('/rest/v1/group_capsule_pages', { jwt: actor.jwt })).status >= 400)
    const privateTable = await fetch(base + '/rest/v1/group_capsule_pages', {
      headers: { apikey: anon, authorization: 'Bearer ' + actor.jwt, 'accept-profile': 'private' },
    })
    assert(privateTable.status >= 400)
  }

  const preview = await call(linkWriter, 'group_capsule_invite_preview', byCode(one))
  assert.equal(preview.recipient.id, recipient.id)
  assert.equal(preview.organizer.id, owner.id)
  assert.equal(preview.writer_count, 2)
  assert.equal(preview.still_writing, true)
  assert(!('id' in preview))
  await call(linkWriter, 'join_group_capsule', byCode(one))
  await call(linkWriter, 'join_group_capsule', byCode(one))
  assert.equal(sql(`select count(*) from public.friendships
    where user_id = '${linkWriter.id}' or friend_id = '${linkWriter.id}';`), '0')
  await write(linkWriter, one.id, 'Leaving page')
  await call(linkWriter, 'leave_group_capsule', byId(one.id))
  assert(!hasCard((await lists(linkWriter)).writing, one.id))
  assert.equal((await room(owner, one.id)).page_count, 1)
  await rejected(owner, 'leave_group_capsule', byId(one.id), 'organizer_cannot_leave')
  await call(writer, 'invite_group_capsule_friends', { ...byId(one.id), p_invited: [stranger.id] })
  assert(hasCard((await lists(stranger)).writing, one.id))
  await write(stranger, one.id, 'Removed page')
  await rejected(writer, 'remove_group_capsule_writer', { ...byId(one.id), p_writer_id: stranger.id }, 'organizer_only')
  await call(owner, 'remove_group_capsule_writer', { ...byId(one.id), p_writer_id: stranger.id })
  await rejected(stranger, 'join_group_capsule', byCode(one), 'group_not_found')
  await rejected(writer, 'invite_group_capsule_friends', {
    ...byId(one.id), p_invited: [stranger.id],
  }, 'writer_removed')
  assert(!hasCard((await lists(stranger)).writing, one.id))
  assert.equal((await room(owner, one.id)).page_count, 1)
  await rejected(writer, 'cancel_group_capsule', byId(one.id), 'organizer_only')
  await rejected(writer, 'seal_group_capsule', byId(one.id), 'seal_forbidden')

  assert.equal(await call(writer, 'read_my_group_capsule_page', byId(one.id)), null)
  await rejected(writer, 'write_group_capsule_page', { ...byId(one.id), p_message: 'x'.repeat(501) }, 'message_too_long')
  await rejected(writer, 'write_group_capsule_page', { ...byId(one.id), p_drawing: 'data:image/jpeg;base64,AA' }, 'invalid_drawing')
  await rejected(writer, 'write_group_capsule_page', { ...byId(one.id), p_photo: 'invalid' }, 'invalid_photo')
  const voice = await uploadVoice(writer)
  await rejected(owner, 'write_group_capsule_page', {
    ...byId(one.id), p_voice_path: voice, p_voice_ms: 1000,
  }, 'invalid_voice_path')
  const media = {
    p_drawing: 'data:image/png;base64,AA==', p_photo: 'data:image/jpeg;base64,AA==',
    p_voice_path: voice, p_voice_ms: 1000,
  }
  await write(writer, one.id, 'first page', media)
  await write(writer, one.id, 'replacement page', media)
  assert.equal((await call(writer, 'read_my_group_capsule_page', byId(one.id))).message, 'replacement page')
  assert.equal((await call(owner, 'read_my_group_capsule_page', byId(one.id))).message, 'Organizer page')
  await cannotSignVoice(writer, voice)
  await cannotSignVoice(recipient, voice)
  const regularArgs = { p_recipient: recipient.id, p_vessel: 'dome', p_hint: '', p_open_at: openAt }
  await rejected(writer, 'send_capsule', {
    ...regularArgs, p_recipient: writer.id, p_message: 'same voice', p_voice: voice, p_voice_ms: 1000,
  }, 'voice already attached')

  const sealed = await call(owner, 'seal_group_capsule', byId(one.id))
  assert.equal(sealed.status, 'sealed')
  assert.equal((await call(owner, 'seal_group_capsule', byId(one.id))).sealed_at, sealed.sealed_at)
  await rejected(writer, 'read_my_group_capsule_page', byId(one.id), 'group_sealed')
  await rejected(writer, 'write_group_capsule_page', { ...byId(one.id), p_message: 'late' }, 'group_sealed')
  await rejected(linkWriter, 'join_group_capsule', byCode(one), 'group_sealed')
  assert.equal((await call(linkWriter, 'group_capsule_invite_preview', byCode(one))).still_writing, false)
  assert(hasCard((await lists(recipient)).inbox, one.id))
  assert(!hasCard((await lists(recipient)).sent, one.id))
  assert(hasCard((await lists(writer)).sent, one.id))
  await rejected(recipient, 'open_group_capsule', byId(one.id), 'locked')
  reachOpenTime(one.id)
  const openedOne = await open(recipient, one.id)
  assert.deepEqual(openedOne.pages.map(page => page.writer_id), [owner.id, writer.id])
  assert.deepEqual(openedOne.pages.map(page => page.message), ['Organizer page', 'replacement page'])
  assert.deepEqual(openedOne.pages[1], {
    writer_id: writer.id, writer: openedOne.pages[1].writer, message: 'replacement page',
    drawing: media.p_drawing, photo: media.p_photo, voice_path: voice, voice_ms: 1000,
  })
  assert.equal((await open(recipient, one.id)).opened_at, openedOne.opened_at)
  const sent = (await lists(owner)).sent.find(card => card.id === one.id)
  assert.equal(sent.opened_at, openedOne.opened_at)
  assert.equal(sent.seen_at, openedOne.opened_at)
  assert(ok(await signVoice(recipient, voice)).signedURL)
  await cannotSignVoice(writer, voice)
  await cannotSignVoice(stranger, voice)

  const many = await create(owner, { p_vessel: 'musicbox', p_invited: [writer.id, recipient.id] })
  assert.equal(copies(), 1)
  await rejected(owner, 'create_group_capsule', { ...createArgs, p_vessel: 'musicbox' }, 'no_copies')
  await rejected(owner, 'send_capsule', { ...regularArgs, p_vessel: 'musicbox', p_message: 'reserved' }, 'no_copies')
  await rejected(owner, 'seal_group_capsule', byId(many.id), 'no_pages')
  await rejected(writer, 'seal_group_capsule', byId(many.id), 'seal_forbidden')
  const manyVoice = await uploadVoice(writer)
  await write(writer, many.id, 'First reader', { p_voice_path: manyVoice, p_voice_ms: 1000 })
  await write(owner, many.id, 'Second reader')
  const seals = await Promise.all([call(writer, 'seal_group_capsule', byId(many.id)), call(owner, 'seal_group_capsule', byId(many.id))])
  assert.equal(seals[0].sealed_at, seals[1].sealed_at)
  assert.equal(copies(), 0)
  assert(hasCard((await lists(writer)).inbox, many.id))
  assert(hasCard((await lists(writer)).sent, many.id))
  assert(!hasCard((await lists(recipient)).inbox, many.id))
  assert(hasCard((await lists(recipient)).sent, many.id))
  await rejected(writer, 'open_group_capsule', byId(many.id), 'locked')
  reachOpenTime(many.id)
  await rejected(recipient, 'open_group_capsule', byId(many.id), 'group_not_found')
  assert.deepEqual((await open(writer, many.id)).opened_by.map(row => row.profile.id), [writer.id])
  await cannotSignVoice(owner, manyVoice)
  assert(ok(await signVoice(writer, manyVoice)).signedURL)
  const openedMany = await open(owner, many.id)
  assert.deepEqual(openedMany.opened_by.map(row => row.profile.id), [writer.id, owner.id])
  assert.deepEqual(openedMany.pages.map(page => page.writer_id), [owner.id, writer.id])
  assert.equal((await open(owner, many.id)).opened_at, openedMany.opened_at)
  assert(ok(await signVoice(owner, manyVoice)).signedURL)

  sql(`update public.owned_vessels set copies = 2 where user_id = '${owner.id}' and vessel = 'musicbox';`)
  const cancelled = await create(owner, { p_vessel: 'musicbox', p_message: 'Cancelled' })
  assert.equal((await call(owner, 'cancel_group_capsule', byId(cancelled.id))).status, 'cancelled')
  assert.equal((await room(owner, cancelled.id)).status, 'cancelled')
  assert(!hasCard((await lists(owner)).writing, cancelled.id))
  assert.equal(copies(), 2)
  const automatic = await create(owner, { p_recipient_id: recipient.id, p_vessel: 'musicbox', p_message: 'Auto sealed' })
  const empty = await create(owner, { p_vessel: 'musicbox' })
  expire(automatic.id, empty.id)
  await rejected(owner, 'write_group_capsule_page', { ...byId(empty.id), p_message: 'Late' }, 'group_cancelled')
  assert.equal(sql(`select status from private.group_capsules where id = '${empty.id}';`), 'cancelled')
  const autoInbox = (await lists(recipient)).inbox.find(card => card.id === automatic.id)
  assert(new Date(autoInbox.sealed_at).getTime() === new Date(autoInbox.writing_deadline).getTime())
  assert.equal(copies(), 1)
  await rejected(owner, 'write_group_capsule_page', { ...byId(automatic.id), p_message: 'Late' }, 'group_sealed')
  assert.equal(copies(), 1)

  const capacity = await create(owner)
  for (let i = 0; i < 49; i++) rosterFixtures.push(randomUUID())
  sql(`insert into auth.users (id) select unnest(array[${rosterFixtures.map(id => "'" + id + "'").join(',')}]::uuid[]);
    insert into public.profiles(id, name) select id, 'GC1 capacity' from auth.users
      where id in (${rosterFixtures.map(id => "'" + id + "'").join(',')}) on conflict (id) do nothing;
    insert into public.friendships(user_id, friend_id) select '${owner.id}', id from public.profiles
      where id in (${rosterFixtures.map(id => "'" + id + "'").join(',')});`)
  await rejected(owner, 'create_group_capsule', { ...createArgs, p_invited: [...rosterFixtures, writer.id] }, 'too_many_writers')
  await call(owner, 'invite_group_capsule_friends', { ...byId(capacity.id), p_invited: rosterFixtures.slice(0, 48) })
  const finalJoins = await Promise.all([rpc(writer, 'join_group_capsule', byCode(capacity)), rpc(linkWriter, 'join_group_capsule', byCode(capacity))])
  assert.equal(finalJoins.filter(result => result.status < 300).length, 1)
  assert.equal(finalJoins.find(result => result.status >= 400).data.message, 'too_many_writers')
  assert.equal((await room(owner, capacity.id)).writer_count, 50)

  const legacyVoice = await uploadVoice(owner)
  const normal = await call(owner, 'send_capsule', {
    ...regularArgs, p_message: 'Legacy letter', p_voice: legacyVoice, p_voice_ms: 1000,
  })
  await rejected(owner, 'write_group_capsule_page', {
    ...byId(capacity.id), p_voice_path: legacyVoice, p_voice_ms: 1000,
  }, 'voice_already_attached')
  const prediction = await call(owner, 'send_capsule', {
    ...regularArgs, p_message: '', p_kind: 'prediction', p_prediction: 'Legacy prediction',
  })
  const stop = { type: 'arrive', location_lat: 25.033667, location_lng: 121.564810, name: 'Trail fixture' }
  const trail = await call(owner, 'send_capsule', { ...regularArgs, p_message: 'Trail letter', p_route: [stop] })
  const regularRows = user => request('/rest/v1/capsules?id=in.(' + [normal, prediction, trail].join(',') + ')', { jwt: user.jwt })
  assert.equal(ok(await regularRows(owner)).length, 3)
  assert.equal(ok(await regularRows(recipient)).length, 3)
  assert.equal(ok(await regularRows(stranger)).length, 0)
  const hiddenContent = await request('/rest/v1/capsule_contents?id=eq.' + normal, { jwt: recipient.jwt })
  assert(hiddenContent.status >= 400)
  await rejected(recipient, 'open_capsule', byId(normal), 'not yet')
  await call(recipient, 'mark_seen', byId(normal))
  assert(ok(await regularRows(recipient)).find(row => row.id === normal).seen_at)
  await cannotSignVoice(recipient, legacyVoice)
  sql(`update public.capsules set open_at = now() - interval '1 second' where id in ('${normal}', '${prediction}', '${trail}');`)
  assert.equal((await call(recipient, 'open_capsule', byId(normal)))[0].message, 'Legacy letter')
  assert(ok(await signVoice(recipient, legacyVoice)).signedURL)
  assert.equal((await call(recipient, 'open_capsule', byId(prediction)))[0].prediction, 'Legacy prediction')
  await call(recipient, 'set_prediction_verdict', { ...byId(prediction), p_verdict: true })
  assert.equal((await call(owner, 'prediction_for_sender', byId(prediction)))[0].verdict, true)
  await rejected(recipient, 'open_capsule', byId(trail), 'route incomplete')
  const [quest] = await call(recipient, 'route_progress', { p_capsule: trail })
  assert.equal((await call(recipient, 'route_attempt', { p_capsule: trail, p_payload: {
    quest_id: quest.quest_id, lat: stop.location_lat, lng: stop.location_lng, accuracy: 10,
  } })).done, true)
  assert.equal((await call(recipient, 'open_capsule', byId(trail)))[0].message, 'Trail letter')
  console.log('PASS: real JWT group privacy, room and Home, deadline settlement, stock and concurrency, voice, and 1→1 regressions')
} finally {
  try {
    if (uploads.length) ok(await request('/storage/v1/object/voice-notes', {
      ...admin, method: 'DELETE', body: { prefixes: uploads },
    }))
  } finally {
    const owners = fixtureUsers.map(id => "'" + id + "'").join(',')
    if (owners) {
      // The existing Trail delete trigger needs the database owner's access
      // to private quest tables. Remove only the fixture capsules here.
      sql(`delete from public.capsules where sender in (${owners});`)
    }
    for (const id of fixtureUsers) ok(await request('/auth/v1/admin/users/' + id, { ...admin, method: 'DELETE' }))
    const ids = [...fixtureUsers, ...rosterFixtures].map(id => "'" + id + "'").join(',')
    if (ids) {
      sql(`delete from auth.users where id in (${ids});`)
      assert.equal(sql(`select count(*) from public.profiles where id in (${ids});`), '0')
      assert.equal(sql(`select count(*) from private.group_capsules where organizer_id in (${ids});`), '0')
      assert.equal(sql(`select count(*) from storage.objects where owner_id in (${ids});`), '0')
    }
  }
}
