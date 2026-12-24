import assert from 'node:assert/strict'
import { BEHIND, CAT, PET, SEATS, Walker, beside, floor, freeSeat } from '../public/js/walk.js'
let n = 0; const test = (name, f) => { f(); n++; console.log('ok  ' + name) }
const run = (w, sec, kx, kz) => { for (let t = 0; t < sec; t += 1 / 30) { const got = w.step(1 / 30, kx, kz); if (got) return got } }
const catGap = (w) => Math.hypot(w.x - CAT[0], w.z - CAT[1])
test('walking every way for a long time never leaves the room or enters the stove or cat', () => { const w = new Walker(); w.stand(); for (let i = 0; i < 400; i++) { const a = i * 2.399; run(w, .7, Math.cos(a), Math.sin(a)); assert.ok(Math.abs(w.x) <= 3.63 && w.z >= -1.11 && w.z <= 2.51, `${w.x},${w.z}`); assert.ok(catGap(w) > .45); assert.ok(Math.hypot(w.x + 3.75, w.z - .1) > .8) } })
test('from anywhere, every stool and the cat can be reached', () => { for (let x = -3.6; x <= 3.6; x += .9) for (let z = -1; z <= 2.5; z += .5) { SEATS.forEach((s, i) => { const w = new Walker(); w.stand(); [w.x, w.z] = floor(x, z); w.go(s, BEHIND, { sit: i }); assert.deepEqual(run(w, 12, 0, 0), { sit: i }, `seat ${i} from ${x},${z}`) }); const w = new Walker(); w.stand(); [w.x, w.z] = floor(x, z); w.go(...PET, { pet: true }); assert.ok(run(w, 12, 0, 0)?.pet, `cat from ${x},${z}`); assert.equal(w.near(new Set()), 'cat') } })
test('a key press takes over from a tapped destination, except on the way back to work', () => { const w = new Walker(); w.stand(); w.go(3, 2); w.step(.03, -1, 0); assert.equal(w.goal, null); w.go(3, BEHIND, { sit: 5 }, true); w.step(.03, -1, 0); assert.ok(w.goal) })
test('taken stools are not offered', () => { const w = new Walker(); w.stand(); assert.equal(w.near(new Set()), 0); assert.equal(w.near(new Set([0])), null) })
test('the closest free stool is chosen', () => { assert.equal(freeSeat(new Set()), 0); assert.equal(freeSeat(new Set([0]), 0), 1); assert.equal(freeSeat(new Set([0, 1]), 0), 2); assert.equal(freeSeat(new Set([3]), 2.6), 5); assert.equal(freeSeat(new Set([0, 1, 2, 3, 4, 5, 6])), -1) })
test('beside means the next stool along', () => { assert.ok(beside(0, 1) && beside(0, 2) && beside(3, 5)); assert.ok(!beside(1, 2) && !beside(0, 0)) })
console.log(`\n${n} passed`)
