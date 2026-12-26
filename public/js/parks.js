// Parks: benches to sit and study on, park lamps and snowy bushes. Bryant Park also gets its winter rink, a holiday
// market beside the ice, a big tree with lights, and its fountain, frozen over.
import * as THREE from 'three'
import { K, hash } from './config.js'
import { dress, pictured } from './materials.js'
import { Kit } from './shapes.js'
import { instanced, panels, atlas, BULBS } from './props.js'
import { RINK } from './city.js'
import { STALLS } from './places.js'

const std = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, ...o }), FONT = '"Overpass", "Highway Gothic", Arial, sans-serif'
const area = (p) => { let s = 0; const n = p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n; s += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1] } return s / 2 }
const inside = (p, x, z) => { let c = false; const n = p.length / 2; for (let i = 0, j = n - 1; i < n; j = i++) { const xi = p[i * 2], zi = p[i * 2 + 1], xj = p[j * 2], zj = p[j * 2 + 1]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c } return c }

// Where everything goes. Done before the trees are planted, so no tree stands on the ice or in a stall.
export function planParks(city) {
  const out = { benches: [], stalls: [], lamps: [], bushes: [], keep: [], rink: null, tree: null, fountain: null }, td = city.d.trees
  const tree = (x, z, r) => { for (let i = 0; i < td.length; i += 2) if (Math.abs(td[i] - x) < r && Math.abs(td[i + 1] - z) < r) return true; return false }
  const open = (x, z, r) => city.kindAt(x, z) !== K.ROAD && city.wall(x, z) > r && Math.abs(x) < 505 && Math.abs(z) < 505
  const taken = (x, z, r) => [...out.benches, ...out.stalls, ...out.lamps].some(b => Math.abs(b.x - x) + Math.abs(b.z - z) < r)
  const bench = (x, z, yaw, park) => { if (open(x, z, 1) && !tree(x, z, 1.1) && !taken(x, z, 2.2)) out.benches.push({ x, z, yaw, park }) }
  const lamp = (x, z) => { if (open(x, z, .4) && !tree(x, z, .7) && !taken(x, z, 1.2)) out.lamps.push({ x, z }) }
  const ice = city.d.areas.find(a => a.n === RINK), bp = city.d.areas.find(a => a.n === 'Bryant Park')
  if (ice && bp) {
    const xs = ice.p.filter((_, i) => i % 2 === 0), zs = ice.p.filter((_, i) => i % 2), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
    out.rink = { x: cx, z: cz, hw: (x1 - x0) / 2, hd: (z1 - z0) / 2 }; out.keep.push([x0 - 2, z0 - 11, x1 + 12, z1 + 2])
    // Six stalls face the ice from the north, two more stand at the east end. The rental is nearest the way in.
    for (let i = 0; i < 6; i++) out.stalls.push({ x: cx - 25 + i * 10, z: z0 - 8, yaw: Math.PI, k: i })
    for (const s of [-1, 1]) out.stalls.push({ x: x1 + 8, z: cz + s * 9, yaw: Math.PI / 2, k: s < 0 ? 6 : 7 })
    // Benches along the south side, watching the skaters, with lamps between them.
    for (let j = 0; j < 9; j++) bench(cx - 24 + j * 6, z1 + 6, 0, 'Bryant Park')
    for (let j = 0; j < 5; j++) lamp(cx - 27 + j * 12, z1 + 7.4)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) lamp(cx + sx * (out.rink.hw + 3), cz + sz * (out.rink.hd + 3))
    // The big tree stands at the west end of the ice, and the fountain beyond it, near Sixth Avenue.
    out.tree = { x: x0 - 10, z: cz }; out.keep.push([x0 - 14, cz - 4, x0 - 6, cz + 4])
    const bx = Math.min(...bp.p.filter((_, i) => i % 2 === 0)); out.fountain = { x: bx + 18, z: cz }; out.keep.push([bx + 13, cz - 5, bx + 23, cz + 5])
    for (let a = 0; a < 4; a++) { const t = a * Math.PI / 2 + Math.PI / 4, x = out.fountain.x + Math.cos(t) * 7, z = out.fountain.z + Math.sin(t) * 7; bench(x, z, Math.atan2(Math.cos(t), Math.sin(t)), 'Bryant Park'); lamp(out.fountain.x + Math.cos(t + Math.PI / 4) * 8.5, out.fountain.z + Math.sin(t + Math.PI / 4) * 8.5) }
  }
  // Every other park big enough to sit in: benches along its edges facing in, a lamp beside every other one, and bushes.
  for (const a of city.d.areas) {
    if (a.k !== 'park' || a.n === 'Bryant Park' || Math.abs(area(a.p)) < 250) continue; const p = a.p, n = p.length / 2, name = a.n || 'the plaza'; let made = 0
    for (let i = 0; i < n && made < 10; i++) {
      const ax = p[i * 2], az = p[i * 2 + 1], bx = p[(i + 1) % n * 2], bz = p[(i + 1) % n * 2 + 1], l = Math.hypot(bx - ax, bz - az); if (l < 7) continue
      const ux = (bx - ax) / l, uz = (bz - az) / l; let nx = -uz, nz = ux; if (!inside(p, (ax + bx) / 2 + nx * 2, (az + bz) / 2 + nz * 2)) { nx = -nx; nz = -nz }
      for (let s = 3.5; s < l - 3 && made < 10; s += 7.5) {
        const x = ax + ux * s + nx * 1.5, z = az + uz * s + nz * 1.5; if (!inside(p, x, z)) continue; const was = out.benches.length; bench(x, z, Math.atan2(-nx, -nz), name)
        if (out.benches.length > was) { made++; if (made % 2) lamp(x + ux * 2.2 - nx * .5, z + uz * 2.2 - nz * .5); else if (open(x - ux * 2.2, z - uz * 2.2, .8) && !tree(x - ux * 2.2, z - uz * 2.2, .9)) out.bushes.push({ x: x - ux * 2.3 - nx * .3, z: z - uz * 2.3 - nz * .3, s: .7 + hash(made + i) * .4 }) }
      }
    }
  }
  // Campfires on the river's near bank: a ring of stones, and logs to sit on around the fire, facing it and the water.
  out.fires = []; out.scopes = []; const river = city.d.areas.find(a => a.k === 'water'), FIRES = ['Campfire by the river', 'Campfire at the bend', 'Campfire under the maples']
  if (river) {
    const P = river.p, L = P.length, bankAt = (x) => { let z = null; for (let i = 0; i < L; i += 2) { const ax = P[i], az = P[i + 1], bx = P[(i + 2) % L], bz = P[(i + 3) % L]; if (ax !== bx && (ax - x) * (bx - x) <= 0) { const q = az + (bz - az) * (x - ax) / (bx - ax); if (z === null || q < z) z = q } } return z }
    for (const x0 of [-10, 70, -95, 150, -175, 230]) {
      if (out.fires.length >= FIRES.length) break
      for (const dx of [0, 7, -7, 14, -14]) {
        const x = x0 + dx, b = bankAt(x); if (b === null) continue; const z = b - 8.5
        const logs = [-Math.PI / 2 - .8, -Math.PI / 2 + .8, -Math.PI / 2 - 2.05, -Math.PI / 2 + 2.05].map(t => ({ x: x + Math.cos(t) * 2.7, z: z + Math.sin(t) * 2.7, yaw: Math.atan2(Math.cos(t), Math.sin(t)) }))
        if (!open(x, z, 4.5) || logs.some(l => !open(l.x, l.z, 1.2)) || taken(x, z, 9)) continue
        const park = FIRES[out.fires.length]; out.fires.push({ x, z, n: park }); out.keep.push([x - 5.5, z - 5.5, x + 5.5, z + 5.5])
        for (const l of logs) out.benches.push({ ...l, park, log: true })
        break
      }
    }
    // A telescope a few steps from the first three campfires, pointing away from the fire, for looking at the stars.
    // It needs open sky: no tree within six metres.
    for (const f of out.fires.slice(0, 3)) for (const r of [6.5, 9, 12]) for (const t of [0, .6, -.6, 1.2, -1.2, 1.8, -1.8, 2.4, -2.4, 3.14]) { const x = f.x + Math.cos(t) * r, z = f.z + Math.sin(t) * r; if (out.scopes.some(q => q.n === f.n)) break; if (open(x, z, 1.4) && !taken(x, z, 1.5) && !tree(x, z, 6)) { out.scopes.push({ x, z, yaw: Math.atan2(x - f.x, z - f.z), n: f.n }); out.keep.push([x - 1.2, z - 1.2, x + 1.2, z + 1.2]); break } }
  }
  out.blocks = (x, z) => out.keep.some(([a, b, c, d]) => x > a && x < c && z > b && z < d)
  // Swings: a wooden frame with two seats, a short walk back from each of the first three campfires, facing the fire and the river.
  out.swings = []; const dryAt = (x, z) => !river || !(inside(river.p, x, z) || inside(river.p, x, z + 3) || inside(river.p, x, z - 3))
  for (const f of out.fires.slice(0, 3)) {
    let made = false
    for (const r of [12, 15, 18, 21]) { for (const t of [-1.57, -1.1, -2.04, -.7, -2.44, -.3, -2.84]) { const x = f.x + Math.cos(t) * r, z = f.z + Math.sin(t) * r
      if (open(x, z, 2.6) && open(x - 1.7, z, 1) && open(x + 1.7, z, 1) && !tree(x, z, 2.2) && !tree(x - 1.7, z, 1.3) && !tree(x + 1.7, z, 1.3) && !taken(x, z, 4.5) && dryAt(x, z) && !out.blocks(x, z) && !out.scopes.some(q => Math.hypot(q.x - x, q.z - z) < 4)) {
        out.swings.push({ x, z, yaw: Math.PI, n: f.n }); for (const s of [-.75, .75]) out.benches.push({ x: x + s, z, yaw: Math.PI, park: f.n, swing: true }); made = true; break } } if (made) break }
  }
  // Hammocks: strung between two trees about four metres apart, a little way back from each of the first five campfires, with
  // clear grass between the trunks and in front. You lie facing the fire.
  out.hammocks = []
  for (const f of out.fires.slice(0, 5)) {
    const near = []; for (let i = 0; i < td.length; i += 2) { const d = Math.hypot(td[i] - f.x, td[i + 1] - f.z); if (d > 7 && d < 32) near.push([td[i], td[i + 1], d]) }
    let best = null
    for (const a of near) for (const b of near) {
      if (b === a || a[0] > b[0]) continue; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 3.5 || L > 4.6) continue
      const x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, d = Math.hypot(x - f.x, z - f.z); if (best && d >= best.d) continue
      const clear = (px, pz, r) => near.every(t => t === a || t === b || Math.hypot(t[0] - px, t[1] - pz) > r)
      if (!open(x, z, 1.4) || !clear(x, z, 1.5) || !clear(x + ux * .9, z + uz * .9, 1) || !clear(x - ux * .9, z - uz * .9, 1) || !clear(x - uz * 1.2, z + ux * 1.2, 1) || !clear(x + uz * 1.2, z - ux * 1.2, 1)) continue
      if (!dryAt(x, z) || taken(x, z, 3.5) || out.blocks(x, z) || out.swings.some(s => Math.hypot(s.x - x, s.z - z) < 5) || out.scopes.some(q => Math.hypot(q.x - x, q.z - z) < 4) || d < 8) continue
      let nx = -uz, nz = ux; if (nx * (f.x - x) + nz * (f.z - z) < 0) { nx = -nx; nz = -nz }
      best = { d, x, z, ux, uz, L, yaw: Math.atan2(-nx, -nz), n: f.n }
    }
    if (best) { out.hammocks.push(best); out.benches.push({ x: best.x, z: best.z, yaw: best.yaw, park: best.n, hammock: true, h: .62 }) }
  }
  // Wildflowers in the grass, in little clumps of one colour: never on a path, in or right by the river, at a fire or against a trunk.
  out.flowers = []; { const cells = new Map(); for (let i = 0; i < td.length; i += 2) { const k = Math.floor(td[i] / 2) * 4096 + Math.floor(td[i + 1] / 2); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(td[i], td[i + 1]) }
    const trunk = (x, z) => { const cx = Math.floor(x / 2), cz = Math.floor(z / 2); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = cells.get((cx + a) * 4096 + cz + b); if (l) for (let i = 0; i < l.length; i += 2) if (Math.abs(l[i] - x) < .8 && Math.abs(l[i + 1] - z) < .8) return true } return false }
    const wet = (x, z) => river && (inside(river.p, x, z) || inside(river.p, x, z - 3) || inside(river.p, x, z + 3)), u = hash
    for (let i = 0; i < 3800; i++) { const cx = (u(i * 8 + 1) - .5) * 1000, cz = (u(i * 8 + 2) - .5) * 1000, c = Math.floor(u(i * 8 + 3) * 6), n = 4 + Math.floor(u(i * 8 + 4) * 7)
      if (!open(cx, cz, 1) || wet(cx, cz) || out.blocks(cx, cz) || out.fires.some(f => Math.abs(f.x - cx) + Math.abs(f.z - cz) < 8) || taken(cx, cz, 2)) continue
      for (let j = 0; j < n; j++) { const x = cx + (u(i * 64 + j * 4 + 9001) - .5) * 3.4, z = cz + (u(i * 64 + j * 4 + 9002) - .5) * 3.4; if (open(x, z, .3) && !trunk(x, z)) out.flowers.push({ x, z, c, s: 1.35 + u(i * 64 + j * 4 + 9003) * .6, yaw: u(i * 64 + j * 4 + 9004) * 6.28 }) } } }
  return out
}

// Draws what planParks placed, and makes it solid. Glows go into the city's one list of little lights.
export function makeParks(scene, city, light, glow, park) {
  const S = city.solid
  // A slatted wooden bench with iron ends. Its seat is at the origin; the back is behind the sitter, towards +z.
  const bench = new Kit(); for (const z of [-.17, 0, .17]) bench.box(1.8, .045, .13, '#80552f', 0, .45, z)
  for (const y of [.64, .8]) bench.box(1.8, .11, .04, '#80552f', 0, y, .3, .2, 0, 0)
  for (const x of [-.8, .8]) bench.box(.07, .45, .07, '#1d2023', x, .225, -.2).box(.07, .92, .07, '#1d2023', x, .46, .27, .2, 0, 0).box(.07, .05, .52, '#1d2023', x, .64, -.01)
  instanced(scene, bench.build(), dress(std(), { cap: .9 }), park.benches.filter(b => !b.log && !b.swing).map(b => [b.x, .1, b.z, b.yaw]), { far: 200 })
  // Campfires: logs to sit on, a ring of stones, and a stack of wood. The flames themselves move, so nature.js draws them.
  const logs = park.benches.filter(b => b.log)
  if (logs.length) {
    const log = new Kit().cyl(.24, .24, 1.7, '#6e4527', 0, .22, 0, 0, 0, Math.PI / 2).cyl(.2, .2, .03, '#c9a06a', .86, .22, 0, 0, 0, Math.PI / 2).cyl(.2, .2, .03, '#c9a06a', -.86, .22, 0, 0, 0, Math.PI / 2)
    instanced(scene, log.build(), dress(std(), { cap: .9 }), logs.map(b => [b.x, .1, b.z, b.yaw]), { far: 200 })
    const pit = new Kit(); for (let i = 0; i < 10; i++) { const t = i / 10 * Math.PI * 2; pit.box(.3, .2 + (i % 3) * .04, .24, i % 2 ? '#7d7a74' : '#8f8b83', Math.cos(t) * .78, .12, Math.sin(t) * .78, 0, -t, 0) }
    for (let i = 0; i < 4; i++) { const t = i / 4 * Math.PI; pit.box(1.05, .13, .13, '#4a2e1a', 0, .16 + i * .05, 0, 0, t, .32) }
    pit.box(.9, .04, .9, '#2a2420', 0, .06, 0)
    instanced(scene, pit.build(), dress(std(), { cap: .8 }), park.fires.map(f => [f.x, .1, f.z, 0]), { far: 220 })
    for (const f of park.fires) { S.circle(f.x, f.z, .95); glow.push([f.x, .7, f.z, '#ffb15a', 2.4]); light.add(f.x, f.z, 13, '#ff9548', 1.2) }
  }
  for (const b of park.benches) S.box(b.x + Math.sin(b.yaw) * .1, b.z + Math.cos(b.yaw) * .1, .3, .9, b.yaw)
  // Park lamps: a black post and a round lamp, warm at night.
  const post = new Kit().cyl(.05, .07, 3.4, '#1b1d1f', 0, 1.7, 0, 0, 0, 0, 7).cyl(.13, .16, .5, '#1b1d1f', 0, .25, 0, 0, 0, 0, 8).cyl(.12, .08, .14, '#1b1d1f', 0, 3.42, 0, 0, 0, 0, 8).build()
  const list = park.lamps.map(l => [l.x, .1, l.z, 0]); instanced(scene, post, dress(std(), { cap: .9 }), list, { shadow: false, far: 220 })
  instanced(scene, new THREE.SphereGeometry(.21, 10, 7).translate(0, 3.66, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.35, 1) }), list, { shadow: false, far: 260 })
  for (const l of park.lamps) { S.circle(l.x, l.z, .12); glow.push([l.x, 3.66, l.z, '#ffd29a', 1.5]); light.add(l.x, l.z, 9, '#ffb469', .5) }
  // Hammocks: a striped cloth bed in three pieces, sagging in the middle, on ropes to the two trunks. It rocks gently about the
  // line between the trunks, with whoever is lying in it.
  const CLOTHS = ['#e85d4a', '#3f8fd8', '#f2b440', '#2f9e6b', '#7d4fd0']; park.swingSeats = []
  park.benches.filter(b => b.hammock).forEach((b, i) => {
    const h = park.hammocks.find(q => q.x === b.x && q.z === b.z); if (!h) return
    const L = h.L, bl = L - 1.3, c = CLOTHS[i % CLOTHS.length], k = new Kit(), drop = .88
    k.box(bl * .56, .05, .86, c, 0, -drop, 0).box(bl * .56, .052, .16, '#f4efe2', 0, -drop, -.2).box(bl * .56, .052, .16, '#f4efe2', 0, -drop, .2)
    k.box(bl * .26, .05, .86, c, bl * .39, -drop + .04, 0, 0, 0, .3).box(bl * .26, .05, .86, c, -bl * .39, -drop + .04, 0, 0, 0, -.3)
    for (const s of [-1, 1]) { const ex = s * (bl / 2 + .02), ey = -drop + .1, ax = s * (L / 2 - .2), len = Math.hypot(ax - ex, -ey); for (const w of [-.32, .32]) k.box(.03, len, .03, '#d8c39a', (ax + ex) / 2, ey / 2, w, 0, 0, -Math.asin((ax - ex) / len)) }
    const outer = new THREE.Group(), inner = new THREE.Group(), m = new THREE.Mesh(k.build(), dress(std(), { cap: .3 })); m.castShadow = true
    outer.position.set(h.x, 1.5, h.z); outer.rotation.y = Math.atan2(-h.uz, h.ux); inner.add(m); outer.add(inner); scene.add(outer); park.swingSeats.push({ b, inner, soft: true })
  })
  // Swings: four slanted posts and a top bar. Each seat hangs on two ropes from a pivot under the bar, and swings with whoever sits on it.
  if (park.swings?.length) {
    const wood = dress(std(), { cap: .6 }), frame = new Kit(); for (const sx of [-1.65, 1.65]) frame.box(.13, 2.8, .13, '#6b4428', sx, 1.3, .55, -.37).box(.13, 2.8, .13, '#6b4428', sx, 1.3, -.55, .37); frame.box(3.5, .15, .15, '#7a4e2e', 0, 2.62, 0)
    const fg = frame.build(), seat = new Kit().box(.035, 2, .035, '#d8c39a', -.3, -1, 0).box(.035, 2, .035, '#d8c39a', .3, -1, 0).box(.72, .07, .34, '#8a5a34', 0, -2.02, 0).build()
    for (const s of park.swings) { const m = new THREE.Mesh(fg, wood); m.position.set(s.x, .1, s.z); m.rotation.y = s.yaw; m.castShadow = m.receiveShadow = true; scene.add(m); for (const sx of [-1.65, 1.65]) for (const sz of [-1, 1]) S.circle(s.x + sx, s.z + sz, .15) }
    for (const b of park.benches) if (b.swing) { const outer = new THREE.Group(), inner = new THREE.Group(), m = new THREE.Mesh(seat, wood); outer.position.set(b.x, 2.57, b.z); outer.rotation.y = b.yaw; m.castShadow = true; inner.add(m); outer.add(inner); scene.add(outer); park.swingSeats.push({ b, inner }) }
  }
  // Wildflowers: a stem with a leaf, and a head of four petals tinted per clump, gone a little way off.
  if (park.flowers?.length) { const FC = ['#f4f1ea', '#f6d35b', '#b99be6', '#f29bbd', '#f08a4b', '#e2574c'], mat = dress(std({ roughness: .9 }), { cap: 0 })
    instanced(scene, new Kit().box(.035, .32, .035, '#4f8a3a', 0, .16, 0).box(.11, .03, .05, '#5f9a44', .05, .11, 0).build(), mat, park.flowers.map(f => [f.x, .06, f.z, f.yaw, f.s]), { shadow: false, far: 110 })
    instanced(scene, new Kit().box(.17, .045, .07, '#ffffff', 0, .34, 0).box(.07, .045, .17, '#ffffff', 0, .34, 0).box(.06, .055, .06, '#ffe28a', 0, .355, 0).build(), mat, park.flowers.map(f => Object.assign([f.x, .06, f.z, f.yaw, f.s], { p: FC[f.c] })), { shadow: false, far: 110, paint: true }) }
  if (park.bushes.length) { instanced(scene, new Kit().put(new THREE.SphereGeometry(.6, 9, 6), '#3c6a46', 0, .4, 0, 0, 0, 0, 1, .75, 1).build(), dress(std(), { cap: .7 }), park.bushes.map(b => [b.x, .1, b.z, b.s * 6, b.s]), { far: 200 }); for (const b of park.bushes) S.circle(b.x, b.z, .5 * b.s) }
  const r = park.rink; if (!r) return
  // The rink: white boards with a rail, open at both ends, and lights along the top.
  const boards = new Kit(), B = '#eef0f2', W = r.hw, D = r.hd
  for (const s of [-1, 1]) { boards.box(W * 2 + .2, .95, .12, B, r.x, .48, r.z + s * D).box(W * 2 + .3, .07, .22, '#2f6fd0', r.x, .98, r.z + s * D); S.box(r.x, r.z + s * D, W + .1, .12, Math.PI / 2) }
  for (const s of [-1, 1]) for (const e of [-1, 1]) { const len = D - 2.2, z = r.z + e * (2.2 + len / 2); boards.box(.12, .95, len, B, r.x + s * W, .48, z).box(.22, .07, len + .1, '#2f6fd0', r.x + s * W, .98, z); S.box(r.x + s * W, z, len / 2, .12, 0) }
  const m = new THREE.Mesh(boards.build(), dress(std({ roughness: .5 }), { cap: .6 })); m.receiveShadow = true; scene.add(m)
  for (let t = 0, i = 0; t < 1; t += 1 / 64, i++) { const k = t * 4, side = Math.floor(k), f = k - side, [x, z] = side === 0 ? [r.x - W + f * W * 2, r.z - D] : side === 1 ? [r.x + W, r.z - D + f * D * 2] : side === 2 ? [r.x + W - f * W * 2, r.z + D] : [r.x - W, r.z + D - f * D * 2]; glow.push([x, 1.1, z, i % 3 ? '#fff1d8' : BULBS[i % 5], .5]) }
  light.add(r.x, r.z, 30, '#cfe6ff', .5)
  // Market stalls: a wooden hut with a lit back wall, a counter in front, a coloured roof and a sign.
  const hut = new Kit(), wood = '#6b4a30'; hut.box(3, 2.4, .1, wood, 0, 1.2, 1.05).box(.1, 2.4, 2.2, wood, -1.45, 1.2, 0).box(.1, 2.4, 2.2, wood, 1.45, 1.2, 0).box(3, 1, .1, wood, 0, .5, -1.05).box(3.2, .08, .5, '#4a3020', 0, 1.04, -1.12).box(3, .38, .1, wood, 0, 2.2, -1.05)
  for (let i = 0; i < 5; i++) hut.box(.32, .28, .28, ['#c41e2a', '#e8b23a', '#2f6fd0', '#e8e4dc', '#3f8f7b'][i], -1 + i * .5, 1.22, -.75)
  const roof = new Kit(); for (const s of [-1, 1]) roof.box(1.85, .1, 2.7, '#ffffff', s * .78, 2.82, 0, 0, 0, s * -.52)
  const lit = new Kit().box(2.8, 1.1, .02, '#ffd9a0', 0, 1.75, .99).build(), spots = park.stalls.map(s => { const l = [s.x, .1, s.z, s.yaw]; l.p = STALLS[s.k].color; return l })
  instanced(scene, hut.build(), dress(std(), { cap: .4 }), spots, { far: 220 }); instanced(scene, roof.build(), dress(std({ roughness: .7 }), { cap: 1 }), spots, { paint: true, far: 260 }); instanced(scene, lit, new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.5, 1.3, 1) }), spots, { shadow: false, far: 260 })
  const pic = atlas(512, 64 * STALLS.length, 1, STALLS.length, (g, w, h) => STALLS.forEach((s, i) => { g.fillStyle = '#1e1a17'; g.fillRect(0, i * h, w, h); g.fillStyle = s.color; g.fillRect(0, i * h, w, 6); g.fillRect(0, i * h + h - 6, w, 6); g.fillStyle = '#fff4dc'; g.font = `700 34px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s.n, w / 2, i * h + h / 2 + 2, w - 20) }))
  panels(scene, park.stalls.map(s => { const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw); return [s.x + fx * 1.12, 2.2, s.z + fz * 1.12, Math.atan2(fx, fz), 2.9, .36, s.k] }), 1, STALLS.length, pictured(new THREE.MeshBasicMaterial({ map: pic, color: '#ffffff' })))
  for (const s of park.stalls) {
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw); S.box(s.x, s.z, 1.15, 1.6, s.yaw); s.at = { x: s.x + fx * 2, z: s.z + fz * 2 }; light.add(s.x + fx * 2, s.z + fz * 2, 6, '#ffc07a', .6)
    for (let i = 0; i <= 10; i++) { const t = i / 10 - .5; glow.push([s.x + rx * t * 3.3 + fx * 1.35, 2.48 - Math.abs(t) * .7, s.z + rz * t * 3.3 + fz * 1.35, i % 2 ? '#ffd27a' : BULBS[(i + s.k) % 5], .34]) }
  }
  // The big tree, lit, with room for the ornaments people hang on it.
  const t = park.tree, H = 12, tk = new Kit(); tk.cyl(.35, .45, 1.6, '#4b3426', 0, .8, 0, 0, 0, 0, 8)
  for (let i = 0; i < 6; i++) { const f = i / 6; tk.add(new THREE.ConeGeometry((1 - f) * 3.4 + .4, 3.2, 16, 1, true), i % 2 ? '#1c4030' : '#17372a', 0, 2.4 + f * (H - 3.6), 0) }
  tk.add(new THREE.OctahedronGeometry(.55), '#ffd55a', 0, H + .3, 0)
  const tm = new THREE.Mesh(tk.build(), dress(std({ roughness: .95, side: THREE.DoubleSide }), { cap: .06 })); tm.position.set(t.x, .1, t.z); tm.castShadow = true; scene.add(tm); S.circle(t.x, t.z, 2.4)
  for (let i = 0; i < 260; i++) { const f = i / 260, a = i * 2.39996, h = 1.6 + f * (H - 1.9), rr = (1 - f) * 3.55 + .3; glow.push([t.x + Math.cos(a) * rr, h, t.z + Math.sin(a) * rr, BULBS[i % 5], .4]) }
  glow.push([t.x, H + .3, t.z, '#ffe6b0', 4]); light.add(t.x, t.z, 14, '#ffb35c', .7)
  const orn = park.ornaments = new THREE.InstancedMesh(new THREE.SphereGeometry(.16, 10, 7), new THREE.MeshStandardMaterial({ roughness: .2, metalness: .3 }), 60), col = new THREE.Color(), M = new THREE.Matrix4()
  for (let i = 0; i < 60; i++) { const f = .08 + (i * .618 % 1) * .8, a = i * 2.1 + 1, rr = (1 - f) * 3.5 + .45; orn.setMatrixAt(i, M.makeTranslation(t.x + Math.cos(a) * rr, 1.9 + f * (H - 2.6), t.z + Math.sin(a) * rr)); orn.setColorAt(i, col.set(['#d4202c', '#e8b23a', '#2f6fd0', '#c0c6cc', '#b0266e', '#2e9a6a'][i % 6])) }
  orn.count = 0; orn.frustumCulled = false; scene.add(orn); park.hang = (n) => { orn.count = Math.min(60, n) }
  // The fountain, frozen: a round stone basin of ice, a bowl on a column, and icicles.
  const f = park.fountain, fk = new Kit(); fk.add(new THREE.TorusGeometry(4.2, .3, 6, 32).rotateX(Math.PI / 2), '#b8b2a6', 0, .45, 0).cyl(4.1, 4.1, .1, '#c9dce6', 0, .32, 0, 0, 0, 0, 32).cyl(.5, .7, 1.7, '#b8b2a6', 0, 1.15, 0, 0, 0, 0, 12).cyl(1.6, .55, .45, '#b8b2a6', 0, 2.1, 0, 0, 0, 0, 16).cyl(.18, .25, .7, '#b8b2a6', 0, 2.6, 0, 0, 0, 0, 8)
  for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, l = .25 + hash(i * 7) * .35; fk.add(new THREE.ConeGeometry(.05, l, 5).rotateX(Math.PI), '#e6f3fa', Math.cos(a) * 1.55, 1.88 - l / 2, Math.sin(a) * 1.55) }
  const fm = new THREE.Mesh(fk.build(), dress(std({ roughness: .55 }), { cap: .8 })); fm.position.set(f.x, .05, f.z); fm.castShadow = fm.receiveShadow = true; scene.add(fm); S.circle(f.x, f.z, 4.5)
}
