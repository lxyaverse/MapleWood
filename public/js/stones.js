// Skipping stones on the river. A flat stone leaves your hand, kisses the water again and again, each hop a little shorter, with
// a ring spreading where it touched, and then sinks. How many skips comes from a seed, so a friend watching sees the same throw.
import * as THREE from 'three'

const WATER = .06
export const skipsFor = (seed) => { let r = seed >>> 0; const rnd = () => (r = (Math.imul(r, 1103515245) + 12345) >>> 0) / 4294967296; const a = rnd(); return 1 + Math.floor(Math.pow(a, 1.7) * 9) }

export class Stones {
  constructor(scene, audio, wet) {
    this.scene = scene; this.audio = audio; this.wet = wet; this.list = []; this.rings = []
    this.stoneGeo = new THREE.BoxGeometry(.16, .035, .12); this.stoneMat = new THREE.MeshStandardMaterial({ color: '#8d8a84', roughness: .7 })
    this.ringGeo = new THREE.RingGeometry(.82, 1, 24); this.ringGeo.rotateX(-Math.PI / 2)
    for (let i = 0; i < 24; i++) { const m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: '#e8f4ff', transparent: true, opacity: 0, depthWrite: false })); m.visible = false; scene.add(m); this.rings.push({ m, t: 1 }) }
  }
  ring(x, z, big = 1) { const r = this.rings.find(q => q.t >= 1) || this.rings[0]; r.t = 0; r.big = big; r.m.position.set(x, WATER + .01, z); r.m.visible = true }
  // A throw from (x, y, z) towards angle a (radians, 0 = +z). Calls back with the number of skips when it is over.
  throw(x, y, z, a, seed, mine, done) {
    const n = skipsFor(seed), dx = Math.sin(a), dz = Math.cos(a), hops = []; let d = 3.6 + (seed % 5) * .25, at = 0
    for (let i = 0; i < n; i++) { at += d; hops.push(at); d *= .74 }
    const m = new THREE.Mesh(this.stoneGeo, this.stoneMat); m.castShadow = true; m.position.set(x, y, z); this.scene.add(m)
    this.list.push({ m, x, y, z, dx, dz, hops, k: 0, from: 0, t: 0, h0: y, n, mine, done, end: null })
  }
  update(dt) {
    for (const r of this.rings) { if (r.t >= 1) continue; r.t = Math.min(1, r.t + dt / 1.1); const s = (.25 + r.t * 1.3) * r.big; r.m.scale.set(s, 1, s); r.m.material.opacity = (1 - r.t) * .7; if (r.t >= 1) r.m.visible = false }
    for (const s of [...this.list]) {
      if (s.end) { s.end -= dt; s.m.position.y -= dt * .35; if (s.end <= 0) { this.scene.remove(s.m); this.list.splice(this.list.indexOf(s), 1) } continue }
      // Each hop is a little arc from where it last touched to the next touch, flatter and quicker as it goes.
      const to = s.hops[s.k], len = to - s.from, dur = .18 + len * .07; s.t += dt
      const u = Math.min(1, s.t / dur), along = s.from + len * u, hgt = (s.k === 0 ? s.h0 - WATER : 0) * (1 - u) + Math.sin(Math.PI * u) * len * .09
      s.m.position.set(s.x + s.dx * along, WATER + hgt, s.z + s.dz * along); s.m.rotation.y += dt * 22
      if (u < 1) continue
      const px = s.x + s.dx * to, pz = s.z + s.dz * to
      if (!this.wet(px, pz)) { s.end = .01; this.audio.pop?.(1800, 1.2, .08, .04); s.done?.(s.k, true); continue }   // it skitters up the far bank
      this.ring(px, pz, s.k === s.hops.length - 1 ? 1.5 : 1); this.audio.tone?.(900 + s.k * 140, .09, s.mine ? .05 : .03, 0, 'sine'); s.k++; s.from = to; s.t = 0
      if (s.k >= s.hops.length) { s.end = .6; this.audio.pop?.(500, 1.5, .25, s.mine ? .05 : .03); s.done?.(s.n, false) }
    }
  }
}
