// Run against the existing Time Capsule Auth and REST services while their
// postgres database is an isolated copy containing the current migrations and the published seed.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'

const db = 'supabase_db_time-capsule'
const auth = 'http://supabase_auth_time-capsule:9999'
const rest = 'http://supabase_rest_time-capsule:3000'
const sql = (input, database = 'postgres') => execFileSync('docker', ['exec', '-i', db,
  'psql', '-U', 'postgres', '-d', database, '-qAt', '-v', 'ON_ERROR_STOP=1'],
{ input, encoding: 'utf8' }).trim()
const literal = value => "'" + String(value).replaceAll("'", "''") + "'"

assert.equal(sql("select exists(select from pg_database where datname='tc294_preserved_postgres')", 'template1'), 't',
  'Run only in the isolated Time Capsule database')
assert.equal(sql("select count(*) from private.question_pool where sticker_id is not null and status='published' and source_url<>'https://example.invalid'"), '96')

function request(url, body, jwt) {
  const config = [
    'silent', 'show-error', 'max-time = 15', 'write-out = "\\n%{http_code}"',
    'header = "Content-Type: application/json"',
    jwt && `header = "Authorization: Bearer ${jwt}"`,
    `url = "${url}"`, `data = ${JSON.stringify(JSON.stringify(body))}`,
  ].filter(Boolean).join('\n')
  const raw = execFileSync('docker', ['exec', '-i', db, 'curl', '--config', '-'],
    { input: config, encoding: 'utf8' })
  const last = raw.lastIndexOf('\n')
  return { status: Number(raw.slice(last + 1)), data: JSON.parse(raw.slice(0, last) || 'null') }
}

function ok(result) {
  assert(result.status >= 200 && result.status < 300, JSON.stringify(result.data))
  return result.data
}

function rpc(token, name, body = {}) { return request(rest + '/rpc/' + name, body, token) }
function call(token, name, body = {}) { return ok(rpc(token, name, body)) }
function error(result, message) {
  assert(result.status >= 400)
  assert.equal(result.data.message, message)
}

function person(label) {
  const id = randomUUID()
  const email = `tc294-jwt-${label}-${id}@example.invalid`
  const password = randomUUID()
  // Confirm the disposable account directly. GoTrue verifies the password
  // and issues the same signed access token used by an ordinary sign-in.
  sql(`insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
      confirmation_token, recovery_token, email_change, email_change_token_new, created_at, updated_at)
    values (${literal(id)}, '00000000-0000-0000-0000-000000000000','authenticated','authenticated',
      ${literal(email)}, extensions.crypt(${literal(password)},extensions.gen_salt('bf')),
      now(),'','','','',now(),now());`)
  const session = ok(request(auth + '/token?grant_type=password', { email, password }))
  assert.equal(session.user.id, id)
  assert.equal(session.access_token.split('.').length, 3)
  return { id, token: session.access_token }
}

const editor = person('editor')
const player = person('player')
const E = editor.token
const P = player.token
sql(`insert into public.profiles(id,name,can_create_hunts) values
  (${literal(editor.id)},'TC294 Editor',true), (${literal(player.id)},'TC294 Player',false)
  on conflict (id) do update set can_create_hunts=excluded.can_create_hunts;
insert into private.admin_members(user_id,role) values (${literal(editor.id)},'owner');
update private.stickers_config set enabled=false;`)
error(rpc(P, 'sticker_wallet'), 'stickers_disabled')
const linkedTaipei = sql("select string_agg(quote_literal(id), ',') from private.question_pool where city='taipei' and sticker_id is not null and status='published'")
sql(`update private.question_pool set status='draft' where id in (${linkedTaipei});`)
const unlinked = call(P, 'todays_hunt', { p_city: 'taipei' })
sql(`update private.question_pool set status='published' where id in (${linkedTaipei});`)
assert(unlinked.quests.every(q => !('sticker' in q)))
sql(`update private.stickers_config set enabled=true;
insert into private.sticker_wallets(user_id,gold_coins) values (${literal(player.id)},5000);`)
assert.deepEqual(call(P,'todays_hunt',{p_city:'taipei'}), unlinked)

const catalogue = call(P, 'sticker_catalogue')
assert.deepEqual(catalogue.pack.odds, {grey:85,blue:12,yellow:2.7,orange:0.3})
for (const id of ['taipei','hongkong','macau','singapore']) {
  const city = catalogue.cities.find(city => city.city_id === id)
  assert.equal(city.stickers.length,12)
  const tally = {grey:0,blue:0,yellow:0,orange:0}
  for (const s of city.stickers) {
    tally[s.colour]++
    assert.equal(s.kind,s.vessel_id.startsWith('phrase-') ? 'phrase' : 'thing')
  }
  assert.deepEqual(tally,{grey:6,blue:3,yellow:2,orange:1})
}
for (const pack of catalogue.packs) {
  const args = {p_city_id:pack.pack_id,p_request_id:randomUUID()}
  const receipt = call(P,'buy_sticker_pack',args)
  assert.deepEqual(call(P,'buy_sticker_pack',args),receipt)
  assert.equal(receipt.stickers.length, catalogue.pack.size)
  for (const draw of receipt.stickers) {
    const sticker = catalogue.cities.find(city => city.city_id === draw.city_id)
      ?.stickers.find(sticker => sticker.vessel_id === draw.vessel_id)
    assert.equal(draw.series,pack.series)
    assert.equal(draw.kind,sticker?.kind)
  }
}
assert.equal(call(P,'sticker_wallet').gold_coins,5000-catalogue.packs.length*catalogue.pack.cost)
for (const row of call(P,'sticker_wallet').owned)
  assert.equal(row.kind,row.vessel_id.startsWith('phrase-') ? 'phrase' : 'thing')

const pin = JSON.parse(sql(`select jsonb_build_object('id', id,'lat',lat,'lng',lng)
  from public.public_capsule_spots where place='taipei101' and kind='landmark' and game_enabled limit 1`))
const point = { location_lat: pin.lat, location_lng: pin.lng }
const loc = { p_lat: pin.lat, p_lng: pin.lng, p_accuracy: 5 }
const question = { city:'taipei', type:'question', kind:'choice', place_zh:'驗證',place_en:'TC294 test',
  prompt_zh:'哪一個？',prompt_en:'Which one?',choices:[{zh:'甲',en:'A'},{zh:'乙',en:'B'}],
  source_url:'https://example.invalid',checked_on:'2026-12-11',answer:0, ...point }
error(rpc(P,'admin_question_pool_save',{payload:question}),'forbidden')
error(rpc(E,'admin_question_pool_save',{payload:{...question,sticker_id:'phrase-zou-san'}}),'invalid_sticker')
error(rpc(E,'admin_question_pool_save',{payload:{...question,sticker_id:[]}}),'invalid_sticker')
const saved = call(E,'admin_question_pool_save',{payload:{...question,sticker_id:'phrase-zan'}})
assert.equal(saved.sticker_id,'phrase-zan')
assert(!('answer' in saved))
const cursor = sql(`select max(id::text) from private.question_pool where city='taipei'
  and status='draft' and id<${literal(saved.id)}`) || null
const listed = call(E,'admin_question_pool_list',{city:'taipei',filter:'draft',cursor}).items.find(q=>q.id===saved.id)
assert.equal(listed?.sticker_id,'phrase-zan')
assert(!('answer' in listed))
assert.equal(call(E,'admin_question_pool_save',{payload:{id:saved.id,prompt_en:'Which option?'}}).sticker_id,'phrase-zan')
assert.equal(call(E,'admin_question_pool_save',{payload:{id:saved.id,sticker_id:null}}).sticker_id,null)
const activity = call(E,'admin_activity',{p_limit:10,p_before:null}).find(a=>a.target_id===saved.id && a.action==='question_pool.edit')
assert.equal(call(E,'admin_undo',{p_action_id:activity.id}).sticker_id,'phrase-zan')
const date = call(E,'admin_question_pool_set_status',{id:saved.id,status:'published'})
assert.equal(date.status,'published')
const price = { city:'taipei',type:'price',place_zh:'驗證',place_en:'TC294 price test',prompt_zh:'多少？',prompt_en:'How much?',
  currency:'NT$',rate:32,local_amount:320,source_url:'https://example.invalid',checked_on:'2026-12-11',...point,location_lat:pin.lat+0.00035 }
error(rpc(E,'admin_question_pool_save',{payload:{...price,sticker_id:'phrase-zan'}}),'invalid_sticker')
const thing = call(E,'admin_question_pool_save',{payload:{...price,sticker_id:'lu-rou-fan'}})
call(E,'admin_question_pool_set_status',{id:thing.id,status:'published'})

const startTime = new Date(Date.now()-60_000).toISOString()
const endTime = new Date(Date.now()+3_600_000).toISOString()
const editorHunt = call(E,'private_hunt_create',{p_draft:{
  name:'TC294 Private', route_mode:'ordered', leaderboard_visible:false, starts_at:startTime, ends_at:endTime,
  guide_mode:'fixed', guide_lat:pin.lat, guide_lng:pin.lng,
}})
for (const [index,[type,id]] of [['question',saved.id],['price',thing.id]].entries()) {
  call(E,'private_hunt_quest_save',{p_hunt:editorHunt.id,p_quest:{
    type, pool_id:id, ordinal:index+1, points:10, name:'TC294',...point,
  }})
}
const checkQuiz = q => {
  assert.equal(q.sticker,'phrase-zan')
  assert.equal(q.sticker_colour,'grey')
  assert(!('correct_answer' in q))
}
const edit = call(E,'private_hunt_edit_state',{p_hunt:editorHunt.id}).quests
checkQuiz(edit[0])
assert.equal(edit[1].sticker,'lu-rou-fan')
const {join_code: code} = call(E,'private_hunt_publish',{p_hunt:editorHunt.id})
checkQuiz(call(P,'private_hunt_join_code',{p_code:code}).quest_objects[0])

const city = call(E,'admin_city_hunt_save',{p_id:null,p_region:'taipei',
  p_hunt:{name_en:'TC294 City', landmark_id:pin.id},
  p_quests:[{type:'question',pool_id:saved.id},{type:'price',pool_id:thing.id},{type:'landmark'}],
})
call(E,'admin_city_hunt_set_status',{p_id:city.id,p_status:'staff'})
call(E,'city_hunt_join',{p_hunt:city.id})
call(E,'city_hunt_check_in',{p_hunt:city.id,...loc})
const cityRows = call(E,'city_hunt_quests',{hunt_id:city.id})
checkQuiz(cityRows[0])
assert.equal(cityRows[1].sticker,'lu-rou-fan')
assert(!('sticker' in cityRows[2]))

const capsule = call(P,'send_capsule',{p_recipient:player.id,p_vessel:'dome',p_message:'TC294 Route',
  p_hint:'',p_open_at:endTime,p_route:[{type:'question',pool_id:saved.id},{type:'price',pool_id:thing.id}]})
const route = call(P,'route_progress',{p_capsule:capsule})
checkQuiz(route[0])
assert.equal(route[1].sticker,'lu-rou-fan')

// Force today's normal scheduler to book one specific published fixture
// in Macau. The Taipei control and all real hosted rows remain untouched.
const macau = sql("select id from private.question_pool where city='macau' and sticker_id='phrase-zou-san' order by id limit 1")
sql(`update private.question_pool set status='draft' where city='macau' and type='question' and status='published'
 and id<>${literal(macau)}; delete from private.todays_hunt_schedule where city='macau'
 and hunt_date=private.todays_hunt_date('macau',statement_timestamp());`)
const daily = call(P,'todays_hunt',{p_city:'macau'})
assert.equal(daily.quests[0].sticker,'phrase-zou-san')
assert(!('correct_answer' in daily.quests[0]))
assert(!('sticker' in daily.quests[2]))
assert.deepEqual(call(P,'todays_hunt',{p_city:'taipei'}),unlinked)
const before = call(P,'sticker_wallet').owned
const answer = Number(sql(`select answer from private.question_pool_secrets where id=${literal(macau)}`))
const attempt = call(P,'todays_hunt_attempt',{p_city:'macau',p_ordinal:1,p_answer:{choice:answer}})
assert.deepEqual(attempt.correct_answer,{choice:answer})
assert.equal(attempt.ok,true)
assert(!('sticker' in attempt))
assert.deepEqual(call(P,'sticker_wallet').owned,before)

console.log('Real GoTrue JWTs verified catalogue, packs, wallet, admin save/list/Undo and sticker payloads in all four quest contexts.')
