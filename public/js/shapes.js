// Small modelling kit: coloured parts merged into single meshes, so a whole car is one draw call.
import * as THREE from 'three'
import { shade } from './materials.js'

const E = new THREE.Euler(), TURN = new THREE.Matrix4(), TINT = new THREE.Color(), CUBE = new THREE.BoxGeometry(1, 1, 1), B = new THREE.Vector3(), ROUND = /Sphere|Capsule|Torus|Cylinder|Cone|Octahedron|Icosahedron|Dodecahedron|Lathe/
export class Kit {
  constructor() { this.parts = [] }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    // The town is made of blocks: anything round is swapped for a box the size of its bounds (a little smaller, as a round thing fills less).
    if (ROUND.test(geo.type)) { if (!geo.boundingBox) geo.computeBoundingBox(); const b = geo.boundingBox, k = .86; B.copy(b.min).add(b.max).multiplyScalar(.5).applyEuler(E.set(rx, ry, rz)); return this.put(CUBE, color, x + B.x, y + B.y, z + B.z, rx, ry, rz, Math.max(.01, (b.max.x - b.min.x) * k), Math.max(.01, (b.max.y - b.min.y) * k), Math.max(.01, (b.max.z - b.min.z) * k)) }
    return this.put(geo, color, x, y, z, rx, ry, rz, 1, 1, 1)
  }
  // Corners are turned, moved and written straight into plain lists. sx, sy, sz stretch it first; only boxes may do that, their sides stay square.
  put(geo, color, x, y, z, rx, ry, rz, sx, sy, sz) {
    const P = geo.attributes.position.array, N = geo.attributes.normal.array, I = geo.index?.array, n = I ? I.length : P.length / 3, p = new Float32Array(n * 3), q = new Float32Array(n * 3), m = TURN.makeRotationFromEuler(E.set(rx, ry, rz)).elements, [a, b, c, , d, e, f, , g, h, k] = m
    for (let i = 0, o = 0; i < n; i++, o += 3) { const v = (I ? I[i] : i) * 3, X = P[v] * sx, Y = P[v + 1] * sy, Z = P[v + 2] * sz, U = N[v], V = N[v + 1], W = N[v + 2]; p[o] = a * X + d * Y + g * Z + x; p[o + 1] = b * X + e * Y + h * Z + y; p[o + 2] = c * X + f * Y + k * Z + z; q[o] = a * U + d * V + g * W; q[o + 1] = b * U + e * V + h * W; q[o + 2] = c * U + f * V + k * W }
    TINT.set(color); this.parts.push({ p, q, n, r: TINT.r, g: TINT.g, b: TINT.b }); return this
  }
  box(w, h, d, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { return this.put(CUBE, color, x, y, z, rx, ry, rz, w, h, d) }
  // Box with bevelled long edges, extruded from a rounded profile.
  soft(w, h, d, r, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { return this.box(w, h, d, color, x, y, z, rx, ry, rz) }
  // Side view drawn as [z, y] points, given a width. Front of the vehicle is -z.
  side(pts, w, color, x = 0, bevel = .07) {
    const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y))), g = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 }); g.translate(0, 0, -w / 2 + bevel); g.rotateY(Math.PI / 2); return this.add(g, color, x, 0, 0)
  }
  cyl(r1, r2, h, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const w = Math.max(.012, Math.max(r1, r2) * 1.7); return this.box(w, h, w, color, x, y, z, rx, ry, rz) }
  // Small balls, such as eyes and buttons, need fewer sides to look round.
  ball(r, color, x = 0, y = 0, z = 0, sy = 1) { const w = r * 1.72; return this.box(w, w * sy, w, color, x, y, z) }
  // Puts parts together into one shape, with a pause after every few thousand corners for whoever wants to do something in between.
  *join(parts = this.parts) {
    let n = 0; for (const o of parts) n += o.n; const p = new Float32Array(n * 3), q = new Float32Array(n * 3), c = new Float32Array(n * 3); let at = 0, rest = 15e3
    for (const o of parts) { p.set(o.p, at); q.set(o.q, at); for (const e = at + o.n * 3; at < e; at += 3) { c[at] = o.r; c[at + 1] = o.g; c[at + 2] = o.b } if (at > rest) { rest = at + 15e3; yield } }
    const g = new THREE.BufferGeometry(); for (const [k, v] of [['position', p], ['normal', q], ['color', c]]) g.setAttribute(k, new THREE.BufferAttribute(v, 3)); g.computeBoundingSphere(); return g
  }
  build(parts) { const w = this.join(parts); for (;;) { const { done, value } = w.next(); if (done) return value } }
  // The same in a few pieces of at least n corners each, for big things that should not go to the graphics card in one go.
  *split(n) { let l = [], c = 0; for (const o of this.parts) { l.push(o); if ((c += o.n) >= n) { yield l; l = []; c = 0 } } if (l.length) yield l }
}
export function sedan(paint = '#ffffff', taxi = false) {
  const k = new Kit()
  k.side([[-2.25, .32], [-2.3, .62], [-2.12, .82], [-1.05, .96], [-.35, 1.0], [1.35, 1.0], [2.15, .96], [2.3, .7], [2.26, .34]], 1.82, paint)
  k.side([[-1.02, .93], [-.3, 1.42], [.95, 1.46], [1.72, .96]], 1.62, '#14181d', 0, .1)
  k.side([[-.36, 1.4], [-.2, 1.47], [.9, 1.5], [1.05, 1.42]], 1.5, paint, 0, .05)
  for (const x of [-.78, .78]) k.box(.05, .5, .07, paint, x, 1.2, .3)
  k.box(1.86, .14, .14, '#26262a', 0, .42, -2.27); k.box(1.86, .14, .14, '#26262a', 0, .42, 2.25); k.box(.9, .16, .05, '#111', 0, .64, -2.31)
  for (const x of [-1, 1]) for (const z of [-1.4, 1.38]) k.cyl(.41, .41, .1, '#0c0c0e', x * .87, .36, z, 0, 0, Math.PI / 2, 14)
  for (const x of [-1, 1]) k.box(.2, .13, .1, paint, x * 1.0, 1.0, -.72)
  if (taxi) { k.box(.72, .2, .26, '#1c1c1e', 0, 1.6, .25); for (let i = 0; i < 12; i++) for (const x of [-.925, .925]) k.box(.012, .09, .12, i % 2 ? '#111' : '#eee', x, .74, -1.2 + i * .22) }
  return k.build()
}
export const sedanLights = () => { const k = new Kit(); for (const x of [-.68, .68]) { k.box(.36, .13, .06, '#fff3d6', x, .7, -2.27); k.box(.38, .12, .06, '#ff2a1a', x, .8, 2.27) } return k.build() }
export function van(paint = '#ffffff') {
  const k = new Kit(); k.side([[-2.7, .4], [-2.72, .95], [-2.2, 1.2], [-1.55, 2.0], [-1.1, 2.32], [2.6, 2.36], [2.7, 2.2], [2.7, .4]], 2.0, paint); k.side([[-2.12, 1.24], [-1.55, 1.95], [-1.0, 1.95], [-1.0, 1.24]], 2.04, '#14181d', 0, .03); k.box(2.0, .16, .16, '#26262a', 0, .5, -2.7); k.box(1.7, 1.5, .03, '#d8d8d8', 0, 1.4, 2.71)
  for (const x of [-1, 1]) for (const z of [-1.75, 1.7]) k.cyl(.44, .44, .12, '#0c0c0e', x * .97, .4, z, 0, 0, Math.PI / 2, 14); return k.build()
}
export const vanLights = () => { const k = new Kit(); for (const x of [-.75, .75]) { k.box(.34, .18, .06, '#fff3d6', x, .82, -2.74); k.box(.16, .4, .06, '#ff2a1a', x * 1.18, 1.1, 2.72) } return k.build() }
export function snowman() { const k = new Kit(), L = ['#e0a531', '#c9701f', '#9a441c', '#f0bf45', '#b85a24']; let r = 11; const R = () => { r = (r * 16807) % 2147483647; return r / 2147483647 }; k.box(1.5, .45, 1.5, L[0], 0, .22, 0).box(1.1, .4, 1.1, L[1], 0, .62, 0).box(.7, .3, .7, L[3], 0, .95, 0); for (let i = 0; i < 14; i++) { const a = R() * 6.28, d = .45 + R() * .4; k.box(.3, .2, .3, L[(R() * 5) | 0], Math.cos(a) * d, .2 + R() * .55, Math.sin(a) * d) } k.box(.36, .3, .36, '#e8762c', .1, 1.25, 0).box(.06, .12, .06, '#4d6b2a', .1, 1.45, 0); return k.build() }

// A person is one mesh and one draw call. The limbs are bones, each part hangs on exactly one, and they swing at the hip and shoulder.
const JOINTS = [[0, 0, 0], [-.12, .8, 0], [.12, .8, 0], [-.31, 1.36, 0], [.31, 1.36, 0], [0, 0, 0]], REST = JOINTS.map(j => new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2])), BODIES = new Map(), HERE = new THREE.Matrix4(), REACH = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 1.7)
function figure(coat, scarf, deco = 0) {
  const key = coat + scarf + deco; if (BODIES.has(key)) return BODIES.get(key); const parts = JOINTS.map(() => new Kit()), [k, l, r, al, ar, h] = parts
  k.box(.5, .66, .3, coat, 0, 1.1, 0).box(.52, .08, .32, '#2a2622', 0, .84, 0).box(.54, .12, .34, scarf, 0, 1.44, 0).box(.12, .3, .05, scarf, .12, 1.24, -.18).box(.38, .44, .16, '#33363d', 0, 1.13, .23).box(.3, .1, .05, '#4a4e57', 0, 1.25, .32)
  h.box(.38, .38, .38, '#d9a27e', 0, 1.67, 0).box(.06, .06, .03, '#cf8a68', 0, 1.63, -.2); const ring = (cs, y = 1.9) => { h.box(.4, .07, .4, '#4a3323', 0, 1.88, 0); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; h.box(.11, .09, .11, cs[i % cs.length], Math.sin(a) * .2, y + (i % 2) * .03, Math.cos(a) * .2) } }
  if (deco === 1) ring(['#e0a531', '#c9701f', '#9a441c', '#f0bf45', '#b85a24'])
  else if (deco === 2) ring(['#f2a7c0', '#fbe1ea', '#e889a8', '#fbe1ea', '#6f9a4a'])
  else if (deco === 3) h.box(.72, .05, .72, '#8a6a3c', 0, 1.88, 0).box(.42, .22, .42, '#9c7a46', 0, 2.0, 0).box(.43, .06, .43, scarf, 0, 1.93, 0)
  else if (deco === 4) h.box(.4, .08, .4, '#c96a2b', 0, 1.89, 0).box(.12, .16, .06, '#c96a2b', -.13, 2.0, 0).box(.12, .16, .06, '#c96a2b', .13, 2.0, 0).box(.06, .08, .02, '#f3e4d0', -.13, 1.99, -.035).box(.06, .08, .02, '#f3e4d0', .13, 1.99, -.035)
  else if (deco === 5) { h.box(.52, .14, .52, '#c8382c', 0, 1.92, 0).box(.32, .1, .32, '#c8382c', 0, 2.03, 0); for (const [x, z] of [[-.16, -.2], [.12, -.22], [.22, .05], [-.2, .12], [0, .21]]) h.box(.08, .05, .05, '#f6efe4', x, 1.95, z); h.box(.06, .04, .06, '#f6efe4', .05, 2.08, -.03) }
  else h.box(.42, .16, .42, coat, 0, 1.9, 0).box(.43, .06, .43, scarf, 0, 1.82, 0).box(.13, .13, .13, scarf, 0, 2.03, 0); for (const x of [-.085, .085]) h.box(.065, .065, .02, '#1a1514', x, 1.69, -.19).box(.065, .025, .02, '#f2ede6', x - Math.sign(x) * .0, 1.735, -.19)
  for (const [q, [x, y]] of [[l, JOINTS[1]], [r, JOINTS[2]]]) q.box(.2, .62, .22, '#2c3340', x, y - .34, 0).box(.22, .16, .3, '#4a3323', x, y - .72, -.04); for (const [q, [x, y]] of [[al, JOINTS[3]], [ar, JOINTS[4]]]) q.box(.16, .52, .18, coat, x + Math.sign(x) * .025, y - .25, 0).box(.17, .12, .19, scarf, x + Math.sign(x) * .025, y - .55, 0)
  const g = new Kit().build(parts.flatMap(p => p.parts)), n = g.attributes.position.count, bone = new Uint8Array(n * 4), hold = new Uint8Array(n * 4); let at = 0; parts.forEach((p, b) => { for (const q of p.parts) for (let e = at + q.n; at < e; at++) { bone[at * 4] = b; hold[at * 4] = 255 } })
  g.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(hold, 4, true)); g.boundingSphere = REACH; BODIES.set(key, g); return g
}
export function person(coat, scarf = '#efe9dd', mat = person.mat, deco = 0) {
  const m = new THREE.SkinnedMesh(figure(coat, scarf, deco), mat), bones = JOINTS.map(j => { const b = new THREE.Bone(); b.position.set(...j); m.add(b); return b }); m.castShadow = true; m.boundingSphere = REACH
  m.bind(new THREE.Skeleton(bones, REST), HERE); const [, l, r, al, ar, head] = bones; m.userData = { l, r, al, ar, head }; m.customDepthMaterial = shade(m); return m
}
// An umbrella, upright, with the hand at the origin. Blocky: a stepped canopy with dark tips at the corners.
export const umbrella = (color, kit = new Kit()) => { const k = kit.box(.03, .12, .03, '#3a2c24', 0, -.05, 0).box(.09, .03, .03, '#3a2c24', .03, -.11, 0).cyl(.013, .013, 1.3, '#3a2c24', 0, .6, 0)
  k.box(1.16, .07, 1.16, color, 0, 1.24, 0).box(.86, .1, .86, color, 0, 1.32, 0).box(.54, .1, .54, color, 0, 1.41, 0).box(.2, .08, .2, color, 0, 1.49, 0).box(.04, .1, .04, '#3a2c24', 0, 1.56, 0)
  for (const x of [-.56, .56]) for (const z of [-.56, .56]) k.box(.06, .06, .06, '#2a2420', x, 1.19, z); return k.build() }
export const UMBRELLAS = ['#d9473a', '#e8b23a', '#4f9a86', '#4a72b0', '#a05a92', '#f1e9da', '#e0763a']
// A kite: a stepped diamond in two colours with a cross of sticks and a tail of bows. Faces +z, nose up, about a metre across.
export const KITES = [['#d9473a', '#f4d35e'], ['#3f7fbf', '#f1e9da'], ['#e8b23a', '#c8553a'], ['#4f9a86', '#f4efe4'], ['#a05a92', '#f4d35e'], ['#e0763a', '#3f7fbf']]
export const kite = ([a, b], kit = new Kit()) => {
  const rows = [.16, .4, .64, .86, 1, .82, .62, .42, .22]; rows.forEach((w, i) => { const y = .62 - i * .13; kit.box(w / 2, .13, .03, i < 4 ? a : b, -w / 4, y, 0).box(w / 2, .13, .03, i < 4 ? b : a, w / 4, y, 0) })
  kit.box(.03, 1.2, .04, '#5a3a28', 0, .05, .02).box(1, .03, .04, '#5a3a28', 0, .1, .02); for (let i = 0; i < 6; i++) { const y = -.55 - i * .26, x = (i % 2 ? .05 : -.05); kit.box(.015, .26, .015, '#f4efe6', x * .5, y + .13, 0).box(.16, .07, .03, i % 2 ? a : b, x, y, 0) } return kit.build() }
// What people carry in their right hand.
export const HELD = {
  shovel: () => new Kit().cyl(.018, .018, 1.35, '#b08a5c', 0, -.5, -.55, 1.15).box(.5, .05, .06, '#6b6b6b', 0, -.86, -1.22, .1).box(.04, .04, .14, '#6b6b6b', -.21, -.88, -1.27, .1).box(.04, .04, .14, '#6b6b6b', -.07, -.88, -1.27, .1).box(.04, .04, .14, '#6b6b6b', .07, -.88, -1.27, .1).box(.04, .04, .14, '#6b6b6b', .21, -.88, -1.27, .1).build(),
  jar: () => new Kit().box(.14, .17, .14, '#cfe3e6', 0, -.56, -.1).box(.152, .035, .152, '#8a5a34', 0, -.458, -.1).box(.146, .02, .146, '#b3cfd4', 0, -.5, -.1).box(.03, .03, .006, '#d8ef7a', -.03, -.59, -.172).box(.03, .03, .006, '#d8ef7a', .035, -.545, -.172).box(.03, .03, .006, '#d8ef7a', .01, -.615, -.172).build(),
  cup: () => new Kit().cyl(.05, .04, .13, '#f1efe9', 0, -.54, -.1).cyl(.052, .046, .05, '#a8452f', 0, -.54, -.1).cyl(.052, .052, .015, '#2b2622', 0, -.47, -.1).build(),
  bag: () => new Kit().box(.3, .34, .2, '#b58a5c', 0, -.82, 0).box(.2, .1, .03, '#8a6642', 0, -.61, 0).ball(.07, '#6b9450', .06, -.62, .03).cyl(.03, .035, .22, '#dba869', -.07, -.62, 0, .2).build(),
  laptop: () => new Kit().box(.34, .022, .24, '#3a3d42', 0, -.56, -.16).box(.34, .22, .016, '#3a3d42', 0, -.45, -.28, -.35).box(.31, .19, .006, '#9fc3e8', 0, -.45, -.27, -.35).build(),
  // The laptop is never carried: it sits open in front of you, on the table or your lap, while you are seated.
  desk: () => new Kit().box(.36, .022, .25, '#3a3d42', 0, .3, -.44).box(.36, .23, .016, '#3a3d42', 0, .41, -.57, .25).box(.33, .2, .006, '#9fc3e8', 0, .41, -.56, .25).build(),
  // Pets: small, blocky, facing forward (-z), standing on y = 0.
  cat: () => new Kit().box(.2, .18, .4, '#e0913f', 0, .22, 0).box(.22, .2, .2, '#e0913f', 0, .38, -.26).box(.06, .07, .04, '#e0913f', -.07, .51, -.27).box(.06, .07, .04, '#e0913f', .07, .51, -.27).box(.1, .06, .02, '#f6e2c4', 0, .34, -.365).box(.04, .04, .01, '#2a2420', -.05, .41, -.362).box(.04, .04, .01, '#2a2420', .05, .41, -.362)
    .box(.05, .13, .05, '#c4762e', -.07, .065, -.13).box(.05, .13, .05, '#c4762e', .07, .065, -.13).box(.05, .13, .05, '#c4762e', -.07, .065, .14).box(.05, .13, .05, '#c4762e', .07, .065, .14).box(.04, .3, .04, '#e0913f', 0, .38, .24, .5).build(),
  fox: () => new Kit().box(.22, .2, .46, '#d9662a', 0, .25, 0).box(.16, .12, .2, '#f4ece0', 0, .2, -.14).box(.24, .2, .2, '#d9662a', 0, .4, -.3).box(.1, .08, .12, '#f4ece0', 0, .35, -.44).box(.04, .04, .03, '#1d1a18', 0, .37, -.5).box(.07, .1, .04, '#d9662a', -.08, .54, -.3).box(.07, .1, .04, '#d9662a', .08, .54, -.3).box(.035, .035, .01, '#1d1a18', -.06, .44, -.402).box(.035, .035, .01, '#1d1a18', .06, .44, -.402)
    .box(.06, .15, .06, '#2a1d17', -.08, .075, -.15).box(.06, .15, .06, '#2a1d17', .08, .075, -.15).box(.06, .15, .06, '#2a1d17', -.08, .075, .16).box(.06, .15, .06, '#2a1d17', .08, .075, .16).box(.14, .14, .32, '#d9662a', 0, .3, .36, .45).box(.1, .1, .08, '#f4ece0', 0, .42, .5, .45).build(),
  bunny: () => new Kit().box(.22, .2, .3, '#efe8dc', 0, .14, 0).box(.18, .17, .17, '#efe8dc', 0, .28, -.17).box(.05, .2, .04, '#efe8dc', -.05, .46, -.15).box(.05, .2, .04, '#efe8dc', .05, .46, -.15).box(.03, .14, .01, '#f2b8c6', -.05, .46, -.172).box(.03, .14, .01, '#f2b8c6', .05, .46, -.172).box(.035, .035, .01, '#2a2420', -.05, .31, -.257).box(.035, .035, .01, '#2a2420', .05, .31, -.257).box(.03, .025, .01, '#e58a9c', 0, .27, -.257).box(.09, .09, .07, '#ffffff', 0, .18, .17).build(),
  dog: () => new Kit().box(.24, .2, .44, '#b7793f', 0, .25, 0).box(.18, .14, .12, '#f4ece0', 0, .22, -.2).box(.24, .22, .22, '#b7793f', 0, .43, -.3).box(.12, .1, .13, '#f4ece0', 0, .37, -.46).box(.05, .04, .02, '#1d1a18', 0, .41, -.53).box(.05, .17, .1, '#7a4a24', -.145, .4, -.29).box(.05, .17, .1, '#7a4a24', .145, .4, -.29).box(.035, .035, .01, '#1d1a18', -.06, .47, -.412).box(.035, .035, .01, '#1d1a18', .06, .47, -.412)
    .box(.06, .16, .06, '#b7793f', -.08, .08, -.15).box(.06, .16, .06, '#f4ece0', .08, .08, -.15).box(.06, .16, .06, '#b7793f', -.08, .08, .16).box(.06, .16, .06, '#b7793f', .08, .08, .16).box(.04, .2, .04, '#f4ece0', 0, .42, .25, -.6).build(),
  hedgehog: () => { const k = new Kit().box(.26, .15, .32, '#8a6a4a', 0, .11, 0).box(.24, .09, .28, '#5a4230', 0, .21, .03).box(.14, .11, .12, '#e6c9a0', 0, .11, -.2).box(.045, .04, .03, '#1d1a18', 0, .11, -.275).box(.03, .03, .01, '#1d1a18', -.04, .15, -.262).box(.03, .03, .01, '#1d1a18', .04, .15, -.262)
    for (let i = 0; i < 12; i++) { const x = ((i % 4) - 1.5) * .06, z = (Math.floor(i / 4) - 1) * .09 + .04; k.box(.035, .07, .035, i % 2 ? '#3e2c1f' : '#6b5038', x, .27 + (i % 3) * .01, z, -.4) } return k.box(.05, .04, .06, '#c9a77a', -.08, .02, -.1).box(.05, .04, .06, '#c9a77a', .08, .02, -.1).build() },
  owl: () => new Kit().box(.22, .28, .2, '#8a6a48', 0, .22, 0).box(.16, .2, .02, '#e6d3b0', 0, .2, -.105).box(.24, .18, .2, '#8a6a48', 0, .44, -.01).box(.08, .08, .01, '#f4ece0', -.055, .45, -.112).box(.08, .08, .01, '#f4ece0', .055, .45, -.112).box(.045, .045, .01, '#f2b134', -.055, .45, -.118).box(.045, .045, .01, '#f2b134', .055, .45, -.118).box(.02, .02, .01, '#1d1a18', -.055, .45, -.124).box(.02, .02, .01, '#1d1a18', .055, .45, -.124)
    .box(.03, .05, .03, '#e0a030', 0, .4, -.125).box(.04, .07, .04, '#6b4f34', -.09, .56, -.01).box(.04, .07, .04, '#6b4f34', .09, .56, -.01).box(.04, .22, .16, '#6b4f34', -.13, .22, .01).box(.04, .22, .16, '#6b4f34', .13, .22, .01).box(.04, .03, .07, '#e0a030', -.05, .07, -.05).box(.04, .03, .07, '#e0a030', .05, .07, -.05).build(),
  redpanda: () => { const k = new Kit().box(.22, .18, .42, '#c4532a', 0, .23, 0).box(.24, .2, .2, '#c4532a', 0, .39, -.28).box(.18, .07, .02, '#f4ece0', 0, .36, -.385).box(.05, .04, .01, '#f4ece0', -.06, .45, -.382).box(.05, .04, .01, '#f4ece0', .06, .45, -.382).box(.035, .035, .01, '#1d1a18', -.06, .41, -.392).box(.035, .035, .01, '#1d1a18', .06, .41, -.392).box(.04, .03, .02, '#1d1a18', 0, .37, -.398)
    .box(.08, .08, .04, '#f4ece0', -.09, .52, -.28).box(.08, .08, .04, '#f4ece0', .09, .52, -.28).box(.24, .06, .44, '#7a2e16', 0, .13, 0); for (const [x, z] of [[-.08, -.15], [.08, -.15], [-.08, .16], [.08, .16]]) k.box(.06, .14, .06, '#2a1d17', x, .07, z)
    for (let i = 0; i < 5; i++) k.box(.13 - i * .01, .13 - i * .01, .08, i % 2 ? '#7a2e16' : '#d9733e', 0, .28 - i * .03, .26 + i * .075); return k.build() },
  // A fishing rod, held out over the water. Its tip is at (0, -1.55, -1.9) in the hand's space.
  rod: () => new Kit().cyl(.026, .026, .34, '#3b2a20', 0, -.636, -.191, 1.079).box(.07, .07, .07, '#9a9a9a', 0, -.7, -.3).cyl(.017, .017, 1, '#8a5a34', 0, -.89, -.67, 1.079).cyl(.011, .011, .82, '#a8743f', 0, -1.36, -1.53, 1.079).build(),
  // A toasting stick held out over a fire. The marshmallow on its end is drawn apart, so it can brown.
  // A kite string on a spool. The kite itself flies apart, on the string.
  kite: () => new Kit().box(.16, .08, .08, '#c9a24a', 0, -.6, -.04).box(.18, .03, .1, '#8a5a34', 0, -.6, -.04).build(),
  stick: () => new Kit().cyl(.014, .014, 1.05, '#8a5a34', 0, -.95, 0).box(.03, .05, .03, '#5f3d22', .02, -.62, 0).build(),
  // An acoustic guitar, lying across the lap: the body on the right, the neck reaching left. Its face looks out, towards -z.
  guitar: () => new Kit().box(.3, .36, .1, '#c98a4a', .17, 0, 0).box(.22, .27, .1, '#c98a4a', -.02, 0, 0).box(.31, .37, .02, '#7a4a26', .17, 0, .055).box(.23, .28, .02, '#7a4a26', -.02, 0, .055)
    .box(.09, .09, .012, '#2b1a10', .05, 0, -.054).box(.035, .13, .016, '#3a2418', .23, 0, -.056).box(.46, .06, .05, '#7a4e2e', -.35, 0, -.005).box(.46, .052, .014, '#2b1d14', -.35, 0, -.035)
    .box(.12, .08, .04, '#5f3d22', -.63, 0, -.004).box(.025, .025, .03, '#d8c39a', -.6, .05, 0).box(.025, .025, .03, '#d8c39a', -.66, .05, 0).box(.025, .025, .03, '#d8c39a', -.6, -.05, 0).box(.025, .025, .03, '#d8c39a', -.66, -.05, 0)
    .box(.8, .006, .006, '#efe6d0', -.2, .013, -.046).box(.8, .006, .006, '#efe6d0', -.2, -.013, -.046).build(),
  book: () => new Kit().box(.2, .28, .04, '#8c3f2c', 0, -.56, -.1, -.9).box(.18, .26, .03, '#efe6d3', 0, -.545, -.115, -.9).build(),
}
// One mesh per pedestrian for the crowd; the legs swing in the vertex shader.
export function walker() { const k = new Kit(); k.box(.42, .62, .3, '#fff', 0, 1.1, 0).box(.42, .28, .32, '#fff', 0, .83, 0).box(.32, .32, .32, '#cf9c7a', 0, 1.6, 0).box(.35, .14, .35, '#fff', 0, 1.8, 0).box(.44, .1, .33, '#ddd', 0, 1.43, 0).box(.3, .38, .14, '#3a3530', 0, 1.12, .21); for (const x of [-.1, .1]) k.box(.17, .76, .18, '#2b2d35', x, .38, 0); for (const x of [-.3, .3]) k.box(.13, .55, .15, '#fff', x, 1.08, 0); return k.build() }
export const LEAVES = [['#e0a531', '#f0bf45', '#c9861f', '#f7d36a'], ['#b85a24', '#9a441c', '#d07a2e', '#7d3a1a'], ['#f2a6c4', '#f8c3d8', '#e88db2', '#fbe0ea']]
// kind 0 golden maple, 1 rust maple, 2 cherry blossom. lod 3 near, 2 middle, 1 far. Leaves sit on whole metres, so each cube gets its own shade.
export function voxelTree(kind, lod = 3) {
  const k = new Kit(), L = LEAVES[kind], wood = kind === 2 ? '#4e3328' : '#5f4330'; let s = kind * 977 + 13; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  k.box(.5, kind === 2 ? 3.4 : 4, .5, wood, 0, kind === 2 ? 1.7 : 2, 0); const y0 = kind === 2 ? 3 : 3.5
  if (lod === 1) return k.box(5, 2, 5, L[0], 0, y0 + 1, 0).box(3, 1, 3, L[1], 0, y0 + 2.5, 0).build()
  k.box(5, 2, 5, L[0], 0, y0 + 1, 0).box(3, 1, 3, L[1], 0, y0 + 2.5, 0).box(1, 1, 1, L[3], 0, y0 + 3.5, 0)
  if (lod > 2) for (const [x, z] of [[3, 0], [-3, 0], [0, 3], [0, -3], [2, 2], [-2, -2], [2, -2], [-2, 2]]) if (R() < .55) k.box(1, 1, 1, L[(R() * 4) | 0], x, y0 + (R() < .5 ? .5 : 1.5), z)
  if (lod > 2) { k.box(.3, .3, 1.4, wood, 0, y0 - .3, .9).box(1.2, .3, .3, wood, -.8, y0 - .5, 0); for (let i = 0; i < 6; i++) k.box(1, 1, 1, L[(R() * 4) | 0], ((R() * 5) | 0) - 2, y0 - .5, ((R() * 5) | 0) - 2) }
  return k.build()
}
