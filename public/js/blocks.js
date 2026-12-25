// Building with blocks: nine kinds on a hotbar, a grid of whole metres, and every player's builds drawn together.
// Each player's own blocks travel in their state as a short string, five letters a block.
import * as THREE from 'three'
import { dress, pictured, shade } from './materials.js'
import { LEAVES } from './shapes.js'
import { outOfBox } from './solid.js'

// Every look is painted here, sixteen pixels to a side, from a seed: no pictures are loaded.
const rnd = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
const px = (g, x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1) }
const pick = (R, a) => a[R() * a.length | 0]
const each = (f) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) f(x, y) }
function planks(g, R) { const tone = ['#b9814a', '#ad7642', '#c28a52', '#a46e3c']; for (let r = 0; r < 4; r++) { const c = tone[r], cut = (r % 2 ? 5 : 11); for (let y = r * 4; y < r * 4 + 4; y++) for (let x = 0; x < 16; x++) px(g, x, y, y === r * 4 + 3 ? '#6e4826' : x === cut ? '#7c522c' : R() < .12 ? '#9c6a3a' : c) } }
function speckle(g, R, pal = ['#8c8a86', '#7f7d79', '#9a9893', '#74726e']) { each((x, y) => px(g, x, y, pick(R, pal))); for (let i = 0; i < 6; i++) { const x = R() * 15 | 0, y = R() * 15 | 0; px(g, x, y, '#5f5d5a'); px(g, x + 1, y, '#66645f') } }
function moss(g, R) { speckle(g, R); each((x, y) => { if (R() < .5 - y * .028 + (y < 3 ? .4 : 0)) px(g, x, y, pick(R, ['#6f8f3a', '#5f7f30', '#86a54a'])) }) }
const leaves = (pal) => (g, R) => { each((x, y) => px(g, x, y, R() < .08 ? '#6a4a1c' : pick(R, pal))) }
function brick(g, R) { g.fillStyle = '#d8cfc2'; g.fillRect(0, 0, 16, 16); for (let r = 0; r < 4; r++) for (let b = -1; b < 2; b++) { const x0 = b * 8 + (r % 2 ? 4 : 0), c = pick(R, ['#a8452f', '#b5543a', '#9a3d2a']); for (let y = r * 4; y < r * 4 + 3; y++) for (let x = x0; x < x0 + 7; x++) if (x >= 0 && x < 16) px(g, x, y, R() < .15 ? '#8c3424' : c) } }
function glass(g) { g.clearRect(0, 0, 16, 16); g.fillStyle = 'rgba(200,232,240,.22)'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#e8f6fa'; g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1); g.fillRect(0, 0, 1, 16); g.fillRect(15, 0, 1, 16); for (const [x, y] of [[3, 4], [4, 3], [5, 2], [10, 9], [11, 8]]) px(g, x, y, 'rgba(255,255,255,.75)') }
function lantern(g, R) { each((x, y) => px(g, x, y, pick(R, ['#ffcf6a', '#ffc04a', '#ffd98a', '#ffb43c']))); g.fillStyle = '#2b2320'; g.fillRect(0, 0, 16, 2); g.fillRect(0, 14, 16, 2); g.fillRect(0, 0, 2, 16); g.fillRect(14, 0, 2, 16); g.fillRect(7, 0, 2, 16); g.fillRect(0, 7, 16, 2) }
function hay(g, R) { each((x, y) => px(g, x, y, (y === 6 || y === 9) ? '#8a6a2a' : pick(R, x % 3 ? ['#d9b04a', '#e2bc58'] : ['#c89a35', '#d0a43e']))) }
export const BLOCKS = [
  { k: 'plank', n: 'Maple planks', paint: planks },
  { k: 'stone', n: 'River stone', paint: (g, R) => speckle(g, R) },
  { k: 'moss', n: 'Mossy stone', paint: moss },
  { k: 'gold', n: 'Golden leaves', paint: leaves(LEAVES[0]) },
  { k: 'bloom', n: 'Blossom', paint: leaves(LEAVES[2]) },
  { k: 'brick', n: 'Red brick', paint: brick },
  { k: 'glass', n: 'Glass', paint: glass, glass: true },
  { k: 'lamp', n: 'Lantern', paint: lantern, glow: true },
  { k: 'hay', n: 'Hay bale', paint: hay },
]
export const MAX_BLOCKS = 400, TOP = 24
const canvases = BLOCKS.map((b, i) => { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); b.paint(g, rnd(i * 7919 + 17)); return c })

// A small cube for the hotbar: the top, then the two sides a little darker.
export function icon(i, size = 48) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), t = canvases[i], s = size / 48; g.imageSmoothingEnabled = false
  for (const [m, dark] of [[[1.25, .625, -1.25, .625, 24, 4], 0], [[1.25, .625, 0, 1.375, 4, 14], .18], [[1.25, -.625, 0, 1.375, 24, 24], .36]]) { g.setTransform(m[0] * s, m[1] * s, m[2] * s, m[3] * s, m[4] * s, m[5] * s); g.drawImage(t, 0, 0); if (dark) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(20,12,6,${dark})`; g.fillRect(0, 0, 16, 16); g.globalCompositeOperation = 'source-over' } }
  return c
}

// Five letters a block: x and z in 10 bits each, the height in 5, the kind in 5.
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', IDX = Object.fromEntries([...ABC].map((c, i) => [c, i]))
export function pack(list) { let s = ''; for (const [x, y, z, t] of list) { const v = ((x + 512) & 1023) * 1048576 + ((z + 512) & 1023) * 1024 + (y & 31) * 32 + (t & 31); for (let k = 4; k >= 0; k--) s += ABC[(v >> (6 * k)) & 63] } return s }
export function unpack(s) {
  const out = []; if (typeof s !== 'string') return out
  for (let i = 0; i + 5 <= s.length && out.length < MAX_BLOCKS; i += 5) { let v = 0, ok = true; for (let k = 0; k < 5; k++) { const d = IDX[s[i + k]]; if (d === undefined) { ok = false; break } v = v * 64 + d } if (!ok) continue
    const x = Math.floor(v / 1048576) - 512, z = (Math.floor(v / 1024) & 1023) - 512, y = (v >> 5) & 31, t = v & 31; if (Math.abs(x) <= 505 && Math.abs(z) <= 505 && y <= TOP && t < BLOCKS.length) out.push([x, y, z, t]) }
  return out
}
const key = (x, y, z) => ((x + 512) * 1024 + (z + 512)) * 32 + y, col = (x, z) => (x + 512) * 1024 + (z + 512)

const GEO = new THREE.BoxGeometry(1, 1, 1).translate(.5, .5, .5), M = new THREE.Matrix4()
export class Builds {
  constructor(scene) {
    this.scene = scene; this.owners = new Map(); this.names = new Map(); this.cells = new Map(); this.cols = new Map(); this.count = 0
    this.mats = BLOCKS.map((b, i) => { const t = new THREE.CanvasTexture(canvases[i]); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return pictured(dress(new THREE.MeshStandardMaterial({ map: t, roughness: b.glass ? .12 : .88, transparent: !!b.glass, depthWrite: !b.glass, side: b.glass ? THREE.DoubleSide : THREE.FrontSide }), { cap: 0, glow: b.glow ? 1.6 : 0 })) })
    this.meshes = BLOCKS.map((b, i) => this.mesh(i, 256))
    // Where a block would go, and the block you would break.
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.02, 1.02, 1.02).translate(.5, .5, .5))
    this.ghost = new THREE.Group(); this.ghost.add(new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: '#fff6e0', transparent: true, opacity: .9, fog: false })), new THREE.Mesh(GEO, new THREE.MeshBasicMaterial({ color: '#fff6e0', transparent: true, opacity: .16, depthWrite: false, fog: false })))
    // The block in your hand while you build, low on the right.
    this.hand = new THREE.Mesh(GEO, this.mats[0]); this.hand.visible = false; this.hand.scale.setScalar(.2); this.hand.renderOrder = 7; this.swingT = 0; scene.add(this.hand); this.bob = 0
    this.mark = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: '#ff8a6a', fog: false })); this.ghost.visible = this.mark.visible = false; this.ghost.renderOrder = this.mark.renderOrder = 6; scene.add(this.ghost, this.mark)
  }
  mesh(i, cap) { const m = new THREE.InstancedMesh(GEO, this.mats[i], cap); m.count = 0; m.frustumCulled = false; m.castShadow = !BLOCKS[i].glass; m.receiveShadow = true; m.customDepthMaterial = shade(m); this.scene.add(m); return m }
  // Someone's whole list of blocks, or null when they leave. 'me' is you.
  set(owner, list, name) { if (list?.length) this.owners.set(owner, list); else this.owners.delete(owner); if (name) this.names.set(owner, name); this.rebuild() }
  rebuild() {
    this.cells.clear(); this.cols.clear(); const n = BLOCKS.map(() => [])
    for (const [o, list] of this.owners) for (const b of list) { const k = key(b[0], b[1], b[2]); if (this.cells.has(k)) continue; this.cells.set(k, { t: b[3], o }); const c = col(b[0], b[2]); if (!this.cols.has(c)) this.cols.set(c, []); this.cols.get(c).push(b[1]); n[b[3]].push(b) }
    this.count = this.cells.size
    n.forEach((list, i) => { let m = this.meshes[i]; if (list.length > m.instanceMatrix.count) { this.scene.remove(m); m.dispose(); m = this.meshes[i] = this.mesh(i, Math.max(list.length, m.instanceMatrix.count * 2)) } list.forEach((b, j) => m.setMatrixAt(j, M.makeTranslation(b[0], b[1], b[2]))); m.count = list.length; m.instanceMatrix.needsUpdate = true })
  }
  at(x, y, z) { return this.cells.get(key(x, y, z)) }
  // The highest block top under a circle of radius r at height y or a little above, or -Infinity.
  floor(x, z, y, r) {
    let top = -Infinity; for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++) { const c = this.cols.get(col(i, j)); if (c) for (const b of c) if (b + 1 <= y + .35 && b + 1 > top) top = b + 1 }
    return top
  }
  // Pushes p out of any block beside it at height y. Blocks under the feet and over the head do not count.
  push(p, r, y) {
    const cx = Math.floor(p.x), cz = Math.floor(p.z); for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) { const c = this.cols.get(col(i, j)); if (c) for (const b of c) if (b + 1 > y + .12 && b < y + 1.6) outOfBox(p, r, i + .5, j + .5, 1, 0, .5, .5) }
  }
  // Steps through the grid along a ray. Returns the first block or the ground it meets, and the cell just before it.
  ray(o, d, max) {
    let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z), t = 0; const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z)
    const dx = sx ? Math.abs(1 / d.x) : Infinity, dy = sy ? Math.abs(1 / d.y) : Infinity, dz = sz ? Math.abs(1 / d.z) : Infinity
    let mx = sx > 0 ? (x + 1 - o.x) * dx : sx < 0 ? (o.x - x) * dx : Infinity, my = sy > 0 ? (y + 1 - o.y) * dy : sy < 0 ? (o.y - y) * dy : Infinity, mz = sz > 0 ? (z + 1 - o.z) * dz : sz < 0 ? (o.z - z) * dz : Infinity
    let px = x, py = y, pz = z
    for (let i = 0; i < 256 && t <= max; i++) {
      if (y < 0) return { place: [px, py, pz], t, ground: true }
      const b = i ? this.at(x, y, z) : null; if (b) return { cell: [x, y, z], block: b, place: [px, py, pz], t }
      px = x; py = y; pz = z; if (mx < my && mx < mz) { x += sx; t = mx; mx += dx } else if (my < mz) { y += sy; t = my; my += dy } else { z += sz; t = mz; mz += dz }
    }
    return null
  }
  swing() { this.swingT = .22 }
  held(i, camera, dt = 0, speed = 0) {
    const h = this.hand; h.visible = i >= 0; if (i < 0) return; h.material = this.mats[i]; this.swingT = Math.max(0, this.swingT - dt); this.bob += dt * Math.min(speed, 7) * 1.6; const s = Math.sin(this.swingT / .22 * Math.PI)
    h.position.set(.44, -.36 + Math.abs(Math.sin(this.bob)) * .025 + s * .05, -.78 - s * .1).applyQuaternion(camera.quaternion).add(camera.position); h.quaternion.copy(camera.quaternion); h.rotateY(-.6 + s * .3); h.rotateX(.18 - s * .6); h.translateX(-.1); h.translateY(-.1); h.translateZ(-.1)
  }
  show(place, cell) { this.ghost.visible = !!place; if (place) this.ghost.position.set(...place); this.mark.visible = !!cell; if (cell) this.mark.position.set(...cell) }
}
