import * as THREE from 'three'
import { EffectComposer } from '../vendor/addons/postprocessing/EffectComposer.js'
import { RenderPass } from '../vendor/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from '../vendor/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from '../vendor/addons/postprocessing/OutputPass.js'
import { COLORS, DAY, K, SONG, TYPES, UNIT, UPGRADES, VEHICLES, angle, clamp, hash, lerp } from './config.js'
import { City, loadCity } from './city.js'
import { SnowGrid } from './snow.js'
import { Ground, LightMap, U, maskTexture, noiseTexture, snowTexture } from './materials.js'
import { makeBuildings } from './buildings.js'
import { cull, makeProps, put } from './props.js'
import { Sky } from './sky.js'
import { Car, tracks } from './drive.js'
import { Traffic, amber, avenueGreen } from './traffic.js'
import { Actor, Puffs, Track, setBeams } from './actors.js'
import { snowman } from './shapes.js'
import { dress } from './materials.js'
import { Net } from './net.js'
import { Jobs } from './jobs.js'
import { Audio } from './audio.js'
import { $, Hud, MiniMap, SnowCap } from './hud.js'

const KEY = 'snowday.v1', store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)) } catch { } } }
const saved = store.get(), save = { name: '', color: Math.random() * 7 | 0, cash: 0, area: 0, hits: 0, jobs: 0, sled: false, quality: null, ...saved, up: { blade: 0, engine: 0, tires: 0, ...saved.up } }
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer: coarse)').matches
// Laptops with built-in graphics start on Medium; a separate graphics card gets High.
const gpu = (() => { try { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'), n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; g.getExtension('WEBGL_lose_context')?.loseContext(); return n } catch { return '' } })()
const quality = save.quality ?? (coarse || /SwiftShader|llvmpipe|Basic Render/i.test(gpu) ? 0 : /NVIDIA|GeForce|RTX|Radeon (RX|Pro)|Arc|Apple M/i.test(gpu) ? 2 : 1)
const num = (v, lo, hi, d = 0) => typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : d, str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n) : ''
const r2 = (v) => Math.round(v * 100) / 100

// ---- Start screen --------------------------------------------------------------------------------------------
const cap = new SnowCap($('card'), { max: 38, grow: 1.6, seed: 2, live: true }); let playing = false, last = performance.now()
COLORS.forEach((c, i) => { const l = document.createElement('label'), r = document.createElement('input'), s = document.createElement('i'); r.type = 'radio'; r.name = 'color'; r.value = i; r.id = 'color-' + i; r.checked = i === save.color; r.setAttribute('aria-label', ['Coral', 'Teal', 'Gold', 'Violet', 'Rose', 'Blue', 'Green', 'Cream'][i]); s.style.background = c; l.append(r, s); $('colors').append(l) })
$('name').value = save.name; $('code').value = str(new URLSearchParams(location.search).get('city') || save.code || '', 24)
const status = (t) => { $('load').textContent = t }, breathe = () => new Promise(r => setTimeout(r, 30))
$('card').addEventListener('submit', (e) => { e.preventDefault(); if (game) begin(e.submitter?.value || 'plow') })

// ---- World ---------------------------------------------------------------------------------------------------
let game = null, renderer, composer, bloom, scene, camera, city, snow, ground, sky, props, traffic, puffs, tSnow, hud, map, jobs, net = new Net(), audio = new Audio(), balls, menMesh, marks, beacon
const me = { type: 'foot', x: 0, z: 0, y: 0, yaw: 0, speed: 0, car: null, parked: null, chill: 0, frozen: 0, seq: 0, ride: null, vx: 0, vz: 0, hop: 0, vy: 0 }
const input = { keys: new Set(), look: 0, mx: 0, my: 0, stick: [0, 0], aim: 0, shovel: false }, cam = { yaw: 0, pitch: .24, off: 0, idle: 9, pos: new THREE.Vector3(), at: new THREE.Vector3(), shake: 0, near: 1 }
const people = new Map(), shots = [], men = []; let born = Date.now(), segAt = 0, openPct = 0, sendAt = 0, playersAt = 0, slowAt = 0, throwSeq = 0, throws = [], chatSeq = 0, hitSeq = 0, whereAt = 0, stepAt = 0, near = null, scale = 1

async function boot() {
  status('Loading the city'); const data = await loadCity(n => status(`Loading the city, ${Math.round(n / 1024)} KB`)); status('Laying out the streets'); await breathe()
  city = new City(data); await breathe(); status('Letting it snow'); await breathe(); snow = new SnowGrid(city)
  // The city's own plows have been down two avenues before you arrive.
  for (const s of city.segs) if (/^(6th|5th)/.test(s.s.n)) snow.open(s, 7); for (const s of city.segs) city.measure(s, snow.H)
  renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = quality > 0; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(62, 1, .3, 1800)
  U.tNoise.value = noiseTexture(); U.tSnow.value = tSnow = snowTexture(snow); U.tMask.value = maskTexture(city); status('Raising the skyline'); await breathe()
  makeBuildings(scene, data.blds); await breathe(); await Promise.race([document.fonts?.load('800 40px Overpass').catch(() => {}), new Promise(r => setTimeout(r, 2500))]); status('Switching on the lights'); await breathe()
  const light = new LightMap(); props = makeProps(scene, city, light, quality); U.tLight.value = light.texture(); ground = new Ground(scene, quality); sky = new Sky(scene, quality); traffic = new Traffic(scene, city); puffs = new Puffs(scene)
  balls = new THREE.InstancedMesh(new THREE.SphereGeometry(.13, 10, 8), new THREE.MeshStandardMaterial({ color: '#fff', roughness: .9, emissive: '#8899aa', emissiveIntensity: .25 }), 64); balls.count = 0; balls.frustumCulled = false; scene.add(balls)
  menMesh = new THREE.InstancedMesh(snowman(), dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), { cap: .3 }), 80); menMesh.count = 0; menMesh.frustumCulled = false; menMesh.castShadow = true; scene.add(menMesh)
  const chev = new THREE.ConeGeometry(.75, 1.3, 4); chev.rotateX(Math.PI); marks = new THREE.InstancedMesh(chev, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, .55, .3) }), 40); marks.count = 0; marks.frustumCulled = false; scene.add(marks)
  beacon = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 60, 28, 1, true).translate(0, 30, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, near: { value: 1 } }, vertexShader: 'varying float y; void main(){ y = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float y; uniform float uTime, near; void main(){ float a = pow(1. - y, 3.) * .5 + smoothstep(.1, .0, abs(fract(y * 9. - uTime * .5) - .5)) * .12 * (1. - y); gl_FragColor = vec4(vec3(1., .78, .2) * a * near, 1.); }' })); beacon.visible = false; scene.add(beacon)
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: [0, 2, 4][quality] }); composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera)); bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .55, 1.0); bloom.enabled = quality > 0; if (quality < 2) { const f = bloom.setSize.bind(bloom); bloom.setSize = (w, h) => f(w / 2, h / 2) } composer.addPass(bloom); composer.addPass(new OutputPass())
  map = new MiniMap(city); jobs = new Jobs(city); game = { save, buy, summon, net, me, city, snow, jobs, get people() { return people }, traffic, props, cam, input, renderer, scene, camera, shots, clock, begin, stats, bloom, composer, begin2: enter, set born(v) { born = v }, sky, frame }; window.__game = game; hud = new Hud(game)
  addEventListener('resize', size); size(); wire(); net.onjoin = join; net.onleave = leave; net.onstatus = () => { playersAt = 0 }
  status('Compiling the winter'); await breathe(); frame(performance.now(), true); for (const b of document.querySelectorAll('#go button')) b.disabled = false; status(coarse ? 'Ready when you are.' : 'Ready when you are. Brush the snow off this panel if you like.'); requestAnimationFrame(loop)
}
function size() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio, [1, 1.1, 1.6][quality]) * scale; renderer.setPixelRatio(d); renderer.setSize(w, h, false); composer.setPixelRatio(d); composer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); const f = h * d / (2 * Math.tan(camera.fov * Math.PI / 360)); props.glowU.px.value = f; puffs.u.px.value = f; sky.px = f }
const clock = () => (Date.now() - born) / 1000, dayTime = () => clock() + DAY * .955

// ---- Joining and leaving -------------------------------------------------------------------------------------
function begin(as) {
  if (playing) return; save.name = str($('name').value, 16) || 'Snow driver'; save.color = Number(document.querySelector('[name=color]:checked')?.value ?? 0); const code = str($('code').value, 24).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'midtown'; save.code = code; store.set(save)
  born = Date.now(); playing = true; document.body.classList.remove('menu'); audio.start(); $('view').focus()
  const s = city.streets.find(q => q.n === '6th Avenue'), z = 118 - (Math.random() * 6 | 0) * 9; me.x = city.at(s, z)[0] + (Math.random() - .5) * 9; me.z = z; me.yaw = 0; cam.yaw = 0; me.actor = new Actor(scene, save.name, save.color, false)
  if (as === 'foot') { me.x += 8; me.parked = { type: 'plow', x: me.x - 4, z: me.z - 7, yaw: 0 } } else enter(as, me.x, me.z, 0)
  cam.pos.copy(camera.position); hud.big('Snow day', as === 'plow' ? 'Drop the blade and drive' : as === 'cab' ? 'Stick to the open streets' : 'Hold the mouse button to throw'); jobs.wait = 3.2
  net.set({ n: save.name, c: save.color, t0: born }); net.connect(code).then(() => { const m = net.memo; if (m && !net.peers.size) { adoptClock(m.t0); adoptSegs(m.sg) } })
}
function adoptClock(t0) { if (typeof t0 === 'number' && t0 < born && t0 > Date.now() - 12 * 36e5) { born = t0; net.set({ t0: born }) } }
function join(p) { const s = p.s; if (people.has(p.id)) return; const a = { id: p.id, track: new Track(), actor: new Actor(scene, str(s.n, 16) || 'Guest', num(s.c, 0, 7) | 0, true), s: null, seen: { b: -1, m: -1, hb: -1 }, at: performance.now(), first: true, prev: null, parked: null }; people.set(p.id, a); if (playing) { hud.say('joined the city', str(s.n, 16) || 'Someone', a.actor.color); playersAt = 0 } }
function leave(p) { const a = people.get(p.id); if (!a) return; hud?.say('left', a.actor.name, a.actor.color); a.actor.remove(); if (a.parked) scene.remove(a.parked.g); people.delete(p.id); if (me.ride === p.id) hopOff(); playersAt = 0 }
const packSegs = () => { const b = new Uint8Array(Math.ceil(city.segs.length / 8)); for (const s of city.segs) if (s.open && !s.adopted) b[s.i >> 3] |= 1 << (s.i & 7); return btoa(String.fromCharCode(...b)) }
function adoptSegs(t) { if (typeof t !== 'string' || t.length > 600) return; let b; try { b = atob(t) } catch { return } const now = clock(); for (const s of city.segs) if (b.charCodeAt(s.i >> 3) >> (s.i & 7) & 1 && !s.open && s.frac < .3 && now - (s.adoptAt ?? -1e3) > 240) { s.adoptAt = now; s.adopted = 1; snow.open(s, 13); city.measure(s, snow.H); map.seg(s) } }

// ---- Getting around ------------------------------------------------------------------------------------------
const ups = () => ({ engine: UPGRADES.engine.val[save.up.engine], tires: UPGRADES.tires.val[save.up.tires], blade: UPGRADES.blade.val[save.up.blade] })
function enter(type, x, z, yaw) { me.car = new Car(type, x, z, yaw); me.car.width = ups().blade; me.car.y = me.y; me.type = type; me.x = x; me.z = z; me.yaw = yaw; me.parked = null; me.ride = null; cam.off = 0; cam.yaw = yaw; cam.pitch = .2 }
function hopOff() { const c = me.car; me.ride = null; if (c) { me.parked = { type: c.type, x: c.x, z: c.z, yaw: c.yaw }; const p = { x: c.x - Math.cos(c.yaw) * 2.4, z: c.z + Math.sin(c.yaw) * 2.4 }; city.resolve(p, .4); me.x = p.x; me.z = p.z } else { const p = { x: me.x - Math.cos(me.yaw) * 2, z: me.z + Math.sin(me.yaw) * 2 }; city.resolve(p, .4); me.x = p.x; me.z = p.z } me.car = null; me.type = 'foot'; me.speed = me.vx = me.vz = 0 }
function use() { if (me.frozen) return; if (me.type !== 'foot') { if (Math.abs(me.speed) < 9 || me.type === 'ride') hopOff(); else hud.say('Slow down to get out.'); return } if (near?.own) { const p = me.parked; enter(p.type, p.x, p.z, p.yaw); audio.thud(4) } else if (near?.id) { me.ride = near.id; me.hostYaw = undefined; me.type = 'ride'; audio.thud(3) } }
function summon(type) { const v = VEHICLES[type]; if (v.price && !save.sled) { if (save.cash < v.price) return; save.cash -= v.price; save.sled = true; audio.cash() } const w = city.where(me.x, me.z).street, at = city.at(w, clamp(w.ax ? me.z : me.x, -480, 480)); enter(type, at[0], at[1], w.ax ? (w.d > 0 ? Math.PI : 0) : (w.d > 0 ? -Math.PI / 2 : Math.PI / 2)); if (jobs.job && jobs.job.stage !== 1) jobs.next(me); store.set(save); $('d-garage').close() }
function buy(k) { const l = save.up[k], c = UPGRADES[k].cost[l]; if (c === undefined || save.cash < c) return; save.cash -= c; save.up[k]++; if (me.car) me.car.width = ups().blade; audio.cash(); store.set(save); hud.shop() }
function earn(n) { save.cash += n }

function control(dt) {
  const k = input.keys, on = (...c) => c.some(x => k.has(x)); let f = (on('KeyW', 'ArrowUp') ? 1 : 0) - (on('KeyS', 'ArrowDown') ? 1 : 0) - input.stick[1], s = (on('KeyA', 'ArrowLeft') ? 1 : 0) - (on('KeyD', 'ArrowRight') ? 1 : 0) - input.stick[0]; f = clamp(f, -1, 1); s = clamp(s, -1, 1)
  if (me.frozen > 0) { me.frozen -= dt; if (me.frozen <= 0) { me.frozen = 0; me.chill = 0; puffs.burst(me.x, me.y + 1, me.z, 40, 5, .5); audio.splat(.5) } f = s = 0 } else me.chill = Math.max(0, me.chill - dt * .16)
  let bump = 0
  if (me.car) {
    const c = me.car; c.step(dt, { throttle: f, steer: s, hand: c.type !== 'plow' && on('Space') }, city, snow, ups())
    const boxes = []; for (const t of traffic.cars) if (Math.abs(t.x - c.x) + Math.abs(t.z - c.z) < 14) for (const o of [-1.3, 0, 1.3]) boxes.push([t.x + t.dx * o, t.z + t.dz * o, .95]); for (const a of people.values()) { const q = a.s; if (q && a.id !== me.ride && VEHICLES[q.type]) { const l = VEHICLES[q.type]; for (const o of [-.6, .6]) boxes.push([q.x - Math.sin(q.yaw) * l.len * o, q.z - Math.cos(q.yaw) * l.len * o, l.r]) } if (a.parked) boxes.push([a.parked.x, a.parked.z, 1.5]) }
    const v = VEHICLES[c.type]; for (const o of [v.len * .62, -v.len * .62]) { const ox = -Math.sin(c.yaw) * o, oz = -Math.cos(c.yaw) * o; for (const b of boxes) { const dx = c.x + ox - b[0], dz = c.z + oz - b[1], d = Math.hypot(dx, dz), m = v.r + b[2]; if (d < m && d > .01) c.push(dx / d * (m - d), dz / d * (m - d), ox, oz) } }
    bump = c.bump; if (bump > 2.5) { audio.thud(bump); cam.shake = Math.min(1, bump / 14); puffs.burst(c.x - Math.sin(c.yaw) * v.len, 1, c.z - Math.cos(c.yaw) * v.len, 14, 4, .4) }
    me.x = c.x; me.z = c.z; me.y = c.y; me.yaw = c.yaw; me.speed = c.speed
    if (c.plowed > 0) { save.area += c.plowed; earn(c.plowed * .055) } spray(c, dt)
  } else if (me.type === 'ride') {
    const h = people.get(me.ride)?.s; if (!h || !VEHICLES[h.type]) hopOff(); else { if (me.hostYaw !== undefined) cam.yaw += clamp(angle(h.yaw - me.hostYaw), -.3, .3); me.hostYaw = h.yaw; seat(me, h) }
  } else {
    const run = on('ShiftLeft', 'ShiftRight') || Math.hypot(...input.stick) > .95 ? 1.7 : 1, d = snow.depth(me.x, me.z), v = 4.3 * run * (1 - clamp((d - 25) / 110, 0, .5)), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), l = Math.max(1, Math.hypot(f, s)); const tx = (-sy * f - cy * s) / l * v, tz = (-cy * f + sy * s) / l * v, q = Math.min(1, dt * 10); me.vx += (tx - me.vx) * q; me.vz += (tz - me.vz) * q; const p = { x: me.x + me.vx * dt, z: me.z + me.vz * dt }; city.resolve(p, .38)
    if (me.parked) { const w = VEHICLES[me.parked.type], dx = p.x - me.parked.x, dz = p.z - me.parked.z, m = Math.hypot(dx, dz), R = w.r + .5; if (m < R && m > .01) { p.x += dx / m * (R - m); p.z += dz / m * (R - m) } }
    for (const t of traffic.cars) { const dx = p.x - t.x, dz = p.z - t.z, a = dx * t.dx + dz * t.dz, b = dx * -t.dz + dz * t.dx; if (Math.abs(a) < 2.7 && Math.abs(b) < 1.35) { const e = (1.35 - Math.abs(b)) * Math.sign(b || 1); p.x += -t.dz * e; p.z += t.dx * e } }
    me.speed = Math.hypot(p.x - me.x, p.z - me.z) / Math.max(dt, .001); me.x = p.x; me.z = p.z; const gy = snow.ground(me.x, me.z) - Math.min(snow.depth(me.x, me.z) * UNIT * .5, .3); me.vy -= 15 * dt; me.hop = Math.max(0, me.hop + me.vy * dt); if (!me.hop) me.vy = 0; if (on('Space') && !me.hop) me.vy = 4.6; me.y += (gy + me.hop - me.y) * Math.min(1, dt * 18)
    const aim = input.aim > 0, want = aim ? cam.yaw : me.speed > .4 ? Math.atan2(-me.vx, -me.vz) : me.yaw; me.yaw += angle(want - me.yaw) * Math.min(1, dt * 12); me.shovel = input.shovel && !me.frozen
    stepAt -= me.speed * dt; if (stepAt < 0 && !me.hop) { stepAt = 1.15; me.foot = -(me.foot || 1); const x = me.x + Math.cos(me.yaw) * .13 * me.foot, z = me.z - Math.sin(me.yaw) * .13 * me.foot; snow.press(x, z, .16, .42); if (snow.depth(x, z) > 12) audio.step() }
    if (me.shovel && (me.dig = (me.dig || 0) - dt) < 0) { me.dig = .42; const a = snow.shovel(me.x, me.z, me.yaw); if (a > 0) { save.area += a; earn(a * .5); audio.pop(1700, 1, .2, .16); puffs.burst(me.x - Math.sin(me.yaw), .5, me.z - Math.cos(me.yaw), 10, 3, .28) } }
  }
  if (input.aim > 0) input.aim = Math.min(1, input.aim + dt * 1.5); return bump
}
const seat = (o, h) => { const t = { plow: [0, 2.05, 1.6], cab: [0, .78, .5], sled: [0, .14, .95] }[h.type], s = Math.sin(h.yaw), c = Math.cos(h.yaw); o.x = h.x + s * t[2]; o.z = h.z + c * t[2]; o.y = h.y + t[1]; o.yaw = o === me && input.aim ? cam.yaw : h.yaw; o.speed = h.speed || 0 }
function spray(c, dt) {
  const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), v = Math.abs(c.speed); if (c.type === 'plow' && c.blade && (c.load > 12)) { const n = Math.min(9, c.load * v * dt * .32 + Math.random()) | 0; for (let i = 0; i < n; i++) { const t = (Math.random() * .7 + .3) * c.width / 2, x = c.x + fx * 4.1 - fz * t, z = c.z + fz * 4.1 + fx * t; puffs.add(x, .3 + Math.random() * .6, z, -fz * (2 + Math.random() * 4.5) + fx * v * .5, 1.2 + Math.random() * 2.8, fx * (2 + Math.random() * 4.5) + fz * v * .5, .32 + Math.random() * .4, .7 + Math.random() * .4) } }
  else if (v > 4 && c.deep > 14 && Math.random() < v * dt * 3.4) for (const s of [-1, 1]) puffs.add(c.x - fx * 1.5 - fz * s * .8, .2, c.z - fz * 1.5 + fx * s * .8, -fx * 2, 1 + Math.random() * 2, -fz * 2, .3 + Math.random() * .3, .7)
}

// ---- Snowballs and snowmen -----------------------------------------------------------------------------------
function throwBall() {
  const p = input.aim; input.aim = 0; if (!p || me.frozen || me.car) return; const pw = 13 + p * 17, up = clamp(.17 - (cam.pitch - .2) * .9, -.5, 1), c = Math.cos(up); const b = [++throwSeq, r2(me.x + Math.cos(cam.yaw) * .3), r2(me.y + 1.55), r2(me.z - Math.sin(cam.yaw) * .3), r2(-Math.sin(cam.yaw) * c * pw), r2(Math.sin(up) * pw), r2(-Math.cos(cam.yaw) * c * pw)]
  throws = [...throws.slice(-3), b]; net.set({ b: throws }); launch(b, 'me'); me.actor.throwT = 1; audio.whoosh()
}
function launch(b, from) { if (shots.length < 64) shots.push({ x: b[1], y: b[2], z: b[3], vx: b[4], vy: b[5], vz: b[6], n: b[0], from, t: 0 }) }
function flyBalls(dt) {
  for (let i = shots.length - 1; i >= 0; i--) {
    const b = shots[i]; let hit = false; const n = 3; for (let k = 0; k < n && !hit; k++) {
      b.vy -= 11 * dt / n; b.x += b.vx * dt / n; b.y += b.vy * dt / n; b.z += b.vz * dt / n; b.t += dt / n
      if (b.y < snow.ground(b.x, b.z)) { hit = true; snow.splat(b.x, b.z) } else if (city.wall(b.x, b.z) < .05 || b.t > 5) hit = true
      else {
        const test = (x, y, z, r) => (b.x - x) ** 2 + ((b.y - y - .95) * .62) ** 2 + (b.z - z) ** 2 < r * r
        if (b.from !== 'me' && test(me.x, me.y, me.z, me.car ? 1.7 : .62)) { hit = true; if (!me.car && !me.frozen) { me.chill++; cam.shake = .5; if (me.chill >= 3.4) { me.frozen = 3.2; me.chill = 4; hud.big('Snowman', 'You thaw out in three seconds') } net.set({ hb: [++hitSeq, b.from, me.frozen ? 1 : 0] }) } }
        for (const a of people.values()) if (a.id !== b.from && a.s && test(a.s.x, a.s.y, a.s.z, VEHICLES[a.s.type] ? 1.7 : .62)) hit = true
        for (const t of traffic.cars) if (Math.abs(b.x - t.x) + Math.abs(b.z - t.z) < 4 && b.y < 1.6 && Math.abs((b.x - t.x) * t.dx + (b.z - t.z) * t.dz) < 2.3 && Math.abs((b.x - t.x) * t.dz - (b.z - t.z) * t.dx) < .95) { hit = true; if (b.from === 'me') audio.horn(false) }
        for (const m of men) if (test(m.x, m.y, m.z, .6)) hit = true
      }
    }
    if (hit) { puffs.burst(b.x, b.y, b.z, 16, 3.4, .26); const d = Math.hypot(b.x - me.x, b.z - me.z); if (d < 40) audio.splat(.32 * (1 - d / 45)); shots.splice(i, 1) }
  }
  balls.count = shots.length; shots.forEach((b, i) => put(balls, i, b.x, b.y, b.z)); balls.instanceMatrix.needsUpdate = true
}
let myMen = []
function buildMan() { if (me.type !== 'foot' || me.frozen) return; const x = r2(me.x - Math.sin(me.yaw) * 1.5), z = r2(me.z - Math.cos(me.yaw) * 1.5); if (city.wall(x, z) < .6) return; if (snow.depth(x, z) < 25) { hud.say('Not enough snow here to build one.'); return } myMen = [...myMen.slice(-5), [x, z, r2(me.yaw + Math.PI)]]; net.set({ sm: myMen }); snow.press(x, z, 1.3, .3); puffs.burst(x, .8, z, 30, 3, .4); audio.splat(.4); refreshMen() }
function refreshMen() { men.length = 0; const add = (l) => { if (Array.isArray(l)) for (const m of l.slice(0, 6)) if (Array.isArray(m) && men.length < 80) { const x = num(m[0], -500, 500), z = num(m[1], -500, 500); men.push({ x, z, y: snow.ground(x, z) - .1, yaw: num(m[2], -9, 9) }) } }; add(myMen); for (const p of net.peers.values()) add(p.s.sm); menMesh.count = men.length; men.forEach((m, i) => put(menMesh, i, m.x, m.y, m.z, m.yaw)); menMesh.instanceMatrix.needsUpdate = true }

// ---- Other players -------------------------------------------------------------------------------------------
function others(dt, t) {
  near = null; let nd = 4.6; if (me.type === 'foot' && me.parked) { const d = Math.hypot(me.parked.x - me.x, me.parked.z - me.z); if (d < nd) { nd = d; near = { own: true, name: VEHICLES[me.parked.type].name.toLowerCase() } } }
  for (const [id, a] of people) {
    const s = net.peers.get(id)?.s; if (!s) continue; a.actor.setLook(str(s.n, 16) || 'Guest', num(s.c, 0, 7) | 0); if (a.t0 !== s.t0) { a.t0 = s.t0; adoptClock(s.t0) }
    if (Array.isArray(s.p) && s.p.length >= 9 && s.p.every(Number.isFinite)) a.track.push(s.p.map((v, i) => i < 2 ? clamp(v, -500, 500) : i === 2 ? clamp(v, -1, 60) : i === 4 ? clamp(v, -40, 40) : v))
    if (a.sg !== s.sg) { a.sg = s.sg; adoptSegs(s.sg) } if (a.sm !== s.sm) { a.sm = s.sm; refreshMen() }
    const q = a.track.get(); if (!q) { a.actor.root.visible = false; a.first = false; continue } a.actor.root.visible = true; q.type = TYPES[num(s.p[5], 0, 4) | 0]; const fl = num(s.p[6], 0, 255) | 0; q.blade = !!(fl & 1); q.frozen = !!(fl & 2); q.shovel = !!(fl & 4); q.aim = !!(fl & 8); q.width = UPGRADES.blade.val[num(s.w, 0, 3) | 0]
    if (q.type === 'ride') { const h = s.r === net.id ? me.car && { ...me, type: me.type } : people.get(s.r)?.s; if (h && VEHICLES[h.type]) seat(q, h) }
    // Their plow moves the same snow here that it moves on their screen.
    const o = a.s; if (o && o.type === q.type) { const d = Math.hypot(q.x - o.x, q.z - o.z); if (d < 8 && d > .001) { if (q.type === 'plow' && q.blade && q.speed > .3) { const n = VEHICLES.plow.len + .75, fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw), ofx = -Math.sin(o.yaw), ofz = -Math.cos(o.yaw), v = snow.plow(o.x + ofx * n, o.z + ofz * n, q.x + fx * n, q.z + fz * n, q.yaw, q.width); if (v > 0) spray({ ...q, load: 60, deep: 40 }, dt) } if (VEHICLES[q.type]) tracks(q, snow, d / Math.max(dt, .001), dt); else if (q.type === 'foot' && (a.step = (a.step || 0) - d) < 0) { a.step = 1.1; snow.press(q.x, q.z, .17, .42) } } }
    if (q.shovel && (a.dig = (a.dig || 0) - dt) < 0) { a.dig = .42; snow.shovel(q.x, q.z, q.yaw) }
    a.s = q; a.actor.update(dt, q, t); const d = Math.hypot(q.x - me.x, q.z - me.z); a.actor.tag.material.opacity = clamp(1.4 - d / 170, 0, 1)
    if (me.type === 'foot' && VEHICLES[q.type] && d < Math.min(nd, 5)) { nd = d; near = { id, name: a.actor.name } }
    const ev = (k, f) => { const v = s[k]; if (!Array.isArray(v)) return; if (a.seen[k] !== v) { const old = a.seen[k]; a.seen[k] = v; if (!a.first) f(v, Array.isArray(old) ? old : null) } }
    ev('b', (v) => { for (const b of v.slice(-4)) if (Array.isArray(b) && b.length === 7 && b.every(Number.isFinite) && b[0] > (a.ball || 0)) { a.ball = b[0]; if (Math.hypot(b[1] - q.x, b[3] - q.z) < 14 && Math.hypot(b[4], b[5], b[6]) < 34) { launch(b, id); a.actor.throwT = 1 } } })
    ev('m', (v) => { const m = str(v[1], 100); if (m) hud.say(m, a.actor.name, a.actor.color) }); ev('hb', (v) => { if (v[1] === net.id) { save.hits++; earn(v[2] ? 25 : 5); hud.say(v[2] ? `You turned ${a.actor.name} into a snowman. $25` : `Hit ${a.actor.name}. $5`); audio.cash() } }); ev('h', () => { if (d < 120) audio.horn(q.type === 'plow') })
    if (a.pv !== s.v) { a.pv = s.v; if (a.parked) { scene.remove(a.parked.g); a.parked = null } if (Array.isArray(s.v) && VEHICLES[TYPES[s.v[0]]]) park(a, TYPES[s.v[0]], num(s.v[1], -500, 500), num(s.v[2], -500, 500), num(s.v[3], -99, 99), a.actor, q.width) }
    a.first = false
  }
}
function park(o, type, x, z, yaw, actor, width) { const t = new Actor(scene, '', 0, false); t.color = actor.color; t.body.visible = false; t.update(0, { type, x, z, y: snow.depth(x, z) * UNIT * .45, yaw, speed: 0, steer: 0, blade: false, width }, 0); t.body.visible = false; o.parked = { g: t.root, x, z } }
let mine = null
function publish(now) {
  if (now < sendAt) return; sendAt = now + 66; const c = me.car, fl = (c?.blade && c.type === 'plow' ? 1 : 0) | (me.frozen ? 2 : 0) | (me.shovel ? 4 : 0) | (input.aim ? 8 : 0), p = [r2(me.x), r2(me.z), r2(me.y), r2(me.yaw), r2(me.speed), TYPES.indexOf(me.type), fl, r2(c?.steer || 0)], key = p.join(); if (key === mine && now < (me.beat || 0)) return; mine = key; me.beat = now + 1500; me.seq = (me.seq + 1) % 1e6; const patch = { p: [...p, me.seq] }
  const add = (k, v) => { const j = JSON.stringify(v); if ((publish.last ||= {})[k] !== j) { publish.last[k] = j; patch[k] = v } }; add('w', save.up.blade); add('$', undefined); add('r', me.ride); add('k', Math.floor(save.cash / 5) * 5); const v = me.parked; add('v', v ? [TYPES.indexOf(v.type), r2(v.x), r2(v.z), r2(v.yaw)] : null); if (now > (publish.sg || 0)) { publish.sg = now + 4000; add('sg', packSegs()) } delete patch.$; net.set(patch)
}

// ---- Camera --------------------------------------------------------------------------------------------------
const T = new THREE.Vector3(), W = new THREE.Vector3()
function look(dt, t) {
  if (!playing) { const k = props.rink || { x: 0, z: 0 }, a = calm ? .5 : t * .018, z = 214 - (calm ? 40 : (t * 3.2) % 330); void k; camera.position.set(-11 + Math.sin(a * 3) * 5, 7.5 + Math.sin(a * 2) * 2, z); camera.lookAt(-11 + Math.sin(a) * 9, 17, z - 90); cam.pos.copy(camera.position); return }
  const c = me.car, v = c ? VEHICLES[c.type] : null, dist = v ? v.cam[0] + Math.abs(me.speed) * .11 : me.type === 'ride' ? 8.5 : input.aim ? 3.3 : 5, h = v ? v.cam[1] : me.type === 'ride' ? 2.7 : 1.75
  cam.idle += dt; if (c) { if (cam.idle > 1.4) cam.off *= Math.exp(-dt * 2.6); const back = c.speed < -1.5 ? 0 : 0; cam.yaw += angle(c.yaw + back + cam.off - cam.yaw) * Math.min(1, dt * 5.5); if (cam.idle > 1.4) cam.pitch += (.17 - cam.pitch) * Math.min(1, dt * 2) }
  const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), side = c ? 0 : input.aim ? .75 : .35; T.set(me.x + cy * side, me.y + h, me.z - sy * side); const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch); let free = 1; for (let i = 2; i <= 10; i++) { const f = i / 10; if (city.wall(T.x + sy * cp * dist * f, T.z + cy * cp * dist * f) < .5) { free = Math.max(.14, (i - 1.4) / 10); break } }
  cam.near += (free - cam.near) * Math.min(1, dt * (free < cam.near ? 18 : 3)); const d = dist * cam.near; W.set(T.x + sy * cp * d, T.y + sp * d + (c ? .4 : 0), T.z + cy * cp * d); W.y = Math.max(W.y, snow.ground(W.x, W.z) + .4); cam.pos.lerp(W, Math.min(1, dt * (c ? 11 : 16))); if (cam.pos.distanceTo(W) > 30) cam.pos.copy(W); camera.position.copy(cam.pos)
  cam.shake *= Math.exp(-dt * 6); if (!calm) { camera.position.x += (Math.random() - .5) * cam.shake * .5; camera.position.y += (Math.random() - .5) * cam.shake * .5 } T.x -= sy * 3; T.z -= cy * 3; T.y -= sp * 1.2 + (c ? .9 : -.1); camera.lookAt(T); const fov = 62 + (c ? clamp(Math.abs(me.speed) - 8, 0, 14) * .7 : input.aim ? -8 : 0); if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix() }
}

// ---- The frame -----------------------------------------------------------------------------------------------
function loop(now) { requestAnimationFrame(loop); try { frame(now) } catch (e) { if (!loop.err) { loop.err = e; console.error(e) } } }
const stats = { fps: 60, ms: 16, worst: 0 }; let auto = 0, frames = 0
function frame(now, once) {
  const dt = once ? .016 : clamp((now - last) / 1000, .001, .1); if (!once) { const raw = now - last; stats.ms += (raw - stats.ms) * .04; stats.fps = 1000 / stats.ms } last = now
  const t = Date.now() / 1000, sec = clock(); U.uTime.value = t % 3600; let bump = 0
  if (playing) { bump = control(dt); me.actor.update(dt, { x: me.x, y: me.y, z: me.z, yaw: me.yaw, type: me.type, speed: me.speed, steer: me.car?.steer || 0, pitch: me.car?.pitch, roll: me.car?.roll, blade: me.car?.blade, width: me.car?.width || 4.2, frozen: me.frozen > 0, shovel: me.shovel, aim: input.aim > 0 }, t) }
  others(dt, t); showParked(); flyBalls(dt)
  const f = playing ? me : { x: camera.position.x, z: camera.position.z - 25 }, block = []; block.x = f.x; block.z = f.z; if (playing) block.push([me.x, me.z]); if (me.parked) block.push([me.parked.x, me.parked.z]); for (const a of people.values()) { if (a.s) block.push([a.s.x, a.s.z]); if (a.parked) block.push([a.parked.x, a.parked.z]) }
  traffic.update(t, dt, .24 + openPct * .5, block, snow); traffic.tracks(f.x, f.z, snow, dt); props.walk(t, snow, f.x, f.z); props.setSignals(avenueGreen(t), amber(t))
  snow.fall(dt, sky.weather ? sky.weather.fall : .7); snow.upload(renderer, tSnow); look(dt, t); sky.update(dt, dayTime(), camera, f, sky.px || 700); sky.weather = weather(sec); setBeams(sky.night, sky.weather.fall); ground.follow(f.x, f.z); puffs.u.col.value.copy(sky.fill.color).lerp(sky.sun.color, .3).multiplyScalar(lerp(1.15, .75, sky.night)); puffs.update(dt)
  measure(); if (playing) { play(dt, now, bump, t); publish(now); audio.frame(me, sky.weather) } else cap.tick(dt)
  if (frames % 12 === 0) cull(camera.position.x, camera.position.z); if (frames++ % [9, 4, 2][quality] === 0) renderer.shadowMap.needsUpdate = true; composer.render(dt)
  // Machines that cannot keep up get fewer pixels before they get a slideshow.
  if (!once && playing && document.visibilityState === 'visible' && now > auto) { auto = now + 2500; if (stats.fps < 34 && stats.fps > 9 && scale > .55) { scale = Math.max(.55, scale - .15); if (scale < .8) bloom.enabled = false; size() } }
}
import { weatherAt } from './sky.js'
const weather = (sec) => weatherAt(sec)
function showParked() { const p = me.parked; if (me.pk === p) return; me.pk = p; if (me.pg) { scene.remove(me.pg.parked.g); me.pg = null } if (p) { me.pg = {}; park(me.pg, p.type, p.x, p.z, p.yaw, me.actor, ups().blade) } }
function measure() { const n = city.segs.length, m = Math.ceil(n / 45); let sum = 0; for (let i = 0; i < m; i++) { const s = city.segs[segAt = (segAt + 1) % n]; if (city.measure(s, snow.H)) map.seg(s) } for (const s of city.segs) sum += s.open; openPct = sum / n }
let warned = 0, miles = 0
function play(dt, now, bump, t) {
  const ev = jobs.update(dt, me, bump), j = jobs.job; if (ev?.done) { earn(ev.pay); save.jobs++; audio.cash(); hud.big('$' + ev.pay, ev.done.kind === 'plow' ? ev.done.title + ' is open' : 'Delivered to ' + ev.done.dest); store.set(save) } else if (ev === 'picked') { audio.cash(); hud.big('Go', 'Deliver to ' + j.dest) }
  const w = sky.weather; if (w.soon && !warned) { warned = 1; hud.say('Blizzard warning. Heavy snow is on its way.') } if (w.storm > .5) warned = 0
  let c = 0; beacon.visible = !!j; if (j) { beacon.position.set(j.x, 0, j.z); beacon.material.uniforms.near.value = clamp((Math.hypot(j.x - camera.position.x, j.z - camera.position.z) - 12) / 45, j.kind === 'plow' ? 0 : .16, 1); if (j.kind === 'plow') for (const s of j.b.segs) if (!s.open && c < 40) put(marks, c++, s.x, 3.1 + Math.sin(t * 3 + s.i) * .3, s.z, t + s.i, .8) } marks.count = c; marks.instanceMatrix.needsUpdate = true; if (props.star) props.star.rotation.y = t
  point(j); if (now > whereAt) { whereAt = now + 300; me.where = city.where(me.x, me.z) }
  if (now > slowAt) { slowAt = now + 80; const cr = me.car
    hud.frame({ open: openPct, weather: w.soon ? `Blizzard in ${w.soon} s` : w.name, cash: save.cash, where: me.where.main, at: me.where.at, speed: me.type === 'foot' ? null : Math.abs(me.speed), prompt: me.frozen ? '' : me.type === 'foot' && near ? near.own ? `E  Get in the ${near.name}` : `E  Ride with ${near.name}` : '', keys: cr?.type === 'plow' ? `Space  ${cr.blade ? 'Lift' : 'Drop'} blade\nE  Get out\nN  New job` : cr ? 'Space  Handbrake\nE  Get out\nN  New job' : me.type === 'ride' ? 'Click  Throw\nE  Hop off' : 'Click  Throw\nF  Shovel\nB  Snowman', job: j, dist: j ? Math.hypot(j.x - me.x, j.z - me.z) : 0, chill: me.chill }); $('aim').style.opacity = me.car ? 0 : input.aim ? 1 : .55; $('aim').style.transform = `scale(${1.25 - input.aim * .6})`
    const act = me.car?.type === 'plow' ? 'Blade' : me.car ? 'Brake' : 'Throw'; if ($('t-act').textContent !== act) $('t-act').textContent = act; const dots = [...people.values()].filter(a => a.s).map(a => ({ x: a.s.x, z: a.s.z, c: a.actor.color })); map.mx = map.mz = undefined; map.draw($('mini'), me.x, me.z, me.yaw, 300, dots, j); if ($('d-map').open) { map.mx = me.x; map.mz = me.z; map.draw($('bigmap'), 0, 0, me.yaw, 1010, dots, j) } hud.caps[0].tick(.08) }
  if (now > playersAt) { playersAt = now + 1000; const l = [{ name: save.name, color: save.color, cash: Math.floor(save.cash), me: true }, ...[...people].map(([id, a]) => ({ name: a.actor.name, color: COLORS.indexOf(a.actor.color), cash: Math.floor(num(net.peers.get(id)?.s.k, 0, 1e9)) }))].sort((a, b) => b.cash - a.cash).slice(0, 8); hud.players(l, net.full ? 'That city is full. Playing alone.' : net.online ? (people.size ? '' : `City code: ${net.code}`) : net.mode === 'solo' ? 'Playing alone' : 'Reconnecting'); if ((miles = (miles + 1) % 8) === 0) store.set(save) }
}
function point(j) { const e = $('point'); if (!j) { e.style.opacity = 0; return } T.set(j.x, 3, j.z).project(camera); const back = T.z > 1; let x = T.x, y = T.y; if (back) { x = -x; y = -1 } const off = back || Math.abs(x) > .9 || Math.abs(y) > .85; if (!off) { e.style.opacity = 0; return } const m = Math.max(Math.abs(x) / .86, Math.abs(y) / .7); x /= m; y /= m; e.style.opacity = 1; e.style.transform = `translate(${(x + 1) / 2 * innerWidth}px,${(1 - y) / 2 * innerHeight}px) rotate(${Math.atan2(x * innerWidth, y * innerHeight)}rad)` }

// ---- Input ---------------------------------------------------------------------------------------------------
function open(id) { if (document.pointerLockElement) document.exitPointerLock(); input.keys.clear(); if (id === 'd-garage') hud.shop(); $(id).showModal() }
function act(down) { if (me.car) { if (me.car.type === 'plow') { if (down) { me.car.blade = !me.car.blade; audio.thud(5) } } else down ? input.keys.add('Space') : input.keys.delete('Space') } else if (down) { if (!me.frozen) input.aim = .05 } else throwBall() }
function horn() { const big = me.car?.type === 'plow'; if (!me.car) return; audio.horn(big); net.set({ h: [++chatSeq] }) }
function station(k) { for (const b of ['own', 'yt', 'off']) $('r-' + b).classList.toggle('on', b === k); audio.setMusic(k === 'own'); const y = $('yt'); y.replaceChildren(); if (k !== 'yt') return
  if (window.claude?.use) { const p = document.createElement('p'); p.textContent = 'This page cannot embed YouTube. Open the link below and let it play in another tab.'; y.append(p) } else { const f = document.createElement('iframe'); f.src = `https://www.youtube-nocookie.com/embed/${SONG.id}?autoplay=1&loop=1&playlist=${SONG.id}`; f.allow = 'autoplay; encrypted-media'; f.title = SONG.title; f.referrerPolicy = 'strict-origin-when-cross-origin'; y.append(f) } }
function wire() {
  const view = $('view'), typing = () => !playing || document.activeElement === $('msg') || document.querySelector('dialog[open]')
  addEventListener('keydown', (e) => {
    if (typing() || e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code; if (/^(Arrow|Space|Tab)/.test(c)) e.preventDefault(); if (e.repeat) return; input.keys.add(c)
    if (c === 'KeyE') use(); else if (c === 'Space' && me.car?.type === 'plow') act(true); else if (c === 'KeyF') input.shovel = true; else if (c === 'KeyB') buildMan(); else if (c === 'KeyH') horn(); else if (c === 'KeyN') { if (jobs.job?.stage !== 1) jobs.next(me); else hud.say('Finish this delivery first.') } else if (c === 'KeyG') open('d-garage'); else if (c === 'KeyM') open('d-map'); else if (c === 'KeyR') open('d-radio'); else if (c === 'KeyT' || c === 'Enter') { e.preventDefault(); if (document.pointerLockElement) document.exitPointerLock(); input.keys.clear(); $('chat').hidden = false; $('msg').focus() } else if (c === 'KeyX' && !me.car) act(true)
  })
  addEventListener('keyup', (e) => { input.keys.delete(e.code); if (e.code === 'KeyF') input.shovel = false; if (e.code === 'KeyX' && !me.car) act(false) }); addEventListener('blur', () => { input.keys.clear(); input.shovel = false; input.aim = 0 })
  const close = () => { $('msg').value = ''; $('chat').hidden = true; $('view').focus() }; $('chat').addEventListener('submit', (e) => { e.preventDefault(); const m = str($('msg').value, 100); if (m) { net.set({ m: [++chatSeq, m] }); hud.say(m, save.name, COLORS[save.color]) } close() }); $('msg').addEventListener('keydown', (e) => { if (e.key === 'Escape') close() }); $('msg').addEventListener('blur', () => { $('chat').hidden = true })
  const turn = (dx, dy, k) => { cam.idle = 0; if (me.car) cam.off = clamp(cam.off - dx * k, -3, 3); else cam.yaw -= dx * k; cam.pitch = clamp(cam.pitch + dy * k * .8, -.55, 1.15) }; let drag = null
  view.addEventListener('pointerdown', (e) => { if (!playing) return; view.focus(); if (e.pointerType === 'mouse') { if (document.pointerLockElement !== view) { try { view.requestPointerLock()?.catch?.(() => {}) } catch { } drag = [e.clientX, e.clientY] } if (e.button === 0 && !me.car) act(true) } else { drag = [e.clientX, e.clientY]; view.setPointerCapture(e.pointerId) } })
  addEventListener('pointermove', (e) => { if (!playing) return; if (document.pointerLockElement === view) turn(e.movementX, e.movementY, .0023); else if (drag) { turn(e.clientX - drag[0], e.clientY - drag[1], .0052); drag = [e.clientX, e.clientY] } }); addEventListener('pointerup', (e) => { drag = null; if (e.pointerType === 'mouse' && playing && input.aim) act(false) })
  view.addEventListener('contextmenu', e => e.preventDefault())
  for (const k of ['garage', 'map', 'radio', 'help']) $('b-' + k).onclick = (e) => { e.currentTarget.blur(); open('d-' + k) }; for (const d of document.querySelectorAll('dialog')) d.addEventListener('close', () => view.focus())
  for (const k of ['own', 'yt', 'off']) $('r-' + k).onclick = () => station(k); $('r-own').classList.add('on'); $('r-mute').onclick = (e) => { audio.mute(!audio.muted); e.currentTarget.textContent = audio.muted ? 'Unmute' : 'Mute everything' }; $('quality').value = String(quality); $('quality').onchange = (e) => { save.quality = Number(e.target.value); store.set(save); location.reload() }
  const st = $('stick'), knob = st.firstElementChild, mv = (e) => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - 62) / 48, y = (e.clientY - r.top - 62) / 48; const l = Math.max(1, Math.hypot(x, y)); x /= l; y /= l; input.stick = [x, y]; knob.style.transform = `translate(${x * 40}px,${y * 40}px)` }; st.addEventListener('pointerdown', (e) => { st.setPointerCapture(e.pointerId); mv(e) }); st.addEventListener('pointermove', (e) => { if (st.hasPointerCapture(e.pointerId)) mv(e) }); for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, () => { input.stick = [0, 0]; knob.style.transform = '' })
  $('t-act').addEventListener('pointerdown', () => act(true)); for (const n of ['pointerup', 'pointercancel']) $('t-act').addEventListener(n, () => act(false)); $('t-use').onclick = use; $('t-horn').onclick = horn; addEventListener('pagehide', () => store.set(save))
}
boot().catch((e) => { console.error(e); status(/WebGL/i.test(String(e)) ? 'This browser could not start 3D graphics. Turn on hardware acceleration, or try another browser.' : 'The city could not load. Check your connection and refresh. ' + (e.message || '')) })
