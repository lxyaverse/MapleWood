// Maplewood server: static files + a small WebSocket room relay. Run: npm start  (PORT=8790 by default)
import http from 'node:http'
import path from 'node:path'
import os from 'node:os'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'
import { Files } from './files.mjs'
import { makeAuth } from './auth.mjs'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public')
const PORT = Number(process.env.PORT || 8790), MAX_PLAYERS = 24, MAX_MSG = 4096, TICK = 50
const files = new Files(ROOT), auth = makeAuth()

const server = http.createServer((req, res) => {
  let p
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname) } catch { res.writeHead(400).end(); return }
  if (p === '/health') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ rooms: rooms.size, players: [...rooms.values()].reduce((s, r) => s + r.peers.size, 0) })); return }
  // The cities open right now, busiest first, for the first screen to offer. Codes and head counts only, never names.
  // Maplewood, the city everyone starts in, is always on the list.
  if (p === '/cities') {
    const list = [...rooms].filter(([, r]) => r.peers.size).map(([code, r]) => ({ code, here: r.peers.size, studying: [...r.peers.values()].filter(q => Array.isArray(q.state.g) && q.state.g[0] === 2).length }))
    if (!list.some(c => c.code === 'midtown')) list.push({ code: 'midtown', here: 0, studying: 0 })
    list.sort((a, b) => b.here - a.here || (b.code === 'midtown') - (a.code === 'midtown') || a.code.localeCompare(b.code))
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify({ cities: list.slice(0, 12) })); return
  }
  if (p.startsWith('/auth/')) { auth.handle(req, res, p).catch(() => { if (!res.headersSent) res.writeHead(500).end() }); return }
  // Studying happens in the game now: sit down in any café or library. The old study page sends you there.
  if (p === '/study' || p === '/study.html') { res.writeHead(302, { location: '/', 'cache-control': 'no-cache' }).end(); return }
  const file = path.join(ROOT, p === '/' ? 'index.html' : p)
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return }
  files.send(req, res, file)
})

// A room holds one presence object per player. Clients send patches; the server merges them and
// rebroadcasts each tick. The last known street state is kept so a returning player finds the city as it was.
const rooms = new Map()
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v)
const KEY = /^[a-z][a-z0-9]{0,7}$/i
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_MSG })

wss.on('connection', (ws, req) => {
  const code = (new URL(req.url, 'http://x').searchParams.get('room') || 'midtown').toLowerCase()
  if (!/^[a-z0-9][a-z0-9-]{0,23}$/.test(code)) return ws.close(4000, 'bad room')
  // With sign-in on, only signed-in players get in, only from this site, and always under their Discord name.
  // Inside Discord the game is on Discord's own address and brings its pass by hand, so where it comes from does not matter there.
  const given = new URL(req.url, 'http://x').searchParams.get('pass'), user = given ? auth.check(given) : auth.user(req), from = req.headers.origin, host = (() => { try { return new URL(from).host } catch { return '' } })()
  if (auth.on && (!user || (!given && from && host !== req.headers.host))) return ws.close(4401, 'sign in')
  let room = rooms.get(code)
  if (!room) rooms.set(code, room = { peers: new Map(), dirty: new Map(), left: [], memo: null })
  clearTimeout(room.reap)
  if (room.peers.size >= MAX_PLAYERS) return ws.close(4001, 'room full')
  const id = crypto.randomBytes(6).toString('hex'), me = { ws, state: user ? { n: user.n } : {}, tokens: 60, last: Date.now(), alive: true, user }
  const memo = room.peers.size === 0 && room.memo && Date.now() - room.memo.at < 10 * 60e3 ? room.memo : null
  ws.send(JSON.stringify({ t: 'hi', id, peers: Object.fromEntries([...room.peers].map(([k, p]) => [k, p.state])), memo: memo && { sg: memo.sg, t0: memo.t0 } }))
  room.peers.set(id, me); room.dirty.set(id, { ...me.state })
  ws.on('pong', () => { me.alive = true })
  ws.on('message', (raw) => {
    const now = Date.now(); me.tokens = Math.min(60, me.tokens + (now - me.last) * .04); me.last = now
    if (me.tokens < 1) return; me.tokens--
    let m; try { m = JSON.parse(raw) } catch { return }
    if (!isObj(m)) return
    if (me.user && 'n' in m) m.n = me.user.n
    const next = { ...me.state }
    for (const [k, v] of Object.entries(m)) { if (!KEY.test(k)) return; if (v === null) delete next[k]; else next[k] = v }
    if (JSON.stringify(next).length > MAX_MSG) return
    me.state = next
    room.dirty.set(id, { ...(room.dirty.get(id) || {}), ...m })
    if (typeof next.sg === 'string' || typeof next.t0 === 'number') room.memo = { sg: next.sg, t0: next.t0, at: now }
  })
  ws.on('error', () => {})
  ws.on('close', () => {
    room.peers.delete(id); room.dirty.delete(id); room.left.push(id)
    if (!room.peers.size) room.reap = setTimeout(() => { if (!room.peers.size) rooms.delete(code) }, 10 * 60e3).unref()
  })
})
setInterval(() => {
  for (const room of rooms.values()) {
    if (!room.dirty.size && !room.left.length) continue
    // Everyone hears about everyone else. Your own news would only come back to you, so it is left out.
    const news = [...room.dirty].map(([id, m]) => [id, JSON.stringify(id) + ':' + JSON.stringify(m)]), left = JSON.stringify(room.left), gone = room.left.length; room.dirty.clear(); room.left = []
    const pack = (l) => `{"t":"up","up":{${l.map(n => n[1]).join()}},"left":${left}}`; let all = null
    for (const [id, p] of room.peers) {
      if (p.ws.readyState !== 1 || p.ws.bufferedAmount >= 1e6) continue
      const own = news.some(n => n[0] === id); if (!gone && news.length === (own ? 1 : 0)) continue
      p.ws.send(own ? pack(news.filter(n => n[0] !== id)) : all ??= pack(news))
    }
  }
}, TICK)
setInterval(() => { for (const r of rooms.values()) for (const p of r.peers.values()) { if (!p.alive) p.ws.terminate(); else { p.alive = false; p.ws.ping() } } }, 15e3).unref()

server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is busy. Try: PORT=8791 npm start` : e); process.exit(1) })
server.listen(PORT, () => {
  console.log(`Maplewood is running\n  This computer:  http://localhost:${PORT}`)
  for (const list of Object.values(os.networkInterfaces())) for (const i of list || []) if (i.family === 'IPv4' && !i.internal) console.log(`  Same Wi-Fi:     http://${i.address}:${PORT}`)
})
