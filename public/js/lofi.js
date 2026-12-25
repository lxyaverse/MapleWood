// Endless study music and room sounds, all played live from oscillators and noise. Nothing is sampled.
const R = Math.random, pick = (a) => a[R() * a.length | 0], hz = (n) => 261.63 * 2 ** (n / 12)
// Chords as [bass, ...voicing], in semitones from the key.
const II = [-10, 5, 9, 12, 16], V = [-5, 5, 9, 11, 16], I = [-12, 4, 7, 11, 14], VI = [-3, 0, 4, 7, 11], IV = [-7, 4, 7, 9, 12], III = [-8, 2, 7, 11, 14], iv = [-7, 0, 3, 7, 8]
const TURNS = [[II, V, I, VI], [IV, III, II, I], [I, VI, II, V], [IV, iv, I, VI], [VI, II, V, I]], PENTA = [0, 2, 4, 7, 9]
export const STYLES = {
  beats: { name: 'Lofi beats', what: 'Electric piano and a soft swung beat' },
  piano: { name: 'Slow piano', what: 'No drums, long echoes' },
  waltz: { name: 'Snow waltz', what: 'Three-four time and music-box bells' },
  drift: { name: 'Drift', what: 'Held chords that barely move' },
}
export const SOUNDS = { rain: 'Rain on the window', fire: 'Fireplace', cafe: 'Quiet café', river: 'River nearby', wind: 'Wind outside', street: 'Street below' }
const title = () => { const p = ['46th Street', 'Sixth Avenue', 'Bryant Park', 'the corner table', 'West 44th', 'the last train', 'the reading room', 'a slow Tuesday', 'Madison']; return pick([() => `${pick(['Slow thaw', 'Radiator hum', 'Second cocoa', 'Lamplight', 'Boots by the door', 'Snow on the sill', 'Quiet hours'])}, ${pick(p)}`, () => `${pick(['Snowed in', 'Reading', 'Waiting', 'Still awake', 'Half asleep'])} near ${pick(p)}`])() }

export class Lofi {
  constructor() { this.style = 'beats'; this.playing = false; this.vol = .7; this.mix = { rain: 0, fire: .45, wind: .25, street: .15, cafe: 0, river: 0 }; this.title = ''; this.onTitle = () => {} }
  // Browsers only allow sound after a click, so everything is built on first use.
  wake() {
    if (this.c) { if (this.c.state === 'suspended') this.c.resume().catch(() => {}); return true }
    let c; try { c = this.c = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' }) } catch { return false }
    const g = (v, to) => { const x = c.createGain(); x.gain.value = v; x.connect(to); return x }, noise = (sec, f) => { const b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0); f(d); return b }
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.connect(c.destination); this.out = g(.9, comp)
    this.tape = c.createBiquadFilter(); this.tape.type = 'lowpass'; this.tape.frequency.value = 3600; this.music = g(this.vol, this.out); this.tape.connect(this.music)
    const ir = c.createBuffer(2, c.sampleRate * 2.4, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * (1 - i / d.length) ** 3.2 } this.hall = c.createConvolver(); this.hall.buffer = ir; this.hall.connect(g(.55, this.tape))
    this.white = noise(3, d => { for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1 }); this.brown = noise(6, d => { let v = 0; for (let i = 0; i < d.length; i++) { v = (v + (R() * 2 - 1) * .02) / 1.02; d[i] = v * 3.5 } const n = 4000; for (let i = 0; i < n; i++) d[d.length - n + i] = d[d.length - n + i] * (1 - i / n) + d[i] * (i / n) })
    this.dust = noise(7, d => { for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * .006 + (R() < .00012 ? (R() * 2 - 1) * .5 : 0) })
    const loop = (buf, type, f, q, to) => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; const l = c.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = q; s.connect(l); l.connect(to); s.start(0, R() * 2); return l }
    this.vinyl = g(0, this.music); loop(this.dust, 'lowpass', 5200, .3, this.vinyl)
    this.amb = {}; for (const k in SOUNDS) this.amb[k] = g(0, this.out)
    loop(this.brown, 'lowpass', 420, .4, g(.75, this.amb.fire)); this.windF = loop(this.white, 'bandpass', 420, 1.1, g(.9, this.amb.wind)); loop(this.brown, 'lowpass', 210, .4, g(.6, this.amb.street))
    loop(this.white, 'highpass', 1400, .5, g(.3, this.amb.rain)); loop(this.white, 'lowpass', 700, .4, g(.32, this.amb.rain)); loop(this.brown, 'bandpass', 560, .55, g(1.1, this.amb.river)); loop(this.white, 'bandpass', 1900, 1.3, g(.1, this.amb.river))
    this.talk = [330, 520, 760, 1050].map(f => { const x = g(.17, this.amb.cafe); loop(this.brown, 'bandpass', f, 3.2, x); return x })
    for (const k in this.mix) this.sound(k, this.mix[k]); return true
  }
  to(p, v, k = .25) { p.setTargetAtTime(v, this.c.currentTime, k) }
  volume(v) { this.vol = v; if (this.c) this.to(this.music.gain, v * v * 2.3 * ({ beats: 1, piano: 1.5, waltz: 1.5, drift: 2.2 }[this.style] || 1), .05) }
  sound(k, v) { this.mix[k] = v; if (this.c) this.to(this.amb[k].gain, v * v * .8, .1) }
  play(style = this.style) { this.style = style; if (!this.wake()) return; this.playing = true; this.volume(this.vol); this.next() }
  stop() { this.playing = false; if (!this.c) return; this.fade(1.2); this.to(this.vinyl.gain, 0); this.title = ''; this.onTitle('') }
  fade(s) { const b = this.bus; if (!b) return; this.bus = null; b.gain.cancelScheduledValues(this.c.currentTime); b.gain.setTargetAtTime(0, this.c.currentTime, s / 3); setTimeout(() => b.disconnect(), s * 1000 + 600) }
  // A new piece: its own key, tempo, chords, tune and title.
  next() {
    if (!this.c) return; const s = this.style, c = this.c; this.fade(.8); this.bus = c.createGain(); this.bus.connect(this.tape); this.bus.connect(this.hall)
    this.t = c.currentTime + .7; this.n = 0; this.key = pick([-5, -3, -2, 0, 2, 3]); this.bpm = { beats: 68 + R() * 14, piano: 58 + R() * 10, waltz: 104, drift: 54 }[s]; this.turn = pick(TURNS); this.alt = pick(TURNS); this.bars = 0; this.kick = pick([[0, 7, 10], [0, 10], [0, 3, 10], [0, 6, 10]]); this.swing = .1 + R() * .07
    this.tune = Array.from({ length: 16 }, () => R() < .34 ? pick(PENTA) + (R() < .3 ? 12 : 0) : null); this.title = title(); this.onTitle(this.title); this.to(this.vinyl.gain, s === 'beats' ? .5 : s === 'piano' ? .28 : .1)
  }
  // Called several times a second. Plays far enough ahead that a throttled background tab never stutters.
  pump() {
    if (!this.c) return; const c = this.c, now = c.currentTime; this.room(now)
    if (!this.playing || !this.bus) return; if (this.t < now - .1) this.t = now + .1
    while (this.t < now + 2.4) { const beats = { beats: 16, piano: 16, waltz: 6, drift: 8 }[this.style], i = this.n % beats; if (!i && this.n) { this.bars++; if (this.bars >= { beats: 36, piano: 28, waltz: 48, drift: 24 }[this.style]) { this.next(); return } } const d = this[this.style](i, this.t, this.bars); this.t += d; this.n++ }
  }
  chord(bar) { return (Math.floor(bar / 4) % 4 === 3 ? this.alt : this.turn)[bar % 4] }
  beats(i, t, bar) {
    const s = 60 / this.bpm / 4, at = t + (i % 2 ? s * this.swing * 2 : 0) + R() * .008, ch = this.chord(bar), k = this.key, full = bar > 3 && bar < 34 && bar % 16 !== 15
    if (i === 0 || (i === 10 && R() < .5)) ch.slice(1).forEach((n, j) => this.keys(n + k, at + j * .014, i ? 1.1 : 2.6, i ? .035 : .06)); if (i === 0) this.bass(ch[0] + k, at, s * 7); if (i === 10) this.bass(ch[0] + k + (R() < .3 ? 7 : 0), at, s * 4)
    if (full) { if (this.kick.includes(i)) this.drum(at); if (i === 4 || i === 12) this.snare(at); if (i % 2 === 0 || R() < .15) this.hat(at, i % 4 === 2 ? .05 : .028) }
    const m = this.tune[(i + (bar % 2 ? 8 : 0)) % 16]; if (m !== null && i % 2 === 0 && bar > 1 && bar % 8 < 6 && R() < .8) this.keys(m + k + 12, at, 1.3, .045); return s
  }
  piano(i, t, bar) { const s = 60 / this.bpm / 4, ch = this.chord(bar), k = this.key; if (i === 0) { this.keys(ch[0] + k, t, 5, .075); this.keys(ch[0] + k + 12, t + .02, 4.5, .03) } if (i % 4 === 0 && i) this.keys(ch[1 + (i / 4) % 4] + k, t + R() * .03, 3.4, .045); const m = this.tune[(i + bar * 5) % 16]; if (m !== null && i % 2 === 0 && R() < .6) this.keys(m + k + 12, t + R() * .04, 3.2, .05); return s }
  waltz(i, t, bar) { const s = 60 / this.bpm, ch = this.chord(bar), k = this.key; if (i === 0) this.bass(ch[0] + k, t, s * 2.6); else if (i % 3) ch.slice(1, 4).forEach(n => this.keys(n + k, t, .9, .022)); const m = this.tune[(i + bar * 6) % 16]; if (m !== null || i === 0) this.bell((m ?? 4) + k + 12, t + (R() < .2 ? s / 2 : 0), .036); return s }
  drift(i, t, bar) { const s = 60 / this.bpm, ch = this.chord(bar >> 1), k = this.key; if (i === 0 && !(bar & 1)) { for (const n of ch.slice(1)) this.pad(n + k, t, s * 17, .02); this.pad(ch[0] + k, t, s * 17, .045) } if (R() < .16) this.bell(pick(PENTA) + k + 12, t + R() * s, .022); return s }
  note(type, f, t, a, dur, g, to = this.bus) { const c = this.c, o = c.createOscillator(), e = c.createGain(); o.type = type; o.frequency.value = f; o.detune.value = (R() - .5) * 9; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + a); e.gain.exponentialRampToValueAtTime(.0002, t + dur); o.connect(e); e.connect(to); o.start(t); o.stop(t + dur + .05); return o }
  keys(n, t, d, g) { const f = hz(n); this.note('sine', f, t, .008, d, g); this.note('triangle', f, t, .01, d * .6, g * .35); this.note('sine', f * 4, t, .003, .22, g * .12) }
  bell(n, t, g) { const f = hz(n); this.note('sine', f, t, .004, 2.2, g); this.note('sine', f * 2.76, t, .003, .7, g * .25) }
  pad(n, t, d, g) { const c = this.c; for (const x of [-6, 6]) { const o = c.createOscillator(), l = c.createBiquadFilter(), e = c.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(n); o.detune.value = x; l.type = 'lowpass'; l.frequency.value = 520; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + d * .35); e.gain.linearRampToValueAtTime(0, t + d); o.connect(l); l.connect(e); e.connect(this.bus); o.start(t); o.stop(t + d + .05) } }
  bass(n, t, d) { this.note('triangle', hz(n - 12), t, .012, d, .15); this.note('sine', hz(n - 12), t, .012, d, .1) }
  drum(t) { const o = this.note('sine', 105, t, .002, .28, .34, this.tape); o.frequency.setValueAtTime(115, t); o.frequency.exponentialRampToValueAtTime(43, t + .11) }
  hiss(type, f, q, t, d, g, to = this.tape, buf = this.white) { const c = this.c, s = c.createBufferSource(), l = c.createBiquadFilter(), e = c.createGain(); s.buffer = buf; l.type = type; l.frequency.value = f; l.Q.value = q; e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(.0002, t + d); s.connect(l); l.connect(e); e.connect(to); s.start(t, R() * 2); s.stop(t + d + .02) }
  snare(t) { this.hiss('bandpass', 1700, .7, t, .17, .17); this.note('triangle', 185, t, .002, .09, .07, this.tape) } hat(t, g) { this.hiss('highpass', 6800, .5, t, .045, g) }
  // Small one-off sounds that keep the loops from feeling like loops.
  room(now) {
    if (now < (this.roomAt || 0)) return; const step = .5; this.roomAt = now + step; const t = now + .05, m = this.mix
    if (m.fire > 0) for (let i = 0; i < 4; i++) if (R() < .55) this.hiss('bandpass', 900 + R() * 3200, 2.5, t + R() * step, .02 + R() * .05, .05 + R() * R() * .5, this.amb.fire)
    this.to(this.windF.frequency, 330 + Math.sin(now * .31) * 110 + Math.sin(now * .83) * 60 + R() * 60, .6)
    if (m.rain > 0) for (let i = 0; i < 6; i++) if (R() < .7) this.hiss('bandpass', 2600 + R() * 5000, 3, t + R() * step, .012 + R() * .02, .04 + R() * .12, this.amb.rain)
    if (m.river > 0) for (let i = 0; i < 3; i++) if (R() < .5) { const at = t + R() * step, o = this.note('sine', 380 + R() * 420, at, .01, .09, .05 + R() * .05, this.amb.river); o.frequency.setValueAtTime(o.frequency.value, at); o.frequency.exponentialRampToValueAtTime(700 + R() * 600, at + .09) }
    if (m.cafe > 0) { for (const g of this.talk) this.to(g.gain, .15 + R() * .9, .12); if (R() < .05) this.note('sine', 2100 + R() * 1500, t, .002, .3, .02, this.amb.cafe) }
    if (m.street > 0 && R() < .07) { const c = this.c, s = c.createBufferSource(), l = c.createBiquadFilter(), e = c.createGain(); s.buffer = this.brown; s.loop = true; l.type = 'bandpass'; l.Q.value = .8; l.frequency.setValueAtTime(260, t); l.frequency.linearRampToValueAtTime(620, t + 2.4); l.frequency.linearRampToValueAtTime(240, t + 5); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(1.3, t + 2.5); e.gain.linearRampToValueAtTime(0, t + 5.2); s.connect(l); l.connect(e); e.connect(this.amb.street); s.start(t); s.stop(t + 5.3) }
  }
  // A few seconds of purring: low noise, chopped 24 times a second, rising and falling with the breath.
  purr() { if (!this.wake()) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), chop = c.createGain(), lfo = c.createOscillator(), depth = c.createGain(), env = c.createGain(); s.buffer = this.brown; s.loop = true; f.type = 'lowpass'; f.frequency.value = 240; chop.gain.value = .5; lfo.frequency.value = 24; depth.gain.value = .5; env.gain.setValueAtTime(0, t); for (let i = 0; i < 3; i++) { env.gain.linearRampToValueAtTime(.55, t + i * 1.1 + .35); env.gain.linearRampToValueAtTime(.12, t + i * 1.1 + 1.05) } env.gain.linearRampToValueAtTime(0, t + 3.5); lfo.connect(depth); depth.connect(chop.gain); s.connect(f); f.connect(chop); chop.connect(env); env.connect(this.out); s.start(t, R() * 2); lfo.start(t); s.stop(t + 3.6); lfo.stop(t + 3.6) }
  chime(kind) { if (!this.wake()) return; const t = this.c.currentTime + .05; (kind === 'focus' ? [7, 12, 16, 19] : kind === 'break' ? [12, 7] : [16]).forEach((n, i) => { this.note('sine', hz(n), t + i * .22, .006, 2.4, .13, this.out); this.note('sine', hz(n) * 2.76, t + i * .22, .004, .6, .025, this.out) }) }
}
