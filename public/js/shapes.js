// Small modelling kit: coloured parts merged into single meshes, so a whole car is one draw call.
import * as THREE from 'three'
import { shade } from './materials.js'

const E = new THREE.Euler(), TURN = new THREE.Matrix4(), TINT = new THREE.Color(), CUBE = new THREE.BoxGeometry(1, 1, 1)
export class Kit {
  constructor() { this.parts = [] }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { return this.put(geo, color, x, y, z, rx, ry, rz, 1, 1, 1) }
  // Corners are turned, moved and written straight into plain lists. sx, sy, sz stretch it first; only boxes may do that, their sides stay square.
  put(geo, color, x, y, z, rx, ry, rz, sx, sy, sz) {
    const P = geo.attributes.position.array, N = geo.attributes.normal.array, I = geo.index?.array, n = I ? I.length : P.length / 3, p = new Float32Array(n * 3), q = new Float32Array(n * 3), m = TURN.makeRotationFromEuler(E.set(rx, ry, rz)).elements, [a, b, c, , d, e, f, , g, h, k] = m
    for (let i = 0, o = 0; i < n; i++, o += 3) { const v = (I ? I[i] : i) * 3, X = P[v] * sx, Y = P[v + 1] * sy, Z = P[v + 2] * sz, U = N[v], V = N[v + 1], W = N[v + 2]; p[o] = a * X + d * Y + g * Z + x; p[o + 1] = b * X + e * Y + h * Z + y; p[o + 2] = c * X + f * Y + k * Z + z; q[o] = a * U + d * V + g * W; q[o + 1] = b * U + e * V + h * W; q[o + 2] = c * U + f * V + k * W }
    TINT.set(color); this.parts.push({ p, q, n, r: TINT.r, g: TINT.g, b: TINT.b }); return this
  }
  box(w, h, d, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { return this.put(CUBE, color, x, y, z, rx, ry, rz, w, h, d) }
  // Box with bevelled long edges, extruded from a rounded profile.
  soft(w, h, d, r, color, x, y, z, rx, ry, rz) {
    const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -h / 2); s.lineTo(a, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -b); s.lineTo(w / 2, b); s.quadraticCurveTo(w / 2, h / 2, a, h / 2); s.lineTo(-a, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, b); s.lineTo(-w / 2, -b); s.quadraticCurveTo(-w / 2, -h / 2, -a, -h / 2)
    const e = Math.min(r * .6, d * .2), g = new THREE.ExtrudeGeometry(s, { depth: d - e * 2, bevelEnabled: true, bevelThickness: e, bevelSize: 0, bevelOffset: 0, bevelSegments: 1, curveSegments: 3 }); g.translate(0, 0, -d / 2 + e); return this.add(g, color, x, y, z, rx, ry, rz)
  }
  // Side view drawn as [z, y] points, given a width. Front of the vehicle is -z.
  side(pts, w, color, x = 0, bevel = .07) {
    const s = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(-z, y))), g = new THREE.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 }); g.translate(0, 0, -w / 2 + bevel); g.rotateY(Math.PI / 2); return this.add(g, color, x, 0, 0)
  }
  cyl(r1, r2, h, color, x, y, z, rx, ry, rz, n = 12) { return this.add(new THREE.CylinderGeometry(r1, r2, h, n), color, x, y, z, rx, ry, rz) }
  // Small balls, such as eyes and buttons, need fewer sides to look round.
  ball(r, color, x, y, z, sy = 1) { const g = new THREE.SphereGeometry(r, ...(r < .03 ? [6, 5] : r < .1 ? [10, 7] : [14, 10])); g.scale(1, sy, 1); return this.add(g, color, x, y, z) }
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
export function snowman() { const k = new Kit(); k.ball(.52, '#f2f5fa', 0, .42, 0, .92); k.ball(.38, '#f4f7fb', 0, 1.08, 0, .95); k.ball(.27, '#f6f8fc', 0, 1.6, 0); k.cyl(0, .045, .3, '#e8762c', 0, 1.6, -.38, -Math.PI / 2, 0, 0, 7); for (const x of [-.1, .1]) k.ball(.035, '#15151a', x, 1.69, -.235); for (let i = 0; i < 3; i++) k.ball(.04, '#15151a', 0, .95 + i * .13, -.36 + Math.abs(i - 1) * .015); k.cyl(.28, .29, .1, '#b5452e', 0, 1.36, 0, 0, 0, 0, 14); k.box(.12, .42, .06, '#b5452e', .14, 1.14, -.34, .1); k.cyl(.3, .3, .03, '#1d1c20', 0, 1.8, 0, .06, 0, .08); k.cyl(.19, .2, .3, '#1d1c20', -.01, 1.95, 0, .06, 0, .08); for (const s of [-1, 1]) k.cyl(.02, .03, .72, '#5b3d28', s * .6, 1.22, 0, 0, 0, -s * 1.1, 5); return k.build() }

// A person is one mesh and one draw call. The limbs are bones, each part hangs on exactly one, and they swing at the hip and shoulder.
const JOINTS = [[0, 0, 0], [-.12, .8, 0], [.12, .8, 0], [-.31, 1.36, 0], [.31, 1.36, 0], [0, 0, 0]], REST = JOINTS.map(j => new THREE.Matrix4().makeTranslation(-j[0], -j[1], -j[2])), BODIES = new Map(), HERE = new THREE.Matrix4(), REACH = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 1.7)
function figure(coat, scarf) {
  const key = coat + scarf; if (BODIES.has(key)) return BODIES.get(key); const parts = JOINTS.map(() => new Kit()), [k, l, r, al, ar, h] = parts
  k.add(new THREE.CapsuleGeometry(.25, .36, 5, 14), coat, 0, 1.08, 0); for (let i = 0; i < 4; i++) k.add(new THREE.TorusGeometry(.252, .02, 5, 16), coat, 0, .86 + i * .13, 0, Math.PI / 2); k.add(new THREE.TorusGeometry(.15, .065, 7, 14), scarf, 0, 1.46, 0, Math.PI / 2); k.box(.11, .36, .05, scarf, .1, 1.26, -.26, .08); k.soft(.32, .4, .16, .06, '#33363d', 0, 1.15, .28)
  h.ball(.165, '#d9a27e', 0, 1.66, 0).ball(.18, coat, 0, 1.73, .015, .82).add(new THREE.TorusGeometry(.17, .035, 6, 16), scarf, 0, 1.7, 0, Math.PI / 2 - .1).ball(.065, scarf, 0, 1.92, .02).ball(.026, '#cf8a68', 0, 1.62, -.17); for (const x of [-.06, .06]) h.ball(.02, '#1a1514', x, 1.655, -.155)
  for (const [q, [x, y]] of [[l, JOINTS[1]], [r, JOINTS[2]]]) q.cyl(.095, .08, .62, '#2c3340', x, y - .34, 0).soft(.17, .15, .32, .05, '#4a3323', x, y - .72, -.05); for (const [q, [x, y]] of [[al, JOINTS[3]], [ar, JOINTS[4]]]) q.cyl(.085, .075, .5, coat, x, y - .25, 0).ball(.08, scarf, x, y - .54, 0)
  const g = new Kit().build(parts.flatMap(p => p.parts)), n = g.attributes.position.count, bone = new Uint8Array(n * 4), hold = new Uint8Array(n * 4); let at = 0; parts.forEach((p, b) => { for (const q of p.parts) for (let e = at + q.n; at < e; at++) { bone[at * 4] = b; hold[at * 4] = 255 } })
  g.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(hold, 4, true)); g.boundingSphere = REACH; BODIES.set(key, g); return g
}
export function person(coat, scarf = '#efe9dd', mat = person.mat) {
  const m = new THREE.SkinnedMesh(figure(coat, scarf), mat), bones = JOINTS.map(j => { const b = new THREE.Bone(); b.position.set(...j); m.add(b); return b }); m.castShadow = true; m.boundingSphere = REACH
  m.bind(new THREE.Skeleton(bones, REST), HERE); const [, l, r, al, ar, head] = bones; m.userData = { l, r, al, ar, head }; m.customDepthMaterial = shade(m); return m
}
// What people carry in their right hand.
export const HELD = {
  shovel: () => new Kit().cyl(.018, .018, 1.25, '#b08a5c', 0, -.5, -.5, 1.15).box(.42, .04, .36, '#4f86c6', 0, -.82, -1.18, .1).box(.42, .1, .03, '#4f86c6', 0, -.79, -1.0, .1).build(),
  cup: () => new Kit().cyl(.05, .04, .13, '#f1efe9', 0, -.54, -.1).cyl(.052, .046, .05, '#a8452f', 0, -.54, -.1).cyl(.052, .052, .015, '#2b2622', 0, -.47, -.1).build(),
  bag: () => new Kit().box(.3, .34, .2, '#b58a5c', 0, -.82, 0).box(.2, .1, .03, '#8a6642', 0, -.61, 0).ball(.07, '#6b9450', .06, -.62, .03).cyl(.03, .035, .22, '#dba869', -.07, -.62, 0, .2).build(),
  laptop: () => new Kit().box(.34, .022, .24, '#3a3d42', 0, -.56, -.16).box(.34, .22, .016, '#3a3d42', 0, -.45, -.28, -.35).box(.31, .19, .006, '#9fc3e8', 0, -.45, -.27, -.35).build(),
  book: () => new Kit().box(.2, .28, .04, '#8c3f2c', 0, -.56, -.1, -.9).box(.18, .26, .03, '#efe6d3', 0, -.545, -.115, -.9).build(),
}
// One mesh per pedestrian for the crowd; the legs swing in the vertex shader.
export function walker() { const k = new Kit(); k.add(new THREE.CapsuleGeometry(.23, .42, 2, 7), '#fff', 0, 1.1, 0); k.cyl(.27, .32, .4, '#fff', 0, .86, 0, 0, 0, 0, 9); k.add(new THREE.SphereGeometry(.15, 7, 5), '#cf9c7a', 0, 1.62, 0); k.add(new THREE.SphereGeometry(.165, 7, 4, 0, 6.3, 0, 1.6), '#fff', 0, 1.66, 0); k.add(new THREE.TorusGeometry(.14, .05, 4, 8), '#ddd', 0, 1.44, 0, Math.PI / 2); for (const x of [-.1, .1]) k.cyl(.085, .07, .76, '#2b2d35', x, .38, 0, 0, 0, 0, 6); for (const x of [-.29, .29]) k.cyl(.07, .06, .55, '#fff', x, 1.08, 0, 0, 0, 0, 6); return k.build() }
// keep: how many levels of branches to draw. They all grow either way, so a tree with fewer is the same tree.
export function bareTree(seed, keep = 4) {
  const k = new Kit(); let s = seed * 9301 + 7; const R = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 }, q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
  const grow = (p, dir, len, r, d) => { const e = p.clone().addScaledVector(dir, len), g = new THREE.CylinderGeometry(r * .62, r, len, d > 1 ? 3 : 5, 1, true); g.applyQuaternion(q.setFromUnitVectors(up, dir)); const m = p.clone().lerp(e, .5); if (d < keep) k.add(g, '#6d5848', m.x, m.y, m.z); if (d < 3) { const n = d ? 3 : 4; for (let i = 0; i < n; i++) { const a = R() * 6.283, t = .35 + R() * .5; grow(e, dir.clone().multiplyScalar(1.1).add(new THREE.Vector3(Math.cos(a) * t, .2 + R() * .25, Math.sin(a) * t)).normalize(), len * (.62 + R() * .2), r * .6, d + 1) } } }
  grow(new THREE.Vector3(0, 0, 0), up.clone(), 2.3, .115, 0); return k.build()
}
