// Starts the real server and checks what players depend on: relay, rooms, late joiners, limits.
import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import WebSocket from 'ws'
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = 18790 + Math.floor(Math.random() * 900), base = `127.0.0.1:${PORT}`
const srv = spawn(process.execPath, ['server.mjs'], { cwd: root, env: { ...process.env, PORT }, stdio: ['ignore', 'pipe', 'inherit'] })
await new Promise((r, j) => { srv.stdout.once('data', r); srv.once('exit', () => j(new Error('server exited'))) })
const wait = (ms) => new Promise(r => setTimeout(r, ms))
async function until(f, what) { for (let i = 0; i < 100; i++) { if (f()) return; await wait(20) } throw new Error('timed out: ' + what) }
async function player(room) { const ws = new WebSocket(`ws://${base}/ws?room=${room}`), p = { ws, peers: {}, left: [], send: (o) => ws.send(typeof o === 'string' ? o : JSON.stringify(o)) }; ws.on('close', (c) => { p.closed = c }); ws.on('message', (d) => { const m = JSON.parse(d); if (m.t === 'hi') { p.id = m.id; p.memo = m.memo; p.peers = m.peers } else { for (const [k, v] of Object.entries(m.up)) p.peers[k] = { ...p.peers[k], ...v }; p.left.push(...m.left) } }); await until(() => p.id || p.closed, 'hello'); return p }
let n = 0; const test = async (name, f) => { await f(); n++; console.log('ok  ' + name) }
try {
  const a = await player('t1'), b = await player('t1')
  await test('players in one city see each other move', async () => { a.send({ n: 'Ana', p: [1, 2, 0, 0, 0, 1, 1, 0, 1] }); await until(() => b.peers[a.id]?.p?.[0] === 1, 'relay'); assert.equal(b.peers[a.id].n, 'Ana') })
  await test('a late joiner gets everything already set', async () => { a.send({ sg: 'QUJD', t0: 5 }); await wait(120); const c = await player('t1'); assert.equal(c.peers[a.id].n, 'Ana'); assert.equal(c.peers[a.id].sg, 'QUJD'); c.ws.close(); await until(() => b.left.includes(c.id), 'leave') })
  await test('another city code is a separate world', async () => { const d = await player('t2'); assert.deepEqual(d.peers, {}); a.send({ m: [1, 'hi'] }); await wait(150); assert.equal(d.peers[a.id], undefined); d.ws.close() })
  await test('junk is ignored and does not disconnect anyone', async () => { for (const j of ['nope', '[]', '5', 'null', '{"__proto__":1}', '{"bad key!":1}']) a.send(j); a.send({ big: 'x'.repeat(3900) }); a.send({ big2: 'x'.repeat(3000) }); a.send({ ok: 1 }); await until(() => b.peers[a.id].ok === 1 || a.closed, 'after junk'); assert.equal(a.closed, undefined); assert.ok(!(b.peers[a.id].big && b.peers[a.id].big2)) })
  await test('a flood is throttled', async () => { let got = 0; b.ws.on('message', () => got++); for (let i = 0; i < 1000; i++) a.send({ q: i }); await wait(400); assert.ok(got < 20, 'got ' + got); assert.equal(a.closed, undefined) })
  await test('an empty city remembers its streets for whoever comes back', async () => { a.ws.close(); b.ws.close(); await wait(150); const e = await player('t1'); assert.equal(e.memo.sg, 'QUJD'); e.ws.close() })
  await test('bad city codes are refused', async () => { const x = await player('..%2F'); assert.equal(x.closed, 4000) })
  await test('a city holds 24 players', async () => { const l = await Promise.all(Array.from({ length: 25 }, () => player('full'))); assert.equal(l.filter(p => p.closed === 4001).length, 1); l.forEach(p => p.ws.close()) })
  await test('files outside public are not served', async () => { for (const p of ['/..%2fserver.mjs', '/%2e%2e/package.json', '/..%5cserver.mjs']) assert.ok([403, 404].includes((await fetch(`http://${base}${p}`)).status), p); assert.equal((await fetch(`http://${base}/`)).status, 200) })
  console.log(`\n${n} passed`)
} catch (e) { console.error('FAILED', e); process.exitCode = 1 } finally { srv.kill() }
