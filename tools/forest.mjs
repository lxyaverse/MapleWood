// Turns the compiled Midtown map into a calm forest town: a few big cabins for the cafés, the library and a bookshop,
// one for each shop, the old streets as narrow footpaths, a river with a bridge wherever a path crosses it, and trees everywhere else.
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

// ---- The river. It was first picked to pass furthest from every cabin, Bryant Park and the spot you start on;
// it stays there now, so nothing anyone built beside it ends up under water. Cabins keep clear of it instead.
const RW = 18, riverZ = (zc, x) => zc + 38 * Math.sin(x / 95 + 1.3) + 14 * Math.sin(x / 41), bestZ = 170
const top = [], low = []; for (let x = -540; x <= 540; x += 6) { const z = riverZ(bestZ, x); top.push(x, z - RW / 2); low.push(x, z + RW / 2) }
const river = []; for (let i = 0; i < top.length; i += 2) river.push(top[i], top[i + 1]); for (let i = low.length - 2; i >= 0; i -= 2) river.push(low[i], low[i + 1])
const riverP = turn(river), riverLine = []; for (let x = -540; x <= 540; x += 6) riverLine.push(x, riverZ(bestZ, x))
const inPark = (x, z) => d.areas.some(a => inside(x, z, a.p))

// ---- Cabins: the door stays where the real shop's door was, the cabin sits behind it.
// Few and big: one café in the middle near where you start and one out each way, the Public Library and one bookshop
// beside the start, and the shops as before. Each kept place is named with where its door is, as names repeat.
const SIZE = { cafe: [20, 16, 8, 5, 2], books: [26, 20, 9.5, 5.5, 3], market: [17, 14, 6.6, 3.2, 0], pets: [16, 13, 6.4, 3.2, 1] }
const KEEP = { cafe: [['Café Cello', 101, 22], ['Cafe Zaiya', -30, 446], ['Magnolia Bakery', 5, -232], ['Cafe Alice', 359, -81], ['Masseria Caffe & Bakery', -449, -157]], books: [['BOOKOFF New York', 105, 85]] }
const kept = (kind, p) => !KEEP[kind] || KEEP[kind].some(([n, x, z]) => n === p.n && Math.hypot(p.x - x, p.z - z) < 15)
// The map data has no pet shop, so the unused shop door nearest PETAT (close to where you start) that fits a cabin becomes Maplewood Pets.
const MATCH = [['market', 8], ['books', 1], ['cafe', 5], ['pets', 1]], chosen = [], cabins = [], PETAT = [75, 45]
const k1 = (p, w0) => Math.round(Math.hypot(p[2] - p[0], p[3] - p[1]) / w0 * 100) / 100
const rect = (qx, qz, tx, tz, nx, nz, w, dep) => [qx - tx * w / 2, qz - tz * w / 2, qx + tx * w / 2, qz + tz * w / 2, qx + tx * w / 2 - nx * dep, qz + tz * w / 2 - nz * dep, qx - tx * w / 2 - nx * dep, qz - tz * w / 2 - nz * dep]
const clash = (p) => { const n = p.length / 2; for (let i = 0; i < n; i++) for (let t = 0; t <= 1; t += .25) { const j = (i + 1) % n, x = p[i * 2] + (p[j * 2] - p[i * 2]) * t, z = p[i * 2 + 1] + (p[j * 2 + 1] - p[i * 2 + 1]) * t; if (nearRoad(x, z) < PATH / 2 + 1.2) return 'a path'; if (line(x, z, riverLine).d < RW / 2 + 3) return 'the river'; if (inPark(x, z)) return 'a park'; for (const c of cabins) if (inside(x, z, c.p) || line(x, z, c.p, true).d < 3) return c.n } return '' }
for (const [kind, most] of MATCH) {
  let n = 0
  const pool = kind === 'pets' ? d.places.filter(p => !kindOf(p.n) && Math.hypot(p.x - PETAT[0], p.z - PETAT[1]) < 140).sort((a, b) => Math.hypot(a.x - PETAT[0], a.z - PETAT[1]) - Math.hypot(b.x - PETAT[0], b.z - PETAT[1])) : d.places
  for (const p of pool) {
    if (n >= most || (kind === 'pets' ? kindOf(p.n) : kindOf(p.n) !== kind) || !kept(kind, p) || Math.abs(p.x) > 465 || Math.abs(p.z) > 465) continue
    if (chosen.some(c => Math.hypot(c.x - p.x, c.z - p.z) < (c.kind === kind ? 55 : 12))) continue
    let best = { d: Infinity }; for (const f of d.foot) { const s = line(p.x, p.z, f, true); if (s.d < best.d) best = { ...s, f } }
    if (best.d > 6) continue
    // The game opens only doors in walls that face along the grid, so a cabin set at an angle (on Broadway) is no use.
    const l = Math.hypot(best.dx, best.dz), tx = best.dx / l, tz = best.dz / l; if (Math.max(Math.abs(tx), Math.abs(tz)) < .98) continue; let nx = tz, nz = -tx; if (inside(best.x + nx * .5, best.z + nz * .5, best.f)) { nx = -nx; nz = -nz }
    const [w0, d0, walls, roof, style] = SIZE[kind]; let p4 = null
    // The biggest cabin that fits, slid along the street if it must be: the door stays where it is, somewhere along the front.
    const why = []; for (const k of [1, .8, .65]) { for (const sh of [0, -.2, .2, -.35, .35]) { const w = w0 * k, q = turn(rect(best.x + tx * sh * w, best.z + tz * sh * w, tx, tz, nx, nz, w, d0 * k)), hit = clash(q); if (!hit) { p4 = q; break } if (!sh) why.push(k + ': ' + hit) } if (p4) break }
    if (!p4) { if (KEEP[kind]) console.log('no room for', p.n, why.join(', ')); continue }
    if (kind === 'pets') p.n = 'Maplewood Pets'; chosen.push({ ...p, kind }); n++; console.log(kind.padEnd(7), p.n.padEnd(26), 'scale', k1(p4, w0), r1(best.x), r1(best.z))
    cabins.push({ p: p4, n: p.n, kind, x: best.x + nx * 1, z: best.z + nz * 1, h: walls + roof, rh: roof, s: style })
  }
}
// The library: a great stone hall facing 5th Avenue, where findPlaces looks for its door.
const lib = d.names.find(n => /Schwarzman/.test(n.n)), LIBX = 272, LW = 46, LD = 34
if (lib) { const q = turn([LIBX, lib.z - LW / 2, LIBX, lib.z + LW / 2, LIBX - LD, lib.z + LW / 2, LIBX - LD, lib.z - LW / 2]); console.log('library clash', clash(q)); cabins.push({ p: q, n: lib.n, kind: 'library', x: LIBX + 1, z: lib.z, h: 18, rh: 6, s: 3 }) }

// ---- Trees: a jittered grid over the open ground. The parks keep their own trees.
// Big places stand in a clearing, with open ground in front of the door, so you can see them from the path: [round the walls, in front of the door].
const CLEAR = { market: [4, 9], cafe: [6, 14], books: [6, 16], pets: [5, 11], library: [8, 22] }, trees = []
for (let i = 0; i < d.trees.length; i += 2) if (inPark(d.trees[i], d.trees[i + 1])) trees.push(d.trees[i], d.trees[i + 1])
const STEP = 8.5
for (let gx = -505; gx <= 505; gx += STEP) for (let gz = -505; gz <= 505; gz += STEP) {
  const x = gx + (rnd() - .5) * STEP * 1.1, z = gz + (rnd() - .5) * STEP * 1.1; if (rnd() < .2 + .25 * Math.max(0, Math.sin(gx / 61) * Math.sin(gz / 47))) continue
  if (inPark(x, z) || nearRoad(x, z) < PATH / 2 + 3.8 || line(x, z, riverLine).d < RW / 2 + 2.5) continue
  if (cabins.some(c => inside(x, z, c.p) || line(x, z, c.p, true).d < CLEAR[c.kind][0] || Math.hypot(c.x - x, c.z - z) < CLEAR[c.kind][1])) continue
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
console.log({ cabins: cabins.length, kinds: cabins.reduce((m, c) => (m[c.kind] = (m[c.kind] || 0) + 1, m), {}), riverZ: bestZ, trees: trees.length / 2, bytes: JSON.stringify(out).length })
