// Turns the compiled map into everything the simulation asks about: what is underfoot, how far the
// nearest wall is, which street this is, and the list of road segments that can be opened.
import { HALF, MAP, N, K, EDGE, CLEAR } from './config.js'
import { Solid, walk } from './solid.js'

const PX = MAP / (HALF * 2)
export const RINK = 'Bryant Park rink'
// Bryant Park's lawn becomes a skating rink in winter, as the real one does. It joins the map's areas once, before the
// ground is painted, so the ice shows and counts as ice underfoot.
export function addRink(d) {
  if (d.areas.some(a => a.n === RINK)) return; const b = d.areas.find(a => a.n === 'Bryant Park'); if (!b) return
  const xs = b.p.filter((_, i) => i % 2 === 0), zs = b.p.filter((_, i) => i % 2), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), x = x0 + (x1 - x0) * .52, z = (z0 + z1) / 2
  d.areas.push({ k: 'ice', n: RINK, p: [x - 28, z - 15, x + 28, z - 15, x + 28, z + 15, x - 28, z + 15] })
}

const surface = () => { if (typeof OffscreenCanvas !== 'undefined' && typeof document === 'undefined') return new OffscreenCanvas(MAP, MAP); const c = document.createElement('canvas'); c.width = c.height = MAP; return c }
const canvas = () => { const g = surface().getContext('2d', { willReadFrequently: true }); g.setTransform(PX, 0, 0, PX, MAP / 2, MAP / 2); return g }
const trace = (g, p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]) }

// Exact distance (in pixels) from every pixel to the nearest one whose mask equals `want`.
// Every sweep runs along rows, in memory order, which is several times faster than walking down columns.
export function distance(mask, want) {
  const n = MAP, N2 = n * n, g = new Uint16Array(N2), INF = 4096, out = new Float32Array(N2)
  for (let i = 0; i < n; i++) g[i] = mask[i] === want ? 0 : INF
  for (let i = n; i < N2; i++) g[i] = mask[i] === want ? 0 : Math.min(INF, g[i - n] + 1)
  for (let i = N2 - n - 1; i >= 0; i--) { const d = g[i + n] + 1; if (d < g[i]) g[i] = d }
  const v = new Int32Array(n + 1), z = new Int32Array(n + 2), f = new Int32Array(n)
  for (let y = 0; y < n; y++) {
    const o = y * n; let any = false
    for (let x = 0; x < n; x++) { const d = g[o + x]; f[x] = d * d; if (d) any = true }
    if (!any) continue
    // Lower envelope of parabolas. z[k] is the first pixel where parabola v[k] is the nearest.
    let k = 0; v[0] = 0; z[0] = 0
    for (let q = 1; q < n; q++) {
      const fq = f[q] + q * q; let s = 0
      while (k >= 0) { const p = v[k]; s = Math.floor((fq - f[p] - p * p) / (2 * (q - p))) + 1; if (s <= z[k]) k--; else break }
      if (k < 0) { k = 0; v[0] = q; z[0] = 0 } else if (s < n) { k++; v[k] = q; z[k] = s }
    }
    z[k + 1] = n
    for (let j = 0; j <= k; j++) { const p = v[j], h = f[p], e = z[j + 1]; if (!h && e - z[j] === 1 && z[j] === p) continue; for (let x = z[j]; x < e; x++) { const d = x - p; out[o + x] = Math.sqrt(d * d + h) } }
  }
  return out
}

export class City {
  // `baked` holds the arrays raster() makes, when a worker has already made them. That worker passes false and calls the steps itself.
  constructor(d, baked) {
    addRink(d); this.d = d; this.streets = d.streets
    for (const s of this.streets) { s.short = s.n.replace('Street', 'St').replace('Avenue', 'Av') }
    this.findCrossings(); if (baked) Object.assign(this, { kind: baked.kind, mask: baked.mask, sdf: baked.sdf }); else if (baked === false) return; else this.raster(); this.makeSegments(); this.solid = new Solid(HALF); this.push = this.push.bind(this); this.ok = this.ok.bind(this)
  }
  // Point on a street at coordinate `a` along its main axis.
  at(s, a) {
    const p = s.p, x = s.ax; let i = 2
    while (i < p.length - 2 && p[i + x] < a) i += 2
    const t = (a - p[i - 2 + x]) / (p[i + x] - p[i - 2 + x] || 1), o = p[i - 1 - x] + (p[i + 1 - x] - p[i - 1 - x]) * Math.max(0, Math.min(1, t))
    return x ? [o, a] : [a, o]
  }
  findCrossings() {
    this.cross = []
    for (const a of this.streets) if (!a.ax) for (const b of this.streets) if (b.ax) {
      let x = 0, z = 0
      for (let i = 0; i < 4; i++) { z = this.at(a, x)[1]; x = this.at(b, z)[0] }
      if (Math.abs(x) > HALF || Math.abs(z) > HALF) continue
      this.cross.push({ x, z, a, b })
    }
    for (const s of this.streets) s.cuts = this.cross.filter(c => c.a === s || c.b === s).map(c => ({ v: s.ax ? c.z : c.x, o: s.ax ? c.a : c.b, c })).sort((p, q) => p.v - q.v)
  }
  raster() { const p = this.paint(); this.measureWalls(p, distance(p.solid, 1), distance(p.solid, 0)) }
  // What is underfoot, drawn from the map.
  paint() {
    const d = this.d, road = canvas(), mark = canvas(), wall = canvas(), spec = canvas()
    for (const g of [road, wall]) { g.lineJoin = 'round'; g.lineCap = 'butt' }
    road.strokeStyle = '#fff'
    for (const r of d.roads) { road.lineWidth = r.w; trace(road, r.p); road.stroke() }
    for (const c of this.cross) { road.fillStyle = '#fff'; road.fillRect(c.x - c.b.w / 2, c.z - c.a.w / 2, c.b.w, c.a.w) }
    wall.fillStyle = '#fff'; for (const p of d.foot) { trace(wall, p); wall.closePath(); wall.fill() }
    // Streets that run under buildings stay passable.
    wall.globalCompositeOperation = 'destination-out'; for (const r of d.roads) { wall.lineWidth = r.w + 2.4; trace(wall, r.p); wall.stroke() }
    for (const a of d.areas) { spec.fillStyle = a.k === 'ice' ? '#fff' : a.k === 'water' ? '#c8c8c8' : '#808080'; trace(spec, a.p); spec.closePath(); spec.fill() }
    // Lane lines, then crossings wiped and painted with zebra bars.
    mark.strokeStyle = '#bbb'
    for (const s of d.calm ? [] : this.streets) {
      if (s.n === 'Broadway') continue
      const lanes = s.w > 14 ? 4 : 2, off = (k) => { const p = []; for (let i = 0; i < s.p.length; i += 2) p.push(s.p[i] + (s.ax ? k : 0), s.p[i + 1] + (s.ax ? 0 : k)); return p }
      for (let i = 1; i < lanes; i++) { mark.lineWidth = .28; mark.setLineDash(s.two && i === 2 ? [] : [3, 6]); trace(mark, off((i / lanes - .5) * s.w)); mark.stroke() }
    }
    mark.setLineDash([])
    for (const c of d.calm ? [] : this.cross) {
      const w = c.b.w, h = c.a.w
      mark.clearRect(c.x - w / 2 - 7, c.z - h / 2 - 7, w + 14, h + 14); mark.fillStyle = '#ddd'
      if (c.b.n === 'Broadway') continue
      for (let t = -w / 2 + .7; t < w / 2 - .5; t += 1.5) for (const s of [-1, 1]) mark.fillRect(c.x + t, c.z + s * (h / 2 + 2.6) - 1.6, .75, 3.2)
      for (let t = -h / 2 + .7; t < h / 2 - .5; t += 1.5) for (const s of [-1, 1]) mark.fillRect(c.x + s * (w / 2 + 2.6) - 1.6, c.z + t, 3.2, .75)
    }
    // Whole pixels at a time, alpha in the top byte: three times quicker than reading each channel.
    const A = (g) => new Uint32Array(g.getImageData(0, 0, MAP, MAP).data.buffer)
    const r = A(road), m = A(mark), w = A(wall), s = A(spec), n = MAP * MAP
    const kind = this.kind = new Uint8Array(n), mask = new Uint32Array(n), solid = new Uint8Array(n), { WALL, ROAD, ICE, PARK, WALK } = K; this.mask = new Uint8Array(mask.buffer)
    for (let i = 0; i < n; i++) {
      const rd = r[i] >>> 24, sp = s[i] >>> 24 > 100 ? s[i] & 255 : 0, in_ = solid[i] = w[i] >>> 31
      kind[i] = in_ ? WALL : rd > 127 ? ROAD : sp > 200 ? ICE : sp ? PARK : WALK; mask[i] = rd | (rd > 200 ? m[i] >>> 24 : 0) << 8 | sp << 16
    }
    return { mask, solid }
  }
  // How far every pixel is from a wall: `out` for the open air, `inn` for the inside of buildings.
  measureWalls({ mask, solid }, out, inn) {
    const sdf = this.sdf = out
    for (let i = 0, n = MAP * MAP; i < n; i++) { if (solid[i]) { sdf[i] = -(inn[i] - .5) / PX; continue } const d = sdf[i] = (out[i] - .5) / PX; mask[i] |= (d >= 7.96875 ? 255 : d * 32 | 0) << 24 }
  }
  px(x, z) { const i = (x + HALF) * PX | 0, j = (z + HALF) * PX | 0; return i < 0 || j < 0 || i >= MAP || j >= MAP ? -1 : j * MAP + i }
  kindAt(x, z) { const i = this.px(x, z); return i < 0 ? K.WALL : this.kind[i] }
  // Signed distance to the nearest wall in metres; negative inside a building.
  wall(x, z) {
    const u = Math.max(0, Math.min(MAP - 1.01, (x + HALF) * PX - .5)), v = Math.max(0, Math.min(MAP - 1.01, (z + HALF) * PX - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * MAP + i, s = this.sdf
    return (s[o] * (1 - a) + s[o + 1] * a) * (1 - b) + (s[o + MAP] * (1 - a) + s[o + MAP + 1] * a) * b
  }
  normal(x, z) { const e = .6, a = this.wall(x + e, z) - this.wall(x - e, z), b = this.wall(x, z + e) - this.wall(x, z - e), l = Math.hypot(a, b) || 1; return [a / l, b / l] }
  // Moves a circle out of walls, whatever stands in the street, and the map edge. Returns how far it was moved.
  push(p, r) {
    let hit = this.solid.push(p, r); const d = this.wall(p.x, p.z)
    if (d < r) { const [a, b] = this.normal(p.x, p.z); p.x += a * (r - d); p.z += b * (r - d); hit = Math.max(hit, r - d) }
    if (p.x > EDGE || p.x < -EDGE) { const x = Math.sign(p.x) * EDGE; hit = Math.max(hit, Math.abs(p.x - x)); p.x = x } if (p.z > EDGE || p.z < -EDGE) { const z = Math.sign(p.z) * EDGE; hit = Math.max(hit, Math.abs(p.z - z)); p.z = z }
    return hit
  }
  ok(p, r) { return this.wall(p.x, p.z) > r * .6 }
  move(p, dx, dz, r) { return walk(p, dx, dz, r, this.push, this.ok) }
  // How far you can see in a direction before a wall. Each look jumps as far as the nearest wall allows.
  ray(x, z, dx, dz, far, pad = .35) { const l = Math.hypot(dx, dz); if (l < .01) return far; let t = 0; for (let i = 0; i < 24; i++) { const d = this.wall(x + dx * t, z + dz * t) - pad; if (d < .04) return t; t += d / l; if (t >= far) return far } return t }
  makeSegments() {
    this.segs = []; this.blocks = []
    const LEN = 14
    for (const s of this.streets) {
      const lo = Math.max(-490, s.p[s.ax]), hi = Math.min(490, s.p[s.p.length - 2 + s.ax])
      if (Math.abs(this.at(s, 0)[1 - s.ax]) > 492) continue
      for (let a = lo; a + LEN <= hi; a += LEN) {
        const [x, z] = this.at(s, a + LEN / 2), [x0, z0] = this.at(s, a), [x1, z1] = this.at(s, a + LEN), l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l, idx = []
        for (const u of [-5, 0, 5]) for (const t of [-.68, -.23, .23, .68]) {
          const px = x + dx * u - dz * t * s.w / 2, pz = z + dz * u + dx * t * s.w / 2
          if (this.kindAt(px, pz) === K.ROAD) idx.push(((pz + HALF) * 4 | 0) * N + ((px + HALF) * 4 | 0))
        }
        if (idx.length >= 8) this.segs.push({ i: this.segs.length, s, a: a + LEN / 2, x, z, dx, dz, w: s.w, l: LEN, idx, frac: 0, open: false, adopted: 0 })
      }
      // Contracts are named the way a dispatcher would say them: this street, between those two.
      for (let i = 0; i + 1 < s.cuts.length; i++) {
        const p = s.cuts[i], q = s.cuts[i + 1]; if (q.v - p.v < 50 || p.o.n === 'Broadway' || q.o.n === 'Broadway') continue
        const segs = this.segs.filter(g => g.s === s && g.a > p.v && g.a < q.v)
        if (segs.length > 2) this.blocks.push({ s, segs, from: p.o, to: q.o, x: (segs[0].x + segs.at(-1).x) / 2, z: (segs[0].z + segs.at(-1).z) / 2 })
      }
    }
  }
  measure(seg, H) { let n = 0; for (const i of seg.idx) if (H[i] < CLEAR) n++; seg.frac = n / seg.idx.length; const was = seg.open; seg.open = seg.frac >= (was ? .45 : .58); if (!seg.open) seg.adopted = 0; return seg.open !== was }
  name(s, x) { return s.ax ? s.n : (x < 299 ? 'West ' : 'East ') + s.n }
  where(x, z) {
    let best = null, second = null
    for (const s of this.streets) { const [a, b] = this.at(s, s.ax ? z : x), d = Math.abs(s.ax ? x - a : z - b) - s.w / 2, e = { s, d }; if (!best || d < best.d) { second = best?.s.ax !== s.ax ? best : second; best = e } else if (s.ax !== best.s.ax && (!second || d < second.d)) second = e }
    return { main: best.d < 14 ? this.name(best.s, x) : 'Near ' + this.name(best.s, x), at: second ? this.name(second.s, x) : '', street: best.s }
  }
}
