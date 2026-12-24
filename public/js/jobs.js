// The dispatcher: always one job on the board, matched to whatever you are driving.
import { clamp } from './config.js'
const pick = (a) => a[Math.random() * a.length | 0]
export class Jobs {
  constructor(city) { this.city = city; this.job = null; this.wait = 0; this.recent = [] }
  next(me) { this.job = me.type === 'plow' ? this.block(me) : this.delivery(me); if (this.job) { this.recent.push(this.job.key); if (this.recent.length > 6) this.recent.shift() } return this.job }
  block(me) {
    const c = this.city, o = c.blocks.filter(b => !this.recent.includes(b.s.n + b.from.n) && Math.abs(b.x) < 470 && Math.abs(b.z) < 480).map(b => ({ b, d: Math.hypot(b.x - me.x, b.z - me.z), open: b.segs.filter(s => s.open).length / b.segs.length })).filter(e => e.open < .35).sort((a, b) => a.d - b.d).slice(0, 4)
    if (!o.length) return null; const { b } = pick(o), len = b.segs.length * 14
    return { kind: 'plow', key: b.s.n + b.from.n, b, title: c.name(b.s, b.x), text: `Open it from ${b.from.short} to ${b.to.short}`, pay: Math.round((40 + len * .75 * b.s.w / 10) / 5) * 5, goal: .85, progress: 0, x: b.x, z: b.z }
  }
  curb(x, z) { const c = this.city; let best = null; for (const s of c.streets) { const v = clamp(s.ax ? z : x, -480, 480), p = c.at(s, v), d = Math.hypot(p[0] - x, p[1] - z); if (Math.abs(p[0]) < 485 && Math.abs(p[1]) < 490 && c.wall(...p) > 2.5 && (!best || d < best.d)) best = { d, x: p[0], z: p[1] } } return best }
  delivery(me) {
    const c = this.city, food = c.shops.filter(s => s.k === 'f' && !this.recent.includes(s.n)).map(s => ({ s, d: Math.hypot(s.x - me.x, s.z - me.z) })).filter(e => e.d > 35 && e.d < 420).sort((a, b) => a.d - b.d).slice(0, 14); if (!food.length) return null
    const { s } = pick(food), a = this.curb(s.x, s.z), to = c.d.names.map(n => ({ n, d: Math.hypot(n.x - s.x, n.z - s.z) })).filter(e => e.d > 170 && e.d < (me.type === 'foot' ? 340 : 620)); if (!to.length || !a) return null
    const t = pick(to), b = this.curb(t.n.x, t.n.z); if (!b) return null; const dist = Math.abs(a.x - b.x) + Math.abs(a.z - b.z)
    return { kind: 'drop', key: s.n, stage: 0, title: s.n, text: `Pick up hot food for ${t.n.n}`, dest: t.n.n, x: a.x, z: a.z, b, dist, pay: Math.round((45 + dist * .22) / 5) * 5, par: dist / (me.type === 'foot' ? 4 : 8.5) + 22, left: 0, spill: 0 }
  }
  // Returns an event when something happened: 'picked', 'done' or null.
  update(dt, me, bump) {
    const j = this.job; if (!j) { this.wait -= dt; if (this.wait <= 0) { this.wait = 3; this.next(me) } return null }
    if ((j.kind === 'plow') !== (me.type === 'plow') && !(j.kind === 'plow' && me.type === 'foot') && me.type !== 'ride') { if (j.stage !== 1 && me.type !== 'foot') { this.next(me); return 'new' } }
    if (j.kind === 'plow') { let n = 0, bx = null, bd = 1e9; for (const s of j.b.segs) if (s.open) n++; else { n += Math.min(.9, s.frac / .6); const d = Math.hypot(s.x - me.x, s.z - me.z); if (d < bd) { bd = d; bx = s } } j.progress = Math.min(1, n / j.b.segs.length / j.goal); if (bx) { j.x = bx.x; j.z = bx.z } if (j.progress >= 1) { this.job = null; this.wait = 1.6; return { done: j, pay: j.pay } } return null }
    const near = Math.hypot(j.x - me.x, j.z - me.z) < 10 && Math.abs(me.speed) < 5.5
    if (j.stage === 0) { if (near) { j.stage = 1; j.x = j.b.x; j.z = j.b.z; j.left = j.par; j.title = j.dest; j.text = 'Deliver it while it is hot'; return 'picked' } return null }
    j.left -= dt; if (bump > 4) j.spill = Math.min(.5, j.spill + bump * .012)
    if (near) { const tip = clamp(j.left / j.par, 0, 1), pay = Math.round(j.pay * (1 - j.spill) * (j.left > 0 ? 1 + tip : .5)); this.job = null; this.wait = 1.6; return { done: j, pay } } return null
  }
}
