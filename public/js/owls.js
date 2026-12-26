// Owls: a few sit on the treetops round the middle of town after dusk. Their eyes catch the light, their heads turn to follow
// you, they blink, and now and then one hoots. Stand near one and hoot (E) and it hoots back. Which trees they sit in comes
// only from the map, so everyone in a city sees the same owls.
import * as THREE from 'three'
import { Kit, voxelTree } from './shapes.js'
import { hash, K } from './config.js'

const BROWN = '#8a6a48', DARK = '#6b4f34', CREAM = '#e6d3b0', BEAK = '#e0a030', SCALE = 1.7, MID = [-28, 42]
const bodyGeo = () => new Kit().box(.34, .42, .3, BROWN, 0, .3, 0).box(.24, .3, .03, CREAM, 0, .28, -.155).box(.06, .32, .24, DARK, -.2, .3, .01).box(.06, .32, .24, DARK, .2, .3, .01)
  .box(.06, .05, .1, BEAK, -.07, .065, -.08).box(.06, .05, .1, BEAK, .07, .065, -.08).box(.18, .07, .16, DARK, 0, .13, .12).build()
const headGeo = () => new Kit().box(.36, .27, .3, BROWN, 0, .135, 0).box(.14, .14, .015, '#f4ece0', -.085, .15, -.155).box(.14, .14, .015, '#f4ece0', .085, .15, -.155)
  .box(.045, .07, .045, BEAK, 0, .075, -.165).box(.06, .1, .06, DARK, -.14, .31, -.01).box(.06, .1, .06, DARK, .14, .31, -.01).box(.026, .026, .01, '#1d1a18', -.085, .15, -.178).box(.026, .026, .01, '#1d1a18', .085, .15, -.178).build()
const eyeGeo = () => new Kit().box(.075, .075, .01, '#fff', -.085, .15, -.169).box(.075, .075, .01, '#fff', .085, .15, -.169).build()

// Eye shine: a soft yellow glow you catch when an owl looks your way in the dark.
let SHINE = null
function shine() {
  if (SHINE) return SHINE; const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16)
  r.addColorStop(0, 'rgba(255,236,150,1)'); r.addColorStop(.3, 'rgba(255,200,80,.6)'); r.addColorStop(1, 'rgba(255,170,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return SHINE = new THREE.CanvasTexture(c)
}
export class Owls {
  constructor(scene, audio, city, max = 8) {
    this.audio = audio; this.list = []; this.night = -1; this.hootAt = 8
    // Where the very top of each kind of tree is, from its own model.
    const tops = [0, 1, 2].map((k) => { const g = voxelTree(k, 3), p = g.attributes.position; let y = -1e9; for (let i = 0; i < p.count; i++) y = Math.max(y, p.getY(i)); let x = 0, z = 0, n = 0; for (let i = 0; i < p.count; i++) if (p.getY(i) > y - .01) { x += p.getX(i); z += p.getZ(i); n++ } g.dispose(); return { y, x: x / n, z: z / n } })
    const td = city.d.trees, calm = city.d.calm, free = (x, z) => city.kindAt(x, z) !== K.ROAD && city.wall(x, z) > 1 && Math.abs(x) < 508 && Math.abs(z) < 508
    const pick = []; for (let i = 0; i < td.length; i += 2) { const x = td[i], z = td[i + 1], d = Math.hypot(x - MID[0], z - MID[1]); if (d < 300 && free(x, z) && hash(i * 7 + 11) < .02) pick.push([i, x, z, d]) }
    pick.sort((a, b) => a[3] - b[3])
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }); this.eye = new THREE.MeshBasicMaterial({ color: '#b8862a' })
    const B = bodyGeo(), H = headGeo(), E = eyeGeo()
    for (const [i, x, z] of pick) {
      if (this.list.length >= max) break; if (this.list.some(o => Math.hypot(o.x - x, o.z - z) < 45)) continue
      const h = hash(i), sp = calm ? (hash(i * 5 + 3) < .5 ? 2 : hash(i * 5 + 3) < .78 ? 0 : 1) : i / 2 % 3, rot = calm ? Math.floor(h * 4) * Math.PI / 2 : h * 6.3, sc = .8 + h * .45, t = tops[sp]
      const px = x + (t.x * Math.cos(rot) + t.z * Math.sin(rot)) * sc, pz = z + (-t.x * Math.sin(rot) + t.z * Math.cos(rot)) * sc, py = .1 + t.y * sc
      const g = new THREE.Group(); g.position.set(px, py, pz); g.rotation.y = hash(i * 3 + 1) * 6.28; g.scale.setScalar(SCALE)
      const body = new THREE.Mesh(B, this.mat), head = new THREE.Group(), eyes = new THREE.Mesh(E, this.eye); head.position.y = .46; head.add(new THREE.Mesh(H, this.mat), eyes); g.add(body, head); g.visible = false; scene.add(g)
      const glint = new THREE.SpriteMaterial({ map: shine(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }); for (const u of [-.085, .085]) { const sp = new THREE.Sprite(glint); sp.position.set(u, .15, -.21); sp.scale.setScalar(.34); head.add(sp) }
      this.list.push({ x: px, y: py, z: pz, g, head, eyes, glint, look: 0, blink: 2 + hash(i) * 4, bob: 0, i: this.list.length })
    }
  }
  get out() { return this.night > .3 }
  // The nearest owl within r m (on the ground, under it), or null.
  near(x, z, r = 10) { if (!this.out) return null; let best = null, d = r; for (const o of this.list) { const e = Math.hypot(o.x - x, o.z - z); if (e < d) { d = e; best = o } } return best }
  call(o, at = 0, v = .1) { o.bob = 1; this.audio.hoot?.(v, 395 + o.i * 9, at) }
  update(dt, night, me, inside) {
    const on = !inside && night > .3; this.night = inside ? 0 : night
    for (const o of this.list) o.g.visible = on
    if (!on) return
    this.eye.color.set('#b8862a').lerp(new THREE.Color('#ffd65a'), Math.min(1, (night - .3) * 2.5))
    for (const o of this.list) {
      const d = Math.hypot(o.x - me.x, o.z - me.z); if (d > 160) continue
      // Watch you when you are close; otherwise look slowly about.
      const want = d < 32 ? Math.atan2(-(me.x - o.x), -(me.z - o.z)) - o.g.rotation.y : Math.sin(performance.now() / 2600 + o.i * 2) * 1.6
      let k = ((want - o.look + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; o.look += k * Math.min(1, dt * 3); o.head.rotation.y = o.look
      o.blink -= dt; o.eyes.scale.y = o.blink < .12 ? .15 : 1; if (o.blink < 0) o.blink = 2.5 + Math.random() * 4.5
      const fy = o.g.rotation.y + o.look, face = d > .5 ? Math.max(0, (-Math.sin(fy) * (me.x - o.x) - Math.cos(fy) * (me.z - o.z)) / d) : 0; o.glint.opacity = o.blink < .12 ? 0 : face * face * Math.min(1, (night - .3) * 2.5) * .9
      if (o.bob > 0) { o.bob = Math.max(0, o.bob - dt * 1.2); o.head.rotation.x = Math.sin(o.bob * 14) * .12 * o.bob }
    }
    // Now and then the nearest one within earshot hoots on its own.
    if ((this.hootAt -= dt) <= 0) { this.hootAt = 18 + Math.random() * 26; const o = this.near(me.x, me.z, 55); if (o) this.call(o, 0, .1 * (1 - Math.hypot(o.x - me.x, o.z - me.z) / 60)) }
  }
}
