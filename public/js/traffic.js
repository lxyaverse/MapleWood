// City traffic with no server: every car's trip is worked out once, then replayed from the shared clock,
// so all players see the same cars in the same places.
import * as THREE from 'three'
import { hash, clamp } from './config.js'
import { dress } from './materials.js'
import { sedan, sedanLights, van, vanLights } from './shapes.js'
import { put, seen } from './props.js'

export const CYCLE = 38, avenueGreen = (t) => t % CYCLE < 18, amber = (t) => { const p = t % CYCLE; return (p > 15.5 && p < 18) || p > 35.5 }
const go = (ave, t) => { const p = ((t % CYCLE) + CYCLE) % CYCLE; return ave ? p < 15.5 : p > 19.5 && p < 35 }, DT = .25

export class Traffic {
  constructor(scene, city) {
    this.city = city; this.lanes = []; this.lag = new Map(); this.cars = []; this.pool = []
    for (const s of city.d.calm ? [] : city.streets) { if (s.n === 'Broadway' || Math.abs(city.at(s, 0)[1 - s.ax]) > 480) continue; const ave = !!s.ax; for (const [o, d] of ave ? [[-4.6, s.d], [0, s.d], [4.6, s.d]] : s.two ? [[4.2, 1], [-4.2, -1]] : [[-1.6, s.d]]) this.lanes.push(this.plan(s, ave, o, d)) }
    const m = (g, mat, n) => { const x = new THREE.InstancedMesh(g, mat, n); x.frustumCulled = false; x.count = 0; scene.add(x); return x }, paint = () => dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4 }), { cap: .8 }), glow = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.9, 1.7, 1.5) })
    this.kinds = [[sedan('#ffffff', true), sedanLights()], [sedan('#ffffff'), sedanLights()], [van('#ffffff'), vanLights()]].map(([b, l], i) => { const body = m(b, paint(), 120), lights = m(l, glow, 120); body.castShadow = true; body.setColorAt(0, new THREE.Color()); return { body, lights } })
    this.paints = ['#c9ccd0', '#25282d', '#7a2226', '#2f4a66', '#8b8574', '#f3f3f1', '#f0ab14'].map(c => new THREE.Color(c))
  }
  plan(s, ave, o, d) {
    const len = 984, stops = s.cuts.filter(c => Math.abs(c.v) < 488 && c.o.n !== 'Broadway').map(c => d * c.v + len / 2 - c.o.w / 2 - 4.2).sort((a, b) => a - b), vmax = ave ? 10.5 : 7.5, cars = [0, 1, 2].map(i => ({ s: -8 - i * 9, v: vmax * .8, tr: [] })), t0 = ave ? 1 : 20
    for (let n = 0; n < 300 / DT; n++) { let live = false; cars.forEach((c, i) => { c.tr.push(c.s); if (c.s > len + 10) return; live = true; let gap = 1e3; if (i) gap = cars[i - 1].s - c.s - 6.4; for (const q of stops) if (q > c.s - .5 && !go(ave, t0 + n * DT)) { gap = Math.min(gap, q - c.s); break } const want = Math.min(vmax, Math.sqrt(Math.max(0, 2 * 2.6 * Math.max(0, gap - .4)))); c.v += clamp(want - c.v, -7 * DT, 2.2 * DT); c.v = Math.max(0, c.v); c.s += c.v * DT }); if (!live) break }
    return { s, ave, o, d, len, t0, cars, dur: cars[2].tr.length * DT, id: this.lanes.length }
  }
  // blockers: [x, z] of every player and vehicle. Cars wait behind them, then catch up.
  update(t, dt, density, blockers, snow) {
    const list = this.cars; list.length = 0  // cars are kept and used again, so nothing piles up to be cleaned away
    for (const L of this.lanes) { const mine = list.length; for (let k = Math.floor((t - L.t0 - L.dur) / CYCLE) + 1; k <= Math.floor((t - L.t0) / CYCLE); k++) for (let i = 0; i < 3; i++) {
      const id = (k % 100000) * 97 + L.id * 7 + i * 31, h = hash(id); if (h > density) continue; const key = (k % 1e6) * 1e3 + L.id * 10 + i, tr = L.cars[i].tr; let lag = this.lag.get(key) || 0
      const u = clamp((t - L.t0 - k * CYCLE - lag) / DT, 0, tr.length - 1.01), n = u | 0, s = tr[n] + (tr[n + 1] - tr[n]) * (u - n), v = (tr[n + 1] - tr[n]) / DT; if (s < 0 || s > L.len) continue
      const a = L.d * (s - L.len / 2), p = this.city.at(L.s, a); p[1 - L.s.ax] += L.o; const dx = L.s.ax ? 0 : L.d, dz = L.s.ax ? L.d : 0
      let blocked = false; for (const b of blockers) { const ex = b[0] - p[0], ez = b[1] - p[1], f = ex * dx + ez * dz, q = Math.abs(ex * dz - ez * dx); if (f > 0 && f < 8.5 && q < 1.9) { blocked = true; break } }
      if (!blocked) for (let j = mine; j < list.length; j++) { const c = list[j], f = (c.x - p[0]) * dx + (c.z - p[1]) * dz; if (f > 0 && f < 5.6) { blocked = true; break } }
      if (blocked) lag += dt; else if (lag > 0) lag = Math.max(0, lag - dt * .25); if (lag > 60) lag = 0; if (lag) this.lag.set(key, lag); else this.lag.delete(key)
      const c = this.pool[list.length] ||= {}; c.L = L; c.id = id; c.x = p[0]; c.z = p[1]; c.dx = dx; c.dz = dz; c.v = blocked ? 0 : v; list.push(c)
    } }
    if (this.lag.size > 400) this.lag.clear()
    const n = [0, 0, 0]; for (const c of list) { const h = hash(c.id * 3 + 1), k = h < .5 ? 0 : h < .86 ? 1 : 2, K = this.kinds[k], i = n[k]; if (i >= 120 || Math.abs(c.x - blockers.x) + Math.abs(c.z - blockers.z) > 420 || !seen(c.x, c.z, 12)) continue; n[k]++; const y = snow.ground(c.x, c.z) * .5, yaw = Math.atan2(-c.dx, -c.dz); put(K.body, i, c.x, y, c.z, yaw); put(K.lights, i, c.x, y, c.z, yaw); K.body.setColorAt(i, this.paints[k ? c.id % 6 : 6]) }
    this.kinds.forEach((K, i) => { const send = (a, k) => { a.clearUpdateRanges(); a.addUpdateRange(0, n[i] * k); a.needsUpdate = true }; for (const m of [K.body, K.lights]) { m.count = n[i]; m.visible = n[i] > 0; if (n[i]) send(m.instanceMatrix, 16) } if (n[i]) send(K.body.instanceColor, 3) })
  }
  tracks(px, pz, snow, dt) { for (const c of this.cars) if (c.v > .5 && Math.abs(c.x - px) + Math.abs(c.z - pz) < 90) for (const s of [-.78, .78]) snow.press(c.x - c.dx * 1.4 - c.dz * s, c.z - c.dz * 1.4 + c.dx * s, .16, .46) }
}
