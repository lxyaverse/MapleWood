// Turns the compiled map into everything the simulation asks about: what is underfoot, how far the
// nearest wall is, which street this is, and the list of road segments that can be opened.
import { HALF, MAP, N, K, EDGE, CLEAR } from './config.js'

const PX = MAP / (HALF * 2)

export async function loadCity(progress) {
  const res = await fetch('data/city.json')
  if (!res.ok) throw new Error('The city map did not load (' + res.status + ')')
  if (!res.body) return res.json()
  const rd = res.body.getReader(), parts = []; let got = 0
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; progress(got) }
  return JSON.parse(await new Blob(parts).text())
}

const canvas = () => { const c = document.createElement('canvas'); c.width = c.height = MAP; const g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(PX, 0, 0, PX, MAP / 2, MAP / 2); return g }
const trace = (g, p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]) }

// Exact distance (in pixels) from every pixel to the nearest one whose mask equals `want`.
function distance(mask, want) {
  const n = MAP, g = new Float32Array(n * n), INF = 4096
  for (let x = 0; x < n; x++) {
    let d = INF
    for (let y = 0, i = x; y < n; y++, i += n) { d = mask[i] === want ? 0 : d + 1; g[i] = d }
    d = INF
    for (let y = n - 1, i = x + n * (n - 1); y >= 0; y--, i -= n) { d = mask[i] === want ? 0 : d + 1; if (d < g[i]) g[i] = d }
  }
  const v = new Int32Array(n), z = new Float32Array(n + 1), f = new Float32Array(n)
  for (let y = 0; y < n; y++) {
    const o = y * n; let k = 0
    for (let x = 0; x < n; x++) f[x] = g[o + x] * g[o + x]
    v[0] = 0; z[0] = -1e20; z[1] = 1e20
    for (let q = 1; q < n; q++) {
      let s
      for (;;) { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * (q - p)); if (s <= z[k] && k > 0) k--; else break }
      if (s <= z[k]) { v[0] = q; z[1] = 1e20; k = 0; continue }
      v[++k] = q; z[k] = s; z[k + 1] = 1e20
    }
    k = 0
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const d = q - v[k]; g[o + q] = Math.sqrt(d * d + f[v[k]]) }
  }
  return g
}

export class City {
  constructor(d) {
    this.d = d; this.streets = d.streets
    for (const s of this.streets) { s.short = s.n.replace('Street', 'St').replace('Avenue', 'Av') }
    this.findCrossings(); this.raster(); this.makeSegments(); this.obstacles = new Map()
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
  raster() {
    const d = this.d, road = canvas(), mark = canvas(), wall = canvas(), spec = canvas()
    for (const g of [road, wall]) { g.lineJoin = 'round'; g.lineCap = 'butt' }
    road.strokeStyle = '#fff'
    for (const r of d.roads) { road.lineWidth = r.w; trace(road, r.p); road.stroke() }
    for (const c of this.cross) { road.fillStyle = '#fff'; road.fillRect(c.x - c.b.w / 2, c.z - c.a.w / 2, c.b.w, c.a.w) }
    wall.fillStyle = '#fff'; for (const p of d.foot) { trace(wall, p); wall.closePath(); wall.fill() }
    // Streets that run under buildings stay passable.
    wall.globalCompositeOperation = 'destination-out'; for (const r of d.roads) { wall.lineWidth = r.w + 2.4; trace(wall, r.p); wall.stroke() }
    for (const a of d.areas) { spec.fillStyle = a.k === 'ice' ? '#fff' : '#808080'; trace(spec, a.p); spec.closePath(); spec.fill() }
    // Lane lines, then crossings wiped and painted with zebra bars.
    mark.strokeStyle = '#bbb'
    for (const s of this.streets) {
      if (s.n === 'Broadway') continue
      const lanes = s.w > 14 ? 4 : 2, off = (k) => { const p = []; for (let i = 0; i < s.p.length; i += 2) p.push(s.p[i] + (s.ax ? k : 0), s.p[i + 1] + (s.ax ? 0 : k)); return p }
      for (let i = 1; i < lanes; i++) { mark.lineWidth = .28; mark.setLineDash(s.two && i === 2 ? [] : [3, 6]); trace(mark, off((i / lanes - .5) * s.w)); mark.stroke() }
    }
    mark.setLineDash([])
    for (const c of this.cross) {
      const w = c.b.w, h = c.a.w
      mark.clearRect(c.x - w / 2 - 7, c.z - h / 2 - 7, w + 14, h + 14); mark.fillStyle = '#ddd'
      if (c.b.n === 'Broadway') continue
      for (let t = -w / 2 + .7; t < w / 2 - .5; t += 1.5) for (const s of [-1, 1]) mark.fillRect(c.x + t, c.z + s * (h / 2 + 2.6) - 1.6, .75, 3.2)
      for (let t = -h / 2 + .7; t < h / 2 - .5; t += 1.5) for (const s of [-1, 1]) mark.fillRect(c.x + s * (w / 2 + 2.6) - 1.6, c.z + t, 3.2, .75)
    }
    const A = (g) => g.getImageData(0, 0, MAP, MAP).data
    const r = A(road), m = A(mark), w = A(wall), s = A(spec), n = MAP * MAP
    const kind = this.kind = new Uint8Array(n), mask = this.mask = new Uint8Array(n * 4), solid = new Uint8Array(n)
    for (let i = 0; i < n; i++) solid[i] = w[i * 4 + 3] > 127 ? 1 : 0
    const out = distance(solid, 1), inn = distance(solid, 0), sdf = this.sdf = out
    for (let i = 0; i < n; i++) {
      const j = i * 4, rd = r[j + 3], sp = s[j + 3] > 100 ? s[j] : 0
      if (solid[i]) sdf[i] = -(inn[i] - .5) / PX; else sdf[i] = (sdf[i] - .5) / PX
      kind[i] = solid[i] ? K.WALL : rd > 127 ? K.ROAD : sp > 200 ? K.ICE : sp ? K.PARK : K.WALK
      mask[j] = rd; mask[j + 1] = rd > 200 ? m[j + 3] : 0; mask[j + 2] = sp; mask[j + 3] = Math.max(0, Math.min(255, sdf[i] * 32))
    }
  }
  px(x, z) { const i = (x + HALF) * PX | 0, j = (z + HALF) * PX | 0; return i < 0 || j < 0 || i >= MAP || j >= MAP ? -1 : j * MAP + i }
  kindAt(x, z) { const i = this.px(x, z); return i < 0 ? K.WALL : this.kind[i] }
  // Signed distance to the nearest wall in metres; negative inside a building.
  wall(x, z) {
    const u = Math.max(0, Math.min(MAP - 1.01, (x + HALF) * PX - .5)), v = Math.max(0, Math.min(MAP - 1.01, (z + HALF) * PX - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * MAP + i, s = this.sdf
    return (s[o] * (1 - a) + s[o + 1] * a) * (1 - b) + (s[o + MAP] * (1 - a) + s[o + MAP + 1] * a) * b
  }
  normal(x, z) { const e = .6, a = this.wall(x + e, z) - this.wall(x - e, z), b = this.wall(x, z + e) - this.wall(x, z - e), l = Math.hypot(a, b) || 1; return [a / l, b / l] }
  addObstacle(x, z, r) { const k = (x >> 3) + ':' + (z >> 3); (this.obstacles.get(k) || this.obstacles.set(k, []).get(k)).push([x, z, r]) }
  // Pushes a circle out of walls, parked cars and the map edge. Returns how hard it was pushed.
  resolve(p, r) {
    let hit = 0
    for (let k = 0; k < 2; k++) {
      const d = this.wall(p.x, p.z)
      if (d < r) { const [a, b] = this.normal(p.x, p.z); p.x += a * (r - d); p.z += b * (r - d); hit = Math.max(hit, r - d) }
    }
    const i = p.x >> 3, j = p.z >> 3
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) for (const o of this.obstacles.get(a + ':' + b) || []) {
      const dx = p.x - o[0], dz = p.z - o[1], d = Math.hypot(dx, dz), m = r + o[2]
      if (d < m && d > .001) { p.x += dx / d * (m - d); p.z += dz / d * (m - d); hit = Math.max(hit, m - d) }
    }
    for (const k of ['x', 'z']) if (Math.abs(p[k]) > EDGE) { hit = Math.max(hit, Math.abs(p[k]) - EDGE); p[k] = Math.sign(p[k]) * EDGE }
    return hit
  }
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
