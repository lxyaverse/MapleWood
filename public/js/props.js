// Street furniture and landmarks, placed from the map.
import * as THREE from 'three'
import { K, hash, EDGE, HALF } from './config.js'
import { dress, LINEAR, pictured, redraw, U } from './materials.js'
import { Kit, bareTree, sedan, van, walker } from './shapes.js'

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0)
export const put = (mesh, i, x, y, z, yaw = 0, s = 1) => mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, yaw), S.setScalar(s)))
const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, ...o })
const FONT = '"Overpass", "Highway Gothic", "Arial Narrow", Arial, sans-serif'

// Repeated objects: one draw call for each kind, holding only the ones in view. Things that cast shadows also stay
// in while they are close, because a tree behind you still throws its shadow into the picture.
const kinds = [], view = new THREE.Frustum(), PV = new THREE.Matrix4(), last = new Float32Array(32), REACH = 120, CLOSE = 135
function instanced(scene, geo, mat, list, { shadow = true, far = 330, paint } = {}) {
  const n = list.length; if (!n) return; const m = new THREE.InstancedMesh(geo, mat, n), col = new THREE.Color(), at = new Float32Array(n * 4); geo.computeBoundingSphere(); const b = geo.boundingSphere, r = b.center.length() + b.radius
  list.forEach((l, i) => { put(m, i, l[0], l[1], l[2], l[3] || 0, l[4] || 1); at.set([l[0], l[1], l[2], r * (l[4] || 1)], i * 4); if (paint) m.setColorAt(i, col.set(l.p)) }); m.castShadow = m.receiveShadow = shadow; m.frustumCulled = false; m.matrixAutoUpdate = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m)
  kinds.push({ m, at, far: far + REACH, shadow, all: m.instanceMatrix.array.slice(), tint: m.instanceColor?.array.slice() })
}
// Call once a frame. Nothing is done while the camera stays where it is.
export function cull(cam) {
  cam.updateMatrixWorld(); const p = cam.projectionMatrix.elements, w = cam.matrixWorld.elements; let same = true; for (let i = 0; i < 16; i++) { const a = Math.fround(p[i]), b = Math.fround(w[i]); if (last[i] !== a || last[i + 16] !== b) { same = false; last[i] = a; last[i + 16] = b } } if (same) return
  const f = view.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).planes, x = w[12], y = w[13], z = w[14]
  for (const { m, at, far, shadow, all, tint } of kinds) {
    const out = m.instanceMatrix.array, tone = m.instanceColor?.array; let n = 0
    for (let i = 0, j = 0; i < at.length; i += 4, j++) {
      const px = at[i], py = at[i + 1], pz = at[i + 2], r = at[i + 3], d = (px - x) ** 2 + (pz - z) ** 2; if (d > far * far) continue
      if (!(shadow && d < CLOSE * CLOSE)) { let inside = true; for (let k = 0; k < 5 && inside; k++) { const { normal: q, constant: c } = f[k]; if (q.x * px + q.y * py + q.z * pz + c < -r) inside = false } if (!inside) continue }
      for (let k = 0, o = j * 16, t = n * 16; k < 16; k++) out[t + k] = all[o + k]; if (tone) { tone[n * 3] = tint[j * 3]; tone[n * 3 + 1] = tint[j * 3 + 1]; tone[n * 3 + 2] = tint[j * 3 + 2] } n++
    }
    m.count = n; m.visible = n > 0; const a = m.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true; if (tone) { const c = m.instanceColor; c.clearUpdateRanges(); c.addUpdateRange(0, n * 3); c.needsUpdate = true }
  }
}
// Soft glows: one point cloud for every lamp in the city.
function glows(scene, list, quality) {
  const n = list.length, p = new Float32Array(n * 3), c = new Float32Array(n * 4), col = new THREE.Color(); list.forEach((l, i) => { p.set(l.slice(0, 3), i * 3); col.set(l[3]); c.set([col.r, col.g, col.b, l[4]], i * 4) })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('c', new THREE.BufferAttribute(c, 4)); const u = { ...U, px: { value: 700 } }
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 c; uniform float px, uNight; varying vec4 v; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_Position.z -= .002 * gl_Position.w; gl_PointSize = min(c.w * px / -m.z, 220.); v = vec4(c.rgb, (.22 + .78 * uNight) * (1. - smoothstep(180., 420., -m.z)) * smoothstep(1.2, 2.4, gl_PointSize)); }',
    fragmentShader: `varying vec4 v; void main(){ float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard; float a = pow(1. - d, 2.6) * .55 + smoothstep(.16, .05, d) * .9; gl_FragColor = vec4(v.rgb * a * v.a, 1.); }` })); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); return u
}
// Many small pictures on one sheet. The drawing is dropped once the graphics card has it, and made again if that ever loses it.
export function atlas(w, h, cols, rows, draw) {
  const t = new THREE.Texture(); t.anisotropy = 8; const paint = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w / cols, h / rows); t.image = c; t.onUpdate = () => { t.onUpdate = t.image = null; c.width = c.height = 0 }; t.needsUpdate = true }
  redraw.push(paint); paint(); return t
}
// Flat panels sharing one texture atlas. Each: [x, y, z, yaw, w, h, cell]
function panels(scene, list, cols, rows, mat) {
  const pos = [], uv = [], nor = [], idx = [], id = []
  list.forEach(([x, y, z, yaw, w, h, cell], i) => { const c = Math.cos(yaw), s = -Math.sin(yaw), nx = Math.sin(yaw), nz = Math.cos(yaw), a = cell % cols, b = Math.floor(cell / cols); for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(x + (u - .5) * w * c, y + (v - .5) * h, z + (u - .5) * w * s); uv.push((a + u) / cols, 1 - (b + 1 - v) / rows); nor.push(nx, 0, nz); id.push(i) } const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3) })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('pid', new THREE.Float32BufferAttribute(id, 1)); g.setIndex(idx); const m = new THREE.Mesh(g, mat); scene.add(m); return m
}

// The street signs and the billboards. They need only the map and the lettering, so they can be drawn before anything else is worked out.
export function drawSheets(d) {
  const names = [...new Set(d.streets.flatMap(s => s.ax ? [s.n] : ['West ' + s.n, 'East ' + s.n]))], streets = atlas(1024, 2048, 2, 20, (g, w, h) => names.forEach((n, i) => { const x = i % 2 * w, y = Math.floor(i / 2) * h; g.fillStyle = '#0c5a3a'; g.fillRect(x, y, w, h); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(x + 6, y + 6, w - 12, h - 12); g.fillStyle = '#fff'; g.font = `800 58px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n.replace('Street', 'St').replace('Avenue', 'Av').replace('West', 'W').replace('East', 'E'), x + w / 2, y + h / 2 + 6, w - 30) }))
  const ads = [['LET IT', 'SNOW', '#d8432b', '#fff4e2'], ['HOT', 'COCOA', '#4a2413', '#ffcf8f'], ['SNOW DAY', 'NO SCHOOL', '#1f6f8b', '#f2fbff'], ['PLOW', 'ON', '#f0a51e', '#1c1712'], ['WARM', 'SOCKS', '#7a2f57', '#ffd7ea'], ['SKATE', 'TONIGHT', '#10243f', '#8fe3ff'], ['SOUP', 'OPEN LATE', '#0f5b46', '#e9ffd9'], ['GOLDEN', 'HOUR', '#b36a22', '#fff0cf']]
  const tex = atlas(2048, 1024, 4, 2, (g, w, h) => ads.forEach(([a, b, bg, fg], i) => { const x = i % 4 * w, y = (i / 4 | 0) * h; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = bg; g.fillRect(x, y, w, h); g.fillStyle = fg; g.globalAlpha = .16; if (i % 3 === 0) for (let k = 0; k < 14; k++) { g.beginPath(); g.arc(x + hash(i * 40 + k) * w, y + hash(i * 77 + k) * h, 14 + hash(k + i) * 50, 0, 7); g.fill() } else if (i % 3 === 1) for (let k = -4; k < 12; k++) { g.save(); g.translate(x + k * 70, y); g.rotate(.5); g.fillRect(0, -100, 30, 900); g.restore() } else for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + w / 2, y + h * .95, 90 + k * 85, Math.PI, 0); g.lineWidth = 26; g.strokeStyle = fg; g.stroke() } g.globalAlpha = 1; g.textAlign = 'center'; const fit = (t, py, max) => { let s = max; do { g.font = `800 ${s}px ${FONT}`; s -= 6 } while (g.measureText(t).width > w - 56); g.fillText(t, x + w / 2, py) }; fit(a, y + h * .45, 170); fit(b, y + h * .8, 170); g.restore() }))
  return { names, streets, ads: tex }
}
export function makeProps(scene, city, light, quality, sheets) {
  const glow = [], lamps = [], out = { glow }, free = (x, z, r = .6) => city.kindAt(x, z) !== K.ROAD && city.wall(x, z) > r && Math.abs(x) < 508 && Math.abs(z) < 508
  // Street lamps, staggered on both kerbs.
  for (const s of city.streets) for (let a = -486, i = 0; a < 490; a += 17, i++) {
    const side = i % 2 ? 1 : -1, [x, z] = city.at(s, a), o = side * (s.w / 2 + .9), px = x + (s.ax ? o : 0), pz = z + (s.ax ? 0 : o); if (!free(px, pz, .4) || city.kindAt(x, z) !== K.ROAD || lamps.some(l => Math.abs(l[0] - px) + Math.abs(l[2] - pz) < 9)) continue
    const yaw = s.ax ? (side > 0 ? Math.PI / 2 : -Math.PI / 2) : (side > 0 ? 0 : Math.PI); lamps.push([px, .14, pz, yaw]); const hx = px - Math.sin(yaw) * 2, hz = pz - Math.cos(yaw) * 2; glow.push([hx, 7.65, hz, '#ffb066', 2.3]); light.add(hx, hz, 13, '#ff9d4d', .62)
  }
  const pole = new Kit().cyl(.06, .11, 7.6, '#24272a', 0, 3.8, 0, 0, 0, 0, 7).cyl(.16, .2, .8, '#1d2023', 0, .4, 0, 0, 0, 0, 8).cyl(.045, .05, 2.1, '#24272a', 0, 7.75, -1, Math.PI / 2 + .08, 0, 0, 6).box(.3, .12, .62, '#24272a', 0, 7.82, -2).build()
  instanced(scene, pole, dress(std(), { cap: .95 }), lamps, { shadow: false }); instanced(scene, new Kit().box(.22, .05, .46, '#ffd9a6', 0, 7.74, -2).build(), new THREE.MeshBasicMaterial({ vertexColors: true, color: '#ffffff' }), lamps, { shadow: false })
  // Trees stand where the city's trees stand.
  const trees = [[], [], []], td = city.d.trees; for (let i = 0; i < td.length; i += 2) { const x = td[i], z = td[i + 1]; if (!free(x, z, 1)) continue; const h = hash(i); trees[i / 2 % 3].push([x, .1, z, h * 6.3, .8 + h * .45]); city.addObstacle(x, z, .28); if (h > .45) for (let k = 0; k < 9; k++) { const a = k * 2.4, r = .5 + hash(i * 31 + k) * 1.8; glow.push([x + Math.cos(a) * r, 3 + hash(i * 17 + k) * 2.6, z + Math.sin(a) * r, k % 5 ? '#ffce85' : '#fff1d8', .34]) } if (h > .45) light.add(x, z, 6, '#ffb765', .28) }
  const bark = dress(std({ roughness: .95 }), { cap: 1, low: .4 }); trees.forEach((l, i) => instanced(scene, bareTree(i + 2), bark, l, { far: 260 }))
  // Signals and street-name signs at every crossing.
  const sig = [], sw = [], { names } = sheets, signs = []; out.bulbs = []
  for (const c of city.cross) {
    if (Math.abs(c.x) > 500 || Math.abs(c.z) > 495 || c.b.n === 'Broadway') continue
    const w = c.b.w / 2 + 1.1, h = c.a.w / 2 + 1.1
    for (const [sx, sz] of [[1, 1], [-1, -1]]) { const x = c.x + sx * w, z = c.z + sz * h; if (!free(x, z, .3)) continue; sig.push([x, .14, z, sx > 0 ? 0 : Math.PI]); out.bulbs.push([x - sx * 3.1, z, c.b.ax, 1, sx], [x, z - sz * 1.2, 0, 0, sz]); signs.push([x, 3.95, z + .1 * sz, 0, 2.3, .5, names.indexOf(city.name(c.a, x))], [x, 3.95, z + .1 * sz, Math.PI, 2.3, .5, names.indexOf(city.name(c.a, x))], [x + .1 * sx, 4.5, z, Math.PI / 2, 2.3, .5, names.indexOf(c.b.n)], [x + .1 * sx, 4.5, z, -Math.PI / 2, 2.3, .5, names.indexOf(c.b.n)]) }
  }
  const mast = new Kit().cyl(.08, .12, 6, '#2a2c2e', 0, 3, 0, 0, 0, 0, 8).cyl(.05, .06, 3.6, '#2a2c2e', -1.7, 5.9, 0, 0, 0, Math.PI / 2, 6).box(.36, 1.05, .32, '#d9a51f', -3.1, 5.3, 0).box(.32, 1.05, .36, '#d9a51f', 0, 3.1, -1.2 + .85).build(); instanced(scene, mast, dress(std(), { cap: 1 }), sig, { shadow: false })
  out.bulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(.125, 8, 6), new THREE.MeshBasicMaterial(), out.bulbs.length * 6); scene.add(out.bulbMesh); out.bulbMesh.frustumCulled = false
  { let i = 0; const col = new THREE.Color(); for (const b of out.bulbs) { const mastHead = b[3] === 1, x = b[0], z = mastHead ? b[1] : b[1] + b[4] * .85 - 0; for (const f of [-1, 1]) for (let k = 0; k < 3; k++) { if (mastHead) put(out.bulbMesh, i, x, 5.78 - k * .33, z + f * .17); else put(out.bulbMesh, i, x + f * .17, 3.58 - k * .33, z); out.bulbMesh.setColorAt(i++, col.set('#111')) } } }
  out.setSignals = (avenueGreen, amber) => { if (out.last === avenueGreen + ':' + amber) return; out.last = avenueGreen + ':' + amber; const col = new THREE.Color(); let i = 0; for (const b of out.bulbs) { const go = b[3] === 1 ? avenueGreen : !avenueGreen, on = amber && go ? 1 : go ? 2 : 0; for (let f = 0; f < 2; f++) for (let k = 0; k < 3; k++) out.bulbMesh.setColorAt(i++, k === on ? col.setRGB(...[[3.2, .25, .15], [3, 1.6, .15], [.3, 3, 1.1]][k]) : col.setRGB(.05, .045, .04)) } out.bulbMesh.instanceColor.needsUpdate = true }
  panels(scene, signs, 2, 20, pictured(dress(new THREE.MeshStandardMaterial({ roughness: .5, map: sheets.streets }), { cap: 0, glow: .35 })))
  // Real shop names, moved from their map point onto the nearest wall.
  const shops = city.shops = []
  for (const p of city.d.places) { let { x, z } = p; for (let i = 0; i < 6; i++) { const d = city.wall(x, z) - .25; if (Math.abs(d) < .05) break; const [a, b] = city.normal(x, z); x -= a * d; z -= b * d } if (Math.abs(city.wall(x, z) - .25) > .4 || Math.hypot(x - p.x, z - p.z) > 26 || Math.abs(x) > 480 || Math.abs(z) > 485) continue; const [nx, nz] = city.normal(x, z), sx = x + nx * 3, sz = z + nz * 3; if (city.wall(sx, sz) < 1.5 || Math.max(Math.abs(nx), Math.abs(nz)) < .9) continue; if (shops.some(s => Math.hypot(s.wx - x, s.wz - z) < 5)) continue; shops.push({ n: p.n, k: p.k, wx: x, wz: z, x: sx, z: sz, nx, nz }) }
  shops.length = Math.min(shops.length, 192); const SR = 48
  panels(scene, shops.map((s, i) => [s.wx + s.nx * .12, 4.32, s.wz + s.nz * .12, Math.atan2(s.nx, s.nz), 4.4, .69, i]), 4, SR, pictured(new THREE.MeshBasicMaterial({ map: atlas(2048, 48 * SR, 4, SR, (g, w, h) => shops.forEach((s, i) => { const x = i % 4 * w, y = Math.floor(i / 4) * h, c = [['#7d1f18', '#ffe9c9'], ['#17362f', '#f6e7c4'], ['#1c1c20', '#ffd08a'], ['#efe6d2', '#33241a'], ['#23365a', '#fff']][i % 5]; g.fillStyle = c[0]; g.fillRect(x, y, w, h); g.fillStyle = c[1]; g.font = `700 30px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.n, x + w / 2, y + h / 2 + 3, w - 24) })) })))
  for (const s of shops) light.add(s.x, s.z, 8, '#ffc07a', .34)
  parked(scene, city, out); billboards(scene, city, light, sheets.ads); rock(scene, city, light, glow, out); crowd(scene, city, out, quality)
  out.glowU = glows(scene, glow, quality); return out
}

function parked(scene, city, out) {
  const cars = [], vans = [], paints = ['#8d9197', '#23262b', '#e6e6e4', '#5d1f22', '#24384f', '#6d6a60', '#3d4a3f']; city.parkSide = {}
  for (const s of city.streets) { if (s.w > 12 || s.n === 'Broadway') continue; for (let a = -470; a < 476; a += 6.4) { const h = hash(Math.round(a * 10) + s.p[1] * 7 | 0); if (h < .42 || s.cuts.some(c => Math.abs(c.v - a) < c.o.w / 2 + 13)) continue; const [x, z] = city.at(s, a), pz = z + s.w / 2 - 1.05; if (city.kindAt(x, z) !== K.ROAD || city.wall(x, pz) < 1.3) continue; const l = [x, .1, pz, (s.d > 0 ? -1 : 1) * Math.PI / 2 + (h - .7) * .12, 1]; l.p = paints[h * 7919 % 7 | 0]; (h > .92 ? vans : cars).push(l); for (const o of [-1.25, 0, 1.25]) city.addObstacle(x + o, pz, .95) } }
  const mat = dress(std({ roughness: .45 }), { cap: 1 }); for (const [l, g] of [[cars, sedan()], [vans, van()]]) instanced(scene, g, mat, l, { paint: true, far: 240 })
  // A thick slab of snow on every parked car.
  const cap = new Kit().soft(1.5, .26, 1.5, .1, '#eef2f8', 0, 1.58, .35).soft(1.55, .2, 1.1, .08, '#eef2f8', 0, 1.03, -1.55).soft(1.5, .2, .55, .08, '#eef2f8', 0, 1.06, 1.95).build(); instanced(scene, cap, dress(std({ roughness: .95 }), { cap: 1 }), cars, { shadow: false, far: 240 })
}

function billboards(scene, city, light, tex) {
  const list = [], lit = city.streets.filter(s => s.ax && /Broadway|7th/.test(s.n)), near = (x, z) => { let d = Infinity; for (const s of lit) d = Math.min(d, Math.abs(x - city.at(s, z)[0])); return d }
  city.d.foot.forEach((p, n) => { for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, x = (p[i] + p[j]) / 2, z = (p[i + 1] + p[j + 1]) / 2, l = Math.hypot(p[j] - p[i], p[j + 1] - p[i + 1]); if (l < 7 || z < -70 || z > 335) continue; let nx = (p[j + 1] - p[i + 1]) / l, nz = -(p[j] - p[i]) / l; if (near(x, z) > 24 || city.wall(x + nx * 4, z + nz * 4) < 2.5) continue; let y = 7.5; for (let k = 0; k < 3; k++) { const w = Math.min(l * .92, 22), h = Math.min(w * (.55 + hash(n * 9 + k) * .5), 15); if (hash(n * 13 + i + k) < .12) { y += 5; continue } list.push([x + nx * .5, y + h / 2, z + nz * .5, Math.atan2(nx, nz), w, h, Math.floor(hash(n * 31 + i * 7 + k) * 8)]); y += h + 1.2 } light.add(x + nx * 7, z + nz * 7, 20, ['#ff5a3c', '#ff9a3c', '#3cb8ff', '#ff4fa0', '#ffd23c'][(n + i) % 5], .5) } })
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, map: { value: tex }, fogC: { value: new THREE.Color() }, fogD: { value: 0 } }, side: THREE.DoubleSide, vertexShader: 'attribute float pid; varying vec2 v; varying float p, fz; varying vec2 q; void main(){ v = uv; q = vec2(fract(uv.x * 4.), fract(uv.y * 2.)); p = pid; vec4 m = modelViewMatrix * vec4(position, 1.); fz = -m.z; gl_Position = projectionMatrix * m; }',
    fragmentShader: LINEAR + `uniform sampler2D map; uniform float uTime, uNight, fogD; uniform vec3 fogC; varying vec2 v, q; varying float p, fz; float h(float n){ return fract(sin(n * 127.1) * 43758.5); }
      void main(){ float t = uTime * .12 + h(p) * 9., k = floor(t), f = smoothstep(.0, .08, fract(t)); vec2 cell = fract(v * vec2(4., 2.)); vec2 id = floor(v * vec2(4., 2.) - 1e-4);
        float n0 = mod(id.x + id.y * 4. + k + 7., 8.), n1 = mod(n0 + 1., 8.); vec2 c0 = (vec2(mod(n0, 4.), floor(n0 / 4.)) + clamp(cell, .005, .995)) / vec2(4., 2.), c1 = (vec2(mod(n1, 4.), floor(n1 / 4.)) + clamp(cell, .005, .995)) / vec2(4., 2.);
        vec3 c = mix(linear(texture2D(map, c0)).rgb, linear(texture2D(map, c1)).rgb, step(cell.x, f * 1.02)); c *= .94 + .06 * sin(cell.y * 260.); c *= (.62 + .85 * uNight); c = mix(c, vec3(.9, .93, .97) * (.35 + .4 * (1. - uNight)), smoothstep(.965, .985, cell.y)); c = mix(fogC, c, exp(-fogD * fogD * fz * fz)); gl_FragColor = vec4(c, 1.);
#include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })
  m.onBeforeRender = () => {}; const mesh = panels(scene, list, 4, 2, m); mesh.onBeforeRender = () => { m.uniforms.fogC.value.copy(scene.fog.color); m.uniforms.fogD.value = scene.fog.density }
}

// Rockefeller Center: the big tree above the rink, and skaters.
function rock(scene, city, light, glow, out) {
  const ice = city.d.areas.find(a => a.k === 'ice'); if (!ice) return; let x = 0, z = 0; const n = ice.p.length / 2; for (let i = 0; i < n; i++) { x += ice.p[i * 2] / n; z += ice.p[i * 2 + 1] / n }
  let tx = x - 26, tz = z; while (city.wall(tx, tz) < 5.5 && tx < x - 8) tx += 1; out.tree = { x: tx, z: tz }; out.rink = { x, z }
  const k = new Kit(), H = 24; k.cyl(.55, .7, 3, '#4b3426', 0, 1.5, 0); for (let i = 0; i < 9; i++) { const t = i / 9, r = (1 - t) * 6 + .7; const g = new THREE.ConeGeometry(r, 4.4, 26, 1, true), p = g.attributes.position; for (let j = 0; j < p.count; j++) if (p.getY(j) < 0) { const a = Math.atan2(p.getZ(j), p.getX(j)); const m = 1 + Math.sin(a * 13 + i) * .07; p.setX(j, p.getX(j) * m); p.setZ(j, p.getZ(j) * m); p.setY(j, p.getY(j) - Math.abs(Math.sin(a * 6.5 + i)) * .5) } g.computeVertexNormals(); k.add(g, i % 2 ? '#1c4030' : '#17372a', 0, 3.6 + t * (H - 5), 0) }
  const m = new THREE.Mesh(k.build(), dress(std({ roughness: .95, side: THREE.DoubleSide }), { cap: .28 })); m.position.set(tx, .1, tz); m.castShadow = true; scene.add(m); city.addObstacle(tx, tz, 3.4)
  for (let i = 0; i < 900; i++) { const t = i / 900, a = i * 2.39996, h = 2.6 + t * (H - 3.4), r = (1 - t) * 6.05 + .25; glow.push([tx + Math.cos(a) * r, h, tz + Math.sin(a) * r, ['#ff5a3c', '#ffd27a', '#6fd0ff', '#7dff9a', '#ff8ad0'][i % 5], .42]) }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(1.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.5, 1.5) })); star.scale.y = 1.5; star.position.set(tx, H + 1.2, tz); scene.add(star); out.star = star; glow.push([tx, H + 1.2, tz, '#ffe6b0', 9]); light.add(tx, tz, 26, '#ffb35c', .9); light.add(x, z, 24, '#bfe0ff', .55)
}

function crowd(scene, city, out, quality) {
  const paths = [], N0 = [90, 190, 300][quality]
  for (const s of city.streets) for (let i = 0; i + 1 < s.cuts.length; i++) for (const side of [-1, 1]) { const a = s.cuts[i].v + s.cuts[i].o.w / 2 + 3, b = s.cuts[i + 1].v - s.cuts[i + 1].o.w / 2 - 3; if (b - a < 25) continue; const o = side * (s.w / 2 + 2.6), at = (v) => { const p = city.at(s, v); p[1 - s.ax] += o; return p }; let ok = true; for (let v = a; v <= b; v += 4) { const p = at(v); if (city.wall(p[0], p[1]) < .5 || Math.abs(p[0]) > 492 || Math.abs(p[1]) > 492) { ok = false; break } } if (ok) paths.push({ p: at(a), q: at(b), l: b - a }) }
  const mat = dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), { cap: .35, head: 'varying float vPh;', vertex: `float ph = 0.; 
    #ifdef USE_INSTANCING
      ph = uTime * 6.2 + instanceMatrix[3].x * 3. + instanceMatrix[3].z * 3.;
    #endif
    if (position.y < .8 && abs(position.x) < .2) { float k = (.8 - position.y) * sin(ph) * .75 * sign(position.x); transformed.z += k; } if (abs(position.x) > .215 && position.y > .75) transformed.z -= (1.35 - position.y) * sin(ph) * .5 * sign(position.x); transformed.y += abs(sin(ph)) * .03;` })
  const m = out.people = new THREE.InstancedMesh(walker(), mat, N0 + 14), col = new THREE.Color(), coats = ['#2c2e35', '#6b2c2a', '#3a4a5e', '#8a6a48', '#d9d2c4', '#4d5a43', '#b5653f', '#5a4a6b']; m.castShadow = quality > 0; m.frustumCulled = false; scene.add(m)
  out.walkers = Array.from({ length: N0 }, (_, i) => ({ p: paths[Math.floor(hash(i * 7 + 1) * paths.length)], v: .9 + hash(i * 3) * .7, o: hash(i * 11) * 500, c: new THREE.Color(coats[i * 5 % 8]), d: (hash(i * 5) - .5) * 1.6 })); for (let i = 0; i < N0 + 14; i++) m.setColorAt(i, col.set(coats[i * 5 % 8]))
  out.walk = (t, snow, cx, cz) => { let i = 0
    for (const w of out.walkers) { const { p, q, l } = w.p, s = (t * w.v + w.o) % (2 * l), f = s < l ? s / l : 2 - s / l, dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l, x = p[0] + (q[0] - p[0]) * f - dz * w.d, z = p[1] + (q[1] - p[1]) * f + dx * w.d, e = s < l ? 1 : -1; w.x = x; w.z = z; if (Math.abs(x - cx) + Math.abs(z - cz) > 190) continue; m.setColorAt(i, w.c); put(m, i++, x, snow.ground(x, z) - .16, z, Math.atan2(-dx * e, -dz * e)) }
    if (out.rink && Math.hypot(out.rink.x - cx, out.rink.z - cz) < 200) for (let k = 0; k < 14; k++) { const a = t * (.32 + hash(k) * .18) + k * .9, r = .45 + hash(k * 3) * .5; put(m, i++, out.rink.x + Math.cos(a) * 9 * r, .12, out.rink.z + Math.sin(a) * 15 * r, -a + Math.PI) }
    m.count = i; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true }
}
