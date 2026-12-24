// Compiles a raw OpenStreetMap extract into the compact public/data/city.json the game loads.
// usage: node tools/build-city.mjs osm.json
import fs from 'node:fs'
const src = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).elements
const LAT0 = 40.75745, LON0 = -73.98205, ROT = 28.95 * Math.PI / 180, HALF = 512
const KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KY = 110950
const cs = Math.cos(ROT), sn = Math.sin(ROT)
// World axes follow the street grid: +x is crosstown east, -z is uptown.
const W = (g) => { const e = (g.lon - LON0) * KX, n = (g.lat - LAT0) * KY; return [e * cs - n * sn, -(e * sn + n * cs)] }
const r1 = (v) => Math.round(v * 10) / 10
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const [x, y] = p[i], [u, v] = p[(i + 1) % p.length]; a += x * v - u * y } return a / 2 }
const centroid = (p) => { let x = 0, y = 0; for (const q of p) { x += q[0]; y += q[1] } return [x / p.length, y / p.length] }
const inside = (pt, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c } return c }
const near = (p, m) => p.some(([x, z]) => Math.abs(x) < HALF + m && Math.abs(z) < HALF + m)
function clean(p) {
  if (p.length > 1 && Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < .05) p = p.slice(0, -1)
  let out = p.filter((q, i) => { const a = p[(i + p.length - 1) % p.length]; return Math.hypot(q[0] - a[0], q[1] - a[1]) > .35 })
  // drop nearly collinear points
  out = out.filter((q, i) => { const a = out[(i + out.length - 1) % out.length], b = out[(i + 1) % out.length]; const c = Math.abs((q[0] - a[0]) * (b[1] - q[1]) - (q[1] - a[1]) * (b[0] - q[0])); return c > .12 })
  if (area(out) < 0) out.reverse()
  return out.map(([x, z]) => [r1(x), r1(z)])
}
const num = (s) => { const v = parseFloat(s); return Number.isFinite(v) ? v : null }
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296 }
const rings = (e) => e.type === 'way' ? [e.geometry.map(W)] : (e.members || []).filter(m => m.role === 'outer' && m.geometry).map(m => m.geometry.map(W))

const outlines = [], parts = []
for (const e of src) {
  const t = e.tags || {}; const isPart = t['building:part'] && t['building:part'] !== 'no'
  if (!isPart && !t.building) continue
  if (t.location === 'underground' || num(t.layer) < 0) continue
  for (const ring of rings(e)) {
    if (ring.length < 4 || !near(ring, 130)) continue
    const p = clean(ring); if (p.length < 3 || area(p) < 4) continue
    const lv = num(t['building:levels']), seed = hash(e.id)
    let h = num(t.height) ?? (lv ? lv * 3.7 + 2 : null)
    const m = num(t.min_height) ?? (num(t['building:min_level']) ? num(t['building:min_level']) * 3.7 : 0)
    const o = { id: e.id, p, h, m, seed, n: t.name, mat: t['building:material'] || t['building:facade:material'] || '', col: t['building:colour'] || t['building:color'] || '', roof: t['roof:shape'] || '', rh: num(t['roof:height']) || 0, a: area(p) }
    ;(isPart ? parts : outlines).push(o)
  }
}
for (const o of outlines) o.h ??= 14 + o.seed * 26
const blds = [], footprints = []
for (const o of outlines) {
  const mine = parts.filter(q => !q.used && inside(centroid(q.p), o.p) )
  const covered = mine.filter(q => q.m < 6).reduce((s, q) => s + q.a, 0)
  footprints.push(o)
  if (mine.length && covered > o.a * .45) for (const q of mine) { q.used = true; blds.push({ ...q, h: q.h ?? o.h, n: undefined, seed: o.seed, mat: q.mat || o.mat, col: q.col || o.col }) }
  else { blds.push(o); for (const q of mine) { q.used = true; if ((q.h ?? 0) > o.h) blds.push({ ...q, seed: o.seed, mat: q.mat || o.mat, col: q.col || o.col }) } }
}
// 0 masonry, 1 glass, 2 brick, 3 limestone/concrete, 4 dark steel
const style = (b) => /glass/.test(b.mat) ? 1 : /brick/.test(b.mat) ? 2 : /metal|steel/.test(b.mat) ? 4 : /stone|concrete|granite|marble/.test(b.mat) ? 3 : b.h > 150 ? 1 : b.seed < .22 ? 2 : b.seed < .5 ? 0 : b.seed < .7 ? 3 : b.seed < .88 ? 1 : 4
const flat = (p) => p.flat()

const ROADW = (n, t) => {
  if (/^(5th|6th|7th|8th|Madison) Av/.test(n)) return n.startsWith('Mad') ? 16 : 17
  if (/^Park Av/.test(n)) return 11
  if (n === 'Broadway') return t.highway === 'secondary' ? 14 : 10.5
  if (/42nd/.test(n)) return 18
  if (/Vanderbilt/.test(n)) return 10
  return 10
}
const roads = [], streetPts = {}
for (const e of src) {
  const t = e.tags || {}; if (e.type !== 'way' || !/^(primary|secondary|tertiary|residential|unclassified|living_street)$/.test(t.highway || '') || !t.name || t.tunnel || num(t.layer) > 0) continue
  let p = e.geometry.map(W); if (!near(p, 60)) continue
  const w = ROADW(t.name, t)
  roads.push({ n: t.name, w, p: flat(p.map(([x, z]) => [r1(x), r1(z)])) })
  const key = t.name.replace(/^(West|East) /, '')
  const s = streetPts[key] ??= { pts: [], w, d: 0, two: false }
  const ax = /Street/.test(key) ? 0 : 1
  s.ax = ax; for (const q of p) s.pts.push(q)
  s.d += (p.at(-1)[ax] - p[0][ax]); if (t.oneway !== 'yes') s.two = true
}
// One ordered centre line per named street, used for contracts, traffic and street signs.
const streets = []
for (const [name, s] of Object.entries(streetPts)) {
  if (/Park Av|Vanderbilt|Depew/.test(name)) continue
  const ax = s.ax, q = s.pts.sort((a, b) => a[ax] - b[ax]), out = []
  for (const c of q) { const l = out.at(-1); if (!l || c[ax] - l[ax] > 9) out.push([r1(c[0]), r1(c[1])]) }
  if (out.length < 3 || out.at(-1)[ax] - out[0][ax] < 300) continue
  streets.push({ n: name, ax, w: s.w, two: s.two, d: s.d >= 0 ? 1 : -1, p: flat(out) })
}
const pts = (f) => src.filter(e => e.type === 'node' && f(e.tags || {})).map(e => ({ t: e.tags, w: W(e) })).filter(e => Math.abs(e.w[0]) < 505 && Math.abs(e.w[1]) < 505)
const trees = pts(t => t.natural === 'tree').flatMap(e => [r1(e.w[0]), r1(e.w[1])])
const signals = pts(t => t.highway === 'traffic_signals').map(e => [r1(e.w[0]), r1(e.w[1])])
const seen = new Set()
const places = pts(t => t.name && (t.shop || /cafe|restaurant|fast_food|theatre/.test(t.amenity || ''))).filter(e => e.t.name.length < 26 && !seen.has(e.t.name) && seen.add(e.t.name)).map(e => ({ n: e.t.name, k: e.t.amenity === 'theatre' ? 't' : e.t.amenity ? 'f' : 's', x: r1(e.w[0]), z: r1(e.w[1]) }))
const names = footprints.filter(o => o.n && o.n.length < 34).map(o => { const c = centroid(o.p); return { n: o.n, x: r1(c[0]), z: r1(c[1]), h: Math.round(o.h) } }).filter(o => Math.abs(o.x) < 470 && Math.abs(o.z) < 480)
const areas = []
for (const e of src) { const t = e.tags || {}; if (e.type !== 'way' || !/^(park|garden|ice_rink)$/.test(t.leisure || '')) continue; const p = clean(e.geometry.map(W)); if (p.length > 2 && near(p, 0) && area(p) > 30) areas.push({ k: t.leisure === 'ice_rink' ? 'ice' : 'park', n: t.name, p: flat(p) }) }
const city = {
  attribution: '(c) OpenStreetMap contributors, ODbL', half: HALF, streets, roads, signals, places, names, areas, trees,
  foot: footprints.map(o => flat(o.p)),
  blds: blds.filter(b => b.h > b.m + .5).map(b => ({ p: flat(b.p), h: r1(b.h), ...(b.m ? { m: r1(b.m) } : {}), s: style(b), r: Math.round(b.seed * 999), ...(b.rh && b.roof && b.roof !== 'flat' ? { rh: r1(b.rh) } : {}) })),
}
fs.writeFileSync(new URL('../public/data/city.json', import.meta.url), JSON.stringify(city))
console.log({ blds: city.blds.length, foot: city.foot.length, roads: roads.length, streets: streets.map(s => `${s.n}:${s.d}${s.two ? '*' : ''} [${s.p.slice(0, 2)} .. ${s.p.slice(-2)}] w${s.w}`), trees: trees.length / 2, signals: signals.length, places: places.length, names: names.length, areas: areas.map(a => a.k + ':' + a.n).filter(a => !/undefined/.test(a)), kb: Math.round(JSON.stringify(city).length / 1024) })
