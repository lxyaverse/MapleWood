// The timer. Works from wall-clock times, so a slow, hidden or reloaded tab never loses count.
export const MIN = 60e3
const LATE = 90e3   // Ended longer ago than this and nobody was here: wait instead of rolling on.
export class Focus {
  constructor(saved, on = {}) {
    this.on = on; this.phase = 'idle'; this.running = false; this.f = 25; this.b = 5; this.open = false; this.auto = true; this.round = 0
    this.endsAt = 0; this.left = 25 * MIN; this.len = 25 * MIN; this.spent = 0; this.paid = 0; this.mark = 0
    if (saved && ['idle', 'focus', 'break'].includes(saved.phase)) for (const k of ['phase', 'running', 'f', 'b', 'open', 'auto', 'round', 'endsAt', 'left', 'len', 'spent', 'paid', 'mark']) if (typeof saved[k] === typeof this[k] && (typeof saved[k] !== 'number' || Number.isFinite(saved[k]))) this[k] = saved[k]
  }
  save() { const { phase, running, f, b, open, auto, round, endsAt, left, len, spent, paid, mark } = this; return { phase, running, f, b, open, auto, round, endsAt, left, len, spent, paid, mark } }
  get counting() { return this.open && this.phase === 'focus' }
  // What the clock face shows, in milliseconds.
  face(now) { if (this.phase === 'idle') return this.open ? 0 : this.f * MIN; if (this.counting) return this.spent + (this.running ? Math.max(0, now - this.mark) : 0); return this.running ? Math.max(0, this.endsAt - now) : this.left }
  done(now) { return this.phase === 'idle' || this.counting ? 0 : 1 - this.face(now) / this.len }
  preset(f, b, open = false) { this.f = f; this.b = b; this.open = open; if (this.phase === 'idle') this.left = f * MIN; this.on.change?.() }
  begin(phase, at, len) { this.phase = phase; this.running = true; this.len = len; this.endsAt = at + len; this.mark = at; if (phase === 'focus') this.spent = this.paid = 0; this.on.change?.() }
  start(now) {
    if (this.running) return
    if (this.phase === 'idle') return this.begin('focus', now, this.f * MIN)
    this.running = true; this.mark = now; this.endsAt = now + this.left; this.on.change?.()
  }
  pause(now) { if (!this.running) return; this.tick(now); if (!this.running) return; this.left = this.endsAt - now; this.running = false; this.on.change?.() }
  add(min, now) { if (this.phase === 'idle' || this.counting) return; this.len += min * MIN; if (this.running) this.endsAt += min * MIN; else this.left += min * MIN; this.on.change?.() }
  // Skip a break, or finish a focus session early. Minutes already focused stay counted.
  skip(now) { if (this.phase === 'idle') return; if (this.running) this.tick(now); if (this.phase === 'focus') this.finish(now, true); else { this.phase = 'idle'; this.running = false; this.left = this.f * MIN; this.start(now) } }
  stop(now) { if (this.running) this.tick(now); this.phase = 'idle'; this.running = false; this.round = 0; this.left = this.f * MIN; this.on.change?.() }
  // Fall in step with a friend's timer.
  join(phase, endsAt, f, b, now) { if (this.running) this.tick(now); const n = (phase === 'focus' ? f : b) * MIN; this.f = f; this.b = b; this.open = false; this.phase = phase; this.running = true; this.len = Math.max(n, endsAt - now); this.endsAt = endsAt; this.mark = now; if (phase === 'focus') this.spent = this.paid = 0; this.on.change?.() }
  finish(at, roll) {
    if (this.phase === 'focus') {
      // A last minute that is nearly whole counts, so what is announced is always what was earned.
      const min = Math.floor(this.spent / MIN + .25); while (this.paid < min * MIN) { this.paid += MIN; this.on.minute?.() }
      this.round++; const long = !this.open && this.round % 4 === 0, rest = this.open ? Math.min(30, Math.max(3, Math.round(min / 5))) : long ? this.b * 3 : this.b
      this.on.done?.('focus', min, rest); if (roll && this.auto) this.begin('break', at, rest * MIN); else { this.phase = 'break'; this.running = false; this.len = this.left = rest * MIN; this.on.change?.() }
    } else { this.on.done?.('break', 0, 0); if (roll && this.auto) this.begin('focus', at, this.f * MIN); else { this.phase = 'idle'; this.running = false; this.left = this.f * MIN; this.on.change?.() } }
  }
  tick(now) {
    for (let n = 0; this.running && n < 50; n++) {
      const limited = !this.counting, to = limited ? Math.min(now, this.endsAt) : now
      let d = Math.max(0, to - this.mark); if (!limited && d > 5 * MIN) d = 0   // The laptop slept; an open-ended session does not count that.
      this.mark = Math.max(this.mark, to)
      if (this.phase === 'focus') { this.spent += d; while (this.spent - this.paid >= MIN - 1) { this.paid += MIN; this.on.minute?.() } }
      if (!limited || now < this.endsAt) return
      this.finish(this.endsAt, now - this.endsAt < LATE)
    }
  }
}
export const mmss = (ms, up) => { const s = up ? Math.floor(ms / 1000) : Math.ceil(ms / 1000 - .02), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, p = (n) => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${p(m)}:${p(s % 60)}` }
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
// Days in a row with any focus. Today not started yet does not break the run.
export function streak(days, now = new Date()) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12); let n = 0; if (!days[dayKey(d)]) d.setDate(d.getDate() - 1); while (days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1) } return n }
