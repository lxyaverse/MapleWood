// The timer, checked against a pretend clock.
import assert from 'node:assert/strict'
import { Focus, MIN, dayKey, mmss, streak } from '../public/js/focus.js'
let n = 0; const T = 1.7e12, test = (name, f) => { f(); n++; console.log('ok  ' + name) }
const make = (saved) => { const log = [], f = new Focus(saved, { minute: () => log.push('m'), done: (k, m, r) => log.push(`${k}:${m}:${r}`) }); f.log = log; f.minutes = () => log.filter(x => x === 'm').length; return f }
test('25 minutes of focus pays exactly 25 minutes, then a break starts', () => { const f = make(); f.start(T); for (let s = 0; s <= 1500; s++) f.tick(T + s * 1000); assert.equal(f.minutes(), 25); assert.equal(f.phase, 'break'); assert.ok(f.running); assert.equal(f.face(T + 1500e3), 5 * MIN) })
test('a tab woken once a minute counts the same', () => { const f = make(); f.start(T); for (let m = 1; m <= 25; m++) f.tick(T + m * MIN + 700); assert.equal(f.minutes(), 25); assert.equal(f.phase, 'break') })
test('paused time is not counted', () => { const f = make(); f.start(T); f.pause(T + 3 * MIN); f.tick(T + 40 * MIN); assert.equal(f.face(T + 40 * MIN), 22 * MIN); f.start(T + 40 * MIN); f.tick(T + 62 * MIN); assert.equal(f.minutes(), 25) })
test('reloading mid-session carries on', () => { const a = make(); a.start(T); a.tick(T + 10 * MIN); const b = make(JSON.parse(JSON.stringify(a.save()))); b.tick(T + 25 * MIN); assert.equal(a.minutes() + b.minutes(), 25); assert.equal(b.phase, 'break') })
test('coming back hours later stops after one session', () => { const f = make(); f.start(T); f.tick(T + 300 * MIN); assert.equal(f.minutes(), 25); assert.equal(f.phase, 'break'); assert.equal(f.running, false) })
test('every fourth break is a long one', () => { const f = make(); f.start(T); let t = T; while (f.round < 4) f.tick(t += 1000); assert.deepEqual(f.log.filter(x => x.startsWith('focus')), ['focus:25:5', 'focus:25:5', 'focus:25:5', 'focus:25:15']) })
test('open-ended counts up, ignores sleep, and earns a matching break', () => { const f = make(); f.preset(25, 5, true); f.start(T); for (let s = 0; s <= 40 * 60; s++) f.tick(T + s * 1000); f.tick(T + 200 * MIN); assert.equal(f.minutes(), 40); f.skip(T + 200 * MIN); assert.equal(f.log.at(-1), 'focus:40:8') })
test('finishing early keeps the minutes already focused', () => { const f = make(); f.start(T); f.skip(T + 7.5 * MIN); assert.equal(f.minutes(), 7); assert.equal(f.phase, 'break') })
test('five more minutes', () => { const f = make(); f.start(T); f.add(5, T); f.tick(T + 26 * MIN); assert.equal(f.phase, 'focus'); assert.equal(f.face(T + 26 * MIN), 4 * MIN) })
test('joining a friend ends when they do and counts only your own time', () => { const f = make(); f.join('focus', T + 10 * MIN, 25, 5, T); for (let s = 0; s <= 600; s++) f.tick(T + s * 1000); assert.equal(f.minutes(), 10); assert.equal(f.phase, 'break') })
test('joining a few seconds late still earns the last minute, half a minute does not', () => { for (const [late, want] of [[4, 25], [31, 24]]) { const f = make(); f.join('focus', T + 25 * MIN, 25, 5, T + late * 1000); for (let s = late; s <= 1500; s++) f.tick(T + s * 1000); assert.equal(f.minutes(), want) } })
test('auto-start off waits for you', () => { const f = make(); f.auto = false; f.start(T); f.tick(T + 25 * MIN); assert.equal(f.phase, 'break'); assert.equal(f.running, false) })
test('damaged saves are ignored', () => { const f = make({ phase: 'focus', running: 'yes', left: NaN, f: '9' }); assert.equal(f.running, false); assert.equal(f.f, 25); assert.ok(Number.isFinite(f.left)) })
test('clock faces and streaks', () => { assert.equal(mmss(25 * MIN), '25:00'); assert.equal(mmss(59e3), '00:59'); assert.equal(mmss(3725e3, true), '1:02:05'); const d = new Date(2026, 2, 9, 1), k = (i) => dayKey(new Date(2026, 2, 9 - i)); assert.equal(streak({ [k(1)]: 5, [k(2)]: 5 }, d), 2); assert.equal(streak({ [k(0)]: 5, [k(1)]: 5, [k(3)]: 5 }, d), 2); assert.equal(streak({}, d), 0) })
console.log(`\n${n} passed`)
