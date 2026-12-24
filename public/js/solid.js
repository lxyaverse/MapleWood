// Everything you cannot walk through. No drawing here, so it can be tested.
// Things that stand still are sorted once into 8 m squares, and each square lists all that can touch someone standing in it,
// so a step looks at one short list and makes no garbage.
const CELL = 8, REACH = .6
export class Solid {
  constructor(half = 512) { this.half = half; this.n = Math.ceil(half * 2 / CELL); this.list = []; this.start = null }
  circle(x, z, r) { this.list.push([x, z, r, 0, 0, 0, r]); this.start = null }
  // hl and hw are half its length and half its width; it points along yaw, like everything else here.
  box(x, z, hl, hw, yaw) { this.list.push([x, z, -Math.sin(yaw), -Math.cos(yaw), hl, hw, Math.hypot(hl, hw)]); this.start = null }
  sort() {
    const { n, list } = this, count = this.start = new Int32Array(n * n + 1), each = (f) => list.forEach((o, id) => { const e = o[6] + REACH, a = this.at(o[0] - e), b = this.at(o[0] + e), c = this.at(o[1] - e), d = this.at(o[1] + e); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) f(j * n + i, id) })
    each(k => { count[k + 1]++ }); for (let i = 0; i < n * n; i++) count[i + 1] += count[i]; const fill = count.slice(), ids = this.ids = new Int32Array(count[n * n]); each((k, id) => { ids[fill[k]++] = id }); this.data = Float32Array.from(list.flat())
  }
  at(v) { const i = (v + this.half) / CELL | 0; return i < 0 ? 0 : i >= this.n ? this.n - 1 : i }
  // Moves p out of whatever it overlaps. Returns how far it was moved.
  push(p, r) {
    if (!this.start) this.sort(); const k = this.at(p.z) * this.n + this.at(p.x), D = this.data; let hit = 0
    for (let i = this.start[k], e = this.start[k + 1]; i < e; i++) { const o = this.ids[i] * 7; hit = Math.max(hit, D[o + 4] ? outOfBox(p, r, D[o], D[o + 1], D[o + 2], D[o + 3], D[o + 4], D[o + 5]) : outOfCircle(p, r + D[o + 2], D[o], D[o + 1])) }
    return hit
  }
}
export function outOfCircle(p, m, x, z) {
  let dx = p.x - x, dz = p.z - z; const q = dx * dx + dz * dz; if (q >= m * m) return 0; let d = Math.sqrt(q); if (d < .001) { dx = 1; dz = 0; d = 1; p.x = x; p.z = z; p.x += m; return m }
  p.x += dx / d * (m - d); p.z += dz / d * (m - d); return m - d
}
// A box centred on x, z whose long side points along fx, fz.
export function outOfBox(p, r, x, z, fx, fz, hl, hw) {
  const dx = p.x - x, dz = p.z - z, a = dx * fx + dz * fz, b = dz * fx - dx * fz, A = Math.abs(a), B = Math.abs(b); if (A >= hl + r || B >= hw + r) return 0
  let u = 0, v = 0; if (A <= hl && B <= hw) { if (hl - A < hw - B) u = (a < 0 ? -1 : 1) * (hl - A + r); else v = (b < 0 ? -1 : 1) * (hw - B + r) } else { const ex = Math.max(0, A - hl), ey = Math.max(0, B - hw), d = Math.hypot(ex, ey); if (d >= r) return 0; u = (a < 0 ? -1 : 1) * ex / d * (r - d); v = (b < 0 ? -1 : 1) * ey / d * (r - d) }
  p.x += fx * u - fz * v; p.z += fz * u + fx * v; return Math.hypot(u, v)
}
// Walks p by dx, dz in steps shorter than the walker is wide, so nothing thin is ever skipped, however slow the computer.
// push moves a point out of trouble; ok says whether it ended up somewhere it may stand. Returns the hardest push.
export function walk(p, dx, dz, r, push, ok) {
  const n = Math.min(24, Math.ceil(Math.hypot(dx, dz) / (r * .7))) || 1; let hit = 0
  for (let i = 0; i < n; i++) { const x = p.x, z = p.z; p.x += dx / n; p.z += dz / n; let h = 0; for (let k = 0; k < 4; k++) { const q = push(p, r); h = Math.max(h, q); if (q < .002) break } hit = Math.max(hit, h); if (h && !ok(p, r)) { p.x = x; p.z = z; break } }
  return hit
}
// A furnished room: four walls and boxes that stand square to them. Each box: { x, z, w, d, h }.
export class Indoors {
  constructor(w, d, h, boxes) { this.w = w / 2; this.d = d / 2; this.h = h; this.boxes = boxes; this.push = this.push.bind(this); this.ok = this.ok.bind(this) }
  push(p, r) {
    let hit = 0; const x = Math.max(r - this.w, Math.min(this.w - r, p.x)), z = Math.max(r - this.d, Math.min(this.d - r, p.z)); hit = Math.abs(x - p.x) + Math.abs(z - p.z); p.x = x; p.z = z
    for (const b of this.boxes) hit = Math.max(hit, b.round ? outOfCircle(p, r + b.w / 2, b.x, b.z) : outOfBox(p, r, b.x, b.z, 1, 0, b.w / 2, b.d / 2)); return hit
  }
  ok(p, r) { const e = r - .02; if (Math.abs(p.x) > this.w - e || Math.abs(p.z) > this.d - e) return false; for (const b of this.boxes) { const x = Math.max(0, Math.abs(p.x - b.x) - (b.round ? 0 : b.w / 2)), z = Math.max(0, Math.abs(p.z - b.z) - (b.round ? 0 : b.d / 2)); if (Math.hypot(x, z) < e + (b.round ? b.w / 2 : 0)) return false } return true }
  move(p, dx, dz, r) { return walk(p, dx, dz, r, this.push, this.ok) }
  // How far a ray gets before a wall, the ceiling or tall furniture stops it. For the camera.
  ray(x, y, z, dx, dy, dz, far, pad = .22) {
    let t = far; for (const [o, d, lo, hi] of [[x, dx, pad - this.w, this.w - pad], [y, dy, pad, this.h - pad], [z, dz, pad - this.d, this.d - pad]]) if (Math.abs(d) > 1e-6) t = Math.min(t, ((d > 0 ? hi : lo) - o) / d)
    for (const b of this.boxes) { if (b.h < 1.3) continue; let a = 0, e = t; for (const [o, d, lo, hi] of [[x, dx, b.x - b.w / 2 - pad, b.x + b.w / 2 + pad], [y, dy, 0, b.h + pad], [z, dz, b.z - b.d / 2 - pad, b.z + b.d / 2 + pad]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) e = -1; continue } const p = (lo - o) / d, q = (hi - o) / d; a = Math.max(a, Math.min(p, q)); e = Math.min(e, Math.max(p, q)) } if (a < e && a > .05) t = Math.min(t, a) }
    return Math.max(.3, t)
  }
}
