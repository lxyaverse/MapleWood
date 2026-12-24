// Keeps the picture smooth on slow machines, and quiet when nobody is looking closely. No drawing here, so it can be tested.
// If frames come too slowly the picture gets fewer pixels. If that does not help, the graphics card was not the problem, so it is undone.
export class Tuner {
  constructor(target, { min = .55, step = .87, every = 2500 } = {}) { Object.assign(this, { target, min, step, every, scale: 1, done: false, from: 0 }); this.reset() }
  reset() { this.n = 0; this.ms = 0 }
  // ms: time since the last frame. Returns true when the scale changed.
  feed(ms) {
    if (this.done || !(ms > 0)) return false; if (ms > 400) { this.reset(); return false }
    this.n++; this.ms += ms; if (this.ms < this.every) return false
    const fps = 1000 * this.n / this.ms; this.reset(); if (fps >= this.target * .85) { this.from = 0; return false }
    if (this.from && fps < this.from * 1.05) { this.scale = Math.min(1, this.scale / this.step); this.done = true; return true }
    if (this.scale * this.step < this.min) { this.done = true; return false }
    this.from = fps; this.scale *= this.step; return true
  }
}
// How long to wait between frames in the study room: 30 a second while you use it, 20 while you work, 15 on battery.
export const gap = ({ busy, focused, idle, battery }) => 1000 / (busy || (focused && idle < 45e3) ? 31 : battery ? 16 : 21)
// The same for the city game: as fast as the screen while you play, 30 a second behind the menu or another window.
// On battery or a phone, screens of 120 Hz and more get every second frame; 60 and 90 Hz are left alone.
export const pause = ({ playing, focused, battery }) => !playing || !focused ? 1000 / 31 : battery ? 1000 / 95 : 0
export const power = { battery: false }
globalThis.navigator?.getBattery?.().then(b => { const f = () => { power.battery = !b.charging }; f(); b.addEventListener('chargingchange', f) }).catch(() => {})
// Lets the page catch up between two pieces of work. Quicker than a timer, which browsers hold back for four milliseconds.
export const breathe = () => new Promise(r => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); r() }; port2.postMessage(0) })
