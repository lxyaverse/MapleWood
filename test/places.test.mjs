import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { K, MAP } from '../public/js/config.js'
import { Jobs } from '../public/js/jobs.js'
import { SnowGrid } from '../public/js/snow.js'
import { BOOKS, DRINKS, GOODS, MOVE, SPECIALS, effect, kindOf, menu, orders, plan } from '../public/js/places.js'
let n = 0; const test = (name, f) => { f(); n++; console.log('ok  ' + name) }, rooms = ['cafe', 'books', 'market'].flatMap(kind => [1, 9, 40].map(seed => ({ kind, seed, p: plan({ kind, seed }) })))
// Every place a walker can stand, starting at the door.
function reach(p) { const S = .1, key = (i, j) => i * 1000 + j, seen = new Set(), todo = [[Math.round(p.enter[0] / S), Math.round(p.enter[1] / S)]]; assert.ok(p.solid.ok({ x: p.enter[0], z: p.enter[1] }, MOVE)); while (todo.length) { const [i, j] = todo.pop(), k = key(i, j); if (seen.has(k) || !p.solid.ok({ x: i * S, z: j * S }, MOVE)) continue; seen.add(k); todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]) } return (x, z, r) => { for (let i = Math.round((x - r) / S); i <= (x + r) / S; i++) for (let j = Math.round((z - r) / S); j <= (z + r) / S; j++) if (seen.has(key(i, j)) && Math.hypot(i * S - x, j * S - z) <= r) return true; return false } }
test('every counter, shelf, till and seat can be reached from the door', () => { for (const { kind, p } of rooms) { const can = reach(p); for (const s of p.spots) assert.ok(can(s.x, s.z, .35), `${kind} ${s.id}`); for (const s of p.seats) { assert.ok(s.out, `${kind} seat ${s.x},${s.z}`); assert.ok(can(s.out.x, s.out.z, .16), `${kind} seat ${s.x},${s.z} out`) } } })
test('nobody can walk behind the counter or out through a wall', () => { for (const { kind, p } of rooms) { if (kind === 'cafe') assert.ok(!reach(p)(-2.5, -5.3, .4)); for (let i = 0; i < 400; i++) { const q = { x: p.enter[0], z: p.enter[1] }; for (let k = 0; k < 60; k++) { const a = Math.sin(i * 12.9 + k * .7) * 7; p.solid.move(q, Math.cos(a) * .7, Math.sin(a) * .7, MOVE); assert.ok(p.solid.ok(q, MOVE), `${kind} ${q.x},${q.z}`) } } } })
test('regulars leave seats free, and always sit in the same ones', () => { for (const { kind, seed, p } of rooms) { assert.ok(p.seats.length === 0 || p.seats.length - p.taken.size >= 6); assert.deepEqual([...plan({ kind, seed }).taken], [...p.taken]) } })
test('everything on sale or on a shelf has a spot', () => { const ids = (k) => plan({ kind: k, seed: 1 }).spots.map(s => s.id); for (const g in GOODS) assert.ok(ids('market').includes('shelf:' + g)); for (const b in BOOKS) assert.ok(ids('books').includes('shelf:' + b)) })
test('names are sorted into the right kind of place', () => { assert.equal(kindOf('Gumption Coffee'), 'cafe'); assert.equal(kindOf('Whole Foods Market'), 'market'); assert.equal(kindOf('Barnes & Noble'), 'books'); assert.equal(kindOf('Nike'), null); assert.equal(kindOf('Hard Rock Cafe'), null); assert.equal(kindOf('Delicacy'), null) })
const deep = () => 54, city = { d: { names: Array.from({ length: 40 }, (_, i) => ({ n: 'Tower ' + i, x: Math.cos(i) * (60 + i * 5), z: Math.sin(i) * (60 + i * 5) })) }, streets: [{ ax: 1, w: 17 }, { ax: 0, w: 10 }], at: (s, v) => s.ax ? [0, v] : [v, 0], wall: () => 4, shops: [{ n: 'Shoes', x: 40, z: 10 }, { n: 'Hats', x: -60, z: 10 }] }
const places = [{ i: 1, kind: 'books', n: 'Library', x: 100, z: 20 }, { i: 2, kind: 'cafe', n: 'Coffee', x: -40, z: 30 }, { i: 3, kind: 'market', n: 'Mart', x: 20, z: -80 }]
test('every kind of errand can be done from start to finish, and pays', () => {
  const done = new Set(); for (let i = 0; i < 300; i++) { const snow = { depth: deep }, jobs = new Jobs(city, places, snow), me = { x: 0, z: 0, place: 0 }; jobs.next(me); const j = jobs.job; assert.ok(j); let ev = null
    for (let k = 0; k < 12 && !ev?.done; k++) { const s = jobs.step; assert.ok(s.text); if (s.place) { me.place = s.place; const spots = plan(places[s.place - 1]).spots.map(q => q.id), id = s.list ? 'shelf:' + s.list.find(g => !s.got.includes(g)) : s.spot; assert.ok(spots.includes(id), id); assert.ok(jobs.wants(s.place, id)); assert.equal(jobs.use(s.place, 'nowhere'), null); ev = jobs.use(s.place, id) } else { me.place = 0; if (s.dig) { assert.equal(jobs.update(1, me), null); snow.depth = () => 2 } me.x = s.x; me.z = s.z; ev = jobs.update(1, me) } assert.ok(ev, j.kind + ' ' + k) }
    assert.ok(ev.pay >= 25, String(ev.pay)); done.add(j.kind); assert.equal(jobs.job, null) } assert.equal(done.size, 5) })
test('every café pours the basics and a drink of its own, and no two cafés share one', () => {
  const seen = new Set(); for (let nth = 0; nth < SPECIALS.length; nth++) { const place = { kind: 'cafe', nth, n: nth % 3 ? 'Coffee ' + nth : 'Bakery ' + nth }, m = menu(place), names = m.drinks.map(k => k.name)
    assert.equal(new Set(names).size, names.length); for (const k of DRINKS.slice(0, 4)) assert.ok(names.includes(k.name)); const own = m.drinks.filter(k => k.special); assert.equal(own.length, 1); assert.ok(!seen.has(own[0].name)); seen.add(own[0].name)
    assert.ok(m.food.length >= (nth % 3 ? 3 : 5)); for (const k of [...m.drinks, ...m.food]) assert.ok(k.price > 0 && k.what); for (const k of m.drinks) assert.ok(effect(k), k.name); assert.deepEqual(menu(place), m) }
})
test('a customer’s order fits exactly one drink, and is always among the four on offer', () => {
  const all = [...DRINKS, ...SPECIALS]; assert.equal(new Set(all.map(k => k.ask)).size, all.length); assert.equal(new Set(all.map(k => k.name)).size, all.length)
  const drinks = menu({ kind: 'cafe', nth: 3, n: 'Coffee' }).drinks; for (const o of orders(drinks, 300)) { assert.equal(new Set(o.options).size, 4); assert.ok(o.options.includes(o.want)); for (const k of o.options) assert.ok(drinks.includes(k)) }
})
test('a slow delivery still pays, only less', () => { const jobs = new Jobs(city, places, { depth: deep }); do jobs.next({ x: 0, z: 0 }); while (jobs.job.kind !== 'cafe'); const j = jobs.job; jobs.use(2, 'counter'); assert.ok(j.left > 25); jobs.update(1e4, { x: 999, z: 999, place: 0 }); const s = jobs.step, ev = jobs.update(1, { x: s.x, z: s.z, place: 0 }); assert.ok(ev.pay > 0 && ev.pay < j.pay) })
test('a doorway is dug out in a reasonable time, however you go about it', () => {
  const kind = new Uint8Array(MAP * MAP).fill(K.WALK), snow = new SnowGrid({ kind, kindAt: () => K.WALK }), took = []; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (const [q, wide] of [.6, .6, .6, 1.1].entries()) { const jobs = new Jobs(city, places, snow), dig = { x: q * 20, z: 5, r: 2.3 }; jobs.job = { kind: 'dig', pay: 45, par: 0, i: 0, left: 0, progress: 0, steps: [{ x: dig.x, z: 5, dig }] }
    let t = 0, a = 0; while (jobs.job && t < 60) { a += (rnd() - .5) * 1.6; const x = dig.x + (rnd() - .5) * 2.6, z = 5 + (rnd() - .5) * 2.6; snow.shovel(x, z, a, wide); jobs.update(.42, { x, z, place: 0 }); t += .42 } took.push(t) }
  assert.ok(Math.max(...took) < 26 && Math.min(...took) > 3, took.map(t => t.toFixed(1)).join()); console.log('    seconds: ' + took.map(t => t.toFixed(1)).join(', ')) })
test('every kind of place has its room drawn', () => { const src = readFileSync(new URL('../public/js/inside.js', import.meta.url), 'utf8'); for (const kind of ['cafe', 'books', 'market']) assert.ok(new RegExp(`\\n  \\*?${kind}\\(p, l\\) \\{`).test(src), `no room drawn for ${kind}`) })
console.log(`\n${n} passed`)
