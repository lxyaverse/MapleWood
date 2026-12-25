// Starts the real server and checks what players depend on: relay, rooms, late joiners, limits.
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import http from 'node:http'
import zlib from 'node:zlib'
import WebSocket from 'ws'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = 18790 + Math.floor(Math.random() * 900), base = `127.0.0.1:${PORT}`
const srv = spawn(process.execPath, ['server.mjs'], { cwd: root, env: { ...process.env, PORT }, stdio: ['ignore', 'pipe', 'inherit'] })
await new Promise((r, j) => { srv.stdout.once('data', r); srv.once('exit', () => j(new Error('server exited'))) })
const wait = (ms) => new Promise(r => setTimeout(r, ms))
async function until(f, what) { for (let i = 0; i < 100; i++) { if (f()) return; await wait(20) } throw new Error('timed out: ' + what) }
async function player(room) { const ws = new WebSocket(`ws://${base}/ws?room=${room}`), p = { ws, peers: {}, left: [], send: (o) => ws.send(typeof o === 'string' ? o : JSON.stringify(o)) }; ws.on('close', (c) => { p.closed = c }); ws.on('message', (d) => { const m = JSON.parse(d); if (m.t === 'hi') { p.id = m.id; p.memo = m.memo; p.peers = m.peers; p.kept = m.kept } else if (m.t === 'kept') { (p.keptNews ||= []).push(m) } else { for (const [k, v] of Object.entries(m.up)) p.peers[k] = { ...p.peers[k], ...v }; p.left.push(...m.left) } }); await until(() => p.id || p.closed, 'hello'); return p }
let n = 0; const test = async (name, f) => { await f(); n++; console.log('ok  ' + name) }
try {
  const a = await player('t1'), b = await player('t1')
  await test('players in one city see each other move', async () => { a.send({ n: 'Ana', p: [1, 2, 0, 0, 0, 1, 1, 0, 1] }); await until(() => b.peers[a.id]?.p?.[0] === 1, 'relay'); assert.equal(b.peers[a.id].n, 'Ana') })
  await test('a late joiner gets everything already set', async () => { a.send({ sg: 'QUJD', t0: 5 }); await wait(120); const c = await player('t1'); assert.equal(c.peers[a.id].n, 'Ana'); assert.equal(c.peers[a.id].sg, 'QUJD'); c.ws.close(); await until(() => b.left.includes(c.id), 'leave') })
  await test('another city code is a separate world', async () => { const d = await player('t2'); assert.deepEqual(d.peers, {}); a.send({ m: [1, 'hi'] }); await wait(150); assert.equal(d.peers[a.id], undefined); d.ws.close() })
  await test('junk is ignored and does not disconnect anyone', async () => { for (const j of ['nope', '[]', '5', 'null', '{"__proto__":1}', '{"bad key!":1}']) a.send(j); a.send({ big: 'x'.repeat(7900) }); a.send({ big2: 'x'.repeat(6000) }); a.send({ ok: 1 }); await until(() => b.peers[a.id].ok === 1 || a.closed, 'after junk'); assert.equal(a.closed, undefined); assert.ok(!(b.peers[a.id].big && b.peers[a.id].big2)) })
  await test('a flood is throttled', async () => { let got = 0; b.ws.on('message', () => got++); for (let i = 0; i < 1000; i++) a.send({ q: i }); await wait(400); assert.ok(got < 20, 'got ' + got); assert.equal(a.closed, undefined) })
  await test('an empty city remembers its streets for whoever comes back', async () => { a.ws.close(); b.ws.close(); await wait(150); const e = await player('t1'); assert.equal(e.memo.sg, 'QUJD'); e.ws.close() })
  await test('builds stay in a city after their builder leaves', async () => {
    const x = await player('bld'), y = await player('bld'); x.send({ n: 'Ana', bk: 'j6OAAj2OAB' }); await until(() => y.peers[x.id]?.bk, 'bk relay'); x.ws.close()
    await until(() => y.keptNews?.length, 'kept news'); assert.equal(y.keptNews[0].bk, 'j6OAAj2OAB'); assert.equal(y.keptNews[0].n, 'Ana')
    const z = await player('bld'); assert.deepEqual(Object.values(z.kept), [{ bk: 'j6OAAj2OAB', n: 'Ana' }])
    const w = await player('bld'); w.send({ bk: 'not a build'.repeat(300) }); w.ws.close(); await wait(150); const v = await player('bld'); assert.equal(Object.keys(v.kept).length, 1, 'too long a build is not kept')
    y.ws.close(); z.ws.close(); v.ws.close()
  })
  await test('bad city codes are refused', async () => { const x = await player('..%2F'); assert.equal(x.closed, 4000) })
  await test('a city holds 24 players', async () => { const l = await Promise.all(Array.from({ length: 25 }, () => player('full'))); assert.equal(l.filter(p => p.closed === 4001).length, 1); l.forEach(p => p.ws.close()) })
  await test('files outside public are not served', async () => { for (const p of ['/..%2fserver.mjs', '/%2e%2e/package.json', '/..%5cserver.mjs']) assert.ok([403, 404].includes((await fetch(`http://${base}${p}`)).status), p); assert.equal((await fetch(`http://${base}/`)).status, 200) })
  const get = (p, h = {}) => new Promise((ok, no) => http.get(`http://${base}${p}`, { headers: h }, (r) => { const b = []; r.on('data', d => b.push(d)); r.on('end', () => ok({ status: r.statusCode, h: r.headers, body: Buffer.concat(b) })) }).on('error', no))
  await test('an unchanged file is not sent twice, also through a proxy that weakens the tag', async () => { const a = await get('/js/main.js'); assert.equal(a.status, 200); assert.ok(a.h.etag); for (const t of [a.h.etag, 'W/' + a.h.etag, `"x", W/${a.h.etag}`]) { const b = await get('/js/main.js', { 'if-none-match': t }); assert.equal(b.status, 304); assert.equal(b.body.length, 0) } assert.equal((await get('/js/main.js', { 'if-none-match': '"other"' })).status, 200) })
  await test('without Discord keys, sign-in is off and anyone can play', async () => { const r = await get('/auth/me'); assert.equal(r.status, 200); assert.deepEqual(JSON.parse(r.body.toString()), { on: false, discord: false, google: false, user: null }); assert.equal((await get('/auth/discord')).status, 404) })
  await test('the old study page sends you to the game', async () => { for (const p of ['/study', '/study.html', '/study?room=abc']) { const r = await get(p); assert.equal(r.status, 302, p); assert.equal(r.h.location, '/') } })
  await test('the first screen can list the open cities, busiest first, without anyone\'s name', async () => {
    const x = await player('busy'), y = await player('busy'), z = await player('quiet'); x.send({ n: 'Secret name', g: [2, 'notes'] }); y.send({ g: 1 }); await wait(200)
    const r = await get('/cities'), l = JSON.parse(r.body.toString()).cities, at = (c) => l.findIndex(e => e.code === c); assert.equal(r.h['cache-control'], 'no-store')
    assert.deepEqual(l[at('busy')], { code: 'busy', here: 2, studying: 1 }); assert.deepEqual(l[at('quiet')], { code: 'quiet', here: 1, studying: 0 }); assert.ok(at('busy') < at('quiet'))
    assert.ok(at('welcome') >= 0, 'welcome is always offered'); assert.ok(!r.body.toString().includes('Secret')); assert.ok(l.every(e => e.here > 0 || e.code === 'welcome'), 'only cities with people in them')
    x.ws.close(); y.ws.close(); z.ws.close(); await wait(150); assert.ok(!JSON.parse((await get('/cities')).body.toString()).cities.some(e => e.code === 'busy'), 'an empty city leaves the list')
  })
  await test('big files arrive packed for browsers that can unpack them, plain for the rest', async () => { const raw = await get('/data/city.json'), br = await get('/data/city.json', { 'accept-encoding': 'gzip, deflate, br' }); assert.equal(raw.h['content-encoding'], undefined); assert.equal(br.h['content-encoding'], 'br'); assert.ok(br.body.length < raw.body.length / 3); assert.ok(zlib.brotliDecompressSync(br.body).equals(raw.body)); assert.notEqual(raw.h.etag, br.h.etag) })
  await test('the offline copy lists real files with their fingerprints, and nothing private', async () => { const s = (await get('/sw.js')).body.toString(), list = JSON.parse(s.match(/const FILES = (\{.*\})/)[1]); assert.ok(!('study.html' in list)); for (const f of ['index.html', 'js/focus.js', 'js/lofi.js', 'js/world.worker.js', 'data/city.json', 'vendor/three.core.min.js']) assert.match(list[f] || '', /^[\w-]{16}$/, f); assert.ok(!Object.keys(list).some(f => /\.br$|^sw\.js$|__|packed/.test(f))); for (const f in list) assert.equal((await get('/' + f)).status, 200, f) })
  await test('a page opened before the server is awake joins when it wakes, and gets what was saved', async () => {
    const { Net } = await import('../public/js/net.js'), keep = globalThis.WebSocket; let dials = 0; globalThis.window = {}; globalThis.location = { protocol: 'http:', origin: 'http://' + base }
    globalThis.WebSocket = class { constructor(u) { if (++dials > 1) return new WebSocket(u); setTimeout(() => this.onclose({ code: 1006 }), 5) } }
    const a = new Net(); await a.connect('wake'); assert.equal(dials, 2); a.set({ n: 'early', sg: 'kept' }); await new Promise(r => setTimeout(r, 200)); a.ws.onclose = null; a.ws.close(); await new Promise(r => setTimeout(r, 200))
    dials = 0; const b = new Net(); let memo = 'none'; b.set({ n: 'late' }); const p = b.connect('wake').then(() => { memo = b.memo }); await new Promise(r => setTimeout(r, 100)); assert.equal(memo, 'none'); assert.equal(b.mode, 'connecting'); await p
    assert.equal(memo?.sg, 'kept'); assert.ok(b.online); b.ws.onclose = null; b.ws.close(); globalThis.WebSocket = keep; delete globalThis.location; delete globalThis.window
  })
  await test('nobody is sent their own news, and someone alone is sent nothing', async () => { const a = await player('own'); let got = 0; const seen = []; a.ws.on('message', (d) => { got++; seen.push(d.toString()) }); for (let i = 0; i < 5; i++) { a.send({ p: [i] }); await new Promise(r => setTimeout(r, 60)) } assert.equal(got, 0); const b = await player('own'); b.send({ n: 'b' }); a.send({ p: [9] }); await new Promise(r => setTimeout(r, 150)); assert.ok(seen.length); for (const s of seen) assert.ok(!Object.keys(JSON.parse(s).up).includes(a.id)); assert.ok(seen.some(s => Object.values(JSON.parse(s).up).some(u => u.n === 'b'))); a.ws.close(); b.ws.close() })
  console.log(`\n${n} passed`)
} catch (e) { console.error('FAILED', e); process.exitCode = 1 } finally { srv.kill() }
