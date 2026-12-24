// Snowfall and worn paths, without a browser.
import assert from 'node:assert/strict'
import { SnowGrid } from '../public/js/snow.js'
import { BASE, HALF, MAP, N } from '../public/js/config.js'
let n = 0; const test = (name, f) => { f(); n++; console.log('ok  ' + name) }
const k = BASE.findIndex(b => b > 20), full = BASE[k], city = { kind: new Uint8Array(MAP * MAP).fill(k), segs: [] }, bare = () => new SnowGrid(city, new Uint8Array(N * N)), at = (g, x, z, r = 12) => { let s = 0, c = 0; for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { s += g.H[g.i(x + a / 4, z + b / 4)]; c++ } return s / c }
const later = (g, s, x, z, rate = .5) => { for (let t = 0; t < s; t += 1 / 30) { g.fall(1 / 30, rate, x, z); g.rects.length = g.rowsDirty.length = 0 } }
test('snow lies as deep far away as it does around you', () => { const g = bare(); later(g, 216, 0, 0); const near = at(g, 10, 10), far = [at(g, 400, 10), at(g, -400, -400), at(g, 10, 380)]; assert.ok(near > 1.5, String(near)); for (const f of far) assert.ok(Math.abs(f - near) < near * .35, `${near} here, ${f} there`) })
test('it stops at its usual depth, at the edge of the map too', () => { const g = bare(); g.H.fill(full - 3); later(g, 160, HALF - 2, HALF - 2, 4); for (const [x, z] of [[HALF - 5, HALF - 5], [0, 0], [-HALF + 5, 0]]) { const d = at(g, x, z); assert.ok(d <= full && d > full - 1.2, `${d} of ${full}`) } })
test('great heaps sink slowly, and never below the usual depth', () => { const g = bare(); g.H.fill(full + 40); later(g, 90, 0, 0); const d = at(g, 0, 0); assert.ok(d < full + 40 && d >= full + 14, String(d)) })
test('a worn strip is as wide and as long as asked, whichever way it runs', () => {
  for (let a = 0; a < 6.3; a += .37) { const g = bare(); g.H.fill(200); const dx = Math.cos(a), dz = Math.sin(a), w = 3, l = 20; g.wear(5, 7, 5 + dx * l, 7 + dz * l, w, 20); const h = (u, t) => g.H[g.i(5 + dx * u - dz * t, 7 + dz * u + dx * t)]; for (let u = .5; u < l - .4; u += .3) { for (const t of [-1.2, 0, 1.2]) assert.ok(h(u, t) <= 20 + 7 + 9, `${a} ${u} ${t}: ${h(u, t)}`); for (const t of [-1.9, 1.9]) assert.equal(h(u, t), 200) } for (const u of [-.5, l + .5]) assert.equal(h(u, 0), 200) }
})
test('a strip that leaves the map does no harm', () => { const g = bare(); g.H.fill(200); g.wear(HALF - 4, 0, HALF + 30, 0, 4, 10); g.wear(-HALF - 20, -HALF - 20, -HALF + 6, -HALF + 6, 4, 10); assert.ok(g.H[g.i(HALF - 2, 0)] < 30); assert.equal(g.H[g.i(0, 0)], 200) })
console.log(`\n${n} passed`)
