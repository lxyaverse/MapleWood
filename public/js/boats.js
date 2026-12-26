// Paper boats on the river. Fold one from the bag, set it on the water from the bank, and it drifts downstream with the
// current, bobbing and turning a little, until it floats out of sight. Everyone outside sees the same boat: the start point
// and a seed travel over the network, and the rest follows from them.
import * as THREE from 'three'
import { Kit } from './shapes.js'

const SAILS = ['#9cc9f0', '#f4a7c0', '#f6d36b', '#a9e0b8', '#f3eee2', '#c8b6f2']
const paper = (c) => new Kit().box(.56, .1, .2, '#f3eee2', 0, .05, 0).box(.12, .14, .2, '#ebe5d6', -.31, .1, 0).box(.12, .14, .2, '#ebe5d6', .31, .1, 0)
  .box(.08, .1, .2, '#e2dccb', -.4, .16, 0).box(.08, .1, .2, '#e2dccb', .4, .16, 0).box(.26, .14, .045, c, 0, .17, 0).box(.16, .1, .045, c, 0, .29, 0).box(.07, .07, .045, c, 0, .37, 0).build()

// A river lantern: a little wooden float with a paper lantern on it. The paper glows warm after dark.
const float = () => new Kit().box(.42, .07, .42, '#6e4526', 0, .035, 0).box(.05, .05, .05, '#4a2e1a', -.17, .085, -.17).box(.05, .05, .05, '#4a2e1a', .17, .085, -.17).box(.05, .05, .05, '#4a2e1a', -.17, .085, .17).box(.05, .05, .05, '#4a2e1a', .17, .085, .17)
  .box(.3, .035, .3, '#7a4e2c', 0, .085, 0).box(.32, .035, .32, '#7a4e2c', 0, .41, 0).build()
const shade = () => new Kit().box(.26, .29, .26, '#fff', 0, .245, 0).build()
let GLOW = null
function glowTex() { if (GLOW) return GLOW; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,214,140,1)'); r.addColorStop(.3, 'rgba(255,170,80,.45)'); r.addColorStop(1, 'rgba(255,140,50,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return GLOW = new THREE.CanvasTexture(c) }

export class Boats {
  constructor(scene, river, waterY = .05) {
    this.scene = scene; this.list = []; this.y = waterY; this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }); this.geos = SAILS.map(paper); this.floatGeo = float(); this.shadeGeo = shade(); this.paper = new THREE.MeshBasicMaterial({ color: '#e9d6ae' }); this.halo = new THREE.SpriteMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }); this.night = -1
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
  add(x, z, seed, kind = 'boat') {
    const n = this.near(x, z); if (!n || n.d > this.w / 2 + 6) return null
    let m; if (kind === 'lantern') { m = new THREE.Group(); const f = new THREE.Mesh(this.floatGeo, this.mat), h = new THREE.Sprite(this.halo); h.position.y = .25; h.scale.setScalar(1.3); m.add(f, new THREE.Mesh(this.shadeGeo, this.paper), h) } else m = new THREE.Mesh(this.geos[seed % SAILS.length], this.mat)
    m.scale.setScalar(1.6); m.castShadow = true; this.scene.add(m)
    const off = n.side * Math.min(n.d, this.w / 2 - 1.6), b = { m, s: n.s, o: off, o0: off, seed, age: 0, v: .5 + (seed % 7) * .03 }
    this.list.push(b); if (this.list.length > 40) this.drop(this.list[0]); this.place(b, 0); return b
  }
  drop(b) { this.scene.remove(b.m); this.list.splice(this.list.indexOf(b), 1) }
  place(b, t) {
    const [x, z, dx, dz] = this.at(b.s), q = (b.seed % 100) / 16
    b.m.position.set(x - dz * b.o, this.y + .02 + Math.sin(t * 2.1 + q) * .02 - Math.max(0, b.age - 290) * .01, z + dx * b.o)
    b.m.rotation.set(Math.sin(t * 1.7 + q) * .06, Math.atan2(-dz, dx) + Math.sin(t * .45 + q) * .3, Math.sin(t * 1.3 + q) * .05)
  }
  update(dt, t, night = 0) {
    const on = Math.max(0, Math.min(1, (night - .35) * 2.5)); if (Math.abs(on - this.night) > .01) { this.night = on; this.paper.color.set('#e9d6ae').lerp(new THREE.Color('#ffc870'), on); this.halo.opacity = on * .9 }
    for (const b of [...this.list]) {
      b.age += dt; b.s += b.v * dt; b.o += (b.o0 * .55 + Math.sin(t * .07 + b.seed) * this.w * .12 - b.o) * Math.min(1, dt * .05)
      if (b.s >= this.len - 2 || b.age > 300) { this.drop(b); continue } this.place(b, t)
    }
  }
}
