// Pets an admin sets down somewhere in the city. Each one wanders round the spot it was left at, the same for everyone in
// the city (the server keeps the list while it is awake), and anyone walking by can give it a pat.
import * as THREE from 'three'
import { angle } from './config.js'
import { HELD } from './shapes.js'

const NAMES = { cat: 'cat', fox: 'fox', bunny: 'bunny', dog: 'dog', hedgehog: 'hedgehog', owl: 'owl', redpanda: 'red panda' }

export class Strays {
  constructor(scene, ground) { this.scene = scene; this.ground = ground; this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }); this.geos = {}; this.list = new Map() }
  // The whole list from the server, [id, kind, x, z] each: new ones appear, ones no longer listed go.
  set(l) {
    const keep = new Set()
    for (const e of Array.isArray(l) ? l.slice(-24) : []) {
      if (!Array.isArray(e)) continue; const [id, k, x, z] = e
      if (!NAMES[k] || !HELD[k] || !Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > 600 || Math.abs(z) > 600) continue
      keep.add(id); if (this.list.has(id)) continue
      const m = new THREE.Mesh(this.geos[k] ||= HELD[k](), this.mat); m.scale.setScalar(1.7); m.castShadow = true; m.rotation.y = Math.random() * 6.28; m.position.set(x, this.ground(x, z), z); this.scene.add(m)
      this.list.set(id, { id, k, n: NAMES[k], hx: x, hz: z, m, tx: x, tz: z, wait: 1 + Math.random() * 2, pat: 0, seed: Math.random() * 9 })
    }
    for (const [id, s] of this.list) if (!keep.has(id)) { s.m.removeFromParent(); this.list.delete(id) }
  }
  near(x, z, r = 1.7) { let best = null, bd = r; for (const s of this.list.values()) { const d = Math.hypot(s.m.position.x - x, s.m.position.z - z); if (d < bd) { bd = d; best = s } } return best }
  // A pat: a happy little hop, and it stays put for a moment.
  pat(s) { s.pat = 1; s.wait = 2.5; s.tx = s.m.position.x; s.tz = s.m.position.z }
  update(dt, t) {
    for (const s of this.list.values()) {
      const p = s.m.position, dx = s.tx - p.x, dz = s.tz - p.z, d = Math.hypot(dx, dz), moving = d > .05
      if (!moving) { s.wait -= dt; if (s.wait <= 0) { const a = Math.random() * 6.28, r = .8 + Math.random() * 3; s.tx = s.hx + Math.cos(a) * r; s.tz = s.hz + Math.sin(a) * r; s.wait = 1.5 + Math.random() * 3.5 } }
      else { const v = Math.min(d, dt * (s.k === 'hedgehog' ? .55 : s.k === 'owl' ? 1.4 : 1.05)); p.x += dx / d * v; p.z += dz / d * v; s.m.rotation.y += angle(Math.atan2(-dx, -dz) - s.m.rotation.y) * Math.min(1, dt * 6) }
      s.pat = Math.max(0, s.pat - dt * 1.6)
      const hop = moving ? Math.abs(Math.sin(t * (s.k === 'bunny' ? 7 : 10) + s.seed)) * (s.k === 'bunny' ? .16 : .05) : 0
      p.y = this.ground(p.x, p.z) + (s.k === 'owl' ? 1 + Math.sin(t * 2.2 + s.seed) * .12 : hop) + (s.pat > 0 ? Math.sin((1 - s.pat) * Math.PI) * .3 : 0)
    }
  }
}
