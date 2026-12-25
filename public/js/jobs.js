// Errands on foot. Each is a list of steps, and every step is either a spot inside a place, a door on the street, or snow to dig.
import { clamp } from './config.js'
import { BOOKS, GOODS } from './places.js'
const pick = (a) => a[Math.random() * a.length | 0], far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export class Jobs {
  constructor(city, places, snow) { Object.assign(this, { city, places, snow }); this.job = null; this.wait = 0; this.recent = []; this.last = '' }
  // me: { x, z } on the street.
  next(me) {
    this.job = null; const kinds = ['cafe', 'market', 'books', 'dig', 'shelve', 'stock'].filter(k => k !== this.last).sort(() => Math.random() - .5); for (const k of kinds) if (this.job = this[k](me)) { this.last = k; this.job.kind = k; this.job.i = 0; this.job.left = 0; this.job.progress = 0; this.recent = [...this.recent.slice(-7), this.job.key]; break } return this.job
  }
  get step() { return this.job?.steps[this.job.i] || null }
  near(me, kind, reach = 420) { return this.places.filter(p => p.kind === kind && !this.recent.includes(p.n)).map(p => ({ p, d: far(p, me) })).filter(e => e.d < reach).sort((a, b) => a.d - b.d).slice(0, 3).map(e => e.p) }
  // A spot on the pavement near a building with a name.
  address(from, lo, hi) { const c = this.city, o = c.d.names.filter(n => { const d = far(n, from); return d > lo && d < hi && !this.recent.includes(n.n) }); for (let i = 0; i < 12 && o.length; i++) { const n = pick(o), p = this.pavement(n.x, n.z); if (p) return { n: n.n, ...p } } return null }
  pavement(x, z) { const c = this.city; let best = null; for (const s of c.streets) { const v = clamp(s.ax ? z : x, -480, 480), a = c.at(s, v), side = Math.sign(s.ax ? x - a[0] : z - a[1]) || 1; a[1 - s.ax] += side * (s.w / 2 + 2.4); const d = Math.hypot(a[0] - x, a[1] - z); if (Math.abs(a[0]) < 485 && Math.abs(a[1]) < 485 && c.wall(...a) > .8 && (!best || d < best.d)) best = { d, x: a[0], z: a[1] } } return best }
  pay(m, base) { return Math.round((base + m * .16) / 5) * 5 } par(m) { return Math.round(m / 3.4 + 30) }
  cafe(me) {
    const p = pick(this.near(me, 'cafe')), to = p && this.address(p, 80, 280); if (!to) return null; const m = far(p, to) * 1.25, what = pick(['four coffees', 'two hot chocolates', 'a box of buns', 'soup for the night shift'])
    return { key: p.n, title: `Hot from ${p.n}`, pay: this.pay(m, 30), par: this.par(m), steps: [{ place: p.i, spot: 'counter', verb: `Pick up ${what}`, text: `Pick up ${what}` }, { x: to.x, z: to.z, timed: true, text: `Bring ${what} to ${to.n}` }], dest: to.n }
  }
  market(me) {
    const p = pick(this.near(me, 'market', 520)), to = p && this.address(p, 60, 240); if (!to) return null; const m = far(p, to) * 1.25, list = Object.keys(GOODS).sort(() => Math.random() - .5).slice(0, 3)
    return { key: p.n, title: 'Groceries for a neighbour', pay: this.pay(m, 45), par: this.par(m) + 20, steps: [{ place: p.i, list, got: [], text: `${list.join(', ')} from ${p.n}` }, { place: p.i, spot: 'till', verb: 'Pay with the neighbour’s money', text: 'Pay at the till' }, { x: to.x, z: to.z, timed: true, text: `Bring the bag to ${to.n}` }], dest: to.n }
  }
  books(me) {
    const p = pick(this.near(me, 'books', 700)), a = p && this.address(p, 60, 300); if (!a) return null; const m = far(p, a) * 1.25
    if (Math.random() < .5) return { key: p.n, title: 'A book is overdue', pay: this.pay(m + far(me, a) * .5, 30), par: this.par(m), steps: [{ x: a.x, z: a.z, text: `Collect the book at ${a.n}` }, { place: p.i, spot: 'desk', verb: 'Hand in the book', timed: true, text: `Bring it to the desk at ${p.n}` }], dest: p.n }
    const shelf = pick(['Stories', 'Poems', 'New York', 'Science']); return { key: p.n, title: 'Something to read', pay: this.pay(m, 35), par: this.par(m), steps: [{ place: p.i, spot: 'shelf:' + shelf, verb: 'Take the book', text: `Find the ${shelf} shelf at ${p.n}` }, { place: p.i, spot: 'desk', verb: 'Check it out', text: 'Check it out at the desk' }, { x: a.x, z: a.z, timed: true, text: `Bring it to ${a.n}` }], dest: a.n }
  }
  // Work inside: putting returned books back, and filling shelves at a supermarket.
  shelve(me) {
    const p = pick(this.near(me, 'books', 600)); if (!p) return null; const list = Object.keys(BOOKS).sort(() => Math.random() - .5).slice(0, 3)
    return { key: p.n, title: 'Returns to put back', pay: 25, par: 0, steps: [{ place: p.i, spot: 'desk', verb: 'Take the returns', text: `Pick up the returns at the desk in ${p.n}` }, { place: p.i, list, got: [], say: 'Put back', text: `Put the books back: ${list.join(', ')}` }], dest: p.n }
  }
  stock(me) {
    const p = pick(this.near(me, 'market', 600)); if (!p) return null; const list = Object.keys(GOODS).sort(() => Math.random() - .5).slice(0, 3)
    return { key: p.n, title: `Stock the shelves at ${p.n}`, pay: 30, par: 0, steps: [{ place: p.i, spot: 'till', verb: 'Take a crate', text: `Pick up a crate at the till in ${p.n}` }, { place: p.i, list, got: [], say: 'Stock', text: `Fill the shelves: ${list.join(', ').toLowerCase()}` }], dest: p.n }
  }
  dig(me) {
    const o = this.city.shops.filter(s => !this.recent.includes(s.n) && Math.abs(s.x) < 470 && Math.abs(s.z) < 470 && this.city.wall(s.x, s.z) > 2).map(s => ({ s, d: far(s, me) })).filter(e => e.d > 12 && e.d < 260).sort((a, b) => a.d - b.d).slice(0, 8); if (!o.length) return null
    const { s } = pick(o), dig = { x: s.x, z: s.z, r: 2.3 }; return { key: s.n, title: 'Rake a doorway clear', pay: 45, par: 0, steps: [{ x: s.x, z: s.z, dig, text: `Hold F to rake the leaves at ${s.n}` }], dest: s.n }
  }
  // How much of a patch is down to the pavement, 0 to 1.
  dug({ x, z, r }) { let n = 0, c = 0; for (let a = -r; a <= r; a += .35) for (let b = -r; b <= r; b += .35) if (a * a + b * b <= r * r) { n++; if (this.snow.depth(x + a, z + b) < 14) c++ } return c / n }
  finish() { const j = this.job, tip = j.par ? clamp(j.left / j.par, 0, 1) : 0, pay = Math.round(j.pay * (j.par && j.left <= 0 ? .7 : 1 + tip * .6)); this.job = null; this.wait = 2.5; return { done: j, pay } }
  advance() { const j = this.job; if (++j.i >= j.steps.length) return this.finish(); if (this.step.timed) j.left = j.par; return { next: this.step } }
  // Called when something is used indoors. Returns an event if it was part of the errand.
  use(place, spot) {
    const s = this.step; if (!s || s.place !== place) return null; if (s.list) { const n = spot.replace('shelf:', ''); if (!s.list.includes(n) || s.got.includes(n)) return null; s.got.push(n); return s.got.length === s.list.length ? this.advance() : { got: n } }
    return s.spot === spot ? this.advance() : null
  }
  // What the errand wants at this spot, for the prompt.
  wants(place, spot) { const s = this.step; if (!s || s.place !== place) return null; if (s.list) { const n = spot.replace('shelf:', ''); return s.list.includes(n) && !s.got.includes(n) ? s.say ? `${s.say}: ${n}` : 'Take ' + n.toLowerCase() : null } return s.spot === spot ? s.verb : null }
  // me: { x, z, place }. Returns what happened, if anything.
  update(dt, me) {
    const j = this.job; this.snow.clear = this.step?.dig || null; if (!j) { this.wait -= dt; if (this.wait <= 0) { this.wait = 4; if (this.next(me)) return { fresh: this.job } } return null }
    const s = this.step; if (s.timed) j.left -= dt; if (s.place || me.place) return null
    if (s.dig) { if ((j.look = (j.look || 0) - dt) < 0) { j.look = .25; j.progress = Math.min(1, this.dug(s.dig) / .75) } return j.progress >= 1 ? this.finish() : null }
    return Math.hypot(s.x - me.x, s.z - me.z) < 3 ? this.advance() : null
  }
}
