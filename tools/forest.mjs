// Turns the compiled Midtown map into a calm forest town: one small cabin for each café, library, bookshop and
// shop, the old streets as narrow footpaths, a river with a bridge wherever a path crosses it, and trees everywhere else.
// Reads tools/city-osm.json (the map build-city.mjs makes) and writes public/data/city.json. Same input, same output.
import fs from 'node:fs'
import { kindOf } from '../public/js/places.js'

const SRC = new URL('./city-osm.json', import.meta.url), OUT = new URL('../public/data/city.json', import.meta.url)
if (!fs.existsSync(SRC)) fs.copyFileSync(OUT, SRC)
const d = JSON.parse(fs.readFileSync(SRC, 'utf8'))
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const r1 = (v) => Math.round(v * 10) / 10

// Distance from a point to a segment, and to a polyline given as flat [x, z, x, z, ...].
const seg = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l)) : 0, x = ax + dx * t, z = az + dz * t; return { d: Math.hypot(px - x, pz - z), x, z, dx, dz } }
const line = (px, pz, p, closed = false) => { let best = { d: Infinity }; const n = p.length / 2; for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n, s = seg(px, pz, p[i * 2], p[i * 2 + 1], p[j * 2], p[j * 2 + 1]); if (s.d < best.d) best = s } return best }
const inside = (x, z, p) => { let c = false; const n = p.length / 2; for (let i = 0, j = n - 1; i < n; j = i++) { const xi = p[i * 2], zi = p[i * 2 + 1], xj = p[j * 2], zj = p[j * 2 + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c } return c }
// The map keeps every outline turning the same way (positive area); the walls' outsides depend on it.
const area = (p) => { let s = 0; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; s += p[i] * p[j + 1] - p[j] * p[i + 1] } return s }
const turn = (p) => { if (area(p) >= 0) return p; const q = []; for (let i = p.length - 2; i >= 0; i -= 2) q.push(p[i], p[i + 1]); return q }

const PATH = 6, roads = d.roads.map(r => ({ ...r, w: PATH })), streets = d.streets.map(s => ({ ...s, w: PATH }))
const nearRoad = (x, z) => { let m = Infinity; for (const r of roads) m = Math.min(m, line(x, z, r.p).d); return m }

// ---- Cabins: the door stays where the real shop's door was, the cabin sits behind it.
const SIZE = { cafe: [12, 10, 6.2, 3.4, 2], books: [15, 12, 7.4, 3.8, 3], market: [17, 14, 6.6, 3.2, 0] }
const MATCH = [['market', 8], ['books', 4], ['cafe', 14]], chosen = [], cabins = []
const rect = (qx, qz, tx, tz, nx, nz, w, dep) => [qx - tx * w / 2, qz - tz * w / 2, qx + tx * w / 2, qz + tz * w / 2, qx + tx * w / 2 - nx * dep, qz + tz * w / 2 - nz * dep, qx - tx * w / 2 - nx * dep, qz - tz * w / 2 - nz * dep]
const clash = (p) => { const n = p.length / 2; for (let i = 0; i < n; i++) for (let t = 0; t <= 1; t += .25) { const j = (i + 1) % n, x = p[i * 2] + (p[j * 2] - p[i * 2]) * t, z = p[i * 2 + 1] + (p[j * 2 + 1] - p[i * 2 + 1]) * t; if (nearRoad(x, z) < PATH / 2 + 1.2) return true; for (const c of cabins) if (inside(x, z, c.p) || line(x, z, c.p, true).d < 3) return true } return false }
for (const [kind, most] of MATCH) {
  let n = 0
  for (const p of d.places) {
    if (n >= most || kindOf(p.n) !== kind || Math.abs(p.x) > 465 || Math.abs(p.z) > 465) continue
    if (chosen.some(c => Math.hypot(c.x - p.x, c.z - p.z) < (c.kind === kind ? 55 : 12))) continue
    let best = { d: Infinity }; for (const f of d.foot) { const s = line(p.x, p.z, f, true); if (s.d < best.d) best = { ...s, f } }
    if (best.d > 6) continue
    const l = Math.hypot(best.dx, best.dz), tx = best.dx / l, tz = best.dz / l; let nx = tz, nz = -tx; if (inside(best.x + nx * .5, best.z + nz * .5, best.f)) { nx = -nx; nz = -nz }
    const [w0, d0, walls, roof, style] = SIZE[kind]; let p4 = null
    for (const k of [1, .8, .65]) { const q = turn(rect(best.x, best.z, tx, tz, nx, nz, w0 * k, d0 * k)); if (!clash(q)) { p4 = q; break } }
    if (!p4) continue
    chosen.push({ ...p, kind }); n++
    cabins.push({ p: p4, n: p.n, kind, x: best.x + nx * 1, z: best.z + nz * 1, h: walls + roof, rh: roof, s: style })
  }
}
// The library: a stone hall facing 5th Avenue, where findPlaces looks for its door.
const lib = d.names.find(n => /Schwarzman/.test(n.n)), LIBX = 272
if (lib) cabins.push({ p: turn([LIBX, lib.z - 15, LIBX, lib.z + 15, LIBX - 24, lib.z + 15, LIBX - 24, lib.z - 15]), n: lib.n, kind: 'library', x: LIBX + 1, z: lib.z, h: 13, rh: 4.5, s: 3 })

// ---- The river: picked where it passes furthest from every cabin, Bryant Park and the spot you start on.
const RW = 18, park = d.areas.find(a => a.n === 'Bryant Park'), riverZ = (zc, x) => zc + 38 * Math.sin(x / 95 + 1.3) + 14 * Math.sin(x / 41)
let bestZ = 0, bestGap = -1
for (let zc = -420; zc <= 420; zc += 5) {
  let gap = Infinity
  for (let x = -520; x <= 520; x += 8) { const z = riverZ(zc, x); for (const c of cabins) gap = Math.min(gap, line(x, z, c.p, true).d - RW / 2); if (park) gap = Math.min(gap, line(x, z, park.p, true).d - RW / 2 + (inside(x, z, park.p) ? -999 : 0)); if (Math.abs(x - 50) < 30) gap = Math.min(gap, Math.abs(z - 108) - 40) }
  if (gap > bestGap) { bestGap = gap; bestZ = zc }
}
const top = [], low = []; for (let x = -540; x <= 540; x += 6) { const z = riverZ(bestZ, x); top.push(x, z - RW / 2); low.push(x, z + RW / 2) }
const river = []; for (let i = 0; i < top.length; i += 2) river.push(top[i], top[i + 1]); for (let i = low.length - 2; i >= 0; i -= 2) river.push(low[i], low[i + 1])
const riverP = turn(river), riverLine = []; for (let x = -540; x <= 540; x += 6) riverLine.push(x, riverZ(bestZ, x))

// ---- Trees: a jittered grid over the open ground. The parks keep their own trees.
const inPark = (x, z) => d.areas.some(a => inside(x, z, a.p)), trees = []
for (let i = 0; i < d.trees.length; i += 2) if (inPark(d.trees[i], d.trees[i + 1])) trees.push(d.trees[i], d.trees[i + 1])
const STEP = 8.5
for (let gx = -505; gx <= 505; gx += STEP) for (let gz = -505; gz <= 505; gz += STEP) {
  const x = gx + (rnd() - .5) * STEP * 1.1, z = gz + (rnd() - .5) * STEP * 1.1; if (rnd() < .2 + .25 * Math.max(0, Math.sin(gx / 61) * Math.sin(gz / 47))) continue
  if (inPark(x, z) || nearRoad(x, z) < PATH / 2 + 3.8 || line(x, z, riverLine).d < RW / 2 + 2.5) continue
  if (cabins.some(c => inside(x, z, c.p) || line(x, z, c.p, true).d < 4 || Math.hypot(c.x - x, c.z - z) < 9)) continue
  trees.push(r1(x), r1(z))
}

const out = {
  ...d, calm: true, roads, streets, signals: [],
  places: cabins.filter(c => c.kind !== 'library').map(c => ({ n: c.n, k: c.kind, x: r1(c.x), z: r1(c.z) })),
  names: cabins.map(c => ({ n: c.n, x: r1(c.x), z: r1(c.z), h: Math.round(c.h) })),
  areas: [...d.areas, { k: 'water', n: 'River', p: riverP.map(r1) }],
  foot: [...cabins.map(c => c.p.map(r1)), riverP.map(r1)],
  blds: cabins.map((c, i) => ({ p: c.p.map(r1), h: c.h, s: c.s, r: Math.round(rnd() * 999), rh: c.rh })),
  trees, river: { z: bestZ, w: RW, line: riverLine.map(r1) },
}
fs.writeFileSync(OUT, JSON.stringify(out))
console.log({ cabins: cabins.length, kinds: cabins.reduce((m, c) => (m[c.kind] = (m[c.kind] || 0) + 1, m), {}), riverZ: bestZ, riverGap: Math.round(bestGap), trees: trees.length / 2, bytes: JSON.stringify(out).length })
