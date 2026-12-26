// Autumn life: geese flying south in a V over the town now and then, and a shower of leaves when you shake a tree (with,
// once in a while, a squirrel that darts down the trunk and away). The geese follow the clock, so everyone sees the same
// flock in the same place.
import * as THREE from 'three'
import { hash } from './config.js'
import { Kit } from './shapes.js'

const EVERY = 210, FLY = 95, SPEED = 11, MID = [-28, 42], GEESE = 9
const LEAF_COLORS = ['#e2572b', '#f08a3c', '#f2b440', '#c8432c', '#f4a7c0', '#e9773a'], LEAVES = 220
const lit = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 })

// A goose in flight, beak towards +z: grey-brown body, pale belly, long black neck with a white chinstrap. Wings apart, so they flap.
const goose = () => new Kit().box(.32, .24, .66, '#7a6a58', 0, 0, 0).box(.26, .08, .5, '#d9d0c0', 0, -.13, -.02).box(.2, .1, .14, '#2a2420', 0, .02, -.38)
  .box(.09, .09, .36, '#1e1a18', 0, .06, .48).box(.12, .11, .16, '#1e1a18', 0, .08, .72).box(.125, .05, .06, '#f4f1ea', 0, .06, .69).box(.05, .04, .08, '#2b2522', 0, .06, .83).build()
const wing = (s) => new Kit().box(.64, .04, .34, '#6b5a4a', s * .32, 0, 0).box(.22, .042, .3, '#3a302a', s * .56, 0, -.02).build()
const squirrel = () => new Kit().box(.16, .16, .3, '#b5652e', 0, .12, 0).box(.14, .14, .14, '#b5652e', 0, .22, .17).box(.04, .06, .03, '#8a4a22', -.05, .31, .17).box(.04, .06, .03, '#8a4a22', .05, .31, .17)
  .box(.15, .3, .12, '#c9773a', 0, .3, -.2, -.35).box(.17, .14, .14, '#d98a4a', 0, .48, -.28, -.6).box(.1, .06, .1, '#f0d9b5', 0, .07, .06).box(.025, .025, .01, '#151312', -.04, .25, .245).box(.025, .025, .01, '#151312', .04, .25, .245).build()

export class Autumn {
  constructor(scene, audio, trees = []) {   // trees: flat, [x, z, x, z, ...]
    this.audio = audio; this.honkAt = 0
    // The flock: a leader and four on each arm of the V.
    const mat = lit(), gb = goose(), wl = wing(-1), wr = wing(1); this.flock = new THREE.Group(); this.flock.visible = false; this.geese = []
    for (let i = 0; i < GEESE; i++) { const g = new THREE.Group(), l = new THREE.Mesh(wl, mat), r = new THREE.Mesh(wr, mat); g.add(new THREE.Mesh(gb, mat), l, r); l.position.set(-.15, .07, .04); r.position.set(.15, .07, .04); g.scale.setScalar(2.2); this.flock.add(g); this.geese.push({ g, l, r, k: Math.ceil(i / 2), s: i ? (i % 2 ? 1 : -1) : 0 }) }
    scene.add(this.flock)
    // Falling leaves: one instanced cloud, shared by every shake. Each leaf flutters down, lies on the ground a while, then goes.
    this.leafMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(.18, .02, .13), new THREE.MeshStandardMaterial({ roughness: .9 }), LEAVES); this.leafMesh.frustumCulled = false; this.leafMesh.count = LEAVES
    const col = new THREE.Color(); for (let i = 0; i < LEAVES; i++) this.leafMesh.setColorAt(i, col.set(LEAF_COLORS[i % LEAF_COLORS.length]))
    this.leaves = Array.from({ length: LEAVES }, () => ({ t: -1, x: 0, y: 0, z: 0, vx: 0, vz: 0, r: 0, q: 0 })); this.hideAll(); scene.add(this.leafMesh); this.next = 0
    this.critter = new THREE.Mesh(squirrel(), lit()); this.critter.visible = false; this.critter.castShadow = true; scene.add(this.critter); this.run = null
    // Mushrooms in little rings round about one tree in twenty-five. By day they are plain pastel caps; after dark the caps glow.
    const spots = []; for (let i = 0; i + 1 < trees.length; i += 2) { if (hash(i * 13 + 5) > .04) continue; const n = 3 + Math.floor(hash(i * 13 + 6) * 3); for (let j = 0; j < n; j++) { const a = hash(i * 13 + j * 3 + 7) * 6.283, r = .65 + hash(i * 13 + j * 3 + 8) * .8, s = 1 + hash(i * 13 + j * 3 + 9) * .7; spots.push([trees[i] + Math.cos(a) * r, trees[i + 1] + Math.sin(a) * r, s, Math.floor(hash(i * 13 + 4) * 3)]) } }
    const CAPS = ['#5ff2d8', '#7ab8ff', '#c08bff'], stemGeo = new THREE.BoxGeometry(.07, .16, .07).translate(0, .08, 0), capGeo = new THREE.BoxGeometry(.24, .08, .24).translate(0, .19, 0)
    const stems = new THREE.InstancedMesh(stemGeo, new THREE.MeshStandardMaterial({ color: '#efe6d6', roughness: .9 }), spots.length), mm = new THREE.Matrix4(), cc = new THREE.Color()
    this.caps = new THREE.InstancedMesh(capGeo, new THREE.MeshStandardMaterial({ roughness: .8 }), spots.length); this.glow = new THREE.InstancedMesh(capGeo, new THREE.MeshBasicMaterial({ color: '#ffffff' }), spots.length)
    spots.forEach(([x, z, s, k], i) => { mm.makeScale(s, s, s).setPosition(x, 0, z); stems.setMatrixAt(i, mm); this.caps.setMatrixAt(i, mm); this.glow.setMatrixAt(i, mm); cc.set(CAPS[k]); this.caps.setColorAt(i, cc.clone().lerp(new THREE.Color('#ffffff'), .35)); this.glow.setColorAt(i, cc) })
    for (const m of [stems, this.caps, this.glow]) { m.frustumCulled = false; scene.add(m) } this.glow.visible = false; this.mushrooms = spots.length
    // Trees, in a grid of 4 m cells, to find the trunk you are standing by.
    this.grid = new Map(); for (let i = 0; i + 1 < trees.length; i += 2) { const t = [trees[i], trees[i + 1]], k = `${Math.floor(t[0] / 4)},${Math.floor(t[1] / 4)}`; let l = this.grid.get(k); if (!l) this.grid.set(k, l = []); l.push(t) }
  }
  tree(x, z, r = 1.3) {
    let best = null, d = r; const cx = Math.floor(x / 4), cz = Math.floor(z / 4)
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of this.grid.get(`${cx + i},${cz + j}`) || []) { const e = Math.hypot(t[0] - x, t[1] - z); if (e < d) { d = e; best = t } }
    return best
  }
  hideAll() { const m = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < LEAVES; i++) this.leafMesh.setMatrixAt(i, m); this.leafMesh.instanceMatrix.needsUpdate = true }
  shake(x, z) {
    for (let n = 0; n < 46; n++) { const L = this.leaves[this.next]; this.next = (this.next + 1) % LEAVES; const a = Math.random() * 6.283, r = .4 + Math.random() * 2.4; Object.assign(L, { t: 0, x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, y: 3 + Math.random() * 3.6, vx: Math.cos(a) * (.2 + Math.random() * .5), vz: Math.sin(a) * (.2 + Math.random() * .5), r: Math.random() * 6, q: Math.random() * 6 }) }
    this.audio.pop?.(2600, .7, .55, .06, 'highpass'); setTimeout(() => this.audio.pop?.(1900, .6, .4, .035, 'highpass'), 140)
  }
  // A squirrel darts down from the tree and off across the grass, away from you.
  scamper(x, z, fromX, fromZ) { const a = Math.atan2(x - fromX, z - fromZ) + (Math.random() - .5) * 1.2; this.run = { x, z, a, t: 0 }; this.critter.visible = true }
  update(dt, now, night, me, inside) {
    const glowing = night > .45; if (glowing !== this.glow.visible) { this.glow.visible = glowing; this.caps.visible = !glowing } if (glowing) this.glow.material.color.setScalar(.7 + Math.min(1, (night - .45) * 2.5) * .9)
    // Leaves.
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1); let any = false
    for (let i = 0; i < LEAVES; i++) {
      const L = this.leaves[i]; if (L.t < 0) continue; any = true; L.t += dt
      if (L.y > .03) { L.y -= dt * (.75 + Math.sin(L.t * 3 + L.q) * .35); L.x += (L.vx + Math.sin(L.t * 2.2 + L.q) * .5) * dt; L.z += (L.vz + Math.cos(L.t * 1.9 + L.r) * .5) * dt; L.vx *= 1 - dt * .4; L.vz *= 1 - dt * .4; L.r += dt * 3 }
      else L.y = .03
      const gone = L.t > 14; if (gone) L.t = -1; const k = gone ? 0 : Math.min(1, (14 - L.t) / 1.5)
      e.set(L.y > .03 ? Math.sin(L.r) * .9 : 0, L.q, L.y > .03 ? Math.cos(L.r * .8) * .6 : 0); m.compose(p.set(L.x, L.y, L.z), q.setFromEuler(e), s.setScalar(k)); this.leafMesh.setMatrixAt(i, m)
    }
    if (any) this.leafMesh.instanceMatrix.needsUpdate = true
    // The squirrel.
    const r = this.run; if (r) { r.t += dt; const v = r.t < 2.6 ? 4.2 : 0; r.x += Math.sin(r.a) * v * dt; r.z += Math.cos(r.a) * v * dt; this.critter.position.set(r.x, Math.abs(Math.sin(r.t * 15)) * .14, r.z); this.critter.rotation.y = r.a; this.critter.scale.setScalar(Math.max(0, Math.min(1.6, (3.2 - r.t) * 2))); if (r.t > 3.2) { this.run = null; this.critter.visible = false } }
    // The geese.
    const slot = Math.floor(now / EVERY), u = now - slot * EVERY, on = !inside && u < FLY && hash(slot * 7 + 1) < .7 && night < .75
    this.flock.visible = on; if (!on) return
    const a = hash(slot * 7 + 2) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a), d = (u - FLY / 2) * SPEED, cx = MID[0] + (hash(slot * 7 + 3) - .5) * 260 + dx * d, cz = MID[1] + (hash(slot * 7 + 4) - .5) * 260 + dz * d, y = 46 + hash(slot * 7 + 5) * 14
    for (const [i, g] of this.geese.entries()) {
      const back = g.k * 2.7, side = g.s * g.k * 2.4; g.g.position.set(cx - dx * back - dz * side, y + Math.sin(now * 1.3 + i) * .35, cz - dz * back + dx * side); g.g.rotation.set(0, Math.atan2(dx, dz), Math.sin(now * .9 + i) * .06)
      const f = Math.sin(now * 6.2 - g.k * .8) * .55; g.l.rotation.z = -f; g.r.rotation.z = f
    }
    const far = Math.hypot(cx - me.x, y, cz - me.z); if (far < 170 && now > this.honkAt) { this.honkAt = now + 1 + Math.random() * 2.2; this.audio.honk?.(Math.min(1, (170 - far) / 120)) }
  }
}
