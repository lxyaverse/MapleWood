// What a player looks like: on foot, driving, riding along, or briefly a snowman.
import * as THREE from 'three'
import { COLORS, VEHICLES, angle, clamp, lerp } from './config.js'
import { dress } from './materials.js'
import { person, plowTruck, truckLights, sedan, sedanLights, snowmobile, sledLights, snowman, blade, WHEELS } from './shapes.js'

const paint = dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), { cap: .35 }), lit = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.4, 2.2, 1.9) }), G = {}
person.mat = dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), { cap: .25 })
const geo = (k, f) => G[k] ||= f(), mesh = (g, m = paint) => { const x = new THREE.Mesh(g, m); x.castShadow = m === paint; x.receiveShadow = true; return x }
const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 } }, vertexShader: 'varying float t; void main(){ t = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float t; uniform float a; void main(){ gl_FragColor = vec4(vec3(1., .86, .62) * pow(max(t, 0.), 2.2) * a, 1.); }' })
export const setBeams = (night, fall) => { beamMat.uniforms.a.value = night * (.06 + fall * .035) }

export function vehicle(type, color, width = 4.2) {
  const g = new THREE.Group(), u = g.userData = { type, wheels: [], front: [] }
  if (type === 'plow') {
    g.add(mesh(geo('plow' + color, () => plowTruck(color))), mesh(geo('plowL', truckLights), lit)); u.blade = mesh(geo('blade' + width, () => blade(width))); u.blade.position.set(0, 0, -3.95); u.blade.rotation.y = -.16; g.add(u.blade)
    u.beacon = [-.32, .32].map(x => { const m = new THREE.Mesh(geo('bea', () => new THREE.CylinderGeometry(.1, .12, .17, 8)), new THREE.MeshBasicMaterial({ color: '#ff9a1e' })); m.position.set(x, 3.2, -1.1); g.add(m); return m })
  } else if (type === 'cab') g.add(mesh(geo('cab', () => sedan('#f2ae17', true))), mesh(geo('cabL', sedanLights), lit), mesh(geo('cabS', () => { const x = new THREE.BoxGeometry(.6, .15, .27); x.setAttribute('color', new THREE.BufferAttribute(new Float32Array(x.attributes.position.count * 3).fill(.55), 3)); x.translate(0, 1.61, .25); return x }), lit))
  else g.add(mesh(geo('sled' + color, () => snowmobile(color))), mesh(geo('sledL', sledLights), lit))
  const w = { plow: [[1.02, .55, -1.9], [1.02, .55, 1.35], [1.02, .55, 2.55]], cab: [[.82, .34, -1.4], [.82, .34, 1.38]] }[type] || []
  for (const [x, y, z] of w) for (const s of [-1, 1]) { const p = new THREE.Group(), m = mesh(type === 'plow' ? WHEELS.truck : WHEELS.car); p.position.set(x * s, y, z); p.add(m); g.add(p); u.wheels.push(m); if (z < 0) u.front.push(p) }
  const cone = new THREE.Mesh(geo('cone', () => { const c = new THREE.CylinderGeometry(.16, 2.5, 13, 14, 1, true); c.rotateX(Math.PI / 2 + .05); c.translate(0, -.32, -6.5); return c }), beamMat), hx = { plow: .86, cab: .68, sled: 0 }[type]
  for (const s of hx ? [-1, 1] : [1]) { const c = cone.clone(); c.position.set(hx * s, { plow: 1.5, cab: .72, sled: .76 }[type], { plow: -3.05, cab: -2.3, sled: -1.25 }[type]); g.add(c) }
  return g
}
export function animateVehicle(g, dt, s, t) {
  const u = g.userData; for (const w of u.wheels) w.rotation.x -= s.speed * dt / (u.type === 'plow' ? .55 : .34); for (const f of u.front) f.rotation.y = s.steer * .5
  if (u.blade) { const y = s.blade ? .02 : .75; u.blade.position.y += (y - u.blade.position.y) * Math.min(1, dt * 6); u.beacon.forEach((b, i) => b.material.color.setRGB(...(Math.sin(t * 9 + i * Math.PI) > 0 ? [5, 2.1, .2] : [.5, .2, .04]))) }
}
const label = (text, color) => { const c = document.createElement('canvas'); c.width = 384; c.height = 80; const g = c.getContext('2d'); g.font = '700 38px Overpass, Arial, sans-serif'; const w = Math.min(360, g.measureText(text).width + 56); g.fillStyle = 'rgba(24,23,22,.82)'; g.beginPath(); g.roundRect(192 - w / 2, 10, w, 60, 30); g.fill(); g.fillStyle = color; g.beginPath(); g.arc(192 - w / 2 + 26, 40, 8, 0, 7); g.fill(); g.fillStyle = '#f4f1ea'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 202, 43, 320); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false, toneMapped: false })); s.scale.set(3.4, .71, 1); s.renderOrder = 9; return s }

export class Actor {
  constructor(scene, name, color, tag) { this.scene = scene; this.root = new THREE.Group(); scene.add(this.root); this.color = COLORS[color] || COLORS[0]; this.name = name; this.tagged = tag; this.phase = 0; this.throwT = 0; this.body = person(this.color); this.root.add(this.body); this.man = mesh(geo('man', snowman)); this.man.visible = false; this.root.add(this.man); if (tag) { this.tag = label(name, this.color); this.root.add(this.tag) } this.type = 'foot'; this.width = 4.2 }
  setLook(name, color) { const c = COLORS[color] || COLORS[0]; if (name === this.name && c === this.color) return; this.name = name; if (c !== this.color) { this.color = c; this.root.remove(this.body); this.body = person(c); this.root.add(this.body); this.type = '' } if (this.tag) { this.tag.material.map.dispose(); this.tag.material.dispose(); this.root.remove(this.tag); this.tag = label(name, c); this.root.add(this.tag) } }
  setType(t, width) { if (t === this.type && width === this.width) return; this.type = t; this.width = width; if (this.car) { this.root.remove(this.car); this.car = null } if (VEHICLES[t]) { this.car = vehicle(t, t === 'plow' && this.color === '#efe9dd' ? '#e8622c' : t === 'plow' || t === 'sled' ? this.color : '#fff', width); this.root.add(this.car) } }
  update(dt, s, t) {
    this.setType(s.type, s.width || 4.2); const r = this.root; r.position.set(s.x, s.y, s.z); r.rotation.set(0, s.yaw, 0); const b = this.body, u = b.userData, inCar = !!this.car
    if (this.tag) this.tag.position.y = { plow: 4.3, cab: 2.6, sled: 2.7 }[s.type] || 2.5; this.man.visible = !!s.frozen; b.visible = !s.frozen && s.type !== 'plow' && s.type !== 'cab'
    if (inCar) { this.car.rotation.set(s.pitch || 0, 0, -(s.roll || 0)); animateVehicle(this.car, dt, s, t) }
    if (this.throwT > 0) this.throwT -= dt * 2.6
    if (s.type === 'sled' || s.type === 'ride') { b.position.set(0, s.type === 'sled' ? .12 : 0, s.type === 'sled' ? .42 : 0); u.l.rotation.x = u.r.rotation.x = 1.35; u.al.rotation.x = u.ar.rotation.x = s.type === 'sled' ? 1.1 : .3; b.rotation.x = s.type === 'sled' ? -.12 : 0 }
    else { b.position.set(0, 0, 0); this.phase += Math.abs(s.speed) * dt * 2.6; const a = clamp(Math.abs(s.speed) / 4, 0, 1), k = Math.sin(this.phase) * a; u.l.rotation.x = k * .85; u.r.rotation.x = -k * .85; u.al.rotation.x = -k * .8; u.ar.rotation.x = k * .8; b.position.y = Math.abs(Math.cos(this.phase)) * .05 * a; b.rotation.x = -a * .1; if (s.shovel) { u.al.rotation.x = u.ar.rotation.x = .9 + Math.sin(t * 9) * .5; b.rotation.x = -.35 } }
    if (this.throwT > 0) u.ar.rotation.x = this.throwT > .6 ? lerp(3.1, 2.4, (1 - this.throwT) / .4) : 1.1 * this.throwT / .6; else if (s.aim) u.ar.rotation.x = 2.9
  }
  remove() { this.scene.remove(this.root) }
}
// Smooths another player's updates by playing them back a moment late.
export class Track {
  constructor() { this.q = []; this.now = null }
  push(p) { const l = this.q.at(-1); if (l && l.k === p[8]) return; this.q.push({ at: performance.now(), k: p[8], x: p[0], z: p[1], y: p[2], yaw: p[3], speed: p[4], steer: p[7] }); if (this.q.length > 20) this.q.shift() }
  get() {
    const q = this.q, t = performance.now() - 130; if (!q.length) return null; while (q.length > 2 && q[1].at < t) q.shift(); const a = q[0], b = q[1]; if (!b) return { ...a }
    const k = clamp((t - a.at) / (b.at - a.at || 1), 0, 1.6), far = Math.hypot(b.x - a.x, b.z - a.z) > 25; if (far) return { ...b }
    return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), y: lerp(a.y, b.y, k), yaw: a.yaw + angle(b.yaw - a.yaw) * k, speed: lerp(a.speed, b.speed, Math.min(k, 1)), steer: lerp(a.steer, b.steer, Math.min(k, 1)) }
  }
}
export class Puffs {
  constructor(scene, n = 1400) { this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.l = new Float32Array(n * 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('l', new THREE.BufferAttribute(this.l, 2)); this.u = { px: { value: 700 }, col: { value: new THREE.Color() } }
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'attribute vec2 l; uniform float px; varying float a; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; a = clamp(l.x * 1.6, 0., 1.); gl_PointSize = l.x > 0. ? min(l.y * (1.7 - l.x * .7) * px / -m.z, 160.) : 0.; }', fragmentShader: `uniform vec3 col; varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1. || a <= 0.) discard; gl_FragColor = vec4(col, a * .55 * pow(1. - d, .8));
#include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m) }
  add(x, y, z, vx, vy, vz, size = .3, life = 1) { const i = this.i = (this.i + 1) % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.l[i * 2] = life; this.l[i * 2 + 1] = size }
  burst(x, y, z, n, s, size) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, r = Math.random() * s; this.add(x, y, z, Math.cos(a) * r, Math.random() * s, Math.sin(a) * r, size * (.6 + Math.random() * .8), .5 + Math.random() * .5) } }
  update(dt) { const { p, v, l, n } = this, d = Math.exp(-dt * 1.6); for (let i = 0; i < n; i++) { if (l[i * 2] <= 0) continue; l[i * 2] -= dt * .95; const j = i * 3; v[j + 1] -= 6.5 * dt; v[j] *= d; v[j + 2] *= d; p[j] += v[j] * dt; p[j + 1] = Math.max(.05, p[j + 1] + v[j + 1] * dt); p[j + 2] += v[j + 2] * dt } this.m.geometry.attributes.position.needsUpdate = this.m.geometry.attributes.l.needsUpdate = true }
}
