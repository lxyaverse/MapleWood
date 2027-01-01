// Discord sign-in, against a stand-in for Discord's API: the whole round trip, who gets into a city, and what others see.
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import path from 'node:path'
import http from 'node:http'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = 19790 + Math.floor(Math.random() * 900), base = `http://127.0.0.1:${PORT}`
const wait = (ms) => new Promise(r => setTimeout(r, ms))

// The stand-in Discord: hands out a token for the one code it issued, and says who that token belongs to.
const seen = []; let blips = 0, slows = 0; const doorPorts = []
const discord = http.createServer((req, res) => {
  let body = ''; req.on('data', d => { body += d }); req.on('end', () => {
    seen.push({ url: req.url, body, auth: req.headers.authorization, agent: req.headers['user-agent'] })
    // Codes that go wrong the ways the real Discord can: keys it does not know, a long ban, and one short "wait a second".
    const tried = req.url === '/api/oauth2/token' ? new URLSearchParams(body).get('code') : ''
    if (tried === 'keys-code') return res.writeHead(401, { 'content-type': 'application/json' }).end('{"error": "invalid_client"}')
    if (tried === 'ban-code') return res.writeHead(429, { 'retry-after': '3600', 'content-type': 'text/plain' }).end('error code: 1015')
    if (tried === 'blip-code' && ++blips === 1) return res.writeHead(429, { 'retry-after': '1', 'content-type': 'application/json' }).end('{"retry_after": 1}')
    if (tried === 'blip-code') return res.writeHead(200, { 'content-type': 'application/json' }).end('{"access_token": "tok-1"}')
    // Its front door turning away the address a call came from (twice), and its own rate limit with a long wait.
    if (tried === 'door-code') { doorPorts.push(req.socket.remotePort); if (doorPorts.length <= 2) return res.writeHead(429, { 'content-type': 'text/plain' }).end('error code: 1015') }
    if (tried === 'door-code') return res.writeHead(200, { 'content-type': 'application/json' }).end('{"access_token": "tok-1"}')
    if (tried === 'slow-code' && ++slows) return res.writeHead(429, { 'content-type': 'application/json' }).end('{"message": "You are being rate limited.", "retry_after": 30, "global": false}')
    if (req.method === 'POST' && req.url === '/api/oauth2/token') {
      // A code from the website comes with its return address; one handed out inside Discord (an Activity) comes without.
      const q = new URLSearchParams(body), ok = q.get('client_secret') === 'test-secret' && q.get('client_id') === '1234567' && ((q.get('code') === 'good-code' && q.get('redirect_uri') === base + '/auth/discord/callback') || (q.get('code') === 'activity-code' && !q.has('redirect_uri')))
      return res.writeHead(ok ? 200 : 400, { 'content-type': 'application/json' }).end(JSON.stringify(ok ? { access_token: 'tok-1', token_type: 'Bearer' } : { error: 'invalid_grant' }))
    }
    if (req.url === '/api/users/@me' && req.headers.authorization === 'Bearer tok-1') return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ id: '80351110224678912', username: 'nelly', global_name: 'Nelly\u202e in snow', avatar: '8342729096ea3675442027381ff50dfe' }))
    // The stand-in Google: the same, for one code, and it never hands out an email.
    if (req.method === 'POST' && req.url === '/g/token') { const q = new URLSearchParams(body), ok = q.get('client_secret') === 'g-secret' && q.get('code') === 'g-code' && q.get('redirect_uri') === base + '/auth/google/callback'; return res.writeHead(ok ? 200 : 400, { 'content-type': 'application/json' }).end(JSON.stringify(ok ? { access_token: 'gtok' } : { error: 'invalid_grant' })) }
    if (req.url === '/g/me' && req.headers.authorization === 'Bearer gtok') return res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ sub: '110248495921238986420', given_name: 'Ada', name: 'Ada L', picture: 'https://lh3.googleusercontent.com/a/abc=s96-c' }))
    res.writeHead(401).end()
  })
})
await new Promise(r => discord.listen(0, '127.0.0.1', r))
const env = { ...process.env, PORT, DISCORD_CLIENT_ID: '1234567', DISCORD_CLIENT_SECRET: 'test-secret', DISCORD_API: `http://127.0.0.1:${discord.address().port}/api`, GOOGLE_CLIENT_ID: 'g-id', GOOGLE_CLIENT_SECRET: 'g-secret', GOOGLE_TOKEN_URL: `http://127.0.0.1:${discord.address().port}/g/token`, GOOGLE_USERINFO_URL: `http://127.0.0.1:${discord.address().port}/g/me`, PUBLIC_URL: base }
const srv = spawn(process.execPath, ['server.mjs'], { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] })
await new Promise((r, j) => { srv.stdout.once('data', r); srv.once('exit', () => j(new Error('server exited'))) })

const get = (p, headers = {}, method = 'GET') => new Promise((r, j) => http.request(base + p, { method, headers }, res => { let b = ''; res.on('data', d => { b += d }); res.on('end', () => r({ status: res.statusCode, h: res.headers, body: b })) }).on('error', j).end())
const post = (p, body) => new Promise((r, j) => { const q = http.request(base + p, { method: 'POST', headers: { 'content-type': 'application/json' } }, res => { let b = ''; res.on('data', d => { b += d }); res.on('end', () => r({ status: res.statusCode, h: res.headers, body: b })) }); q.on('error', j); q.end(body) })
const cookieOf = (res, name) => (res.h['set-cookie'] || []).map(c => c.split(';')[0]).find(c => c.startsWith(name + '='))
// Opens a city connection and reports how it went: the hello, or the close code.
const dial = (headers = {}, room = 'snowy') => new Promise(r => { const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws?room=${room}`, { headers }), got = []; ws.on('message', m => { const d = JSON.parse(m); got.push(d); if (d.t === 'hi') r({ ws, hi: d, got }) }); ws.on('close', code => r({ code })); ws.on('error', () => {}) })
let passed = 0; const test = async (name, f) => { await f(); passed++; console.log('ok ', name) }

try {
  let state, session, activityPass
  await test('sign-in is on, and nobody is signed in yet', async () => { const r = await get('/auth/me'); assert.equal(r.h['cache-control'], 'no-store'); assert.deepEqual(JSON.parse(r.body), { on: true, discord: true, google: true, user: null }) })
  await test('without signing in you cannot join a city', async () => { assert.equal((await dial()).code, 4401) })
  await test('Sign in with Discord goes to Discord, asking only who you are', async () => {
    const r = await get('/auth/discord'), to = new URL(r.h.location); assert.equal(r.status, 302); assert.equal(to.origin + to.pathname, 'https://discord.com/oauth2/authorize')
    assert.equal(to.searchParams.get('client_id'), '1234567'); assert.equal(to.searchParams.get('scope'), 'identify'); assert.equal(to.searchParams.get('redirect_uri'), base + '/auth/discord/callback')
    state = cookieOf(r, 'sd_state'); assert.ok(state); assert.equal(state.split('=')[1], to.searchParams.get('state')); assert.match(r.h['set-cookie'].join(), /HttpOnly; SameSite=Lax/)
  })
  await test('coming back with the wrong state, or a code Discord refuses, signs nobody in and says why', async () => {
    const s = state.split('=')[1]
    for (const [q, c, why] of [[`code=good-code&state=other`, state, 'expired'], [`code=good-code&state=${s}`, '', 'expired'], [`code=bad&state=${s}`, state, 'code'], [`error=access_denied&state=${s}`, state, 'cancel'], [`state=${s}`, state, 'refused'],
      [`code=keys-code&state=${s}`, state, 'keys'], [`code=ban-code&state=${s}`, state, 'busy']]) {
      const r = await get('/auth/discord/callback?' + q, c ? { cookie: c } : {}); assert.equal(r.h.location, '/?signin=failed&via=discord&why=' + why, q); assert.ok(!cookieOf(r, 'sd_session'))
    }
  })
  await test('when Discord asks for a second, the server waits it out and still signs you in', async () => {
    const r = await get(`/auth/discord/callback?code=blip-code&state=${state.split('=')[1]}`, { cookie: state }); assert.equal(r.h.location, '/'); assert.ok(cookieOf(r, 'sd_session')); assert.equal(blips, 2)
    assert.ok(seen.filter(s => s.url.startsWith('/api/')).every(s => /^Maplewood \(/.test(s.agent)), 'the server names itself to Discord')
  })
  await test("when Discord turns the server's address away, fresh connections still sign you in; its own long waits are honoured", async () => {
    const s = state.split('=')[1], r = await get(`/auth/discord/callback?code=door-code&state=${s}`, { cookie: state }); assert.equal(r.h.location, '/'); assert.ok(cookieOf(r, 'sd_session'))
    assert.equal(doorPorts.length, 3); assert.equal(new Set(doorPorts).size, 3, 'each try on a connection of its own')
    const slow = await get(`/auth/discord/callback?code=slow-code&state=${s}`, { cookie: state }); assert.equal(slow.h.location, '/?signin=failed&via=discord&why=busy'); assert.equal(slows, 1)
    const probe = JSON.parse((await post('/auth/activity', '{"code":"ban-code"}')).body); assert.equal(probe.why, 'busy'); assert.ok(probe.turnedAway >= 3, JSON.stringify(probe))
  })
  await test('coming back from Discord signs you in for 30 days', async () => {
    const r = await get(`/auth/discord/callback?code=good-code&state=${state.split('=')[1]}`, { cookie: state }); assert.equal(r.status, 302); assert.equal(r.h.location, '/')
    session = cookieOf(r, 'sd_session'); assert.ok(session); assert.match(r.h['set-cookie'].join(), /sd_session=[^;]+; Path=\/; HttpOnly; SameSite=Lax; Max-Age=2592000/); assert.ok(!seen.some(s => s.url.includes('secret')))
  })
  await test("a friend's city code survives the trip to Discord and back", async () => {
    const r = await get('/auth/discord?city=Snow%20Fort!'), st = cookieOf(r, 'sd_state'), c = cookieOf(r, 'sd_city'); assert.equal(c, 'sd_city=snow-fort')
    const ok = await get(`/auth/discord/callback?code=good-code&state=${st.split('=')[1]}`, { cookie: `${st}; ${c}` }); assert.equal(ok.h.location, '/?city=snow-fort'); assert.ok(cookieOf(ok, 'sd_session')); assert.match(ok.h['set-cookie'].join(), /sd_city=; Path=\/; HttpOnly; SameSite=Lax; Max-Age=0/)
    assert.equal((await get(`/auth/discord/callback?code=good-code&state=other`, { cookie: `${st}; ${c}` })).h.location, '/?signin=failed&via=discord&why=expired&city=snow-fort')
    // A cookie someone tampered with can only ever add a plain city code to the home page, never send you elsewhere.
    for (const bad of ['%2F%2Fevil.example', 'x"><script>', '-', '']) { const to = (await get(`/auth/discord/callback?code=good-code&state=${st.split('=')[1]}`, { cookie: `${st}; sd_city=${bad}` })).h.location; assert.match(to, /^\/(\?city=[a-z0-9][a-z0-9-]*)?$/, to) }
    assert.equal(cookieOf(await get('/auth/discord'), 'sd_city'), 'sd_city=')
  })
  await test('the site knows your Discord name and picture, cleaned of tricks', async () => {
    const u = JSON.parse((await get('/auth/me', { cookie: session })).body).user; assert.equal(u.name, 'Nelly in snow'); assert.equal(u.avatar, 'https://cdn.discordapp.com/avatars/80351110224678912/8342729096ea3675442027381ff50dfe.png?size=64')
  })
  await test('a changed cookie counts as nobody', async () => {
    const [k, v] = session.split('='), [body, sig] = v.split('.'), u = JSON.parse(Buffer.from(body, 'base64url')); u.id = '1'; u.n = 'Someone else'
    const forged = `${k}=${Buffer.from(JSON.stringify(u)).toString('base64url')}.${sig}`; assert.equal(JSON.parse((await get('/auth/me', { cookie: forged })).body).user, null); assert.equal((await dial({ cookie: forged })).code, 4401)
    assert.equal((await dial({ cookie: session.slice(0, -2) + 'xx' })).code, 4401)
  })
  await test('signed in, you join, and everyone sees your Discord name, whatever name you send', async () => {
    const a = await dial({ cookie: session, origin: base }), b = await dial({ cookie: session }); assert.ok(a.hi && b.hi)
    assert.equal(b.hi.peers[a.hi.id].n, 'Nelly in snow')
    a.ws.send(JSON.stringify({ n: 'Fake name', c: 2 })); await wait(300)
    const last = b.got.filter(d => d.t === 'up' && d.up[a.hi.id]).map(d => d.up[a.hi.id]); assert.ok(last.length); assert.equal(last.at(-1).n, 'Nelly in snow'); assert.equal(last.at(-1).c, 2)
    a.ws.close(); b.ws.close()
  })
  await test('another site cannot use your sign-in to join', async () => { assert.equal((await dial({ cookie: session, origin: 'https://evil.example' })).code, 4401); assert.equal((await dial({ cookie: session, origin: 'null' })).code, 4401) })
  await test('Sign out forgets you, and only by POST', async () => {
    assert.equal((await get('/auth/logout', { cookie: session })).status, 405)
    const r = await get('/auth/logout', { cookie: session }, 'POST'); assert.equal(r.status, 302); assert.match(r.h['set-cookie'].join(), /sd_session=; Path=\/; HttpOnly; SameSite=Lax; Max-Age=0/)
  })
  await test('inside Discord, the game trades its code for a pass, by POST only', async () => {
    assert.equal((await get('/auth/activity')).status, 405)
    for (const body of ['nope', '{}', '{"code":"x"}', JSON.stringify({ code: 'a'.repeat(3000) })]) assert.ok([400, 413].includes((await post('/auth/activity', body)).status), body.slice(0, 20))
    assert.equal((await post('/auth/activity', '{"code":"good-code"}')).status, 401, 'a website code is not an Activity code')
    const r = await post('/auth/activity', '{"code":"activity-code"}'), a = JSON.parse(r.body); assert.equal(r.status, 200); assert.equal(r.h['cache-control'], 'no-store')
    assert.equal(a.access_token, 'tok-1'); assert.deepEqual(a.user, { name: 'Nelly in snow', avatar: 'https://cdn.discordapp.com/avatars/80351110224678912/8342729096ea3675442027381ff50dfe.png?size=64' }); activityPass = a.pass; assert.ok(!cookieOf(r, 'sd_session'))
  })
  await test("inside Discord, the pass gets you into a city from Discord's address, under your Discord name", async () => {
    const ws = (pass, origin = 'https://1234567.discordsays.com') => dial({ origin }, 'snowy&pass=' + encodeURIComponent(pass))
    const a = await ws(activityPass), b = await dial({ cookie: session, origin: base }); assert.ok(a.hi && b.hi); a.ws.send(JSON.stringify({ n: 'Someone else' })); await wait(300)
    assert.equal(b.got.filter(d => d.t === 'up' && d.up[a.hi.id]).map(d => d.up[a.hi.id]).at(-1).n, 'Nelly in snow'); a.ws.close(); b.ws.close()
    const [body, sig] = activityPass.split('.'), u = JSON.parse(Buffer.from(body, 'base64url')); u.id = '1'
    assert.equal((await ws(Buffer.from(JSON.stringify(u)).toString('base64url') + '.' + sig)).code, 4401); assert.equal((await ws('nonsense')).code, 4401)
  })
  await test('Sign in with Google asks only for a name and picture, and signs you in under that name', async () => {
    const r = await get('/auth/google?city=oak-lane'), to = new URL(r.h.location); assert.equal(r.status, 302); assert.equal(to.host, 'accounts.google.com'); assert.equal(to.searchParams.get('scope'), 'openid profile'); assert.equal(to.searchParams.get('redirect_uri'), base + '/auth/google/callback')
    const jar = ['sd_state', 'sd_city'].map(n => cookieOf(r, n)).join('; '), back = await get(`/auth/google/callback?code=g-code&state=${to.searchParams.get('state')}`, { cookie: jar }); assert.equal(back.h.location, '/?city=oak-lane')
    const session = cookieOf(back, 'sd_session'), me = JSON.parse((await get('/auth/me', { cookie: session })).body).user; assert.deepEqual(me, { name: 'Ada', avatar: 'https://lh3.googleusercontent.com/a/abc=s96-c', via: 'Google' })
    const bad = await get(`/auth/google/callback?code=nope&state=${to.searchParams.get('state')}`, { cookie: jar }); assert.equal(bad.h.location, '/?signin=failed&via=google&why=code&city=oak-lane')
    const { ws, hi } = await dial({ cookie: session, origin: base }); assert.ok(hi.id); ws.close()
  })
  await test('the game itself still loads for everyone, signed in or not', async () => { assert.equal((await get('/')).status, 200); assert.equal((await get('/js/main.js')).status, 200); assert.equal((await get('/auth/nothing')).status, 404) })
  console.log(`${passed} passed`)
} finally { srv.kill(); discord.close() }
