// Wild animals around you: ducks with their ducklings on the river, deer grazing in the woods and rabbits in the grass.
// Each player sees their own; they live near you, and anything left far behind comes back somewhere ahead.
import * as THREE from 'three'
import { K, angle } from './config.js'
import { inside } from './fishing.js'
import { dress } from './materials.js'
import { Kit } from './shapes.js'

const duck = () => new Kit().box(.28, .17, .4, '#7a5a3c', 0, .11, 0).box(.02, .1, .24, '#4d3826', -.15, .13, .02).box(.02, .1, .24, '#4d3826', .15, .13, .02).box(.12, .07, .1, '#5a4230', 0, .17, .23)
  .box(.17, .035, .17, '#f4f0e6', 0, .215, -.17).box(.16, .15, .16, '#2f6b3a', 0, .31, -.18).box(.08, .04, .11, '#e8a22a', 0, .29, -.31).box(.03, .03, .01, '#151312', -.06, .34, -.261).box(.03, .03, .01, '#151312', .06, .34, -.261).build()
const duckling = () => new Kit().box(.14, .1, .18, '#f2d34a', 0, .06, 0).box(.1, .1, .1, '#f5da5c', 0, .15, -.08).box(.05, .025, .05, '#e8902a', 0, .14, -.15).box(.02, .02, .01, '#151312', -.03, .17, -.131).box(.02, .02, .01, '#151312', .03, .17, -.131).build()
const deer = () => { const k = new Kit().box(.36, .34, .8, '#a8703f', 0, .84, 0).box(.3, .05, .6, '#ead9bd', 0, .67, 0); for (const [x, z] of [[-.12, -.3], [.12, -.3], [-.12, .3], [.12, .3]]) k.box(.08, .66, .08, '#8a5a32', x, .34, z).box(.09, .06, .09, '#2a2420', x, .03, z)
  for (const [x, z] of [[-.09, -.15], [.1, .05], [-.06, .22], [.08, -.28]]) k.box(.06, .02, .06, '#ead9bd', x, 1.015, z)
  return k.box(.16, .38, .16, '#a8703f', 0, 1.1, -.38, -.35).box(.2, .2, .3, '#a8703f', 0, 1.3, -.55).box(.1, .08, .07, '#2a2420', 0, 1.26, -.72).box(.07, .12, .04, '#9a6438', -.11, 1.45, -.48).box(.07, .12, .04, '#9a6438', .11, 1.45, -.48)
    .box(.035, .035, .01, '#151312', -.07, 1.35, -.701).box(.035, .035, .01, '#151312', .07, 1.35, -.701).box(.1, .12, .06, '#f4ece0', 0, .96, .42).build() }
const rabbit = () => new Kit().box(.22, .2, .3, '#9c7a58', 0, .14, 0).box(.18, .17, .17, '#a5825f', 0, .28, -.17).box(.05, .2, .04, '#9c7a58', -.05, .46, -.15).box(.05, .2, .04, '#9c7a58', .05, .46, -.15)
  .box(.03, .14, .01, '#d9b0a0', -.05, .46, -.172).box(.03, .14, .01, '#d9b0a0', .05, .46, -.172).box(.035, .035, .01, '#1d1a18', -.05, .31, -.257).box(.035, .035, .01, '#1d1a18', .05, .31, -.257).box(.1, .1, .08, '#f4ece0', 0, .2, .17).build()

const near = (a, x, z) => Math.hypot(a.x - x, a.z - z)
export class Wild {
  constructor(scene, city, ground, build) {
    this.scene = scene; this.city = city; this.ground = ground; this.build = build; this.list = []; this.checkAt = 0
    const mat = dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), { cap: .2 }), G = { duck: duck(), duckling: duckling(), deer: deer(), rabbit: rabbit() }
    this.water = (city.d.areas || []).filter(a => a.k === 'water').map(a => { const p = a.p; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]) } return { p, x0, x1, z0, z1 } })
    const add = (kind, scale, extra = {}) => { const m = new THREE.Mesh(G[kind], mat); m.scale.setScalar(scale); m.castShadow = true; m.visible = false; scene.add(m); const a = { kind, m, x: 0, z: 0, yaw: Math.random() * 6.3, tx: 0, tz: 0, wait: Math.random() * 4, run: 0, ph: Math.random() * 9, home: false, ...extra }; this.list.push(a); return a }
    // Five mothers, each with a line of ducklings paddling behind her.
    for (let i = 0; i < 5; i++) { const mom = add('duck', 1.5, { water: true }); let lead = mom; for (let j = 0, n = 2 + (i % 3); j < n; j++) lead = add('duckling', 1.45, { water: true, follow: lead }) }
    for (let i = 0; i < 6; i++) add('deer', 1.05, { shy: 9 })
    for (let i = 0; i < 10; i++) add('rabbit', 1.35, { shy: 6, hop: true })
  }
  wet(x, z) { for (const w of this.water) if (x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1 && inside(w.p, x, z)) return true; return false }
  // Somewhere an animal of this sort can stand, 30 to 95 m from you, or null.
  spot(a, px, pz) {
    for (let i = 0; i < 40; i++) {
      const r = 30 + Math.random() * 65, an = Math.random() * 6.283, x = px + Math.cos(an) * r, z = pz + Math.sin(an) * r
      if (Math.abs(x) > 490 || Math.abs(z) > 490) continue
      if (a.water ? this.wet(x, z) && this.wet(x + 1.5, z) && this.wet(x - 1.5, z) : this.dry(x, z)) return [x, z]
    }
    return null
  }
  dry(x, z) { const c = this.city, k = c.kindAt(x, z); return (k === K.PARK || k === K.WALK) && c.wall(x, z) > 2.5 && !this.wet(x, z) && !this.build.at(Math.floor(x), 0, Math.floor(z)) }
  nearDuck(x, z, r) { return this.list.some(a => a.kind === 'duck' && a.m.visible && near(a, x, z) < r) }
  // Crumbs on the water: every duck close by paddles over and stays a while.
  feed(x, z) {
    let n = 0; for (const a of this.list) if (a.kind === 'duck' && a.home && near(a, x, z) < 22) { let tx = a.x, tz = a.z; for (let k = 1; k <= 12; k++) { const px = a.x + (x - a.x) * k / 12, pz = a.z + (z - a.z) * k / 12; if (!this.wet(px, pz)) break; tx = px; tz = pz } a.tx = tx + (Math.random() - .5) * 1.5; a.tz = tz + (Math.random() - .5) * 1.5; a.wait = 0; a.fed = 9; n++ }
    return n
  }
  ok(a, x, z) { return a.water ? this.wet(x, z) : this.dry(x, z) }
  update(dt, t, me, quick) {
    if (t > this.checkAt) { this.checkAt = t + 1.5
      // Anything far behind you comes back nearby; ducklings go with their mother.
      for (const a of this.list) if (!a.follow && (!a.home || near(a, me.x, me.z) > 125)) { const s = this.spot(a, me.x, me.z); a.home = !!s; if (s) { a.x = a.tx = s[0]; a.z = a.tz = s[1]; a.wait = Math.random() * 3; for (const b of this.list) if (b.follow) { let l = b.follow; while (l.follow) l = l.follow; if (l === a) { b.x = a.x; b.z = a.z + .5; b.home = true } } } }
      for (const a of this.list) if (a.follow) { let l = a.follow; while (l.follow) l = l.follow; a.home = l.home }
    }
    for (const a of this.list) {
      const d = near(a, me.x, me.z); a.m.visible = a.home && d < 140; if (!a.m.visible) continue; let speed = 0
      if (a.follow) {
        // Ducklings keep a little way behind whoever is in front.
        const f = a.follow, dx = f.x - a.x, dz = f.z - a.z, l = Math.hypot(dx, dz); if (l > .55) { const s = Math.min(l - .55, dt * Math.max(.6, (l - .55) * 3)); a.x += dx / l * s; a.z += dz / l * s; speed = s / dt; a.yaw = Math.atan2(-dx, -dz) }
      } else {
        const fear = a.shy ? (quick ? a.shy : a.shy * .5) : 0
        if (fear && d < fear) { a.run = 2.2; const ax = a.x - me.x, az = a.z - me.z, l = Math.hypot(ax, az) || 1; a.tx = a.x + ax / l * 14; a.tz = a.z + az / l * 14 }
        else if (a.fed > 0) { a.fed -= dt; if (Math.hypot(a.tx - a.x, a.tz - a.z) < .3) a.wait = 1 }
        else if (a.water && d < 14 && d > 2.5 && !quick && Math.random() < dt * .3) { a.tx = me.x + (Math.random() - .5) * 3; a.tz = me.z + (Math.random() - .5) * 3; a.wait = 0 } // curious ducks paddle over
        a.run = Math.max(0, a.run - dt); a.wait -= dt
        const dx = a.tx - a.x, dz = a.tz - a.z, l = Math.hypot(dx, dz)
        if (l < .3 || a.wait > 0) { if (a.wait <= 0 && l < .3) { a.wait = 2 + Math.random() * (a.kind === 'deer' ? 9 : 5); const r = a.water ? 8 : 10, an = Math.random() * 6.283; a.tx = a.x + Math.cos(an) * r; a.tz = a.z + Math.sin(an) * r } }
        else {
          const v = a.run ? (a.kind === 'deer' ? 5.5 : 4.2) : a.kind === 'deer' ? .9 : a.kind === 'rabbit' ? 1.3 : .55, s = Math.min(l, v * dt), nx = a.x + dx / l * s, nz = a.z + dz / l * s
          if (this.ok(a, nx, nz)) { a.x = nx; a.z = nz; speed = v; a.yaw += Math.max(-dt * 6, Math.min(dt * 6, angle(Math.atan2(-dx, -dz) - a.yaw))) }
          else { a.tx = a.x; a.tz = a.z; a.wait = .5 }
        }
      }
      a.ph += dt * (2 + speed * 3)
      const gy = a.water ? Math.max(.03, this.ground(a.x, a.z) - .02) : this.ground(a.x, a.z), m = a.m
      m.position.set(a.x, gy + (a.water ? Math.sin(t * 2 + a.ph) * .015 : a.hop ? (speed > .1 ? Math.abs(Math.sin(a.ph)) * (a.run ? .32 : .16) : 0) : speed > .1 ? Math.abs(Math.sin(a.ph)) * .03 : 0), a.z)
      m.rotation.set(0, a.yaw, a.water ? Math.sin(t * 1.3 + a.ph) * .05 : 0)
      m.castShadow = d < 45
      if (a.kind === 'duck' && d < 22 && Math.random() < dt * .07) this.onquack?.(1 - d / 22)
    }
  }
}
