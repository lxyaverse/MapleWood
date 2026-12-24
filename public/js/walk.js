// Getting up from the desk: where you can walk, what you can reach, and who sits where. No drawing here, so it can be tested.
export const SEATS = [0, 1.32, -1.32, 2.6, -2.6, 3.75, -3.75], CAT = [2, -.15], PET = [1.38, -.06], BEHIND = -1.06
const BOX = { x0: -3.62, x1: 3.62, z0: -1.1, z1: 2.5 }, BLOCKS = [[-3.75, .1, .86], [CAT[0], CAT[1], .52]], SPEED = 1.7
const cl = (v, a, b) => v < a ? a : v > b ? b : v, turn = (a) => Math.atan2(Math.sin(a), Math.cos(a))
// The nearest spot to (x, z) where someone can stand.
export function floor(x, z) { for (let n = 0; n < 4; n++) { for (const [bx, bz, r] of BLOCKS) { let dx = x - bx, dz = z - bz, d = Math.hypot(dx, dz); if (d < r) { if (d < .01) { dx = 1; dz = 0; d = 1 } x = bx + dx / d * r; z = bz + dz / d * r } } x = cl(x, BOX.x0, BOX.x1); z = cl(z, BOX.z0, BOX.z1) } return [x, z] }
// The free stool nearest to a place, or -1. taken holds seat numbers.
export function freeSeat(taken, x = 0) { let best = -1; SEATS.forEach((s, i) => { if (!taken.has(i) && (best < 0 || Math.abs(s - x) < Math.abs(SEATS[best] - x) - .01)) best = i }); return best }
export const beside = (a, b) => a !== b && Math.abs(SEATS[a] - SEATS[b]) < 1.4
export class Walker {
  constructor() { this.up = false; this.seat = 0; this.x = 0; this.z = BEHIND; this.yaw = 0; this.speed = 0; this.act = 0; this.goal = null }
  stand() { if (this.up) return; this.up = true; [this.x, this.z] = floor(SEATS[this.seat], BEHIND); this.yaw = Math.PI; this.speed = 0; this.act = 0; this.goal = null }
  sit(seat = this.seat) { this.seat = seat; this.up = false; this.goal = null; this.act = 0; this.speed = 0 }
  // Walk somewhere, then do something: { sit: seat } or { pet: true } or nothing.
  go(x, z, then = {}, hurry = false) { [x, z] = floor(x, z); this.goal = { x, z, then, hurry, best: Infinity, stuck: 0 }; this.act = 0 }
  // Returns what was reached, if anything. kx and kz are the pressed directions: right and toward the room.
  step(dt, kx = 0, kz = 0) {
    if (!this.up) return null; let dx = kx, dz = kz, top = SPEED, got = null; const g = this.goal, k = Math.hypot(kx, kz)
    if (k > .1) { if (!g?.hurry) { this.goal = null; this.act = 0 } dx /= Math.max(1, k); dz /= Math.max(1, k) }
    if (this.goal) {
      dx = g.x - this.x; dz = g.z - this.z; const d = Math.hypot(dx, dz); if (g.hurry) top = 2.9
      if (d < .06) { this.goal = null; dx = dz = 0; got = g.then } else { dx /= d; dz /= d; top = Math.min(top, .35 + d * 4); if (d < g.best - .02) { g.best = d; g.stuck = 0 } else if ((g.stuck += dt) > 2) { this.goal = null; if (g.hurry) got = g.then } }
      // Slide around anything in the way instead of walking into it.
      if (this.goal && d > .3) for (const [bx, bz, r] of BLOCKS) { const rx = bx - this.x, rz = bz - this.z, q = Math.hypot(rx, rz), into = (dx * rx + dz * rz) / q; if (q < r + .25 && into > 0 && d > q - r) { let sx = dx - rx / q * into, sz = dz - rz / q * into; if (Math.hypot(sx, sz) < .15) { sx = -rz / q; sz = rx / q; if (bx < -3) { sx = Math.abs(sx); } } const n = Math.hypot(sx, sz) || 1; dx = sx / n; dz = sz / n } }
    }
    const m = Math.hypot(dx, dz), want = m > .05 ? top * Math.min(1, m) : 0; this.speed += (want - this.speed) * Math.min(1, dt * 11); if (want) { this.yaw += turn(Math.atan2(-dx, -dz) - this.yaw) * Math.min(1, dt * 10); const s = Math.min(this.speed * dt, this.goal ? Math.hypot(this.goal.x - this.x, this.goal.z - this.z) : 9); [this.x, this.z] = floor(this.x + dx / m * s, this.z + dz / m * s) } else if (this.speed < .05) this.speed = 0
    if (got?.pet) this.face(...CAT); return got
  }
  face(x, z) { this.yaw = Math.atan2(-(x - this.x), -(z - this.z)) }
  // What is close enough to use: 'cat', a seat number, or null.
  near(taken) { if (!this.up) return null; if (Math.hypot(this.x - CAT[0], this.z - CAT[1]) < 1.0) return 'cat'; if (this.z > -.45) return null; let b = null, bd = .62; SEATS.forEach((s, i) => { const d = Math.abs(s - this.x); if (!taken.has(i) && d < bd) { b = i; bd = d } }); return b }
}
