// Paper boats on the river. Fold one from the bag, set it on the water from the bank, and it drifts downstream with the
// current, bobbing and turning a little, until it floats out of sight. Everyone outside sees the same boat: the start point
// and a seed travel over the network, and the rest follows from them.
import * as THREE from 'three'
import { Kit } from './shapes.js'

const SAILS = ['#9cc9f0', '#f4a7c0', '#f6d36b', '#a9e0b8', '#f3eee2', '#c8b6f2']
const paper = (c) => new Kit().box(.56, .1, .2, '#f3eee2', 0, .05, 0).box(.12, .14, .2, '#ebe5d6', -.31, .1, 0).box(.12, .14, .2, '#ebe5d6', .31, .1, 0)
  .box(.08, .1, .2, '#e2dccb', -.4, .16, 0).box(.08, .1, .2, '#e2dccb', .4, .16, 0).box(.26, .14, .045, c, 0, .17, 0).box(.16, .1, .045, c, 0, .29, 0).box(.07, .07, .045, c, 0, .37, 0).build()

export class Boats {
  constructor(scene, river, waterY = .05) {
    this.scene = scene; this.list = []; this.y = waterY; this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }); this.geos = SAILS.map(paper)
    const L = river?.line || []; this.w = river?.w || 18; this.p = []; this.s = [0]
    for (let i = 0; i < L.length; i += 2) this.p.push([L[i], L[i + 1]])
    for (let i = 1; i < this.p.length; i++) this.s.push(this.s[i - 1] + Math.hypot(this.p[i][0] - this.p[i - 1][0], this.p[i][1] - this.p[i - 1][1]))
    this.len = this.s[this.s.length - 1] || 0
  }
  // The point on the middle of the river nearest (x, z): how far along it is, which side you are on, and how far away.
  near(x, z) {
    let best = null
    for (let i = 1; i < this.p.length; i++) {
      const [ax, az] = this.p[i - 1], [bx, bz] = this.p[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2))
      const px = ax + dx * k, pz = az + dz * k, d = Math.hypot(x - px, z - pz); if (!best || d < best.d) { const l = Math.sqrt(l2); best = { d, s: this.s[i - 1] + l * k, side: Math.sign(-dz * (x - px) + dx * (z - pz)) || 1 } }
    }
    return best
  }
  bank(x, z) { const n = this.near(x, z); return !!n && n.d < this.w / 2 + 3.5 }
  at(s) {
    let i = 1; while (i < this.s.length - 1 && this.s[i] < s) i++
    const [ax, az] = this.p[i - 1], [bx, bz] = this.p[i], l = this.s[i] - this.s[i - 1] || 1, k = (s - this.s[i - 1]) / l, dx = (bx - ax) / l, dz = (bz - az) / l
    return [ax + (bx - ax) * k, az + (bz - az) * k, dx, dz]
  }
  // Put a boat in the water by the bank nearest (x, z), on that side of the river.
  add(x, z, seed) {
    const n = this.near(x, z); if (!n || n.d > this.w / 2 + 6) return null
    const m = new THREE.Mesh(this.geos[seed % SAILS.length], this.mat); m.scale.setScalar(1.6); m.castShadow = true; this.scene.add(m)
    const off = n.side * Math.min(n.d, this.w / 2 - 1.6), b = { m, s: n.s, o: off, o0: off, seed, age: 0, v: .5 + (seed % 7) * .03 }
    this.list.push(b); if (this.list.length > 40) this.drop(this.list[0]); this.place(b, 0); return b
  }
  drop(b) { this.scene.remove(b.m); this.list.splice(this.list.indexOf(b), 1) }
  place(b, t) {
    const [x, z, dx, dz] = this.at(b.s), q = (b.seed % 100) / 16
    b.m.position.set(x - dz * b.o, this.y + .02 + Math.sin(t * 2.1 + q) * .02 - Math.max(0, b.age - 290) * .01, z + dx * b.o)
    b.m.rotation.set(Math.sin(t * 1.7 + q) * .06, Math.atan2(-dz, dx) + Math.sin(t * .45 + q) * .3, Math.sin(t * 1.3 + q) * .05)
  }
  update(dt, t) {
    for (const b of [...this.list]) {
      b.age += dt; b.s += b.v * dt; b.o += (b.o0 * .55 + Math.sin(t * .07 + b.seed) * this.w * .12 - b.o) * Math.min(1, dt * .05)
      if (b.s >= this.len - 2 || b.age > 300) { this.drop(b); continue } this.place(b, t)
    }
  }
}
