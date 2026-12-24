// The city seen from a warm room, and the plow that clears one stretch of street for every focused minute.
import * as THREE from 'three'
import { EffectComposer } from '../vendor/addons/postprocessing/EffectComposer.js'
import { RenderPass } from '../vendor/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from '../vendor/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from '../vendor/addons/postprocessing/OutputPass.js'
import { COLORS, DAY, angle, clamp, lerp } from './config.js'
import { City, loadCity } from './city.js'
import { SnowGrid } from './snow.js'
import { Ground, LightMap, U, maskTexture, noiseTexture, snowTexture } from './materials.js'
import { makeBuildings } from './buildings.js'
import { cull, makeProps } from './props.js'
import { Sky } from './sky.js'
import { Traffic, amber, avenueGreen } from './traffic.js'
import { Puffs, animateVehicle, setBeams, vehicle } from './actors.js'
import { EYE, FRONT, Room } from './room.js'
import { CAT, SEATS } from './walk.js'

// Where the room hangs: x, height, z, direction, how far the view tilts down.
export const VIEWS = {
  avenue: { name: 'Sixth Avenue', what: 'Four floors up, looking north', at: [-11, 11, 262, 0], tilt: -.035 },
  park: { name: 'Bryant Park', what: 'Among the lit trees', at: [62, 2.4, 446, 0], tilt: .02 },
  tree: { name: 'Rockefeller Center', what: 'The big tree and the rink', at: [236, 5.5, -264, Math.PI / 2], tilt: 0 },
  square: { name: 'Times Square', what: 'Above the lights and the cabs', at: [-272, 13, 168, 0], tilt: -.02 },
  plow: { name: 'Ride along', what: 'Out in the snow, behind your plow' },
}
export const TIMES = { dusk: ['Dusk', .125], night: ['Night', .44], morning: ['Morning', .87], golden: ['Golden hour', .985], live: ['New York now', null] }
export const WEATHER = { clear: ['Clear', { fall: .08, storm: 0 }], light: ['Light snow', { fall: .8, storm: 0 }], heavy: ['Heavy snow', { fall: 1.7, storm: .22 }], storm: ['Blizzard', { fall: 2.4, storm: .75 }] }
const NY = [[0, .5], [5.5, .66], [7, .76], [9.5, .86], [14, .94], [16, 1], [17, 1.13], [18.2, 1.24], [20, 1.34], [24, 1.5]]
const nyHour = () => { const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':').map(Number); return h + m / 60 }
const nyTime = () => { const h = nyHour(); let i = 0; while (NY[i + 1][0] <= h && i < NY.length - 2) i++; return lerp(NY[i][1], NY[i + 1][1], (h - NY[i][0]) / (NY[i + 1][0] - NY[i][0])) % 1 }
const breathe = () => new Promise(r => setTimeout(r, 20))

// One long drive through every street: up Sixth Avenue first, then always on to the nearest end left.
export function route(city) {
  const by = new Map(); for (const s of city.segs) (by.get(s.s) || by.set(s.s, []).get(s.s)).push(s); for (const l of by.values()) l.sort((a, b) => a.a - b.a)
  const out = [], add = (l, back) => { for (const s of back ? [...l].reverse() : l) out.push({ s, dir: back ? -1 : 1 }) }, six = [...by.keys()].find(s => s.n === '6th Avenue'), up = by.get(six), i = up.findIndex(s => s.z > 236); by.delete(six); add(up.slice(0, i), true); add(up.slice(i), false)
  while (by.size) { const p = out.at(-1).s; let best = null; for (const [k, l] of by) for (const back of [false, true]) { const e = back ? l.at(-1) : l[0], d = Math.hypot(e.x - p.x, e.z - p.z); if (!best || d < best.d) best = { d, k, l, back } } by.delete(best.k); add(best.l, best.back) }
  return out
}

export class Scene {
  constructor(canvas, opts) { this.canvas = canvas; this.o = opts; this.view = opts.view; this.last = 0; this.frames = 0; this.drawn = 0; this.time = null; this.open = 0; this.list = []; this.wx = { ...WEATHER.light[1] }; this.pause = false }
  async boot(status) {
    const q = this.quality = this.o.quality; status('Loading the city'); const data = await loadCity(n => status(`Loading the city, ${Math.round(n / 4376)}%`)); status('Laying out the streets'); await breathe()
    const city = this.city = new City(data); await breathe(); this.snow = new SnowGrid(city); this.route = route(city)
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'low-power' }); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.02; r.shadowMap.enabled = q > 0; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false
    const scene = this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(44, 1, .3, 1800); U.tNoise.value = noiseTexture(); U.tSnow.value = this.tSnow = snowTexture(this.snow); U.tMask.value = maskTexture(city); status('Raising the skyline'); await breathe()
    makeBuildings(scene, data.blds); await breathe(); await Promise.race([document.fonts?.load('800 40px Overpass').catch(() => {}), new Promise(r => setTimeout(r, 2000))]); status('Switching on the lights'); await breathe()
    const lights = new LightMap(); this.props = makeProps(scene, city, lights, q); U.tLight.value = lights.texture(); this.ground = new Ground(scene, q); this.sky = new Sky(scene, q); this.traffic = new Traffic(scene, city); this.puffs = new Puffs(scene, 500); this.room = new Room(scene)
    this.truck = vehicle('plow', '#e8622c', 7.4); scene.add(this.truck); this.tp = { x: 0, z: 0, yaw: 0, speed: 0 }
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: [0, 2, 4][q] }); this.composer = new EffectComposer(r, rt); this.composer.addPass(new RenderPass(scene, this.camera)); const b = this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .3, .6, 1); b.enabled = q > 0; if (q < 2) { const f = b.setSize.bind(b); b.setSize = (w, h) => f(w / 2, h / 2) } this.composer.addPass(b); this.composer.addPass(new OutputPass())
    addEventListener('resize', () => this.size()); this.size(); this.setView(this.view); this.ready = true
  }
  size() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio, [1, 1.15, 1.6][this.quality]); this.renderer.setPixelRatio(d); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(d); this.composer.setSize(w, h); this.camera.aspect = w / h; this.px = h * d / (2 * Math.tan(this.camera.fov * Math.PI / 360)); this.props.glowU.px.value = this.px; this.puffs.u.px.value = this.px; if (this.ready) this.aim(); this.drawn = 0 }
  setView(k) { this.view = VIEWS[k] ? k : 'avenue'; const v = VIEWS[this.view], ride = !v.at; this.room.g.visible = !ride; if (!ride) this.room.place(...v.at); this.cam = null; this.aim(); this.drawn = 0; this.onLayout?.() }
  // Where the room camera wants to be: behind your stool, or following you around. It goes further left, where the timer card is.
  want() { const w = this.walker, slim = this.camera.aspect < .8, hold = (x, l) => clamp(x, -l, l); return w?.up ? [hold(w.x * (slim ? 1 : w.x < 0 ? .8 : .62), slim ? 3.5 : w.x < 0 ? 2.9 : 2), 2.25, clamp(w.z + 4.6, 3.6, 5.9), -.17] : [hold(SEATS[w?.seat || 0] * .9, slim ? 3.5 : w?.seat && SEATS[w.seat] < 0 ? 3.4 : 1.9), EYE[1], EYE[2], 0] }
  look() { const v = VIEWS[this.view], [x, y, z, yaw] = v.at, [ex, ey, ez, tilt] = this.eye, s = Math.sin(yaw), k = Math.cos(yaw), c = this.camera; c.position.set(x + k * ex + s * ez, y + ey, z - s * ex + k * ez); c.rotation.set(v.tilt + tilt, yaw, 0, 'YXZ'); this.sky.fu.inside.value = ez - FRONT + .1 - tilt * 2.4 }
  aim() {
    const c = this.camera, v = VIEWS[this.view]; c.fov = v.at ? c.aspect < .8 ? 58 : 48 : 55
    if (v.at) { const [x, , z, yaw] = v.at, s = Math.sin(yaw), k = Math.cos(yaw); this.eye = this.want(); this.look(); this.focus = { x: x - s * 46, z: z - k * 46 } } else this.sky.fu.inside.value = 0
    // On a phone the timer fills the lower half, so the picture slides up to keep the desk in sight.
    if (innerWidth <= 800 && c.aspect < 1) c.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .2, innerWidth, innerHeight); else c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld(true)
  }
  // Where the heads are on screen, for the name tags.
  head(id) { const s = this.room.spots.get(id); if (!s || !VIEWS[this.view].at) return null; const p = s.clone().applyMatrix4(this.room.g.matrixWorld).project(this.camera); return p.z > 1 ? null : [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight] }
  // What a tap on the picture lands on: the cat, a person or stool, or a place on the floor.
  pick(px, py) {
    if (!this.ready || !VIEWS[this.view].at) return null; const c = this.camera, inv = this.room.g.matrixWorld.clone().invert(), o = c.position.clone().applyMatrix4(inv), d = new THREE.Vector3(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2, .5).unproject(c).applyMatrix4(inv).sub(o).normalize(), at = new THREE.Vector3(); let best = null, bd = 99
    const ball = (x, y, z, r, hit) => { at.set(x, y, z).sub(o); const t = at.dot(d); if (t > 0 && t < bd && at.addScaledVector(d, -t).length() < r) { best = hit; bd = t } }
    ball(CAT[0], .3, CAT[1], .42, { cat: true }); SEATS.forEach((x, seat) => { for (const [y, r] of [[.62, .3], [1.05, .3], [1.5, .24]]) ball(x, y, -1.62, r, { seat }) }); for (const [id, f] of this.room.folk) if (!f.me && f.x !== null) for (const y of [.5, 1, 1.5]) ball(f.x, y, f.z, .28, { id, x: f.x, z: f.z })
    if (!best && d.y < -.02) { const t = -o.y / d.y, x = o.x + d.x * t, z = o.z + d.z * t; if (z > -1.9 && Math.abs(x) < 4.6) best = { x, z } } return best
  }
  get moving() { return this.ready && (this.walker?.up || this.room.folk.size > 0 || (VIEWS[this.view].at && this.want().some((v, i) => Math.abs(v - this.eye[i]) > .01))) }
  people(list) { this.list = list; if (this.ready) this.room.people(list) }
  // Everything already cleared appears at once; one new minute is driven for real.
  progress(n) {
    n = Math.min(n, this.route.length); const jump = n - this.open !== 1 || !this.shown || this.o.still; for (let i = this.open; i < (jump ? n : n - 1); i++) { this.snow.open(this.route[i].s, 6); this.route[i].s.open = true } this.open = n; const at = this.route[Math.max(0, n - 1)], e = n ? .5 : -.5, L = at.s.l
    const goal = { x: at.s.x + at.s.dx * L * e * at.dir, z: at.s.z + at.s.dz * L * e * at.dir, yaw: Math.atan2(-at.s.dx * at.dir, -at.s.dz * at.dir), seg: jump ? null : at.s }; this.goal = goal
    if (jump || Math.hypot(goal.x - this.tp.x, goal.z - this.tp.z) > 40) { const b = jump ? 0 : L; Object.assign(this.tp, { x: goal.x + Math.sin(goal.yaw) * b, z: goal.z + Math.cos(goal.yaw) * b, yaw: goal.yaw }) } this.shown = true; this.drawn = 0
  }
  drive(dt, t) {
    const p = this.tp, g = this.goal; if (!g) return; const d = Math.hypot(g.x - p.x, g.z - p.z), want = d > .05 ? Math.min(2.2, d * .7 + .12) : 0; p.speed += (want - p.speed) * Math.min(1, dt * 1.5); if (d <= .05) p.speed = 0
    if (d > .05) { const m = Math.min(d, p.speed * dt), ox = p.x, oz = p.z; p.x += (g.x - p.x) / d * m; p.z += (g.z - p.z) / d * m; p.yaw += angle(g.yaw - p.yaw) * Math.min(1, dt * 1.4); const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), n = 3.9; if (m > .001) this.snow.plow(ox + fx * n, oz + fz * n, p.x + fx * n, p.z + fz * n, p.yaw, 7.4)
      for (let i = 0; i < 4; i++) if (Math.random() < p.speed * dt * 9) { const o = (.2 + Math.random() * .8) * 3.7; this.puffs.add(p.x + fx * 4.2 - fz * o, .3 + Math.random() * .5, p.z + fz * 4.2 + fx * o, -fz * (1 + Math.random() * 3), 1 + Math.random() * 2, fx * (1 + Math.random() * 3), .3 + Math.random() * .4, .8) }
    } else if (g.seg) { this.snow.open(g.seg, 6); g.seg.open = true; g.seg = null }
    this.truck.position.set(p.x, 0, p.z); this.truck.rotation.y = p.yaw; animateVehicle(this.truck, dt, { speed: p.speed, steer: 0, blade: true }, t)
  }
  frame(now) {
    if (!this.ready || this.pause) return; const o = this.o, gap = o.still && !this.moving ? (now - this.drawn > 20e3 ? 0 : 1e9) : 1000 / 31; if (this.drawn && now - this.drawn < gap) return
    const dt = clamp((now - this.last) / 1000, .001, .1), t = Date.now() / 1000; this.last = now; this.drawn = now; U.uTime.value = t % 3600
    const want = TIMES[o.time]?.[1] ?? nyTime(); if (this.time === null || o.still) this.time = want; else { let d = want - this.time; if (d > .5) d--; if (d < -.5) d++; this.time = (this.time + clamp(d, -dt * .12, dt * .12) + 1) % 1 }
    const wx = WEATHER[o.weather]?.[1] || WEATHER.light[1]; for (const k of ['fall', 'storm']) this.wx[k] += (wx[k] - this.wx[k]) * (o.still ? 1 : Math.min(1, dt * .8)); this.wx.name = ''
    this.drive(dt, t); const c = this.camera; if (VIEWS[this.view].at) { this.onStep?.(dt); const w = this.want(), k = 1 - Math.exp(-dt * 4); this.eye = this.eye.map((v, i) => v + (w[i] - v) * k); this.look(); this.room.walkers(dt, t, o.calm) } else { const p = this.tp, a = p.yaw + (o.calm ? .2 : .1 + Math.sin(t * .05) * .28), d = 15, W = new THREE.Vector3(p.x + Math.sin(a) * d, 5.2, p.z + Math.cos(a) * d); for (let i = 0; i < 12 && this.city.wall(W.x, W.z) < .8; i++) { W.x += (p.x - W.x) * .12; W.z += (p.z - W.z) * .12 } this.cam ? this.cam.lerp(W, Math.min(1, dt * 1.2)) : this.cam = W; c.position.copy(this.cam); c.lookAt(p.x - Math.sin(p.yaw) * 9, 3.6, p.z - Math.cos(p.yaw) * 9); this.focus = p }
    const f = this.focus, block = [[this.tp.x, this.tp.z]]; block.x = f.x; block.z = f.z; this.traffic.update(t, dt, .34, block, this.snow); this.traffic.tracks(f.x, f.z, this.snow, dt); this.props.walk(t, this.snow, f.x, f.z); this.props.setSignals(avenueGreen(t), amber(t)); if (this.props.star) this.props.star.rotation.y = t * .5
    this.snow.upload(this.renderer, this.tSnow); this.sky.update(dt, this.time * DAY, c, f, this.px, this.wx); setBeams(this.sky.night, this.wx.fall); this.ground.follow(f.x, f.z); this.puffs.u.col.value.copy(this.sky.fill.color).lerp(this.sky.sun.color, .3); this.puffs.update(dt); this.room.update(dt, t, this.sky, o.still || o.calm)
    if (this.frames % 20 === 0) cull(c.position.x, c.position.z); if (o.still || this.frames++ % [9, 8, 4][this.quality] === 0) this.renderer.shadowMap.needsUpdate = true; this.composer.render(dt)
  }
}
export const nyClock = () => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }).format(new Date())
export { COLORS }
