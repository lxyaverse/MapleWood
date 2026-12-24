import assert from 'node:assert/strict'
import { Indoors, Solid, outOfBox, walk } from '../public/js/solid.js'
let n = 0; const test = (name, f) => { f(); n++; console.log('ok  ' + name) }
const R = .32, gap = (p, x, z, hl, hw, yaw) => { const fx = -Math.sin(yaw), fz = -Math.cos(yaw), dx = p.x - x, dz = p.z - z; return Math.hypot(Math.max(0, Math.abs(dx * fx + dz * fz) - hl), Math.max(0, Math.abs(dz * fx - dx * fz) - hw)) }
test('nobody walks into a car or a post, from any side, at any speed or frame rate', () => {
  const s = new Solid(); s.box(10, 5, 2.3, .93, 1.7); s.circle(20, 5, .16); const push = (p, r) => s.push(p, r)
  for (const step of [.02, .12, .75, 3]) for (let a = 0; a < 6.28; a += .05) for (const [x, z] of [[10, 5], [20, 5]]) { const p = { x: x + Math.cos(a) * 6, z: z + Math.sin(a) * 6 }; for (let d = 0; d < 12; d += step) { walk(p, -Math.cos(a) * step, -Math.sin(a) * step, R, push, () => true); assert.ok(gap(p, 10, 5, 2.3, .93, 1.7) > R - .01 && Math.hypot(p.x - 20, p.z - 5) > R + .15, `${step} ${a} ${p.x},${p.z}`) } }
})
test('walking along a car slides past it', () => { const s = new Solid(); s.box(0, 0, 2.3, .9, Math.PI / 2); const p = { x: -5, z: 1.9 }; for (let i = 0; i < 220; i++) walk(p, .05, -.01, R, (q, r) => s.push(q, r), () => true); assert.ok(p.x > 4.5, String(p.x)) })
test('things on the border of a square are found from both sides', () => { const s = new Solid(); s.circle(8, 8, .3); for (const [x, z] of [[7.7, 7.7], [8.3, 8.3], [7.7, 8.3], [8.3, 7.7]]) { const p = { x, z }; assert.ok(s.push(p, R) > 0) } })
test('something exactly in the middle still gets out', () => { const p = { x: 0, z: 0 }; outOfBox(p, R, 0, 0, 1, 0, 2, 1); assert.ok(Math.abs(p.z) >= 1 + R - .001 || Math.abs(p.x) >= 2 + R - .001); const s = new Solid(); s.circle(3, 3, .5); const q = { x: 3, z: 3 }; s.push(q, R); assert.ok(Math.hypot(q.x - 3, q.z - 3) > .8) })
test('a step looks at a handful of things, not all of them', () => { const s = new Solid(); for (let i = 0; i < 4000; i++) s.circle((i * 37.7) % 1000 - 500, (i * 91.3) % 1000 - 500, .3); s.push({ x: 0, z: 0 }, R); let most = 0; for (let i = 0; i < s.n * s.n; i++) most = Math.max(most, s.start[i + 1] - s.start[i]); assert.ok(most < 24, String(most)) })
test('indoors: the walls hold, and the camera stays in front of tall shelves', () => {
  const r = new Indoors(10, 8, 3, [{ x: 0, z: 0, w: 1, d: 3, h: 2 }, { x: 3, z: 0, w: 1, d: 1, h: .8 }]); for (let i = 0; i < 300; i++) { const p = { x: -3, z: 2 }, a = i; for (let k = 0; k < 40; k++) { r.move(p, Math.cos(a) * .6, Math.sin(a) * .6, R); assert.ok(r.ok(p, R)) } }
  assert.ok(Math.abs(r.ray(-3, 1.5, 0, 1, 0, 0, 9) - 2.28) < .01); assert.ok(r.ray(5 - 3, 1.5, 0, 1, 0, 0, 9) > 2.7); assert.ok(r.ray(-3, 1.5, 0, 0, 1, 0, 9) < 1.3)
})
console.log(`\n${n} passed`)
