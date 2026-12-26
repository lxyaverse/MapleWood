// Golden acorns: five hidden round the forest each day, the same five for everyone in every city. They sit at the foot of
// trees and glint, so a sharp eye spots them from a little way off. Each pays $5, and all five another $15.
import * as THREE from 'three'
import { Kit } from './shapes.js'
import { K } from './config.js'

const MID = [-28, 42], COUNT = 5, WORDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
// A small random from a string, so every player gets the same spots on the same day.
const rng = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296 } }
const acornGeo = () => new Kit().box(.12, .13, .12, '#e3b23c', 0, .08, 0).box(.08, .05, .08, '#e3b23c', 0, .015, 0).box(.15, .06, .15, '#7a5230', 0, .165, 0).box(.03, .06, .03, '#5a3a20', 0, .22, 0).build()
function sparkle() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  r.addColorStop(0, 'rgba(255,248,200,1)'); r.addColorStop(.18, 'rgba(255,220,110,.55)'); r.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64)
  g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(255,240,180,.9)'; g.beginPath(); g.moveTo(32, 2); g.lineTo(35, 29); g.lineTo(62, 32); g.lineTo(35, 35); g.lineTo(32, 62); g.lineTo(29, 35); g.lineTo(2, 32); g.lineTo(29, 29); g.closePath(); g.fill()
  return new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
}

export class Acorns {
  constructor(scene, { city, wet, ground, tree }) {
    Object.assign(this, { scene, city, wet, ground, tree }); this.day = ''; this.spots = []
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .5, emissive: '#4a3300' }); this.geo = acornGeo(); this.spark = sparkle()
  }
  // Today's spots, made fresh when the day changes; got lists the ones you have found.
  place(day, got = []) {
    if (day !== this.day) {
      this.day = day; for (const s of this.spots) this.scene.remove(s.g); this.spots = []
      const R = rng('acorns ' + day), T = this.city.d.trees, n = T.length / 2
      for (let tries = 0; tries < 5000 && this.spots.length < COUNT; tries++) {
        const i = Math.floor(R() * n) * 2, tx = T[i], tz = T[i + 1], d = Math.hypot(tx - MID[0], tz - MID[1]), a = R() * 6.283; if (d < 40 || d > 260) continue
        const x = tx + Math.sin(a) * 1.1, z = tz + Math.cos(a) * 1.1
        if (![K.WALK, K.PARK].includes(this.city.kindAt(x, z)) || this.city.wall(x, z) < 2 || this.wet(x, z) || this.tree(x, z, .8) || this.spots.some(s => Math.hypot(s.x - x, s.z - z) < 60)) continue
        const g = new THREE.Group(), m = new THREE.Mesh(this.geo, this.mat), sp = new THREE.Sprite(this.spark.clone()); m.scale.setScalar(2.2); m.castShadow = true; sp.position.y = .5; sp.scale.setScalar(.9); g.add(m, sp)
        g.position.set(x, this.ground(x, z), z); this.scene.add(g); this.spots.push({ x, z, g, m, sp, k: this.spots.length, ph: R() * 6.283 })
      }
    }
    for (const s of this.spots) s.g.visible = !got.includes(s.k)
  }
  near(x, z, r = 1.6) { let best = null, d = r; for (const s of this.spots) { if (!s.g.visible) continue; const e = Math.hypot(s.x - x, s.z - z); if (e < d) { d = e; best = s } } return best }
  // Roughly how far and which way the nearest one you have not found is, for the Goals list.
  hint(x, z) {
    let best = null, d = 1e9; for (const s of this.spots) { if (!s.g.visible) continue; const e = Math.hypot(s.x - x, s.z - z); if (e < d) { d = e; best = s } } if (!best) return ''
    const w = WORDS[((Math.round(Math.atan2(best.x - x, -(best.z - z)) / (Math.PI / 4)) % 8) + 8) % 8]; return d < 25 ? 'One is very close: look round the trees near you.' : `The nearest is about ${Math.round(d / 10) * 10} m to the ${w}.`
  }
  update(t) { for (const s of this.spots) { if (!s.g.visible) continue; s.m.rotation.y = t * 1.3 + s.ph; s.m.position.y = .06 + Math.sin(t * 2.1 + s.ph) * .04; const w = Math.sin(t * 3.1 + s.ph); s.sp.material.opacity = .35 + .65 * Math.max(0, w) ** 3; s.sp.scale.setScalar(.7 + .5 * Math.max(0, w) ** 3) } }
}
