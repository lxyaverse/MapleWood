// The city seen from a warm room, and you out there, clearing one stretch of street for every focused minute.
import * as THREE from 'three'
import { Post, drawOrder } from './post.js'
import { Tuner, breathe, gap } from './pace.js'
import { COLORS, DAY, angle, clamp, lerp } from './config.js'
import { City } from './city.js'
import { again, loadWorld, signFont } from './world.js'
import { SnowGrid } from './snow.js'
import { Ground, LightMap, U, maskTexture, noiseTexture, shadeAll, snowTexture, survive } from './materials.js'
import { makeBuildings } from './buildings.js'
import { cull, drawSheets, makeProps } from './props.js'
import { Sky } from './sky.js'
import { Traffic, amber, avenueGreen } from './traffic.js'
import { Actor, Puffs } from './actors.js'
import { EYE, FRONT, Room } from './room.js'
import { CAT, SEATS } from './walk.js'

// Where the room hangs: x, height, z, direction, how far the view tilts down.
export const VIEWS = {
  avenue: { name: 'Sixth Avenue', what: 'Four floors up, looking north', at: [-11, 11, 262, 0], tilt: -.035 },
  park: { name: 'Bryant Park', what: 'Among the lit trees', at: [62, 2.4, 446, 0], tilt: .02 },
  tree: { name: 'Rockefeller Center', what: 'The big tree and the rink', at: [236, 5.5, -264, Math.PI / 2], tilt: 0 },
  square: { name: 'Times Square', what: 'Above the lights and the cabs', at: [-272, 13, 168, 0], tilt: -.02 },
  walk: { name: 'Walk along', what: 'Out in the snow, clearing the street' },
}
export const TIMES = { dusk: ['Dusk', .125], night: ['Night', .44], morning: ['Morning', .87], golden: ['Golden hour', .985], live: ['New York now', null] }
export const WEATHER = { clear: ['Clear', { fall: .08, storm: 0 }], light: ['Light snow', { fall: .8, storm: 0 }], heavy: ['Heavy snow', { fall: 1.7, storm: .22 }], storm: ['Blizzard', { fall: 2.4, storm: .75 }] }
const NY = [[0, .5], [5.5, .66], [7, .76], [9.5, .86], [14, .94], [16, 1], [17, 1.13], [18.2, 1.24], [20, 1.34], [24, 1.5]]
const nyHour = () => { const [h, m] = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':').map(Number); return h + m / 60 }
const nyTime = () => { const h = nyHour(); let i = 0; while (NY[i + 1][0] <= h && i < NY.length - 2) i++; return lerp(NY[i][1], NY[i + 1][1], (h - NY[i][0]) / (NY[i + 1][0] - NY[i][0])) % 1 }

// One long walk through every street: up Sixth Avenue first, then always on to the nearest end left.
export function route(city) {
  const by = new Map(); for (const s of city.segs) (by.get(s.s) || by.set(s.s, []).get(s.s)).push(s); for (const l of by.values()) l.sort((a, b) => a.a - b.a)
  const out = [], add = (l, back) => { for (const s of back ? [...l].reverse() : l) out.push({ s, dir: back ? -1 : 1 }) }, six = [...by.keys()].find(s => s.n === '6th Avenue'), up = by.get(six), i = up.findIndex(s => s.z > 236); by.delete(six); add(up.slice(0, i), true); add(up.slice(i), false)
  while (by.size) { const p = out.at(-1).s; let best = null; for (const [k, l] of by) for (const back of [false, true]) { const e = back ? l.at(-1) : l[0], d = Math.hypot(e.x - p.x, e.z - p.z); if (!best || d < best.d) best = { d, k, l, back } } by.delete(best.k); add(best.l, best.back) }
  return out
}

export class Scene {
  constructor(canvas, opts) { this.canvas = canvas; this.o = opts; this.view = opts.view; this.last = 0; this.frames = 0; this.drawn = 0; this.time = null; this.open = 0; this.list = []; this.wx = { ...WEATHER.light[1] }; this.pause = false; this.tuner = new Tuner(30) }
  async boot(status) {
    const q = this.quality = this.o.quality; status('Loading the city'); const world = await loadWorld(n => status(`Loading the city, ${Math.min(100, Math.round(n / 4376))}%`)), data = world.d, sheets = signFont().then(() => drawSheets(data)); status('Raising the skyline'); await breathe()
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'low-power' }); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.02; r.shadowMap.enabled = q > 0; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.setOpaqueSort(drawOrder)
    const scene = this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(44, 1, .3, 1800); makeBuildings(scene, data.blds); await breathe(); this.room = new Room(scene); status('Laying out the streets'); await breathe()
    // All that does not depend on the map is made ready while the workers are still busy with it.
    this.ground = new Ground(scene, q); this.sky = new Sky(scene, q); this.puffs = new Puffs(scene, 500); this.me = new Actor(scene, '', this.list.find(p => p.me)?.color || 0, false); this.tp = { x: 0, z: 0, yaw: 0, speed: 0 }
    this.post = new Post(r, scene, this.camera, { samples: [0, 2, 4][q], strength: .3, radius: .6, fine: q > 1, glow: q > 0 }); addEventListener('resize', () => this.size()); this.size(); await this.post.warm()
    const baked = await world.baked, city = this.city = new City(data, baked); this.snow = new SnowGrid(city, baked.H); this.route = route(city); U.tNoise.value = noiseTexture(baked.noise); U.tSnow.value = this.tSnow = snowTexture(this.snow); U.tMask.value = maskTexture(city); survive(r, again); const signs = await sheets; status('Switching on the lights'); await breathe()
    const lights = new LightMap(); this.props = makeProps(scene, city, lights, q, signs); U.tLight.value = lights.texture(); await breathe(); this.traffic = new Traffic(scene, city); shadeAll(scene)
    this.size(); this.setView(this.view); await breathe(); await this.post.warm(); this.ready = true
  }
  size() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio, [1, 1.15, 1.6][this.quality]) * this.tuner.scale; this.renderer.setPixelRatio(d); this.renderer.setSize(w, h, false); this.post.setPixelRatio(d); this.post.setSize(w, h); this.camera.aspect = w / h; this.px = h * d / (2 * Math.tan(this.camera.fov * Math.PI / 360)); if (this.props) this.props.glowU.px.value = this.px; this.puffs.u.px.value = this.px; if (this.ready) this.aim(); this.drawn = 0 }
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
  people(list) { this.list = list; this.me?.setLook('', list.find(p => p.me)?.color || 0); if (this.ready) this.room.people(list) }
  // Everything already cleared appears at once; one new minute is walked for real.
  progress(n) {
    n = Math.min(n, this.route.length); const jump = n - this.open !== 1 || !this.shown || this.o.still; for (let i = this.open; i < (jump ? n : n - 1); i++) { this.snow.open(this.route[i].s, 6); this.route[i].s.open = true } this.open = n; const at = this.route[Math.max(0, n - 1)], e = n ? .5 : -.5, L = at.s.l
    const goal = { x: at.s.x + at.s.dx * L * e * at.dir, z: at.s.z + at.s.dz * L * e * at.dir, yaw: Math.atan2(-at.s.dx * at.dir, -at.s.dz * at.dir), seg: jump ? null : at.s }; this.goal = goal
    if (jump || Math.hypot(goal.x - this.tp.x, goal.z - this.tp.z) > 40) { const b = jump ? 0 : L; Object.assign(this.tp, { x: goal.x + Math.sin(goal.yaw) * b, z: goal.z + Math.cos(goal.yaw) * b, yaw: goal.yaw }) } this.shown = true; this.drawn = 0
  }
  drive(dt, t) {
    const p = this.tp, g = this.goal; if (!g) return; const d = Math.hypot(g.x - p.x, g.z - p.z), want = d > .05 ? Math.min(1.5, d * .7 + .12) : 0; p.speed += (want - p.speed) * Math.min(1, dt * 1.5); if (d <= .05) p.speed = 0
    if (d > .05) { const m = Math.min(d, p.speed * dt), ox = p.x, oz = p.z; p.x += (g.x - p.x) / d * m; p.z += (g.z - p.z) / d * m; p.yaw += angle(g.yaw - p.yaw) * Math.min(1, dt * 1.4); const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), n = .9; if (m > .001) this.snow.sweep(ox + fx * n, oz + fz * n, p.x + fx * n, p.z + fz * n, p.yaw, 7.4)
      for (let i = 0; i < 4; i++) if (Math.random() < p.speed * dt * 9) { const o = (Math.random() * 2 - 1) * 3.4; this.puffs.add(p.x + fx * 1.2 - fz * o, .2 + Math.random() * .4, p.z + fz * 1.2 + fx * o, -fz * Math.sign(o) * (.5 + Math.random() * 2), 1 + Math.random() * 2, fx * Math.sign(o) * (.5 + Math.random() * 2), .3 + Math.random() * .4, .8) }
    } else if (g.seg) { this.snow.open(g.seg, 6); g.seg.open = true; g.seg = null }
    const near = Math.hypot(p.x - this.focus.x, p.z - this.focus.z) < 200; this.me.root.visible = near; if (near) this.me.update(dt, { x: p.x, y: this.snow.ground(p.x, p.z), z: p.z, yaw: p.yaw, speed: p.speed, shovel: p.speed > .05 }, t)
  }
  frame(now) {
    if (!this.ready || this.pause) return; const o = this.o, wait = o.still && !this.moving ? (now - this.drawn > 20e3 ? 0 : 1e9) : gap({ busy: this.moving || !this.o.rest, ...this.o.rest?.() }); if (this.drawn && now - this.drawn < wait) return
    if (!o.still && this.drawn && this.tuner.feed(Math.min(now - this.last, 1e3) * 32.3 / wait)) { if (this.tuner.scale < .7) this.post.enabled = false; this.size() }
    const dt = clamp((now - this.last) / 1000, .001, .1), t = Date.now() / 1000; this.last = now; this.drawn = now; U.uTime.value = t % 3600
    const want = TIMES[o.time]?.[1] ?? nyTime(); if (this.time === null || o.still) this.time = want; else { let d = want - this.time; if (d > .5) d--; if (d < -.5) d++; this.time = (this.time + clamp(d, -dt * .12, dt * .12) + 1) % 1 }
    const wx = WEATHER[o.weather]?.[1] || WEATHER.light[1]; for (const k of ['fall', 'storm']) this.wx[k] += (wx[k] - this.wx[k]) * (o.still ? 1 : Math.min(1, dt * .8)); this.wx.name = ''
    this.drive(dt, t); const c = this.camera; if (VIEWS[this.view].at) { this.onStep?.(dt); const w = this.want(), k = 1 - Math.exp(-dt * 4); this.eye = this.eye.map((v, i) => v + (w[i] - v) * k); this.look(); this.room.walkers(dt, t, o.calm) } else { const p = this.tp, a = p.yaw + (o.calm ? .2 : .1 + Math.sin(t * .05) * .28), d = 7.5, W = new THREE.Vector3(p.x + Math.sin(a) * d, 3, p.z + Math.cos(a) * d); for (let i = 0; i < 12 && this.city.wall(W.x, W.z) < .8; i++) { W.x += (p.x - W.x) * .12; W.z += (p.z - W.z) * .12 } this.cam ? this.cam.lerp(W, Math.min(1, dt * 1.2)) : this.cam = W; c.position.copy(this.cam); c.lookAt(p.x - Math.sin(p.yaw) * 5, 2.1, p.z - Math.cos(p.yaw) * 5); this.focus = p }
    cull(c); const f = this.focus, block = [[this.tp.x, this.tp.z]]; if (!VIEWS[this.view].at && this.cam) block.push([this.cam.x, this.cam.z]); // Cars wait behind the camera, not under it.
    block.x = f.x; block.z = f.z; this.traffic.update(t, dt, .34, block, this.snow); this.traffic.tracks(f.x, f.z, this.snow, dt); this.props.walk(t, this.snow, f.x, f.z); this.props.setSignals(avenueGreen(t), amber(t)); if (this.props.star) this.props.star.rotation.y = t * .5
    this.snow.upload(this.renderer, this.tSnow); this.sky.update(dt, this.time * DAY, c, f, this.px, this.wx); this.ground.follow(f.x, f.z); this.puffs.u.col.value.copy(this.sky.fill.color).lerp(this.sky.sun.color, .3); this.puffs.update(dt); this.room.update(dt, t, this.sky, o.still || o.calm)
    if (o.still || this.frames++ % [9, 8, 4][this.quality] === 0) this.renderer.shadowMap.needsUpdate = true; this.post.render()
  }
}
export const nyClock = () => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }).format(new Date())
export { COLORS }
