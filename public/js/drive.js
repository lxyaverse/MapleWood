// Driving. Grip and drag come from the snow actually under the wheels, so a plowed street is a faster street.
import { VEHICLES, UNIT, K, clamp, lerp, smooth, hash } from './config.js'

export class Car {
  constructor(type, x, z, yaw) { Object.assign(this, { type, x, z, yaw, y: 0, vx: 0, vz: 0, speed: 0, steer: 0, slip: 0, load: 0, pitch: 0, roll: 0, blade: type === 'plow', width: 4.2, bump: 0, plowed: 0, deep: 0 }) }
  step(dt, inp, city, snow, up) {
    const s = VEHICLES[this.type], fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw), rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw), L = s.base / 2
    let deep = 0; const hs = []
    for (const [a, b] of [[L, -.8], [L, .8], [-L, -.8], [-L, .8]]) { const x = this.x + fx * a + rx * b, z = this.z + fz * a + rz * b, d = snow.depth(x, z); deep += d / 4; hs.push(d * UNIT * .45 + (city.kindAt(x, z) === K.ROAD ? 0 : .14)) }
    if (this.type === 'plow' && this.blade) deep *= .25
    this.deep = deep; const ice = city.kindAt(this.x, this.z) === K.ICE && deep < 20, clear = 1 - smooth(8, 34, deep)
    let grip = this.type === 'sled' ? lerp(s.gripSnow, s.grip, clear) : Math.min(s.grip, lerp(s.gripSnow * up.tires, s.grip, clear)); if (ice) grip *= .25; if (inp.hand) grip *= .3
    let f = this.vx * fx + this.vz * fz, r = this.vx * rx + this.vz * rz
    const power = s.accel * up.engine, top = s.max * (this.type === 'plow' ? .85 + .15 * up.engine : 1) * (this.type === 'sled' && clear > .7 ? .55 : 1) * (this.blade && this.type === 'plow' ? .86 : 1)
    const th = inp.throttle, traction = clamp(.35 + grip / 8, .3, 1)
    if (th * f < -.4) f += clamp(-f, -1, 1) * Math.min(Math.abs(f), 13 * traction * dt * Math.abs(th)); else f += th * power * traction * dt * Math.max(0, 1 - Math.abs(f) / (th < 0 ? top * .4 : top))
    const drag = Math.max(0, deep - s.sinkAt) * s.sink / Math.sqrt(up.tires) + this.load * .012 / up.engine + (inp.hand ? 5 : 0) + (th ? 0 : 1.1)
    f -= Math.sign(f) * Math.min(Math.abs(f), Math.min(drag, power * traction * .84 + (th ? 0 : 1)) * dt); f *= Math.exp(-dt * .04)
    r *= Math.exp(-dt * grip); this.slip = r
    this.steer += (inp.steer - this.steer) * Math.min(1, dt * 7)
    const hold = clamp(.4 + grip / 7, .4, 1), turn = this.steer * s.steer * f / s.base / (1 + (f / 11) ** 2) * hold * (inp.hand ? 1.5 : 1)
    this.yaw += turn * dt * 1.7; this.vx = fx * f + rx * r; this.vz = fz * f + rz * r; const ox = this.x, oz = this.z
    this.x += this.vx * dt; this.z += this.vz * dt; this.speed = f; this.bump = 0
    // Two circles, nose and tail, so long vehicles scrape and pivot instead of sticking.
    for (const o of [s.len * .62, -s.len * .62]) { const nx = -Math.sin(this.yaw), nz = -Math.cos(this.yaw), c = { x: this.x + nx * o, z: this.z + nz * o }, bx = c.x, bz = c.z, h = city.resolve(c, s.r); if (h > 0) this.push(c.x - bx, c.z - bz, nx * o, nz * o) }
    const y = (hs[0] + hs[1] + hs[2] + hs[3]) / 4; this.y += (y - this.y) * Math.min(1, dt * 12)
    this.pitch += (clamp(((hs[0] + hs[1]) - (hs[2] + hs[3])) / 2 / s.base, -.2, .2) - this.pitch) * Math.min(1, dt * 9); this.roll += (clamp(((hs[0] + hs[2]) - (hs[1] + hs[3])) / 2 / 1.6, -.2, .2) + turn * f * .004 - this.roll) * Math.min(1, dt * 9)
    this.plowed = 0
    if (this.type === 'plow') {
      if (this.blade && f > .3) { const n = s.len + .75, a = snow.plow(ox + fx * n, oz + fz * n, this.x - Math.sin(this.yaw) * n, this.z - Math.cos(this.yaw) * n, this.yaw, this.width); this.plowed = a; this.load += (clamp(a / dt * 4, 0, 260) - this.load) * Math.min(1, dt * 3) } else this.load *= Math.exp(-dt * 3)
    }
    tracks(this, snow, Math.abs(f) + Math.abs(r), dt)
  }
  push(dx, dz, ox = 0, oz = 0) {
    this.x += dx; this.z += dz; const l = Math.hypot(dx, dz) || 1, nx = dx / l, nz = dz / l, v = this.vx * nx + this.vz * nz
    if (v < 0) { this.bump = Math.max(this.bump, -v); this.vx -= nx * v * 1.25; this.vz -= nz * v * 1.25 }
    const o2 = ox * ox + oz * oz; if (o2 > .1) this.yaw += clamp((oz * dx - ox * dz) / o2 * .55, -.09, .09)
  }
}
export function tracks(c, snow, v, dt) {
  if (v < .2) return; const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), rx = -fz, rz = fx, w = c.type === 'plow' ? 1.02 : c.type === 'sled' ? .46 : .78, n = Math.min(4, Math.ceil(v * dt / .22))
  for (let k = 0; k < n; k++) { const b = 1.2 - v * dt * k / n; for (const s of [-1, 1]) snow.press(c.x - fx * b + rx * w * s, c.z - fz * b + rz * w * s, c.type === 'plow' ? .26 : .16, .46) }
  if (c.type === 'sled') snow.press(c.x - fx * .6, c.z - fz * .6, .26, .6)
}
