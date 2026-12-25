// Fishing in the river: what bites, how big it is, and the float and line you watch while you wait.
import * as THREE from 'three'

// w is how often it bites, compared with the others that can bite right now. pay is in dollars, on study breaks only.
export const FISH = [
  { k: 'minnow', n: 'Minnow', w: 30, pay: 1, cm: [4, 9], hint: 'Bites any time' },
  { k: 'perch', n: 'Perch', w: 22, pay: 1, cm: [12, 26], hint: 'Bites any time' },
  { k: 'trout', n: 'Brook trout', w: 15, pay: 2, cm: [20, 42], day: true, hint: 'Bites in daylight' },
  { k: 'carp', n: 'Maple carp', w: 9, pay: 2, cm: [30, 62], hint: 'Orange as a maple leaf' },
  { k: 'catfish', n: 'Catfish', w: 14, pay: 3, cm: [30, 75], night: true, hint: 'Only bites at night' },
  { k: 'koi', n: 'Blossom koi', w: 12, pay: 4, cm: [30, 55], sky: 'Cherry blossom shower', hint: 'Comes up during blossom showers' },
  { k: 'moon', n: 'Moonfish', w: 3, pay: 6, cm: [18, 34], night: true, hint: 'Rare, and only after dark' },
  { k: 'gold', n: 'Golden carp', w: 1.2, pay: 10, cm: [45, 80], hint: 'Very rare. Some people wait weeks' },
  { k: 'boot', n: 'Old boot', w: 5, pay: 0, cm: [26, 30], junk: true, hint: 'Somebody lost it' },
  { k: 'bottle', n: 'Message in a bottle', w: 2, pay: 0, cm: [20, 24], junk: true, hint: 'There is a note inside' },
]
export const NOTES = ['Whoever finds this: take the long way home today.', 'The fox by the river likes the third bench.', 'Drink your tea while it is still warm.', 'Five more minutes of work, then a walk. You earned it.', 'Somebody here is proud of you.', 'The fireflies come out just after dusk.', 'Leave the forest a little better than you found it.', 'Small steps still go somewhere.']

export function pickFish({ night = false, weather = '' } = {}, R = Math.random) {
  const ok = FISH.filter(f => (!f.night || night) && (!f.day || !night) && (!f.sky || f.sky === weather)), all = ok.reduce((a, f) => a + f.w, 0); let r = R() * all
  for (const f of ok) if ((r -= f.w) <= 0) return f; return ok[0]
}
// Most fish are on the small side; now and then a big one.
export const sizeOf = (f, R = Math.random) => Math.round(f.cm[0] + (f.cm[1] - f.cm[0]) * Math.pow(R(), 1.6))
// Even-odd test: is (x, z) inside a polygon given as flat [x, z, x, z, ...]?
export function inside(p, x, z) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c } return c }

// A red and white float, the line up to the rod, and rings on the water when it lands or something bites.
const SAG = 14
export class Bobber {
  constructor(scene) {
    this.root = new THREE.Group(); this.root.visible = false; scene.add(this.root)
    const red = new THREE.MeshStandardMaterial({ color: '#e8402a', roughness: .55, emissive: '#6a1206', emissiveIntensity: .6 }), white = new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: .6, emissive: '#3a3630', emissiveIntensity: .5 })
    this.float = new THREE.Group(); const top = new THREE.Mesh(new THREE.BoxGeometry(.13, .09, .13), red), low = new THREE.Mesh(new THREE.BoxGeometry(.15, .08, .15), white), pin = new THREE.Mesh(new THREE.BoxGeometry(.025, .12, .025), red)
    top.position.y = .085; low.position.y = .0; pin.position.y = .18; this.float.add(top, low, pin); this.float.scale.setScalar(1.7); this.root.add(this.float)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SAG * 3), 3))
    this.line = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#f4efe6', transparent: true, opacity: .75 })); this.line.frustumCulled = false; this.line.visible = false; scene.add(this.line)
    this.rings = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(.42, .5, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#e9f4f2', transparent: true, opacity: 0, depthWrite: false })); m.userData.t = 1; this.root.add(m); return m })
    this.y = 0; this.ring = 0
  }
  show(x, y, z) { this.root.position.set(x, y, z); this.y = y; this.root.visible = this.line.visible = true; this.ripple() }
  hide() { this.root.visible = this.line.visible = false }
  ripple() { const r = this.rings[this.ring++ % 2]; r.userData.t = 0 }
  // tip: where the rod ends, in the world. tug: 1 while a fish is pulling.
  update(dt, t, tip, tug) {
    if (!this.root.visible) return
    this.float.position.y = tug ? -.1 * Math.abs(Math.sin(t * 13)) - .04 : Math.sin(t * 2.1) * .018; this.float.rotation.z = tug ? Math.sin(t * 17) * .25 : Math.sin(t * 1.3) * .05
    for (const r of this.rings) { const u = r.userData; if (u.t >= 1) { r.material.opacity = 0; continue } u.t = Math.min(1, u.t + dt / 1.1); r.scale.setScalar(.3 + u.t * 1.6); r.material.opacity = (1 - u.t) * .55 }
    if (!tip) { this.line.visible = false; return } this.line.visible = true
    const p = this.line.geometry.attributes.position, a = this.root.position, bx = a.x, by = a.y + this.float.position.y + .12, bz = a.z, slack = tug ? .05 : .35
    for (let i = 0; i < SAG; i++) { const k = i / (SAG - 1); p.setXYZ(i, tip.x + (bx - tip.x) * k, tip.y + (by - tip.y) * k - Math.sin(k * Math.PI) * slack, tip.z + (bz - tip.z) * k) }
    p.needsUpdate = true
  }
}
