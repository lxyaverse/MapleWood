// Treehouses: an old oak by a few of the campfires with a deck and a little hut up in its branches. Climb the rope ladder and
// sit on the edge of the deck, legs dangling, to look out over the forest or study up there. The windows and lanterns glow
// after dark. Where they stand comes only from the map, so everyone in a city sees them in the same places.
import * as THREE from 'three'
import { Kit } from './shapes.js'
import { K } from './config.js'

export const DECK = 4.3
const NAMES = ['The old oak treehouse', 'The maple treehouse', 'The lantern treehouse', 'The owl treehouse']
const LEAVES = [['#d9762b', '#e8a03a', '#b8412c'], ['#c8452e', '#e07a2e', '#9e2f25'], ['#e0b23a', '#d98a2b', '#c9672a'], ['#e8a3bf', '#d47a9c', '#f2c4d4']]
const WALL = '#a8784a', DARK = '#6e4526', BARK = '#5b3a24', ROOF = '#8e3b2a', ROPE = '#c9a26a', PLANK = ['#9c6b3c', '#8f6136']

function oak(leaf) {
  const k = new Kit(), D = DECK
  // Trunk, roots and two big branches up into the crown.
  k.box(1.1, 9.6, 1.1, BARK, 0, 4.8, 0).box(1.7, .32, .55, BARK, 0, .16, .45).box(.55, .32, 1.6, BARK, -.45, .16, -.1).box(.5, .26, 1.2, BARK, .55, .13, -.6)
  k.box(.4, .4, 2.6, BARK, -1.1, 7.2, .5, .5, .4, 0).box(.4, .4, 2.4, BARK, 1.2, 7.5, -.6, -.45, -.5, 0)
  // The crown: big blocks of autumn leaves above the hut.
  k.box(6.6, 1.6, 6.2, leaf[0], 0, 8.3, -.6).box(5.0, 1.4, 4.8, leaf[1], .3, 9.6, -.3).box(3.2, 1.1, 3.0, leaf[2], -.3, 10.7, -.6)
  k.box(2.4, 1.3, 2.2, leaf[1], -3.0, 7.7, .6).box(2.2, 1.1, 2.4, leaf[2], 2.9, 7.9, -1.8).box(1.8, 1.0, 1.8, leaf[0], .8, 7.8, 2.4)
  // The deck: eight planks, beams under it and two posts at the front.
  for (let i = 0; i < 8; i++) k.box(.575, .22, 4.6, PLANK[i % 2], -2.3 + .575 * (i + .5), D - .11, -1.3)
  k.box(4.8, .25, .25, DARK, 0, D - .35, -3.4).box(4.8, .25, .25, DARK, 0, D - .35, -.5)
  for (const x of [-2.05, 2.05]) k.box(.24, D - .2, .24, DARK, x, (D - .2) / 2, -3.4)
  // Railings on the sides (the front is open, for sitting with your legs over the edge), with a gap for the ladder.
  for (const [x, z] of [[-2.25, -3.55], [-2.25, -2.5], [-2.25, -1.45], [2.25, -3.55], [2.25, -2.85], [2.25, -2.15], [2.25, -1.45]]) k.box(.1, .85, .1, DARK, x, D + .42, z)
  k.box(.08, .08, 2.15, DARK, -2.25, D + .82, -2.5).box(.08, .08, .75, DARK, 2.25, D + .82, -3.2).box(.08, .08, .75, DARK, 2.25, D + .82, -1.8)
  // The hut, built round the trunk: a door at the front, a window each side, a pitched roof.
  k.box(3.2, 2, .12, WALL, 0, D + 1, 1.0).box(.12, 2, 2.4, WALL, -1.6, D + 1, -.2)
  k.box(.12, .8, 2.4, WALL, 1.6, D + .4, -.2).box(.12, .5, 2.4, WALL, 1.6, D + 1.75, -.2).box(.12, .7, .9, WALL, 1.6, D + 1.15, -.95).box(.12, .7, .7, WALL, 1.6, D + 1.15, .65)
  k.box(1.15, 2, .12, WALL, -1.025, D + 1, -1.4).box(1.15, 2, .12, WALL, 1.025, D + 1, -1.4).box(.9, .4, .12, WALL, 0, D + 1.8, -1.4)
  k.box(.1, 1.65, .16, DARK, -.5, D + .82, -1.42).box(.1, 1.65, .16, DARK, .5, D + .82, -1.42).box(1.1, .1, .16, DARK, 0, D + 1.62, -1.42)
  k.box(.62, .62, .06, DARK, -1.0, D + 1.2, -1.45).box(.06, .62, .8, DARK, 1.65, D + 1.15, -.1)
  k.box(3.9, .14, 1.75, ROOF, 0, D + 2.42, -.9, -.6, 0, 0).box(3.9, .14, 1.75, ROOF, 0, D + 2.42, .5, .6, 0, 0)
  for (let j = 0; j < 3; j++) for (const x of [-1.6, 1.6]) k.box(.12, .3, 2.4 * (1 - (j + .5) / 3), WALL, x, D + 2.15 + .3 * j, -.2)
  // The rope ladder down the right side, and a lantern on each front post and by the door.
  for (const z of [-2.75, -2.25]) k.box(.05, D + .1, .05, ROPE, 2.42, (D + .1) / 2, z)
  for (let y = .35; y < D; y += .34) k.box(.07, .06, .56, DARK, 2.42, y, -2.5)
  for (const [x, y, z] of [[-2.25, D + .95, -3.55], [2.25, D + .95, -3.55], [-.85, D + 1.55, -1.52]]) k.box(.24, .05, .24, DARK, x, y + .17, z).box(.2, .04, .2, DARK, x, y - .14, z)
  return k.build()
}
// Window panes and lantern glass: dim by day, warm at night.
function glass() {
  const k = new Kit(), D = DECK
  k.box(.5, .5, .02, '#fff', -1.0, D + 1.2, -1.48).box(.02, .5, .68, '#fff', 1.69, D + 1.15, -.1)
  for (const [x, y, z] of [[-2.25, D + .95, -3.55], [2.25, D + .95, -3.55], [-.85, D + 1.55, -1.52]]) k.box(.16, .26, .16, '#fff', x, y, z)
  return k.build()
}
let SPRITE = null
function glowSprite() {
  if (SPRITE) return SPRITE; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  r.addColorStop(0, 'rgba(255,200,120,1)'); r.addColorStop(.35, 'rgba(255,160,70,.45)'); r.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64)
  return SPRITE = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })
}

export class Treehouses {
  // ok(x, z, r): open grass with nothing in the way within r m. fires: where the campfires are.
  constructor(scene, { city, fires, taken, tree, wet }) {
    this.list = []; this.night = -1
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), pane = this.pane = new THREE.MeshBasicMaterial({ color: '#3b4654' }), spr = glowSprite()
    const grass = (x, z) => [K.WALK, K.PARK].includes(city.kindAt(x, z)) && city.wall(x, z) > 2.5 && !wet(x, z) && !wet(x + 2, z) && !wet(x - 2, z) && !wet(x, z + 2) && !wet(x, z - 2)
    for (const f of fires.slice(0, 4)) {
      let best = null
      for (const r of [13, 16, 19, 22, 25, 28]) {
        for (let a = 0; a < 24 && !best; a++) {
          const an = a * Math.PI / 12 + r, x = f.x + Math.sin(an) * r, z = f.z + Math.cos(an) * r, rot = Math.atan2(-(f.x - x), -(f.z - z)), c = Math.cos(rot), s = Math.sin(rot)
          const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c], [dx, dz] = at(0, -1.3), [lx, lz] = at(3.05, -2.5)
          if (![[0, 0], [-2.4, -3.7], [2.4, -3.7], [-2.4, 1.1], [2.4, 1.1], [3.05, -2.5]].every(([u, v]) => grass(...at(u, v)))) continue
          if (tree(dx, dz, 4.4) || tree(lx, lz, 2.4) || taken(dx, dz, 7) || this.list.some(t => Math.hypot(t.x - x, t.z - z) < 40)) continue
          best = { x, z, rot, at }
        }
        if (best) break
      }
      if (!best) continue
      const i = this.list.length, { x, z, rot, at } = best, g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot
      const m = new THREE.Mesh(oak(LEAVES[i % LEAVES.length]), mat); m.castShadow = m.receiveShadow = true; g.add(m, new THREE.Mesh(glass(), pane))
      const glows = [[-2.25, DECK + .95, -3.55], [2.25, DECK + .95, -3.55], [-.85, DECK + 1.55, -1.52], [-1.0, DECK + 1.2, -1.7]].map(([u, y, v]) => { const sp = new THREE.Sprite(spr); sp.position.set(u, y, v); sp.scale.setScalar(1.7); g.add(sp); return sp })
      scene.add(g)
      const [bx, bz] = at(3.05, -2.5), base = { x: bx, z: bz }
      const seats = [-1.3, 0, 1.3].map((u) => { const [sx, sz] = at(u, -3.32); return { x: sx, z: sz, yaw: rot, h: DECK + .05, tree: i, park: NAMES[i], out: base } })
      city.solid.circle(x, z, .75); for (const u of [-2.05, 2.05]) city.solid.circle(...at(u, -3.4), .2)
      this.list.push({ n: NAMES[i], x, z, rot, base, seats, g, glows })
    }
  }
  // Anywhere close round the old oak will do, not only the foot of the ladder: under the deck, by the trunk or round the back.
  near(x, z, r = 1.8) { return this.list.find(t => Math.hypot(t.base.x - x, t.base.z - z) < r || Math.hypot(t.x - x, t.z - z) < 4.6) || null }
  update(night) {
    const on = night > .45 ? Math.min(1, (night - .45) * 3) : 0; if (Math.abs(on - this.night) < .01) return; this.night = on
    this.pane.color.set('#3b4654').lerp(new THREE.Color('#ffc46b'), on); SPRITE.opacity = on * .85
  }
}
