// All sound is synthesised, including the slow piece on the radio. Nothing is sampled.
import { clamp } from './config.js'
export class Audio {
  start() {
    if (this.c) return; let c; try { c = this.c = new (window.AudioContext || window.webkitAudioContext)() } catch { return }
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : .8; const cp = c.createDynamicsCompressor(); this.out.connect(cp); cp.connect(c.destination)
    const b = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const l = c.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(l); l.connect(g); g.connect(this.out); s.start(); return { l, g } }
    this.wind = loop('bandpass', 380, .7); this.scrape = loop('bandpass', 1500, .8); this.tyre = loop('lowpass', 700, .4)
    this.eng = [1, 2.01, .5].map((m, i) => { const o = c.createOscillator(); o.type = i ? 'triangle' : 'sawtooth'; const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 220; const g = c.createGain(); g.gain.value = 0; o.connect(l); l.connect(g); g.connect(this.out); o.start(); return { o, l, g, m } })
    this.radio = c.createGain(); this.radio.gain.value = this.music === false ? 0 : .5; const dl = c.createDelay(1); dl.delayTime.value = .42; const fb = c.createGain(); fb.gain.value = .34; this.radio.connect(this.out); this.radio.connect(dl); dl.connect(fb); fb.connect(dl); fb.connect(this.out); this.beat = c.currentTime + .4; this.n = 0
  }
  set(v, a, k = .12) { v.setTargetAtTime(a, this.c.currentTime, k) }
  mute(m) { this.muted = m; if (this.c) this.set(this.out.gain, m ? 0 : .8, .05) }
  setMusic(on) { this.music = on; if (this.c) this.set(this.radio.gain, on ? .5 : 0, .3) }
  frame(me, w) {
    if (!this.c) return; this.set(this.wind.g.gain, .02 + w.storm * .17, .5); this.wind.l.frequency.value = 330 + Math.sin(performance.now() / 1700) * 120 + w.storm * 260
    const car = me.car, v = car ? Math.abs(car.speed) : 0, plow = car?.type === 'plow', f = car ? (plow ? 34 : car.type === 'sled' ? 74 : 46) + v * (plow ? 3.6 : car.type === 'sled' ? 6.5 : 4.2) % 62 : 40
    for (const e of this.eng) { this.set(e.o.frequency, f * e.m, .06); this.set(e.g.gain, car ? (.028 + Math.min(v, 12) * .0022) * (e.m === .5 ? 1.6 : 1) : 0); this.set(e.l.frequency, 170 + v * 28) }
    this.set(this.scrape.g.gain, plow && car.blade ? clamp(v / 14, 0, 1) * .085 : 0); this.set(this.tyre.g.gain, clamp(v / 24, 0, 1) * .1 + clamp(Math.abs(car?.slip || 0) / 5, 0, 1) * .09)
    if (this.music !== false) this.play()
  }
  pop(f, q, t, g, type = 'bandpass') { if (!this.c) return; const c = this.c, s = c.createBufferSource(); s.buffer = this.noise; const l = c.createBiquadFilter(); l.type = type; l.frequency.value = f; l.Q.value = q; const a = c.createGain(); a.gain.setValueAtTime(g, c.currentTime); a.gain.exponentialRampToValueAtTime(.0001, c.currentTime + t); s.connect(l); l.connect(a); a.connect(this.out); s.start(0, Math.random()); s.stop(c.currentTime + t) }
  tone(f, t, g, at = 0, type = 'sine', to = this.out, soft = .006) { if (!this.c) return; const c = this.c, n = Math.max(c.currentTime, at), o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.value = f; a.gain.setValueAtTime(.0001, n); a.gain.linearRampToValueAtTime(g, n + soft); a.gain.exponentialRampToValueAtTime(.0001, n + t); o.connect(a); a.connect(to); o.start(n); o.stop(n + t + .05) }
  step() { this.pop(1100 + Math.random() * 500, 1.1, .1, .09) } whoosh() { this.pop(900, .7, .22, .16) } splat(g = .3) { this.pop(620, .8, .16, g, 'lowpass') } thud(v) { this.pop(170, .8, .3, clamp(v / 14, .05, .8), 'lowpass') }
  cash() { const t = this.c?.currentTime || 0; [1318, 1760, 2093].forEach((f, i) => this.tone(f, .5, .07, t + i * .07)) } horn(big) { for (const f of big ? [146, 185, 220] : [392, 494]) this.tone(f, big ? .8 : .35, .06, 0, 'sawtooth', this.out, .03) }
  // A slow waltz in D dorian: a held chord, and a bell line that wanders over it.
  play() {
    const c = this.c, beat = .56; while (this.beat < c.currentTime + .3) { const bar = Math.floor(this.n / 6) % 8, b = this.n % 6, ch = [[146.8, 220, 261.6, 349.2], [130.8, 196, 261.6, 329.6], [174.6, 220, 261.6, 349.2], [196, 246.9, 293.7, 392], [146.8, 220, 293.7, 349.2], [110, 220, 261.6, 329.6], [116.5, 174.6, 233.1, 293.7], [110, 164.8, 220, 277.2]][bar], t = this.beat
      if (b === 0) { this.tone(ch[0] / 2, 3.2, .1, t, 'triangle', this.radio, .04); for (const f of ch) this.tone(f, 3.6, .018, t, 'sawtooth', this.radio, .7) } else if (b % 3) this.tone(ch[1 + b % 3], .9, .035, t, 'triangle', this.radio)
      if (Math.random() < .55) this.tone(ch[Math.random() * 4 | 0] * (Math.random() < .6 ? 4 : 2), 1.7, .034, t + (Math.random() < .3 ? beat / 2 : 0), 'sine', this.radio); this.n++; this.beat += beat }
  }
}
