// The reading room: a warm interior hung in front of the real city, and the people studying in it.
import * as THREE from 'three'
import { COLORS, hash } from './config.js'
import { Kit } from './shapes.js'
import { U } from './materials.js'
import { CAT, SEATS } from './walk.js'

export const W = 4.3, FRONT = -3, EYE = [0, 1.84, 2.95]
export const GIFTS = [[25, 'cocoa', 'A mug of cocoa'], [60, 'plant', 'A plant for the sill'], [150, 'cat', 'A cat that watches the snow'], [300, 'tree', 'A small lit tree'], [600, 'globe', 'A snow globe of Midtown']]
const LAMPS = [[-2.62, 2.56, -1.95], [0, 2.56, -1.95], [2.62, 2.56, -1.95]], FIRE = [-3.75, .55, .1]
const light = { inv: { value: new THREE.Matrix4() }, sky: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3(0, .5, -1) }, night: U.uNight, flick: { value: 1 }, lamp: { value: LAMPS.map(l => new THREE.Vector3(...l)) }, fire: { value: new THREE.Vector3(...FIRE) } }
const VERT = 'varying vec3 c, n, p; uniform mat4 inv; void main(){ c = color; vec4 w = modelMatrix * vec4(position, 1.); p = (inv * w).xyz; n = mat3(inv) * mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }'
// Lamps, the fire and the window light the room by hand, so the city outside pays nothing for them.
const cozy = new THREE.ShaderMaterial({ vertexColors: true, side: THREE.DoubleSide, uniforms: light, vertexShader: VERT, fragmentShader: `
  varying vec3 c, n, p; uniform vec3 lamp[3], fire, sky, sun, sunD; uniform float night, flick;
  void main(){ vec3 N = normalize(n); if (!gl_FrontFacing) N = -N; vec3 L = vec3(.075, .064, .062) * (1.15 - .3 * night) + sky * .12 * (.6 + .4 * N.y);
    float w = max(dot(N, normalize(vec3(0., 1.6, ${FRONT.toFixed(1)}) - p)), 0.) * smoothstep(7., 0., p.z + 3.); L += sky * w * .95 + sun * max(dot(N, normalize(sunD)), 0.) * smoothstep(3.4, 0., p.z + 3.) * .16 * step(p.y, 2.9);
    for (int i = 0; i < 3; i++) { vec3 d = lamp[i] - p; float q = dot(d, d); float up = smoothstep(-.1, .5, d.y); L += vec3(1., .74, .5) * (max(dot(N, d) / sqrt(q), 0.) * .92 + .08) / (.5 + q * 1.15) * up * (.95 + night * .55); }
    vec3 d = fire - p; float q = dot(d, d); L += vec3(1., .45, .2) * (max(dot(N, d) / sqrt(q), 0.) * .9 + .1) / (.6 + q) * flick * .8;
    gl_FragColor = vec4(c * L * 1.55, 1.);
#include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` })
cozy.userData.first = -2
const glow = (r, g, b) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), fog: false }); m.userData.first = -1; return m }, M = (k, m = cozy) => new THREE.Mesh(k.build ? k.build() : k, m)
const WOOD = '#7a5a44', DARK = '#3b2f28', PALE = '#b08a63'

const HAIR = ['#2a1b14', '#4a2e1c', '#171316', '#7a4b28', '#5b3a2a'], SKIN = ['#d9a27e', '#a86f4c', '#8a5638', '#e2b592', '#6f4530'], skinOf = (seed) => SKIN[(seed >> 3) % 5]
function headOf(seed, me) {
  const hair = HAIR[seed % 5], skin = skinOf(seed), head = new Kit(); head.cyl(.06, .07, .12, skin, 0, 1.38, 0); head.ball(.15, skin, 0, 1.53, -.02, 1.12); head.ball(.172, hair, 0, 1.565, .025, 1.04)
  for (const x of [-1, 1]) head.ball(.017, '#1d1512', x * .055, 1.535, -.163, 1.25); head.ball(.02, skin, 0, 1.505, -.172)
  if (seed % 3 === 0) head.ball(.085, hair, 0, 1.76, .06); else if (seed % 3 === 1) head.add(new THREE.CapsuleGeometry(.13, .16, 4, 14), hair, 0, 1.43, .07); head.add(new THREE.TorusGeometry(.182, .017, 8, 24, Math.PI), me ? '#f1efe9' : '#24252b', 0, 1.56, .01); for (const x of [-1, 1]) head.cyl(.062, .062, .05, me ? '#d97757' : '#3a3b43', x * .178, 1.545, 0, 0, 0, Math.PI / 2, 14)
  return M(head)
}
// Someone at the desk, seen mostly from behind: jumper, hair, headphones.
function sitter(coat, seed, me) {
  const g = new THREE.Group(), skin = skinOf(seed)
  const body = new Kit(); body.add(new THREE.CapsuleGeometry(.215, .34, 6, 18), coat, 0, 1.0, 0); body.add(new THREE.TorusGeometry(.115, .045, 8, 18), coat, 0, 1.33, 0, Math.PI / 2); body.cyl(.215, .2, .16, coat, 0, .75, 0, 0, 0, 0, 18); body.box(.36, .16, .4, '#2b3040', 0, .68, -.14)
  for (const x of [-1, 1]) { body.add(new THREE.CapsuleGeometry(.075, .26, 4, 10), coat, x * .27, 1.03, -.09, .75, 0, x * .18); body.add(new THREE.CapsuleGeometry(.062, .22, 4, 10), coat, x * .235, .945, -.3, 1.45, 0, -x * .22); body.ball(.055, skin, x * .2, .95, -.44) }
  const h = headOf(seed, me); g.add(M(body), h); g.userData = { h, look: -.2, seed }; return g
}
// The same person on their feet. Limbs hang from the hip and shoulder so they can swing.
function stander(coat, seed, me) {
  const g = new THREE.Group(), b = new THREE.Group(), skin = skinOf(seed), body = new Kit(), limb = (k, x, y) => { const l = M(k); l.position.set(x, y, 0); return l }
  body.add(new THREE.CapsuleGeometry(.2, .36, 6, 18), coat, 0, 1.0, 0); body.add(new THREE.TorusGeometry(.115, .045, 8, 18), coat, 0, 1.33, 0, Math.PI / 2); body.cyl(.205, .19, .14, coat, 0, .77, 0, 0, 0, 0, 18); body.cyl(.18, .16, .12, '#2b3040', 0, .66, 0, 0, 0, 0, 16)
  const h = headOf(seed, me), legs = [-1, 1].map(x => { const k = new Kit(); k.add(new THREE.CapsuleGeometry(.08, .56, 4, 12), '#2b3040', 0, -.35, 0); k.soft(.13, .1, .25, .04, '#4a3328', 0, -.71, -.045); return limb(k, x * .095, .66) }), arms = [-1, 1].map(x => { const k = new Kit(); k.add(new THREE.CapsuleGeometry(.066, .36, 4, 10), coat, x * .02, -.2, 0, 0, 0, x * .1); k.ball(.055, skin, x * .05, -.46, 0); return limb(k, x * .235, 1.24) })
  b.add(M(body), h, ...legs, ...arms); b.position.y = .1; const shade = new THREE.Mesh(new THREE.CircleGeometry(.3, 24), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .32, depthWrite: false })); shade.rotation.x = -Math.PI / 2; shade.position.y = .032; g.add(b, shade); g.userData = { b, h, legs, arms, stride: 0, act: 0 }; return g
}
// The cat that comes with the room, on its cushion.
function houseCat() {
  const g = new THREE.Group(), k = new Kit(), c = '#8d8a88', d = '#5f5c5c', w = '#efe9df'; k.add(new THREE.SphereGeometry(.4, 24, 12).scale(1, .22, .86), '#a8452f', 0, .08, 0); k.add(new THREE.TorusGeometry(.35, .035, 8, 28), '#c9795f', 0, .11, 0, Math.PI / 2)
  k.add(new THREE.SphereGeometry(.16, 18, 14).scale(1.35, .8, 1), c, -.03, .27, 0); k.add(new THREE.SphereGeometry(.1, 14, 10).scale(1, 1, .9), c, .13, .31, .05); for (const z of [.02, .13]) k.add(new THREE.CapsuleGeometry(.032, .1, 4, 8), w, .22, .175, z, 0, 0, Math.PI / 2); for (let i = 0; i < 4; i++) k.add(new THREE.TorusGeometry(.128 + (i % 3 ? .012 : 0), .011, 5, 16, 2.2), d, -.17 + i * .075, .27, 0, 0, Math.PI / 2, .47)
  const h = new Kit(); h.ball(.098, c, 0, .03, 0, .9); h.add(new THREE.SphereGeometry(.045, 12, 8).scale(1.2, .75, 1), w, 0, .005, .08); h.ball(.013, '#d98f86', 0, .025, .125); for (const x of [-1, 1]) { h.cyl(.004, .04, .085, c, x * .056, .12, -.005, 0, 0, -x * .2, 4); h.cyl(.002, .022, .055, '#d9a49a', x * .056, .115, .016, 0, 0, -x * .2, 4); h.ball(.013, '#1b1a19', x * .038, .05, .083, 1.2) }
  const t = new Kit(); t.add(new THREE.TorusGeometry(.17, .027, 8, 18, 2.1), c, 0, 0, .17, Math.PI / 2, 0, Math.PI - .5); const head = M(h), tail = M(t); head.position.set(.2, .43, .07); head.rotation.y = .35; tail.position.set(-.2, .19, -.06); g.add(M(k), head, tail); g.position.set(CAT[0], 0, CAT[1]); g.scale.x = -1; g.userData = { head, tail, joy: 0 }; return g
}
const heartGeo = (() => { const s = new THREE.Shape(); s.moveTo(0, -.05); s.bezierCurveTo(-.09, .015, -.05, .07, 0, .03); s.bezierCurveTo(.05, .07, .09, .015, 0, -.05); return new THREE.ShapeGeometry(s, 8) })()
const steamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: U.uTime }, vertexShader: 'varying vec2 u; void main(){ u = uv; vec4 m = modelViewMatrix * vec4(0., 0., 0., 1.); m.xy += position.xy; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec2 u; uniform float time; void main(){ float x = u.x - .5 + sin(u.y * 7. - time * 1.5) * .1 * u.y; float a = smoothstep(.17, .0, abs(x)) * smoothstep(0., .2, u.y) * smoothstep(1., .35, u.y) * (.7 + .3 * sin(u.y * 13. - time * 2.4)); gl_FragColor = vec4(vec3(1., .93, .85), a * .2); }' })
const steam = () => { const s = new THREE.Mesh(new THREE.PlaneGeometry(.13, .32), steamMat); s.renderOrder = 8; return s }

export class Room {
  constructor(scene) {
    const g = this.g = new THREE.Group(); scene.add(g); const k = new Kit(), H = 3.75, B = 5, len = B - FRONT, mid = (B + FRONT) / 2
    // Floor, ceiling and walls.
    k.box(W * 2 + .4, .05, len, '#2e1d14', 0, -.075, mid); for (let i = 0; i < 17; i++) k.box(.515, .06, len, ['#6b4f3b', '#745641', '#634836', '#7b5d47'][hash(i) * 4 | 0], -4.25 + i * .53, -.03, mid); k.box(W * 2 + .4, .12, len, '#565046', 0, H + .06, mid); for (const z of [-2.2, -.4, 1.4]) k.box(W * 2, .2, .2, DARK, 0, H - .1, z)
    for (const s of [-1, 1]) { k.box(.14, H, len, '#5d5a52', s * (W + .07), H / 2, mid); k.box(.06, .16, len, DARK, s * (W - .02), .08, mid) }
    // The window wall: five tall panes, a transom, and a deep sill.
    k.box(W * 2, .8, .2, '#4d4a44', 0, .4, FRONT); k.box(W * 2, .3, .22, DARK, 0, H - .13, FRONT); k.box(W * 2, .07, .46, WOOD, 0, .83, FRONT + .1)
    for (let i = 0; i <= 5; i++) { const x = -W + i * W * 2 / 5; k.box(i % 5 ? .07 : .16, 2.9, .14, DARK, x, 2.25, FRONT) } k.box(W * 2, .05, .1, DARK, 0, 3.0, FRONT)
    // Desk and stools.
    k.box(W * 2 - .1, .06, .82, PALE, 0, .9, FRONT + .72); k.box(W * 2 - .1, .1, .04, WOOD, 0, .83, FRONT + 1.12); for (const x of [-4, -2, 2, 4]) k.box(.08, .88, .6, DARK, x, .44, FRONT + .72)
    for (const x of SEATS) { k.cyl(.19, .19, .06, WOOD, x, .64, -1.62, 0, 0, 0, 18); for (const a of [.8, 2.4, 3.9, 5.5]) k.cyl(.018, .022, .64, DARK, x + Math.cos(a) * .15, .32, -1.62 + Math.sin(a) * .15, 0, 0, 0, 6) }
    // Bookshelves on both walls.
    for (const s of [-1, 1]) for (let r = 0; r < 5; r++) { const y = .35 + r * .6, z0 = s < 0 ? 1.1 : -1.7, z1 = 3.4; k.box(.34, .04, z1 - z0, WOOD, s * (W - .17), y, (z0 + z1) / 2); for (let z = z0 + .08, i = 0; z < z1 - .1; i++) { const h = hash(i * 7 + r * 131 + s * 977 + 5000), b = hash(i * 13 + r * 71 + s * 37 + 9000); if (h < .1) { z += .14 + b * .2; continue } const w = .035 + b * .04, t = .28 + h * .2; k.box(.22, t, w, ['#8c3f2c', '#3f6b67', '#c79a4a', '#2f3d55', '#d8cbb2', '#6b4a63', '#4d5f43', '#a85d3f', '#e4dccb'][h * 97 % 9 | 0], s * (W - .15), y + .02 + t / 2, z + w / 2, b > .93 ? .16 : 0); z += w + .004 } }
    // Rug, armchair, and the stove with its pipe.
    k.cyl(1.7, 1.7, .02, '#7a4a40', 0, .012, .5, 0, 0, 0, 40); k.cyl(1.45, 1.45, .024, '#c9a27a', 0, .012, .5, 0, 0, 0, 40); k.cyl(1.32, 1.32, .028, '#7a4a40', 0, .012, .5, 0, 0, 0, 40)
    k.soft(.62, .74, .56, .07, '#26262a', FIRE[0], .5, FIRE[2]); k.box(.72, .05, .66, '#1c1c20', FIRE[0], .89, FIRE[2]); k.cyl(.075, .075, 2.5, '#26262a', FIRE[0] - .1, 2.1, FIRE[2]); k.box(1, .04, 1.1, '#4b4540', FIRE[0], .02, FIRE[2]); for (const z of [-.2, .2]) k.box(.06, .16, .06, '#1c1c20', FIRE[0], .1, FIRE[2] + z)
    for (const [x, , z] of LAMPS) { k.cyl(.007, .007, 1.1, '#1c1c20', x, 3.24, z, 0, 0, 0, 5); k.cyl(.05, .2, .15, '#a8452f', x, 2.66, z, 0, 0, 0, 24) }
    g.add(M(k))
    const bulbs = new Kit(); for (const [x, , z] of LAMPS) bulbs.ball(.07, '#fff', x, 2.6, z); g.add(M(bulbs, glow(4.2, 2.6, 1.2)))
    const wire = new Kit(), dots = new Kit(); for (let i = 0; i < 44; i++) { const t = i / 43, x = -W + .1 + t * (W * 2 - .2), y = 3.5 - Math.abs(Math.sin(t * Math.PI * 5)) * .13; dots.ball(.02, '#fff', x, y, FRONT + .13); if (i) wire.cyl(.004, .004, .2, '#222', x - .1, y + .01, FRONT + .13, 0, 0, Math.PI / 2, 4) } g.add(M(dots, glow(3.4, 2.1, .9)), M(wire))
    this.ember = glow(3, .9, .15); const door = M(new THREE.PlaneGeometry(.3, .26), this.ember); door.position.set(FIRE[0] + .315, .5, FIRE[2]); door.rotation.y = Math.PI / 2; g.add(door); this.emberB = M(new THREE.PlaneGeometry(.34, .2), this.ember); this.emberB.position.set(FIRE[0] + .05, .46, FIRE[2] + .285); g.add(this.emberB)
    // Snow on the outside ledge, and frost creeping in from the corners of each pane.
    const ledge = new Kit(); for (let i = 0; i < 40; i++) { const x = -W + (i + .5) * W * 2 / 40; ledge.ball(.17, '#eef3fb', x, .84 + hash(i) * .05, FRONT - .2, .5 + hash(i * 3) * .5) } g.add(new THREE.Mesh(ledge.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })))
    this.frost = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, 2.8), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tNoise: U.tNoise, sky: light.sky, amt: { value: .5 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 u; uniform sampler2D tNoise; uniform vec3 sky; uniform float amt; void main(){ vec2 q = vec2(fract(u.x * 5.), u.y); float e = min(min(q.x, 1. - q.x) * 1.2, q.y * 1.5); float n = texture2D(tNoise, u * vec2(3.1, 1.1)).r * .6 + texture2D(tNoise, u * vec2(13., 4.)).r * .4; float a = smoothstep(.05 + amt * .3, 0., e + n * .3 - .08); gl_FragColor = vec4(sky * .75 + vec3(.16, .13, .11), a * .5);
#include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); this.frost.position.set(0, 2.24, FRONT - .03); this.frost.renderOrder = 7; g.add(this.frost)
    this.mine = new THREE.Group(); g.add(this.mine); this.pet = houseCat(); g.add(this.pet); this.hearts = Array.from({ length: 7 }, () => { const m = new THREE.Mesh(heartGeo, new THREE.MeshBasicMaterial({ color: '#ff8f78', transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.visible = false; m.renderOrder = 9; g.add(m); return { m, t: 9 } }); this.beat = 0
    this.seats = []; this.folk = new Map(); this.spots = new Map(); this.gifts = {}; this.gift(0)
  }
  // Things that appear on your part of the desk as your minutes add up.
  gift(minutes) {
    const y = .93, make = {
      cocoa: () => { const o = new THREE.Group(), k = new Kit(); k.cyl(.052, .046, .11, '#f1efe9', 0, .055, 0, 0, 0, 0, 18); k.add(new THREE.TorusGeometry(.032, .009, 6, 14), '#f1efe9', .062, .06, 0); k.cyl(.045, .045, .005, '#4a2614', 0, .11, 0, 0, 0, 0, 16); k.ball(.014, '#fff', .01, .115, .012); k.ball(.012, '#fff', -.015, .115, -.01); const s = steam(); s.position.y = .28; o.add(M(k), s); o.position.set(.56, y, -2.08); return o },
      plant: () => { const k = new Kit(); k.cyl(.09, .07, .15, '#b5653f', 0, .075, 0, 0, 0, 0, 16); for (let i = 0; i < 15; i++) { const a = i * 2.4, r = .05 + hash(i) * .1; k.add(new THREE.SphereGeometry(.05, 7, 5).scale(1, .28, 1.7), i % 3 ? '#4f7a45' : '#6b9450', Math.cos(a) * r, .2 + hash(i * 3) * .17, Math.sin(a) * r, .5, -a, .3) } const o = M(k); o.position.set(-.8, .865, -2.83); return o },
      cat: () => { const o = new THREE.Group(), k = new Kit(), c = '#c98350', d = '#96592f'; k.add(new THREE.SphereGeometry(.12, 18, 14).scale(1, 1.25, .95), c, 0, .13, 0); k.add(new THREE.SphereGeometry(.09, 16, 12).scale(1, 1.1, .9), c, 0, .25, -.02); k.ball(.082, c, 0, .385, -.03, .92); for (const x of [-1, 1]) { k.cyl(0, .034, .075, c, x * .047, .465, -.03, 0, 0, -x * .22, 4); k.ball(.055, c, x * .09, .05, .02, .8) } for (let i = 0; i < 3; i++) k.add(new THREE.TorusGeometry(.108 - i * .012, .008, 5, 14, 1.5), d, 0, .13 + i * .055, .008, Math.PI / 2, 0, .8); k.add(new THREE.TorusGeometry(.13, .024, 8, 18, 2.4), c, .1, .03, .06, Math.PI / 2, 0, -.6); o.add(M(k)); o.position.set(1.0, .865, -2.8); this.cat = o; return o },
      tree: () => { const o = new THREE.Group(), k = new Kit(), d = new Kit(); k.cyl(.03, .035, .1, DARK, 0, .05, 0); for (let i = 0; i < 4; i++) k.cyl(.005, .16 - i * .032, .15, i % 2 ? '#2f5a3c' : '#37694a', 0, .15 + i * .085, 0, 0, i, 0, 9); for (let i = 0; i < 16; i++) { const h = i / 16, a = i * 2.4, r = .15 * (1 - h) + .01; d.ball(.011, '#fff', Math.cos(a) * r, .11 + h * .33, Math.sin(a) * r) } d.ball(.022, '#fff', 0, .49, 0); o.add(M(k), M(d, glow(4, 2.3, .8))); o.position.set(-.42, y, -2.5); return o },
      globe: () => { const o = new THREE.Group(), k = new Kit(); k.cyl(.075, .09, .05, WOOD, 0, .025, 0, 0, 0, 0, 20); for (const [x, h, z] of [[-.025, .07, 0], [0, .1, .01], [.03, .055, -.01], [.012, .05, .03]]) k.box(.018, h, .018, '#3a4257', x, .05 + h / 2, z); k.cyl(.06, .06, .01, '#f4f7fb', 0, .055, 0, 0, 0, 0, 18); const s = new THREE.Mesh(new THREE.SphereGeometry(.082, 20, 14), new THREE.MeshBasicMaterial({ color: '#bcd3ee', transparent: true, opacity: .2, depthWrite: false })); s.position.y = .115; o.add(M(k), s); o.position.set(.36, y, -2.55); return o } }
    let fresh = null; for (const [n, k] of GIFTS) if (minutes >= n && !this.gifts[k]) { this.mine.add(this.gifts[k] = make[k]()); fresh = k } this.lay(); return fresh
  }
  // Your things move with you to another stool, mirrored at the far right so they stay on the desk.
  lay(seat = this.seat || 0) { this.seat = seat; const x = SEATS[seat], f = x > 2 ? -1 : 1; for (const o of Object.values(this.gifts)) { o.userData.x ??= o.position.x; o.position.x = Math.max(-4.02, Math.min(4.02, x + o.userData.x * f)) } }
  // list: [{ id, color, seed, busy, me, seat, up }]. A seat keeps its laptop while its owner is on their feet.
  people(list) {
    const here = new Set()
    for (let i = 0; i < SEATS.length; i++) {
      const p = list.find(p => p.seat === i), s = this.seats[i], key = p && p.color + ':' + p.seed + ':' + !!p.me; if (s && s.key !== key) { this.g.remove(s.g); this.seats[i] = null }
      if (p && !this.seats[i]) { const o = new THREE.Group(), k = new Kit(), laptop = p.seed % 2 === 0 || p.me, a = sitter(COLORS[p.color] || COLORS[0], p.seed, p.me); a.position.set(0, .02, -1.62); o.add(a); let lid = null
        if (laptop) { k.box(.36, .014, .25, '#8f949c', 0, .938, -2.18); k.box(.36, .24, .012, '#777c85', 0, 1.055, -2.335, -.22); lid = M(new THREE.PlaneGeometry(.33, .21), glow(.62, .7, .82)); lid.position.set(0, 1.057, -2.327); lid.rotation.x = -.22 } else { for (const x of [-.1, .1]) k.box(.2, .014, .28, '#efe6d3', x, .942, -2.18, .04, 0, x * .5); k.box(.42, .01, .3, '#8c3f2c', 0, .934, -2.18); k.cyl(.006, .006, .16, '#d9a51f', .27, .94, -2.15, Math.PI / 2, 0, .4, 6) }
        if (!p.me) { k.cyl(.04, .036, .09, ['#3f8f8b', '#e0b040', '#c44f6d', '#efe9dd'][p.seed % 4], .34, .975, -2.3, 0, 0, 0, 14) } k.box(.16, .035, .21, '#3f6b67', -.42, .948, -2.25, 0, .3); k.box(.15, .03, .2, '#c79a4a', -.42, .98, -2.25, 0, .1); o.add(M(k)); if (lid) o.add(lid); o.position.x = SEATS[i]; this.g.add(o); this.seats[i] = { g: o, key, a } }
      if (p) { this.seats[i].busy = p.busy; this.seats[i].a.visible = !p.up; if (!p.up) this.spots.set(p.id, new THREE.Vector3(SEATS[i], 1.84, -1.6)) }
    }
    for (const p of list) { here.add(p.id); const f = this.folk.get(p.id), key = p.color + ':' + p.seed; if (f && (!p.up || f.key !== key)) { this.g.remove(f.g); this.folk.delete(p.id) } if (p.up && !this.folk.has(p.id)) { const g = stander(COLORS[p.color] || COLORS[0], p.seed, p.me); g.visible = false; this.g.add(g); this.folk.set(p.id, { g, key, me: p.me, x: null }) } }
    for (const [id, f] of this.folk) if (!here.has(id)) { this.g.remove(f.g); this.folk.delete(id) } for (const id of this.spots.keys()) if (!here.has(id)) this.spots.delete(id)
  }
  // Where someone on their feet is right now. Friends arrive a few times a second and are smoothed in update().
  move(id, x, z, yaw, act) { const f = this.folk.get(id); if (!f) return; if (f.x === null) { f.x = f.tx = x; f.z = f.tz = z; f.yaw = yaw; f.g.visible = true } Object.assign(f, { tx: x, tz: z, tyaw: yaw, act }) }
  place(x, y, z, yaw) { this.g.position.set(x, y, z); this.g.rotation.y = yaw; this.g.updateMatrixWorld(true); light.inv.value.copy(this.g.matrixWorld).invert() }
  walkers(dt, t, calm) {
    let petting = false
    for (const [id, f] of this.folk) { if (f.x === null) continue; const u = f.g.userData, ox = f.x, oz = f.z, k = f.me ? 1 : Math.min(1, dt * 9), d = Math.hypot(f.tx - f.x, f.tz - f.z); if (d > 2.5) { f.x = f.tx; f.z = f.tz } else { f.x += (f.tx - f.x) * k; f.z += (f.tz - f.z) * k } f.yaw += Math.atan2(Math.sin(f.tyaw - f.yaw), Math.cos(f.tyaw - f.yaw)) * k
      const v = Math.min(3, Math.hypot(f.x - ox, f.z - oz) / dt); u.v = (u.v || 0) + (v - (u.v || 0)) * Math.min(1, dt * 12); u.stride += u.v * dt * 4.6; const a = Math.min(1, u.v / 1.4), w = Math.sin(u.stride) * a * .62; u.act += ((f.act ? 1 : 0) - u.act) * Math.min(1, dt * 6); if (f.act) petting = true
      f.g.position.set(f.x, 0, f.z); f.g.rotation.y = f.yaw; u.legs[0].rotation.x = w; u.legs[1].rotation.x = -w; for (const l of u.legs) { l.rotation.x -= u.act * 1.42; l.scale.y = 1 - u.act * .42 } u.arms[0].rotation.x = -w * .8 + u.act * .25; u.arms[1].rotation.x = w * .8 + u.act * (.95 + (calm ? 0 : Math.sin(t * 5) * .16)); u.b.rotation.x = -u.act * .24; u.b.position.y = .1 + Math.abs(Math.cos(u.stride)) * a * .025 - u.act * .55; u.h.rotation.y = a < .1 && !f.act && !calm ? Math.sin(t * .5 + f.x) * .25 : 0
      this.spots.set(id, (this.spots.get(id) || new THREE.Vector3()).set(f.x, 1.98 - u.act * .55, f.z)) }
    const c = this.pet.userData; c.joy += ((petting ? 1 : 0) - c.joy) * Math.min(1, dt * 3); c.head.rotation.x = -.28 * c.joy; c.head.rotation.z = calm ? 0 : Math.sin(t * 2.6) * .16 * c.joy; c.head.position.y = .43 + c.joy * .025; c.tail.rotation.y = calm ? 0 : Math.sin(t * (1 + c.joy * 1.2)) * (.08 + c.joy * .14); this.pet.scale.y = 1 + (calm ? 0 : Math.sin(t * 1.6) * .012)
    if (petting && (this.beat -= dt) < 0) { this.beat = .5; const h = this.hearts.find(h => h.t > 1.6); if (h) { h.t = 0; h.m.position.set(CAT[0] - .15 + (Math.random() - .5) * .35, .62, CAT[1] + .1); h.m.visible = true } }
    for (const h of this.hearts) if (h.m.visible) { h.t += dt; h.m.position.y += dt * .34; h.m.material.opacity = Math.max(0, Math.min(1, h.t * 6) * (1 - h.t / 1.6)); if (h.t > 1.6) h.m.visible = false }
  }
  update(dt, t, sky, still) {
    const s = sky.u; light.sky.value.copy(s.low.value).lerp(s.top.value, .35).multiplyScalar(1.05); light.sun.value.copy(s.sunC.value).multiplyScalar(sky.sun.intensity); light.sunD.value.copy(s.dir.value).transformDirection(light.inv.value)
    const f = light.flick.value = still ? 1 : .86 + Math.sin(t * 9.1) * .06 + Math.sin(t * 23.7) * .05 + Math.sin(t * 3.3) * .05; this.ember.color.setRGB(3.2 * f, .95 * f * f, .14); this.frost.material.uniforms.amt.value = .35 + s.storm.value * .5
    if (this.cat) this.cat.scale.y = 1 + Math.sin(t * 1.5) * .012
    for (const q of this.seats) if (q) { const u = q.a.userData, want = q.busy ? -.24 + Math.sin(t * .23 + u.seed) * .05 : .04; u.look += (want - u.look) * Math.min(1, dt * 1.6); const a = u.look + (still ? 0 : Math.sin(t * .9 + u.seed * 1.7) * .012), y = q.busy ? 0 : Math.sin(t * .17 + u.seed) * .4; u.h.rotation.set(a, y, 0, 'YXZ'); u.h.position.set(0, 1.34 * (1 - Math.cos(a)), -1.34 * Math.sin(a) * Math.cos(y)); q.a.scale.y = 1 + (still ? 0 : Math.sin(t * 1.25 + u.seed) * .004) }
  }
}
