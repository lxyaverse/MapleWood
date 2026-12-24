// The snow itself: one byte of depth per 25 cm of the city. Everything that touches snow goes through here.
import { HALF, N, MAP, UNIT, K, BASE, clamp, hash } from './config.js'

// Half the width of the part around a player where snow falls at full pace, in cells: 128 metres.
const WIDE = 512
// Snow as it lies before anyone has touched it: deeper and shallower in long soft waves. Can be done in parts, from one row to another.
export function settle(kind, from = 0, to = N) {
  const H = new Uint8Array((to - from) * N), tab = (n, k, f) => Float64Array.from({ length: n }, (_, i) => f(i * k)), { sin, cos } = Math
  // sin(a + b) from tables, because sixteen million cells times three sines is over a second.
  const sx = tab(N, .021, sin), cx = tab(N, .021, cos), sz = tab(N, .013, sin), cz = tab(N, .013, cos), tx = tab(N, .009, sin), ux = tab(N, .009, cos), tz = tab(N, .037, sin), uz = tab(N, .037, cos), d = tab(N * 2, .11, (v) => sin(v) * .4)
  for (let z = from; z < to; z++) {
    const o = (z - from) * N, q = (z >> 1) * MAP, a = cz[z], b = sz[z], c = tz[z], e = uz[z], m = z * 151
    for (let x = 0; x < N; x++) { const g = BASE[kind[q + (x >> 1)]]; if (g) H[o + x] = g + (sx[x] * a + cx[x] * b + c * ux[x] - e * tx[x] + d[x + z]) * g * .11 + ((Math.imul(x * 73 ^ m, 2654435761) >>> 28) - 8) * .35 }
  }
  return H
}

export class SnowGrid {
  // `H` is the first snowfall, when a worker has already laid it.
  constructor(city, H = settle(city.kind)) { this.city = city; this.H = H; this.rects = []; this.row = 0; this.rowLeft = 0; this.nearRow = 0; this.nearLeft = 0; this.rng = 12345; this.rowsDirty = [] }
  i(x, z) { const a = (x + HALF) * 4 | 0, b = (z + HALF) * 4 | 0; return a < 0 || b < 0 || a >= N || b >= N ? -1 : b * N + a }
  depth(x, z) { const i = this.i(x, z); return i < 0 ? 0 : this.H[i] }
  kindOf(i) { return this.city.kind[((i / N | 0) >> 1) * MAP + ((i % N) >> 1)] }
  // Height of the walking surface in metres, kerb included.
  ground(x, z) { return this.depth(x, z) * UNIT + (this.city.kindAt(x, z) === K.ROAD ? 0 : .14) }
  touch(x, z, r) {
    const a = clamp(Math.floor((x - r + HALF) * 4), 0, N - 1), b = clamp(Math.floor((z - r + HALF) * 4), 0, N - 1), c = clamp(Math.ceil((x + r + HALF) * 4), 0, N - 1), d = clamp(Math.ceil((z + r + HALF) * 4), 0, N - 1)
    const l = this.rects.at(-1)
    if (l && a <= l[2] + 8 && c >= l[0] - 8 && b <= l[3] + 8 && d >= l[1] - 8) { l[0] = Math.min(l[0], a); l[1] = Math.min(l[1], b); l[2] = Math.max(l[2], c); l[3] = Math.max(l[3], d) } else this.rects.push([a, b, c, d])
  }
  rand() { this.rng = Math.imul(this.rng, 1664525) + 1013904223 | 0; return (this.rng >>> 0) / 4294967296 }
  add(x, z, v, cap = 215) { const i = this.i(x, z); if (i < 0 || this.kindOf(i) === K.WALL) return v; const n = Math.min(cap, this.H[i] + v), put = Math.max(0, n - this.H[i]); this.H[i] += put; return v - put }
  // Pushes a wide strip clear from one point to the next. Snow is not deleted: it lands in a ridge along the right side.
  sweep(x0, z0, x1, z1, yaw, width) {
    const d = Math.hypot(x1 - x0, z1 - z0); if (d < .001 || d > 6) return 0
    const rx = Math.cos(yaw), rz = -Math.sin(yaw), steps = Math.max(1, Math.ceil(d / .2)), H = this.H; let vol = 0, cells = 0
    for (let s = 1; s <= steps; s++) {
      const x = x0 + (x1 - x0) * s / steps, z = z0 + (z1 - z0) * s / steps
      for (let t = -width / 2; t <= width / 2; t += .18) {
        const i = this.i(x + rx * t, z + rz * t); if (i < 0) continue
        const keep = 1 + (i * 7 & 3); if (H[i] > keep) { if (H[i] > 14) cells++; vol += H[i] - keep; H[i] = keep }
      }
    }
    let left = vol * .62
    for (let k = 0; k < 70 && left > 0; k++) {
      const t = width / 2 + .15 + this.rand() * (1.1 + k * .022), f = this.rand(), a = Math.min(left, 16), x = x0 + (x1 - x0) * f + rx * t + (this.rand() - .5) * .5, z = z0 + (z1 - z0) * f + rz * t + (this.rand() - .5) * .5
      left -= a - this.add(x, z, a)
    }
    this.touch((x0 + x1) / 2, (z0 + z1) / 2, d / 2 + width / 2 + 3); return cells / 16
  }
  // Tyres and boots pack snow down but never clear it.
  press(x, z, r, to = .5) {
    const H = this.H, n = Math.ceil(r * 4), a = (x + HALF) * 4 | 0, b = (z + HALF) * 4 | 0
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      if (i * i + j * j > r * r * 16 + .3) continue
      const c = a + i, d = b + j; if (c < 0 || d < 0 || c >= N || d >= N) continue
      const q = d * N + c, lim = Math.max(20, BASE[this.kindOf(q)] * to); if (H[q] > lim) H[q] = Math.max(lim, H[q] * .72)
    }
    this.touch(x, z, r + .3)
  }
  shovel(x, z, yaw, wide = .6) {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), H = this.H; let v = 0, cells = 0
    for (let u = .5; u < 1.7; u += .2) for (let t = -wide; t <= wide; t += .2) { const i = this.i(x + fx * u - fz * t, z + fz * u + fx * t); if (i >= 0 && H[i] > 3) { v += H[i] - 2; H[i] = 2; cells++ } }
    let left = v * .6; const c = this.clear // a doorway being dug out: snow is thrown past it, not back into it
    for (let k = 0; k < 60 && left > 0; k++) { const u = this.rand() * 1.3 + 2.5, t = (this.rand() - .5) * 2.6, a = x + fx * u - fz * t, b = z + fz * u + fx * t; if (c && (a - c.x) ** 2 + (b - c.z) ** 2 < (c.r + .3) ** 2) { left -= 6; continue } left -= 12 - this.add(a, b, 12) }
    this.touch(x + fx * 2, z + fz * 2, 3.4); return cells / 16
  }
  splat(x, z) { for (let k = 0; k < 14; k++) { const a = this.rand() * 6.3, r = this.rand() * .55; this.add(x + Math.cos(a) * r, z + Math.sin(a) * r, 5, 120) } this.touch(x, z, .8) }
  // Opens a whole road segment at once; used for the minutes already focused.
  open(seg, level = 6) {
    const H = this.H
    for (let u = -seg.l / 2; u <= seg.l / 2; u += .22) for (let t = -seg.w / 2 + .8; t <= seg.w / 2 - .8; t += .22) {
      const i = this.i(seg.x + seg.dx * u - seg.dz * t, seg.z + seg.dz * u + seg.dx * t); if (i >= 0 && this.kindOf(i) === K.ROAD && H[i] > level) H[i] = level - 3 + hash(i) * 5
    }
    for (const e of [-1, 1]) for (let u = -seg.l / 2; u <= seg.l / 2; u += .2) for (let k = 0; k < 3; k++) { const t = e * (seg.w / 2 - .2 + this.rand() * .9); this.add(seg.x + seg.dx * u - seg.dz * t, seg.z + seg.dz * u + seg.dx * t, 22, 130) }
    this.touch(seg.x, seg.z, Math.max(seg.l, seg.w) / 2 + 2)
  }
  // Feet and wheels keep a strip from filling up: nothing on it is left deeper than `to`.
  wear(x0, z0, x1, z1, w, to) {
    const l = Math.hypot(x1 - x0, z1 - z0) || 1, dx = (x1 - x0) / l, dz = (z1 - z0) / l, { H } = this, h = w / 2, C = HALF * 2 / N, k = 9 * (2 / w) ** 4, ex = Math.abs(dz) * h, ez = Math.abs(dx) * h, cell = (v) => clamp(Math.floor((v + HALF) / C), 0, N - 1)
    // Row by row: where the strip begins and ends in this row, and then only those cells.
    for (let r = cell(Math.min(z0, z1) - ez), last = cell(Math.max(z0, z1) + ez); r <= last; r++) {
      const z = (r + .5) * C - HALF - z0; let a = Math.min(x0, x1) - ex, b = Math.max(x0, x1) + ex
      if (Math.abs(dx) > 1e-6) { const p = x0 - z * dz / dx, q = x0 + (l - z * dz) / dx; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)) } if (Math.abs(dz) > 1e-6) { const p = x0 + (z * dx - h) / dz, q = x0 + (z * dx + h) / dz; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)) } if (a > b) continue
      const o = r * N; for (let i = o + cell(a), e = o + cell(b), t = z * dx - ((i - o + .5) * C - HALF - x0) * dz; i <= e; i++, t -= C * dz) { const v = H[i]; if (v <= to) continue; const m = to + (i * 7 & 7) + k * t * t * t * t; if (v > m) H[i] = m }
    }
    this.touch((x0 + x1) / 2, (z0 + z1) / 2, Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)) / 2 + w)
  }
  // Snow keeps falling. The blocks around x, z are gone over every nine seconds, a few rows a frame. The rest of the city takes eight
  // times as long and gets eight times as much, so it is just as deep when you arrive, for a fifth of the work.
  fall(dt, rate, x = 0, z = 0) {
    dt = Math.min(dt, .1); const at = (v) => clamp(Math.round((v + HALF) / 32) * 128, WIDE, N - WIDE), a = at(x) - WIDE, b = at(x) + WIDE, c = at(z) - WIDE, d = at(z) + WIDE, H = WIDE * 2
    this.nearLeft += dt * H / 9; let n = this.nearLeft | 0; this.nearLeft -= n; if (n) { let from = this.nearRow % H; const all = n; while (n > 0) { const k = Math.min(n, H - from); for (let i = 0; i < k; i++) this.settleRow(c + from + i, a, b, rate, 1); this.rects.push([a, c + from, b - 1, c + from + k - 1]); from = 0; n -= k } this.nearRow = (this.nearRow + all) % H }
    this.rowLeft += dt * N / 72; for (n = this.rowLeft | 0, this.rowLeft -= n; n > 0; n--) { const r = this.row; if (r >= c && r < d) { this.settleRow(r, 0, a, rate, 8); this.settleRow(r, b, N, rate, 8) } else this.settleRow(r, 0, N, rate, 8); this.rowsDirty.push(r); this.row = (r + 1) % N }
  }
  // One row from a to b: too little snow grows by `more`, great heaps sink by as much.
  settleRow(row, a, b, rate, more) {
    const { H } = this, kind = this.city.kind, up = clamp(rate * .21, 0, 1) * 4294967295 >>> 0, settle = 4294967295 * .03 >>> 0, o = row * N, q = (row >> 1) * MAP; let r = this.rng
    for (let x = a; x < b; x++) {
      const e = BASE[kind[q + (x >> 1)]]; if (!e) continue; const h = H[o + x]; if (h >= e && h <= e + 14) continue
      r = Math.imul(r, 1664525) + 1013904223 | 0
      if (h < e) { if ((r >>> 0) < up) H[o + x] = Math.min(e, h + more) } else if ((r >>> 0) < settle) H[o + x] = Math.max(e + 14, h - more)
    }
    this.rng = r
  }
  // Sends only what changed to the GPU.
  upload(renderer, tex) {
    const t = renderer.properties.get(tex).__webglTexture; if (!t) { this.rects.length = this.rowsDirty.length = 0; return }
    if (!this.rects.length && !this.rowsDirty.length) return
    const gl = renderer.getContext(); renderer.state.activeTexture(gl.TEXTURE0); renderer.state.bindTexture(gl.TEXTURE_2D, t)
    // Never read GL state back here: getParameter stalls until the GPU has finished the frame.
    const st = renderer.state, set = (k, v) => st.pixelStorei(k, v); set(gl.UNPACK_FLIP_Y_WEBGL, false); set(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); set(gl.UNPACK_ALIGNMENT, 1); set(gl.UNPACK_ROW_LENGTH, N)
    const put = (a, b, c, d) => { set(gl.UNPACK_SKIP_PIXELS, a); set(gl.UNPACK_SKIP_ROWS, b); gl.texSubImage2D(gl.TEXTURE_2D, 0, a, b, c - a + 1, d - b + 1, gl.RED, gl.UNSIGNED_BYTE, this.H) }
    for (const r of this.rects) put(...r)
    for (let i = 0; i < this.rowsDirty.length;) { let j = i; while (j + 1 < this.rowsDirty.length && this.rowsDirty[j + 1] === this.rowsDirty[j] + 1) j++; put(0, this.rowsDirty[i], N - 1, this.rowsDirty[j]); i = j + 1 }
    set(gl.UNPACK_SKIP_PIXELS, 0); set(gl.UNPACK_SKIP_ROWS, 0); set(gl.UNPACK_ROW_LENGTH, 0); set(gl.UNPACK_ALIGNMENT, 4)
    this.rects.length = this.rowsDirty.length = 0
  }
}
