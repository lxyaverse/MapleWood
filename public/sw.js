// Keeps a copy of the game in the browser, so it opens at once, even while the server is still waking up.
// The server fills in the list below: every file with its fingerprint. A new version fetches only the files that changed.
const FILES = /* FILES */ {}
const CACHE = 'snow-day', FONTS = 'snow-day-fonts', key = (n) => new URL(`${n}?v=${FILES[n]}`, self.registration.scope).href
const nameOf = (u) => { const p = decodeURIComponent(u.pathname.slice(new URL(self.registration.scope).pathname.length)); return p === '' ? 'index.html' : p === 'study' ? 'study.html' : p }

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE); if (!Object.keys(FILES).length) throw new Error('no file list')
  await Promise.all(Object.keys(FILES).map(async (n) => { const k = key(n); if (await c.match(k)) return; const r = await fetch(n, { cache: 'no-cache' }); if (!r.ok) throw new Error(n + ' ' + r.status); await c.put(k, r) })); await self.skipWaiting()
})()))
self.addEventListener('activate', (e) => e.waitUntil((async () => { const c = await caches.open(CACHE), keep = new Set(Object.keys(FILES).map(key)); for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r); await self.clients.claim() })()))
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET') return; const u = new URL(r.url)
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return e.respondWith((async () => { const c = await caches.open(FONTS), old = await c.match(r.url), fresh = () => fetch(r).then(x => { if (x.ok || x.type === 'opaque') c.put(r.url, x.clone()).catch(() => {}); return x }); if (!old) return fresh(); if (u.hostname.includes('googleapis')) e.waitUntil(fresh().catch(() => {})); return old })())
  if (u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return; const n = nameOf(u); if (!Object.hasOwn(FILES, n)) return
  e.respondWith((async () => (await (await caches.open(CACHE)).match(key(n))) || fetch(r))())
})
