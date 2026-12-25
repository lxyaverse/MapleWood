// Sign-in with Discord, and nothing else. It is on when DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET are set, and then
// nobody plays without it. Off (no keys, as on a laptop) everyone just types a name, as before.
// The session is a signed cookie holding who you are on Discord (id, display name, picture) and when it runs out.
// Nothing is kept on the server, and other players only ever see the name.
import crypto from 'node:crypto'

const DAY = 864e5, AUTHORIZE = 'https://discord.com/oauth2/authorize'
// A city code the way the game writes it, or '' if there is none worth keeping.
const city = (s) => { const c = String(s || '').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24); return /^[a-z0-9][a-z0-9-]{0,23}$/.test(c) ? c : '' }
const clean = (s) => String(s || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 16) || 'Snow walker'

export function makeAuth(env = process.env) {
  const id = env.DISCORD_CLIENT_ID, secret = env.DISCORD_CLIENT_SECRET, api = (env.DISCORD_API || 'https://discord.com/api').replace(/\/$/, '')
  // Discord sends people back to exactly this address, so it must also be listed in the app's OAuth2 settings.
  const site = (env.PUBLIC_URL || env.RENDER_EXTERNAL_URL || `http://localhost:${env.PORT || 8790}`).replace(/\/$/, ''), back = site + '/auth/discord/callback', secure = site.startsWith('https:')
  const on = !!(id && secret), key = on ? crypto.createHmac('sha256', secret).update('snow-day session').digest() : null
  const sign = (s) => crypto.createHmac('sha256', key).update(s).digest('base64url'), same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))
  const cookies = (req) => { const out = {}; for (const part of (req.headers.cookie || '').split(';')) { const i = part.indexOf('='); if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim() } return out }
  const cookie = (name, value, age) => `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure ? '; Secure' : ''}`
  const go = (res, to, set) => res.writeHead(302, { location: to, 'set-cookie': set, 'cache-control': 'no-store' }).end()

  // Who sent this request, or null. A cookie that was changed, or ran out, counts as nobody.
  function user(req) {
    if (!on) return null; const v = cookies(req).sd_session || '', dot = v.indexOf('.'); if (dot < 1) return null
    const body = v.slice(0, dot), sig = v.slice(dot + 1); if (!same(sig, sign(body))) return null
    let u; try { u = JSON.parse(Buffer.from(body, 'base64url').toString()) } catch { return null }
    return u && typeof u.id === 'string' && u.exp > Date.now() ? u : null
  }
  // Answers the /auth/ addresses. Returns false for anything else.
  async function handle(req, res, p) {
    if (p === '/auth/me') { const u = user(req); res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify({ on, user: u && { name: u.n, avatar: u.a } })); return true }
    if (!p.startsWith('/auth/')) return false
    if (!on) { res.writeHead(404, { 'content-type': 'text/plain' }).end('Sign-in is not set up here'); return true }
    if (p === '/auth/discord') {
      // The city code from the link rides along in a short cookie, so a friend's link still lands you in their city after Discord.
      const state = crypto.randomBytes(16).toString('base64url'), c = city(new URL(req.url, 'http://x').searchParams.get('city'))
      go(res, `${AUTHORIZE}?${new URLSearchParams({ client_id: id, redirect_uri: back, response_type: 'code', scope: 'identify', state, prompt: 'none' })}`, [cookie('sd_state', state, 600), cookie('sd_city', c, c ? 600 : 0)]); return true
    }
    if (p === '/auth/discord/callback') {
      const q = new URL(req.url, 'http://x').searchParams, got = cookies(req), state = got.sd_state, code = q.get('code'), c = city(got.sd_city), forget = [cookie('sd_state', '', 0), cookie('sd_city', '', 0)]
      const home = c ? `/?city=${c}` : '/', failed = c ? `/?signin=failed&city=${c}` : '/?signin=failed'
      if (!code || !state || !same(q.get('state') || '', state)) { go(res, failed, forget); return true }
      try {
        const t = await fetch(api + '/oauth2/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: 'authorization_code', code, redirect_uri: back }), signal: AbortSignal.timeout(10e3) })
        if (!t.ok) throw new Error('token ' + t.status); const { access_token: token } = await t.json()
        const r = await fetch(api + '/users/@me', { headers: { authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(10e3) }); if (!r.ok) throw new Error('me ' + r.status)
        const d = await r.json(); if (!/^\d{5,25}$/.test(String(d.id))) throw new Error('no id')
        const u = { id: String(d.id), n: clean(d.global_name || d.username), a: /^(a_)?[0-9a-f]{32}$/.test(d.avatar || '') ? `https://cdn.discordapp.com/avatars/${d.id}/${d.avatar}.png?size=64` : null, exp: Date.now() + 30 * DAY }
        const body = Buffer.from(JSON.stringify(u)).toString('base64url'); go(res, home, [cookie('sd_session', body + '.' + sign(body), 30 * 86400), ...forget])
      } catch (e) { console.error('Discord sign-in failed:', e.message); go(res, failed, forget) }
      return true
    }
    if (p === '/auth/logout') { if (req.method !== 'POST') { res.writeHead(405, { allow: 'POST' }).end(); return true } go(res, '/', cookie('sd_session', '', 0)); return true }
    res.writeHead(404).end(); return true
  }
  return { on, user, handle, back }
}
