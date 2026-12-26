// All sound is synthesised, including the slow piece on the radio. Nothing is sampled.
import { clamp } from './config.js'
export class Audio {
  start() {
    if (this.c) return; let c; try { c = this.c = new (window.AudioContext || window.webkitAudioContext)() } catch { return }
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : .8; const cp = c.createDynamicsCompressor(); this.out.connect(cp); cp.connect(c.destination)
    const b = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const l = c.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(l); l.connect(g); g.connect(this.out); s.start(); return { l, g } }
    this.wind = loop('bandpass', 380, .7); this.fire = loop('bandpass', 900, .5); this.brook = loop('lowpass', 700, .5); this.brook2 = loop('bandpass', 1800, 1.2); this.rain = loop('bandpass', 1500, .3); this.rainLow = loop('lowpass', 420, .5)
    this.radio = c.createGain(); this.radio.gain.value = this.music === false ? 0 : .5; const dl = c.createDelay(1); dl.delayTime.value = .42; const fb = c.createGain(); fb.gain.value = .34; this.radio.connect(this.out); this.radio.connect(dl); dl.connect(fb); fb.connect(dl); fb.connect(this.out); this.beat = c.currentTime + .4; this.n = 0
  }
  set(v, a, k = .12) { v.setTargetAtTime(a, this.c.currentTime, k) }
  mute(m) { this.muted = m; if (this.c) this.set(this.out.gain, m ? 0 : .8, .05) }
  // Rain and wind can be turned off on their own; the music, the fire and the birds stay.
  setWeather(on) { this.weatherOn = on }
  setMusic(on) { this.music = on; if (this.c) this.set(this.radio.gain, on ? .5 : 0, .3) }
  // The wind stays outside; a fireplace crackles; the radio sounds closer in a small room.
  frame(inside, w, fire = 0) {
    if (!this.c) return; const m = inside ? .16 : 1, sky = this.weatherOn === false ? 0 : 1; this.set(this.wind.g.gain, (.02 + w.storm * .17) * m * sky, .4); this.wind.l.frequency.value = (330 + Math.sin(performance.now() / 1700) * 120 + w.storm * 260) * (inside ? .6 : 1)
    // Rain: a soft hiss and a low hush, heard through the windows when you are inside, and a drip now and then close by.
    const r = (w.rain || 0) * sky; this.set(this.rain.g.gain, r * (inside ? .035 : .11), 1.2); this.set(this.rainLow.g.gain, r * (inside ? .06 : .08), 1.2); this.rain.l.frequency.value = inside ? 700 : 1500; if (r > .3 && !inside && Math.random() < .08) this.pop(2200 + Math.random() * 3200, 5, .02, r * .05)
    this.set(this.fire.g.gain, fire * .03, .3); if (fire > .1 && Math.random() < .5) this.pop(1500 + Math.random() * 2500, 3, .04, fire * .12); if (this.music !== false) this.play()
  }
  // The forest around you: the brook near the river, birds by day, crickets at night. Called every frame.
  nature(inside, day, night, river, w) {
    if (!this.c) return; const out = inside ? 0 : 1, calm = 1 - Math.max(w.storm, w.rain || 0), b = river * river * out
    this.set(this.brook.g.gain, b * .09, .6); this.set(this.brook2.g.gain, b * .025 * (1 + Math.sin(performance.now() / 900) * .4), .3)
    if (out && calm > .5 && day > .55 && Math.random() < .006) this.chirp()
    if (out && calm > .5 && night > .7 && Math.random() < .03) { const t = this.c.currentTime, f = 4300 + Math.random() * 500; for (let i = 0; i < 3; i++) this.tone(f, .025, .006, t + i * .045) }
  }
  chirp() {
    const c = this.c, t = c.currentTime, n = 2 + (Math.random() * 3 | 0), base = 2600 + Math.random() * 1600, g = .012 + Math.random() * .012
    for (let i = 0; i < n; i++) { const o = c.createOscillator(), a = c.createGain(), s = t + i * (.09 + Math.random() * .05); o.frequency.setValueAtTime(base * (1 + Math.random() * .2), s); o.frequency.exponentialRampToValueAtTime(base * (Math.random() < .5 ? 1.35 : .72), s + .07); a.gain.setValueAtTime(.0001, s); a.gain.exponentialRampToValueAtTime(g, s + .012); a.gain.exponentialRampToValueAtTime(.0001, s + .085); o.connect(a); a.connect(this.out); o.start(s); o.stop(s + .1) }
  }
  pop(f, q, t, g, type = 'bandpass') { if (!this.c) return; const c = this.c, s = c.createBufferSource(); s.buffer = this.noise; const l = c.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = q; const a = c.createGain(); a.gain.setValueAtTime(g, c.currentTime); a.gain.exponentialRampToValueAtTime(.0001, c.currentTime + t); s.connect(l); l.connect(a); a.connect(this.out); s.start(0, Math.random()); s.stop(c.currentTime + t) }
  // An owl: hoo, hoo-hoo, hoooo, each note swelling and sagging a little in pitch. Yours (mine) is two notes, a bit lower.
  hoot(g = .08, f = 400, at = 0, mine = false) {
    if (!this.c) return; const c = this.c, n = Math.max(c.currentTime, at), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 950; lp.connect(this.out)
    for (const [d, len] of mine ? [[0, .3], [.42, .55]] : [[0, .34], [.58, .15], [.77, .15], [.98, .64]]) { const o = c.createOscillator(), a = c.createGain(), s = n + d; o.type = 'sine'; o.frequency.setValueAtTime(f * .93, s); o.frequency.linearRampToValueAtTime(f, s + .06); o.frequency.linearRampToValueAtTime(f * .88, s + len); a.gain.setValueAtTime(.0001, s); a.gain.linearRampToValueAtTime(g, s + .05); a.gain.exponentialRampToValueAtTime(.0001, s + len); o.connect(a); a.connect(lp); o.start(s); o.stop(s + len + .05) }
  }
  tone(f, t, g, at = 0, type = 'sine', to = this.out, soft = .006) { if (!this.c) return; const c = this.c, n = Math.max(c.currentTime, at), o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.value = f; a.gain.setValueAtTime(.0001, n); a.gain.linearRampToValueAtTime(g, n + soft); a.gain.exponentialRampToValueAtTime(.0001, n + t); o.connect(a); a.connect(to); o.start(n); o.stop(n + t + .05) }
  // A plucked guitar string (Karplus-Strong): a short burst of soft noise goes round a delay line one period long, and each time
  // round it is averaged with its neighbour, so the high overtones die first, the way a real string rings out. One buffer per note.
  pluck(f, at = 0, g = .07, to = this.out) {
    if (!this.c) return; const c = this.c, key = Math.round(f * 4); let b = (this.strings ||= new Map()).get(key)
    if (!b) {
      const sr = c.sampleRate, n = Math.floor(sr * 2.6), d = new Float32Array(n), p = Math.max(2, Math.round(sr / f - .5)); let r = key * 2654435761 >>> 0
      for (let i = 0; i < p; i++) { r = (Math.imul(r, 1103515245) + 12345) >>> 0; d[i] = r / 2147483648 - 1 }
      for (let k = 0; k < 2; k++) for (let i = p - 1; i > 0; i--) d[i] = (d[i] + d[i - 1]) * .5
      const keep = f < 160 ? .9985 : f < 320 ? .997 : .995; for (let i = p; i < n; i++) d[i] = (d[i - p] + d[i - p + 1]) * .5 * keep
      for (let i = n - 2400; i < n; i++) d[i] *= (n - i) / 2400
      b = c.createBuffer(1, n, sr); b.copyToChannel(d, 0); this.strings.set(key, b)
    }
    const s = c.createBufferSource(), a = c.createGain(), n = Math.max(c.currentTime, at); s.buffer = b; a.gain.value = g; s.connect(a); a.connect(to); s.start(n)
  }
  // A goose high overhead: a nasal two-note honk, rising then falling.
  honk(v = 1) { if (!this.c) return; const c = this.c, t0 = c.currentTime; for (let i = 0; i < 2; i++) { const t = t0 + i * .24, o = c.createOscillator(), f = c.createBiquadFilter(), a = c.createGain(), p = 300 + Math.random() * 40; o.type = 'sawtooth'; o.frequency.setValueAtTime(p, t); o.frequency.linearRampToValueAtTime(p * 1.18, t + .06); o.frequency.exponentialRampToValueAtTime(p * .8, t + .2); f.type = 'bandpass'; f.frequency.value = 880; f.Q.value = 1.6; a.gain.setValueAtTime(.0001, t); a.gain.exponentialRampToValueAtTime(.035 * v, t + .02); a.gain.exponentialRampToValueAtTime(.0001, t + .21); o.connect(f).connect(a).connect(this.out); o.start(t); o.stop(t + .23) } }
  // A duck on the river: two short, nasal calls.
  quack(v = 1) { if (!this.c) return; const c = this.c, t0 = c.currentTime, n = 1 + (Math.random() < .6 ? 1 : 0) + (Math.random() < .3 ? 1 : 0); for (let i = 0; i < n; i++) { const t = t0 + i * .2, o = c.createOscillator(), f = c.createBiquadFilter(), a = c.createGain(), p = 430 + Math.random() * 60; o.type = 'sawtooth'; o.frequency.setValueAtTime(p, t); o.frequency.exponentialRampToValueAtTime(p * .72, t + .13); f.type = 'bandpass'; f.frequency.value = 1150; f.Q.value = 2.2; a.gain.setValueAtTime(.0001, t); a.gain.exponentialRampToValueAtTime(.05 * v, t + .015); a.gain.exponentialRampToValueAtTime(.0001, t + .15); o.connect(f).connect(a).connect(this.out); o.start(t); o.stop(t + .17) } }
  step() { this.pop(1100 + Math.random() * 500, 1.1, .1, .09) } whoosh() { this.pop(900, .7, .22, .16) } splat(g = .3) { this.pop(620, .8, .16, g, 'lowpass') } thud(v) { this.pop(170, .8, .3, clamp(v / 14, .05, .8), 'lowpass') }
  cash() { const t = this.c?.currentTime || 0; [1318, 1760, 2093].forEach((f, i) => this.tone(f, .5, .07, t + i * .07)) } hello() { const t = this.c?.currentTime || 0; [784, 1047].forEach((f, i) => this.tone(f, .3, .05, t + i * .11)) } bell() { const t = this.c?.currentTime || 0; [2093, 2637].forEach((f, i) => this.tone(f, .9, .035, t + i * .09)) } sip() { this.pop(2400, 2, .16, .06) }
  // A slow waltz in D dorian: a held chord, and a bell line that wanders over it.
  play() {
    const c = this.c, beat = .56; while (this.beat < c.currentTime + .3) { const bar = Math.floor(this.n / 6) % 8, b = this.n % 6, ch = [[146.8, 220, 261.6, 349.2], [130.8, 196, 261.6, 329.6], [174.6, 220, 261.6, 349.2], [196, 246.9, 293.7, 392], [146.8, 220, 293.7, 349.2], [110, 220, 261.6, 329.6], [116.5, 174.6, 233.1, 293.7], [110, 164.8, 220, 277.2]][bar], t = this.beat
      if (b === 0) { this.tone(ch[0] / 2, 3.2, .1, t, 'triangle', this.radio, .04); for (const f of ch) this.tone(f, 3.6, .018, t, 'sawtooth', this.radio, .7) } else if (b % 3) this.tone(ch[1 + b % 3], .9, .035, t, 'triangle', this.radio)
      if (Math.random() < .55) this.tone(ch[Math.random() * 4 | 0] * (Math.random() < .6 ? 4 : 2), 1.7, .034, t + (Math.random() < .3 ? beat / 2 : 0), 'sine', this.radio); this.n++; this.beat += beat }
  }
}
