// Hot air balloons drifting over the forest by day. They follow the clock, not the network, so everyone sees the same
// balloons in the same places: each one drifts in a wide, slow loop over the town, comes down into the trees at dusk and
// climbs again in the morning. Now and then the burner roars and the flame glows under the envelope.
import * as THREE from 'three'
import { Kit } from './shapes.js'
import { dress } from './materials.js'

const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, ...o })

const COLORS = [['#e8553f', '#f4d35e'], ['#3f8fd8', '#f2f2f2'], ['#7d4fd0', '#f29bbd'], ['#2f9e6b', '#f6e7b0'], ['#f08a3c', '#5a3d8a']]
const ROWS = [2.4, 3.6, 4.7, 5.7, 6.5, 7.1, 7.5, 7.7, 7.6, 7.3, 6.8, 6.1, 5.1, 3.7, 1.9], H = .8
const N = COLORS.length, MID = [-28, 42]
const smooth = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k) }

function balloon([a, b]) {
  const k = new Kit(), base = 4.2
  // The envelope: rows of two crossed boxes, one in each colour, so the sides show in stripes of the two colours all round.
  ROWS.forEach((w, i) => { const y = base + i * H; k.box(w, H, w * .72, a, 0, y, 0).box(w * .72, H, w, b, 0, y, 0) })
  k.box(1.2, .3, 1.2, b, 0, base + ROWS.length * H - .25, 0)
  // The skirt, the ropes down to the basket, the burner, and two people looking over the side.
  k.box(1.9, .9, 1.9, '#3b2a20', 0, base - .7, 0).box(1.5, .2, 1.5, '#2a1d15', 0, base - 1.1, 0)
  for (const [x, z] of [[-.62, -.62], [.62, -.62], [-.62, .62], [.62, .62]]) k.box(.05, 2.6, .05, '#d8c39a', x * 1.05, 1.95, z * 1.05)
  k.box(.5, .35, .5, '#55504a', 0, 1.55, 0).box(1.35, 1.05, 1.35, '#8a5a34', 0, .52, 0).box(1.45, .14, 1.45, '#5f3d22', 0, 1.1, 0)
  k.box(.26, .3, .26, '#e9c39b', -.3, 1.35, .15).box(.28, .12, .28, '#c0392b', -.3, 1.55, .15).box(.26, .3, .26, '#d9a77c', .32, 1.35, -.1).box(.28, .12, .28, '#2e5e9e', .32, 1.55, -.1)
  return k.build()
}
function flameTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 36, 0, 32, 36, 30)
  r.addColorStop(0, 'rgba(255,246,200,1)'); r.addColorStop(.3, 'rgba(255,170,60,.85)'); r.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

export class Balloons {
  constructor(scene, audio) {
    this.audio = audio; this.list = []; const mat = dress(std(), { cap: .4 }), fire = new THREE.SpriteMaterial({ map: flameTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })
    for (let i = 0; i < N; i++) {
      const m = new THREE.Mesh(balloon(COLORS[i]), mat), f = new THREE.Sprite(fire); m.castShadow = true; f.scale.set(1.6, 2.4, 1); f.position.y = 2.6; f.visible = false; m.add(f); scene.add(m)
      this.list.push({ m, f, r: 110 + i * 55, e: .6 + (i % 3) * .14, w: (i % 2 ? 1 : -1) * 2 * Math.PI / (1300 + i * 170), ph: i * 1.7, tilt: i * .9, alt: 26 + (i * 3 % 5) * 5, burn: 0, next: 3 + i * 4 })
    }
  }
  update(dt, now, night, me) {
    const land = smooth(.3, .7, night)
    for (const [i, b] of this.list.entries()) {
      const a = b.ph + now * b.w, u = Math.cos(a) * b.r, v = Math.sin(a) * b.r * b.e, x = MID[0] + u * Math.cos(b.tilt) - v * Math.sin(b.tilt), z = MID[1] + u * Math.sin(b.tilt) + v * Math.cos(b.tilt)
      const y = (b.alt + Math.sin(now * .05 + i * 1.7) * 3) * (1 - land) - 16 * land
      b.m.visible = y > -12; if (!b.m.visible) continue
      b.m.position.set(x, y, z); b.m.rotation.y = Math.sin(now * .02 + i) * .4
      // The burner: a roar every so often, longer while it climbs in the morning.
      b.next -= dt; if (b.next <= 0) { b.burn = 1.2 + (i % 3) * .4; b.next = 9 + ((now * 7 + i * 13) % 11); const d = Math.hypot(x - me.x, y - (me.y || 0), z - me.z); if (d < 110 && land < .5) this.audio.pop?.(420, .7, b.burn, .03 * (1 - d / 110), 'lowpass') }
      if (b.burn > 0) { b.burn -= dt; b.f.visible = true; const k = .8 + Math.random() * .35; b.f.scale.set(1.4 * k, 2.3 * k, 1) } else b.f.visible = false
    }
  }
}
