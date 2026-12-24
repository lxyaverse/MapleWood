// The snow itself: one byte of depth per 25 cm of the city. Everything that touches snow goes through here.
import { HALF, N, MAP, UNIT, K, BASE, clamp, hash } from './config.js'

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
  constructor(city, H = settle(city.kind)) { this.city = city; this.H = H; this.rects = []; this.row = 0; this.rowLeft = 0; this.rng = 12345; this.rowsDirty = [] }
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
  // Drags a blade from one point to the next. Snow is not deleted: it lands in a ridge off the blade's right end.
  plow(x0, z0, x1, z1, yaw, width) {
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
  shovel(x, z, yaw) {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), H = this.H; let v = 0, cells = 0
    for (let u = .5; u < 1.7; u += .2) for (let t = -.6; t <= .6; t += .2) { const i = this.i(x + fx * u - fz * t, z + fz * u + fx * t); if (i >= 0 && H[i] > 3) { v += H[i] - 2; H[i] = 2; cells++ } }
    let left = v * .6
    for (let k = 0; k < 60 && left > 0; k++) { const u = this.rand() * 1.4 + .4, t = 1.2 + this.rand() * .9; left -= 12 - this.add(x + fx * u - fz * t, z + fz * u + fx * t, 12) }
    this.touch(x + fx, z + fz, 3); return cells / 16
  }
  splat(x, z) { for (let k = 0; k < 14; k++) { const a = this.rand() * 6.3, r = this.rand() * .55; this.add(x + Math.cos(a) * r, z + Math.sin(a) * r, 5, 120) } this.touch(x, z, .8) }
  // Opens a whole road segment at once; used when joining a city other people already plowed.
  open(seg, level = 6) {
    const H = this.H
    for (let u = -seg.l / 2; u <= seg.l / 2; u += .22) for (let t = -seg.w / 2 + .8; t <= seg.w / 2 - .8; t += .22) {
      const i = this.i(seg.x + seg.dx * u - seg.dz * t, seg.z + seg.dz * u + seg.dx * t); if (i >= 0 && this.kindOf(i) === K.ROAD && H[i] > level) H[i] = level - 3 + hash(i) * 5
    }
    for (const e of [-1, 1]) for (let u = -seg.l / 2; u <= seg.l / 2; u += .2) for (let k = 0; k < 3; k++) { const t = e * (seg.w / 2 - .2 + this.rand() * .9); this.add(seg.x + seg.dx * u - seg.dz * t, seg.z + seg.dz * u + seg.dx * t, 22, 130) }
    this.touch(seg.x, seg.z, Math.max(seg.l, seg.w) / 2 + 2)
  }
  // Snow keeps falling. Sweeps the whole city every nine seconds, a few rows per frame.
  fall(dt, rate) {
    this.rowLeft += Math.min(dt, .1) * N / 9; const n = this.rowLeft | 0; if (!n) return; this.rowLeft -= n
    const { H } = this, kind = this.city.kind, up = clamp(rate * .21, 0, 1) * 4294967295 >>> 0, settle = 4294967295 * .03 >>> 0; let r = this.rng
    for (let k = 0; k < n; k++) {
      const z = this.row, o = z * N, q = (z >> 1) * MAP
      for (let x = 0; x < N; x++) {
        const b = BASE[kind[q + (x >> 1)]]; if (!b) continue
        r = Math.imul(r, 1664525) + 1013904223 | 0; const h = H[o + x]
        if (h < b) { if ((r >>> 0) < up) H[o + x] = h + 1 } else if (h > b + 14 && (r >>> 0) < settle) H[o + x] = h - 1
      }
      this.rowsDirty.push(z); this.row = (z + 1) % N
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
