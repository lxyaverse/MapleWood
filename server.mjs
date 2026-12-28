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
const PORT = Number(process.env.PORT || 8790), MAX_PLAYERS = 24, MAX_MSG = 8192, TICK = 50
const files = new Files(ROOT), auth = makeAuth()
// Which build and which copy answered: on Render, the commit and the instance; on your computer, 'dev'.
const BUILD = `${(process.env.RENDER_GIT_COMMIT || 'dev').slice(0, 7)}${process.env.RENDER_INSTANCE_ID ? ' ' + process.env.RENDER_INSTANCE_ID.slice(-5) : ''}`

const server = http.createServer((req, res) => {
  res.setHeader('x-build', BUILD)
  let p
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname) } catch { res.writeHead(400).end(); return }
  if (p === '/health') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ rooms: rooms.size, players: [...rooms.values()].reduce((s, r) => s + r.peers.size, 0) })); return }
  // The cities open right now, busiest first, for the first screen to offer. Codes and head counts only, never names.
  // welcome, the city everyone starts in, is always on the list.
  if (p === '/cities') {
    const list = [...rooms].filter(([, r]) => r.peers.size).map(([code, r]) => ({ code, here: r.peers.size, studying: [...r.peers.values()].filter(q => Array.isArray(q.state.g) && q.state.g[0] === 2).length }))
    if (!list.some(c => c.code === 'welcome')) list.push({ code: 'welcome', here: 0, studying: 0 })
    list.sort((a, b) => b.here - a.here || (b.code === 'welcome') - (a.code === 'welcome') || a.code.localeCompare(b.code))
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify({ cities: list.slice(0, 12), ...(isAdmin(auth.user(req)) ? { admin: true } : {}) })); return
  }
  // Admins can close a city for good (until the server restarts) or give it a new code. Only from this site, only signed-in admins.
  if (p === '/admin/city' && req.method === 'POST') { cityAdmin(req, res); return }
  if (p.startsWith('/auth/')) { auth.handle(req, res, p).catch(() => { if (!res.headersSent) res.writeHead(500).end() }); return }
  // Studying happens in the game now: sit down in any café or library. The old study page sends you there.
  if (p === '/privacy') { res.writeHead(301, { location: '/privacy.html', 'cache-control': 'no-cache' }).end(); return }
  if (p === '/study' || p === '/study.html') { res.writeHead(302, { location: '/', 'cache-control': 'no-cache' }).end(); return }
  const file = path.join(ROOT, p === '/' ? 'index.html' : p)
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return }
  files.send(req, res, file)
})

// A room holds one presence object per player. Clients send patches; the server merges them and
// rebroadcasts each tick. The last known street state is kept so a returning player finds the city as it was.
const rooms = new Map()
// Admins are Discord ids listed in ADMIN_DISCORD_IDS. Only the server decides who is one; a player cannot claim it.
const PET_KINDS = new Set(['cat', 'fox', 'bunny', 'dog', 'hedgehog', 'owl', 'redpanda']), spot = (v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 600
const ADMINS = new Set((process.env.ADMIN_DISCORD_IDS || '').split(',').map(s => s.trim()).filter(Boolean))
const isAdmin = (user) => user ? ADMINS.has(String(user.id)) : !auth.on && process.env.ADMIN_LOCAL === '1'
const closed = new Set(), CODE = /^[a-z0-9][a-z0-9-]{0,23}$/
function cityAdmin(req, res) {
  const json = (n, o) => res.writeHead(n, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify(o)), from = (() => { try { return new URL(req.headers.origin).host } catch { return '' } })()
  if (!isAdmin(auth.user(req)) || from !== req.headers.host) return json(403, { error: 'admins only' })
  let body = ''; req.on('data', (d) => { body += d; if (body.length > 1024) req.destroy() }); req.on('end', () => {
    let m; try { m = JSON.parse(body) } catch { return json(400, { error: 'bad request' }) }
    const code = String(m?.code || '').toLowerCase(), to = m?.to ? String(m.to).toLowerCase() : ''
    if (!CODE.test(code) || code === 'welcome' || (to && (!CODE.test(to) || to === code))) return json(400, { error: 'that city cannot be changed' })
    const room = rooms.get(code)
    if (room) { shout(room, to ? { t: 'admin', move: to } : { t: 'admin', say: 'An admin closed this city.', from: 'Maplewood' }); for (const p of room.peers.values()) p.ws.close(to ? 4005 : 4004, to ? 'city renamed' : 'city closed'); rooms.delete(code) }
    closed.add(code); if (to) closed.delete(to)
    json(200, { ok: true })
  })
}
const shout = (r, m) => { const s = JSON.stringify(m); for (const p of r.peers.values()) if (p.ws.readyState === 1) p.ws.send(s) }
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v)
const KEY = /^[a-z][a-z0-9]{0,7}$/i, KEPT = 24
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: MAX_MSG })

wss.on('connection', (ws, req) => {
  const code = (new URL(req.url, 'http://x').searchParams.get('room') || 'welcome').toLowerCase()
  if (!/^[a-z0-9][a-z0-9-]{0,23}$/.test(code)) return ws.close(4000, 'bad room')
  if (closed.has(code)) return ws.close(4004, 'city closed')
  // With sign-in on, only signed-in players get in, only from this site, and always under their Discord name.
  // Inside Discord the game is on Discord's own address and brings its pass by hand, so where it comes from does not matter there.
  const given = new URL(req.url, 'http://x').searchParams.get('pass'), user = given ? auth.check(given) : auth.user(req), from = req.headers.origin, host = (() => { try { return new URL(from).host } catch { return '' } })()
  if (auth.on && (!user || (!given && from && host !== req.headers.host))) return ws.close(4401, 'sign in')
  let room = rooms.get(code)
  if (!room) rooms.set(code, room = { peers: new Map(), dirty: new Map(), left: [], memo: null, kept: new Map(), pets: [], petSeq: 0 })
  clearTimeout(room.reap)
  if (room.peers.size >= MAX_PLAYERS) return ws.close(4001, 'room full')
  const id = crypto.randomBytes(6).toString('hex'), admin = isAdmin(user), me = { ws, state: { ...(user ? { n: user.n } : {}), ...(admin ? { ad: 1 } : {}) }, tokens: 60, last: Date.now(), alive: true, user, admin }
  const memo = room.peers.size === 0 && room.memo && Date.now() - room.memo.at < 10 * 60e3 ? room.memo : null
  // Builds stay in a city after their builders leave, for as long as the server is awake. Yours come back to you, so you can carry on.
  const who = user ? 'u' + user.id : '', yours = who && room.kept.get(who); if (yours) { room.kept.delete(who); shout(room, { t: 'kept', k: who, bk: null }) }
  ws.send(JSON.stringify({ t: 'hi', id, peers: Object.fromEntries([...room.peers].map(([k, p]) => [k, p.state])), memo: memo && { sg: memo.sg, t0: memo.t0 }, admin, kept: Object.fromEntries(room.kept), yours: yours ? yours.bk : null, pets: room.pets }))
  room.peers.set(id, me); room.dirty.set(id, { ...me.state })
  ws.on('pong', () => { me.alive = true })
  ws.on('message', (raw) => {
    const now = Date.now(); me.tokens = Math.min(60, me.tokens + (now - me.last) * .04); me.last = now
    if (me.tokens < 1) return; me.tokens--
    let m; try { m = JSON.parse(raw) } catch { return }
    if (!isObj(m)) return
    if ('x' in m) { if (me.admin) command(m); return }
    delete m.ad
    if (me.user && 'n' in m) m.n = me.user.n
    const next = { ...me.state }
    for (const [k, v] of Object.entries(m)) { if (!KEY.test(k)) return; if (v === null) delete next[k]; else next[k] = v }
    if (JSON.stringify(next).length > MAX_MSG) return
    me.state = next
    room.dirty.set(id, { ...(room.dirty.get(id) || {}), ...m })
    if (typeof next.sg === 'string' || typeof next.t0 === 'number') room.memo = { sg: next.sg, t0: next.t0, at: now }
  })
  // What an admin can do: speak to this city or to every city, and send someone out of a city.
  function command(m) {
    const text = typeof m.text === 'string' ? m.text.trim().slice(0, 140) : '', from = me.state.n || 'Admin'
    if (m.x === 'say' && text) for (const r of m.all ? rooms.values() : [room]) shout(r, { t: 'admin', say: text, from })
    if (m.x === 'unbuild') { room.kept.clear(); shout(room, { t: 'kept', k: '', bk: null }) }
    // An admin can take away one person's builds here: their game clears its own copy.
    if (m.x === 'unbuildp') { const p = room.peers.get(String(m.who)); if (p && p.ws.readyState === 1) p.ws.send(JSON.stringify({ t: 'admin', clear: 1, from: me.state.n || 'Admin' })) }
    if (m.x === 'kick') { const p = room.peers.get(String(m.who)); if (p && !p.admin) p.ws.close(4003, 'removed') }
    // An admin can set a pet down anywhere here. Everyone in the city sees it wander round that spot, until the server sleeps.
    if (m.x === 'pet' && PET_KINDS.has(m.k) && spot(m.px) && spot(m.pz)) { room.pets.push([++room.petSeq, m.k, Math.round(m.px * 10) / 10, Math.round(m.pz * 10) / 10]); if (room.pets.length > 24) room.pets.shift(); shout(room, { t: 'admin', pets: room.pets }) }
    if (m.x === 'unpet') { room.pets = []; shout(room, { t: 'admin', pets: [] }) }
  }
  ws.on('error', () => {})
  ws.on('close', () => {
    room.peers.delete(id); room.dirty.delete(id); room.left.push(id)
    const bk = me.state.bk, k = who || 'n' + id; if (typeof bk === 'string' && bk.length >= 5 && bk.length <= 2600) { room.kept.delete(k); room.kept.set(k, { bk, n: String(me.state.n || '').slice(0, 16) }); while (room.kept.size > KEPT) room.kept.delete(room.kept.keys().next().value); shout(room, { t: 'kept', k, bk, n: room.kept.get(k).n }) }
    if (!room.peers.size) room.reap = setTimeout(() => { if (!room.peers.size) rooms.delete(code) }, (room.kept.size ? 12 * 60 : 10) * 60e3).unref()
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
// The free plan puts the server to sleep after 15 minutes with no visitors, and the first visit after that waits while it
// wakes up (Render shows a 502 page meanwhile). So from 7 in the morning to 1 at night, India time, it visits itself every
// 10 minutes and stays awake. The quiet hours let it sleep, which keeps it well inside the free plan's monthly hours.
const SELF = process.env.RENDER ? (process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_URL || '') : ''
if (SELF) setInterval(() => { const d = new Date(), m = (d.getUTCHours() * 60 + d.getUTCMinutes() + 330) % 1440; if (m >= 420 || m < 60) fetch(SELF.replace(/\/$/, '') + '/health', { signal: AbortSignal.timeout(15e3) }).catch(() => {}) }, 10 * 60e3).unref()
server.listen(PORT, () => {
  console.log(`Maplewood is running\n  This computer:  http://localhost:${PORT}`)
  for (const list of Object.values(os.networkInterfaces())) for (const i of list || []) if (i.family === 'IPv4' && !i.internal) console.log(`  Same Wi-Fi:     http://${i.address}:${PORT}`)
})
