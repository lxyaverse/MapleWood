// Small modelling kit: coloured parts merged into single meshes, so a whole car is one draw call.
import * as THREE from 'three'
import { mergeGeometries } from '../vendor/addons/utils/BufferGeometryUtils.js'

export class Kit {
  constructor() { this.g = [] }
  add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); g.deleteAttribute('uv'); for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k)
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)))
    const c = new THREE.Color(color), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.g.push(g); return this
  }
  box(w, h, d, color, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz) }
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
  ball(r, color, x, y, z, sy = 1) { const g = new THREE.SphereGeometry(r, 14, 10); g.scale(1, sy, 1); return this.add(g, color, x, y, z) }
  build() { const g = mergeGeometries(this.g); g.computeBoundingSphere(); return g }
}
const wheel = (r, w) => { const k = new Kit(); k.cyl(r, r, w, '#17171a', 0, 0, 0, 0, 0, Math.PI / 2, 16); k.cyl(r * .55, r * .55, w + .02, '#8c8f94', 0, 0, 0, 0, 0, Math.PI / 2, 8); return k.build() }
export const WHEELS = { car: wheel(.34, .24), truck: wheel(.55, .42) }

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
export function plowTruck(paint = '#e8622c') {
  const k = new Kit(); k.box(1.5, .32, 6.3, '#1d1d20', 0, .82, .1)
  k.side([[-2.95, .85], [-3.0, 1.75], [-2.05, 1.95], [-1.72, 2.95], [-.45, 3.02], [-.4, .85]], 2.3, paint, 0, .1); k.side([[-2.04, 2.0], [-1.74, 2.82], [-.75, 2.82], [-.75, 2.0]], 2.36, '#131a20', 0, .03); k.box(1.98, .74, .06, '#131a20', 0, 2.4, -1.9, -.3)
  k.box(1.5, .55, .06, '#1a1a1c', 0, 1.35, -3.02); for (let i = 0; i < 4; i++) k.box(1.4, .04, .08, '#b8bbc0', 0, 1.18 + i * .12, -3.04)
  // Salt hopper with a load of salt
  k.side([[-.2, 1.7], [-.25, 2.72], [3.1, 2.72], [3.05, 1.7], [2.5, 1.1], [.3, 1.1]], 2.35, '#3b3d42', 0, .06); for (let i = 0; i < 5; i++) k.box(2.44, 1.0, .09, '#2d2f33', 0, 2.2, .1 + i * .7); { const salt = new THREE.SphereGeometry(1, 18, 10); salt.scale(1.04, .5, 1.52); k.add(salt, '#cfd6dc', 0, 2.55, 1.42) }
  k.box(2.3, .28, .1, '#f1c232', 0, 1.05, 3.24); for (let i = 0; i < 5; i++) k.box(.22, .28, .11, '#17171a', -.92 + i * .46, 1.05, 3.245, 0, 0, .5)
  k.cyl(.07, .07, 1.5, '#a9adb3', 1.22, 2.5, -.32); for (const x of [-1, 1]) { k.box(.08, .5, .3, '#1a1a1c', x * 1.34, 2.25, -2.0); k.box(.5, .1, 1.3, '#1d1d20', x * 1.02, 1.42, -2.05) }
  k.box(1.0, .1, .3, '#26262a', 0, 3.08, -1.1); return k.build()
}
export const truckLights = () => { const k = new Kit(); for (const x of [-.86, .86]) { k.box(.36, .22, .06, '#fff3d6', x, 1.5, -3.04); k.box(.24, .16, .06, '#ff2a1a', x * 1.1, .86, 3.28) } return k.build() }
export function blade(width) {
  const k = new Kit(), s = new THREE.Shape(); s.moveTo(-.18, 0); s.quadraticCurveTo(.3, .5, -.22, 1.12); s.lineTo(-.3, 1.12); s.quadraticCurveTo(.2, .5, -.27, 0)
  const g = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: false, curveSegments: 6 }); g.translate(0, 0, -width / 2); g.rotateY(-Math.PI / 2); k.add(g, '#f1c232', 0, 0, 0, 0, Math.PI, 0)
  k.box(width, .12, .08, '#595d63', 0, .06, -.2); for (let i = 0; i < 5; i++) k.box(.07, .95, .1, '#c79a1f', (i / 4 - .5) * (width - .3), .55, .2)
  k.box(.14, .14, 1.2, '#1d1d20', -.45, .5, .8, 0, .2); k.box(.14, .14, 1.2, '#1d1d20', .45, .5, .8, 0, -.2); for (const x of [-1, 1]) k.box(.05, .7, .05, '#ff5a2a', x * (width / 2 - .06), 1.4, 0); return k.build()
}
export function snowmobile(paint = '#c44f6d') {
  const k = new Kit(); k.side([[-1.35, .4], [-1.3, .62], [-.75, .92], [-.3, .98], [-.1, .7], [1.15, .72], [1.25, .5], [1.1, .34], [-1.1, .32]], .72, paint, 0, .1); k.box(.42, .16, 1.15, '#17171a', 0, .82, .55); k.side([[-.85, .92], [-.5, 1.3], [-.42, 1.3], [-.5, .95]], .5, '#26303a', 0, .03)
  k.box(.44, .26, 1.7, '#1b1b1e', 0, .16, .35); for (const x of [-.46, .46]) { k.box(.16, .05, 1.15, '#26262a', x, .05, -.95); k.box(.16, .05, .28, '#26262a', x, .13, -1.6, .6); k.cyl(.03, .03, .5, '#8c8f94', x * .85, .28, -.9, 0, 0, x > 0 ? .4 : -.4, 6) }
  k.cyl(.025, .025, .72, '#17171a', 0, 1.12, -.3, 0, 0, Math.PI / 2, 6); return k.build()
}
export const sledLights = () => new Kit().box(.4, .1, .05, '#fff3d6', 0, .74, -1.22).box(.4, .08, .05, '#ff2a1a', 0, .66, 1.26).build()
export function snowman() { const k = new Kit(); k.ball(.52, '#f2f5fa', 0, .42, 0, .92); k.ball(.38, '#f4f7fb', 0, 1.08, 0, .95); k.ball(.27, '#f6f8fc', 0, 1.6, 0); k.cyl(0, .045, .3, '#e8762c', 0, 1.6, -.38, -Math.PI / 2, 0, 0, 7); for (const x of [-.1, .1]) k.ball(.035, '#15151a', x, 1.69, -.235); for (let i = 0; i < 3; i++) k.ball(.04, '#15151a', 0, .95 + i * .13, -.36 + Math.abs(i - 1) * .015); k.cyl(.28, .29, .1, '#b5452e', 0, 1.36, 0, 0, 0, 0, 14); k.box(.12, .42, .06, '#b5452e', .14, 1.14, -.34, .1); k.cyl(.3, .3, .03, '#1d1c20', 0, 1.8, 0, .06, 0, .08); k.cyl(.19, .2, .3, '#1d1c20', -.01, 1.95, 0, .06, 0, .08); for (const s of [-1, 1]) k.cyl(.02, .03, .72, '#5b3d28', s * .6, 1.22, 0, 0, 0, -s * 1.1, 5); return k.build() }

export function person(coat, scarf = '#efe9dd') {
  const g = new THREE.Group(), mk = (f) => { const k = new Kit(); f(k); const m = new THREE.Mesh(k.build(), person.mat); m.castShadow = true; return m }
  const body = mk(k => { k.add(new THREE.CapsuleGeometry(.25, .36, 5, 14), coat, 0, 1.08, 0); for (let i = 0; i < 4; i++) k.add(new THREE.TorusGeometry(.252, .02, 5, 16), coat, 0, .86 + i * .13, 0, Math.PI / 2); k.add(new THREE.TorusGeometry(.15, .065, 7, 14), scarf, 0, 1.46, 0, Math.PI / 2); k.box(.11, .36, .05, scarf, .1, 1.26, -.26, .08); k.soft(.32, .4, .16, .06, '#33363d', 0, 1.15, .28) })
  const head = mk(k => { k.ball(.165, '#d9a27e', 0, 1.66, 0); k.ball(.18, coat, 0, 1.73, .015, .82); k.add(new THREE.TorusGeometry(.17, .035, 6, 16), scarf, 0, 1.7, 0, Math.PI / 2 - .1); k.ball(.065, scarf, 0, 1.92, .02); for (const x of [-.06, .06]) k.ball(.02, '#1a1514', x, 1.655, -.155); k.ball(.026, '#cf8a68', 0, 1.62, -.17) })
  const limb = (x, y, f) => { const p = new THREE.Group(); p.position.set(x, y, 0); p.add(mk(f)); g.add(p); return p }
  const leg = (x) => limb(x, .8, k => { k.cyl(.095, .08, .62, '#2c3340', 0, -.34, 0); k.soft(.17, .15, .32, .05, '#4a3323', 0, -.72, -.05) }), arm = (x) => limb(x, 1.36, k => { k.cyl(.085, .075, .5, coat, 0, -.25, 0); k.ball(.08, scarf, 0, -.54, 0) })
  g.add(body, head); g.userData = { body, head, l: leg(-.12), r: leg(.12), al: arm(-.31), ar: arm(.31) }; return g
}
// One mesh per pedestrian for the crowd; the legs swing in the vertex shader.
export function walker() { const k = new Kit(); k.add(new THREE.CapsuleGeometry(.23, .42, 2, 7), '#fff', 0, 1.1, 0); k.cyl(.27, .32, .4, '#fff', 0, .86, 0, 0, 0, 0, 9); k.add(new THREE.SphereGeometry(.15, 7, 5), '#cf9c7a', 0, 1.62, 0); k.add(new THREE.SphereGeometry(.165, 7, 4, 0, 6.3, 0, 1.6), '#fff', 0, 1.66, 0); k.add(new THREE.TorusGeometry(.14, .05, 4, 8), '#ddd', 0, 1.44, 0, Math.PI / 2); for (const x of [-.1, .1]) k.cyl(.085, .07, .76, '#2b2d35', x, .38, 0, 0, 0, 0, 6); for (const x of [-.29, .29]) k.cyl(.07, .06, .55, '#fff', x, 1.08, 0, 0, 0, 0, 6); return k.build() }
export function bareTree(seed) {
  const k = new Kit(); let s = seed * 9301 + 7; const R = () => { s = (s * 9301 + 49297) % 233280; return s / 233280 }, q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0)
  const grow = (p, dir, len, r, d) => { const e = p.clone().addScaledVector(dir, len), g = new THREE.CylinderGeometry(r * .62, r, len, d > 1 ? 3 : 5, 1, true); g.applyQuaternion(q.setFromUnitVectors(up, dir)); const m = p.clone().lerp(e, .5); k.add(g, '#6d5848', m.x, m.y, m.z); if (d < 3) { const n = d ? 3 : 4; for (let i = 0; i < n; i++) { const a = R() * 6.283, t = .35 + R() * .5; grow(e, dir.clone().multiplyScalar(1.1).add(new THREE.Vector3(Math.cos(a) * t, .2 + R() * .25, Math.sin(a) * t)).normalize(), len * (.62 + R() * .2), r * .6, d + 1) } } }
  grow(new THREE.Vector3(0, 0, 0), up.clone(), 2.3, .115, 0); return k.build()
}
