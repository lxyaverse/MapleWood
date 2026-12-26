import { HALF, COLORS, SONG, clamp, hash } from './config.js'
import { KINDS } from './places.js'
import { icon } from './props.js'
export const $ = (id) => document.getElementById(id)
const text = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v }
// Styles are only touched when they change, because each change makes the browser work out the page again.
const was = {}, css = (id, k, v) => { const n = id + k; if (was[n] !== v) { was[n] = v; $(id).style[k] = v } }

// Snow that piles up along the top edge of a panel. Sweep the pointer through it to knock it off.
export class SnowCap {
  constructor(el, { max = 26, grow = 1, seed = 1, live = false } = {}) {
    this.el = el; this.max = max; this.grow = grow; this.live = live; this.c = document.createElement('canvas'); this.c.className = 'cap'; this.c.setAttribute('aria-hidden', 'true'); el.prepend(this.c); this.bits = []; this.seed = seed; this.size()
    this.ro = new ResizeObserver(() => { this.size(); this.draw() }); this.ro.observe(el)
    if (live) addEventListener('pointermove', (e) => { const r = this.c.getBoundingClientRect(), x = (e.clientX - r.left) / 3, y = r.bottom - 8 - e.clientY; if (x < -4 || x > this.h.length + 4 || y < -14 || y > this.max * 2.2) return; for (let i = Math.max(0, x - 5 | 0); i < Math.min(this.h.length, x + 5); i++) if (this.h[i] > Math.max(3, y - 4)) { if (this.h[i] > 7 && Math.random() < .5) this.bits.push([i * 3, this.h[i], (Math.random() - .5) * 90 + e.movementX * 6, 60 + Math.random() * 80, 1 + Math.random() * 2.4]); this.h[i] = Math.max(3, y - 4) } })
  }
  size() { const w = Math.max(40, this.el.clientWidth), n = Math.ceil(w / 3) + 1; if (this.h?.length === n) return; this.w = w; this.goal = Array.from({ length: n }, (_, i) => { const t = i / (n - 1), s = this.seed; let v = .5 + .2 * Math.sin(t * 7 + s) + .12 * Math.sin(t * 19 + s * 3) + .05 * Math.sin(t * 47 + s); v += .55 * Math.exp(-(((t - .72) / .045) ** 2)) + .4 * clamp((t - .16) / .13, 0, 1) * (t < .3 ? 1 : 0); return this.max * v * Math.min(1, Math.sqrt(Math.min(t, 1 - t) * 26)) }); this.h = this.goal.map(v => v * (this.live ? .5 : 1)); const d = Math.min(2, devicePixelRatio); this.c.width = w * d; this.c.height = (this.max * 2 + 14) * d; this.c.style.height = this.max * 2 + 14 + 'px'; this.d = d }
  tick(dt) { const h = this.h; let moved = this.bits.length > 0; for (let i = 0; i < h.length; i++) if (h[i] < this.goal[i]) moved = true, h[i] = Math.min(this.goal[i], h[i] + dt * this.grow * (1 + (hash(i * 7 + (performance.now() / 300 | 0)) > .5 ? 2 : 0))); for (let k = 0; k < 2; k++) for (let i = 1; i < h.length - 1; i++) { const m = (h[i - 1] + h[i + 1]) / 2; if (Math.abs(h[i] - m) > 1.6) { h[i] += (m - h[i]) * .25; moved = true } } for (const b of this.bits) { b[0] += b[2] * dt; b[3] -= 420 * dt; b[1] += b[3] * dt } if (moved) { this.bits = this.bits.filter(b => b[1] > -40); this.draw() } }
  draw() { const g = this.c.getContext('2d'), H = this.c.height / this.d, b = H - 8; g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, this.w, H); g.beginPath(); g.moveTo(0, b + 3); this.h.forEach((v, i) => g.lineTo(i * 3, b - v)); g.lineTo(this.w, b + 3); for (let x = this.w; x >= 0; x -= 6) g.lineTo(x, b + 4 + Math.sin(x * .045 + this.seed) * 2.6); g.closePath(); const q = g.createLinearGradient(0, b - this.max * 1.4, 0, b + 8); q.addColorStop(0, '#f0b648'); q.addColorStop(1, '#a8521c'); g.fillStyle = q; g.fill(); g.fillStyle = '#e8a23a'; for (const p of this.bits) { g.beginPath(); g.arc(p[0], b - p[1], p[4], 0, 7); g.fill() } }
}

export class MiniMap {
  constructor(city) { this.city = city; const c = this.base = document.createElement('canvas'); c.width = c.height = 1024; const g = this.g = c.getContext('2d'); g.fillStyle = '#5a5751'; g.fillRect(0, 0, 1024, 1024); g.translate(HALF, HALF); for (const a of city.d.areas) this.poly(a.p, a.k === 'ice' ? '#8fc4d8' : '#66705a'); for (const p of city.d.foot) this.poly(p, '#33312e'); g.lineCap = 'butt'; for (const s of city.segs) this.seg(s) }
  poly(p, c) { const g = this.g; g.fillStyle = c; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.fill() }
  seg(s) { this.sheets = new Map(); this.seen = new WeakMap(); const g = this.g; g.strokeStyle = s.open ? '#d97757' : '#f1efe9'; g.lineWidth = s.w; g.beginPath(); g.moveTo(s.x - s.dx * 7.2, s.z - s.dz * 7.2); g.lineTo(s.x + s.dx * 7.2, s.z + s.dz * 7.2); g.stroke() }
  // The city and the signs on it at one size, drawn once.
  sheet(k, d, r) {
    const key = k * d; let c = this.sheets.get(r); if (c?.key === key) return c; c = document.createElement('canvas'); c.key = key; c.width = c.height = Math.ceil(1024 * key); const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(this.base, 0, 0, 1024 * k, 1024 * k)
    for (const p of this.pins || []) { g.fillStyle = KINDS[p.kind].color; g.strokeStyle = '#1b1a19'; g.lineWidth = 2; g.beginPath(); g.arc((p.x + HALF) * k, (p.z + HALF) * k, r, 0, 7); g.stroke(); g.fill(); g.save(); g.translate((p.x + HALF) * k, (p.z + HALF) * k + .5); g.scale(.46, .46); g.fillStyle = g.strokeStyle = '#1b1a19'; icon(g, p.kind); g.restore() }
    this.sheets.set(r, c); return c
  }
  // Asking the page how big something is can be slow, so the size is noted when it changes.
  room(cv) { if (!cv.box) { cv.box = [cv.clientWidth, cv.clientHeight]; new ResizeObserver(() => { cv.box = [cv.clientWidth, cv.clientHeight] }).observe(cv) } return cv.box }
  draw(cv, x, z, yaw, span, dots, job) {
    const [w, h] = this.room(cv); if (!w) return; const key = [x, z, this.mx ?? 0, this.mz ?? 0, yaw * 25, this.blocks?.version || 0, ...dots.flatMap(p => [p.x, p.z, p.c]), job?.x, job?.z, w].map(v => v?.toFixed ? v.toFixed(1) : v).join(); if (this.seen.get(cv) === key) return; this.seen.set(cv, key)
    const d = Math.min(2, devicePixelRatio); if (cv.width !== Math.round(w * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d) } const g = cv.getContext('2d'), k = w / span, at = (a, b) => [(a - x) * k + w / 2, (b - z) * k + h / 2], [ox, oy] = at(-HALF, -HALF)
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#33312e'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(this.sheet(k, d, span > 600 ? 9 : 8), ox * d, oy * d); g.setTransform(d, 0, 0, d, 0, 0)
    if (job) { let [a, b] = at(job.x, job.z); a = clamp(a, 12, w - 12); b = clamp(b, 12, h - 12); g.fillStyle = '#ffd23c'; g.strokeStyle = '#1b1a19'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(a, b - 9); g.lineTo(a + 8, b); g.lineTo(a, b + 9); g.lineTo(a - 8, b); g.closePath(); g.stroke(); g.fill() }
    if (this.blocks?.tops?.length) { const s = Math.max(1.6, k); for (const [bx, bz, c] of this.blocks.tops) { const [a, b] = at(bx + .5, bz + .5); if (a < -s || b < -s || a > w + s || b > h + s) continue; g.fillStyle = c; g.fillRect(a - s / 2, b - s / 2, s, s) } }
    for (const p of dots) { let [a, b] = at(p.x, p.z); a = clamp(a, 7, w - 7); b = clamp(b, 7, h - 7); g.fillStyle = p.c; g.strokeStyle = '#1b1a19'; g.lineWidth = 2; g.beginPath(); g.arc(a, b, 5.5, 0, 7); g.stroke(); g.fill() }
    const me = at(this.mx ?? x, this.mz ?? z); g.save(); g.translate(...me); g.rotate(-yaw); g.fillStyle = '#fff'; g.strokeStyle = '#1b1a19'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.stroke(); g.fill(); g.restore()
  }
}

export class Hud {
  constructor() { this.caps = [new SnowCap($('job'), { max: 11, seed: 4 })]; $('song').textContent = `${SONG.title}, ${SONG.by}`; $('songlink').href = `https://youtu.be/${SONG.id}`; for (const d of document.querySelectorAll('dialog')) { d.addEventListener('click', e => { if (e.target === d) d.close() }); d.querySelector('.x').onclick = () => d.close() } }
  frame(s) {
    css('warm', 'width', Math.round(s.warm * 100) + '%'); $('city').classList.toggle('cold', s.warm < .25); text('feel', s.feel); text('weather', s.weather); text('cash', s.rich ? '∞' : '$' + Math.floor(s.cash).toLocaleString('en-US')); text('street', s.where); text('cross', s.at); text('prompt', s.prompt); $('prompt').hidden = !s.prompt; text('keys', s.keys)
    const j = s.job, step = j?.steps[j.i]; text('jtitle', j ? j.title : 'No errand right now'); text('jtext', j ? step.list ? 'Take ' + step.list.filter(n => !step.got.includes(n)).join(', ').toLowerCase() : step.text : 'Look around, or wait for the next one'); text('jpay', j ? '$' + j.pay : ''); text('jdist', j ? (step.timed ? `${Math.max(0, Math.ceil(j.left))} s` : '') + (s.dist ? (step.timed ? ' · ' : '') + Math.round(s.dist) + ' m' : '') : '')
    css('jbar', 'width', Math.round((!j ? 0 : step.dig ? j.progress : step.list ? step.got.length / step.list.length : step.timed ? clamp(j.left / j.par, 0, 1) : 0) * 100) + '%'); css('chill', 'opacity', Math.max(s.chill / 4 * .9, clamp((.3 - s.warm) / .3, 0, 1) * .55).toFixed(2))
  }
  // A small choice at a counter or a shelf. Each: { name, what, price, off, do }
  offer(title, note, list) { const d = $('d-offer'), u = $('offers'); $('h-offer').textContent = title; $('offernote').textContent = note; u.replaceChildren(...list.map(o => { const li = document.createElement('li'), a = document.createElement('div'), h = document.createElement('strong'), p = document.createElement('span'), b = document.createElement('button'); h.textContent = o.name; p.textContent = o.what; a.append(h, p); b.textContent = o.label; b.disabled = !!o.off; b.onclick = () => { d.close(); o.do() }; li.append(a, b); return li })); if (!d.open) d.showModal() }
  players(list, status) { const u = $('players'); u.replaceChildren(...list.map(p => { const li = document.createElement('li'), i = document.createElement('i'), n = document.createElement('span'), c = document.createElement('b'); i.style.background = COLORS[p.color] || COLORS[0]; n.textContent = p.name + (p.me ? ' (you)' : ''); if (p.note) { const s = document.createElement('small'); s.textContent = p.note; n.append(document.createElement('br'), s) } c.textContent = (p.mins ? `${p.mins}m · ` : '') + '$' + p.cash.toLocaleString('en-US'); li.append(i, n, c); return li })); text('status', status) }
  // The study timer at the top of the screen, or nothing.
  clock(s) { const e = $('focus'); e.hidden = !s; if (!s) return; text('fface', s.face); text('fwhat', s.what); e.classList.toggle('rest', s.rest) }
  say(msg, who, color) { const f = $('feed'), p = document.createElement('p'); if (who) { const b = document.createElement('b'); b.textContent = who + ' '; b.style.color = color; p.append(b) } p.append(msg); f.append(p); while (f.children.length > 5) f.firstChild.remove(); setTimeout(() => p.classList.add('old'), 7000); setTimeout(() => p.remove(), 7800) }
  big(a, b) { const e = $('big'); $('biga').textContent = a; $('bigb').textContent = b; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go') }
}
