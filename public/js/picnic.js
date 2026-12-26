// Picnic blankets: lay one out on the grass and anyone can sit on it with you. A checked cloth, a wicker basket, a thermos and
// a plate of sandwiches. Each player has at most one; it goes when they pack it up or leave the city.
import * as THREE from 'three'
import { Kit } from './shapes.js'

const CLOTHS = [['#d9473b', '#f4efe2'], ['#3f78c8', '#f4efe2'], ['#3c9a63', '#f4efe2'], ['#e0a23a', '#f4efe2']]
function blanket([a, b]) {
  const k = new Kit(), n = 6, s = 2.2 / n
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) k.box(s, .025, s, (i + j) % 2 ? a : b, -1.1 + s * (i + .5), .015, -1.1 + s * (j + .5))
  k.box(.5, .28, .34, '#a8743f', .55, .17, -.55).box(.52, .04, .36, '#8a5a34', .55, .33, -.55).box(.04, .2, .04, '#8a5a34', .37, .43, -.55).box(.04, .2, .04, '#8a5a34', .73, .43, -.55).box(.4, .04, .04, '#8a5a34', .55, .53, -.55)
  k.box(.1, .26, .1, '#5a7fa8', -.6, .16, .55).box(.11, .05, .11, '#d8d8d8', -.6, .31, .55)
  k.box(.36, .02, .36, '#f4f4f0', 0, .04, 0).box(.12, .06, .12, '#f2d38b', -.07, .08, -.06).box(.12, .06, .12, '#f2d38b', .08, .08, .06).box(.12, .02, .12, '#7fb069', -.07, .115, -.06).box(.12, .02, .12, '#d9534f', .08, .115, .06)
  return k.build()
}
export class Picnics {
  constructor(scene, park, ground = () => 0) { this.scene = scene; this.park = park; this.ground = ground; this.map = new Map(); this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }); this.geos = CLOTHS.map(blanket) }
  // v: [x, z, yaw, colour] or nothing to take it away.
  set(id, v, name = 'A friend') {
    const old = this.map.get(id); if (old && v && old.key === v.join()) return; if (!old && !v) return
    if (old) { this.scene.remove(old.m); this.park.benches = this.park.benches.filter(b => b.picnic !== id); this.map.delete(id) }
    if (!v) return
    // It rests on the highest bit of ground under it: the grass sits a little above the paths, and leaves pile up.
    const [x, z, yaw, c] = v, y = Math.max(...[[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => this.ground(x + a, z + b))) + .01, m = new THREE.Mesh(this.geos[Math.abs(c | 0) % CLOTHS.length], this.mat); m.position.set(x, y, z); m.rotation.y = yaw; m.receiveShadow = m.castShadow = true; this.scene.add(m)
    this.map.set(id, { m, key: v.join() })
    // Four places to sit, one on each side, facing the middle.
    for (let k = 0; k < 4; k++) { const a = yaw + k * Math.PI / 2; this.park.benches.push({ x: x + Math.sin(a) * .72, z: z + Math.cos(a) * .72, yaw: a, park: `${name}'s picnic`, picnic: id, h: y + .12 }) }
  }
}
