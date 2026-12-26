// Street furniture and landmarks, placed from the map.
import * as THREE from 'three'
import { K, hash, EDGE, HALF } from './config.js'
import { dress, LINEAR, pictured, redraw, U } from './materials.js'
import { Kit, UMBRELLAS, umbrella, voxelTree, sedan, van, walker } from './shapes.js'
import { botTag } from './bottag.js'
import { KINDS, findPlaces, kindOf } from './places.js'
import { planParks, makeParks } from './parks.js'

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0)
export const put = (mesh, i, x, y, z, yaw = 0, s = 1) => mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, yaw), S.setScalar(s)))
const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75, ...o })
const FONT = '"Overpass", "Highway Gothic", "Arial Narrow", Arial, sans-serif'

// Repeated objects: one draw call for each kind, holding only the ones in view. Things that cast shadows also stay
// in while they are close, because a tree behind you still throws its shadow into the picture.
const kinds = [], view = new THREE.Frustum(), PV = new THREE.Matrix4(), eye = { x: 0, z: 0, d: new THREE.Vector3(), a: 0, b: 0, stale: true, set: false }, REACH = 120, CLOSE = 135, SLACK = 1.5, TURN = .053
export function instanced(scene, geo, mat, list, { shadow = true, far = 330, paint, near = 0, exact = false } = {}) {
  const n = list.length; if (!n) return; const m = new THREE.InstancedMesh(geo, mat, n), col = new THREE.Color(), at = new Float32Array(n * 4); geo.computeBoundingSphere(); const b = geo.boundingSphere, r = b.center.length() + b.radius
  list.forEach((l, i) => { put(m, i, l[0], l[1], l[2], l[3] || 0, l[4] || 1); at.set([l[0], l[1], l[2], r * (l[4] || 1)], i * 4); if (paint) m.setColorAt(i, col.set(l.p)) }); m.castShadow = m.receiveShadow = shadow; m.frustumCulled = false; m.matrixAutoUpdate = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m)
  kinds.push({ m, at, far: exact ? far : far + REACH, near, shadow, all: m.instanceMatrix.array.slice(), tint: m.instanceColor?.array.slice() })
}
// How much further than the edge of the picture something may be and still count as seen. It covers a step and a small turn of the head,
// so the lists only have to be made again after that.
const slack = (d) => SLACK + TURN * d
// Is anything within r of this spot on the ground in the picture? For things that move by themselves.
export function seen(x, z, r) {
  if (!eye.set) return true; const e = r + slack(Math.hypot(x - eye.x, z - eye.z)); for (let k = 0; k < 5; k++) { const { normal: q, constant: c } = view.planes[k]; if (q.x * x + q.y + q.z * z + c < -e) return false } return true
}
// Call once a frame. Nothing is done until the camera has moved or turned enough to matter.
export function cull(cam) {
  cam.updateMatrixWorld(); const p = cam.projectionMatrix.elements, w = cam.matrixWorld.elements, x = w[12], y = w[13], z = w[14], D = eye.d
  if (!eye.stale && p[0] === eye.a && p[5] === eye.b && (x - eye.x) ** 2 + (z - eye.z) ** 2 + (y - eye.y) ** 2 < SLACK * SLACK && D.x * w[8] + D.y * w[9] + D.z * w[10] > 1 - TURN * TURN / 2.2) return
  eye.x = x; eye.y = y; eye.z = z; D.set(w[8], w[9], w[10]); eye.a = p[0]; eye.b = p[5]; eye.stale = false; eye.set = true; const f = view.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).planes
  for (const { m, at, far, near = 0, shadow, all, tint } of kinds) {
    const out = m.instanceMatrix.array, tone = m.instanceColor?.array; let n = 0
    for (let i = 0, j = 0; i < at.length; i += 4, j++) {
      const px = at[i], py = at[i + 1], pz = at[i + 2], d = (px - x) ** 2 + (pz - z) ** 2; if (d > far * far || d < near * near) continue
      if (!(shadow && d < CLOSE * CLOSE)) { const r = at[i + 3] + slack(Math.sqrt(d)); let inside = true; for (let k = 0; k < 5 && inside; k++) { const { normal: q, constant: c } = f[k]; if (q.x * px + q.y * py + q.z * pz + c < -r) inside = false } if (!inside) continue }
      for (let k = 0, o = j * 16, t = n * 16; k < 16; k++) out[t + k] = all[o + k]; if (tone) { tone[n * 3] = tint[j * 3]; tone[n * 3 + 1] = tint[j * 3 + 1]; tone[n * 3 + 2] = tint[j * 3 + 2] } n++
    }
    m.count = n; m.visible = n > 0; if (!n) continue; const a = m.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, n * 16); a.needsUpdate = true; if (tone) { const c = m.instanceColor; c.clearUpdateRanges(); c.addUpdateRange(0, n * 3); c.needsUpdate = true }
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
export function panels(scene, list, cols, rows, mat) {
  const pos = [], uv = [], nor = [], idx = [], id = []
  list.forEach(([x, y, z, yaw, w, h, cell], i) => { const c = Math.cos(yaw), s = -Math.sin(yaw), nx = Math.sin(yaw), nz = Math.cos(yaw), a = cell % cols, b = Math.floor(cell / cols); for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { pos.push(x + (u - .5) * w * c, y + (v - .5) * h, z + (u - .5) * w * s); uv.push((a + u) / cols, 1 - (b + 1 - v) / rows); nor.push(nx, 0, nz); id.push(i) } const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3) })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('pid', new THREE.Float32BufferAttribute(id, 1)); g.setIndex(idx); const m = new THREE.Mesh(g, mat); scene.add(m); return m
}

// The street signs and the billboards. They need only the map and the lettering, so they can be drawn before anything else is worked out.
export function drawSheets(d) {
  const names = [...new Set(d.streets.flatMap(s => s.ax ? [s.n] : ['West ' + s.n, 'East ' + s.n]))], streets = atlas(1024, 2048, 2, 20, (g, w, h) => names.forEach((n, i) => { const x = i % 2 * w, y = Math.floor(i / 2) * h; g.fillStyle = '#0c5a3a'; g.fillRect(x, y, w, h); g.strokeStyle = '#fff'; g.lineWidth = 4; g.strokeRect(x + 6, y + 6, w - 12, h - 12); g.fillStyle = '#fff'; g.font = `800 58px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n.replace('Street', 'St').replace('Avenue', 'Av').replace('West', 'W').replace('East', 'E'), x + w / 2, y + h / 2 + 6, w - 30) }))
  const ads = [['LET IT', 'SNOW', '#d8432b', '#fff4e2'], ['HOT', 'COCOA', '#4a2413', '#ffcf8f'], ['MAPLEWOOD', 'STUDY HUB', '#1f6f8b', '#f2fbff'], ['WALK', 'ON', '#f0a51e', '#1c1712'], ['WARM', 'SOCKS', '#7a2f57', '#ffd7ea'], ['SKATE', 'TONIGHT', '#10243f', '#8fe3ff'], ['SOUP', 'OPEN LATE', '#0f5b46', '#e9ffd9'], ['GOLDEN', 'HOUR', '#b36a22', '#fff0cf']]
  const tex = atlas(2048, 1024, 4, 2, (g, w, h) => ads.forEach(([a, b, bg, fg], i) => { const x = i % 4 * w, y = (i / 4 | 0) * h; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = bg; g.fillRect(x, y, w, h); g.fillStyle = fg; g.globalAlpha = .16; if (i % 3 === 0) for (let k = 0; k < 14; k++) { g.beginPath(); g.arc(x + hash(i * 40 + k) * w, y + hash(i * 77 + k) * h, 14 + hash(k + i) * 50, 0, 7); g.fill() } else if (i % 3 === 1) for (let k = -4; k < 12; k++) { g.save(); g.translate(x + k * 70, y); g.rotate(.5); g.fillRect(0, -100, 30, 900); g.restore() } else for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + w / 2, y + h * .95, 90 + k * 85, Math.PI, 0); g.lineWidth = 26; g.strokeStyle = fg; g.stroke() } g.globalAlpha = 1; g.textAlign = 'center'; const fit = (t, py, max) => { const set = (s) => { g.font = `800 ${s}px ${FONT}` }; set(max); const wide = g.measureText(t).width; if (wide > w - 56) set(max - 6 * Math.ceil((max - max * (w - 56) / wide) / 6)); g.fillText(t, x + w / 2, py) }; fit(a, y + h * .45, 170); fit(b, y + h * .8, 170); g.restore() }))
  return { names, streets, ads: tex }
}
export function makeProps(scene, city, light, quality, sheets) {
  const glow = [], lamps = [], park = planParks(city), out = { glow, park }, free = (x, z, r = .6) => city.kindAt(x, z) !== K.ROAD && city.wall(x, z) > r && Math.abs(x) < 508 && Math.abs(z) < 508
  // Street lamps, staggered on both kerbs.
  for (const s of city.streets) for (let a = -486, i = 0; a < 490; a += 17, i++) {
    const side = i % 2 ? 1 : -1, [x, z] = city.at(s, a), o = side * (s.w / 2 + .9), px = x + (s.ax ? o : 0), pz = z + (s.ax ? 0 : o); if (!free(px, pz, .4) || city.kindAt(x, z) !== K.ROAD || lamps.some(l => Math.abs(l[0] - px) + Math.abs(l[2] - pz) < 9)) continue
    const yaw = s.ax ? (side > 0 ? Math.PI / 2 : -Math.PI / 2) : (side > 0 ? 0 : Math.PI); lamps.push([px, .14, pz, yaw]); city.solid.circle(px, pz, .13); if (city.d.calm) { glow.push([px, 2.75, pz, '#ffb066', 1.4]); light.add(px, pz, 9, '#ff9d4d', .55); continue } const hx = px - Math.sin(yaw) * 2, hz = pz - Math.cos(yaw) * 2; glow.push([hx, 7.65, hz, '#ffb066', 2.3]); light.add(hx, hz, 13, '#ff9d4d', .62)
  }
  const pole = new Kit().cyl(.06, .11, 7.6, '#24272a', 0, 3.8, 0, 0, 0, 0, 7).cyl(.16, .2, .8, '#1d2023', 0, .4, 0, 0, 0, 0, 8).cyl(.045, .05, 2.1, '#24272a', 0, 7.75, -1, Math.PI / 2 + .08, 0, 0, 6).box(.3, .12, .62, '#24272a', 0, 7.82, -2).build()
  if (city.d.calm) { pole.dispose(); const post = new Kit().box(.18, 2.4, .18, '#4a3526', 0, 1.2, 0).box(.42, .08, .42, '#2b2320', 0, 2.44, 0).box(.44, .1, .44, '#2b2320', 0, 3.08, 0).box(.2, .14, .2, '#2b2320', 0, 3.2, 0); for (const [x, z] of [[-.17, -.17], [.17, -.17], [-.17, .17], [.17, .17]]) post.box(.06, .56, .06, '#2b2320', x, 2.76, z); instanced(scene, post.build(), dress(std(), { cap: .95 }), lamps, { shadow: false }); instanced(scene, new Kit().box(.3, .5, .3, '#ffd9a6', 0, 2.76, 0).build(), new THREE.MeshBasicMaterial({ vertexColors: true, color: '#ffffff' }), lamps, { shadow: false }) } else {
  instanced(scene, pole, dress(std(), { cap: .95 }), lamps, { shadow: false }); instanced(scene, new Kit().box(.22, .05, .46, '#ffd9a6', 0, 7.74, -2).build(), new THREE.MeshBasicMaterial({ vertexColors: true, color: '#ffffff' }), lamps, { shadow: false }) }
  // Trees stand where the city's trees stand.
  const trees = [[], [], []], td = city.d.trees; for (let i = 0; i < td.length; i += 2) { const x = td[i], z = td[i + 1]; if (!free(x, z, 1) || park.blocks(x, z)) continue; const h = hash(i); const sp = city.d.calm ? (hash(i * 5 + 3) < .5 ? 2 : hash(i * 5 + 3) < .78 ? 0 : 1) : i / 2 % 3; trees[sp].push([x, .1, z, city.d.calm ? Math.floor(h * 4) * Math.PI / 2 : h * 6.3, .8 + h * .45]); city.solid.circle(x, z, .3); if (h > (city.d.calm ? .96 : .45)) for (let k = 0; k < 9; k++) { const a = k * 2.4, r = .5 + hash(i * 31 + k) * 1.8; glow.push([x + Math.cos(a) * r, 3 + hash(i * 17 + k) * 2.6, z + Math.sin(a) * r, h > .75 ? BULBS[k % 5] : k % 5 ? '#ffce85' : '#fff1d8', .34]) } if (h > (city.d.calm ? .96 : .45)) light.add(x, z, 6, '#ffb765', .28) }
  const bark = dress(std({ roughness: .95 }), { cap: .6, low: .1, vox: true }); trees.forEach((l, i) => { instanced(scene, voxelTree(i, 3), bark, l, { far: TWIGS, exact: true }); instanced(scene, voxelTree(i, 2), bark, l, { near: TWIGS, far: BOUGHS, exact: true }); instanced(scene, voxelTree(i, 1), bark, l, { near: BOUGHS, far: 260, shadow: false }) })
  // Signals and street-name signs at every crossing.
  const sig = [], sw = [], { names } = sheets, signs = []; out.bulbs = []
  for (const c of city.d.calm ? [] : city.cross) {
    if (Math.abs(c.x) > 500 || Math.abs(c.z) > 495 || c.b.n === 'Broadway') continue
    const w = c.b.w / 2 + 1.1, h = c.a.w / 2 + 1.1
    for (const [sx, sz] of [[1, 1], [-1, -1]]) { const x = c.x + sx * w, z = c.z + sz * h; if (!free(x, z, .3)) continue; sig.push([x, .14, z, sx > 0 ? 0 : Math.PI]); city.solid.circle(x, z, .14); out.bulbs.push([x - sx * 3.1, z, c.b.ax, 1, sx], [x, z - sz * 1.2, 0, 0, sz]); signs.push([x, 3.95, z + .1 * sz, 0, 2.3, .5, names.indexOf(city.name(c.a, x))], [x, 3.95, z + .1 * sz, Math.PI, 2.3, .5, names.indexOf(city.name(c.a, x))], [x + .1 * sx, 4.5, z, Math.PI / 2, 2.3, .5, names.indexOf(c.b.n)], [x + .1 * sx, 4.5, z, -Math.PI / 2, 2.3, .5, names.indexOf(c.b.n)]) }
  }
  const mast = new Kit().cyl(.08, .12, 6, '#2a2c2e', 0, 3, 0, 0, 0, 0, 8).cyl(.05, .06, 3.6, '#2a2c2e', -1.7, 5.9, 0, 0, 0, Math.PI / 2, 6).box(.36, 1.05, .32, '#d9a51f', -3.1, 5.3, 0).box(.32, 1.05, .36, '#d9a51f', 0, 3.1, -1.2 + .85).build(); instanced(scene, mast, dress(std(), { cap: 1 }), sig, { shadow: false })
  out.bulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(.125, 8, 6), new THREE.MeshBasicMaterial(), out.bulbs.length * 6); scene.add(out.bulbMesh); out.bulbMesh.frustumCulled = false
  { let i = 0; const col = new THREE.Color(); for (const b of out.bulbs) { const mastHead = b[3] === 1, x = b[0], z = mastHead ? b[1] : b[1] + b[4] * .85 - 0; for (const f of [-1, 1]) for (let k = 0; k < 3; k++) { if (mastHead) put(out.bulbMesh, i, x, 5.78 - k * .33, z + f * .17); else put(out.bulbMesh, i, x + f * .17, 3.58 - k * .33, z); out.bulbMesh.setColorAt(i++, col.set('#111')) } } }
  if (!out.bulbs.length) { out.setSignals = () => {}; scene.remove(out.bulbMesh) } else {
  const bulbs = out.bulbMesh, all = bulbs.instanceMatrix.array.slice(), tint = bulbs.instanceColor.array.slice(), at = new Float32Array(bulbs.count * 4); for (let i = 0; i < bulbs.count; i++) at.set([all[i * 16 + 12], all[i * 16 + 13], all[i * 16 + 14], .2], i * 4); kinds.push({ m: bulbs, at, far: 330, shadow: false, all, tint })
  const ON = [[3.2, .25, .15], [3, 1.6, .15], [.3, 3, 1.1]], OFF = [.05, .045, .04]
  out.setSignals = (avenueGreen, amber) => { if (out.last === avenueGreen + ':' + amber) return; out.last = avenueGreen + ':' + amber; let i = 0; for (const b of out.bulbs) { const go = b[3] === 1 ? avenueGreen : !avenueGreen, on = amber && go ? 1 : go ? 2 : 0; for (let f = 0; f < 2; f++) for (let k = 0; k < 3; k++, i += 3) tint.set(k === on ? ON[k] : OFF, i) } eye.stale = true } }
  panels(scene, signs, 2, 20, pictured(dress(new THREE.MeshStandardMaterial({ roughness: .5, map: sheets.streets }), { cap: 0, glow: .35 })))
  // Real shop names, moved from their map point onto the nearest wall.
  const shops = city.shops = []
  for (const p of [...city.d.places].sort((a, b) => !kindOf(a.n) - !kindOf(b.n))) { let { x, z } = p; for (let i = 0; i < 6; i++) { const d = city.wall(x, z) - .25; if (Math.abs(d) < .05) break; const [a, b] = city.normal(x, z); x -= a * d; z -= b * d } if (Math.abs(city.wall(x, z) - .25) > .4 || Math.hypot(x - p.x, z - p.z) > 26 || Math.abs(x) > 480 || Math.abs(z) > 485) continue; const [nx, nz] = city.normal(x, z), sx = x + nx * 3, sz = z + nz * 3; if (city.wall(sx, sz) < 1.5 || Math.max(Math.abs(nx), Math.abs(nz)) < .9) continue; if (shops.some(s => Math.hypot(s.wx - x, s.wz - z) < 5)) continue; shops.push({ n: p.n, k: p.k, wx: x, wz: z, x: sx, z: sz, nx, nz }) }
  shops.length = Math.min(shops.length, 192); const SR = 48
  panels(scene, shops.map((s, i) => [s.wx + s.nx * .12, 4.32, s.wz + s.nz * .12, Math.atan2(s.nx, s.nz), 4.4, .69, i]), 4, SR, pictured(new THREE.MeshBasicMaterial({ map: atlas(2048, 48 * SR, 4, SR, (g, w, h) => shops.forEach((s, i) => { const x = i % 4 * w, y = Math.floor(i / 4) * h, c = [['#7d1f18', '#ffe9c9'], ['#17362f', '#f6e7c4'], ['#1c1c20', '#ffd08a'], ['#efe6d2', '#33241a'], ['#23365a', '#fff']][i % 5]; g.fillStyle = c[0]; g.fillRect(x, y, w, h); g.fillStyle = c[1]; g.font = `700 30px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.n, x + w / 2, y + h / 2 + 3, w - 24) })) })))
  for (const s of shops) light.add(s.x, s.z, 8, '#ffc07a', .34); out.places = findPlaces(city); doors(scene, out.places, light, glow); telescopes(scene, park.scopes || [])
  if (!city.d.calm) { parked(scene, city, out); billboards(scene, city, light, sheets.ads) } rock(scene, city, light, glow, out); christmas(scene, city, glow, lamps, out); makeParks(scene, city, light, glow, park); crowd(scene, city, out, quality)
  out.glowU = glows(scene, glow, quality); return out
}

// ---- Christmas ------------------------------------------------------------------------------------------------
// Lights strung across the side streets and along shop fronts, a wreath on every lamp post and door you can open,
// and a decorated tree on each side of those doors. The lights are glows, so thousands of them cost one draw call.
// Thin things vanish into less than a pixel with distance, so further off they are drawn simpler: a tree's twigs go
// beyond TWIGS metres and its smaller boughs beyond BOUGHS; a parked car becomes a box with a box on top beyond CARS.
const TWIGS = 45, BOUGHS = 130, CARS = 90
export const BULBS = ['#ff4a3a', '#ffcf5a', '#4fd27a', '#5aa8ff', '#ff7ad0', '#fff1d8']
// Berries, baubles and bulbs are tiny, so one plain shared ball of 36 triangles does for all of them.
const BEAD = new THREE.BoxGeometry(1.5, 1.5, 1.5)
export const bead = (k, r, color, x, y, z) => k.put(BEAD, color, x, y, z, 0, 0, 0, r, r, r)
// A wreath facing +z (or -z with s = -1): berries and a red bow on the side you see.
export function wreath(k, x, y, z, r, s = 1) {
  k.add(new THREE.TorusGeometry(r, r * .32, 5, 12), '#1f5631', x, y, z); for (let n = 0; n < 5; n++) { const a = n * 1.25 + .4; bead(k, r * .14, '#c41e2a', x + Math.cos(a) * r, y + Math.sin(a) * r, z + s * r * .28) }
  return k.box(r * .75, r * .3, r * .12, '#c8202b', x, y - r, z + s * r * .3).box(r * .2, r * .62, r * .1, '#c8202b', x - r * .22, y - r * 1.38, z + s * r * .3, 0, 0, .3).box(r * .2, r * .62, r * .1, '#c8202b', x + r * .22, y - r * 1.38, z + s * r * .3, 0, 0, -.3)
}
// A small fir in a pot, with baubles and a star. Lights are added as glows by whoever places it.
export function fir(k = new Kit(), h = 2.3, x = 0, z = 0) {
  const f = h / 2.3; k.cyl(.32 * f, .26 * f, .42 * f, '#8c2f2a', x, .21 * f, z, 0, 0, 0, 12).cyl(.06 * f, .08 * f, .35 * f, '#4b3426', x, .55 * f, z, 0, 0, 0, 6)
  for (let i = 0; i < 4; i++) { const t = i / 4; k.add(new THREE.ConeGeometry((.72 - t * .46) * f, .8 * f, 10, 1, true), i % 2 ? '#1d4a32' : '#215437', x, (.85 + t * 1.35) * f, z) }
  for (let n = 0; n < 22; n++) { const t = n / 22, a = n * 2.4, r = (.62 - t * .5) * f; bead(k, .055 * f, ['#c41e2a', '#e8b23a', '#2f6fd0', '#e8e4dc', '#b0266e'][n % 5], x + Math.cos(a) * r, (.62 + t * 1.55) * f, z + Math.sin(a) * r) }
  return k.add(new THREE.OctahedronGeometry(.13 * f), '#ffd55a', x, 2.42 * f, z)
}
const fairy = (glow, x, z, h, s, n, k = 0) => { for (let i = 0; i < n; i++) { const t = i / n, a = i * 2.4 + k, r = (.66 - t * .52) * s; glow.push([x + Math.cos(a) * r, (.7 + t * 1.55) * s, z + Math.sin(a) * r, BULBS[(i + k) % 5], .3]) } }
function christmas(scene, city, glow, lamps, out) {
  const wire = [], pts = (a, b, n, sag, col, size = .46) => { let was = null; for (let i = 0; i <= n; i++) { const t = i / n, p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag(t), a[2] + (b[2] - a[2]) * t]; if (was) wire.push(...was, ...p); was = p; if (i && i < n) glow.push([...p, col(i), size]) } }
  // Across every side street, every 32 metres, between the crossings.
  for (const s of city.streets) { if (s.ax || s.w > 12 || s.n === 'Broadway') continue; for (let a = -476, j = 0; a < 480; a += 32, j++) {
    if (s.cuts.some(c => Math.abs(c.v - a) < c.o.w / 2 + 9)) continue; const [x, z] = city.at(s, a), o = s.w / 2 + 2.1, h = hash(j * 13 + Math.round(a)); if (city.kindAt(x, z) !== K.ROAD) continue
    const kind = h < .5 ? (i) => BULBS[i % 5] : h < .75 ? (i) => i % 2 ? '#ff4a3a' : '#4fd27a' : () => '#ffe2a8'; pts([x, 6.7, z - o], [x, 6.7, z + o], Math.round(o * 2 / .55), t => 4 * t * (1 - t) * 1.1, kind) } }
  // Along the front of every shop with a sign: two swags of lights above it.
  for (const s of city.shops) { const yaw = Math.atan2(s.nx, s.nz), rx = Math.cos(yaw), rz = -Math.sin(yaw), x = s.wx + s.nx * .2, z = s.wz + s.nz * .2, h = hash(Math.round(s.wx * 7 + s.wz)); const col = h < .6 ? (i) => BULBS[i % 5] : () => '#ffe2a8'
    pts([x - rx * 2.3, 4.85, z - rz * 2.3], [x + rx * 2.3, 4.85, z + rz * 2.3], 14, t => Math.abs(Math.sin(t * Math.PI * 2)) * .28, col, .36) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3)); const w = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#1d201d' })); w.matrixAutoUpdate = false; w.frustumCulled = false; scene.add(w)
  // Wreaths: on each lamp post, facing the road, and on the glass of each door you can open.
  const mat = dress(std({ roughness: .85 }), { cap: .5 }), doorList = out.places.map(p => [p.wx + p.nx * .06, .1, p.wz + p.nz * .06, Math.atan2(p.nx, p.nz)])
  instanced(scene, city.d.calm ? wreath(new Kit(), 0, 1.9, -.12, .22, -1).build() : wreath(new Kit(), 0, 4.5, -.17, .34, -1).build(), mat, lamps, { shadow: false, far: 150 }); instanced(scene, wreath(new Kit(), 0, 1.95, .12, .3).build(), mat, doorList, { shadow: false, far: 200 })
  // A tree on each side of those doors, where there is pavement for it.
  const trees = []; for (const p of out.places) { const yaw = Math.atan2(p.nx, p.nz), rx = Math.cos(yaw), rz = -Math.sin(yaw); for (const side of [-1, 1]) { const x = p.wx + p.nx * .8 + rx * side * 1.85, z = p.wz + p.nz * .8 + rz * side * 1.85, h = hash(p.i * 7 + side + 3)
    if (city.wall(x, z) < .5 || city.kindAt(x, z) === K.ROAD || Math.hypot(x - p.x, z - p.z) < 1.2) continue; const sc = .95 + h * .15; trees.push([x, .1, z, h * 6.3, sc]); city.solid.circle(x, z, .42 * sc); fairy(glow, x, z, 2.3, sc, 16, p.i) } }
  instanced(scene, fir().build(), dress(std({ roughness: .85 }), { cap: .3 }), trees, { far: 240 }); out.xmas = { garlands: wire.length / 6, trees: trees.length, lamps: lamps.length }
}

// A brass telescope on a wooden tripod, tilted up at the sky.
function telescopes(scene, list) {
  if (!list.length) return; const k = new Kit(), A = .9, ax = [0, Math.cos(A), Math.sin(A)], at = (d) => [0, 1.32 + ax[1] * d, ax[2] * d]
  for (const a of [0, 2.1, 4.2]) k.box(.05, 1.36, .05, '#6b4a30', Math.sin(a) * .26, .64, Math.cos(a) * .26, -.33 * Math.cos(a), 0, .33 * Math.sin(a))
  k.box(.14, .1, .14, '#2a2420', 0, 1.3, 0).cyl(.09, .09, 1.3, '#3f5f7f', ...at(.25), A).cyl(.11, .11, .14, '#c9a24a', ...at(.88), A).cyl(.06, .06, .18, '#c9a24a', ...at(-.42), A).cyl(.03, .03, .4, '#2a2420', .1, ...at(.25).slice(1).map((v, i) => v + [.06, -.05][i]), A)
  const g = k.build(), m = dress(std({ roughness: .5, metalness: .2 }), { cap: .8 }); for (const s of list) { const o = new THREE.Mesh(g, m); o.position.set(s.x, 0, s.z); o.rotation.y = s.yaw; o.castShadow = true; scene.add(o) }
}
// Doors that open: a lit doorway, an awning in the colour of what is inside, and a sign that sticks out over the pavement.
function doors(scene, places, light, glow) {
  const frame = new Kit().box(.14, 2.75, .3, '#2b2320', -.72, 1.37, 0).box(.14, 2.75, .3, '#2b2320', .72, 1.37, 0).box(1.58, .16, .3, '#2b2320', 0, 2.72, 0).box(1.7, .1, .9, '#8d8a84', 0, .05, .4).box(1.1, .5, .05, '#5a3a28', 0, .38, .02).box(.04, .04, .8, '#1c1c20', .98, 3.75, .5).cyl(.02, .02, .4, '#d8b25a', .4, 1.15, .1).build(), pane = new Kit().box(1.3, 2.1, .03, '#ffd9a0', 0, 1.62, 0).build(), cloth = new Kit(); for (let i = 0; i < 8; i++) cloth.box(.3, .05, 1.25, i % 2 ? '#f4efe4' : '#ffffff', -1.05 + i * .3, 2.98, .62, .5).box(.3, .22, .03, i % 2 ? '#f4efe4' : '#ffffff', -1.05 + i * .3, 2.6, 1.16)
  const list = places.map(p => { const l = [p.wx + p.nx * .06, .1, p.wz + p.nz * .06, Math.atan2(p.nx, p.nz)]; l.p = KINDS[p.kind].color; return l }); instanced(scene, frame, dress(std(), { cap: .9 }), list, { shadow: false, far: 200 }); instanced(scene, pane, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.5, 1.35, 1.1) }), list, { shadow: false, far: 260 }); instanced(scene, cloth.build(), dress(std({ roughness: .9 }), { cap: .55 }), list, { paint: true, far: 260 })
  const kinds = Object.keys(KINDS), pic = atlas(512, 128, 4, 1, (g, w, h) => kinds.forEach((k, i) => { const x = i * w; g.fillStyle = KINDS[k].color; g.fillRect(x, 0, w, h); g.strokeStyle = '#1b1a19'; g.lineWidth = 8; g.strokeRect(x + 4, 4, w - 8, h - 8); g.save(); g.translate(x + w / 2, h / 2); g.scale(2.6, 2.6); g.fillStyle = g.strokeStyle = '#1b1a19'; icon(g, k); g.restore() }))
  panels(scene, places.flatMap(p => { const yaw = Math.atan2(p.nx, p.nz), rx = Math.cos(yaw), rz = -Math.sin(yaw), x = p.wx + p.nx * .55 + rx * .98, z = p.wz + p.nz * .55 + rz * .98, c = kinds.indexOf(p.kind); return [[x + rx * .01, 3.35, z + rz * .01, yaw + Math.PI / 2, .75, .75, c], [x - rx * .01, 3.35, z - rz * .01, yaw - Math.PI / 2, .75, .75, c]] }), 4, 1, pictured(new THREE.MeshBasicMaterial({ map: pic, color: '#ffffff' })))
  for (const p of places) { light.add(p.x, p.z, 7, '#ffbe73', .8); glow.push([p.wx + p.nx * .5, 2.35, p.wz + p.nz * .5, '#ffcf8f', 1.7]) }
}
// A cup, a book or a basket, about 24 units wide around the middle. The map uses them too.
export function icon(g, kind) {
  g.lineWidth = 2.4; g.lineJoin = 'round'; g.beginPath()
  if (kind === 'cafe') { g.fillRect(-9, -4, 13, 11); g.arc(4.5, 1, 4, -1.4, 1.4); g.stroke(); g.beginPath(); for (const x of [-6, -1]) { g.moveTo(x, -7); g.quadraticCurveTo(x + 3, -9, x, -12) } g.stroke() }
  else if (kind === 'books') { g.moveTo(0, -5); g.quadraticCurveTo(-6, -10, -11, -7); g.lineTo(-11, 7); g.quadraticCurveTo(-6, 4, 0, 9); g.quadraticCurveTo(6, 4, 11, 7); g.lineTo(11, -7); g.quadraticCurveTo(6, -10, 0, -5); g.lineTo(0, 9); g.stroke() }
  else if (kind === 'pets') { g.ellipse(0, 4, 7, 5.5, 0, 0, 6.3); g.fill(); for (const [x, y] of [[-8, -4], [-3, -9], [3, -9], [8, -4]]) { g.beginPath(); g.ellipse(x, y, 2.6, 3.2, 0, 0, 6.3); g.fill() } }
  else { g.moveTo(-10, -2); g.lineTo(10, -2); g.lineTo(7, 9); g.lineTo(-7, 9); g.closePath(); g.fill(); g.beginPath(); g.moveTo(-6, -3); g.lineTo(-1, -11); g.moveTo(6, -3); g.lineTo(1, -11); g.stroke() }
}

function parked(scene, city, out) {
  const cars = [], vans = [], paints = ['#8d9197', '#23262b', '#e6e6e4', '#5d1f22', '#24384f', '#6d6a60', '#3d4a3f']
  for (const s of city.streets) { if (s.w > 12 || s.n === 'Broadway') continue; for (let a = -470; a < 476; a += 6.4) { const h = hash(Math.round(a * 10) + s.p[1] * 7 | 0); if (h < .42 || s.cuts.some(c => Math.abs(c.v - a) < c.o.w / 2 + 13)) continue; const [x, z] = city.at(s, a), pz = z + s.w / 2 - 1.05; if (city.kindAt(x, z) !== K.ROAD || city.wall(x, pz) < 1.3) continue; const l = [x, .1, pz, (s.d > 0 ? -1 : 1) * Math.PI / 2 + (h - .7) * .12, 1]; l.p = paints[h * 7919 % 7 | 0]; (h > .92 ? vans : cars).push(l); city.solid.box(x, pz, h > .92 ? 2.72 : 2.3, h > .92 ? 1 : .92, l[3]) } }
  const mat = dress(std({ roughness: .45 }), { cap: 1 }); for (const [l, g] of [[cars, sedan()], [vans, van()]]) instanced(scene, g, mat, l, l === cars ? { paint: true, far: CARS, exact: true } : { paint: true, far: 240 })
  instanced(scene, new Kit().box(2.1, .78, 4.55, '#ffffff', 0, .5, 0).box(1.78, .6, 2.1, '#30353d', 0, 1.18, .3).build(), mat, cars, { paint: true, near: CARS, far: 240 })
  // A thick slab of snow on every parked car.
  const cap = new Kit().soft(1.5, .26, 1.5, .1, '#eef2f8', 0, 1.58, .35).soft(1.55, .2, 1.1, .08, '#eef2f8', 0, 1.03, -1.55).soft(1.5, .2, .55, .08, '#eef2f8', 0, 1.06, 1.95).build(); const snowy = dress(std({ roughness: .95 }), { cap: 1 }); instanced(scene, cap, snowy, cars, { shadow: false, far: CARS, exact: true }); instanced(scene, new Kit().box(1.5, .2, 1.9, '#eef2f8', 0, 1.56, .3).box(1.55, .14, 1.2, '#eef2f8', 0, .96, -1.6).build(), snowy, cars, { shadow: false, near: CARS, far: 240 })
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
  let tx = x - 26, tz = z; while (city.wall(tx, tz) < 5.5 && tx < x - 8) tx += 1; out.tree = { x: tx, z: tz }; out.rink = { x, z }; out.rinks = [{ x, z, rx: 9, rz: 15, n: 14 }]; const b = out.park.rink; if (b) out.rinks.push({ x: b.x, z: b.z, rx: b.hw * .92, rz: b.hd * .9, n: 22 })
  const k = new Kit(), H = 24; k.cyl(.55, .7, 3, '#4b3426', 0, 1.5, 0); for (let i = 0; i < 9; i++) { const t = i / 9, r = (1 - t) * 6 + .7; const g = new THREE.ConeGeometry(r, 4.4, 26, 1, true), p = g.attributes.position; for (let j = 0; j < p.count; j++) if (p.getY(j) < 0) { const a = Math.atan2(p.getZ(j), p.getX(j)); const m = 1 + Math.sin(a * 13 + i) * .07; p.setX(j, p.getX(j) * m); p.setZ(j, p.getZ(j) * m); p.setY(j, p.getY(j) - Math.abs(Math.sin(a * 6.5 + i)) * .5) } g.computeVertexNormals(); k.add(g, i % 2 ? '#1c4030' : '#17372a', 0, 3.6 + t * (H - 5), 0) }
  const m = new THREE.Mesh(k.build(), dress(std({ roughness: .95, side: THREE.DoubleSide }), { cap: .28 })); m.position.set(tx, .1, tz); m.castShadow = true; scene.add(m); city.solid.circle(tx, tz, 3.4)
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
  const m = out.people = new THREE.InstancedMesh(walker(), mat, N0 + 36), col = new THREE.Color(), coats = ['#2c2e35', '#6b2c2a', '#3a4a5e', '#8a6a48', '#d9d2c4', '#4d5a43', '#b5653f', '#5a4a6b']; m.castShadow = quality > 0; m.frustumCulled = false; scene.add(m)
  out.paths = paths; out.walkers = Array.from({ length: N0 }, (_, i) => ({ p: paths[Math.floor(hash(i * 7 + 1) * paths.length)], v: .9 + hash(i * 3) * .7, o: hash(i * 11) * 500, c: new THREE.Color(coats[i * 5 % 8]), d: (hash(i * 5) - .5) * 1.6 })); for (let i = 0; i < N0 + 36; i++) m.setColorAt(i, col.set(coats[i * 5 % 8]))
  // In the rain every walker carries an umbrella: a second crowd that copies where the first one is. Set out.rain from 0 to 1.
  const ug = umbrella('#ffffff').translate(-.18, .92, -.3), um = out.brollies = new THREE.InstancedMesh(ug, dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), { cap: .3 }), N0 + 36); um.castShadow = quality > 0; um.frustumCulled = false; um.visible = false; um.count = 0; scene.add(um); out.rain = 0
  for (let i = 0; i < N0 + 36; i++) um.setColorAt(i, col.set(UMBRELLAS[(i * 3 + 1) % UMBRELLAS.length]))
  const tags = Array.from({ length: 12 }, () => { const s = botTag(2.1, .7); s.visible = false; scene.add(s); return s }), mx = new THREE.Matrix4(), pos = new THREE.Vector3(), near = []
  out.walk = (t, snow, cx, cz) => { let i = 0
    for (const w of out.walkers) { const { p, q, l } = w.p, s = (t * w.v + w.o) % (2 * l), f = s < l ? s / l : 2 - s / l, dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l; let x = p[0] + (q[0] - p[0]) * f - dz * w.d, z = p[1] + (q[1] - p[1]) * f + dx * w.d; const e = s < l ? 1 : -1; const ex = x - cx, ez = z - cz, near = Math.abs(ex) + Math.abs(ez); if (near > 190) { w.s = 0; continue } if (near > 12 && !seen(x, z, 9)) { w.x = x; w.z = z; w.s = 0; continue } const off = ex * -dz + ez * dx, room = near < 4 && Math.abs(off) < 1 ? (off < 0 ? -1 : 1) * (1 - Math.abs(off)) * Math.max(0, 1 - Math.abs(ex * dx + ez * dz) / 2.6) : 0; w.s = (w.s || 0) + (room - (w.s || 0)) * .12; x -= dz * w.s; z += dx * w.s; w.x = x; w.z = z; m.setColorAt(i, w.c); put(m, i++, x, snow.ground(x, z) - .16, z, Math.atan2(-dx * e, -dz * e)) }
    for (const rk of out.rinks || []) if (Math.hypot(rk.x - cx, rk.z - cz) < 200) for (let k = 0; k < rk.n; k++) { const a = t * (.32 + hash(k) * .18) * (rk.n > 14 ? .6 : 1) + k * .9, r = .45 + hash(k * 3) * .5; put(m, i++, rk.x + Math.cos(a) * rk.rx * r, .12, rk.z + Math.sin(a) * rk.rz * r, -a + Math.PI) }
    m.count = i; m.visible = i > 0; near.length = 0; for (let k = 0; k < i; k++) { m.getMatrixAt(k, mx); pos.setFromMatrixPosition(mx); const d = Math.hypot(pos.x - cx, pos.z - cz); if (d < 40 && d > 3.5) near.push([d, pos.x, pos.y, pos.z]) } near.sort((a, b) => a[0] - b[0]); tags.forEach((s, k) => { const n = near[k]; s.visible = !!n; if (n) { s.position.set(n[1], n[2] + 2.25, n[3]); s.material.opacity = 1 } }); for (const [a, n] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, i * n); a.needsUpdate = true }
    um.visible = out.rain > .35 && i > 0; if (um.visible) { um.count = i; um.instanceMatrix.array.set(m.instanceMatrix.array.subarray(0, i * 16)); const a = um.instanceMatrix; a.clearUpdateRanges(); a.addUpdateRange(0, i * 16); a.needsUpdate = true } }
}
