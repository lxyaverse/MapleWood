// Draws the rooms you can walk into. Each is its own small scene, so while you are inside the city costs nothing.
import * as THREE from 'three'
import { hash } from './config.js'
import { U } from './materials.js'
import { Kit, person } from './shapes.js'
import { botTag } from './bottag.js'
import { bead, fir } from './props.js'
import { menu, plan } from './places.js'

const FONT = '"Overpass", "Highway Gothic", "Arial Narrow", Arial, sans-serif', LAMPS = 8
const light = { lamp: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4()) }, lampC: { value: new THREE.Color() }, room: { value: new THREE.Vector3(6, 4, 5) }, sky: { value: new THREE.Color() }, base: { value: .1 } }
// The lamps and the light from the windows are added up here, with a little shade where the walls meet the floor.
const FRAG = `varying vec3 c, n, p; uniform vec4 lamp[${LAMPS}]; uniform vec3 lampC, room, sky; uniform float base;
  void main(){ vec3 N = normalize(n); vec3 L = lampC * base * (.75 + .25 * N.y) + sky * (.1 + .5 * max(N.z, 0.) * smoothstep(0., 1., (p.z + room.z) / (2. * room.z)));
    for (int i = 0; i < ${LAMPS}; i++) { vec3 d = lamp[i].xyz - p; float q = dot(d, d); L += lampC * lamp[i].w * (max(dot(N, d) / sqrt(q), 0.) * .85 + .15) / (.7 + q * .55); }
    vec3 e = vec3(room.x - abs(p.x), min(p.y, room.y - p.y), room.z - abs(p.z)); vec3 a = smoothstep(vec3(-.05), vec3(.7), e); L *= .55 + .45 * min(a.x + step(.6, abs(N.x)) * .5, 1.) * min(a.y + step(.6, abs(N.y)) * .5, 1.) * min(a.z + step(.6, abs(N.z)) * .5, 1.);
    gl_FragColor = vec4(c * L, 1.);
#include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
export const indoor = new THREE.ShaderMaterial({ vertexColors: true, uniforms: light, vertexShader: 'varying vec3 c, n, p; void main(){ c = color; vec4 w = modelMatrix * vec4(position, 1.); p = w.xyz; n = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: FRAG })
// The same light on people, who have bones.
export const indoorBody = new THREE.ShaderMaterial({ vertexColors: true, uniforms: light, vertexShader: `#include <common>
  #include <skinning_pars_vertex>
  varying vec3 c, n, p; void main(){ c = color; mat4 b = modelMatrix * bindMatrixInverse * getBoneMatrix(skinIndex.x) * bindMatrix; vec4 w = b * vec4(position, 1.); p = w.xyz; n = mat3(b) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: FRAG })
// The shader turns the colours of the signs into light. Browsers can do that while they upload the picture, but it takes them eight times as long.
const poster = (map) => new THREE.ShaderMaterial({ uniforms: { map: { value: map } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform sampler2D map; void main(){ vec3 c = texture2D(map, v).rgb; gl_FragColor = vec4(mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)), 1.); }' })
const glow = (r, g, b) => new THREE.MeshBasicMaterial({ vertexColors: false, color: new THREE.Color(r, g, b), fog: false })
// The forest seen through the glass: sky, three rows of blocky autumn trees, a leafy ground and falling leaves.
const outside = new THREE.ShaderMaterial({ uniforms: { sky: light.sky, night: U.uNight, time: U.uTime, rain: U.uRain }, side: THREE.DoubleSide, vertexShader: 'varying vec3 w; void main(){ w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }', fragmentShader: `
  varying vec3 w; uniform vec3 sky; uniform float night, time, rain; float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec3 leaf(float g){ return g < .3 ? vec3(.86, .6, .16) : g < .52 ? vec3(.8, .4, .11) : g < .7 ? vec3(.62, .17, .08) : vec3(.92, .62, .72); }
  void main(){ vec3 v = normalize(w - cameraPosition); float dim = .3 + .7 * (1. - night); vec3 c = sky * .95; vec2 look = v.xy / max(abs(v.z), .2);
    for (int k = 0; k < 3; k++) { float fk = float(k), sc = 1.8 - fk * .4; vec2 q = (w.xy + look * (34. - fk * 12.)) * sc; q.x += fk * 17.3; float cw = 5.5, b = floor(q.x / cw), r = h(vec2(b, fk * 3. + 1.)); if (r < .06) continue;
      float cx = (b + .5) * cw + (r - .5) * 1.4; vec2 pq = floor(q * 2.) * .5 + .25; float dx = abs(pq.x - cx), th = 2. + r * 1.3, ch = 3.2 + h(vec2(b, 7.)) * 2.2, y = pq.y - th, wid = cw * .52 - max(0., y - ch * .5) * .6;
      bool can = y > 0. && y < ch && dx < wid, trunk = pq.y > 0. && pq.y < th + .3 && dx < .36; if (!can && !trunk) continue;
      vec3 col = can ? leaf(h(vec2(b, 11. + fk))) * (.78 + .3 * h(floor(q * 2.) + b)) * (1. - .18 * step(cx, pq.x)) : vec3(.3, .19, .11); c = mix(col * dim * 1.08, sky * .8, (2. - fk) * .09); }
    vec2 g = w.xy + look * 8.; if (g.y < .45) c = leaf(h(floor(g * 2.))) * dim * (.7 + .25 * h(floor(g * 2.) + 3.));
    for (int k = 0; k < 3; k++) { float s = 1.5 + float(k) * 1.4; vec2 f = vec2(w.x + v.x * s + sin(time * .4 + float(k)) * .5, w.y + v.y * s + time * (.55 - float(k) * .1)) * s, i = floor(f); vec2 o = vec2(h(i + float(k) * 7.), h(i + 31.)) * .7 + .15, e = abs(fract(f) - o); c = mix(c, leaf(h(i + 2.)) * dim, step(max(e.x, e.y), .05) * step(.5, h(i + 5.)) * (1. - rain * .8)); }
    // Rain: the view goes grey and soft, and drops run down the glass.
    if (rain > .01) { c = mix(c, vec3(dot(c, vec3(.3, .4, .3))) * .92 + sky * .06, rain * .35);
      for (int k = 0; k < 2; k++) { float fk = float(k), sc = 7. + fk * 4.; float col = floor(w.x * sc), r = h(vec2(col, fk * 5. + 3.)), x = abs(fract(w.x * sc) - .5 - (r - .5) * .5), m = w.y * (.45 + r * .2) + time * (.35 + r * .5) + r * 9., y = fract(m);
        float on = step(.45, h(vec2(col, floor(m) + fk * 13.))) * step(x, .06) * step(y, .14); c = mix(c, vec3(.86, .9, .95) * dim + .06, on * rain * (.35 + (1. - y / .14) * .4)); }
      vec2 dp = floor(w.xy * 18.); c = mix(c, vec3(.88, .92, .96) * dim + .05, step(.985, h(dp + floor(time * .2))) * rain * .5); }
    gl_FragColor = vec4(c, 1.);
#include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` })

// Hundreds of small boxes (books, tins, fruit) written straight into one list. Undersides and backs are never seen, so they are left out.
// Front, top and both sides: which way each looks, then its six corners as parts of the width, height and depth.
const FACES = [[0, 0, 1, [-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]], [0, 1, 0, [-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [1, 0, 0, [1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]], [-1, 0, 0, [-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]]].map(([x, y, z, ...c]) => [x, y, z, ...[0, 1, 2, 0, 2, 3].flatMap(i => c[i])])
const BLOCK = 72 * 1200
class Bits {
  // Kept in blocks, so a wall full of books goes to the graphics card a part at a time.
  constructor() { this.size = 0; this.blocks = []; this.q = new THREE.Color() }
  // The open side faces yaw: 0 is +z.
  box(w, h, d, color, x, y, z, yaw = 0) {
    if (this.size % BLOCK === 0) this.blocks.push([0, 0, 0].map(() => new Float32Array(BLOCK)))
    const s = Math.sin(yaw), k = Math.cos(yaw), { r, g, b } = this.q.set(color), a = w / 2, e = d / 2, [P, N, C] = this.blocks.at(-1); let i = this.size % BLOCK; this.size += 72
    for (const [nx, ny, nz, ...l] of FACES) for (let q = 0; q < 18; q += 3, i += 3) { const u = l[q] * a, o = l[q + 2] * e; P[i] = x + u * k + o * s; P[i + 1] = y + l[q + 1] * h; P[i + 2] = z - u * s + o * k; N[i] = nx * k + nz * s; N[i + 1] = ny; N[i + 2] = -nx * s + nz * k; C[i] = r; C[i + 1] = g; C[i + 2] = b }
  }
  *build() { for (const [n, l] of this.blocks.entries()) { const g = new THREE.BufferGeometry(), end = Math.min(BLOCK, this.size - n * BLOCK); ['position', 'normal', 'color'].forEach((k, i) => g.setAttribute(k, new THREE.BufferAttribute(end < BLOCK ? l[i].slice(0, end) : l[i], 3))); yield g } }
}
const SPINES = ['#8c3f2c', '#3f6b67', '#c79a4a', '#2f3d55', '#d8cbb2', '#6b4a63', '#4d5f43', '#a85d3f', '#e4dccb', '#7a2f3a']
// A shelf of books from a to b along one side, open toward yaw.
function books(bits, x, z, len, y, yaw, seed, depth = .22) { const s = Math.sin(yaw), k = Math.cos(yaw); for (let t = .05, i = 0; t < len - .07; i++) { const h = hash(seed * 977 + i * 7), b = hash(seed * 131 + i * 13); if (h < .06) { t += .12 + b * .3; continue } const w = .045 + b * .05, u = t + w / 2 - len / 2; bits.box(w, .24 + h * .17, depth, SPINES[(h * 97 | 0) % 10], x + u * k, y, z - u * s, yaw); t += w + .004 } }
const cache = new Map(), shapes = new Map(), once = (k, make) => { if (!shapes.has(k)) shapes.set(k, make()); return shapes.get(k) }
// Only the front of things is drawn in here, so what you can look into needs an inside of its own.
const inner = (g) => { const i = g.index.array; for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]]; const n = g.attributes.normal.array; for (let k = 0; k < n.length; k++) n[k] = -n[k]; return g }

const LOOK = {
  cafe: [{ wall: '#7d8a7c', low: '#4a5a50', floor: ['#8a6a4e', '#96755a', '#7f6047'], wood: '#8a5f3f', dark: '#3a2c24', seat: '#b4573b' }, { wall: '#b98f77', low: '#6b3f34', floor: ['#6f5442', '#7a5d49', '#64493a'], wood: '#a2744c', dark: '#2f2622', seat: '#3f6b67' }, { wall: '#8c8fa6', low: '#3f4662', floor: ['#94795c', '#a08566', '#876c50'], wood: '#76553c', dark: '#26262e', seat: '#c79a4a' }],
  books: [{ wall: '#b8a98c', low: '#6f4b34', floor: ['#8f7f68', '#9a8a72', '#85755f'], wood: '#6e452c', dark: '#3b271b', seat: '#7a3b2c' }, { wall: '#8fa19a', low: '#33524c', floor: ['#7d6248', '#886c51', '#725840'], wood: '#8a6242', dark: '#2b2420', seat: '#3f5f7a' }],
  market: [{ wall: '#d9d4c6', low: '#5f8a5a', floor: ['#c9c4b8', '#bfb9ac'], wood: '#b08a5c', dark: '#3a3f45', seat: '#5f8a5a' }, { wall: '#d6d2cc', low: '#b4573b', floor: ['#c4c0b9', '#b6b1a8'], wood: '#a37b50', dark: '#34373d', seat: '#b4573b' }],
}

export class Room {
  // Built one piece at a time, so it can be made ready while you walk up to the door without the street stuttering.
  constructor(place) { this.plan = plan(place); this.place = place; this.scene = new THREE.Scene(); this.signs = []; this.staff = []; this.guests = []; this.ready = this.gone = false; this.steps = this.build() }
  *build() {
    const { plan: p, place } = this, look = this.look = LOOK[place.kind][place.seed % LOOK[place.kind].length], k = this.k = new Kit(), bits = this.bits = new Bits(), lit = this.lit = new Kit(), fairy = this.fairy = new Kit()
    this.shell(p, look); this.garland(p); yield; for (const i of p.items) { yield* this[i.t](i, look) || []; yield } yield* this[place.kind](p, look) || []; yield
    // Signs share one picture.
    const mesh = (g, m) => { const x = new THREE.Mesh(g, m); x.matrixAutoUpdate = false; this.scene.add(x); return x }; for (const l of k.split(24000)) { mesh(yield* k.join(l), indoor); yield } for (const g of bits.build()) { mesh(g, indoor); yield } if (lit.parts.length) mesh(lit.build(), new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(...(p.cool ? [2.6, 2.7, 2.8] : [3.6, 2.4, 1.25])), fog: false })); if (fairy.parts.length) mesh(fairy.build(), new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.2, 2.2, 2.2), fog: false })); if (this.signs.length) { mesh(this.lettering(), poster(this.sheet)); yield }
    for (const [side, l] of [[1, p.wins], [-1, p.back]]) if (l.length) { const g = mesh(new THREE.PlaneGeometry(p.w + 14, p.h + 6), outside); g.position.set(0, p.h / 2, side * (p.d / 2 + 2)); g.updateMatrix() }
    for (const [i, [x, z, yaw]] of p.staff.entries()) { this.staff.push(this.body(['#2f3a36', '#5a3a2c', '#2f3d55'][place.seed % 3], x, z, yaw, null, i)); yield }
    for (const [i, s] of [...p.taken].entries()) { const q = p.seats[s]; this.guests.push(this.body(['#6b2c2a', '#3a4a5e', '#8a6a48', '#4d5a43', '#b5653f', '#5a4a6b'][(place.seed + i * 5) % 6], q.x, q.z, q.yaw, q, i)); yield }
    this.scene.updateMatrixWorld(true); this.k = this.bits = this.lit = this.fairy = null
  }
  // Works for at most `ms`. Returns true once everything is there.
  work(ms = 1e9) { const t = performance.now(); while (!this.ready && performance.now() - t < ms) this.ready = this.steps.next().done; return this.ready }
  // Someone who works or sits here.
  body(color, x, z, yaw, seat, i) { const g = person(color, ['#efe9dd', '#c79a4a', '#d8cbb2'][i % 3], indoorBody), u = g.userData; const bt = botTag(1.35, .45); bt.position.y = 2.3; g.add(bt); g.castShadow = false; g.position.set(x, seat ? seat.y - .66 : 0, z); g.rotation.y = yaw; if (seat) { u.l.rotation.x = u.r.rotation.x = 1.5; u.al.rotation.x = .75; u.ar.rotation.x = .95 } this.scene.add(g); return g }
  // Floor, ceiling, and four walls with holes where the windows and the door are.
  shell(p, look) {
    const { k } = this, { w, d, h } = p, tile = p.cool, n = Math.ceil(tile ? w / 1.5 : w / .36), s = w / n; if (tile) { const m = Math.ceil(d / 1.5), e = d / m; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) k.add(new THREE.PlaneGeometry(s, e), look.floor[(i + j) % 2], -w / 2 + (i + .5) * s, 0, -d / 2 + (j + .5) * e, -Math.PI / 2) } else for (let i = 0; i < n; i++) k.add(new THREE.PlaneGeometry(s - .012, d), look.floor[hash(i * 3 + 5) * 3 | 0], -w / 2 + (i + .5) * s, 0, 0, -Math.PI / 2)
    k.box(w, .02, d, look.dark, 0, -.03, 0); k.box(w, .1, d, tile ? '#d9d6cd' : '#cbbfa9', 0, h + .05, 0); const T = .22, low = 1
    const wall = (len, holes, put) => { const cut = [...new Set([-len / 2, len / 2, ...holes.flatMap(q => [q[0], q[1]])])].sort((a, b) => a - b); for (let i = 0; i + 1 < cut.length; i++) { const a = cut[i], b = cut[i + 1], q = holes.find(o => o[0] <= a && o[1] >= b), part = (y0, y1) => { for (const [lo, hi, c] of [[0, low, look.low], [low, h, look.wall]]) { const s = Math.max(lo, y0), e = Math.min(hi, y1); if (e > s) put((a + b) / 2, b - a, s, e, c) } }; if (!q) part(0, h); else { part(0, q[2]); part(q[3], h) } } }
    const flat = (z) => (x, l, a, b, c) => k.box(l, b - a, T, c, x, (a + b) / 2, z), doors = [[p.door - .62, p.door + .62, 0, 2.45]]; wall(w, [...p.wins, ...doors], flat(d / 2 + T / 2)); wall(w, p.back, flat(-d / 2 - T / 2)); for (const s of [-1, 1]) wall(d, [], (z, l, a, b, c) => k.box(T, b - a, l, c, s * (w / 2 + T / 2), (a + b) / 2, z))
    for (const s of [-1, 1]) { k.box(.05, .14, d, look.dark, s * (w / 2 - .02), .07, 0); k.box(.05, .07, d, look.dark, s * (w / 2 - .02), low, 0) } k.box(w, .07, .05, look.dark, 0, low, -d / 2 + .02); k.box(w, .14, .05, look.dark, 0, .07, -d / 2 + .02)
    for (const [side, l] of [[1, p.wins], [-1, p.back]]) for (const [a, b, y0, y1] of l) { const z = side * (d / 2 + .06), c = look.dark, m = (a + b) / 2, n = Math.max(1, Math.round((b - a) / 1.5)); for (const y of [y0, y1]) k.box(b - a + .12, .09, .2, c, m, y, z); for (let i = 0; i <= n; i++) k.box(i % n ? .05 : .1, y1 - y0, .16, c, a + (b - a) * i / n, (y0 + y1) / 2, z); if (y1 > 4) k.box(b - a, .05, .1, c, m, y0 + (y1 - y0) * .62, z); k.box(b - a + .2, .05, .34, look.wood, m, y0 - .02, side * (d / 2 - .1)) }
    // The door: a wooden frame and a pane that shows the street.
    { const x = p.door, z = d / 2 + .08; for (const s of [-1, 1]) { k.box(.1, 2.45, .3, look.dark, x + s * .62, 1.22, z); k.box(.12, 2.3, .06, look.wood, x + s * .5, 1.18, z) } k.box(1.34, .12, .3, look.dark, x, 2.46, z); k.box(1, .55, .06, look.wood, x, .3, z); k.box(1, .1, .06, look.wood, x, 2.3, z); k.cyl(.02, .02, .4, '#c9a24a', x + .42, 1.15, z - .08); k.box(1.5, .015, 1, look.low, x, .008, d / 2 - .55); this.sign('Way out', x, 2.78, d / 2 - .03, Math.PI, 1, '#1c2a24', '#e9ffd9') }
  }
  sign(text, x, y, z, yaw, w, bg, fg, h = w * .22) { this.signs.push({ text, x, y, z, yaw, w, h, bg, fg }) }
  lettering() {
    const l = this.signs, cols = 2, rows = Math.ceil(l.length / cols), W = 512, H = 112, c = document.createElement('canvas'), g = c.getContext('2d'), pos = [], uv = [], idx = []; c.width = W * cols; c.height = H * rows; g.textAlign = 'center'; g.textBaseline = 'middle'
    l.forEach((s, i) => { const a = i % cols * W, b = (i / cols | 0) * H, lines = s.text.split('\n'); g.fillStyle = s.bg; g.fillRect(a, b, W, H); g.fillStyle = s.fg; g.font = `800 ${lines.length > 1 ? 40 : 62}px ${FONT}`; lines.forEach((t, n) => g.fillText(t, a + W / 2, b + H / 2 + 5 + (n - (lines.length - 1) / 2) * 46, W - 36)); const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), o = i * 4; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(s.x + (u - .5) * s.w * cy, s.y + (v - .5) * s.h, s.z - (u - .5) * s.w * sy); uv.push((a + 2 + u * (W - 4)) / c.width, 1 - (b + 2 + (1 - v) * (H - 4)) / c.height) } idx.push(o, o + 1, o + 2, o, o + 2, o + 3) })
    this.sheet = new THREE.CanvasTexture(c); this.sheet.anisotropy = 4; const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); m.setIndex(idx); return m
  }
  // ---- Furniture ----
  counter(i, l) { const { k } = this; k.box(i.w, i.h - .06, i.d, l.low, i.x, (i.h - .06) / 2, i.z); k.box(i.w + .06, .06, i.d + .12, l.wood, i.x, i.h - .03, i.z); for (let x = -i.w / 2 + .3; x < i.w / 2; x += .6) k.box(.04, i.h - .16, .03, l.dark, i.x + x, i.h / 2, i.z + i.d / 2 + .01) }
  desk(i, l) { const { k } = this; this.counter(i, l); k.box(.5, .02, .36, '#d8cbb2', i.x - .9, i.h + .01, i.z); for (let n = 0; n < 4; n++) k.box(.3, .05, .22, SPINES[n * 3 % 10], i.x + 1.1, i.h + .03 + n * .052, i.z, 0, n * .2); k.cyl(.02, .03, .3, '#a8823a', i.x + .3, i.h + .15, i.z); k.cyl(.16, .2, .12, '#2f6b4a', i.x + .3, i.h + .34, i.z); this.sign('Desk', i.x, 2.5, i.z, Math.PI, 1.6, '#3b271b', '#ffe9c9'); this.sign('Desk', i.x, 2.5, i.z - .01, Math.PI, 1.6, '#3b271b', '#ffe9c9') }
  case(i, l) { const { k } = this; k.box(i.w, .5, i.d, l.low, i.x, .25, i.z); for (const y of [.52, .9]) { k.box(i.w, .03, i.d, '#d9d2c4', i.x, y, i.z); for (let n = 0; n < 10; n++) { const x = i.x - .6 + n % 5 * .3, z = i.z + (n > 4 ? .2 : -.12); k.ball(.085, ['#c98a4b', '#8a4f2c', '#e6c48c', '#b5533f'][(n + (y > .6)) % 4], x, y + .06, z, .7) } } for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(.03, i.h - .5, .03, l.dark, i.x + x * (i.w / 2 - .02), (i.h + .5) / 2, i.z + z * (i.d / 2 - .02)); k.box(i.w, .04, i.d, l.wood, i.x, i.h, i.z); this.lit.box(i.w - .1, .02, .04, '#fff', i.x, i.h - .04, i.z + .3) }
  half(i, l) { this.k.box(i.w, i.h, i.d, l.low, i.x, i.h / 2, i.z).box(i.w + .06, .05, i.d + .04, l.wood, i.x, i.h, i.z) }
  table(i, l) { this.k.cyl(.42, .42, .04, l.wood, i.x, i.h, i.z, 0, 0, 0, 28).cyl(.035, .035, i.h, l.dark, i.x, i.h / 2, i.z).cyl(.24, .26, .03, l.dark, i.x, .02, i.z, 0, 0, 0, 20).cyl(.04, .034, .08, '#f1efe9', i.x + .16, i.h + .06, i.z + .1).cyl(.035, .035, .03, '#d8a24a', i.x - .05, i.h + .035, i.z - .12) }
  chair(i, l) { const { k } = this, s = Math.sin(i.yaw), c = Math.cos(i.yaw), put = (u, v) => [i.x + u * c + v * s, i.z - u * s + v * c]; k.box(.42, .05, .42, l.seat, i.x, .44, i.z, 0, i.yaw); for (const [u, v] of [[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]]) { const [x, z] = put(u, v), h = v > 0 ? .92 : .44; k.box(.035, h, .035, l.dark, x, h / 2, z, 0, i.yaw) } const [x, z] = put(0, .18); k.box(.36, .2, .03, l.wood, x, .78, z, 0, i.yaw) }
  stool(i, l) { const { k } = this; k.cyl(.18, .18, .06, l.seat, i.x, .64, i.z, 0, 0, 0, 20); for (const a of [.8, 2.4, 3.9, 5.5]) k.cyl(.016, .02, .64, l.dark, i.x + Math.cos(a) * .14, .32, i.z + Math.sin(a) * .14, 0, 0, 0, 6) }
  armchair(i, l) { const { k } = this, s = Math.sin(i.yaw), c = Math.cos(i.yaw), b = (w, h, d, u, y, v, col = l.seat) => k.soft(w, h, d, .06, col, i.x + u * c + v * s, y, i.z - u * s + v * c, 0, i.yaw); b(.76, .26, .72, 0, .28, 0); b(.76, .62, .18, 0, .66, .34); for (const u of [-1, 1]) b(.16, .46, .72, u * .38, .38, 0); b(.52, .1, .5, 0, .43, -.04, '#d8cbb2') }
  bar(i, l) { this.k.box(i.w, .06, i.d, l.wood, i.x, i.h, i.z); for (const s of [-1, 0, 1]) this.k.box(.06, i.h, i.d - .1, l.dark, i.x + s * (i.w / 2 - .1), i.h / 2, i.z) }
  // A Christmas tree with its own lights, and lights strung along the walls under the ceiling.
  xmas(i) { const f = i.h / 2.3; fir(this.k, i.h, i.x, i.z); for (let n = 0; n < 34; n++) { const t = n / 34, a = n * 2.4, r = (.66 - t * .52) * f; bead(this.fairy, .028, FAIRY[n % 5], i.x + Math.cos(a) * r, (.68 + t * 1.55) * f, i.z + Math.sin(a) * r) } }
  garland(p) { const y = p.h - .32, x = p.w / 2 - .06, z = p.d / 2 - .06, run = (a, b, n, k) => { for (let s = 0; s <= n; s++) { const t = s / n; bead(this.fairy, .042, FAIRY[(s + k) % 5], a[0] + (b[0] - a[0]) * t, y - Math.abs(Math.sin(t * Math.PI * Math.round(n / 9))) * .22, a[1] + (b[1] - a[1]) * t) } }
    run([-x, -z], [x, -z], Math.round(p.w * 4), 0); run([-x, -z], [-x, z], Math.round(p.d * 4), 1); run([x, -z], [x, z], Math.round(p.d * 4), 2) }
  plant(i) { const { k } = this; k.cyl(.24, .18, .4, '#b5653f', i.x, .2, i.z, 0, 0, 0, 18); k.cyl(.02, .03, .6, '#5b3d28', i.x, .65, i.z); for (let n = 0; n < 26; n++) { const a = n * 2.4, r = .08 + hash(n) * .3; k.add(once('leaf', () => new THREE.SphereGeometry(.1, 7, 5).scale(1, .25, 1.8)), n % 3 ? '#4f7a45' : '#6b9450', i.x + Math.cos(a) * r, .7 + hash(n * 3) * .75, i.z + Math.sin(a) * r, .5, -a, .3) } }
  fire(i, l) { const { k } = this, x = i.x; k.box(i.w, 1.15, .42, '#8a5a48', x, .57, i.z - .78); k.box(i.w, 1.15, .42, '#8a5a48', x, .57, i.z + .78); k.box(i.w, .3, i.d, '#8a5a48', x, 1.2, i.z); k.box(i.w - .1, i.h - 1.35, 1.5, '#7d5242', x + .05, (i.h + 1.35) / 2, i.z); k.box(i.w + .16, .08, i.d + .2, l.wood, x - .04, 1.39, i.z); k.box(.1, 1.1, 1.2, '#1a1412', x + .24, .55, i.z); k.box(i.w + .5, .05, i.d, '#5a4a42', x - .22, .025, i.z); for (let n = 0; n < 3; n++) k.cyl(.07, .07, .8, '#4a3020', x - .02 + n * .06, .14 + n * .09, i.z, Math.PI / 2, 0, n * .3 - .3); for (let n = 0; n < 5; n++) k.ball(.06, ['#d97757', '#e0b040'][n % 2], x - .1, 1.49, i.z - .7 + n * .34); this.flames = Array.from({ length: 5 }, (_, n) => { const m = new THREE.Mesh(new THREE.ConeGeometry(.13, .55, 7).translate(0, .27, 0), glow(4, 1.5 - n * .12, .25)); m.position.set(x - .02, .16, i.z - .28 + n * .14); this.scene.add(m); return m }) }
  long(i, l) { const { k, lit } = this; k.box(i.w, .07, i.d, l.wood, i.x, i.h, i.z); for (const s of [-1, 1]) for (const e of [-1, 1]) k.box(.1, i.h, .1, l.dark, i.x + s * (i.w / 2 - .1), i.h / 2, i.z + e * (i.d / 2 - .12)); k.box(.06, .3, i.d - .3, l.dark, i.x, .5, i.z); for (const z of [-1.4, 1.4]) { k.cyl(.08, .1, .03, '#a8823a', i.x, i.h + .05, i.z + z); k.cyl(.015, .015, .42, '#a8823a', i.x, i.h + .25, i.z + z); k.add(new THREE.CylinderGeometry(.12, .12, .5, 14, 1, true, 0, Math.PI), '#2f7a50', i.x, i.h + .44, i.z + z, Math.PI / 2, 0, -Math.PI / 2); lit.box(.08, .02, .42, '#ffffff', i.x, i.h + .44, i.z + z) } for (let n = 0; n < 7; n++) { const s = n % 2 ? 1 : -1; k.box(.24, .03, .3, SPINES[(n * 3 + this.place.seed) % 10], i.x + s * .38, i.h + .05, i.z - 2.9 + n * .95, 0, hash(n) - .5) } }
  *stack(i, l) { const { k, bits } = this; k.box(.05, i.h, i.d, l.dark, i.x, i.h / 2, i.z); for (const e of [-1, 1]) k.box(i.w, i.h + .05, .06, l.wood, i.x, i.h / 2, i.z + e * (i.d / 2 - .03)); k.box(i.w + .06, .06, i.d + .04, l.wood, i.x, i.h + .03, i.z); for (let r = 0; r < 5; r++) { const y = .12 + r * .44; k.box(i.w - .04, .03, i.d, l.wood, i.x, y, i.z); for (const s of [-1, 1]) books(bits, i.x + s * .19, i.z, i.d - .1, y + .015, s * Math.PI / 2, i.x * 10 + r * 3 + s + 200, .26); yield } this.sign(i.name, i.x, 1.95, i.z + i.d / 2 + .012, 0, .66, '#3b271b', '#ffe9c9', .2) }
  globe(i, l) { const { k } = this; k.cyl(.2, .28, .06, l.dark, i.x, .03, i.z, 0, 0, 0, 18); k.cyl(.03, .03, .6, l.dark, i.x, .33, i.z); k.ball(.38, '#3f7288', i.x, .95, i.z); for (let n = 0; n < 9; n++) { const a = n * 2.1, b = hash(n * 5) * 1.6 - .8; k.add(new THREE.SphereGeometry(.14, 8, 6).scale(1, 1, .25), '#a9a05c', i.x + Math.sin(a) * Math.cos(b) * .355, .95 + Math.sin(b) * .355, i.z + Math.cos(a) * Math.cos(b) * .355, -b, a, 0) } k.add(new THREE.TorusGeometry(.43, .02, 6, 32), '#a8823a', i.x, .95, i.z, 0, .4, 0) }
  cards(i, l) { const { k } = this; k.box(i.w, i.h, i.d, l.wood, i.x, i.h / 2, i.z); for (let a = 0; a < 7; a++) for (let b = 0; b < 4; b++) { k.box(.32, .24, .02, l.low, i.x - 1.11 + a * .37, .25 + b * .29, i.z - i.d / 2 - .01); k.box(.08, .03, .03, '#c9a24a', i.x - 1.11 + a * .37, .25 + b * .29, i.z - i.d / 2 - .03) } }
  till(i, l) { const { k } = this; k.box(i.w, i.h, i.d, l.low, i.x, i.h / 2, i.z); k.box(i.w + .04, .04, i.d + .04, '#d9d6cd', i.x, i.h, i.z); k.box(.5, .02, i.d * .55, '#22252a', i.x - .1, i.h + .025, i.z + .4); k.box(.32, .28, .3, '#2b2e34', i.x + .18, i.h + .16, i.z - .7); k.box(.03, 1.5, .03, l.dark, i.x + .38, i.h + .7, i.z - 1.1); this.sign(i.shut ? 'Closed' : 'Till', i.x, 2.62, i.z - 1.1, 0, .9, i.shut ? '#6b6b6b' : '#1f5a3c', '#fff'); this.sign(i.shut ? 'Closed' : 'Till', i.x, 2.62, i.z - 1.11, Math.PI, .9, i.shut ? '#6b6b6b' : '#1f5a3c', '#fff') }
  goods(x, z, len, y, yaw, seed, colors, w = .13, h = .2, d = .3) { const s = Math.sin(yaw), k = Math.cos(yaw), n = len / (w + .02) | 0; for (let i = 0; i < n; i++) { const e = hash(seed * 71 + i * 3); if (e < .05) continue; const u = (i + .5) * (w + .02) - len / 2; this.bits.box(w, h * (.9 + e * .15), d, colors[(i / 5 | 0) % colors.length], x + u * k, y, z - u * s, yaw) } }
  *aisle(i, l) { const { k } = this, [a, b] = { '-4.5': [['Tins', ['#b5533f', '#c79a4a', '#e6d9b8', '#7a2f3a']], ['Soup', ['#b4372c', '#e8e2d4', '#c9552f']]], '-1': [['Biscuits', ['#4f86c6', '#d9a51f', '#7a6bd0']], ['Cocoa', ['#5a3422', '#7a4a2c', '#d8b36a']]], '2.5': [['Pasta', ['#e6c25a', '#3f5f9a', '#d9d2c4']], ['Tea', ['#5f8a5a', '#a8452f', '#2f6b67', '#e0b040']]] }[i.x]; k.box(.05, i.h, i.d, '#cfcabf', i.x, i.h / 2, i.z); k.box(i.w, .16, i.d, l.dark, i.x, .08, i.z); for (const e of [-1, 1]) k.box(i.w, i.h, .04, l.low, i.x, i.h / 2, i.z + e * i.d / 2); for (let r = 0; r < 4; r++) { const y = .17 + r * .4; if (r) k.box(i.w - .06, .025, i.d, '#e4e0d6', i.x, y - .02, i.z); for (const [s, [, c]] of [[-1, a], [1, b]]) this.goods(i.x + s * .3, i.z, i.d - .1, y, s * Math.PI / 2, i.x * 9 + r + s * 40, c, .12 + r % 2 * .05, .25); yield }
    for (const [s, [n]] of [[-1, a], [1, b]]) this.sign(n, i.x + s * .52, i.h + .22, i.z + (s > 0 ? 1 : 1), s * Math.PI / 2, 1.3, '#1f5a3c', '#fff'); k.box(.98, .34, .02, '#1f5a3c', i.x, i.h + .22, i.z + i.d / 2 - .3); }
  fridge(i, l) { const { k } = this; k.box(i.w, .3, i.d, l.dark, i.x, .15, i.z); k.box(i.w, .24, i.d, '#e4e0d6', i.x, i.h - .12, i.z); k.box(i.w, i.h, .06, '#dfe6ea', i.x, i.h / 2, i.z - i.d / 2 + .04); for (let n = 0; n <= 7; n++) k.box(.06, i.h, i.d, '#cfd6da', i.x - i.w / 2 + n * i.w / 7, i.h / 2, i.z); for (let r = 0; r < 4; r++) { const y = .32 + r * .44; k.box(i.w, .02, i.d - .1, '#eef3f5', i.x, y, i.z); this.goods(i.x - i.w / 4, i.z + .05, i.w / 2 - .2, y + .01, 0, r + 400, ['#f4f7fb', '#4f86c6', '#f4f7fb', '#c9552f'], .13, .3, .5); this.goods(i.x + i.w / 4, i.z + .05, i.w / 2 - .2, y + .01, 0, r + 500, ['#e6b84a', '#f0d890', '#d98a3a', '#f4efe0'], .2, .18, .5) } this.lit.box(i.w - .2, .03, .05, '#dff2ff', i.x, i.h - .26, i.z + i.d / 2 - .06); this.sign('Milk', -3.2, 2.62, i.z + .3, 0, 1.5, '#1f4a6b', '#fff'); this.sign('Cheese', 3.2, 2.62, i.z + .3, 0, 1.5, '#1f4a6b', '#fff') }
  *bread(i, l) { const { k } = this; k.box(.05, i.h, i.d, l.wood, i.x - i.w / 2 + .03, i.h / 2, i.z); for (const e of [-1, 1]) k.box(i.w, i.h, .05, l.wood, i.x, i.h / 2, i.z + e * i.d / 2); for (let r = 0; r < 4; r++) { const y = .3 + r * .46; k.box(i.w, .03, i.d, l.wood, i.x + .02, y, i.z, 0, 0, -.12); for (let n = 0; n < 11; n++) k.add(once('loaf' + r % 2, () => new THREE.CapsuleGeometry(.085, r % 2 ? .34 : .16, 4, 8)), ['#c98a4b', '#b5763a', '#dba869'][(n + r) % 3], i.x + .04, y + .12, i.z - 1.85 + n * .37, 0, 0, Math.PI / 2 - .12); yield } this.sign('Bread', i.x + i.w / 2, 2.25, i.z, Math.PI / 2, 1.5, '#5a3422', '#ffe9c9') }
  *fruit(i, l) { const { k } = this; k.box(i.w, .7, i.d, l.wood, i.x, .35, i.z); for (const [q, [n, a, b]] of [['Apples', '#b4372c', '#7f9a3a'], ['Oranges', '#e08a2a', '#e6c23a']].entries()) { for (const s of [0, 1]) { const z = i.z + (q ? -1 : 1) * 1.1 + (s ? .52 : -.52); k.box(i.w - .1, .06, .96, l.dark, i.x, .74, z, 0, 0, -.0); for (let u = 0; u < 9; u++) for (let v = 0; v < 5; v++) k.add(once('fruit', () => new THREE.SphereGeometry(.088, 8, 6)), s ? b : a, i.x - .7 + u * .175 + v % 2 * .06, .84 + (u + v) % 2 * .05 + hash(u * 5 + v) * .03, z - .36 + v * .18); yield } this.sign(n, i.x - i.w / 2 + .1, 1.42, i.z + (q ? -1.1 : 1.1), -Math.PI / 2, 1.2, '#2f6b3a', '#fff'); k.box(.04, .7, .04, l.dark, i.x - i.w / 2 + .14, 1.06, i.z + (q ? -1.1 : 1.1)) } }
  gear(i, l) { const { k } = this; k.box(i.w, i.h, .08, l.wood, i.x, i.h / 2, i.z + .3); k.box(i.w, .08, i.d, l.wood, i.x, .4, i.z); for (let n = 0; n < 6; n++) { const x = i.x - 1.3 + n * .22, c = ['#6b4a30', '#2b2f38', '#a8452f'][n / 2 | 0]; k.soft(.13, .14, .32, .04, c, x, .52, i.z - .05); k.cyl(.07, .065, .3, c, x, .72, i.z + .06) } for (let n = 0; n < 3; n++) { const x = i.x + .45 + n * .42; k.cyl(.018, .018, 1.2, '#b08a5c', x, 1.3, i.z + .2); k.box(.32, .4, .03, ['#c44f6d', '#4f86c6', '#e0b040'][n], x, .75, i.z + .16, .12) } this.sign('Winter gear', i.x, 2.2, i.z - .02, Math.PI, 2, '#a8452f', '#fff') }
  // ---- What only one kind of room has ----
  hang(x, y, z, h, r, color) { this.k.cyl(.008, .008, h - y - .1, '#1c1c20', x, (h + y + .1) / 2, z, 0, 0, 0, 5); this.k.add(new THREE.CylinderGeometry(.05, r, r * .75, 22, 1, true), color, x, y + r * .4, z).add(inner(new THREE.CylinderGeometry(.048, r * .98, r * .74, 22, 1, true)), color, x, y + r * .4, z); this.lit.ball(r * .36, '#fff', x, y + .02, z) }
  cafe(p, l) {
    const { k } = this, z = -p.d / 2, dark = l.dark
    // A shade over every table, two over the counter and one over each window bar.
    for (const i of p.items) if (i.t === 'table') this.hang(i.x, 2.4, i.z, p.h, .2, l.seat); else if (i.t === 'bar') this.hang(i.x, 2.7, i.z - .6, p.h, .2, l.seat)
    for (const x of [-7, -3]) this.hang(x, 2.6, -4.2, p.h, .2, l.seat)
    for (let r = 0; r < 2; r++) { k.box(4, .05, .3, l.wood, -6.7, 1.55 + r * .5, z + .17); for (let n = 0; n < 14; n++) k.cyl(.045, .04, .1, ['#f1efe9', '#d8cbb2', l.seat][n % 3], -8.5 + n * .28, 1.63 + r * .5, z + .17) } k.box(8.4, .9, .5, l.low, -4.8, .45, z + .27); k.box(.85, .55, .45, '#b9bcc0', -6.4, 1.2, z + .3); k.box(.7, .1, .3, '#22252a', -6.4, 1.0, z + .5); k.cyl(.12, .12, .4, '#22252a', -5.4, 1.12, z + .3)
    this.sign(this.place.n, 4, 2.75, z + .04, 0, 3.4, l.low, '#fff4e2'); board(this.place).forEach((t, n) => this.sign(t, -2.7, 2.75 - n * .42, z + .04, 0, 2.5, '#23211f', '#f4f1ea', .4)); k.box(2.7, 1.8, .03, dark, -2.7, 2.33, z + .015)
    const art = ['#c9795f', '#5f8a8a', '#d8b36a', '#8a6a9a', '#6f8f5a']; for (let n = 0; n < 3; n++) { k.box(.9, .7, .04, dark, 2.9 + n * 1.1, 1.75, z + .03); k.box(.78, .58, .05, art[n], 2.9 + n * 1.1, 1.75, z + .035) }
    // More pictures down the long left wall, over the tables.
    for (const [n, q] of [-1.2, .6, 2.4].entries()) { k.box(.04, .8, 1, dark, -p.w / 2 + .03, 1.95, q); k.box(.05, .66, .86, art[(n + 3) % 5], -p.w / 2 + .035, 1.95, q) }
    k.cyl(1.7, 1.7, .012, l.seat, 7, .008, -1.2, 0, 0, 0, 40); k.cyl(1.5, 1.5, .016, '#d8cbb2', 7, .008, -1.2, 0, 0, 0, 40)
  }
  market(p, l) { for (const [x, , z] of p.lamps) { this.lit.box(2.2, .05, .2, '#ffffff', x, p.h - .06, z); this.k.box(2.3, .06, .3, '#b9bcc0', x, p.h - .02, z) } this.sign(this.place.n, 0, 3.4, -p.d / 2 + .04, 0, 5, l.low, '#fff', .85); for (let n = 0; n < 5; n++) { const x = -8.3 + n * .02, y = .2 + n * .07; this.k.box(.42, .05, .3, '#a8452f', x, y, 3.2).box(.42, .16, .02, '#c9552f', x, y + .08, 3.05).box(.42, .16, .02, '#c9552f', x, y + .08, 3.35) } }
  // Called when you walk in, and every frame while you stay.
  enter() { const p = this.plan; for (let i = 0; i < LAMPS; i++) light.lamp.value[i].set(...(p.lamps[i] || [0, 0, 0, 0])); light.lampC.value.set(p.cool ? '#fff4e4' : '#ffddb8'); light.base.value = p.cool ? .34 : .3; light.room.value.set(p.w / 2, p.h, p.d / 2) }
  update(t, sky, calm) {
    light.sky.value.copy(sky); if (this.flames) { this.flames.forEach((f, i) => { f.scale.y = calm ? 1 : .75 + Math.sin(t * (7 + i) + i * 2) * .22 + Math.sin(t * 17 + i) * .1; f.rotation.z = calm ? 0 : Math.sin(t * 5 + i) * .12 }); light.lamp.value[6].w = calm ? 1.5 : 1.45 + Math.sin(t * 9.1) * .12 + Math.sin(t * 23.7) * .08 }
    if (!calm) for (const [i, g] of [...this.staff, ...this.guests].entries()) { const u = g.userData; u.head.rotation.y = Math.sin(t * .4 + i * 2.1) * .35; if (i < this.staff.length) u.ar.rotation.x = .5 + Math.sin(t * 1.7 + i) * .3; else u.ar.rotation.x = .95 + Math.max(0, Math.sin(t * .5 + i * 1.7) - .8) * 4 }
  }
  drop() { this.gone = true; this.scene.traverse(o => { if (o.isSkinnedMesh) o.skeleton.dispose(); else if (o.geometry) o.geometry.dispose() }); this.sheet?.dispose() }
}
// The chalkboard: this café's own Christmas drink, the gingerbread latte, and a sweet.
const FAIRY = ['#ff4a3a', '#ffcf5a', '#4fd27a', '#5aa8ff', '#ff7ad0']
const board = (p) => { const m = menu(p), own = m.drinks.find(k => k.special); return [own, m.drinks.find(k => k.name === 'Gingerbread latte'), m.food[0]].map(k => `${k.name}  $${k.price}`) }
// The last few rooms are kept, so going back in is instant. `prepare` hands out a room that may still have work to do.
export function prepare(place) { let r = cache.get(place.i); if (r) cache.delete(place.i); else r = new Room(place); cache.set(place.i, r); if (cache.size > 4) { const [k, old] = cache.entries().next().value; cache.delete(k); old.drop() } return r }
export function room(place) { const r = prepare(place); r.work(); return r }
// One of everything a room is drawn with. Shown to the graphics card behind the start screen, because meeting a new material takes it a moment.
export function sampler() {
  const s = new THREE.Scene(), k = () => new Kit().box(1, 1, 1, '#fff').build(), add = (g, m) => { const x = new THREE.Mesh(g, m); s.add(x) }, c = document.createElement('canvas'); c.width = c.height = 4; const map = new THREE.CanvasTexture(c)
  add(k(), indoor); add(k(), outside); add(k(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); add(new THREE.PlaneGeometry(1, 1).deleteAttribute('normal'), poster(map)); add(k(), glow(1, 1, 1)); s.add(person('#2f3a36', '#efe9dd', indoorBody)); return s
}
