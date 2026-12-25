// Bryant Park's rink and the holiday market: where the ice goes, and what the stalls sell.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { RINK, addRink } from '../public/js/city.js'
import { STALLS } from '../public/js/places.js'
let n = 0; const test = (name, f) => { f(); n++; console.log('ok  ' + name) }
const d = JSON.parse(readFileSync(new URL('../public/data/city.json', import.meta.url), 'utf8'))
const box = (p) => { const xs = p.filter((_, i) => i % 2 === 0), zs = p.filter((_, i) => i % 2); return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] }

test('the rink is laid on Bryant Park once, inside the park, clear of its trees', () => {
  const before = d.areas.length; addRink(d); addRink(d); assert.equal(d.areas.length, before + 1)
  const r = d.areas.find(a => a.n === RINK), [x0, z0, x1, z1] = box(r.p), [px0, pz0, px1, pz1] = box(d.areas.find(a => a.n === 'Bryant Park').p)
  assert.equal(r.k, 'ice'); assert.ok(x0 > px0 + 20 && x1 < px1 - 20 && z0 > pz0 + 20 && z1 < pz1 - 20); assert.ok((x1 - x0) * (z1 - z0) > 1200)
  for (let i = 0; i < d.trees.length; i += 2) { const x = d.trees[i], z = d.trees[i + 1]; assert.ok(!(x > x0 - 12 && x < x1 + 12 && z > z0 - 11 && z < z1 + 2), `a tree stands at ${x}, ${z}`) }
})
test('a map without Bryant Park gets no rink', () => { const m = { areas: [{ k: 'park', n: 'Elsewhere', p: [0, 0, 10, 0, 10, 10] }] }; addRink(m); assert.equal(m.areas.length, 1) })
test('every stall sells something real, at a fair price, and each thing does one thing', () => {
  assert.equal(STALLS.length, 8); assert.equal(new Set(STALLS.map(s => s.n)).size, 8)
  for (const s of STALLS) { assert.match(s.color, /^#[0-9a-f]{6}$/); assert.ok(s.items.length >= 1)
    for (const o of s.items) { assert.ok(o.name && o.what, s.n); assert.ok(o.price >= 1 && o.price <= 30, o.name); assert.equal(['skates', 'warm', 'food', 'warmers', 'hat', 'ornament'].filter(k => o[k]).length, 1, o.name) } }
  assert.ok(STALLS[0].items[0].skates, 'skates are nearest the way onto the ice')
})
console.log(`${n} passed`)
