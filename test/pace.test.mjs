// The rules that trade pixels for smoothness, and how often the study room is drawn.
import assert from 'node:assert/strict'
import { Tuner, gap, pause } from '../public/js/pace.js'
let n = 0; const test = (name, f) => { f(); n++; console.log('ok  ' + name) }
const run = (t, ms, sec) => { let changed = 0; for (let k = 0; k < sec * 1000; k += ms) if (t.feed(ms)) changed++; return changed }
test('a smooth picture is left alone', () => { const t = new Tuner(60); assert.equal(run(t, 16.7, 30), 0); assert.equal(t.scale, 1) })
test('a slow graphics card gets fewer pixels until it keeps up', () => { const t = new Tuner(60); for (let s = 0; s < 60; s++) run(t, 26 * t.scale ** 2, 1); assert.ok(t.scale < .9 && t.scale >= .55, 'scale ' + t.scale); assert.ok(1000 / (26 * t.scale ** 2) > 50) })
test('if fewer pixels do not help, the sharp picture comes back and stays', () => { const t = new Tuner(60); run(t, 33, 30); assert.equal(t.scale, 1); assert.ok(t.done); assert.equal(run(t, 40, 30), 0) })
test('it never goes below its limit', () => { const t = new Tuner(60, { min: .55 }); let ms = 200; for (let s = 0; s < 200; s++) { run(t, ms, 1); ms = 200 * t.scale ** 2 } assert.ok(t.scale >= .55, 'scale ' + t.scale) })
test('coming back to a hidden tab does not count as slow', () => { const t = new Tuner(60); for (let i = 0; i < 50; i++) { t.feed(1000); run(t, 16.7, 2) } assert.equal(t.scale, 1) })
test('the study room slows down when nobody is touching it, more so on battery', () => { const fps = (o) => Math.round(1000 / gap(o)), base = { busy: false, focused: true, idle: 0, battery: false }; assert.equal(fps(base), 31); assert.equal(fps({ ...base, idle: 6e4 }), 21); assert.equal(fps({ ...base, focused: false }), 21); assert.equal(fps({ ...base, focused: false, battery: true }), 16); assert.equal(fps({ ...base, idle: 6e4, busy: true }), 31) })
test('the city game is unlimited while you play, and calmer behind the menu, another window or on battery', () => { const base = { playing: true, focused: true, battery: false }, drawn = (o, hz) => { let last = 0, k = 0; for (let t = 0; t < 1e4; t += 1000 / hz) if (t - last >= pause(o)) { last = t; k++ } return Math.round(k / 10) }; assert.equal(drawn(base, 144), 144); assert.equal(drawn({ ...base, battery: true }, 120), 60); assert.equal(drawn({ ...base, battery: true }, 60), 60); assert.equal(drawn({ ...base, battery: true }, 90), 90); assert.equal(drawn({ ...base, focused: false }, 60), 30); assert.equal(drawn({ ...base, playing: false }, 120), 30) })
console.log(`\n${n} passed`)
