import * as THREE from 'three'
import { Post, drawOrder } from './post.js'
import { Tuner, breathe, pause, power } from './pace.js'
import { COLORS, DAY, GEAR, HALF, K, SONG, UNIT, angle, clamp, lerp, smooth } from './config.js'
import { City } from './city.js'
import { again, loadWorld, signFont } from './world.js'
import { SnowGrid } from './snow.js'
import { Ground, LightMap, U, maskTexture, noiseTexture, shadeAll, snowTexture, survive } from './materials.js'
import { makeBuildings } from './buildings.js'
import { cull, drawSheets, makeProps, put } from './props.js'
import { BOOKS, DRINKS, GOODS, KINDS, MOVE, SPECIALS, STALLS, STAMPS, effect, menu, orders } from './places.js'
import { indoor, indoorBody, prepare, room, sampler } from './inside.js'
import { SIGHTS, Sky, weatherAt } from './sky.js'
import { Nature } from './nature.js'
import { Traffic, amber, avenueGreen } from './traffic.js'
import { Actor, Puffs, Track, petFloor } from './actors.js'
import { Lights } from './lights.js'
import { Balloons } from './balloons.js'
import { Boats } from './boats.js'
import { Autumn } from './autumn.js'
import { Stones } from './stones.js'
import { Picnics } from './picnic.js'
import { Treehouses } from './treehouse.js'
import { Owls } from './owls.js'
import { Acorns } from './acorns.js'
import { Strays } from './strays.js'
import { outOfBox, outOfCircle } from './solid.js'
import { snowman } from './shapes.js'
import { dress } from './materials.js'
import { Net } from './net.js'
import { Jobs } from './jobs.js'
import { Audio } from './audio.js'
import { Focus, dayKey, mmss, streak } from './focus.js'
import { Lofi, SOUNDS, STYLES } from './lofi.js'
import { Bobber, FISH, NOTES, inside, pickFish, sizeOf } from './fishing.js'
import { Wild } from './wild.js'
import { BLOCKS, Builds, CATS, DOOR, GIFT, MAX_BLOCKS, WATER, catOf, chairFor, isFlat, turned, PICKS, SND, SOIL, TOP, doorFor, heightOf, icon, isPlant, kindOf, pack as packBlocks, unpack as unpackBlocks } from './blocks.js'
import { keepOffline, freshen } from './offline.js'
import { $, Hud, MiniMap, SnowCap } from './hud.js'
import { cityFor, inDiscord, joinDiscord, outsideLinks, presence } from './discord.js'

const KEY = 'snowday.v1', store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { return {} } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)) } catch { } } }
const saved = store.get(); if (saved.code === 'midtown') saved.code = 'welcome'; if (Array.isArray(saved.cities)) saved.cities = saved.cities.filter(x => x?.c !== 'midtown'); const save = { name: '', color: Math.random() * 7 | 0, cash: 20, hits: 0, jobs: 0, snacks: 0, read: 0, stamps: 0, tried: [], shifts: 0, quality: null, ...saved, gear: { boots: 0, shovel: 0, ...saved.gear }, bag: { laptop: 1, coffee: 1, ...saved.bag } }; delete save.up; delete save.sled; delete save.area
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer: coarse)').matches
// Laptops with built-in graphics start on Medium; a separate graphics card gets High.
const gpu = (() => { try { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'), n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; g.getExtension('WEBGL_lose_context')?.loseContext(); return n } catch { return '' } })()
const quality = save.quality ?? (coarse || /SwiftShader|llvmpipe|Basic Render/i.test(gpu) ? 0 : /NVIDIA|GeForce|RTX|Radeon (RX|Pro)|Arc|Apple M/i.test(gpu) ? 2 : 1)
let lights = null, balloons = null, boats = null, autumn = null, shakeAt = 0, stones = null, skipSeq = 0, skipAt = 0, picnics = null, myPicnic = null, treehouses = null, owls = null, hootSeq = 0, hootAt = 0, acorns = null, acornAt = 0, leapSeq = 0, parkPiles = [], strays = null, petPick = null, soar = null, tagsOn = false, tagList = null, skyV = null, boatSeq = 0, lanternSeq = 0, guitarSeq = 0, guitarSeed = 0, guitarN = 0, guitarUntil = 0
const num = (v, lo, hi, d = 0) => typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : d, str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n) : ''
const r2 = (v) => Math.round(v * 100) / 100
save.tried = Array.isArray(save.tried) ? save.tried.filter(n => [...DRINKS, ...SPECIALS].some(k => k.name === n)) : []; save.stamps = num(save.stamps, 0, STAMPS - 1) | 0; save.shifts = num(save.shifts, 0, 1e6) | 0; save.hat = !!save.hat; save.ornaments = num(save.ornaments, 0, 60) | 0; save.goal = str(save.goal || '', 40); save.skates = typeof save.skates === 'string' ? save.skates.slice(0, 10) : ''

// ---- Start screen --------------------------------------------------------------------------------------------
const cap = new SnowCap($('card'), { max: 38, grow: 1.6, seed: 2, live: true }); let playing = false, last = performance.now()
const DECOS = ['Beanie', 'Leaf crown', 'Blossom crown', 'Sun hat', 'Fox ears', 'Mushroom cap']; DECOS.forEach((n, i) => { const l = document.createElement('label'), r = document.createElement('input'), s = document.createElement('span'); r.type = 'radio'; r.name = 'deco'; r.value = i; r.id = 'deco-' + i; r.checked = i === (save.deco || 0); s.textContent = n; l.append(r, s); $('decos').append(l) }); COLORS.forEach((c, i) => { const l = document.createElement('label'), r = document.createElement('input'), s = document.createElement('i'); r.type = 'radio'; r.name = 'color'; r.value = i; r.id = 'color-' + i; r.checked = i === save.color; r.setAttribute('aria-label', ['Coral', 'Teal', 'Gold', 'Violet', 'Rose', 'Blue', 'Green', 'Cream'][i]); s.style.background = c; l.append(r, s); $('colors').append(l) })
$('name').value = save.name; $('code').value = str(new URLSearchParams(location.search).get('city') || 'welcome', 24)
// The city code as the game uses it. Sign in with Discord carries it there and back, so a friend's link still lands you in their city.
const cityOf = (v) => str(v, 24).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, ''), signinLink = () => { const c = cityOf($('code').value); $('signin').href = '/auth/discord' + (c ? '?city=' + c : ''); $('signin-g').href = '/auth/google' + (c ? '?city=' + c : '') }
signinLink(); $('code').addEventListener('input', () => { signinLink(); pickedCity() })
// The cities open right now, from the server, as buttons under the city code: tap one to go there. Refreshed while you are on this screen.
// Your cities, like a list of worlds: every city you made or went out in, newest first, kept in this browser.
save.cities = (Array.isArray(save.cities) ? save.cities : []).filter(x => x && typeof x.c === 'string' && cityOf(x.c) === x.c).map(x => ({ c: x.c, t: num(x.t, 0, 9e15), m: !!x.m })).slice(0, 30)
const keepCity = (c, made) => { save.cities = [{ c, t: Date.now(), m: !!made || !!save.cities.find(x => x.c === c)?.m }, ...save.cities.filter(x => x.c !== c)].slice(0, 30) }
const ago = (t) => { const d = Math.floor((Date.now() - t) / 864e5); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 30 ? `${d} days ago` : 'a while ago' }
const WORDS = [['autumn', 'leafy', 'cozy', 'quiet', 'amber', 'silver', 'starlit', 'velvet', 'maple', 'misty', 'golden', 'northern'], ['lantern', 'library', 'corner', 'harbor', 'garden', 'attic', 'chestnut', 'cocoa', 'ember', 'avenue', 'rooftop', 'bakery']]
let openNow = [], cityBoss = false
// Joining a city from the list goes straight there, the way a world opens in a game: signed out, through Discord first.
const joinCity = (c) => {
  $('code').value = c; $('code').dispatchEvent(new Event('input')); $('d-cities').close()
  if (!account.ok) { if (account.on) location.href = $($('signin').hidden ? 'signin-g' : 'signin').href; return } if ($('play').disabled) return status(`Still loading the city. Then go out into ${c}.`); $('card').requestSubmit()
}
function cityDialog() {
  const box = $('citylist'), mine = new Map(save.cities.map(x => [x.c, x])), open = new Map(openNow.map(x => [x.c ?? x.code, x])), here = (c) => { const o = open.get(c), n = num(o?.here, 0, 99), k = num(o?.studying, 0, 99); return n ? `${n} here now${k ? `, ${k} studying` : ''}` : 'Nobody here right now' }
  const row = (c, note, forget) => {
    const li = document.createElement('li'), a = document.createElement('div'), n = document.createElement('strong'), m = document.createElement('span'), btns = document.createElement('span'), go = document.createElement('button')
    n.textContent = c; m.textContent = note; go.textContent = 'Join'; go.onclick = () => joinCity(c); btns.append(go)
    if (forget) { const f = document.createElement('button'); f.className = 'forget'; f.textContent = 'Remove'; f.title = `Take ${c} off your list. The city itself stays open to anyone with the code.`; f.onclick = () => { save.cities = save.cities.filter(x => x.c !== c); store.set(save); cityDialog(); openCities() }; btns.append(f) }
    if (cityBoss && c !== 'welcome') {
      const rn = document.createElement('button'), del = document.createElement('button'); rn.className = del.className = 'forget'; rn.textContent = 'Rename'; del.textContent = 'Delete'; let armed = false
      del.onclick = () => { if (!armed) { armed = true; del.textContent = 'Sure? Tap again'; setTimeout(() => { armed = false; del.textContent = 'Delete' }, 4000); return } cityChange(c, '') }
      rn.onclick = () => { if (n.querySelector('input')) { const to = cityOf(n.querySelector('input').value); if (to && to !== c) cityChange(c, to); return } const i = document.createElement('input'); i.value = c; i.maxLength = 24; i.setAttribute('aria-label', 'New code for ' + c); n.replaceChildren(i); i.focus(); i.select(); rn.textContent = 'Save'; i.onkeydown = (e) => { if (e.key === 'Enter') rn.onclick() } }
      btns.append(rn, del)
    }
    a.append(n, m); li.append(a, btns); return li
  }
  const part = (title, rows, empty) => { const h = document.createElement('h3'); h.textContent = title; if (!rows.length) { const p = document.createElement('p'); p.textContent = empty; return [h, p] } const u = document.createElement('ul'); u.append(...rows); return [h, u] }
  box.replaceChildren(
    ...part('Open now', openNow.filter(o => o.here > 0).map(o => row(o.code, here(o.code) + (mine.has(o.code) ? '. One of yours' : ''))), 'Nobody is out right now. The town is always open, or make a city of your own.'),
    ...part('Your cities', save.cities.map(x => row(x.c, `${x.m ? 'Made by you' : 'Visited'} ${ago(x.t)}. ${here(x.c)}`, x.c !== 'welcome')), 'Cities you make or go out in show up here.'),
    ...(mine.has('welcome') || open.get('welcome')?.here ? [] : part('Everyone starts in', [row('welcome', here('welcome'))], '')))
}
$('cities-all').onclick = () => { cityDialog(); $('d-cities').showModal(); openCities() }
$('city-new').onclick = () => {
  const taken = new Set([...save.cities.map(x => x.c), ...openNow.map(o => o.code)]), pick = () => `${WORDS[0][Math.random() * 12 | 0]}-${WORDS[1][Math.random() * 12 | 0]}-${10 + Math.random() * 90 | 0}`
  let c = pick(); for (let i = 0; i < 20 && taken.has(c); i++) c = pick()
  keepCity(c, true); store.set(save); $('code').value = c; $('code').dispatchEvent(new Event('input')); cityDialog(); $('d-cities').close(); openCities()
  status(`Your new city is ${c}. ${account.ok ? 'Go out into the forest' : 'Sign in with Discord'}, then send friends the code.`)
}
const pickedCity = () => { const c = cityOf($('code').value) || 'welcome'; for (const b of $('city-list').children) b.setAttribute('aria-pressed', b.dataset.code === c) }
const openCities = async () => {
  if (playing || document.hidden) return; const r = await fetch('/cities', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null); if (!Array.isArray(r?.cities) || playing) return
  cityBoss = r.admin === true; $('who-admin').hidden = !cityBoss; { const n = r.cities.reduce((s, c) => s + (c?.here > 0 ? c.here : 0), 0); $('live').hidden = !n; $('live').lastChild.textContent = n === 1 ? '1 person in Maplewood right now' : `${n} people in Maplewood right now` } openNow = r.cities.filter(c => c && typeof c.code === 'string' && cityOf(c.code) === c.code).slice(0, 12); if ($('d-cities').open) cityDialog()
  // The buttons: cities with people in them, then your own latest few.
  const yours = save.cities.filter(x => !openNow.some(o => o.code === x.c)).slice(0, 3).map(x => ({ code: x.c, here: 0, yours: true }))
  $('city-list').replaceChildren(...[...openNow, ...yours].map(c => {
    const b = document.createElement('button'), s = document.createElement('small'), n = num(c.here, 0, 99), k = num(c.studying, 0, 99); b.type = 'button'; b.dataset.code = c.code
    s.textContent = n ? `${n} here` : c.yours ? 'yours' : 'empty'; b.append(c.code, s); b.title = n ? `${n} ${n === 1 ? 'person' : 'people'} in ${c.code}${k ? `, ${k} studying` : ''}` : `Nobody in ${c.code} right now`
    b.onclick = () => { $('code').value = c.code; $('code').dispatchEvent(new Event('input')) }; return b
  })); pickedCity()
}
openCities(); setInterval(openCities, 15e3)
const status = (t) => { $('load').textContent = t }
$('card').addEventListener('submit', (e) => { e.preventDefault(); if (game && account.ok) begin() }); $('study-go').onclick = () => { if (game && account.ok) studyNow() }
// Who you are. On the live site that is your Discord account and nothing else: sign in first, and your Discord name is
// the one everyone sees. Without sign-in set up (on your own computer), or offline, you type a name as before.
// Inside Discord, Discord itself signs you in, and everyone in the same voice channel starts in the same city.
let discordPass = null
const viaDiscord = () => joinDiscord().then(d => { discordPass = d.pass; if (!new URLSearchParams(location.search).has('city')) { $('code').value = cityFor(d.instance); $('code').dispatchEvent(new Event('input')) } return { on: true, user: d.user } }, (e) => { console.warn('Discord sign-in:', e?.message || e); return { on: true, user: null, failed: true } })
const account = { on: false, user: null, ok: false, known: false }, signedIn = (inDiscord ? viaDiscord() : whoAmI()).then(a => {
  account.known = true; account.on = !!a?.on; account.user = a?.user || null; account.ok = !account.on || !!account.user
  if (account.on) { $('name').readOnly = true; $('name').value = account.user?.name || '' } else $('name').closest('label').style.display = ''
  if (account.user && !inDiscord) $('b-logout').hidden = false
  if (account.user) { $('who').hidden = false; $('who-name').textContent = account.user.name; $('who-via').textContent = account.user.via || 'Discord'; if (account.user.avatar) $('who-pic').src = account.user.avatar; else $('who-pic').hidden = true }
  if (!account.ok) { $('play').hidden = $('study-go').hidden = true; $('signin').hidden = inDiscord || a?.discord === false; $('signin-g').hidden = inDiscord || !a?.google }
  if (inDiscord) { $('signout').hidden = true; account.failed = !!a?.failed }
  if (new URLSearchParams(location.search).has('signin')) { const q = new URLSearchParams(location.search), c = cityOf(q.get('city')); history.replaceState(null, '', location.pathname + (c ? '?city=' + c : '')); account.failed = !account.ok; account.why = str(q.get('why'), 12); account.by = q.get('via') === 'google' ? 'Google' : 'Discord' }
  // Discord turns away some of the free server's shared addresses. If that sank this sign-in, go round once more by
  // ourselves (Discord sends people who said yes before straight back); a second miss is left for the person to see.
  try {
    if (account.user) sessionStorage.removeItem('mw-again')
    else if (account.failed && account.why === 'busy' && account.by === 'Discord' && !inDiscord) {
      if (!sessionStorage.getItem('mw-again')) { sessionStorage.setItem('mw-again', '1'); status('Discord was busy. Trying once more...'); location.href = $('signin').href; return }
      sessionStorage.removeItem('mw-again')
    }
  } catch { }
})
$('goalform').addEventListener('submit', (e) => { e.preventDefault(); save.goal = str($('goal').value, 40); store.set(save); $('d-goal').close(); playersAt = 0; hud.say(save.goal ? `Working on: ${save.goal}` : 'No goal for now.') })
$('signout').onclick = logOut; $('b-logout').onclick = logOut; $('b-fly').onclick = (e) => { e.currentTarget.blur(); soarToggle() }; $('t-fly').onclick = () => soarToggle()

// ---- World ---------------------------------------------------------------------------------------------------
let nature, game = null, renderer, post, scene, camera, city, snow, ground, sky, props, traffic, puffs, tSnow, hud, map, jobs, net = new Net(), audio = new Audio(), balls, menMesh, marks, beacon, places = [], inn = null, way = null
const me = { x: 0, z: 0, y: 0, yaw: 0, speed: 0, place: 0, sx: 0, sz: 0, seat: null, warm: 1, hot: 0, quick: 0, hold: '', basket: [], chill: 0, frozen: 0, wave: 0, seq: 0, vx: 0, vz: 0, hop: 0, vy: 0 }
const input = { keys: new Set(), look: 0, mx: 0, my: 0, stick: [0, 0], aim: 0, shovel: false }, cam = { yaw: 0, pitch: .24, pos: new THREE.Vector3(), at: new THREE.Vector3(), shake: 0, near: 1 }
const people = new Map(), shots = [], men = []; let wishW = -99, wishUntil = 0, born = Date.now(), wearAt = 0, sendAt = 0, playersAt = 0, slowAt = 0, throwSeq = 0, throws = [], chatSeq = 0, hitSeq = 0, whereAt = 0, stepAt = 0, near = null, busy = false

async function boot() {
  status('Loading the city'); const world = await loadWorld(n => status(`Loading the city, ${Math.round(n / 1024)} KB`)), data = world.d, sheets = signFont().then(() => drawSheets(data)); status('Raising the skyline'); await breathe()
  renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02; renderer.shadowMap.enabled = quality > 0; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.setOpaqueSort(drawOrder)
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(62, 1, .3, 1800)
  makeBuildings(scene, data.blds); status('Letting the leaves fall'); await breathe()
  // All that does not depend on the map is made ready while the workers are still busy with it.
  ground = new Ground(scene, quality); sky = new Sky(scene, quality); puffs = new Puffs(scene)
  balls = new THREE.InstancedMesh(new THREE.BoxGeometry(.24, .24, .24), new THREE.MeshStandardMaterial({ color: '#e0962e', roughness: .9, emissive: '#7a3a10', emissiveIntensity: .3 }), 64); balls.count = 0; balls.frustumCulled = false; scene.add(balls)
  menMesh = new THREE.InstancedMesh(snowman(), dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), { cap: .3 }), 80); menMesh.count = 0; menMesh.frustumCulled = false; menMesh.castShadow = true; scene.add(menMesh)
  const chev = new THREE.ConeGeometry(.16, .3, 4); chev.rotateX(Math.PI); marks = new THREE.Mesh(chev, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.5, .25), fog: false })); marks.visible = false
  beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 60, 28, 1, true).translate(0, 30, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: U.uTime, near: { value: 1 } }, vertexShader: 'varying float y; void main(){ y = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float y; uniform float uTime, near; void main(){ float a = pow(1. - y, 3.) * .5 + smoothstep(.1, .0, abs(fract(y * 9. - uTime * .5) - .5)) * .12 * (1. - y); gl_FragColor = vec4(vec3(1., .78, .2) * a * near, 1.); }' })); beacon.visible = false; scene.add(beacon)
  post = new Post(renderer, scene, camera, { samples: [0, 2, 4][quality], strength: .32, radius: .55, fine: quality > 1, glow: quality > 0 })
  addEventListener('resize', size); size(); await post.warm()
  const baked = await world.baked; city = new City(data, baked); snow = new SnowGrid(city, baked.H); nature = new Nature(scene, city.d?.areas || data.areas)
  // Traffic keeps the streets down to a dusting; the pavements are for you.
  for (const g of city.segs) wearSeg(g)
  U.tNoise.value = noiseTexture(baked.noise); U.tSnow.value = tSnow = snowTexture(snow); U.tMask.value = maskTexture(city); survive(renderer, again); const signs = await sheets; status('Switching on the lights'); await breathe()
  const light = new LightMap(); props = makeProps(scene, city, light, quality, signs); nature.addFires(props.park.fires || []); build = new Builds(scene); wild = new Wild(scene, city, (x, z) => snow.ground(x, z), build); wild.meadow = props.park.flowers; lights = new Lights(scene, audio); balloons = new Balloons(scene, audio); boats = new Boats(scene, city.d.river, .05); autumn = new Autumn(scene, audio, city.d.trees); stones = new Stones(scene, audio, (x, z) => wet(x, z)); stones.river = boats; picnics = new Picnics(scene, props.park, (x, z) => snow.ground(x, z)); { const pk = props.park, near = (l, x, z, r) => (l || []).some(p => Math.hypot(p.x - x, p.z - z) < r); treehouses = new Treehouses(scene, { city, fires: pk.fires || [], tree: (x, z, r) => autumn.tree(x, z, r), wet: (x, z) => wet(x, z), taken: (x, z, r) => near(pk.benches, x, z, r) || near(pk.fires, x, z, r + 3) || near(pk.scopes, x, z, r) }) } owls = new Owls(scene, audio, city); parkPiles = makePiles(); refreshMen(); strays = new Strays(scene, (x, z) => snow.ground(x, z)); strays.set(net.pets || []); net.onpets = (l) => strays.set(l); acorns = new Acorns(scene, { city, wet: (x, z) => wet(x, z), ground: (x, z) => snow.ground(x, z), tree: (x, z, r) => autumn.tree(x, z, r) }); lights.onshow = () => { if (playing && !inn) hud.say('Fireworks over the river! Look up.') }; wild.onquack = (v) => { if (!inn) audio.quack(v) }; sky.onshoot = shootingStar; sky.onaurora = () => { if (!inn) hud.say('The northern lights are out. Look up!') }; build.ondoor = (x, y, z, open) => { const d = Math.hypot(x - me.x, z - me.z); if (inn || d > 14) return; const v = 1 - d / 14; if (open) { audio.pop(420, 6, .32, .1 * v, 'bandpass'); audio.pop(260, 3, .2, .06 * v, 'bandpass') } else audio.pop(170, 1, .14, .22 * v, 'lowpass') }; petFloor.scene = scene; petFloor.f = (x, z, y) => build.count ? Math.max(0, build.floor(x, z, y + .1, .12)) : 0; U.tLight.value = light.texture(); lanterns(light); await breathe(); traffic = new Traffic(scene, city); shadeAll(scene); places = props.places; for (const p of props.paths) snow.wear(...p.p, ...p.q, 1.7, 26); for (const p of places) snow.wear(p.wx, p.wz, p.wx + p.nx * 4, p.wz + p.nz * 4, 1.5, 12); await breathe()
  props.park.hang?.(save.ornaments); map = new MiniMap(city); map.blocks = build; map.pins = places; jobs = new Jobs(city, places, snow); game = { get soar() { return soar }, get me() { return me }, get cam() { return cam }, get playing() { return playing }, get nature() { return nature }, get lights() { return lights }, get balloons() { return balloons }, get boats() { return boats }, get autumn() { return autumn }, get stones() { return stones }, get picnics() { return picnics }, get treehouses() { return treehouses }, get owls() { return owls }, get acorns() { return acorns }, get piles() { return parkPiles }, get strays() { return strays }, get camera() { return camera }, get scene() { return scene }, audio, save, net, me, city, snow, jobs, places, goIn, goOut, get people() { return people }, get inn() { return inn }, traffic, props, cam, input, renderer, scene, camera, shots, clock, begin, stats, post, tuner, use, set born(v) { born = v }, sky, frame, get focus() { return F }, get fishing() { return fishing }, get build() { return build }, get wild() { return wild }, get building() { return building }, get myBlocks() { return myBlocks }, get bobber() { return bobber }, get music() { return music }, get way() { return way } }; window.__game = game; hud = new Hud()
  size(); wire(); net.onjoin = join; net.onleave = leave; net.onkept = kept; net.onadmin = (m) => { if (Array.isArray(m.pets)) { strays?.set(m.pets); return } if (m.clear) { const n = myBlocks.length; clearBuilds(); hud.big('Builds cleared', `An admin took away your ${n} ${n === 1 ? 'block' : 'blocks'} in this city.`); return } if (m.move && cityOf(m.move)) { const to = cityOf(m.move); save.code = to; keepCity(to); store.set(save); hud.big('This city has a new name', `It is now ${to}. Taking you there.`); setTimeout(() => { location.href = '/?city=' + encodeURIComponent(to) }, 2500); return } if (m.say) { hud.big('Announcement from ' + str(m.from, 32), str(m.say, 140)); audio.bell() } }
net.onstatus = () => { playersAt = 0; if (net.closedCity === 4004 && !net.toldClosed) { net.toldClosed = true; hud.big('City closed', 'An admin closed this city. Leave and pick another one.') } if (net.kicked && !net.toldKick) { net.toldKick = true; hud.big('Removed from this city', 'An admin sent you out. Leave and pick another city.') } $('b-admin').hidden = !net.admin; $('map-admin').hidden = !net.admin; document.body.classList.toggle('admin', !!net.admin); if (net.admin && me.actor && !me.actor.name.startsWith('★ ')) me.actor.setLook('★ ' + save.name, save.color, save.deco || 0); if (net.signin && !net.told) { net.told = true; hud.big('Signed out', 'Sign in with Discord again to see your friends') } }
  status('Compiling the winter'); await breathe(); await post.warm(); frame(performance.now(), true); if (!account.known) status('Waking up the server. It naps when nobody is around, so this can take up to a minute.'); await signedIn; $('play').disabled = $('study-go').disabled = false; status(account.failed ? (inDiscord ? 'Discord sign-in did not go through. Close Maplewood and open it again.' : whyFailed()) : !account.ok ? ($('signin-g').hidden ? 'Sign in with Discord to go out.' : 'Sign in with Discord or Google to go out.') : coarse ? 'Ready when you are.' : 'Ready when you are. Brush the leaves off this panel if you like.'); requestAnimationFrame(loop); post.warm(sampler(), 6); keepOffline(() => { if (!playing) return location.reload(); hud.big('A new version is ready', 'Refresh the page to get it.'); hud.say('A new version of Maplewood is ready. Refresh the page to get it.') })
}
function size() { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio, [1, 1.1, 1.6][quality]) * tuner.scale; renderer.setPixelRatio(d); renderer.setSize(w, h, false); post.setPixelRatio(d); post.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); const f = h * d / (2 * Math.tan(camera.fov * Math.PI / 360)); if (props) props.glowU.px.value = f; puffs.u.px.value = f; sky.px = f }
// From the first of December to Twelfth Night, the city says so.
const xmas = (d = new Date()) => d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6)
const clock = () => (Date.now() - born) / 1000, dayTime = () => clock() + DAY * .955

// ---- Joining and leaving -------------------------------------------------------------------------------------
function begin() {
  if (playing) return; save.name = str($('name').value, 16) || 'Leaf walker'; save.color = Number(document.querySelector('[name=color]:checked')?.value ?? 0); save.deco = Number(document.querySelector('[name=deco]:checked')?.value ?? 0); const code = cityOf($('code').value) || 'welcome'; save.code = code; keepCity(code); store.set(save)
  if (save.tips === undefined && (save.focus.total > 0 || save.jobs > 0)) save.tips = 99
  born = Date.now(); playing = true; document.body.classList.remove('menu'); audio.start(); station(save.station || 'yt'); $('view').focus()
  const s = city.streets.find(q => q.n === '6th Avenue'), z = 118 - (Math.random() * 6 | 0) * 4; me.x = city.at(s, z)[0] + s.w / 2 + 2.6; me.z = z; city.move(me, 0, 0, R); me.yaw = cam.yaw = 0; me.actor = new Actor(scene, save.name, save.color, true); me.actor.setPet(save.pet || ''); me.actor.setPetName(save.petNames?.[save.pet] || ''); net.set({ pt: Math.max(0, PETS.findIndex(p => p?.k === save.pet)), pn: save.petNames?.[save.pet] || '' })
  cam.pos.copy(camera.position); hud.big(xmas() ? 'Merry Christmas' : 'Maplewood', coarse ? 'Walk with the left thumb, look with the right' : 'W A S D to walk, Shift to run, ? for every key'); jobs.wait = 5
  myBlocks = unpackBlocks(save.builds?.[code]); build.set('me', myBlocks)
  net.set({ n: save.name, c: save.color, d: save.deco || 0, t0: born, bk: packBlocks(myBlocks), sb: save.skipDay?.d === dayKey() ? save.skipDay.best : 0 }); net.pass = discordPass; net.connect(code).then(() => { const m = net.memo; if (m && !net.peers.size) adoptClock(m.t0) })
}
function adoptClock(t0) { if (typeof t0 === 'number' && t0 < born && t0 > Date.now() - 12 * 36e5) { born = t0; net.set({ t0: born }) } }
function join(p) { const s = p.s; if (people.has(p.id)) return; const a = { id: p.id, track: new Track(), actor: new Actor(scene, str(s.n, 16) || 'Guest', num(s.c, 0, 7) | 0, true), s: null, seen: {}, first: true, hi: playing }; people.set(p.id, a); playersAt = sendAt = 0 }
function leave(p) { const a = people.get(p.id); if (!a) return; picnics?.set(p.id, null); hud?.say('left', a.actor.name, a.actor.color); a.actor.remove(); people.delete(p.id); build?.set(p.id, null); refreshMen(); playersAt = 0 }
const wearSeg = (g) => snow.wear(g.x - g.dx * 7, g.z - g.dz * 7, g.x + g.dx * 7, g.z + g.dz * 7, g.w - 1.2, 5)

// ---- Getting around ------------------------------------------------------------------------------------------
const R = .32, earn = (n) => { save.cash += n }, spend = (n) => { if (net.admin) { audio.cash(); return true } if (save.cash < n) return false; save.cash -= n; audio.cash(); store.set(save); return true }, broke = (n) => !net.admin && save.cash < n, wallet = () => net.admin ? 'Admin: unlimited money.' : `You have $${Math.floor(save.cash)}.`
function control(dt) {
  const k = input.keys, on = (...c) => c.some(x => k.has(x)); let f = (on('KeyW', 'ArrowUp') ? 1 : 0) - (on('KeyS', 'ArrowDown') ? 1 : 0) - input.stick[1], s = (on('KeyA', 'ArrowLeft') ? 1 : 0) - (on('KeyD', 'ArrowRight') ? 1 : 0) - input.stick[0]; f = clamp(f, -1, 1); s = clamp(s, -1, 1); if (busy) f = s = 0
  if (me.frozen > 0) { me.frozen -= dt; if (me.frozen <= 0) { me.frozen = 0; me.chill = 0; puffs.burst(me.x, me.y + 1, me.z, 40, 5, .5); audio.splat(.5) } f = s = 0 } else me.chill = Math.max(0, me.chill - dt * .16)
  me.wave = Math.max(0, me.wave - dt); me.quick = Math.max(0, me.quick - dt); warmth(dt); if (soar) { glide(dt, f, s, on); me.speed = 0; me.vx = me.vz = 0; return } if (me.scope) { if (Math.abs(f) + Math.abs(s) > .3 || inn) stopScope(); else { me.speed = 0; me.vx = me.vz = 0; return } } if (me.seat) { if (Math.abs(f) + Math.abs(s) > .3 || on('Space')) standUp(); else { me.speed = 0; me.vx = me.vz = 0; return } }
  me.wade = !inn && !me.fly && build.count > 0 && build.at(Math.floor(me.x), Math.floor(me.y + .25), Math.floor(me.z))?.t === WATER; if (me.wade && me.speed > .8 && performance.now() > (me.splashAt || 0)) { me.splashAt = performance.now() + 380; audio.pop(820 + Math.random() * 360, .8, .14, .07, 'bandpass') }
  const run = me.fly ? 1.5 : on('ShiftLeft', 'ShiftRight') || Math.hypot(...input.stick) > .95 ? 1.7 : 1, d = inn ? 0 : snow.depth(me.x, me.z), v = (inn ? 2.9 : 4.3) * (inn ? Math.min(run, 1.35) : run) * (1 - clamp((d - 25) / 110, 0, .5) * GEAR.boots.val[save.gear.boots]) * (.78 + .22 * smooth(0, .3, me.warm)) * (me.quick ? 1.12 : 1) * (me.wade ? .6 : 1), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), l = Math.max(1, Math.hypot(f, s)), ice = !inn && city.kindAt(me.x, me.z) === K.ICE, skates = ice && save.skates === dayKey(), g = ice ? skates ? 1.55 : .7 : 1, q = Math.min(1, dt * (ice ? skates ? 2.2 : 1.2 : 10))
  if (ice !== !!me.onIce) { me.onIce = ice; if (ice && performance.now() > (me.iceSaid || 0)) { me.iceSaid = performance.now() + 60e3; hud.say(skates ? 'On the ice. Push off and glide.' : 'Slippery! Skates from the rental stall make it easy.') } }
  me.vx += ((-sy * f - cy * s) / l * v * g - me.vx) * q; me.vz += ((-cy * f + sy * s) / l * v * g - me.vz) * q; const x = me.x, z = me.z
  if (inn) inn.plan.solid.move(me, me.vx * dt, me.vz * dt, MOVE); else { city.move(me, me.vx * dt, me.vz * dt, R); for (const t of traffic.cars) if (Math.abs(me.x - t.x) + Math.abs(me.z - t.z) < 5) outOfBox(me, R, t.x, t.z, t.dx, t.dz, 2.35, .95); for (const m of men) if (Math.abs(me.x - m.x) < 1 && Math.abs(me.z - m.z) < 1) outOfCircle(me, R + .45, m.x, m.z); if (build.count) build.push(me, R, me.y) }
  // Friends are soft: you can squeeze past, but not stand inside each other.
  for (const a of people.values()) if (a.s && a.s.place === me.place && !a.s.sit) { const dx = me.x - a.s.x, dz = me.z - a.s.z, m = Math.hypot(dx, dz); if (m < .6 && m > .01) (inn ? inn.plan.solid : city).move(me, dx / m * (.6 - m) * Math.min(1, dt * 9), dz / m * (.6 - m) * Math.min(1, dt * 9), inn ? MOVE : R) }
  me.speed = Math.hypot(me.x - x, me.z - z) / Math.max(dt, .001); let gy = inn ? .012 : snow.ground(me.x, me.z) - Math.min(d * UNIT * .5, .3); if (!inn && build.count) gy = Math.max(gy, build.floor(me.x, me.z, me.y, R * .8))
  // Stepping onto a block top in the air lands you there; walking off one, you fall.
  if (me.gy !== undefined && Math.abs(gy - me.gy) > .25) me.hop = Math.max(0, me.hop + me.gy - gy); me.gy = gy; if (me.fly) { me.vy = ((on('Space') ? 1 : 0) - (on('ShiftLeft', 'ShiftRight') || input.down ? 1 : 0)) * 5.5; me.hop = clamp(me.hop + me.vy * dt, 0, TOP + 6 - gy) } else me.vy -= 15 * dt; me.hop = Math.max(0, me.hop + me.vy * dt * (me.fly ? 0 : 1)); if (!me.hop) me.vy = 0; if (on('Space') && !me.hop && !busy && !me.fly) me.vy = inn ? 3.2 : 5.4; me.y += (gy + me.hop - me.y) * Math.min(1, dt * 18)
  const aim = input.aim > 0 || (building && !inn), want = aim ? cam.yaw : me.speed > .4 ? Math.atan2(-me.vx, -me.vz) : me.yaw; me.yaw += angle(want - me.yaw) * Math.min(1, dt * 12); me.shovel = input.shovel && !me.frozen && !inn
  stepAt -= me.speed * dt; if (stepAt < 0 && !me.hop) { stepAt = inn ? .95 : 1.15; if (inn) audio.pop(320, 1.4, .06, .05, 'lowpass'); else if (!ice) { me.foot = -(me.foot || 1); const a = me.x + Math.cos(me.yaw) * .13 * me.foot, b = me.z - Math.sin(me.yaw) * .13 * me.foot; snow.press(a, b, .16, .42); if (d > 12) audio.step() } }
  if (me.shovel && (me.dig = (me.dig || 0) - dt) < 0) { me.dig = .42; const a = snow.shovel(me.x, me.z, me.yaw, GEAR.shovel.val[save.gear.shovel]); if (a > 0) { earn(a * .2); audio.pop(1700, 1, .2, .16); puffs.burst(me.x - Math.sin(me.yaw) * 1.4, .5, me.z - Math.cos(me.yaw) * 1.4, 10, 3, .28) } }
  if (input.aim > 0) input.aim = Math.min(1, input.aim + dt * 1.5)
}
// Winter is cold, but it only ever slows you a little. A warm room, a fire or a hot drink puts it right.
function warmth(dt) {
  me.hot = Math.max(0, me.hot - dt); if (me.hold === 'laptop' && !me.seat) me.hold = ''; if (me.hold === 'cup' && ((me.cupT = (me.cupT || 0) + dt) > 4 || !me.hot)) { me.hold = ''; me.cupT = 0 } const was = me.warm; me.warm = clamp(me.warm + dt * (!inn && nature.fireNear > .35 ? .05 * nature.fireNear : inn ? me.seat ? .16 : .08 : me.hot ? .05 : -(1 + sky.weather.storm * 1.6) / 330 * (save.hat ? .67 : 1)), 0, 1); if (was >= .25 && me.warm < .25) hud.say('You are getting chilly. A hot drink or a seat inside makes you cozy again.')
}
// ---- Going in and out ----------------------------------------------------------------------------------------
const fade = (on) => { $('fade').classList.toggle('on', on); return new Promise(r => setTimeout(r, calm ? 0 : 190)) }
async function goIn(p) { if (me.hold === 'stick') { me.hold = ''; me.toast = 0 } if (me.hold === 'kite') { me.hold = ''; hud.say('You wind in your kite before going in.') }
  if (busy || inn) return; busy = true; input.aim = 0; audio.bell(); try {
    await fade(true); const r = room(p); if (coming === p) coming = null; r.enter(); me.place = p.i; me.sx = p.x; me.sz = p.z; [me.x, me.z] = r.plan.enter; me.y = 0; me.hop = 0; me.vx = me.vz = 0; me.yaw = cam.yaw = 0; cam.pitch = .12; cam.near = .6; inn = r; me.basket = []; r.scene.add(marks); me.actor.moveTo(r.scene, indoorBody, indoor); r.update(Date.now() / 1000, U.uSky.value, calm); look(.016, 0); post.rush = true; await p.warming; await post.warm(r.scene); post.scene = r.scene; p.room = r; cam.pos.set(0, -99, 0)
  } finally { post.rush = busy = false; last = performance.now(); fade(false) } hud.big(p.n, KINDS[p.kind].what)
}
async function goOut() {
  if (busy || !inn) return; busy = true; audio.bell(); await fade(true); const p = inn.place; if (me.basket.length) hud.say('You put the shopping back.'); me.basket = []; if (me.hold === 'book') me.hold = ''; me.seat = null; inn = null; me.place = 0; me.x = p.x + p.nx * .4; me.z = p.z + p.nz * .4; city.move(me, 0, 0, R); me.y = snow.ground(me.x, me.z); me.vx = me.vz = 0; me.yaw = Math.atan2(-p.nx, -p.nz); cam.yaw = me.yaw + 1.2; cam.pitch = .2; me.actor.moveTo(scene); post.scene = scene; cam.pos.set(0, -99, 0); busy = false; last = performance.now(); fade(false)
}
const taken = (i) => inn.plan.taken.has(i) || [...people.values()].some(a => a.s?.place === me.place && a.s.sit && Math.hypot(a.s.x - inn.plan.seats[i].x, a.s.z - inn.plan.seats[i].z) < .4)
function sitDown(i) { const q = inn.plan.seats[i]; me.seat = q; me.x = q.x; me.z = q.z; me.yaw = q.yaw; me.y = q.y; me.hop = 0; me.vx = me.vz = 0; if (me.hold === 'book') { save.read++; hud.say(`You settle in with ${me.book}.`) } else if (me.hold === 'laptop') { hud.say('You open your laptop. Press E to start the focus timer.') } else if (q.fire) hud.say('The fire is lovely.') }
// Park benches: sit outside, watch the city, and study if you like. Getting cold is the price of the view.
const benchTaken = (b) => [...people.values()].some(a => a.s && !a.s.place && a.s.sit && Math.hypot(a.s.x - b.x, a.s.z - b.z) < (b.swing || b.hammock ? 1.1 : .5))
function sitBench(b) { goal('bench'); if (b.swing || b.hammock) { me.swingT = 0; if (b.swing) save.swung = 1; else save.lazed = 1; store.set(save) } me.seat = { x: b.x, z: b.z, y: b.h || .55, yaw: b.yaw, bench: b, out: b.out || { x: b.x - Math.sin(b.yaw) * .95, z: b.z - Math.cos(b.yaw) * .95 } }; me.x = b.x; me.z = b.z; me.yaw = b.yaw; me.y = b.h || .55; me.hop = 0; me.vx = me.vz = 0; hud.say(b.swing ? 'Up you go. You swing a little higher each time. Walk to hop off.' : b.hammock ? 'You climb into the hammock and it rocks gently. Press E to study here.' : b.picnic ? `You sit down at ${b.park}. Press E to study here.` : b.tree !== undefined ? 'You climb the rope ladder and sit on the edge of the deck, legs dangling. Press E to study up here.' : me.hot || me.warm > .7 ? `A bench in ${b.park}. Press E to study here.` : `A bench in ${b.park}. A little chilly, though: a hot drink or hand warmers help.`) }
const benchDesk = () => me.seat?.bench ? { n: me.seat.bench.park, x: me.seat.out.x, z: me.seat.out.z, i: -1 } : null
// The holiday market in Bryant Park.
function stall(s) {
  const st = STALLS[s.k], have = (name, what, label) => ({ name, what, label, off: true, do: () => {} })
  show(st.n, `${wallet()}${st.items.some(o => o.ornament) ? ` Ornaments of yours on the tree: ${save.ornaments}.` : ''}`, st.items.map(o => o.skates && save.skates === dayKey() ? have(o.name, 'You have skates for today', 'Got them') : o.hat && save.hat ? have(o.name, 'You have one. Warm ears', 'Yours') : o.ornament && save.ornaments >= 60 ? have(o.name, 'The tree is full of yours', 'Full') : affords(o, () => buy(o))))
}
function buy(o) {
  if (o.skates) { save.skates = dayKey(); hud.say('Skates on for today. Step onto the ice and glide.') }
  else if (o.warm) { pack({ n: o.name, warm: o.warm, quick: 0 }) }
  else if (o.food) { save.snacks += o.food; hud.say(`${o.name}, for later. ${coarse ? 'Tap Eat' : 'Press Q'} when you get chilly.`) }
  else if (o.warmers) { save.bag.warmers = (save.bag.warmers || 0) + 1; hud.say(`Hand warmers, in your bag. ${coarse ? 'Tap Bag' : 'Press I'} to use them.`) }
  else if (o.hat) { save.hat = true; hud.say('A wool hat. The chill gets to you a third slower now.') }
  else if (o.ornament) { save.ornaments++; props.park.hang?.(save.ornaments); hud.say(`You hang a glass ornament on the big tree. ${save.ornaments} of yours there now.`) }
  store.set(save)
}
function sitKey() {
  if (!playing || me.frozen || busy) return; if (me.seat) { standUp(); hud.say('You stand up.'); return }
  if (inn) { let d = 2.6, k = -1; inn.plan.seats.forEach((q, i) => { const e = Math.hypot(q.x - me.x, q.z - me.z); if (e < d && !taken(i)) { d = e; k = i } }); if (k >= 0) sitDown(k); else hud.say('No free seat nearby. Walk up to a chair.'); return }
  let d = 3.5, best = null; for (const b of props.park.benches) { const e = Math.hypot(b.x - me.x, b.z - me.z); if (e < d && !benchTaken(b)) { d = e; best = b } } const s = blockSeat(); if (s && (!best || s.d < d + .4)) sitBlock(s); else if (best) sitBench(best); else { hud.say('No bench nearby. Find one in a park, sit on the edge of a block, or sit inside a café or the library.') }
}
function standUp() { const q = me.seat; me.seat = null; if (me.hold === 'laptop') { me.hold = ''; hud.say('You close your laptop and put it in your bag.') } if (q.out) { me.x = q.out.x; me.z = q.out.z } me.y = q.out?.y ?? 0; me.gy = undefined }

// ---- What is within reach ------------------------------------------------------------------------------------
// Fills in `near`: what E does now, and the words for it.
function reach() {
  near = null; if (!playing || me.frozen || busy) return
  if (!inn) {
    if (me.seat) { near = me.hold === 'stick' ? { say: `Eat your marshmallow (${toastWord()})`, do: eatToast } : { say: F.phase === 'idle' ? 'Focus here' : 'Timer and music', do: studyMenu }; return }
    if (me.scope) { near = { say: 'Step back from the telescope', do: stopScope }; return }
    if (me.hold === 'stick') { near = { say: `Eat your marshmallow (${toastWord()})`, do: eatToast }; return }
    if (performance.now() < wishUntil) { near = { say: 'Make a wish', do: wish }; return }
    if (fishing) { near = fishing.bite ? { say: 'Reel it in!', do: reel } : { say: 'Reel in your line', do: () => stopFishing('You reel in your line.') }; return }
    let d = 2.1; for (const p of places) { const e = Math.hypot(p.x - me.x, p.z - me.z); if (e < d) { d = e; near = { say: `Go into ${p.n}`, do: () => goIn(p) } } } if (near) return
    const pk = props.park; d = 1.6; for (const s of pk.stalls) { const e = Math.hypot(s.at.x - me.x, s.at.z - me.z); if (e < d) { d = e; near = { say: `${STALLS[s.k].n}: have a look`, do: () => stall(s) } } } if (near) return
    d = 1.4; for (const b of pk.benches) { const e = Math.abs(b.x - me.x) + Math.abs(b.z - me.z); if (e < d * 1.5 && Math.hypot(b.x - me.x, b.z - me.z) < d && !benchTaken(b)) { d = Math.hypot(b.x - me.x, b.z - me.z); near = { say: b.swing ? 'Sit on the swing' : b.hammock ? 'Lie in the hammock' : b.picnic ? 'Sit on the blanket' : 'Sit on the bench', do: () => sitBench(b) } } } if (near) return
    d = 1.8; for (const s of pk.scopes || []) { const e = Math.hypot(s.x - me.x, s.z - me.z); if (e < d) { d = e; near = { say: 'Look through the telescope', do: () => startScope(s) } } } if (near) return
    if (fireNear() > .35 && !holding()) { near = { say: 'Toast a marshmallow', do: startToast }; return }
    const gf = !inn && giftNear(); if (gf) { near = { say: 'Open the gift', do: () => openGift(gf) }; return }
    if (!inn && performance.now() > fedAt && wild?.nearDuck(me.x, me.z, 7)) { near = { say: 'Feed the ducks', do: feedDucks }; return }
    const ac = !inn && acorns?.near(me.x, me.z); if (ac) { near = { say: 'Pick up the golden acorn', do: () => pickAcorn(ac) }; return }
    if (me.hold === 'jar' && !inn) { const f = nature.nearFly(me.x - Math.sin(me.yaw) * .45, me.y + 1.05, me.z - Math.cos(me.yaw) * .45, 2); if (f >= 0) { near = { say: (save.flies || 0) >= 6 ? 'The jar is full: let them go from your Bag' : `Catch a firefly (${save.flies || 0} of 6)`, do: () => catchFly(f) }; return } }
    const th = treehouses?.near(me.x, me.z); if (th) { near = { say: 'Climb up to the treehouse', do: () => climb(th) }; return }
    const ow = !inn && owls?.near(me.x, me.z); if (ow) { near = { say: 'Hoot at the owl', do: () => hootOwl(ow) }; return }
    const sp = !inn && strays?.near(me.x, me.z, 1.7); if (sp) { near = { say: 'Pet the ' + sp.n, do: () => patStray(sp) }; return }
    const lp = !inn && !me.dive && !me.hop && men.find(m => Math.hypot(m.x - me.x, m.z - me.z) < 1.8); if (lp) { near = { say: 'Jump into the leaf pile', do: () => diveIn(lp) }; return }
    const tr = performance.now() > shakeAt && autumn?.tree(me.x, me.z, 1.25); if (tr && !holding()) { near = { say: 'Shake the tree', do: () => shakeTree(tr) }; return }
    const c = (nature.near > .4 || build.waterN) && castSpot(); if (c) near = save.rod ? { say: c.y === undefined ? 'Cast your line (V skips a stone)' : 'Cast your line', do: cast } : c.y === undefined ? { say: 'Skip a stone (a fishing rod is $20 in your Bag)', do: skipStone } : { say: 'Fish here: a rod is $20 in your Bag', do: bag }; return
  }
  if (me.seat) { near = STUDY.has(inn.place.kind) ? { say: F.phase === 'idle' ? 'Focus here' : 'Timer and music', do: studyMenu } : { say: 'Stand up', do: standUp }; return } let d = 1.15; for (const s of inn.plan.spots) { const e = Math.hypot(s.x - me.x, s.z - me.z); if (e < d) { const a = at(s); if (a) { d = e; near = a } } }
  if (!near) { d = .95; inn.plan.seats.forEach((q, i) => { const e = Math.hypot(q.x - me.x, q.z - me.z); if (e < d && !taken(i)) { d = e; near = { say: me.hold === 'book' ? 'Sit down and read' : 'Sit down', do: () => sitDown(i) } } }) }
}
const affords = (o, go) => ({ name: o.name, what: o.what, label: `$${o.price}`, off: broke(o.price), do: () => { if (spend(o.price)) go() } })
function at(s) {
  if (s.id === 'piano') return { say: 'Play the piano', do: piano }
  if (s.id === 'napcat') return { say: 'Pet the sleeping cat', do: () => { const l = ['The cat purrs in its sleep.', 'One ear twitches. Still fast asleep.', 'The cat stretches, yawns and curls up again.', 'A small, sleepy purr.']; audio.pop(900, 2, .08, .06); me.warm = Math.min(1, me.warm + .05); hud.say(l[Math.random() * l.length | 0]) } }
  if (s.id === 'up' || s.id === 'down') return { say: s.id === 'up' ? 'Go upstairs' : 'Go downstairs', do: () => stairs(s.id === 'up') }
  if (s.id === 'door') return { say: 'Go out', do: goOut }; const kind = inn.place.kind, want = jobs.wants(me.place, s.id); if (want) return { say: want, do: () => { const st = jobs.step, ev = jobs.use(me.place, s.id); audio.pop(900, 1, .12, .15); if (st.list && ev?.got) hud.say(`${ev.got}: ${st.say ? 'done' : 'got it'}.`); errand(ev) } }
  if (kind === 'cafe' && s.id === 'counter') return { say: 'Look at the menu', do: counter }
  if (kind === 'pets') { if (s.id === 'counter') return { say: 'Adopt a pet', do: petShop }; const k = s.id.slice(4), n = { cat: 'cat', fox: 'fox', bunny: 'bunny', dog: 'dog', hedgehog: 'hedgehog', owl: 'owl', redpanda: 'red panda' }[k]; if (n) return { say: `Say hello to the ${n}`, do: () => greet(k) } }
  if (kind === 'books') { if (s.id === 'desk') return { say: 'Ask at the desk', do: () => show('The desk', 'Take a book from any shelf, then sit down to read. To get work done, sit in any chair and press E to start the focus timer.', [{ name: 'Study here', what: 'Show me a free chair', label: 'Show', do: () => hud.say('Any chair will do. Sit down, then press E.') }]) }; const n = s.id.slice(6); return { say: `Look at ${n}`, do: () => show(n, 'Pick one, find a chair, and read as long as you like.', BOOKS[n].map(([name, by, what]) => ({ name, what: `${by}. ${what}`, label: 'Take', do: () => { me.hold = 'book'; me.book = name; me.hot = 0; hud.say(`You take ${name}. Find a chair.`) } }))) } }
  if (s.id === 'gear') return { say: 'Look at winter gear', do: () => show('Winter gear', `${wallet()}`, Object.entries(GEAR).filter(([k]) => k !== 'shovel').map(([k, g]) => { const l = save.gear[k], price = g.cost[l]; return price === undefined ? { name: g.name, what: 'You have the best there is', label: 'Yours', off: true } : affords({ ...g, name: l ? `Better ${g.name.toLowerCase()}` : g.name, price }, () => { save.gear[k]++; store.set(save); hud.say(`${g.name}: on you go.`) }) })) }
  if (s.id === 'till') { const sum = me.basket.reduce((a, g) => a + GOODS[g], 0); return sum ? { say: `Pay $${sum} for ${me.basket.length} ${me.basket.length > 1 ? 'things' : 'thing'}`, do: () => { if (!spend(sum)) return hud.say('That is more than you have.'); save.snacks += me.basket.length; me.basket = []; store.set(save); hud.say(`In your pocket: ${save.snacks} to eat. ${coarse ? 'Tap Eat' : 'Press Q'} when you get chilly.`) } } : null }
  const g = s.id.slice(6); return GOODS[g] && me.basket.length < 6 ? { say: `Take ${g.toLowerCase()}, $${GOODS[g]}`, do: () => { me.basket.push(g); audio.pop(900, 1, .12, .15) } } : null
}
const show = (...a) => { release(); hud.offer(...a) }

// ---- The café counter ----------------------------------------------------------------------------------------
// Every drink stamps the coffee card, and the sixth is free. A shift behind the counter pays a wage, and tips for the right drinks.
const shiftAt = new Map(), WHO = ['Ana', 'Ben', 'Maya', 'Leo', 'Priya', 'Sam', 'Noor', 'Kai', 'Rosa', 'Theo']
function counter() {
  const p = inn.place, m = menu(p), free = save.stamps >= STAMPS - 1, rush = performance.now() - (shiftAt.get(p.i) ?? -1e9) < 90e3
  const card = free ? 'Your coffee card is full, so the next drink is free.' : `Coffee card ${'●'.repeat(save.stamps)}${'○'.repeat(STAMPS - 1 - save.stamps)}: the sixth drink is free.`
  show(`${p.n}: Christmas menu`, `${wallet()} ${card} Drinks tried: ${save.tried.length} of ${DRINKS.length + SPECIALS.length}.`, [
    ...m.drinks.map(k => { const row = { name: k.special ? `${k.name}, only here` : k.name, what: `${k.what}. ${effect(k)}.${save.tried.includes(k.name) ? '' : ' New to you.'}`, price: k.price }; return free ? { ...row, label: 'Free', do: () => pour(k, true) } : affords(row, () => pour(k, false)) }),
    { name: 'Coffee to go', what: `For your bag. Drink it whenever you like, wherever you are. You carry ${save.bag.coffee}`, label: '$4', off: broke(4) || save.bag.coffee >= 6, do: () => { if (save.bag.coffee < 6 && spend(4)) { save.bag.coffee++; store.set(save); hud.say(`Coffee to go, in your bag. ${coarse ? 'Tap Bag' : 'Press I'} to drink it.`); counter() } } },
    ...m.food.map(k => affords(k, () => { save.snacks++; store.set(save); hud.say(`${k.name}, for later. ${coarse ? 'Tap Eat' : 'Press Q'} when you get chilly.`) })),
    { name: 'Work a shift', what: rush ? 'The rush is over here. Come back in a minute, or try another café.' : 'Make five orders behind the counter. $8, and a tip for every right one, bigger if you are quick', label: 'Start', off: rush, do: () => shift(p, m.drinks) },
  ])
}
function pour(k, free) {
  save.stamps = free ? 0 : save.stamps + 1; const fresh = !save.tried.includes(k.name); if (fresh) save.tried.push(k.name)
  pack({ n: k.name, warm: k.warm, quick: k.quick || 0 }, `${free ? ' On the house.' : ''}${fresh ? ` New to you: ${save.tried.length} of ${DRINKS.length + SPECIALS.length} tried.` : ''}`)
}
// Customers say what they want, not what it is called. Closing the window ends the shift.
function shift(p, drinks) {
  const list = orders(drinks, 5); let n = 0, tips = 0, right = 0; shiftAt.set(p.i, performance.now())
  const next = () => {
    if (inn?.place !== p) return; if (n === list.length) { earn(8); save.shifts++; store.set(save); audio.cash(); hud.big('$' + (8 + tips), `${right} of ${list.length} orders right at ${p.n}`); return }
    const o = list[n], t = performance.now(), who = WHO[Math.random() * WHO.length | 0]
    show(`Order ${n + 1} of ${list.length}`, `${who} would like ${o.want.ask}.`, o.options.map(k => ({ name: k.name, what: '', label: 'Make', do: () => {
      const ok = k === o.want, tip = ok ? performance.now() - t < 6000 ? 4 : 2 : 0; n++; if (ok) { right++; tips += tip; earn(tip); audio.cash(); hud.say(`${k.name}, just right. $${tip} tip.`) } else hud.say(`Not quite. ${who} wanted ${o.want.name.toLowerCase()}.`); next()
    } })))
  }
  next()
}
function use() { reach(); if (near) near.do() }

// ---- Studying ------------------------------------------------------------------------------------------------
// Sit down in any café, library or bookshop and focus. The clock runs only while you sit, and every minute pays $1.
// Breaks are for walking outside; when one ends, the light shows the way back.
const STUDY = new Set(['cafe', 'books']), music = new Lofi()
music.mix = { fire: 0, wind: 0, street: 0, cafe: 0 }; music.vol = .55
{ const f = save.focus && typeof save.focus === 'object' ? save.focus : {}; save.focus = { total: num(f.total, 0, 1e7) | 0, days: f.days && typeof f.days === 'object' ? f.days : {} }; if (!STYLES[save.style] && save.style !== 'off') save.style = 'beats' }
let desk = null, aired = false, parked = false, wasUp = false
const F = new Focus(null, {
  minute() { const d = dayKey(); save.focus.days[d] = (save.focus.days[d] || 0) + 1; save.focus.total++; earn((me.hold === 'laptop' ? 1.5 : 1) + (mates.length ? .5 : 0)); goal('study'); if (mates.length) { goal('together'); save.focus.withFriends = (save.focus.withFriends || 0) + 1 } if (me.hold === 'laptop') goal('laptop'); net.set({ mt: save.focus.days[d] }) },
  done(kind, min, rest) {
    music.chime(kind); if (kind === 'focus') { aired = parked = false; hud.big(`${min} ${min === 1 ? 'minute' : 'minutes'} focused${mates.length ? ` with ${mates.length > 2 ? `${mates.length} friends` : mates.join(' and ')}` : ''}`, mates.length ? `Studying together paid $${(min * 1.5).toFixed(0)}. Take the ${rest} minute break outside together.` : `That paid $${min}. Now a ${rest} minute break: go for a walk outside.`); const idea = breakIdea(); if (idea) setTimeout(() => hud.say(`Break idea: ${idea}`), 4200) }
    else { hud.big('Break is over', `Head back to ${desk ? desk.n : 'a café or library'} and sit down.`); if (desk && me.place !== desk.i) way = desk }
    store.set(save)
  },
})
{ const t = save.timer; if (t && typeof t === 'object') F.preset(num(t.f, 1, 180, 25) | 0, num(t.b, 1, 60, 5) | 0, !!t.open) }
const radioOn = () => $('r-own').classList.contains('on'), seated = () => !!(inn ? me.seat && STUDY.has(inn.place.kind) : me.seat?.bench)
const today = () => save.focus.days[dayKey()] || 0
function studyMenu() {
  const p = inn?.place || benchDesk(), idle = F.phase === 'idle', song = save.style === 'off' ? 'No music' : STYLES[save.style].name
  const tune = { name: `Music: ${song}`, what: music.playing ? music.title || 'Playing' : 'Plays while you study', label: 'Change', do: () => { const k = [...Object.keys(STYLES), 'off'], n = k[(k.indexOf(save.style) + 1) % k.length]; save.style = n; store.set(save); if (!idle) tunes(); studyMenu() } }
  const head = `Today: ${today()} min. Streak: ${streak(save.focus.days)} ${streak(save.focus.days) === 1 ? 'day' : 'days'}. Studying pays ${me.hold === 'laptop' ? '$1.50 a minute with your laptop out' : '$1 a minute, $1.50 with your laptop out (I)'}.`
  if (idle) return show(p ? `Focus at ${p.n}` : 'Focus', `${head} The clock runs while you sit, and waits if you get up.`, [
    ...[[25, 5], [50, 10], [90, 20]].map(([f, b]) => ({ name: `${f} minutes`, what: `Then a ${b} minute break outside`, label: 'Start', do: () => go(f, b, false) })),
    ...together(), { name: 'No timer', what: 'Count up until you finish. The break fits how long you worked', label: 'Start', do: () => go(F.f, F.b, true) }, goalRow(), tune, soundRow(), weekRow(),
    ...(me.seat ? [{ name: 'Stand up', what: 'Or just walk off', label: 'Stand', do: standUp }] : [])])
  const rest = F.phase === 'break'
  show(rest ? 'On a break' : F.running ? `Focusing at ${p?.n || desk?.n}` : 'Paused', `${head} ${rest ? 'Walk outside for a bit.' : F.running ? 'Standing up pauses the clock.' : 'Sit down in any café or library to carry on.'}`, [
    rest ? { name: 'Skip the break', what: 'Start the next round now', label: 'Skip', do: () => F.skip(Date.now()) } : { name: 'Finish this round', what: 'The minutes so far still count. Then take a break', label: 'Finish', do: () => F.skip(Date.now()) },
    { name: 'Zen mode', what: 'Hide everything but the clock. Press Z or tap the clock to bring it back', label: zenOn ? 'Show all' : 'Hide', do: () => { $('d-offer').close(); zen() } },
    goalRow(), tune, soundRow(), ...(music.playing ? [{ name: 'Next song', what: '', label: 'Next', do: () => music.next() }] : []), weekRow(),
    { name: 'Stop studying', what: `You did ${today()} minutes today`, label: 'Stop', do: () => { F.stop(Date.now()); if (zenOn) zen(); tunes(); hud.say('Done for now. Well studied.') } }])
}
// What you are working on: in the clock at the top, and next to your name for friends while you focus.
const goalRow = () => ({ name: save.goal ? `Working on: ${save.goal}` : 'What are you working on?', what: 'Friends in your city see it next to your name while you focus', label: save.goal ? 'Change' : 'Set', do: askGoal })
function askGoal() { open('d-goal'); $('goal').value = save.goal; setTimeout(() => $('goal').select(), 30) }
// The last seven days, as bars.
const weekRow = () => { let n = 0; for (let i = 0; i < 7; i++) { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - i); n += save.focus.days[dayKey(d)] || 0 } return { name: 'Your week', what: `${n} minutes in the last 7 days`, label: 'Open', do: showWeek } }
function showWeek() {
  const days = []; let top = 1, tot = 0; for (let i = 6; i >= 0; i--) { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - i); const m = save.focus.days[dayKey(d)] || 0; days.push([d, m]); top = Math.max(top, m); tot += m }
  $('weeknote').textContent = `${tot} minutes in the last 7 days. Streak: ${streak(save.focus.days)} ${streak(save.focus.days) === 1 ? 'day' : 'days'}. All together: ${Math.round(save.focus.total || 0)} minutes.`
  $('weekbars').replaceChildren(...days.map(([d, m], i) => { const li = document.createElement('li'), a = document.createElement('span'), bar = document.createElement('i'), b = document.createElement('b'); a.textContent = i === 6 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' }); bar.style.width = `${m / top * 100}%`; b.textContent = m ? `${m} min` : '–'; li.append(a, bar, b); return li }))
  open('d-week')
}
function go(f, b, open) { F.preset(f, b, open); desk = inn?.place || benchDesk(); F.start(Date.now()); save.timer = { f, b, open }; store.set(save); tunes(); hud.say(open ? 'Focusing. Press E when you are done.' : `Focusing for ${f} minutes. Standing up pauses the clock.`) }
// The study music plays through a whole session, breaks too, and the radio waits.
function tunes() { const on = F.phase !== 'idle' && save.style !== 'off'; if (on && (!music.playing || music.style !== save.style)) music.play(save.style); else if (!on && music.playing) music.stop(); audio.setMusic(!on && radioOn()) }
// Runs a dozen times a second: the clock, the music, the pill at the top of the screen.
function study() {
  const now = Date.now(), sit = seated(), wantMix = F.phase === 'focus' || $('d-sounds').open; if (wantMix !== mixOn) applyMix(wantMix); music.pump(); F.tick(now); garden(now)
  if (F.phase === 'focus') { if (F.running && !sit) { const shown = F.spent > 2000; F.pause(now); if (shown) hud.say('Paused while you are up. Sit down anywhere to carry on.') } else if (!F.running && sit) { F.start(now); desk = inn ? inn.place : benchDesk() || desk; if (wasUp) hud.say('Back to it.') } wasUp = !sit }
  if (F.phase === 'break' && F.running && !inn && !aired) { aired = true; earn(3); audio.cash(); hud.say('Fresh air. $3 for taking a real break.') }
  if (F.phase === 'break' && F.running && !inn && aired && !parked && [K.PARK, K.ICE].includes(city.kindAt(me.x, me.z))) { parked = true; earn(2); audio.cash(); hud.say('A walk in the park. $2 more.') }
  hud.clock(F.phase === 'idle' ? null : { face: mmss(F.face(now), F.counting), what: F.phase === 'break' ? `Break: walk outside${mates.length ? ` with ${mates.length > 2 ? `${mates.length} friends` : mates.join(' and ')}` : ''}` : F.running ? `Focusing${save.goal ? ` on ${save.goal}` : ''}${mates.length ? ` with ${mates.length > 2 ? `${mates.length} friends` : mates.join(' and ')}` : desk ? ` at ${desk.n}` : ''}` : 'Paused: sit down to carry on', rest: F.phase === 'break' })
}
// Start studying, on the first screen: into the nearest café, onto a free seat (by the fire if one is free), and the timer.
async function studyNow() {
  begin(); if (!playing) return; const p = places.filter(q => q.kind === 'cafe').sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; if (!p) return
  await goIn(p); if (inn?.place !== p) return; const free = inn.plan.seats.map((q, i) => i).filter(i => !taken(i)), i = free.find(i => inn.plan.seats[i].fire) ?? free[0]; if (i === undefined) return
  sitDown(i); studyMenu()
}
// The Study button: open the timer, or show the way to somewhere to sit.
function studyHere() {
  if (F.phase !== 'idle' || seated()) return studyMenu(); if (inn && STUDY.has(inn.place.kind)) return hud.say('Find a free seat, sit down with E, then press E again.')
  const x = inn ? me.sx : me.x, z = inn ? me.sz : me.z, p = places.filter(q => STUDY.has(q.kind)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]; if (!p) return
  way = p; hud.say(`Follow the light to ${p.n}. Sit down inside and press E to start the timer.`)
}
// The bag: a laptop to work on and coffee to go. Take one out and you carry it; others see it in your hand.
function bag() {
  const b = save.bag, out = me.hold === 'laptop', sat = seated()
  show('Your bag', `${wallet()} ${out ? 'Your laptop is out.' : 'Sit down in a café, a library or on a park bench, then open your laptop on the table.'} Studying with it open pays $1.50 a minute instead of $1.`, [
    { name: 'Laptop', what: out ? sat ? 'Open on your lap. Start the focus timer from the seat' : 'Open on the table in front of you' : 'Your own, always in the bag', label: out ? 'Put away' : 'Take out', do: () => { if (out) { me.hold = ''; hud.say('Laptop back in the bag.') } else if (!me.seat) { hud.say('Sit down first, at a table or on a bench, then open your laptop there.') } else { if (me.hold === 'book') hud.say('You put the book back for later.'); me.hold = 'laptop'; audio.pop(700, 1, .08, .12); hud.say(sat ? 'You open your laptop. Press E to start the focus timer.' : 'Laptop open.') } bag() } },
    { name: 'Build with blocks', what: `${myBlocks.length} of ${MAX_BLOCKS} blocks used in this city. Outside, press B${coarse ? ' or tap Build' : ''}`, label: building ? 'Stop' : 'Build', do: () => toggleBuild() },
    { name: 'Share a build', what: 'Copy your builds here as a code for Discord, or paste a friend’s code to build it', label: 'Open', do: planDialog },
    ...(myBlocks.length ? [{ name: 'Clear your builds here', what: 'Takes away every block you placed in this city', label: 'Clear', do: () => show('Clear your builds?', `All ${myBlocks.length} blocks you placed in this city go, and cannot be put back.`, [{ name: 'Yes, clear them', what: 'Your builds in other cities stay', label: 'Clear', do: clearBuilds }]) }] : []),
    { name: 'Leaf album', what: `${LEAF_KINDS.filter(l => save.album?.[l[0]]).length} of ${LEAF_KINDS.length} leaves pressed. Shake trees to find more`, label: 'Open', do: leafAlbum },
    { name: 'Camera', what: 'Take a photo of the forest, your friends and your pet (K)', label: 'Photo', do: () => { $('d-offer').close(); setTimeout(photo, 250) } },
    save.rod ? { name: 'Fishing rod', what: 'Face the river and press E to cast. Catches pay on study breaks. See what you have caught', label: 'Journal', do: fishBook } : { name: 'A fishing rod', what: 'Fish in the river on your breaks. Catches pay, and fill your fish journal', label: '$20', off: broke(20), do: () => { if (spend(20)) { save.rod = 1; store.set(save); hud.big('You bought a fishing rod', coarse ? 'Face the river and tap Use to cast.' : 'Face the river and press E to cast.') } } },
    save.kite ? { name: 'Kite', what: me.hold === 'kite' ? 'Up in the air. It climbs higher when the wind picks up' : 'Fly it outside on a break. It climbs highest in the gusty wind', label: me.hold === 'kite' ? 'Wind in' : 'Fly', do: flyKite } : { name: 'A kite', what: 'Fly it in the park or by the river. It climbs high when the wind picks up', label: '$15', off: broke(15), do: () => { if (spend(15)) { save.kite = true; store.set(save); audio.cash(); bag() } } },
    save.guitar ? { name: 'Guitar', what: me.guitar ? 'Playing. Everyone near you hears the same tune' : inn ? 'Take it outside: a log by a campfire, a bench or a swing' : me.seat ? 'Play a tune here. Everyone near you hears it (J)' : 'Sit down outside first: a log by a campfire, a bench or a swing', label: me.guitar ? 'Stop' : 'Play', off: !me.guitar && (!!inn || !me.seat), do: toggleGuitar } : { name: 'A guitar', what: 'Play it by the campfire, on a bench or on a swing. Everyone near you hears the same tune', label: '$35', off: broke(35), do: () => { if (spend(35)) { save.guitar = true; store.set(save); audio.cash(); bag() } } },
    save.picnic ? { name: 'Picnic blanket', what: myPicnic ? 'Laid out. Friends can sit on it with you' : 'Lay it out on a clear patch of grass. Anyone can sit on it with you', label: myPicnic ? 'Pack up' : 'Lay out', off: !myPicnic && (!!inn || !!me.seat), do: picnicToggle } : { name: 'A picnic blanket', what: 'A checked blanket and a basket. Lay it out anywhere on the grass and friends can sit with you', label: '$12', off: broke(12), do: () => { if (spend(12)) { save.picnic = true; store.set(save); audio.cash(); bag() } } },
    save.jar ? { name: `Firefly jar${save.flies ? ` (${save.flies})` : ''}`, what: save.flies ? 'Glowing softly. Hold it after dark to catch more, or let them go' : 'Hold it after dark and catch fireflies (E) as they drift close', label: me.hold === 'jar' ? 'Put away' : 'Hold', off: !!inn && me.hold !== 'jar', do: () => { me.hold = me.hold === 'jar' ? '' : 'jar'; if (me.hold === 'jar' && !save.flies && nature.u.glow.value < .3) hud.say('The fireflies come out after dark. Hold the jar then and catch them as they drift close.'); bag() } } : { name: 'A glass jar', what: 'For catching fireflies after dark, and letting them go again', label: '$4', off: broke(4), do: () => { if (spend(4)) { save.jar = true; me.hold = 'jar'; store.set(save); audio.cash(); bag() } } },
    ...(save.jar && save.flies ? [{ name: 'Let the fireflies go', what: `Open the jar and watch ${save.flies === 1 ? 'it' : 'them'} drift away`, label: 'Open', off: !!inn, do: freeFlies }] : []),
    { name: 'Paper boat', what: 'Fold one, set it on the river, and watch it drift away downstream. Everyone by the water sees it', label: '$3', off: broke(3) || (b.boat || 0) >= 9, do: () => { if (spend(3)) { b.boat = (b.boat || 0) + 1; store.set(save); bag() } } },
    { name: 'River lantern', what: 'A paper lantern on a little float. Set it on the river and it drifts away glowing; loveliest after dark', label: '$3', off: broke(3) || (b.lantern || 0) >= 9, do: () => { if (spend(3)) { b.lantern = (b.lantern || 0) + 1; store.set(save); bag() } } },
    ...(b.lantern ? [{ name: `Set a lantern on the water (${b.lantern})`, what: inn ? 'Take it outside, down to the river' : boats?.bank(me.x, me.z) ? 'Light it and let it go' : 'Walk down to the river bank first', label: 'Let it go', off: !!inn || !boats?.bank(me.x, me.z), do: () => sail('lantern') }] : []),
    ...(b.boat ? [{ name: `Set a boat on the water (${b.boat})`, what: inn ? 'Take it outside, down to the river' : boats?.bank(me.x, me.z) ? 'Crouch at the edge and let it go' : 'Walk down to the river bank first', label: 'Set it down', off: !!inn || !boats?.bank(me.x, me.z), do: () => sail('boat') }] : []),
    { name: 'Sky lantern', what: 'A paper lantern to let go after dark. It floats up over the forest, and everyone sees it', label: '$5', off: broke(5) || (b.lantern || 0) >= 9, do: () => { if (spend(5)) { b.lantern = (b.lantern || 0) + 1; store.set(save); bag() } } },
    ...(b.lantern ? [{ name: `Let a lantern go (${b.lantern})`, what: inn ? 'Take it outside first' : sky.night < .35 ? 'Wait for dusk, so it glows' : 'Hold it up, and let it go', label: 'Let go', off: !!inn || sky.night < .35, do: letGo }] : []),
    { name: `Coffee to go${b.coffee ? ` (${b.coffee})` : ''}`, what: b.coffee ? 'Still hot. Cozy for four minutes, and a little quicker on your feet' : 'None left. Any café sells coffee to go', label: 'Drink', off: !b.coffee, do: sip },
    ...(b.cups || []).map((c, i) => ({ name: c.n, what: `Bought earlier. Cozy for ${Math.max(1, Math.round(c.warm / 60))} minutes${c.quick ? ', and quicker on your feet' : ''}`, label: 'Drink', do: () => { drinkCup(i); bag() } })),
    ...(b.warmers ? [{ name: `Hand warmers (${b.warmers})`, what: 'Ten cozy minutes', label: 'Use', do: () => { warmers(); bag() } }] : []),
    { name: save.pet ? `Your ${PETS.find(p => p?.k === save.pet).n.toLowerCase()}` : 'A pet', what: save.pet ? 'Trots after you everywhere. Others see it too' : 'Adopt a cat, a fox or a bunny that follows you around', label: save.pet ? 'Change' : 'Adopt', do: petShop },
    ...(save.hat ? [{ name: 'Wool hat', what: 'You are wearing it. The chill gets to you a third slower', label: 'Worn', off: true, do: () => {} }] : []),
    ...(save.snacks ? [{ name: `Snacks (${save.snacks})`, what: 'From the cafés and stalls. Warms you a little', label: 'Eat', do: () => { eat(); bag() } }] : []),
  ])
}
function pack(c, more = '') { goal('drink'); const b = save.bag; b.cups = [...(b.cups || []), c].slice(-12); store.set(save); hud.say(`${c.n}, in your bag.${more} ${coarse ? 'Tap Bag' : 'Press I'} to drink it.`) }
function drinkCup(i) { const b = save.bag, c = b.cups?.[i]; if (!c || me.frozen) return; b.cups.splice(i, 1); me.warm = c.warm >= 60 ? 1 : Math.min(1, me.warm + .5); me.hot = Math.max(me.hot, c.warm); if (c.quick) me.quick = Math.max(me.quick, c.quick); if (me.hold !== 'laptop') { me.hold = 'cup'; me.cupT = 0 } audio.sip(); store.set(save); hud.say(`${c.n}. Cozy for ${Math.max(1, Math.round(c.warm / 60))} minutes.`) }
function warmers() { const b = save.bag; if (!b.warmers || me.frozen) return; b.warmers--; me.hot = Math.max(me.hot, 600); me.warm = Math.min(1, me.warm + .3); store.set(save); hud.say('Hand warmers on. Ten cozy minutes.') }
function sip() { const b = save.bag; if (!b.coffee || me.frozen) return; b.coffee--; me.warm = Math.min(1, me.warm + .5); me.hot = Math.max(me.hot, 240); me.quick = Math.max(me.quick, 60); if (me.hold !== 'laptop') { me.hold = 'cup'; me.cupT = 0 } audio.sip(); store.set(save); hud.say(b.coffee ? `Coffee from your bag. ${b.coffee} left.` : 'Coffee from your bag. That was the last one.'); if ($('d-offer').open) bag() }
function eat() { if (!save.snacks || me.frozen) return; save.snacks--; me.warm = Math.min(1, me.warm + .4); audio.pop(1300, 1, .1, .12); hud.say(save.snacks ? `That helps. ${save.snacks} left.` : 'That helps. That was the last one.') }
function wave() { if (me.frozen) return; me.wave = 1.4; audio.hello() }
function errand(ev) {
  if (!ev) return; if (ev.done) { earn(ev.pay); save.jobs++; audio.cash(); goal('errand'); hud.big('$' + ev.pay, ev.done.kind === 'dig' ? `The door at ${ev.done.dest} is clear` : ev.done.steps.at(-1).place ? 'All done' : `Delivered to ${ev.done.dest}`); store.set(save) } else if (ev.next) { audio.cash(); hud.say(ev.next.text + '.') } else if (ev.fresh) { audio.hello(); hud.say(`New errand: ${ev.fresh.title}. $${ev.fresh.pay}`) }
}

// ---- Snowballs and snowmen -----------------------------------------------------------------------------------
function throwBall() {
  const p = input.aim; input.aim = 0; if (!p || me.frozen || inn) return; const pw = 13 + p * 17, hx = me.x + Math.cos(cam.yaw) * .3, hy = me.y + 1.55, hz = me.z - Math.sin(cam.yaw) * .3
  // It goes to what the ring is on: the ground, or a point 13 m out. The extra height makes up for the fall on the way.
  const o = camera.position, d = camera.getWorldDirection(new THREE.Vector3()), r = d.y < -.02 ? Math.min(13, (o.y - me.y - .3) / -d.y) : 13, dx = o.x + d.x * r - hx, dz = o.z + d.z * r - hz, l = Math.hypot(dx, dz) || 1, up = clamp(Math.atan2(o.y + d.y * r - hy, l) + 5.5 * l / (pw * pw), -.9, 1), c = Math.cos(up) * pw
  const b = [++throwSeq, r2(hx), r2(hy), r2(hz), r2(dx / l * c), r2(Math.sin(up) * pw), r2(dz / l * c)]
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
        if (b.from !== 'me' && !inn && test(me.x, me.y, me.z, .62)) { hit = true; if (!me.frozen) { me.chill++; cam.shake = .5; if (me.chill >= 3.4) { me.frozen = 3.2; me.chill = 4; hud.big('Buried in leaves', 'You climb out in three seconds') } net.set({ hb: [++hitSeq, b.from, me.frozen ? 1 : 0] }) } }
        for (const a of people.values()) if (a.id !== b.from && a.s && !a.s.place && test(a.s.x, a.s.y, a.s.z, .62)) hit = true
        for (const t of traffic.cars) if (Math.abs(b.x - t.x) + Math.abs(b.z - t.z) < 4 && b.y < 1.6 && Math.abs((b.x - t.x) * t.dx + (b.z - t.z) * t.dz) < 2.3 && Math.abs((b.x - t.x) * t.dz - (b.z - t.z) * t.dx) < .95) hit = true
        for (const m of men) if (test(m.x, m.y, m.z, .6)) hit = true
      }
    }
    if (hit) { puffs.burst(b.x, b.y, b.z, 16, 3.4, .26); const d = Math.hypot(b.x - me.x, b.z - me.z); if (d < 40) audio.splat(.32 * (1 - d / 45)); shots.splice(i, 1) }
  }
  balls.count = shots.length; shots.forEach((b, i) => put(balls, i, b.x, b.y, b.z)); balls.instanceMatrix.needsUpdate = true
}
let myMen = []
function buildMan() { if (inn || me.frozen) return; const x = r2(me.x - Math.sin(me.yaw) * 1.5), z = r2(me.z - Math.cos(me.yaw) * 1.5); if (city.wall(x, z) < .6) return; if (snow.depth(x, z) < 16) { hud.say('Not enough leaves here for a pile. Try somewhere leafier.'); return } myMen = [...myMen.slice(-5), [x, z, r2(me.yaw + Math.PI)]]; net.set({ sm: myMen }); snow.press(x, z, 1.3, .3); puffs.burst(x, .8, z, 30, 3, .4); audio.splat(.4); refreshMen() }
function refreshMen() { men.length = 0; if (!menMesh) return; const add = (l) => { if (Array.isArray(l)) for (const m of l.slice(0, 6)) if (Array.isArray(m) && men.length < 80) { const x = num(m[0], -500, 500), z = num(m[1], -500, 500); men.push({ x, z, y: snow.ground(x, z) - .1, yaw: num(m[2], -9, 9) }) } }; add(myMen); for (const p of net.peers.values()) add(p.s.sm); for (const w of parkPiles) if (!w.flat && men.length < 80) men.push({ x: w.x, z: w.z, y: snow.ground(w.x, w.z) - .1, yaw: w.yaw, w }); menMesh.count = men.length; men.forEach((m, i) => put(menMesh, i, m.x, m.y, m.z, m.yaw)); menMesh.instanceMatrix.needsUpdate = true }

// ---- Other players -------------------------------------------------------------------------------------------
function others(dt, t) {
  for (const [id, a] of people) {
    const s = net.peers.get(id)?.s; if (!s) continue; { const k = Array.isArray(s.pc) ? s.pc.join() : ''; if (k !== (a.pc || '')) { a.pc = k; picnics.set(id, Array.isArray(s.pc) && s.pc.length === 4 && s.pc.every(Number.isFinite) ? [clamp(s.pc[0], -505, 505), clamp(s.pc[1], -505, 505), s.pc[2], s.pc[3] | 0] : null, str(s.n, 16) || 'A friend'); if (me.seat?.bench?.picnic === id) { standUp(); hud.say(`${a.actor.name} packs up the picnic.`) } } } a.actor.setLook((s.ad ? '★ ' : '') + (str(s.n, 16) || 'Guest'), num(s.c, 0, 7) | 0, num(s.d, 0, 5) | 0); a.actor.setPet(PETS[s.pt]?.k || ''); a.actor.setPetName(str(s.pn, 14)); if (s.bk !== a.bk) { a.bk = s.bk; build.set(id, unpackBlocks(s.bk)) } if (s.pe && s.pe !== a.pe) { a.pe = s.pe; a.actor.petHearts() } if (a.ln === undefined) a.ln = Array.isArray(s.ln) ? s.ln[0] : 0; else if (Array.isArray(s.ln) && s.ln[0] !== a.ln) { a.ln = s.ln[0]; if (a.s && !a.s.place && lights) lights.lantern(a.s.x, (a.s.y || 0) + 1.7, a.s.z, num(s.ln[1], 0, 4294967295)) } if (a.lp === undefined) a.lp = Array.isArray(s.lp) ? s.lp[0] : 0; else if (Array.isArray(s.lp) && s.lp[0] !== a.lp) { a.lp = s.lp[0]; const x = num(s.lp[1], -600, 600), z = num(s.lp[2], -600, 600), d = Math.hypot(x - me.x, z - me.z); if (!inn && d < 70) { puffs.burst(x, .5, z, 60, 4.2, .45); audio.splat(.6 * (1 - d / 70)) } const w = parkPiles.find(p => Math.hypot(p.x - x, p.z - z) < .6); if (w) { w.flat = performance.now() + 30000; refreshMen() } } if (a.fr === undefined) a.fr = Array.isArray(s.fr) ? s.fr[0] : 0; else if (Array.isArray(s.fr) && s.fr[0] !== a.fr) { a.fr = s.fr[0]; const x = num(s.fr[1], -600, 600), z = num(s.fr[2], -600, 600); if (!inn && Math.hypot(x - me.x, z - me.z) < 80) nature.release(x, 1.4, z, num(s.fr[3], 1, 6) | 0) } if (a.ho === undefined) a.ho = Array.isArray(s.ho) ? s.ho[0] : 0; else if (Array.isArray(s.ho) && s.ho[0] !== a.ho) { a.ho = s.ho[0]; const o = owls?.list[num(s.ho[1], 0, 30) | 0], d = Math.hypot(num(s.ho[2], -600, 600) - me.x, num(s.ho[3], -600, 600) - me.z); if (!inn && d < 60) { audio.hoot(.09 * (1 - d / 60), 330, 0, true); if (o) setTimeout(() => owls.call(o, 0, .1 * Math.max(.15, 1 - Math.hypot(o.x - me.x, o.z - me.z) / 70)), 1300) } } if (a.sk === undefined) a.sk = Array.isArray(s.sk) ? s.sk[0] : 0; else if (Array.isArray(s.sk) && s.sk[0] !== a.sk) { a.sk = s.sk[0]; const x = num(s.sk[2], -600, 600), z = num(s.sk[3], -600, 600), an = num(s.sk[4], -7, 7); if (!inn && Math.hypot(x - me.x, z - me.z) < 70) { stones.throw(x + Math.sin(an) * .5, 1.1, z + Math.cos(an) * .5, an, num(s.sk[1], 0, 4294967295) >>> 0, false); a.actor.throwT = 1 } } if (a.pb === undefined) a.pb = Array.isArray(s.pb) ? s.pb[0] : 0; else if (Array.isArray(s.pb) && s.pb[0] !== a.pb) { a.pb = s.pb[0]; if (!inn) boats.add(num(s.pb[2], -600, 600), num(s.pb[3], -600, 600), num(s.pb[1], 0, 4294967295) >>> 0, s.pb[4] === 1 ? 'lantern' : 'boat') } if (a.gt === undefined) a.gt = Array.isArray(s.gt) ? s.gt[0] : 0; else if (Array.isArray(s.gt) && s.gt[0] !== a.gt) { a.gt = s.gt[0]; const d = a.s ? Math.hypot(a.s.x - me.x, a.s.z - me.z) : 99; if (!inn && a.s && !a.s.place && d < 40) { a.actor.notes(); a.gtUntil = strum(num(s.gt[1], 0, 4294967295), num(s.gt[2], 0, 1e6) | 0, (1 - d / 40) ** 1.4, a.gtUntil || 0) } } if (a.pi === undefined) a.pi = Array.isArray(s.pi) ? s.pi[0] : 0; else if (Array.isArray(s.pi) && s.pi[0] !== a.pi) { a.pi = s.pi[0]; a.actor.notes(); if (inn && a.s?.place === me.place) phrase(num(s.pi[1], 0, 4294967295), .6) } if (a.hi && s.n) { a.hi = false; hud.say('joined the city', a.actor.name, a.actor.color) } if (a.t0 !== s.t0) { a.t0 = s.t0; adoptClock(s.t0) }
    if (Array.isArray(s.p) && s.p.length >= 9 && s.p.every(Number.isFinite)) a.track.push(s.p.map((v, i) => i < 2 ? clamp(v, -500, 500) : i === 2 ? clamp(v, -1, 60) : i === 4 ? clamp(v, -12, 12) : i === 5 ? clamp(v | 0, 0, places.length * 2) : v))
    if (a.sm !== s.sm) { a.sm = s.sm; refreshMen() }
    const q = a.track.get(); if (!q) { a.actor.root.visible = false; a.first = false; continue } const fl = num(s.p[6], 0, 1023) | 0; q.frozen = !!(fl & 2); q.shovel = !!(fl & 4); q.aim = !!(fl & 8); q.sit = !!(fl & 16); q.wave = !!(fl & 32); q.hold = fl & 512 ? 'guitar' : fl & 1 ? 'jar' : ['', 'cup', 'book', 'bag', 'laptop', 'rod', 'stick', 'kite'][fl >> 6 & 7] || ''; if (q.hold === 'jar') a.actor.jarGlow(nature.u.glow.value * .6); q.emote = a.emote && a.emote.until > performance.now() && Math.abs(q.speed) < .6 ? a.emote.k : ''; q.wide = GEAR.shovel.val[num(s.w, 0, 2) | 0]
    // Their boots and shovel move the same snow here that they move on their screen.
    const o = a.s; if (o && !q.place && !o.place) { const d = Math.hypot(q.x - o.x, q.z - o.z); if (d < 8 && (a.step = (a.step || 0) - d) < 0) { a.step = 1.1; snow.press(q.x, q.z, .17, .42) } } if (q.shovel && !q.place && (a.dig = (a.dig || 0) - dt) < 0) { a.dig = .42; snow.shovel(q.x, q.z, q.yaw, q.wide) }
    a.s = q; const here = q.place === me.place; a.actor.root.visible = here; if (here) { inn ? a.actor.moveTo(inn.scene, indoorBody, indoor) : a.actor.moveTo(scene); a.actor.petOnTable = !!inn; a.actor.update(dt, q, t) } const d = here ? Math.hypot(q.x - me.x, q.z - me.z) : 999; const near = here ? Math.hypot(q.x - camera.position.x, q.z - camera.position.z) : 999; a.actor.tag.material.opacity = clamp(1.6 - d / 320, 0, 1) * clamp((near - 1.6) / 1.4, 0, 1); a.actor.tag.scale.set(inn ? .95 : 1.9, inn ? .2 : .4, 1)
    const ev = (k, f) => { const v = s[k]; if (!Array.isArray(v)) return; if (a.seen[k] !== v) { const old = a.seen[k]; a.seen[k] = v; if (!a.first) f(v, Array.isArray(old) ? old : null) } }
    ev('b', (v) => { for (const b of v.slice(-4)) if (Array.isArray(b) && b.length === 7 && b.every(Number.isFinite) && b[0] > (a.ball || 0)) { a.ball = b[0]; if (!q.place && Math.hypot(b[1] - q.x, b[3] - q.z) < 14 && Math.hypot(b[4], b[5], b[6]) < 34) { launch(b, id); a.actor.throwT = 1 } } })
    if (s.ft !== a.ft) { const was = a.ft; a.ft = s.ft; if (Array.isArray(s.ft) && s.ft[0] === 1 && !(Array.isArray(was) && was[0] === 1) && F.phase === 'idle') { const left = Math.round((num(s.ft[1], 0, 9e15) - Date.now()) / 60e3); if (left >= 2) hud.say(was === undefined ? `is focusing, ${left} minutes left. Sit down and press E to join in.` : `started a ${num(s.ft[2], 1, 180) | 0} minute focus. Sit down and press E to join in.`, a.actor.name, a.actor.color) } }
    ev('m', (v) => { const m = str(v[1], 100); if (m) { hud.say(m, a.actor.name, a.actor.color); a.actor.say(m) } }); ev('em', (v) => { const e = EMOTES[num(v[1], 0, EMOTES.length - 1) | 0]; if (e) a.emote = { k: e.k, until: performance.now() + e.s * 1000 } }); ev('fc', (v) => { const f = FISH[num(v[1], 0, FISH.length - 1) | 0]; if (f && !f.junk) hud.say(`caught a ${f.n.toLowerCase()}, ${num(v[2], 1, 200) | 0} cm`, a.actor.name, a.actor.color) }); ev('hb', (v) => { if (v[1] === net.id) { save.hits++; earn(v[2] ? 10 : 2); hud.say(v[2] ? `You buried ${a.actor.name} in leaves. $10` : `Hit ${a.actor.name}. $2`); audio.cash() } }); if (q.wave && !a.waved && d < 40) audio.hello(); a.waved = q.wave
    a.first = false
  }
}
// A bag while you carry someone's order, otherwise your drink or your book.
const holding = () => { const j = jobs.job; return me.hold || (me.basket.length || (j && j.kind !== 'dig' && j.i > (j.kind === 'books' ? -1 : 0) && jobs.step.timed) ? j?.kind === 'books' ? 'book' : 'bag' : '') }
let mine = null, lastSky = ''
function publish(now) {
  // With nobody else here, one word every second and a half is enough for whoever comes next.
  if (now < sendAt) return; sendAt = now + (net.peers.size ? 66 : 1500); const fl = (me.frozen ? 2 : 0) | (me.shovel ? 4 : 0) | (input.aim ? 8 : 0) | (me.seat ? 16 : 0) | (me.wave ? 32 : 0) | (me.guitar ? 512 : 0) | (holding() === 'jar' ? 1 : 0) | Math.max(0, ['', 'cup', 'book', 'bag', 'laptop', 'rod', 'stick', 'kite'].indexOf(holding())) << 6, p = [r2(me.x), r2(me.z), r2(me.y), r2(me.yaw), r2(me.speed), me.place, fl, 0], key = p.join(); if (key === mine && now < (me.beat || 0)) return; mine = key; me.beat = now + 1500; me.seq = (me.seq + 1) % 1e6; const patch = { p: [...p, me.seq] }
  const add = (k, v) => { const j = JSON.stringify(v); if ((publish.last ||= {})[k] !== j) { publish.last[k] = j; patch[k] = v } }; add('w', save.gear.shovel); add('k', Math.floor(save.cash / 5) * 5); add('g', F.phase === 'idle' ? 0 : F.phase === 'break' ? 1 : [2, save.goal]); net.set(patch)
}

// ---- Camera --------------------------------------------------------------------------------------------------
const T = new THREE.Vector3(), W = new THREE.Vector3()
function look(dt, t) {
  if (!playing) { cine(t); return } if (cineOn) { cineOn = false; $('cine').style.opacity = 0 }
  if (me.scope) return scopeLook(dt)
  if (soar) return soarLook(dt)
  if (building && !inn) return eyes(dt)
  const aim = input.aim > 0, sit = !!me.seat, dist = inn ? sit ? 3.1 : 3.9 : me.seat?.bench?.tree !== undefined ? 1.75 : aim ? 3.3 : 5, h = sit ? 1.05 : inn ? 1.55 : 1.75, sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), side = aim ? .75 : inn ? .5 : .35, cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch); T.set(me.x, me.y + h, me.z)
  { const f = inn ? inn.plan.solid.ray(T.x, T.y, T.z, cy, 0, -sy, side) : city.ray(T.x, T.z, cy, -sy, side); T.x += cy * Math.min(side, f); T.z -= sy * Math.min(side, f) } const far = inn ? inn.plan.solid.ray(T.x, T.y, T.z, sy * cp, sp, cy * cp, dist) : Math.min(city.ray(T.x, T.z, sy * cp, cy * cp, dist), blockRay(T, sy * cp, sp, cy * cp, dist)), free = clamp(far / dist, .1, 1)
  cam.near = free < cam.near ? free : cam.near + (free - cam.near) * Math.min(1, dt * 3); const d = dist * cam.near; W.set(T.x + sy * cp * d, T.y + sp * d, T.z + cy * cp * d); if (!inn) W.y = Math.max(W.y, snow.ground(W.x, W.z) + .4); else W.y = Math.max(.25, W.y); if (cam.pos.distanceTo(W) > 30) cam.pos.copy(W); else cam.pos.lerp(W, Math.min(1, dt * (inn ? 22 : 16))); camera.position.copy(cam.pos); me.actor.root.visible = d > 1.3 || !!me.frozen
  cam.shake *= Math.exp(-dt * 6); if (!calm) { camera.position.x += (Math.random() - .5) * cam.shake * .5; camera.position.y += (Math.random() - .5) * cam.shake * .5 } T.x -= sy * 3; T.z -= cy * 3; T.y -= sp * 1.2 - .1; camera.lookAt(T); const fov = aim ? 54 : inn ? 66 : 62; if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix() }
}

// Out in the city: everything moves.
function street(dt, t, sec) {
  flyBalls(dt); look(dt, t); cull(camera); const f = soar ? soarAt() : playing ? me : { x: camera.position.x, z: camera.position.z - 25 }, block = []; block.x = f.x; block.z = f.z; if (playing) block.push([me.x, me.z]); for (const a of people.values()) if (a.s && !a.s.place) block.push([a.s.x, a.s.z])
  traffic.update(t, dt, .36, block, snow); traffic.tracks(f.x, f.z, snow, dt); props.walk(t, snow, f.x, f.z); props.setSignals(avenueGreen(t), amber(t)); wear(dt)
  snow.fall(dt, sky.weather.fall, f.x, f.z); snow.upload(renderer, tSnow); sky.update(dt, dayTime(), camera, f, sky.px || 700, weatherAt(sec)); if (soar) { scene.fog.density *= lerp(1, .38, clamp((soar.y - snow.ground(soar.x, soar.z) - 8) / 90, 0, 1)); tags() } else if (tagsOn) tags(); Actor.rain = props.rain = sky.rainAmt; Actor.wind = sky.weather?.storm || 0; ground.follow(f.x, f.z); puffs.u.col.value.copy(sky.fill.color).lerp(sky.sun.color, .3).multiplyScalar(lerp(1.15, .75, sky.night)); puffs.update(dt); nature.update(dt, t, f, sky.night, sky.weather, sky.px || 700); if (playing) wild.update(dt, t, me, me.speed > 5.2, sky.night); if (build.doorList.length) build.doors(dt, [me, ...[...people.values()].map(p => p.actor.root.position)]); build.fire(dt, me, sky.px || 700); build.tick(dt); if (build.count && (build.version !== flatV || t > flatAt)) flattenBuilds(t)
  if (frames++ % (lean ? 16 : [9, 4, 2][quality]) === 0) renderer.shadowMap.needsUpdate = true; approach()
}
// A few steps from a door the room behind it is made ready, a little each frame, so going in does not stop the picture.
let coming = null
function approach() {
  if (!playing || busy) return; if (!coming) { let d = 196; for (const p of places) { const e = (p.x - me.x) ** 2 + (p.z - me.z) ** 2; if (e < d && !(p.room && !p.room.gone)) { d = e; coming = p } } if (!coming) return }
  const r = prepare(coming); if (r.work(2.5)) { const p = coming; coming = null; p.room = r; p.warming = post.warm(r.scene, 4) }
}
// Indoors the city waits: no traffic, no crowd, no snow to move. Only the light outside goes on changing.
function within(dt, t, sec) { shots.length = 0; look(dt, t); sky.update(dt, dayTime(), camera, { x: me.sx, z: me.sz }, sky.px || 700, weatherAt(sec)); inn.update(t, U.uSky.value, calm) }
// Every so often one street and one stretch of pavement is walked and driven clear again.
let wearN = 0
function wear(dt) { if ((wearAt -= dt) > 0) return; wearAt = .35; const a = city.segs[wearN % city.segs.length], b = props.paths[wearN % props.paths.length]; wearN++; if (a) wearSeg(a); if (b) snow.wear(...b.p, ...b.q, 1.7, 26) }

// ---- The frame -----------------------------------------------------------------------------------------------
let rest = 0
function loop(now) { requestAnimationFrame(loop); rest = pause({ playing, focused: document.hasFocus(), battery: coarse || power.battery }); if (now - last < rest) return; const t = performance.now(); try { frame(now); stats.cpu += (performance.now() - t - stats.cpu) * .04 } catch (e) { if (!loop.err) { loop.err = e; console.error(e) } } }
const stats = { fps: 60, ms: 16, cpu: 5 }; let frames = 0, lean = false; const tuner = new Tuner(60)
function frame(now, once) {
  const dt = once ? .016 : clamp((now - last) / 1000, .001, .1); const raw = now - last; if (!once) { stats.ms += (raw - stats.ms) * .04; stats.fps = 1000 / stats.ms } last = now
  const t = Date.now() / 1000, sec = clock(); U.uTime.value = t % 3600; sky.weather = weatherAt(sec)
  if (playing) { if (!once) control(dt); me.actor.petOnTable = !!inn; if (me.hold === 'jar') me.actor.jarGlow(Math.min(1, (save.flies || 0) / 6) * nature.u.glow.value); me.actor.update(dt, { x: me.x, y: me.y, z: me.z, yaw: me.yaw, speed: me.speed, frozen: me.frozen > 0, shovel: me.shovel, aim: input.aim > 0, sit: !!me.seat, wave: me.wave > 0, hold: me.guitar ? 'guitar' : holding(), toast: me.toast, emote: myEmote(), tug: !!fishing?.bite }, t); if (me.actor.tag) { me.actor.tag.scale.set(inn ? .8 : 1.3, inn ? .167 : .27, 1); me.actor.tag.material.opacity = .85; me.actor.tag.visible = !inn && me.seat?.bench?.tree !== undefined ? false : true } }
  others(dt, t); if (lights) { lights.px.value = sky.px || 700; lights.update(dt, t, dayTime(), camera, props.park.fires, !!inn); newYear(t) } if (balloons && !inn) { balloons.update(dt, t, sky.night || 0, me); boats.update(dt, t, sky.night || 0) } if (autumn) { autumn.update(dt, t, sky.night || 0, me, !!inn); treehouses.update(sky.night || 0); owls.update(dt, sky.night || 0, me, !!inn); strays.update(dt, t); if (performance.now() > acornAt) { acornAt = performance.now() + 2000; acorns.place(dayKey(), todayAcorns().got); if (parkPiles.some(w => w.flat && performance.now() > w.flat)) { for (const w of parkPiles) if (w.flat && performance.now() > w.flat) w.flat = 0; refreshMen() } } acorns.update(t); stones.update(dt, playing && !inn ? me : null) } if (!inn) swings(dt); if (me.dive) diving(dt); if (me.guitar) guitarTick(); inn ? within(dt, t, sec) : street(dt, t, sec); if (playing) { play(dt, now, t); fishFrame(dt, t); aimBlocks(); publish(now) } else cap.tick(dt); if (snapWanted && building) { build.show(null, null); build.hand.visible = false } post.render(); if (snapWanted) snap()
  // Machines that cannot keep up get fewer pixels before they get a slideshow. If pixels were not the problem, they do without the glow.
  if (!once && playing && rest < 20 && tuner.feed(raw)) { if (tuner.scale < .7) post.enabled = false; size() } else if (!lean && tuner.done && tuner.scale > .7 && stats.cpu > 9) { lean = true; post.enabled = false }
}
let warned = 0, turn = 0
// Where the arrow and the light point: the place you picked on the list, or the next step of the errand.
function target() {
  if (way) { if (me.place === way.i || (!inn && Math.hypot(way.x - me.x, way.z - me.z) < 2.5)) way = null; else return inn ? exit() : { x: way.x, z: way.z } } const s = jobs.step; if (!s) return null
  if (!s.place) return inn ? exit() : s; if (s.place !== me.place) { if (inn) return exit(); const p = placeAt(s.place); return { x: p.x, z: p.z } } const id = s.list ? 'shelf:' + s.list.find(n => !s.got.includes(n)) : s.spot, q = inn.plan.spots.find(o => o.id === id); return { x: q.mx, y: q.my + .55, z: q.mz, spot: true }
}
const exit = () => { const q = inn.plan.spots.at(-1); return { x: q.mx, y: 2.5, z: q.mz - .3, spot: true, out: true } }
let bowSaid = 0
function play(dt, now, t) {
  badges(now)
  if (me.hold === 'stick') toastTick(dt)
  if (me.hold === 'kite' && !inn && (kiteT += dt) >= 60) { kiteT -= 60; goal('kite') }
  { const sw = sky.u.shoot.value.w; if (sw !== wishW) { wishW = sw; if (!inn && sw > 0) { wishUntil = performance.now() + 6000 } } }
  errand(jobs.update(dt, me)); const j = jobs.job, w = sky.weather, to = target(); if (w.soon && !warned) { warned = 1; hud.say('Gusty wind coming. A good time to be indoors.') } if (w.name !== lastSky) { const sm = lastSky && !inn && ({ 'Light snow': 'Light snow is starting to fall.', 'Clear skies': 'The sky clears.', 'Cherry blossom shower': 'Cherry blossoms drift down.', 'Soft rain': 'A soft rain starts. A good time for a café.', 'Gusty wind': save.kite && me.hold !== 'kite' ? 'The wind is up: a good time to fly your kite (I, then Fly).' : '', 'Falling leaves': 'Maple leaves start to fall again.' })[w.name]; if (sm) hud.say(sm); lastSky = w.name } if (w.storm > .5) warned = 0; if (w.bow > .5 && !bowSaid && !inn && sky.night < .4) { bowSaid = 1; hud.say('A rainbow over the forest, away from the sun.'); if (!save.rainbow) { save.rainbow = 1; store.set(save) } } else if (!w.bow) bowSaid = 0
  beacon.visible = !!to && !inn && Math.hypot(to.x - me.x, to.z - me.z) > 4; if (beacon.visible) { beacon.position.set(to.x, 0, to.z); beacon.material.uniforms.near.value = clamp((Math.hypot(to.x - camera.position.x, to.z - camera.position.z) - 6) / 40, .16, 1) } marks.visible = !!(inn && to); if (marks.visible) { marks.position.set(to.x, to.y + (calm ? 0 : Math.sin(t * 3) * .06), to.z); marks.rotation.y = t * 1.5 } if (props.star) props.star.rotation.y = t
  point(to); const ox = inn ? me.sx : soar ? soar.x : me.x, oz = inn ? me.sz : soar ? soar.z : me.z; if (now > whereAt) { whereAt = now + 300; me.where = city.where(ox, oz) }
  if (now > slowAt) { slowAt = now + 80; study(); reach(); tips(); audio.nature(!!inn, 1 - sky.night, sky.night, nature.near, sky.weather); audio.frame(!!inn, sky.weather, inn?.flames ? clamp(1.3 - Math.hypot(me.x - (inn.plan.fx ?? 5.7), me.z - (inn.plan.fz ?? -.9)) / 9, .2, 1) : inn ? 0 : Math.max(nature.fireNear, build.fireNear)); const e = me.seat ? seated() ? `E  ${F.phase === 'idle' ? 'Focus here' : 'Timer and music'}\nF  Stand up` : 'F  Stand up' : inn ? 'E  Use what is near\nF  Sit\nM  Map' : 'F  Sit\nM  Map', dist = !to || to.out ? 0 : Math.hypot(to.x - me.x, to.z - me.z)
    hud.frame({ warm: me.warm, feel: me.hot ? 'Cozy from your drink' : me.warm > .7 ? 'Cozy' : me.warm > .4 ? 'Comfy' : me.warm > .25 ? 'A bit chilly' : 'Chilly', weather: w.soon ? `Wind in ${w.soon} s` : w.name, cash: save.cash, rich: !!net.admin, where: inn ? inn.place.n : soar ? 'Flying over ' + (me.where.main || 'the forest') : me.where.main, at: soar ? `${Math.round(soar.y - snow.ground(soar.x, soar.z))} m up` : inn ? 'on ' + me.where.main : me.where.at ? 'at ' + me.where.at : '', prompt: near ? `${coarse ? '' : 'E  '}${near.say}` : '', keys: soar ? (coarse ? 'Use  Land here\nFly back  Top right' : 'W A S D  Glide\nSpace / Shift  Up / down\nE  Land here\nU  Sky tour\nM  Map: click to glide\nO  Fly back') : (building ? (coarse ? 'Place or Break on the right' : 'Click  Place\nRight click  Break\n1 to 9  Pick a block\nTab  All blocks\nCtrl+Z  Undo\nB  Stop building') : e + '\nI  Bag\nB  Build') + (save.snacks ? `\nQ  Eat (${save.snacks})` : ''), job: j, dist, chill: me.chill }); $('aim').style.opacity = inn ? 0 : input.aim || building ? 1 : .55; $('aim').style.transform = `scale(${1.25 - input.aim * .6})`; $('t-use').classList.toggle('on', !!near); $('t-eat').hidden = !save.snacks; document.body.classList.toggle('in', !!inn)
    // The map changes slowly, so it is drawn a few times a second and not at all while something covers it.
    if (turn++ % 2 === 0) { const dots = [...people.values()].filter(a => a.s).map(a => { const p = placeAt(a.s.place) || a.s; return { x: p.x, z: p.z, c: a.actor.color } }), goal = inn ? null : to; map.mx = map.mz = undefined; map.draw($('mini'), ox, oz, me.yaw, 300, dots, goal); if ($('d-map').open) { map.mx = ox; map.mz = oz; map.draw($('bigmap'), 0, 0, me.yaw, 1010, dots, goal) } } hud.caps[0].tick(.08) }
  if (now > playersAt) { playersAt = now + 1000; shareTimer(); const today = save.focus.days[dayKey()] || 0, note = (g) => Array.isArray(g) && g[0] === 2 ? (g[1] ? `studying: ${str(g[1], 40)}` : 'studying') : g === 1 ? 'on a break' : '', l = [{ name: save.name, color: save.color, cash: Math.floor(save.cash), mins: today, me: true, note: note(F.phase === 'idle' ? 0 : F.phase === 'break' ? 1 : [2, save.goal]) }, ...[...people].map(([id, a]) => ({ name: a.actor.name, color: COLORS.indexOf(a.actor.color), cash: Math.floor(num(net.peers.get(id)?.s.k, 0, 1e9)), mins: num(net.peers.get(id)?.s.mt, 0, 1440) | 0, note: note(net.peers.get(id)?.s.g) }))].sort((a, b) => b.mins - a.mins || b.cash - a.cash).slice(0, 8); hud.players(l, net.full ? 'That city is full. Playing alone.' : net.online ? (people.size ? '' : `City code: ${net.code}`) : net.mode === 'solo' ? 'Playing alone' : net.mode === 'connecting' ? 'Connecting' : 'Reconnecting'); if ((saves = (saves + 1) % 8) === 0) store.set(save) }
}
let saves = 0
function point(j) { const e = $('point'); if (!j) { e.style.opacity = 0; return } T.set(j.x, j.y ?? 3, j.z).project(camera); const back = T.z > 1; let x = T.x, y = T.y; if (back) { x = -x; y = -1 } const off = back || Math.abs(x) > .9 || Math.abs(y) > .85; if (!off) { e.style.opacity = 0; return } const m = Math.max(Math.abs(x) / .86, Math.abs(y) / .7); x /= m; y /= m; e.style.opacity = 1; e.style.transform = `translate(${(x + 1) / 2 * innerWidth}px,${(1 - y) / 2 * innerHeight}px) rotate(${Math.atan2(x * innerWidth, y * innerHeight)}rad)` }

// ---- Input ---------------------------------------------------------------------------------------------------
function release() { if (document.pointerLockElement) document.exitPointerLock(); input.keys.clear(); input.aim = 0 }
function open(id) { release(); if (id === 'd-places') list(); if (id === 'd-help') { $('here-row').hidden = !playing; $('here-code').textContent = save.code || 'welcome'; leaveArmed = false; $('leave').textContent = 'Leave city' } $(id).showModal() }
// Every key in one place: ? or Ctrl + / opens the guide at its key list, in the city or on the first screen.
function keysHelp() { open('d-help'); const go = () => { const d = $('d-help'); d.scrollTop += $('h-keys').getBoundingClientRect().top - d.getBoundingClientRect().top - 12 }; go(); requestAnimationFrame(go) }
// Leaving the city goes back to the first screen, where All cities has every city to join or make. Asked twice, so a stray tap does not end a focus session.
let leaveArmed = false
function leaveCity(e) {
  const b = e?.currentTarget || $('leave'), idle = b.id === 'b-leave' ? 'Leave' : 'Leave city'
  if (!leaveArmed) { leaveArmed = true; b.classList.add('armed'); b.textContent = F.running ? 'Timer stops. Leave?' : 'Sure? Tap again'; setTimeout(() => { if (leaveArmed) { leaveArmed = false; b.classList.remove('armed'); b.textContent = idle } }, 4000); return }
  if (F.running) F.stop(Date.now()); store.set(save); const q = new URLSearchParams(location.search); q.delete('signin'); q.set('city', save.code || 'welcome'); location.href = location.pathname + '?' + q
}

// Every place you can walk into, nearest first.
function list() {
  const x = inn ? me.sx : me.x, z = inn ? me.sz : me.z; $('placelist').replaceChildren(...Object.entries(KINDS).flatMap(([k, K]) => { const h = document.createElement('h3'), u = document.createElement('ul'); h.textContent = K.many; h.style.setProperty('--c', K.color); u.append(...places.filter(p => p.kind === k).map(p => ({ p, d: Math.hypot(p.x - x, p.z - z) })).sort((a, b) => a.d - b.d).slice(0, 5).map(({ p, d }) => { const li = document.createElement('li'), a = document.createElement('div'), n = document.createElement('strong'), m = document.createElement('span'), b = document.createElement('button'), w = city.where(p.x, p.z); n.textContent = p.n; m.textContent = me.place === p.i ? 'You are here' : `${Math.round(d)} m, ${w.main}`; b.textContent = 'Show the way'; b.disabled = me.place === p.i; b.onclick = () => { way = p; $('d-places').close(); hud.say(`Follow the light to ${p.n}.`) }; a.append(n, m); li.append(a, b); return li })); return [h, u] }))
  parkList(x, z); buildList(x, z)
}
// Parks in the Places list too: the rink and market, then every other park with benches, nearest first.
function parkList(x, z) {
  const pk = props.park, spots = [], seen = new Set(['Bryant Park'])
  if (pk.rink) spots.push({ n: 'Bryant Park rink and market', what: 'Skates, cider, hand warmers, benches', x: pk.rink.x, z: pk.rink.z + pk.rink.hd + 4 })
  for (const t of treehouses?.list || []) spots.push({ n: t.n, what: 'A little hut up an old oak. Climb the ladder, sit on the deck and look out over the forest', x: t.base.x, z: t.base.z })
  for (const f of pk.fires || []) { seen.add(f.n); spots.push({ n: f.n, what: 'Logs around a crackling fire, by the water. Warm, and fine for studying', x: f.x, z: f.z - 3.5 }) }
  for (const b of pk.benches) if (!b.picnic && !seen.has(b.park)) { seen.add(b.park); spots.push({ n: b.park === 'the plaza' ? 'A plaza with benches' : b.park, what: 'Benches to sit and study on', x: b.x, z: b.z }) }
  const h = document.createElement('h3'), u = document.createElement('ul'); h.textContent = 'Parks'; h.style.setProperty('--c', '#6fae6a')
  u.append(...spots.map(s => ({ s, d: Math.hypot(s.x - x, s.z - z) })).sort((a, b) => a.d - b.d).slice(0, 5).map(({ s, d }) => { const li = document.createElement('li'), a = document.createElement('div'), n = document.createElement('strong'), m = document.createElement('span'), b = document.createElement('button'); n.textContent = s.n; m.textContent = `${Math.round(d)} m. ${s.what}`; b.textContent = 'Show the way'; b.onclick = () => { way = { n: s.n, x: s.x, z: s.z, i: -1 }; $('d-places').close(); hud.say(`Follow the light to ${s.n}.`) }; a.append(n, m); li.append(a, b); return li }))
  $('placelist').append(h, u)
}
function act(down) { input.aim = 0; return; if (inn) { if (down) hud.say(inn.place.kind === 'books' ? 'No leaf tossing in here, please.' : 'Not indoors.'); return } if (down) { if (!me.frozen && !busy) input.aim = .05 } else throwBall() }
function station(k) { save.station = k; for (const b of ['own', 'yt', 'off']) $('r-' + b).classList.toggle('on', b === k); audio.setMusic(k === 'own'); const y = $('yt'); y.replaceChildren(); if (k !== 'yt') return
  const a = document.createElement('audio'); a.src = 'music/salamuri-chill.mp3'; a.loop = true; a.volume = .6; a.muted = audio.muted; a.title = SONG.title; y.append(a); a.play().catch(() => {}) }
function newJob() { const x = inn ? { x: me.sx, z: me.sz } : me; if (jobs.job?.i > 0) hud.say('Finish this errand first.'); else if (jobs.next(x)) errand({ fresh: jobs.job }) }
function wire() {
  const view = $('view'), typing = () => !playing || document.activeElement === $('msg') || document.querySelector('dialog[open]')
  $('leave').onclick = leaveCity; $('b-leave').onclick = leaveCity
  // Inside Discord: links open in your browser, and your profile shows what you are doing here, for friends to join.
  if (inDiscord) {
    outsideLinks()
    setInterval(() => {
      const where = inn?.place?.n, code = save.code || 'welcome', focusing = F.phase !== 'idle' && F.phase !== 'break'
      const what = !playing ? 'Choosing a city' : building ? 'Building with blocks' : soar ? 'Flying over the forest' : focusing ? `Studying at ${desk?.n || where || 'a café'}` : F.phase === 'break' ? 'On a study break' : where ? `At ${where}` : me?.onIce ? 'Skating at Bryant Park' : 'Walking through the autumn forest'
      presence(what, playing ? `City: ${code}` : 'Maplewood', playing ? 1 + net.peers.size : 0, born || Date.now())
    }, 3000)
  }
  addEventListener('keydown', (e) => {
    if (((e.ctrlKey || e.metaKey) && (e.code === 'Slash' || e.key === '/')) || (e.key === '?' && !typing())) { e.preventDefault(); return keysHelp() }
    if (building && !typing() && (e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); undoBlock(); return }
    if (building && !typing() && e.code === 'Tab' && !e.repeat) { e.preventDefault(); blocksBox(); return }
    if (typing() || e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code; if (c === 'Space' && !e.repeat) tapSpace(); if (/^(Arrow|Space|Tab)/.test(c)) e.preventDefault(); if (e.repeat) return; input.keys.add(c)
    if (c === 'KeyG') { goalsDialog(); open('d-goals') } else if (c === 'KeyF') sitKey(); else if (c === 'KeyE') soar ? land() : use(); else if (c === 'KeyO') soarToggle(); else if (c === 'KeyU') { if (soar) tour(); else hud.say('The sky tour starts from fly mode: press O, then U.') } else if (c === 'KeyH') wave(); else if (c === 'KeyQ') eat(); else if (c === 'KeyC') petPet(); else if (c === 'KeyZ') zen(); else if (c === 'KeyK') photo(); else if (c === 'KeyV') skipStone(); else if (c === 'KeyJ') { if (save.guitar) toggleGuitar(); else hud.say('No guitar yet. You can buy one in your bag (I).') } else if (c === 'KeyI') bag(); else if (c === 'KeyN') newJob(); else if (c === 'KeyP') open('d-places'); else if (c === 'KeyM') open('d-map'); else if (c === 'KeyR') open('d-radio'); else if (c === 'KeyT' || c === 'Enter') { e.preventDefault(); release(); $('chat').hidden = false; $('msg').focus() } else if (c === 'KeyX') act(true); else if (c === 'KeyB') toggleBuild(); else if (building && /^Digit[1-9]$/.test(c)) pickBlock(+c[5] - 1); else if (/^Digit[1-5]$/.test(c)) emote(+c[5] - 1)
  })
  addEventListener('keyup', (e) => { input.keys.delete(e.code); if (e.code === 'KeyF') input.shovel = false; if (e.code === 'KeyX' && !inn) act(false) }); addEventListener('blur', () => { holdB = null; input.keys.clear(); input.shovel = false; input.aim = 0 })
  const close = () => { $('msg').value = ''; $('chat').hidden = true; $('view').focus() }; $('chat').addEventListener('submit', (e) => { e.preventDefault(); const m = str($('msg').value, 100); if (m) { net.set({ m: [++chatSeq, m] }); hud.say(m, save.name, COLORS[save.color]); me.actor.say(m); goal('chat') } close() }); $('msg').addEventListener('keydown', (e) => { if (e.key === 'Escape') close() }); $('msg').addEventListener('blur', () => { $('chat').hidden = true })
  const turn = (dx, dy, k) => { cam.yaw -= dx * k; cam.pitch = building || soar ? clamp(cam.pitch + dy * k * .8, -1.2, 1.45) : clamp(cam.pitch + dy * k * .8, -.55, 1.15) }; let drag = null
  view.addEventListener('pointerdown', (e) => { if (!playing) return; view.focus(); const locked = document.pointerLockElement === view; if (e.pointerType === 'mouse') { if (document.pointerLockElement !== view) { try { view.requestPointerLock()?.catch?.(() => {}) } catch { } drag = [e.clientX, e.clientY] } if (building && !inn) { if (e.button === 1) { e.preventDefault(); pickAimed() } else if (locked) holdStart(e.button === 2 ? breakBlock : placeBlock); else clickAt = [e.clientX, e.clientY, e.button, performance.now()] } else if (e.button === 0 && !inn) act(true) } else { drag = [e.clientX, e.clientY]; view.setPointerCapture(e.pointerId) } })
  addEventListener('pointermove', (e) => { if (!playing) return; if (document.pointerLockElement === view) turn(e.movementX, e.movementY, .0023); else if (drag) { turn(e.clientX - drag[0], e.clientY - drag[1], .0052); drag = [e.clientX, e.clientY] } }); addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') holdB = null; if (clickAt && building && Math.hypot(e.clientX - clickAt[0], e.clientY - clickAt[1]) < 6 && performance.now() - clickAt[3] < 450 && document.pointerLockElement !== view) (clickAt[2] === 2 ? breakBlock : placeBlock)(); clickAt = null; drag = null; if (e.pointerType === 'mouse' && playing && input.aim) act(false) })
  view.addEventListener('contextmenu', e => e.preventDefault())
  $('b-goals').onclick = (e) => { e.currentTarget.blur(); goalsDialog(); open('d-goals') }; $('todo-form').onsubmit = (e) => { e.preventDefault(); const t = str($('todo-in').value, 80).trim(); if (t && save.todo.length < 15) { save.todo.push({ t, d: 0 }); $('todo-in').value = ''; store.set(save); goalsDialog() } }
  $('b-admin').onclick = (e) => { e.currentTarget.blur(); adminList(); jumpList(); petList(); open('d-admin') }; $('ad-go').onclick = () => { const o = jumps[+$('ad-to').value]; if (!o) return; $('d-admin').close(); jumpTo(o.x, o.z, o.n, o.p, o.up) }; $('bigmap').onclick = (e) => { const r = e.currentTarget.getBoundingClientRect(), k = r.width / 1010, x = (e.clientX - r.left - r.width / 2) / k, z = (e.clientY - r.top - r.height / 2) / k; if (soar && !petPick) { $('d-map').close(); flyTo(x, z); return } if (!net.admin) return; const pk = petPick; petPick = null; $('d-map').close(); if (pk) { spawnPet(x, z, pk); return } jumpTo(x, z, city.where(x, z).main || 'there') }; $('ad-here').onclick = () => announce(false); $('ad-pet-here').onclick = () => { if (inn) { hud.say('Step outside first: pets wait out in the forest.'); return } $('d-admin').close(); spawnPet(me.x - Math.sin(me.yaw) * 2, me.z - Math.cos(me.yaw) * 2) }; $('ad-pet-map').onclick = () => { petPick = $('ad-pet').value; $('d-admin').close(); open('d-map'); hud.say('Click the map where the pet should go.') }; $('ad-pet-clear').onclick = () => { net.command({ x: 'unpet' }); hud.say('Spawned pets cleared from this city.') }; $('d-map').addEventListener('close', () => { petPick = null }); $('ad-unbuild').onclick = unbuild; $('ad-all').onclick = () => announce(true)
  for (const k of ['places', 'map', 'radio', 'help']) $('b-' + k).onclick = (e) => { e.currentTarget.blur(); open('d-' + k) }; $('b-study').onclick = (e) => { e.currentTarget.blur(); studyHere() }; for (const d of document.querySelectorAll('dialog')) d.addEventListener('close', () => view.focus())
  for (const k of ['own', 'yt', 'off']) $('r-' + k).onclick = () => station(k);  $('card-save').onclick = saveCard; $('card-share').onclick = shareCard; $('b-photo').onclick = (e) => { e.currentTarget.blur(); photo() }; $('r-weather').onclick = (e) => { save.weatherSound = save.weatherSound === false; store.set(save); weatherSound() }; weatherSound(); $('r-mute').onclick = (e) => { audio.mute(!audio.muted); const sa = document.querySelector('#yt audio'); if (sa) sa.muted = audio.muted; e.currentTarget.textContent = audio.muted ? 'Unmute' : 'Mute everything' }; $('quality').value = String(quality); $('quality').onchange = (e) => { save.quality = Number(e.target.value); store.set(save); location.reload() }
  const st = $('stick'), knob = st.firstElementChild, mv = (e) => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - 62) / 48, y = (e.clientY - r.top - 62) / 48; const l = Math.max(1, Math.hypot(x, y)); x /= l; y /= l; input.stick = [x, y]; knob.style.transform = `translate(${x * 40}px,${y * 40}px)` }; st.addEventListener('pointerdown', (e) => { st.setPointerCapture(e.pointerId); mv(e) }); st.addEventListener('pointermove', (e) => { if (st.hasPointerCapture(e.pointerId)) mv(e) }); for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, () => { input.stick = [0, 0]; knob.style.transform = '' })
  $('t-act').addEventListener('pointerdown', () => act(true)); for (const n of ['pointerup', 'pointercancel']) $('t-act').addEventListener(n, () => act(false)); $('t-use').onclick = () => soar ? land() : use(); for (const [id, f] of [['t-place', () => placeBlock()], ['t-break', () => breakBlock()]]) { const b = $(id); b.addEventListener('pointerdown', (e) => { e.preventDefault(); holdStart(f) }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => { holdB = null }); b.onclick = (e) => { if (e.detail === 0) f() } } $('blocks-more').onclick = () => blocksBox(); $('plan-copy').onclick = planCopy; $('plan-place').onclick = planPlace; $('plan-turn').onclick = () => { planTurn = (planTurn + 1) % 4; $('plan-turn').textContent = planTurn ? `Turned ${planTurn * 90}°` : 'Turn it' }; $('t-build').onclick = () => toggleBuild(); $('b-build').onclick = (e) => { e.currentTarget.blur(); toggleBuild() }; addEventListener('wheel', (e) => { if (building && playing && !document.querySelector('dialog[open]') && e.deltaY) pickBlock(slot + Math.sign(e.deltaY)) }, { passive: true }); $('t-emote').onclick = emoteMenu; $('tipx').onclick = () => { tipStop(); hud.say('Tips off. Press ? any time for every key.') }; $('d-sounds').addEventListener('close', () => applyMix(F.phase === 'focus')); $('t-eat').onclick = eat; $('t-bag').onclick = bag; $('t-dig').addEventListener('pointerdown', () => { input.shovel = true }); for (const n of ['pointerup', 'pointercancel']) $('t-dig').addEventListener(n, () => { input.shovel = false }); $('t-jump').addEventListener('pointerdown', () => { tapSpace(); input.keys.add('Space'); if (!me.fly && !soar) setTimeout(() => input.keys.delete('Space'), 120) }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('t-jump').addEventListener(n, () => { if (me.fly || soar) input.keys.delete('Space') }); $('t-down').addEventListener('pointerdown', () => { input.down = true }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('t-down').addEventListener(n, () => { input.down = false }); addEventListener('pagehide', () => { save.timer = { f: F.f, b: F.b, open: F.open }; store.set(save) })
}
boot().catch((e) => { console.error(e); status(/WebGL/i.test(String(e)) ? 'This browser could not start 3D graphics. Turn on hardware acceleration, or try another browser.' : 'The city could not load. Check your connection and refresh. ' + (e.message || '')) })

// Admin tools: announcements, and a list of everyone here to go to or send out. The server checks every request.
function announce(all) { const t = str($('ad-msg').value, 140).trim(); if (!t) return; net.command({ x: 'say', all, text: t }); $('ad-msg').value = ''; hud.say(all ? 'Sent to every city' : 'Sent to this city') }
function adminList() { const l = $('ad-people'); l.replaceChildren(); if (!people.size) { const p = document.createElement('p'); p.textContent = 'Nobody else is in this city right now.'; l.append(p); return }
  for (const [id, a] of people) { const r = document.createElement('div'); r.className = 'ad-row'; const n = document.createElement('span'); n.textContent = a.actor.name; const go = document.createElement('button'); go.type = 'button'; go.textContent = 'Go to'; go.onclick = () => { const q = a.s; if (!q) return; $('d-admin').close(); if (q.place) { const p = placeAt(q.place); jumpTo(p.x, p.z, a.actor.name, p, q.place > places.length) } else jumpTo(q.x + 1.5, q.z, a.actor.name) }
    const out = document.createElement('button'); out.type = 'button'; out.textContent = 'Send out'; out.onclick = () => { net.command({ x: 'kick', who: id }); r.remove() }
    const ub = document.createElement('button'); ub.type = 'button'; ub.textContent = 'Clear build'; ub.disabled = !build.owners.has(id); ub.onclick = () => { net.command({ x: 'unbuildp', who: id }); ub.disabled = true; hud.say(`Cleared ${a.actor.name}’s builds here.`) }; r.append(n, go, ub, out); l.append(r) } }
// Admin: take away the builds left behind by people who have gone. Builds of people still here stay.
function unbuild() { const n = [...build.owners.keys()].filter(o => o.startsWith('k:')).length; if (!n) return hud.say('No builds left behind in this city.'); net.command({ x: 'unbuild' }); hud.say(`Cleared ${n} ${n === 1 ? 'build' : 'builds'} left behind here.`) }

// Admin: delete a city, or give it a new code. Everyone in it is told; your own list follows.
async function cityChange(c, to) {
  const r = await fetch('/admin/city', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: c, to }) }).catch(() => null)
  if (!r?.ok) { status(r?.status === 403 ? 'Only admins can do that.' : 'That did not work. Try again.'); return }
  save.cities = save.cities.flatMap(x => x.c !== c ? [x] : to ? [{ ...x, c: to }] : []); if (save.code === c) save.code = to || 'welcome'; store.set(save)
  if ($('code').value === c) { $('code').value = to || 'welcome'; $('code').dispatchEvent(new Event('input')) }
  status(to ? `${c} is now called ${to}.` : `${c} is deleted. Nobody can go there until the server restarts.`); await openCities(); cityDialog()
}

// ---- Daily goals and your to-do list -------------------------------------------------------------------------
// Three goals a day, the same for everyone on that date. Each pays $15, and all three a $20 bonus.
const GOALS = {
  study: (n) => ({ say: `Study for ${n} minutes`, n }), errand: (n) => ({ say: `Finish ${n} ${n === 1 ? 'errand' : 'errands'}`, n }), drink: (n) => ({ say: `Buy ${n} ${n === 1 ? 'drink' : 'drinks'} for your bag`, n }),
  bench: () => ({ say: 'Sit on a park bench', n: 1 }), laptop: (n) => ({ say: `Study ${n} minutes with your laptop open`, n }), chat: () => ({ say: 'Say hello in chat', n: 1 }), fish: (n) => ({ say: `Catch ${n} ${n === 1 ? 'fish' : 'fish'} in the river`, n }), together: (n) => ({ say: `Study ${n} minutes with a friend`, n }),
  build: (n) => ({ say: `Place ${n} blocks in build mode (B)`, n }), kite: (n) => ({ say: `Fly a kite for ${n} ${n === 1 ? 'minute' : 'minutes'}`, n }), garden: (n) => ({ say: `Pick ${n} ${n === 1 ? 'plant' : 'plants'} from your garden`, n }),
}
const GOAL_SIZES = { study: [15, 25, 40], errand: [1, 2, 3], drink: [1, 2], bench: [1], laptop: [10, 20], chat: [1], together: [10, 20], fish: [1, 3], build: [10, 25], garden: [1, 3], kite: [1, 2] }
function todays() {
  const d = dayKey(); if (save.daily?.d !== d) save.daily = { d, p: {}, paid: [], bonus: false }
  let h = 0; for (const ch of d) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const kinds = Object.keys(GOALS).filter(k => (!['fish', 'build', 'garden'].includes(k) || d >= '2026-12-26') && (k !== 'kite' || d >= '2026-12-27')), pick = []; while (pick.length < 3) { h = (h * 1103515245 + 12345) >>> 0; const k = kinds[h % kinds.length]; if (!pick.includes(k)) pick.push(k) }
  return pick.map((k, i) => { const sz = GOAL_SIZES[k]; return { k, ...GOALS[k](sz[(h >> (i * 3)) % sz.length]) } })
}
function goal(k) {
  if (!Array.isArray(save.todo)) save.todo = []; const list = todays(), g = list.find(x => x.k === k); if (!g) return; const D = save.daily, before = D.p[k] || 0; if (before >= g.n) return
  D.p[k] = before + 1; if (D.p[k] >= g.n && !D.paid.includes(k)) { D.paid.push(k); earn(15); audio.cash(); hud.big('Goal done: $15', g.say) }
  if (!D.bonus && list.every(x => (D.p[x.k] || 0) >= x.n)) { D.bonus = true; earn(20); setTimeout(() => hud.big('All three goals done', 'A $20 bonus. Come back tomorrow for new ones.'), 2500) }
  store.set(save); if ($('d-goals').open) goalsDialog()
}
function goalsDialog() {
  badgeList(); if (!Array.isArray(save.todo)) save.todo = []; const list = todays(), D = save.daily
  $('goal-list').replaceChildren(...list.map(g => { const li = document.createElement('li'), have = Math.min(g.n, D.p[g.k] || 0), done = have >= g.n, n = document.createElement('span'), bar = document.createElement('i'), m = document.createElement('small'); n.textContent = (done ? '✓ ' : '') + g.say; m.textContent = done ? 'Done, $15 paid' : `${have} of ${g.n}. Pays $15`; bar.style.width = `${have / g.n * 100}%`; li.className = done ? 'done' : ''; li.append(n, m, bar); return li }))
  { const A = todayAcorns(), n = A.got.length; $('acorn-line').textContent = n >= 5 ? 'Golden acorns: all five found today. New ones tomorrow.' : `Golden acorns: ${n} of 5 found today, $5 each and $15 for all five. ${acorns?.hint(me.x, me.z) || ''}` }
  $('goal-bonus').textContent = D.bonus ? 'All done today. The $20 bonus is yours.' : 'Finish all three for a $20 bonus. New goals every day.'
  const top = [{ name: save.name + ' (you)', mins: save.focus.days[dayKey()] || 0 }, ...[...people].map(([id, a]) => ({ name: a.actor.name, mins: num(net.peers.get(id)?.s.mt, 0, 1440) | 0 }))].sort((a, b) => b.mins - a.mins).slice(0, 5)
  $('goal-top').replaceChildren(...top.map((p, i) => { const li = document.createElement('li'); li.textContent = `${i + 1}. ${p.name}: ${p.mins} min`; return li }))
  const sk = [{ name: save.name + ' (you)', n: save.skipDay?.d === dayKey() ? save.skipDay.best : 0 }, ...[...people].map(([id, a]) => ({ name: a.actor.name, n: num(net.peers.get(id)?.s.sb, 0, 9) | 0 }))].filter(p => p.n > 0).sort((a, b) => b.n - a.n).slice(0, 5)
  $('skip-top').replaceChildren(...(sk.length ? sk.map((p, i) => { const li = document.createElement('li'); li.textContent = `${i + 1}. ${p.name}: ${p.n} ${p.n === 1 ? 'skip' : 'skips'}`; return li }) : [Object.assign(document.createElement('li'), { textContent: 'No stones skipped here yet today. Face the river and press V.' })]))
  $('todo-list').replaceChildren(...save.todo.map((x, i) => { const li = document.createElement('li'), c = document.createElement('input'), l = document.createElement('label'), x2 = document.createElement('button'); c.type = 'checkbox'; c.checked = !!x.d; c.id = 'todo-' + i; l.htmlFor = c.id; l.textContent = x.t; c.onchange = () => { x.d = c.checked ? 1 : 0; if (c.checked) audio.pop(1100, 1, .08, .12); store.set(save); goalsDialog() }; x2.type = 'button'; x2.className = 'forget'; x2.textContent = 'Remove'; x2.onclick = () => { save.todo.splice(i, 1); store.set(save); goalsDialog() }; li.className = x.d ? 'done' : ''; li.append(c, l, x2); return li }))
  $('todo-count').textContent = save.todo.length ? `${save.todo.filter(x => x.d).length} of ${save.todo.length} done` : 'Nothing yet. Add what you want to get done today.'
}

// ---- Pets ---------------------------------------------------------------------------------------------------------
const PETS = [null, { k: 'cat', n: 'Cat', price: 50, what: 'Ginger, curious, naps while you study' }, { k: 'fox', n: 'Fox', price: 70, what: 'A little red fox with a white-tipped tail' }, { k: 'bunny', n: 'Bunny', price: 40, what: 'Hops after you, ears up' }, { k: 'dog', n: 'Dog', price: 60, what: 'A floppy-eared pup that never stops wagging' }, { k: 'hedgehog', n: 'Hedgehog', price: 45, what: 'Small, spiky and very serious about snacks' }, { k: 'owl', n: 'Owl', price: 90, what: 'Flies along at your shoulder, wide awake at night' }, { k: 'redpanda', n: 'Red panda', price: 110, what: 'Fluffy and red, with a striped tail' }]
function petShop() {
  if (!Array.isArray(save.pets)) save.pets = []
  show('Pets', `${wallet()} A pet follows you through the forest and into cafés, and everyone in your city sees it. Adopt once, keep it for good.`, [
    ...PETS.slice(1).map((p, i) => { const own = save.pets.includes(p.k), on = save.pet === p.k; return own ? { name: p.n, what: on ? 'With you now' : p.what, label: on ? 'With you' : 'Bring', off: on, do: () => setPet(p.k) } : { name: p.n, what: p.what, label: `$${p.price}`, off: broke(p.price), do: () => { if (spend(p.price)) { save.pets.push(p.k); setPet(p.k); hud.big(`You adopted a ${p.n.toLowerCase()}`, 'It follows you everywhere now.') } } } }),
    ...(save.pet ? [{ name: `Name: ${save.petNames?.[save.pet] || 'none yet'}`, what: 'Shows next to your pet for everyone', label: 'Name', do: askPetName }, { name: `Pet ${petName()}`, what: 'Or press C. A cozy moment', label: 'Pet', do: petPet }, { name: 'Leave your pet at home', what: 'It waits for you. Bring it back any time', label: 'Home', do: () => setPet('') }] : []),
  ])
}
function setPet(k) { save.pet = k; me.actor.setPet(k); me.actor.setPetName(save.petNames?.[k] || ''); net.set({ pt: PETS.findIndex(p => p?.k === k), pn: save.petNames?.[k] || '' }); store.set(save); if ($('d-offer').open) petShop() }

// ---- Studying together ----------------------------------------------------------------------------------------
// Your timer goes to everyone in the city, so a friend can fall in step with it: same minutes, same break.
let sharedFt = '', mates = []
function findMates() {
  const now = [], on = F.phase !== 'idle' && !F.counting && F.running
  if (on) for (const [id, a] of people) { const ft = net.peers.get(id)?.s.ft; if (Array.isArray(ft) && ft[0] === (F.phase === 'focus' ? 1 : 2) && Math.abs(ft[1] - F.endsAt) < 4000) now.push(a.actor.name) }
  for (const n of now) if (!mates.includes(n) && F.phase === 'focus') { hud.say(`is studying with you now.`, n); audio.cash?.() }
  mates = now
}
function shareTimer() { findMates(); const ft = F.phase === 'idle' || F.counting || !F.running ? 0 : [F.phase === 'focus' ? 1 : 2, Math.round(F.endsAt), F.f, F.b], k = JSON.stringify(ft); if (k !== sharedFt) { sharedFt = k; net.set({ ft }) } }
function together() {
  const now = Date.now(), rows = []
  for (const [id, a] of people) { const ft = net.peers.get(id)?.s.ft; if (!Array.isArray(ft) || ft[0] !== 1) continue; const ends = num(ft[1], now, now + 3 * 3600e3), f = num(ft[2], 1, 180) | 0, b = num(ft[3], 1, 60) | 0, left = Math.round((ends - now) / 60e3); if (left < 1) continue
    rows.push({ name: `Study with ${a.actor.name}`, what: `${left} of ${f} minutes left, then a ${b} minute break together`, label: 'Join', do: () => { F.join('focus', ends, f, b, Date.now()); desk = inn?.place || benchDesk(); tunes(); hud.say(`In step with ${a.actor.name}. ${left} minutes to go.`); studyMenu() } }) }
  return rows.slice(0, 3)
}

const petName = () => save.petNames?.[save.pet] || `your ${save.pet}`
let petAt = 0
function petPet() {
  if (!save.pet) { hud.say('No pet yet. Adopt one from your bag (I).'); return }
  const now = Date.now(); if (now < petAt) return; petAt = now + 1500
  me.actor.petHearts(); me.warm = Math.min(1, me.warm + .08); net.set({ pe: now })
  const n = petName(), lines = { cat: 'purrs and leans into your hand.', fox: 'wags its white-tipped tail.', bunny: 'wiggles its nose happily.' }
  hud.say(`${n[0].toUpperCase()}${n.slice(1)} ${lines[save.pet]}`)
}
function askPetName() { open('d-petname'); $('petname').value = save.petNames?.[save.pet] || ''; setTimeout(() => $('petname').select(), 30) }
$('petform').addEventListener('submit', (e) => { e.preventDefault(); if (!save.petNames || typeof save.petNames !== 'object') save.petNames = {}; save.petNames[save.pet] = str($('petname').value, 14); store.set(save); $('d-petname').close(); setPet(save.pet); hud.say(save.petNames[save.pet] ? `Your ${save.pet} is called ${save.petNames[save.pet]} now.` : 'No name for now.') })

// ---- Zen mode: only the clock and the forest -------------------------------------------------------------------
let zenOn = false
function zen() { zenOn = !zenOn; document.body.classList.toggle('zen', zenOn); if (zenOn) hud.say('Zen mode. Press Z or tap the clock to bring everything back.') }
$('focus').addEventListener('click', () => { if (zenOn) zen(); else if (playing) studyMenu() })

// ---- Photo mode: a picture of the scene, signed with the town's name ------------------------------------------
let snapWanted = false
function photo() { if (!playing) return; snapWanted = true }
// A postcard of what you see: the picture on cream card, with where you are, the date, a stamp, and the one link to come and join.
const stampImg = new Image(); stampImg.src = 'icons/icon-128.png'; let cardBlob = null
function snap() {
  snapWanted = false; save.cards = (save.cards || 0) + 1; store.set(save); const src = renderer.domElement, w = src.width, h = src.height, b = Math.round(w * .022), hb = Math.round(w * .075), c = document.createElement('canvas'); c.width = w + b * 2; c.height = h + b + hb; const g = c.getContext('2d')
  g.fillStyle = '#f5ead6'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, b, b); g.strokeStyle = 'rgba(90,52,22,.35)'; g.lineWidth = Math.max(1, w / 900); g.strokeRect(b, b, w, h)
  const where = inn ? `${inn.place.n}${inn.place.floor ? ', upstairs' : ''}` : ($('street').textContent || 'the forest'), date = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })
  const x = b * 1.4, y = h + b; g.textBaseline = 'alphabetic'; g.fillStyle = '#5b3416'; g.font = `800 ${Math.round(hb * .36)}px Overpass, system-ui, sans-serif`; g.fillText('Greetings from Maplewood', x, y + hb * .5)
  g.fillStyle = '#8a6a4a'; g.font = `600 ${Math.round(hb * .2)}px Overpass, system-ui, sans-serif`; g.fillText(`${where} · ${date}`, x, y + hb * .8)
  // The stamp, a little crooked, with the link beside it.
  const sz = hb * .72, sx = c.width - b * 1.4 - sz, sy = y + (hb - sz) / 2; g.save(); g.translate(sx + sz / 2, sy + sz / 2); g.rotate(.05); g.fillStyle = '#fffaf0'; g.fillRect(-sz / 2, -sz / 2, sz, sz); g.setLineDash([sz / 14, sz / 14]); g.strokeStyle = '#b08a5a'; g.lineWidth = Math.max(1, sz / 40); g.strokeRect(-sz / 2 + sz * .04, -sz / 2 + sz * .04, sz * .92, sz * .92); if (stampImg.complete && stampImg.naturalWidth) { g.imageSmoothingEnabled = false; g.drawImage(stampImg, -sz * .36, -sz * .36, sz * .72, sz * .72) } g.restore()
  g.fillStyle = '#8a6a4a'; g.textAlign = 'right'; g.font = `700 ${Math.round(hb * .2)}px Overpass, system-ui, sans-serif`; g.fillText('maplewood.onrender.com', sx - b, y + hb * .8)
  const f = $('flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); audio.tone?.(2600, .05, .05); audio.tone?.(1300, .08, .04, .06)
  c.toBlob((bl) => { if (!bl) return; cardBlob = bl; const img = $('card-img'); if (img.src) URL.revokeObjectURL(img.src); img.src = URL.createObjectURL(bl); const file = new File([bl], 'maplewood-postcard.png', { type: 'image/png' }); $('card-share').hidden = !navigator.canShare?.({ files: [file] }); open('d-card') }, 'image/png')
}
function saveCard() { if (!cardBlob) return; const a = document.createElement('a'); a.href = URL.createObjectURL(cardBlob); a.download = `maplewood-${dayKey()}-${Date.now() % 100000}.png`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); hud.say('Postcard saved to your downloads.') }
async function shareCard() { if (!cardBlob) return; try { await navigator.share({ files: [new File([cardBlob], 'maplewood-postcard.png', { type: 'image/png' })], title: 'Maplewood', text: 'Come and study with me in Maplewood: https://maplewood.onrender.com' }) } catch { } }

// ---- First steps: a small card that shows a new player around, one thing at a time --------------------------------
let tipShown = -1, tipWalk = 0, tipFrom = null, tipEnd = 0, tipPlace = null
const nearCafe = () => { const x = inn ? me.sx : me.x, z = inn ? me.sz : me.z; return places.filter(q => q.kind === 'cafe').sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0] }
const TIPS = [
  { say: () => coarse ? 'Walk with your left thumb, and drag on the right to look around.' : 'Walk with W A S D and look around with the mouse. Hold Shift to run.', done: () => tipWalk > 12 || !!inn || seated() },
  { say: () => `Follow the golden light to ${tipPlace?.n || 'a café'}, then ${coarse ? 'tap Use' : 'press E'} at the door to go in.`, start: () => { tipPlace = nearCafe(); if (tipPlace && !inn) way = tipPlace }, done: () => (!!inn && STUDY.has(inn.place.kind)) || seated() },
  { say: () => `Walk up to a free chair and ${coarse ? 'tap Use' : 'press E'} to sit down.`, done: () => seated() },
  { say: () => `${coarse ? 'Tap Use' : 'Press E'} and pick 25 minutes to start a focus timer. Friends in your city can join in.`, done: () => F.phase !== 'idle' },
  { say: () => `All set. On breaks, head outside: a campfire by the river, fishing, or ${coarse ? 'tap Build' : 'press B'} to build with blocks and plant a garden that grows while you focus. ${coarse ? 'Help lists everything else.' : 'Press ? for every key.'}`, end: true },
]
function tips() {
  if (!playing || (save.tips | 0) >= TIPS.length) return; jobs.wait = Math.max(jobs.wait, 3)
  if (!inn && tipFrom) tipWalk += Math.min(3, Math.hypot(me.x - tipFrom.x, me.z - tipFrom.z)); tipFrom = inn ? null : { x: me.x, z: me.z }
  let i = save.tips | 0; while (!TIPS[i].end && TIPS[i].done()) i++
  if (i !== (save.tips | 0)) { save.tips = i; store.set(save); audio.pop(1250, 1, .07, .12) }
  if (TIPS[i].end) { if (!tipEnd) tipEnd = performance.now() + 10000; else if (performance.now() > tipEnd) return tipStop() }
  if (tipShown !== i) { tipShown = i; const s = TIPS[i], e = $('tip'); s.start?.(); $('tipn').textContent = s.end ? 'Tips' : `Tip ${i + 1} of ${TIPS.length - 1}`; $('tipt').textContent = s.say(); $('tipx').textContent = s.end ? 'Got it' : 'Skip tips'; e.hidden = false; document.body.classList.add('tips'); e.classList.remove('in'); void e.offsetWidth; e.classList.add('in') }
}
function tipStop() { save.tips = TIPS.length; store.set(save); $('tip').hidden = true; document.body.classList.remove('tips'); jobs.wait = Math.min(jobs.wait, 8) }

// ---- Emotes: wave, cheer, dance, clap and sleepy. Keys 1 to 5, or the Emote button on phones ----------------------
const EMOTES = [{ k: 'wave', n: 'Wave', s: 1.4, what: 'Say hi' }, { k: 'cheer', n: 'Cheer', s: 2.2, what: 'Arms up and a little hop' }, { k: 'dance', n: 'Dance', s: 4, what: 'A few happy steps' }, { k: 'clap', n: 'Clap', s: 2.4, what: 'For a friend who just finished' }, { k: 'sleep', n: 'Sleepy', s: 4.5, what: 'Time for a nap' }]
let emSeq = 0
function emote(i) {
  const e = EMOTES[i]; if (!e || !playing || me.frozen) return; if (e.k === 'wave') return wave()
  me.emote = { k: e.k, until: performance.now() + e.s * 1000 }; net.set({ em: [++emSeq, i] })
  if (e.k === 'clap') [0, .3, .6, .9, 1.2, 1.5].forEach(d => setTimeout(() => audio.pop(2300, 1.6, .03, .16), d * 1000)); else if (e.k === 'cheer') audio.hello(); else if (e.k === 'sleep') audio.tone?.(330, .7, .03)
}
const myEmote = () => { const e = me.emote; if (e && (performance.now() > e.until || Math.abs(me.speed) > .6)) me.emote = null; return me.emote?.k || '' }
function emoteMenu() { show('Emotes', coarse ? 'Everyone nearby sees it.' : 'Everyone nearby sees it. Keys 1 to 5 do the same.', EMOTES.map((e, i) => ({ name: e.n, what: e.what, label: coarse ? 'Do it' : String(i + 1), do: () => emote(i) }))) }

// ---- Fishing: face the river, cast, wait for the float to dip, then reel in quickly --------------------------------
let fishing = null, bobber = null, fishSeq = 0
const tip3 = new THREE.Vector3(), look3 = new THREE.Vector3()
const wet = (x, z) => city.d.areas.some(a => a.k === 'water' && inside(a.p, x, z))
// Where a line would land: ahead of the camera, or else ahead of you, on the water and a little to the right, so your own back does not hide the float.
function castSpot() {
  if (inn || me.seat || me.frozen || me.wade || wet(me.x, me.z)) return null; camera.getWorldDirection(look3); const l = Math.hypot(look3.x, look3.z) || 1
  for (const [dx, dz] of [[look3.x / l, look3.z / l], [-Math.sin(me.yaw), -Math.cos(me.yaw)]]) for (const d of [6.2, 5.2, 4.3, 3.5, 2.8]) for (const s of [.9, 0]) { const x = me.x + dx * d - dz * s, z = me.z + dz * d + dx * s; if (wet(x, z)) return { x, z }; const py = pondAt(x, z); if (py !== null) return { x, z, y: py } }
  return null
}
// A pond someone built: open water at about your height, with at least four water blocks around the spot. Returns its surface height.
function pondAt(x, z) {
  if (!build.waterN) return null; const cx = Math.floor(x), cz = Math.floor(z)
  for (let y = Math.floor(me.y) + 1; y >= Math.max(0, Math.floor(me.y) - 2); y--) { if (build.at(cx, y, cz)?.t !== WATER) continue; if (build.at(cx, y + 1, cz)) return null; let n = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (build.at(cx + i, y, cz + j)?.t === WATER) n++; return n >= 4 ? y + .88 : null }
  return null
}
function cast() {
  const c = castSpot(); if (!c || fishing || !save.rod) return; if (me.hold === 'laptop') return hud.say('Put your laptop away first.')
  me.hold = 'rod'; me.yaw = Math.atan2(me.x - c.x, me.z - c.z); me.wave = 0; me.emote = null; const now = performance.now()
  fishing = { ...c, biteAt: now + (6500 + Math.random() * 10000) * (sky.night > .5 ? .85 : 1), bite: 0 }; bobber ||= new Bobber(scene); bobber.show(c.x, c.y ?? Math.max(WATER_Y, snow.ground(c.x, c.z) + .03), c.z); audio.whoosh(); setTimeout(() => audio.splat(.22), 320)
  if (!save.fishTold) { save.fishTold = 1; store.set(save); hud.say(`Wait for the float to dip, then ${coarse ? 'tap Use' : 'press E'} quickly. Catches pay on study breaks; other times you let them go.`) } else hud.say('You cast your line.')
}
const WATER_Y = .05
function fishFrame(dt, t) {
  if (!fishing) return; const f = fishing, now = performance.now(), moved = Math.abs(me.speed) > .5
  if (inn || me.seat || me.frozen || moved || me.hold !== 'rod') return stopFishing(moved ? 'You pack up your rod.' : '')
  if (!f.bite && now > f.biteAt) { f.bite = now; f.until = now + (coarse ? 1900 : 1400); bobber.ripple(); audio.pop(380, 1.3, .12, .35, 'lowpass'); audio.tone?.(880, .12, .05) }
  else if (f.bite && now > f.until) { f.bite = 0; f.biteAt = now + 5000 + Math.random() * 9000; hud.say('It got away. Keep watching the float.') }
  bobber.update(dt, t, me.actor.rodTip(tip3), f.bite ? 1 : 0)
}
function reel() {
  const f = fishing; if (!f?.bite) return; const fish = pickFish({ night: sky.night > .5, weather: sky.weather.name }), cm = sizeOf(fish)
  if (!save.fishbook || typeof save.fishbook !== 'object') save.fishbook = {}; const e = save.fishbook[fish.k] ||= { n: 0, best: 0 }, first = !e.n; e.n++; e.best = Math.max(e.best, cm)
  let paid = 0; if (fish.pay && F.phase === 'break') { const k = Math.round(F.endsAt); if (save.fishPay?.k !== k) save.fishPay = { k, paid: 0 }; paid = Math.max(0, Math.min(fish.pay, 10 - save.fishPay.paid)); save.fishPay.paid += paid; if (paid) earn(paid) }
  if (!fish.junk) { goal('fish'); net.set({ fc: [++fishSeq, FISH.indexOf(fish), cm] }) }
  bobber.ripple(); audio.splat(.3); if (paid) audio.cash(); else audio.pop(1500, 1, .08, .12)
  const why = fish.k === 'bottle' ? `The note inside says: ${NOTES[Math.random() * NOTES.length | 0]}` : fish.junk ? 'Not a fish. Into the bin it goes.' : `${cm} cm. ${paid ? `Sold for $${paid}.` : F.phase === 'break' ? 'You have sold $10 of fish this break, so this one goes back.' : 'You let it go. Catches pay on study breaks.'}`
  hud.big(`${first ? 'New: ' : ''}${fish.n}`, why); stopFishing(''); store.set(save)
}
function stopFishing(msg) { fishing = null; bobber?.hide(); if (me.hold === 'rod') me.hold = ''; if (msg) hud.say(msg) }
function fishBook() {
  const J = save.fishbook || {}, got = FISH.filter(f => J[f.k]?.n), n = got.reduce((a, f) => a + J[f.k].n, 0)
  show('Fish journal', `${got.length} of ${FISH.length} found, ${n} caught in all. Fish on a study break and each catch pays, up to $10 a break.`, FISH.map(f => { const e = J[f.k]; return e?.n ? { name: f.n, what: f.junk ? `Found ${e.n}. ${f.hint}` : `Caught ${e.n}. Biggest ${e.best} cm. Pays $${f.pay}`, label: `${e.n}×`, off: true, do: () => {} } : { name: '???', what: f.hint, label: '?', off: true, do: () => {} } }))
}

// ---- Focus sounds: your own mix of rain, fire, café and river, while you focus -----------------------------------
let mixOn = false
const MIX = ['rain', 'fire', 'cafe', 'river', 'wind'], MIXN = { rain: 'rain', fire: 'fire', cafe: 'café', river: 'river', wind: 'wind' }
function applyMix(on) { mixOn = on; const m = save.mix || {}; if (on && MIX.some(k => m[k] > 0)) music.wake(); if (!music.c) return; for (const k of Object.keys(SOUNDS)) music.sound(k, on ? num(m[k], 0, 1) : 0) }
const soundRow = () => { const m = save.mix || {}, on = MIX.filter(k => m[k] > 0).map(k => MIXN[k]); return { name: 'Focus sounds', what: on.length ? `While you focus: ${on.join(', ')}` : 'Rain, a fire, a quiet café or the river, under your music', label: 'Mix', do: soundsDialog } }
function soundsDialog() {
  if (!save.mix || typeof save.mix !== 'object') save.mix = {}
  $('mixer').replaceChildren(...MIX.map(k => { const l = document.createElement('label'), r = document.createElement('input'), s = document.createElement('span'); s.textContent = SOUNDS[k]; r.type = 'range'; r.min = 0; r.max = 100; r.value = Math.round(num(save.mix[k], 0, 1) * 100); r.oninput = () => { save.mix[k] = Number(r.value) / 100; applyMix(true); store.set(save) }; l.append(s, r); return l }))
  open('d-sounds'); applyMix(true)
}

// ---- Building: whole-metre blocks, a hotbar of nine, and your builds kept for each city ---------------------------
// Your blocks are saved on this device for each city, and everyone there sees them while you are in town.
let wild = null, clickAt = null, build = null, building = false, slot = num(save.slot, 0, 8) | 0, myBlocks = [], aimAt = null, bkTimer = 0, holdB = null, undos = [], gardenAt = 0
// The nine blocks on your hotbar. You can swap any of them for another from the box of blocks (Tab).
const hb = () => { if (!Array.isArray(save.hotbar) || save.hotbar.length !== 9 || !save.hotbar.every(t => PICKS.includes(t))) save.hotbar = PICKS.slice(0, 9); return save.hotbar }, cur = () => hb()[slot]
const dir3 = new THREE.Vector3(), REACH_B = 6.5
// While building you see through your own eyes, so the circle in the middle points exactly where a block goes.
function eyes(dt) {
  const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch); W.set(me.x, me.y + 1.5, me.z)
  if (cam.pos.distanceTo(W) > 30) cam.pos.copy(W); else cam.pos.lerp(W, Math.min(1, dt * 16)); camera.position.copy(cam.pos); T.set(cam.pos.x - sy * cp, cam.pos.y - sp, cam.pos.z - cy * cp); camera.lookAt(T)
  me.actor.root.visible = cam.pos.distanceTo(W) > 1.2; if (Math.abs(camera.fov - 70) > .05) { camera.fov += (70 - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix() }; build.held(cur(), camera, dt, me.speed)
}
function toggleBuild(on = !building) {
  if (on && (inn || !playing)) { if (inn) hud.say('Building is for outside. Step out first.'); return } if (on && soar) soarToggle(false)
  building = on; document.body.classList.toggle('build', on); $('hotbar').hidden = !on; for (const id of ['t-place', 't-break']) $(id).hidden = !on; $('t-build').textContent = on ? 'Done' : 'Build'; $('b-build').classList.toggle('on', on)
  if (on) { stopFishing(''); hotbar(); if (!save.buildTold) { save.buildTold = 1; store.set(save); hud.big('Build mode', coarse ? 'Aim with the circle in the middle, then tap Place or Break.' : 'Aim with the circle. Click to place, right click to break, 1 to 9 or the wheel to pick a block.') } else hud.say(`Building with ${BLOCKS[cur()].n.toLowerCase()}. ${myBlocks.length} of ${MAX_BLOCKS} blocks used here.`) }
  else { aimAt = null; holdB = null; if (me.fly) setFly(false); build.show(null, null); build.held(-1); cam.pitch = clamp(cam.pitch, -.55, 1.15) }
}
function hotbar() {
  const h = $('slots'), list = hb(); if (h.dataset.list !== list.join()) { h.dataset.list = list.join(); h.replaceChildren(...list.map((t, i) => { const b = BLOCKS[t], e = document.createElement('button'); e.type = 'button'; e.title = `${b.n} (${i + 1})`; e.setAttribute('aria-label', b.n); const n = document.createElement('b'); n.textContent = i + 1; e.append(icon(t), n); e.onclick = (ev) => { ev.currentTarget.blur(); pickBlock(i) }; return e })) }
  ;[...h.children].forEach((e, i) => e.classList.toggle('on', i === slot))
}
function pickBlock(i) { slot = (i + 9) % 9; save.slot = slot; hotbar(); const n = $('blockname'); n.textContent = BLOCKS[cur()].n; n.classList.remove('go'); void n.offsetWidth; n.classList.add('go'); audio.pop(1400, 1, .03, .08) }
// The box of every block: choosing one puts it in the slot you have picked.
function blocksBox() {
  if (!building) return; const g = $('blockgrid'); if (!g.children.length) g.append(...CATS.flatMap((name, c) => { const h = document.createElement('h3'); h.className = 'bcat'; h.textContent = name; return [h, ...PICKS.filter(t => catOf(t) === c)] }).map(t => typeof t !== 'number' ? t : (() => { const e = document.createElement('button'); e.type = 'button'; e.dataset.t = t; const n = document.createElement('span'); n.textContent = BLOCKS[t].n; e.append(icon(t, 40), n); e.onclick = () => { const list = hb(), was = list.indexOf(t); if (was >= 0) list[was] = list[slot]; list[slot] = t; store.set(save); $('d-blocks').close(); pickBlock(slot) }; return e })()))
  for (const e of g.children) e.classList.toggle('on', +e.dataset.t === cur()); $('blockcount').textContent = `You have used ${myBlocks.length} of your ${MAX_BLOCKS} blocks in this city.`; holdB = null; open('d-blocks')
}
// Middle click takes the block you are looking at.
function pickAimed() { const t0 = aimAt?.block?.t; if (t0 === undefined) return; const t = kindOf(t0), list = hb(), i = list.indexOf(t); if (i >= 0) return pickBlock(i); list[slot] = t; store.set(save); hotbar(); pickBlock(slot) }
// Holding the button keeps placing or breaking, a few blocks a second.
function holdStart(f) { f(); holdB = { f, next: performance.now() + 380 } }
const sound = (t, hit) => { const s = SND[BLOCKS[t]?.snd] || SND.wood; audio.pop(s[0] * (hit ? .6 : 1), s[1], s[2] * (hit ? 1.6 : 1), s[3] * (hit ? 1.1 : 1), s[4]) }
// Not on the paths, against a building, in front of a door or on a campfire.
function buildable(x, z, y = 0) {
  const cx = x + .5, cz = z + .5
  if (city.kindAt(cx, cz) === K.ROAD) return 'Keep the paths clear: build on the grass.'
  if (city.wall(cx, cz) < 1.2) return 'Too close to a building.'
  if (places.some(p => Math.hypot(p.x - cx, p.z - cz) < 4)) return 'Leave the doors clear.'
  if ((props.park.fires || []).some(f => Math.hypot(f.x - cx, f.z - cz) < 4)) return 'Too close to the campfire.'
  // Trees, lamp posts and benches: a block would stand inside them.
  if (y < 4 && city.solid.push({ x: cx, z: cz }, .4) > 0) return 'Something is in the way: a tree, a lamp or a bench.'
  return ''
}
// The block under the circle in the middle of the screen, and where a new one would go. Runs every frame while building.
function aimBlocks() {
  if (building && inn) toggleBuild(false); if (!building || !playing) return
  if (holdB && performance.now() > holdB.next) { holdB.next = performance.now() + 220; holdB.f() }
  camera.getWorldDirection(dir3); const r = build.ray(camera.position, dir3, REACH_B + 1), far = (c) => Math.hypot(c[0] + .5 - me.x, c[1] + .5 - me.y - .9, c[2] + .5 - me.z) > REACH_B
  aimAt = r && !far(r.place) && r.place[1] <= TOP ? r : null; if (aimAt?.ground && !inside0(aimAt.place)) aimAt = null
  // Furniture and blocks go down on top of a rug, in the same cell.
  if (aimAt?.block && isFlat(aimAt.block.t) && !isFlat(cur()) && build.free(...aimAt.cell, cur())) aimAt = { ...aimAt, place: aimAt.cell }; build.show(aimAt?.place || null, aimAt?.block?.o === 'me' ? aimAt.cell : null, isPlant(cur()) ? 1 : heightOf(cur()), aimAt?.block ? heightOf(aimAt.block.t) : 1)
}
const say1 = (m) => { if (performance.now() > (say1.at || 0)) { say1.at = performance.now() + 1500; hud.say(m) } }
function placeBlock() {
  const r = aimAt; if (!r || !building) return; const [x, y, z] = r.place, fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw), t = chairFor(doorFor(cur(), Math.abs(fz) > Math.abs(fx)), cam.yaw)
  if (myBlocks.length >= MAX_BLOCKS) return say1(`${MAX_BLOCKS} blocks is the most one person can build in a city. Break some to build more.`)
  const why = buildable(x, z, y); if (why) return say1(why)
  if (r.block && isPlant(r.block.t)) return
  if (isPlant(t) && !(y === 0 && city.kindAt(x + .5, z + .5) === K.PARK) && build.at(x, y - 1, z)?.t !== SOIL) return say1('Seeds go on grass or on garden soil.')
  if (!isPlant(t) && !BLOCKS[t].door && !BLOCKS[t].water && x + 1 > me.x - R && x < me.x + R && z + 1 > me.z - R && z < me.z + R && y < me.y + 1.7 && y + heightOf(t) > me.y + .05) return
  if (!build.free(x, y, z, t)) return; const b = [x, y, z, t]; if (!isPlant(t)) puffs.burst(x + .5, y + .1, z + .5, 5, 1.2, .18); myBlocks.push(b)
  // A door gets its upper half too, when there is room above.
  if (BLOCKS[t].door && !BLOCKS[t].up && y < TOP && !build.at(x, y + 1, z) && myBlocks.length < MAX_BLOCKS) { const u = [x, y + 1, z, t + 2]; myBlocks.push(u); undos.push(['group', [b, u]]) } else undos.push(['add', b]); goal('build'); builtChanged(); build.swing(); sound(t)
  if (isPlant(t) && !save.gardenTold) { save.gardenTold = 1; hud.big('Planted', 'Seeds grow while you focus: a stage every 5 minutes of studying in this city. Pick them when they flower.') }
}
function breakBlock() {
  const r = aimAt; if (!r?.block || !building) return; if (r.block.o !== 'me') { const n = people.get(r.block.o)?.actor.name || build.names.get(r.block.o); return say1(`That ${isPlant(r.block.t) ? 'plant' : 'block'} is part of ${n ? n + '’s' : 'someone else’s'} ${isPlant(r.block.t) ? 'garden' : 'build'}.`) }
  const [x, y, z] = r.cell, i = myBlocks.findIndex(b => b[0] === x && b[1] === y && b[2] === z && b[3] === r.block.t); if (i < 0) return; const b = myBlocks[i], t = b[3]
  // A plant in flower is picked and starts again from a sprout.
  if (isPlant(t) && BLOCKS[t].stage === 2) { b[3] = t - 2; builtChanged(); build.swing(); harvest(t, x, y, z); return }
  myBlocks.splice(i, 1); undos.push(['del', b]); if (BLOCKS[t].door) { const j = myBlocks.findIndex(q => q[0] === x && q[2] === z && q[1] === y + (BLOCKS[t].up ? -1 : 1) && BLOCKS[q[3]].door); if (j >= 0) undos.push(['del', myBlocks.splice(j, 1)[0]]) } const above = myBlocks.findIndex(q => q[0] === x && q[1] === y + 1 && q[2] === z && isPlant(q[3])); if (above >= 0) myBlocks.splice(above, 1)
  builtChanged(); build.swing(); puffs.burst(x + .5, y + .5, z + .5, 14, 2.5, .35); sound(t, true)
}
function undoBlock() {
  const u = undos.pop(); if (!u) return say1('Nothing to undo.'); if (u[0] === 'paste' || u[0] === 'group') { const set = new Set(u[1]); myBlocks = myBlocks.filter(q => !set.has(q)); builtChanged(); return say1(u[0] === 'group' ? 'Undone.' : `Took away the ${u[1].length} pasted blocks.`) } const [op, b] = u, i = myBlocks.findIndex(q => q[0] === b[0] && q[1] === b[1] && q[2] === b[2] && q[3] === b[3])
  if (op === 'add' && i >= 0) myBlocks.splice(i, 1); else if (op === 'del' && i < 0 && build.free(b[0], b[1], b[2], b[3]) && myBlocks.length < MAX_BLOCKS) myBlocks.push(b); else return undoBlock()
  undos.length > 60 && undos.shift(); builtChanged(); sound(b[3], op === 'add'); say1('Undone.')
}
// Picking pays a little, up to $40 a day, and counts for the garden goal.
function harvest(t, x, y, z) {
  const d = dayKey(); if (save.gardenPay?.d !== d) save.gardenPay = { d, paid: 0 }; const pay = Math.min(4, 40 - save.gardenPay.paid)
  if (pay > 0) { save.gardenPay.paid += pay; earn(pay) } goal('garden'); audio.pop(2600, .8, .08, .14, 'highpass'); puffs.burst(x + .5, y + .6, z + .5, 10, 1.6, .22)
  const n = BLOCKS[t].plant === 'berry' ? 'a handful of strawberries' : BLOCKS[t].plant === 'sun' ? 'a sunflower' : 'some lavender'; say1(`Picked ${n}${pay > 0 ? `. $${pay}` : '. The market is full for today'}. It will grow again.`); store.set(save)
}
// Your plants in this city grow a stage for every 5 minutes you spend focusing here.
function garden(now) {
  if (F.phase === 'focus' && F.running && gardenAt) { save.grow = (save.grow || 0) + Math.min(5000, now - gardenAt); if (save.grow >= 300e3) { save.grow -= 300e3; let grew = 0, ready = 0, trees = 0; for (const b of [...myBlocks]) if (BLOCKS[b[3]].plant === 'tree') { if (Math.random() < .55 && growTree(b)) { grew++; trees++ } } else if (isPlant(b[3]) && BLOCKS[b[3]].stage < 2) { b[3]++; grew++; if (BLOCKS[b[3]].stage === 2) ready++ } if (grew) { builtChanged(); hud.say(trees ? `While you focused, ${trees === 1 ? 'a sapling' : trees + ' saplings'} grew into ${trees === 1 ? 'a tree' : 'trees'}.` : ready ? `Your garden grew while you focused. ${ready} ${ready === 1 ? 'plant is' : 'plants are'} in flower.` : 'Your garden grew a little while you focused.') } } }
  gardenAt = now
}
function builtChanged() {
  build.set('me', myBlocks); if (!save.builds || typeof save.builds !== 'object') save.builds = {}; save.builds[save.code || 'welcome'] = packBlocks(myBlocks); store.set(save)
  clearTimeout(bkTimer); bkTimer = setTimeout(() => net.set({ bk: packBlocks(myBlocks) }), 250); aimBlocks()
}
// Builds left in this city by people who have gone. Empty k with no blocks clears them all; null starts afresh after joining.
function kept(k, bk, n) {
  if (!build) return; if (k === null || (k === '' && !bk)) { for (const o of [...build.owners.keys()]) if (o.startsWith('k:')) build.owners.delete(o); build.rebuild(); if (k === null && !myBlocks.length && net.yours) { myBlocks = unpackBlocks(net.yours); builtChanged(); hud.say(`Your ${myBlocks.length} blocks in this city are back.`) } return }
  build.set('k:' + str(k, 40), bk ? unpackBlocks(bk) : null, str(n, 16))
}
function clearBuilds() { const n = myBlocks.length; if (!n) return; myBlocks = []; builtChanged(); hud.say(`Cleared your ${n} ${n === 1 ? 'block' : 'blocks'} in this city.`) }
// The world ends where the map ends.
const inside0 = (p) => Math.abs(p[0]) < 500 && Math.abs(p[2]) < 500
// Lanterns you build light the ground around them after dark. The street lights are drawn once; lanterns go on top of a copy.
function lanterns(light) {
  const base = document.createElement('canvas'); base.width = light.c.width; base.height = light.c.height; base.getContext('2d').drawImage(light.c, 0, 0); let timer = 0
  build.onlamps = (list) => { clearTimeout(timer); timer = setTimeout(() => { const g = light.g; g.globalCompositeOperation = 'copy'; g.globalAlpha = 1; g.drawImage(base, 0, 0); g.globalCompositeOperation = 'lighter'; for (const [x, z] of list) light.add(x + .5, z + .5, 7, '#ffb45a', .5); g.globalAlpha = 1; U.tLight.value.needsUpdate = true }, 300) }
}
// Any block about waist high is a seat: you sit on its edge, facing out, and can study there like on a bench.
function blockSeat() {
  if (!build?.count || inn) return null; const cx = Math.floor(me.x), cz = Math.floor(me.z), fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw); let best = null, score = -2
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]]) for (let y = Math.floor(me.y + .1); y >= Math.floor(me.y) - 1 && y >= 0; y--) {
    const x = cx + dx, z = cz + dz, b = build.at(x, y, z); if (!b || isPlant(b.t) || BLOCKS[b.t].door || BLOCKS[b.t].table || BLOCKS[b.t].water || BLOCKS[b.t].hot || BLOCKS[b.t].deco || build.at(x, y + 1, z) || build.at(x, y + 2, z)) continue
    // A chair: sit in the middle of it, facing the way it faces.
    const chair = BLOCKS[b.t].rot, top = y + heightOf(b.t); if ((!dx && !dz && chair === undefined) || top < me.y + (chair !== undefined ? -.15 : .3) || top > me.y + 1.25) continue; const sx = chair !== undefined ? x + .5 : x + .5 - dx * .3, sz = chair !== undefined ? z + .5 : z + .5 - dz * .3, d = Math.hypot(sx - me.x, sz - me.z); if (d > 1.6) continue
    const k = (chair !== undefined ? 1.5 : dx * fx + dz * fz) - d * .3; if (k > score && ![...people.values()].some(a => a.s && !a.s.place && a.s.sit && Math.hypot(a.s.x - sx, a.s.z - sz) < .5)) { score = k; best = { x: sx, z: sz, y: top, yaw: chair !== undefined ? chair * Math.PI / 2 : Math.atan2(dx, dz), d, chair: chair !== undefined, n: BLOCKS[b.t].n.toLowerCase() } }
  }
  return best
}
function sitBlock(s) {
  if (building) toggleBuild(false); const own = build.at(Math.floor(s.x), Math.ceil(s.y) - 1, Math.floor(s.z))?.o === 'me', bench = { x: s.x, z: s.z, yaw: s.yaw, park: own ? 'your build' : 'a build' }
  me.seat = { x: s.x, z: s.z, y: s.y, yaw: s.yaw, bench, out: { x: me.x, z: me.z, y: me.y } }; me.x = s.x; me.z = s.z; me.yaw = s.yaw; me.y = s.y; me.hop = 0; me.vx = me.vz = 0; me.gy = undefined
  hud.say(s.chair ? `Sitting on ${own ? 'your' : 'a'} ${s.n || 'chair'}. Press E to study here.` : own ? 'Sitting on your build. Press E to study here.' : 'Sitting on the edge. Press E to study here.')
}
// A sapling becomes a little maple: a birch trunk and a crown of leaves, all blocks you can change. It waits if there is no room.
const LEAF = ['gold', 'rust', 'bloom'].map(k => BLOCKS.findIndex(b => b.k === k)), LOG = BLOCKS.findIndex(b => b.k === 'birch')
function growTree(s) {
  const [x, y, z] = s, leaf = LEAF[Math.random() * 3 | 0], h = 3 + (Math.random() < .5 ? 1 : 0), L = []
  for (let i = 0; i < h; i++) L.push([x, y + i, z, LOG])
  for (let dy = h - 2; dy <= h; dy++) { const r = dy === h ? 0 : 1; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if ((i || j || dy === h) && !(Math.abs(i) + Math.abs(j) === 2 && dy === h - 2 && Math.random() < .5)) L.push([x + i, y + dy, z + j, leaf]) }
  L.push([x, y + h + 1, z, leaf]); if (y + h + 1 > TOP || myBlocks.length - 1 + L.length > MAX_BLOCKS) return false
  for (const b of L) if ((b[0] !== x || b[1] !== y || b[2] !== z) && (build.at(b[0], b[1], b[2]) || buildable(b[0], b[2], b[1]))) return false
  const i = myBlocks.indexOf(s); if (i < 0) return false; myBlocks.splice(i, 1, ...L); return true
}
// Ducks: crumbs bring every duck nearby paddling over. Once a minute, so the line can be cast in between.
let fedAt = 0
function feedDucks() { const n = wild.feed(me.x, me.z); fedAt = performance.now() + 60e3; save.fed = (save.fed || 0) + 1; store.set(save); puffs.burst(me.x - Math.sin(me.yaw) * 1.2, .5, me.z - Math.cos(me.yaw) * 1.2, 12, 1.4, .12); audio.quack(.8); hud.say(n ? `You scatter some crumbs. ${n > 1 ? `${n} ducks paddle` : 'A duck paddles'} over.` : 'You scatter some crumbs on the water.') }
// Flying while you build: double-tap Space (or Jump). Space rises, Shift (or Down) sinks.
let spaceAt = 0
function tapSpace() { const now = performance.now(); if (building && !inn && now - spaceAt < 320) { setFly(!me.fly); spaceAt = 0; return } spaceAt = now }
function setFly(on) { me.fly = on; $('t-down').hidden = !on; input.down = false; if (on) { me.vy = 0; hud.say(coarse ? 'Flying. Hold Jump to rise and Down to sink. Double-tap Jump to land.' : 'Flying. Hold Space to rise and Shift to sink. Double-tap Space to land.') } else { input.keys.delete('Space'); hud.say('Landing.') } }

// ---- Fly mode (O) ----------------------------------------------------------------------------------------------
// Leave your body where it stands and lift off: glide anywhere over the forest and look down on all of it. W A S D glide
// (faster the higher you are), Space rises, Shift sinks, the mouse looks. E lands you on the ground right below, O flies
// you back, U takes the sky tour, and a click on the big map glides you straight there. Your body waits where you left
// it, and everyone else still sees it there.
function soarToggle(on = !soar) {
  if (on === !!soar) return
  if (on && (!playing || inn || busy)) { if (inn) hud.say('Fly mode is for outside. Step out first.'); return }
  if (on) {
    if (me.scope) stopScope(); if (building) toggleBuild(false)
    soar = { x: cam.pos.x, y: Math.max(cam.pos.y, snow.ground(cam.pos.x, cam.pos.z) + 2), z: cam.pos.z, vx: 0, vy: 0, vz: 0, lift: 20, goal: null, tour: null }
    input.down = false; $('t-down').hidden = false; $('b-fly').classList.add('on'); $('b-fly').textContent = 'Fly back'; $('t-fly').textContent = 'Back'; document.body.classList.add('soaring')
    save.flights = (save.flights || 0) + 1; store.set(save); audio.pop?.(260, 1.4, .6, .05, 'lowpass')
    if (!save.flyTold) { save.flyTold = 1; store.set(save); hud.big('Fly mode', coarse ? 'Drag to look and use the stick to glide. Jump rises, Down sinks. Use lands you below; Land flies you back.' : 'W A S D to glide, Space to rise, Shift to sink, the mouse to look. E lands you below, U takes the sky tour, O flies you back. Click the map (M) to glide anywhere.') }
    else hud.say(coarse ? 'Up you go. Use lands you below; Land flies you back.' : 'Up you go. E lands you below, U takes the sky tour, O flies you back.')
  } else {
    soar = null; $('t-down').hidden = !me.fly; $('b-fly').classList.remove('on'); $('b-fly').textContent = 'Fly'; $('t-fly').textContent = 'Fly'; document.body.classList.remove('soaring')
    input.keys.delete('Space'); input.down = false; cam.pitch = clamp(cam.pitch, -.55, 1.15); cam.pos.set(0, -99, 0)
  }
}
// Where the world should look its best while you fly: the ground a little ahead, further ahead the higher you are.
function soarAt() { const a = Math.min(70, Math.max(0, soar.y - snow.ground(soar.x, soar.z)) * .9); return { x: soar.x - Math.sin(cam.yaw) * a, z: soar.z - Math.cos(cam.yaw) * a } }
function glide(dt, f, s, on) {
  const up = (on('Space') ? 1 : 0) - (on('ShiftLeft', 'ShiftRight') || input.down ? 1 : 0), moving = f || s || up
  if (moving && (soar.tour || soar.goal)) { if (soar.tour) hud.say('You take over. Fly on, or press U for the tour again.'); soar.tour = soar.goal = null }
  if (soar.tour) return tourStep(dt)
  if (soar.goal) { goalStep(dt); return }
  const alt = soar.y - snow.ground(soar.x, soar.z), v = clamp(8 + alt * .32, 8, 44), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), l = Math.max(1, Math.hypot(f, s)), q = Math.min(1, dt * 2.6)
  soar.vx += ((-sy * f - cy * s) / l * v - soar.vx) * q; soar.vz += ((-cy * f + sy * s) / l * v - soar.vz) * q
  soar.vy += (up * clamp(5 + alt * .22, 5, 26) + soar.lift - soar.vy) * Math.min(1, dt * 3); soar.lift = Math.max(0, soar.lift - dt * 9)
  soar.x = clamp(soar.x + soar.vx * dt, 8 - HALF, HALF - 8); soar.z = clamp(soar.z + soar.vz * dt, 8 - HALF, HALF - 8); soar.y = Math.min(190, soar.y + soar.vy * dt); aboveAll(dt)
}
// Never through the ground or a roof: over a building, stay high enough to clear it.
function aboveAll(dt) { const floor = snow.ground(soar.x, soar.z) + (city.wall(soar.x, soar.z) < 2 ? 22 : 1.6); if (soar.y < floor) { soar.y = Math.max(soar.y + (floor - soar.y) * Math.min(1, dt * 7), floor - 6); soar.vy = Math.max(0, soar.vy) } }
function soarLook(dt) {
  W.set(soar.x, soar.y, soar.z); cam.pos.copy(W); camera.position.copy(W); const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch)
  T.set(W.x - sy * cp, W.y - sp, W.z - cy * cp); camera.lookAt(T); me.actor.root.visible = true
  if (Math.abs(camera.fov - 66) > .05) { camera.fov += (66 - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix() }
}
// E while flying: down to the open ground right below (the nearest spot clear of buildings and the river), back in your body.
async function land() {
  if (!soar || busy) return; let to = null
  for (let r = 0; r < 16 && !to; r += .5) for (let a = 0; a < 6.3; a += r ? Math.min(.8, .6 / r) : 7) { const qx = soar.x + Math.cos(a) * r, qz = soar.z + Math.sin(a) * r; if (Math.abs(qx) < 500 && Math.abs(qz) < 500 && city.wall(qx, qz) > .7 && !wet(qx, qz)) { to = [qx, qz]; break } }
  if (!to) { hud.say('No open ground right below. Glide a little further, then press E again.'); return }
  busy = true; await fade(true)
  try { if (me.seat) standUp(); [me.x, me.z] = to; city.move(me, 0, 0, R); me.y = snow.ground(me.x, me.z); me.vx = me.vz = 0; me.speed = 0; if (me.actor.pet) me.actor.pet.userData.snap = true; soarToggle(false); me.where = city.where(me.x, me.z) }
  finally { busy = false; last = performance.now(); fade(false) }
  hud.say(`You land at ${me.where.main || 'the forest'}.`)
}
// A click on the big map while flying: glide there, fast and high enough to see around.
function flyTo(x, z) { if (!soar) return; soar.tour = null; soar.goal = { x: clamp(x, 8 - HALF, HALF - 8), z: clamp(z, 8 - HALF, HALF - 8) }; hud.say(`Gliding to ${city.where(soar.goal.x, soar.goal.z).main || 'that spot'}.`) }
function goalStep(dt) {
  const g = soar.goal, dx = g.x - soar.x, dz = g.z - soar.z, d = Math.hypot(dx, dz)
  if (d < 1.5) { soar.goal = null; soar.vx = soar.vz = soar.vy = 0; hud.say(`Over ${city.where(soar.x, soar.z).main || 'the forest'}. E lands you here.`); return }
  const v = clamp(d * 1.1, 8, 95) * dt, step = Math.min(d, v); soar.x += dx / d * step; soar.z += dz / d * step
  soar.y += (Math.max(soar.y, snow.ground(soar.x, soar.z) + 45) - soar.y) * Math.min(1, dt * 1.5); aboveAll(dt)
  cam.yaw += angle(Math.atan2(-dx, -dz) - cam.yaw) * Math.min(1, dt * 2.5); cam.pitch += (.55 - cam.pitch) * Math.min(1, dt * 1.5)
}
// The sky tour (U while flying): one slow loop over the best of the forest (the cafés, the library, the shops, the
// campfires and the river), looking ahead and a little down, naming each sight as you pass. Any move key takes over.
function tour() {
  if (!soar) return; if (soar.tour) { soar.tour = null; hud.say('Tour stopped. You are flying on your own.'); return }
  const stops = [], apart = (x, z) => stops.every(q => Math.hypot(q.x - x, q.z - z) > 70)
  for (const k of ['books', 'cafe', 'pets', 'market']) for (const p of places) if (p.kind === k && apart(p.wx, p.wz) && stops.length < 6) stops.push({ x: p.wx + p.nx * 14, z: p.wz + p.nz * 14, n: p.n })
  for (const f of props.park.fires || []) if (apart(f.x, f.z) && stops.length < 9) stops.push({ x: f.x, z: f.z, n: 'a campfire' })
  const river = city.d.areas.find(a => a.k === 'water'); if (river) { let x = 0, z = 0; const n = river.p.length / 2; for (let i = 0; i < river.p.length; i += 2) { x += river.p[i]; z += river.p[i + 1] } if (apart(x / n, z / n)) stops.push({ x: x / n, z: z / n, n: 'the river' }) }
  if (stops.length < 2) { hud.say('Nothing to tour here yet.'); return }
  let at = { x: soar.x, z: soar.z }; const route = [], left = [...stops]; while (left.length) { left.sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z)); at = left.shift(); route.push(at) }
  const pts = [new THREE.Vector3(soar.x, Math.max(soar.y, snow.ground(soar.x, soar.z) + 30), soar.z), ...route.map((q, i) => new THREE.Vector3(q.x, snow.ground(q.x, q.z) + 32 + (i % 3) * 6, q.z))]
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal'), len = curve.getLength()
  soar.goal = null; soar.tour = { curve, len, u: 0, route, said: -1, speed: clamp(len / 110, 12, 26) }
  hud.say(`The sky tour: ${route.length} sights in about two minutes. Sit back; any move key takes over.`)
}
function tourStep(dt) {
  const r = soar.tour; r.u += dt * r.speed / r.len; if (r.u >= 1) { soar.tour = null; hud.say('That was the tour. Fly on, land with E, or press O to fly back.'); return }
  const p = r.curve.getPointAt(r.u), tn = r.curve.getTangentAt(r.u); soar.x = p.x; soar.y = p.y; soar.z = p.z; soar.vx = soar.vz = soar.vy = 0; aboveAll(dt)
  cam.yaw += angle(Math.atan2(-tn.x, -tn.z) - cam.yaw) * Math.min(1, dt * 1.4); cam.pitch += (.42 - cam.pitch) * Math.min(1, dt * .8)
  const i = r.route.findIndex((q, k) => k > r.said && Math.hypot(q.x - soar.x, q.z - soar.z) < 40); if (i >= 0) { r.said = i; hud.say(`Below: ${r.route[i].n}.`) }
}
// Place names in the air while you fly: every café, shop and the library within a few hundred metres gets a small sign.
function tags() {
  const box = $('tags'); if (!soar || !playing) { if (tagsOn) { tagsOn = false; box.hidden = true } return }
  if (!tagList) tagList = places.map(p => { const el = document.createElement('b'); el.textContent = p.n; box.append(el); return { x: p.wx - p.nx * 5, z: p.wz - p.nz * 5, y: snow.ground(p.wx, p.wz) + 14, el } })
  tagsOn = true; box.hidden = false; skyV ??= new THREE.Vector3(); const show = soar.y - snow.ground(soar.x, soar.z) > 10, w = innerWidth, h = innerHeight
  for (const t of tagList) {
    const d = Math.hypot(t.x - soar.x, t.z - soar.z); let o = 0
    if (show && d < 420) { skyV.set(t.x, t.y, t.z).project(camera); if (skyV.z < 1 && Math.abs(skyV.x) < 1.05 && Math.abs(skyV.y) < 1.05) { o = clamp(1.25 - d / 400, .3, 1); t.el.style.transform = `translate(${((skyV.x + 1) / 2 * w).toFixed(1)}px, ${((1 - skyV.y) / 2 * h).toFixed(1)}px) translate(-50%, -100%)` } }
    if (t.o !== o) { t.o = o; t.el.style.opacity = o }
  }
}
// Build codes: your blocks here, measured from their corner, so a friend can build the same thing anywhere.
function planDialog() {
  const out = $('plan-out'); if (myBlocks.length) { let x0 = 1e9, z0 = 1e9; for (const b of myBlocks) { x0 = Math.min(x0, b[0]); z0 = Math.min(z0, b[2]) } out.value = 'MW1.' + packBlocks(myBlocks.map(b => [b[0] - x0, b[1], b[2] - z0, isPlant(b[3]) ? b[3] - BLOCKS[b[3]].stage : b[3]])) } else out.value = ''
  out.placeholder = 'Build something first: your code shows up here.'; $('plan-copy').disabled = !myBlocks.length; $('plan-in').value = ''; planTurn = 0; $('plan-turn').textContent = 'Turn it'; open('d-plan')
}
async function planCopy() { const v = $('plan-out').value; if (!v) return; try { await navigator.clipboard.writeText(v); $('plan-copy').textContent = 'Copied' } catch { $('plan-out').select(); $('plan-copy').textContent = 'Select and copy' } setTimeout(() => { $('plan-copy').textContent = 'Copy code' }, 2000) }
function planPlace() {
  const v = $('plan-in').value.trim().replace(/\s+/g, ''); if (!v.startsWith('MW1.')) { $('plan-in').setCustomValidity('That is not a Maplewood build code. They start with MW1.'); $('plan-in').reportValidity(); return } $('plan-in').setCustomValidity('')
  if (inn) return hud.say('Paste builds outside.'); const list = turnPlan(unpackBlocks(v.slice(4)), planTurn); if (!list.length) return hud.say('That code has no blocks in it.')
  const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw), ox = Math.floor(me.x + fx * 3), oz = Math.floor(me.z + fz * 3), oy = Math.max(0, Math.floor(me.y + .2)); let skip = 0; const added = [], seen = new Set()
  for (const [x, y, z, t] of list) { const b = [ox + x, oy + y, oz + z, t], k = b.slice(0, 3).join() + isFlat(t); if (myBlocks.length >= MAX_BLOCKS || b[1] > TOP || seen.has(k) || !build.free(b[0], b[1], b[2], t) || buildable(b[0], b[2], b[1]) || Math.abs(b[0]) > 500 || Math.abs(b[2]) > 500) { skip++; continue } seen.add(k); myBlocks.push(b); added.push(b) }
  $('d-plan').close(); if (!added.length) return hud.say('No room for that build here. Find an open patch of grass.'); undos.push(['paste', added]); builtChanged(); audio.pop(520, 1.2, .1, .3, 'lowpass')
  hud.say(`Built ${added.length} ${added.length === 1 ? 'block' : 'blocks'}${skip ? `, ${skip} did not fit` : ''}. Ctrl+Z takes it away.`)
}
// Builds in the Places list: yours and everyone else's in this city, biggest first, with the way there.
function buildList(x, z) {
  const spots = []; for (const [o, list] of build.owners) { if (list.length < 3) continue; let sx = 0, sz = 0; for (const b of list) { sx += b[0] + .5; sz += b[2] + .5 } const n = o === 'me' ? 'Your build' : `${people.get(o)?.actor.name || build.names.get(o) || 'Someone'}’s build`; spots.push({ n, x: sx / list.length, z: sz / list.length, size: list.length, away: o.startsWith('k:') }) }
  if (!spots.length) return; const h = document.createElement('h3'), u = document.createElement('ul'); h.textContent = 'Builds'; h.style.setProperty('--c', '#c98a4a')
  u.append(...spots.sort((a, b) => b.size - a.size).slice(0, 6).map(s => { const li = document.createElement('li'), a = document.createElement('div'), n = document.createElement('strong'), m = document.createElement('span'), b = document.createElement('button'), d = Math.hypot(s.x - x, s.z - z); n.textContent = s.n; m.textContent = `${Math.round(d)} m. ${s.size} blocks${s.away ? ', built by someone who has gone' : ''}`; b.textContent = 'Show the way'; b.onclick = () => { way = { n: s.n, x: s.x, z: s.z + 3, i: -1 }; $('d-places').close(); hud.say(`Follow the light to ${s.n.toLowerCase().startsWith('your') ? 'your build' : s.n}.`) }; a.append(n, m); li.append(a, b); return li }))
  $('placelist').append(h, u)
}
// A shooting star now and then on clear nights, somewhere in front of you.
let wishAt = 0
function shootingStar() { if (inn || !playing) return; save.wishes = (save.wishes || 0) + 1; audio.tone(2093, 1.1, .018); audio.tone(2794, 1.2, .012, (audio.c?.currentTime || 0) + .14); if (performance.now() > wishAt) { wishAt = performance.now() + 240e3; hud.say(save.wishes === 1 ? 'A shooting star! Press E to make a wish.' : 'Another shooting star. Press E to wish.') } }
// How far the camera can back away from you before it would go into a block.
function blockRay(o, x, y, z, max) { if (!build.count) return max; const d = blockRay.d ||= {}; d.x = x; d.y = y; d.z = z; const r = build.ray(o, d, max, true); return r && !r.ground ? Math.max(.3, r.t - .3) : max }
// Gift boxes someone else put down open once a day each, for a dollar or three (up to $10 a day) or a cookie, and a kind note.
const GIFT_NOTES = ['Keep going. You are doing great.', 'A warm wish for your studies.', 'Time for a stretch and a sip of water.', 'You have got this.', 'Merry Christmas, from the forest.', 'One page at a time.', 'Rest is part of the work too.']
function giftNear() {
  if (!build?.count || inn || me.seat) return null; const cx = Math.floor(me.x), cz = Math.floor(me.z), cy = Math.floor(me.y + .1); let best = null, bd = 1.7
  for (let x = cx - 1; x <= cx + 1; x++) for (let z = cz - 1; z <= cz + 1; z++) for (let y = Math.max(0, cy - 1); y <= cy + 1; y++) { const b = build.at(x, y, z); if (b?.t !== GIFT || b.o === 'me') continue; const d = Math.hypot(x + .5 - me.x, z + .5 - me.z); if (d < bd) { bd = d; best = { x, y, z, o: b.o } } }
  return best
}
function openGift(gf) {
  const d = dayKey(), k = `${gf.o}:${gf.x},${gf.y},${gf.z}`; if (save.gifts?.d !== d) save.gifts = { d, opened: [], paid: 0 }; const G = save.gifts
  if (G.opened.includes(k)) return hud.say('You opened this gift today. It fills up again tomorrow.')
  G.opened.push(k); if (G.opened.length > 80) G.opened.shift(); const from = people.get(gf.o)?.actor.name || build.names.get(gf.o), pay = Math.min(1 + Math.floor(Math.random() * 3), 10 - G.paid), note = GIFT_NOTES[Math.random() * GIFT_NOTES.length | 0]
  if (pay > 0) { G.paid += pay; earn(pay) } else save.snacks = (save.snacks || 0) + 1; store.set(save); audio.bell(); puffs.burst(gf.x + .5, gf.y + 1.1, gf.z + .5, 16, 2, .2)
  hud.big(from ? `A gift from ${from}` : 'A gift', `${pay > 0 ? `$${pay}` : 'A cookie, in your Bag'}, and a note: “${note}”`)
}
// A pasted build turned a quarter round k times, then moved back so its corner is at 0, 0.
let planTurn = 0
function turnPlan(list, k) { if (!k) return list; let out = list.map(([x, y, z, t]) => { for (let i = 0; i < k; i++) [x, z] = [z, -x]; return [x, y, z, turned(t, k)] }); let x0 = 1e9, z0 = 1e9; for (const b of out) { x0 = Math.min(x0, b[0]); z0 = Math.min(z0, b[2]) } return out.map(([x, y, z, t]) => [x - x0, y, z - z0, t]) }
// Leaves never pile up on or under what people build: every block on the ground keeps its patch pressed flat, as footsteps do,
// so low things (log benches, campfires, slabs) are not buried. Leaves keep settling, so it is gone over again every few seconds.
let flatV = -1, flatAt = 0
function flattenBuilds(t) {
  flatV = build.version; flatAt = t + 4; const H = snow.H, seen = new Set()
  for (const list of build.owners.values()) for (const b of list) { if (b[1] !== 0) continue; const k = b[0] * 4096 + b[2]; if (seen.has(k)) continue; seen.add(k); let changed = false
    for (let u = -.125; u < 1.2; u += .25) for (let v = -.125; v < 1.2; v += .25) { const i = snow.i(b[0] + u, b[2] + v); if (i >= 0 && H[i] > 4) { H[i] = i * 7 & 3; changed = true } }
    if (changed) snow.touch(b[0] + .5, b[2] + .5, 1) }
}
// Toasting marshmallows at any campfire, the forest's or one you built. It browns only while you hold it over the fire: about six
// seconds to golden, and about five more before it darkens. Eaten golden it warms you right up; it can catch fire if you wait too long.
function fireNear() { return inn ? 0 : Math.max(nature.fireNear, build.fireNear) }
function toastWord(v = me.toast || 0) { return v < .25 ? 'still white' : v < .5 ? 'warming up' : v < .95 ? 'golden' : v < 1.1 ? 'getting dark' : 'burnt' }
function startToast() { me.hold = 'stick'; me.toast = 0; me.toastSaid = 0; audio.pop(700, 1, .1, .12); hud.say('Hold it over the fire. Press E to eat it when it is golden.') }
function toastTick(dt) {
  const f = fireNear(); if (f > .3) me.toast = Math.min(1.2, (me.toast || 0) + dt / 14 * Math.min(1.3, f * 1.6))
  if (me.toast >= .52 && me.toastSaid < 1) { me.toastSaid = 1; hud.say('Golden now. Press E to eat it.'); audio.pop(1800, 2, .05, .08) }
  if (me.toast >= 1.1 && me.toastSaid < 2) { me.toastSaid = 2; hud.say('Oops, it caught fire and went black.'); audio.pop(320, .8, .2, .16, 'lowpass') }
}
function eatToast() {
  const v = me.toast || 0, w = toastWord(v); me.hold = ''; me.toast = 0; audio.pop(520, 1, .12, .16); audio.pop(640, 1, .1, .12)
  const [say, warm] = w === 'golden' ? ['Golden all the way round. Perfect.', 1] : w === 'warming up' ? ['Warm and gooey.', .25] : w === 'getting dark' ? ['A bit dark, still sweet.', .3] : w === 'burnt' ? ['Charred black. You eat it anyway.', .15] : ['Soft and cold in the middle. Hold it over the fire a little longer next time.', .1]
  me.warm = Math.min(1, me.warm + warm); if (w === 'golden') { save.mallows = (save.mallows || 0) + 1; store.set(save); puffs.burst(me.x, 1.2, me.z, 8, 1.2, .2) } hud.say(say + (w === 'golden' && save.mallows % 5 === 0 ? ` That is ${save.mallows} perfect ones.` : ''))
}
// A shooting star gives you six seconds to make a wish. The first wish of the day brings a little luck.
const WISHES = ['You wish for a calm week and work that goes well. The star winks out.', 'You wish for good friends to study with. Somewhere a door creaks open.', 'You wish to finish what you started. The night feels on your side.', 'You wish for a cosy winter. The fire somewhere crackles in reply.', 'You wish for one more quiet evening like this one.', 'You keep your wish to yourself. That is how they work.']
function wish() {
  wishUntil = 0; const d = dayKey(), lucky = save.wished !== d; if (audio.c) { const t0 = audio.c.currentTime; audio.tone(1568, .5, .05, t0); audio.tone(2093, .7, .04, t0 + .14) } puffs.burst(me.x, 2.2, me.z, 14, 2, .3)
  if (lucky) { save.wished = d; earn(3); store.set(save) } hud.say(WISHES[Math.random() * WISHES.length | 0] + (lucky ? ' A little luck: $3.' : ''))
}
// In the pet shop: say hello to the animals in their pens.
const HELLO = { cat: ['The cat stretches and purrs at you.', 'The cat bumps its head against your hand.'], fox: ['The fox tilts its head, then yips.', 'The fox wags its big tail.'], bunny: ['The bunny wiggles its nose and hops over.', 'The bunny flops down, very relaxed.'], dog: ['The pup wags so hard its whole body wiggles.', 'The pup rolls over for a belly rub.'], hedgehog: ['The hedgehog sniffs your fingers, then uncurls.', 'A tiny snuffle. The hedgehog seems to approve.'], owl: ['The owl turns its head nearly all the way round.', 'The owl blinks slowly at you. Hoo.'], redpanda: ['The red panda stands up on its back legs to see you.', 'The red panda curls its striped tail round itself.'] }
function greet(k) { const l = HELLO[k]; audio.pop({ fox: 1300, cat: 900, dog: 700, owl: 500, hedgehog: 2200, redpanda: 1500 }[k] || 1800, 2, .08, .12); me.warm = Math.min(1, me.warm + .08); hud.say(l[Math.random() * l.length | 0] + (save.pets?.includes(k) ? '' : ' You can adopt one at the counter.')) }
// Upstairs. Cafés and the library and bookshop have a loft up a spiral stair. Upstairs counts as a place of its own, numbered after
// all the doors, so people see only who is on their floor.
const floors = new Map()
function upstairs(p) { let u = floors.get(p); if (!u) floors.set(p, u = { ...p, i: places.length + p.i, floor: 1, base: p }); return u }
function placeAt(i) { return i > places.length ? places[i - places.length - 1] : places[i - 1] }
async function stairs(up) {
  if (busy || !inn) return; busy = true; audio.pop(420, 3, .09, .1); const base = inn.place.base || inn.place, p = up ? upstairs(base) : base; try {
    await fade(true); const r = room(p); r.enter(); me.place = p.i; me.seat = null; const [x, z, yaw] = up ? r.plan.arrive : r.plan.foot; me.x = x; me.z = z; me.y = 0; me.hop = 0; me.vx = me.vz = 0; me.yaw = cam.yaw = yaw; cam.pitch = .12; inn = r; r.scene.add(marks); me.actor.moveTo(r.scene, indoorBody, indoor); r.update(Date.now() / 1000, U.uSky.value, calm); look(.016, 0); post.rush = true; await post.warm(r.scene); post.scene = r.scene; p.room = r; cam.pos.set(0, -99, 0)
  } finally { post.rush = busy = false; last = performance.now(); fade(false) } hud.big(up ? 'Upstairs' : base.n, up ? 'Quiet tables, sofas and window seats' : KINDS[base.kind].what)
}
// Kites: bought from the bag, flown outdoors. The kite climbs with the wind, and everyone sees it.
let kiteT = 0
function flyKite() {
  if (me.hold === 'kite') { me.hold = ''; hud.say('Kite wound in, back in the bag.'); return bag() }
  if (inn) return hud.say('Kites are for outside. Try the park or the river bank.'); if (me.seat) return hud.say('Stand up first.')
  me.hold = 'kite'; me.toast = 0; $('d-offer').close(); audio.pop(700, 2, .2, .08); hud.say(sky.weather.storm > .4 ? 'Up it goes, high on the gusty wind!' : 'Up it goes. It climbs higher when the wind picks up.')
}
// The piano in the café loft: each press plays a short, gentle phrase in D dorian, the key the radio's waltz is in.
// The phrase comes from a number, which is sent round, so everyone in the loft hears the same tune.
const KEYS_D = [293.66, 329.63, 349.23, 392, 440, 493.88, 523.25, 587.33, 659.25, 698.46, 783.99, 880]
let pianoUntil = 0, pianoSeq = 0
function piano() {
  me.yaw = Math.PI; me.vx = me.vz = 0; const seed = Math.random() * 4e9 >>> 0; net.set({ pi: [++pianoSeq, seed] }); me.actor.notes()
  if (!audio.c) return hud.say('Turn the sound on to hear the piano.'); phrase(seed, 1); hud.say(['You play a soft little tune.', 'A quiet melody fills the loft.', 'The regulars look up and smile.'][Math.random() * 3 | 0])
}
function phrase(seed, v) {
  if (!audio.c) return; let r = seed >>> 0; const rnd = () => (r = (Math.imul(r, 1103515245) + 12345) >>> 0) / 4294967296, t0 = Math.max(audio.c.currentTime, pianoUntil); let n = 4 + (rnd() * 3 | 0), t = t0
  // A bass note and its fifth, then a melody that wanders by steps and comes home.
  audio.tone(KEYS_D[0] / 2, 2.6, .035 * v, t, 'triangle'); audio.tone(KEYS_D[4] / 2, 2.4, .025 * v, t + .02, 'triangle')
  for (let i = 0; i < 9; i++) { const len = [.32, .32, .64][rnd() * 3 | 0]; audio.tone(KEYS_D[n], len * 2.2, .05 * v, t, 'triangle'); audio.tone(KEYS_D[n] * 2, len * 1.2, .012 * v, t); t += len; n = i === 7 ? 7 : Math.max(0, Math.min(KEYS_D.length - 1, n + [-2, -1, -1, 1, 1, 2][rnd() * 6 | 0])) }
  audio.tone(KEYS_D[0], 2.4, .03 * v, t, 'triangle'); pianoUntil = t + .3
}
// The telescopes by the river campfires. At night, look through one and find the moon and four star patterns: each is worth $1 the
// first time you spot it each day, and spotting all five for the first time ever is worth $10.
const SC = new THREE.Vector3()
function startScope(s) {
  if (sky.night < .45) return hud.say('Too bright for stars just now. Come back after dark.')
  me.scope = s; me.vx = me.vz = 0; me.speed = 0; me.x = s.x - Math.sin(s.yaw) * .8; me.z = s.z - Math.cos(s.yaw) * .8; me.yaw = cam.yaw = s.yaw + Math.PI; cam.pitch = .2; me.sight = ''
  let o = $('scope'); if (!o) { o = document.createElement('div'); o.id = 'scope'; o.innerHTML = '<b></b><i></i>'; document.body.append(o) } o.querySelector('b').textContent = ''; o.querySelector('i').textContent = 'Move the mouse to look round the sky. Find the moon and the star patterns. Press E or walk to step back.'; document.body.classList.add('scoping'); audio.pop(600, 3, .1, .08)
}
function stopScope() { me.scope = null; document.body.classList.remove('scoping'); me.actor.root.visible = true; cam.pitch = .2 }
function scopeLook(dt) {
  const s = me.scope, el = lerp(1.35, .2, clamp((cam.pitch + .55) / 1.7, 0, 1)), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), ce = Math.cos(el)
  camera.position.set(s.x - Math.sin(s.yaw) * .3, snow.ground(s.x, s.z) + 1.4, s.z - Math.cos(s.yaw) * .3); SC.set(-sy * ce, Math.sin(el), -cy * ce); T.copy(camera.position).add(SC); camera.lookAt(T); cam.pos.copy(camera.position); me.actor.root.visible = false
  if (Math.abs(camera.fov - 26) > .05) { camera.fov += (26 - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix() }
  const moon = sky.u.dir.value, list = [...SIGHTS, ...(moon.y > .05 ? [{ n: 'The Moon', what: 'Blocky craters, close enough to count', dir: moon }] : [])], hit = list.find(q => SC.dot(q.dir) > .9975), o = $('scope'), n = hit?.n || ''
  if (n === me.sight) return; me.sight = n; o.querySelector('b').textContent = hit ? `${hit.n}: ${hit.what}` : ''; if (!hit) return
  const d = dayKey(); if (save.stars?.d !== d) save.stars = { d, seen: [] }; if (save.stars.seen.includes(n)) return; save.stars.seen.push(n); earn(1); audio.tone(1568, .4, .04, audio.c?.currentTime || 0)
  const ever = save.starlog = [...new Set([...(save.starlog || []), n])]; store.set(save); if (ever.length === SIGHTS.length + 1 && !save.stargazer) { save.stargazer = true; earn(10); store.set(save); hud.big('Stargazer: $10', 'You found the moon and every star pattern.') } else hud.say(`You spotted ${n}. $1.`)
}
// Admins only: jump straight to a place, a campfire, a telescope or any spot on the map, from wherever you are, indoors or out.
let jumps = []
function jumpList() {
  const pk = props.park; jumps = [...places.map(p => ({ n: `${p.n} (${KINDS[p.kind].name})`, x: p.x, z: p.z, p })), ...places.filter(p => p.kind === 'cafe' || p.kind === 'books').map(p => ({ n: `${p.n}, upstairs`, x: p.x, z: p.z, p, up: true })), ...(pk.fires || []).map(f => ({ n: f.n, x: f.x + 3.5, z: f.z })), ...(pk.scopes || []).map(s => ({ n: `Telescope by the ${s.n.replace(/^Campfire /, 'campfire ')}`, x: s.x - Math.sin(s.yaw) * 1.2, z: s.z - Math.cos(s.yaw) * 1.2 }))]
  $('ad-to').replaceChildren(...jumps.map((o, i) => { const e = document.createElement('option'); e.value = i; e.textContent = o.n; return e }))
}
async function jumpTo(x, z, label, into = null, up = false) {
  if (!net.admin || busy) return; if (me.scope) stopScope(); if (me.seat) standUp(); busy = true; await fade(true)
  try {
    if (inn) { if (me.hold === 'book') me.hold = ''; me.basket = []; me.seat = null; inn = null; me.place = 0; me.actor.moveTo(scene); post.scene = scene }
    // The nearest open ground: not inside a building, and inside the map.
    let to = null; for (let r = 0; r < 40 && !to; r += .5) for (let a = 0; a < 6.3; a += r ? Math.min(.8, .6 / r) : 7) { const qx = clamp(x + Math.cos(a) * r, -500, 500), qz = clamp(z + Math.sin(a) * r, -500, 500); if (city.wall(qx, qz) > .7) { to = [qx, qz]; break } }
    [me.x, me.z] = to || [0, 0]; city.move(me, 0, 0, R); me.y = snow.ground(me.x, me.z); me.vx = me.vz = 0; me.speed = 0; cam.pos.set(0, -99, 0); if (me.actor.pet) me.actor.pet.userData.snap = true
  } finally { busy = false; last = performance.now(); fade(false) }
  if (into) { await goIn(into); if (up && inn) await stairs(true) } else hud.say(`You jump to ${label}.`)
}
// Weather sounds (rain and wind) on or off, kept between visits. The switch is in the radio (R).
function weatherSound() { const on = save.weatherSound !== false; audio.setWeather(on); $('r-weather').textContent = `Weather sounds: ${on ? 'on' : 'off'}`; $('r-weather').classList.toggle('on', !on) }
// The first screen: a slow tour of the prettiest spots, 22 seconds each, with a short fade between: the first campfire seen from over
// the river, the front of a café, and high over the forest along the river. With reduced motion it holds still on the campfire.
let cineOn = true
function cine(t) {
  const f = props.park.fires || [], cafe = places.find(p => p.kind === 'cafe'), shots = []
  if (f[0]) shots.push((u) => { const a = Math.sin(u * .05) * .75; return [f[0].x + Math.sin(a) * 12.5, 4.3 + Math.sin(u * .07) * .5, f[0].z + Math.cos(a) * 12.5, f[0].x, 1.2, f[0].z - 2.5] })
  if (cafe) shots.push((u) => { const s = (u - 11) * .4, rx = cafe.nz, rz = -cafe.nx; return [cafe.wx + cafe.nx * 17 + rx * s, 3 + u * .03, cafe.wz + cafe.nz * 17 + rz * s, cafe.wx + rx * s * .3, 2.8, cafe.wz + rz * s * .3] })
  if (f[1]) shots.push((u) => [f[1].x - 34 + u * 1.2, 22 - u * .2, f[1].z + 30, f[1].x - 4 + u * 1.2, 3, f[1].z - 12])
  if (!shots.length) return; cineOn = true
  const len = 22, k = calm ? 0 : Math.floor(t / len) % shots.length, u = calm ? 6 : t % len, p = shots[k](u)
  // On a wide screen the card covers the left, so aim a little left of what we are looking at: it lands in the open right half.
  if (innerWidth >= 1180) { const dx = p[3] - p[0], dz = p[5] - p[2], d = Math.hypot(dx, dz) || 1, k = .32; p[3] += dz / d * d * k; p[5] -= dx / d * d * k }
  camera.position.set(p[0], p[1], p[2]); camera.lookAt(p[3], p[4], p[5]); cam.pos.copy(camera.position)
  $('cine').style.opacity = calm ? 0 : (1 - clamp(Math.min(u, len - u) / .9, 0, 1)).toFixed(3)
}
// Sky lanterns: let one go after dark and it floats up over the forest. Everyone in the city sees it rise from where you stand.
function letGo() {
  const b = save.bag; if (!b.lantern || inn || sky.night < .35) return; b.lantern--; save.lanterns = (save.lanterns || 0) + 1; store.set(save); if ($('d-offer').open) $('d-offer').close()
  const seed = Math.random() * 4e9 >>> 0; lights.lantern(me.x - Math.sin(me.yaw) * .7, me.y + 1.7, me.z - Math.cos(me.yaw) * .7, seed); net.set({ ln: [++lanternSeq, seed] }); me.wave = 1.2
  audio.tone?.(660, .25, .03); audio.tone?.(990, .35, .025, (audio.c?.currentTime || 0) + .12); hud.say(['Your lantern drifts up into the dark.', 'Up it goes, glowing over the trees.', 'You make a wish and let it go.'][Math.random() * 3 | 0])
}
// New Year's Eve: a countdown for the last ten seconds, then a greeting, while the big show goes up over the river.
let nyShown = null
function newYear(now) {
  if (!playing) return; const d = new Date(now * 1000)
  if (d.getMonth() === 11 && d.getDate() === 31 && d.getHours() === 23 && d.getMinutes() === 59 && d.getSeconds() >= 50) { const n = 60 - d.getSeconds(); if (n !== nyShown) { nyShown = n; hud.big(String(n), 'Happy New Year in') } }
  else if (d.getMonth() === 0 && d.getDate() === 1 && d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() < 10 && nyShown !== 'ny') { nyShown = 'ny'; hud.big('Happy New Year!', `Welcome to ${d.getFullYear()}, from everyone in Maplewood`); audio.cash?.() }
}
// Swings: yours goes a little higher with every swing, up to a happy height; anyone else's follows where they are sitting.
function swings(dt) {
  const list = props.park.swingSeats; if (!list?.length) return
  for (const s of list) {
    const b = s.b, fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw), L = s.soft ? .88 : 2.02, h = b.h || .55; let th = null
    if (me.seat?.bench === b) { me.swingT = (me.swingT || 0) + dt; const amp = s.soft ? .09 : Math.min(.5, .06 + me.swingT * .045); th = Math.sin(me.swingT * (s.soft ? 1.1 : 2.2)) * amp; const d = Math.sin(th) * L; me.x = me.seat.x = b.x + fx * d; me.z = me.seat.z = b.z + fz * d; me.y = me.seat.y = h + (1 - Math.cos(th)) * L }
    else for (const a of people.values()) { const q = a.s; if (q && !q.place && q.sit && Math.hypot(q.x - b.x, q.z - b.z) < 1.1) { th = Math.asin(clamp(((q.x - b.x) * fx + (q.z - b.z) * fz) / L, -.6, .6)); break } } if (th === null && s.soft) th = Math.sin(performance.now() / 1000 * .7 + b.x) * .025
    s.inner.rotation.x = th ?? s.inner.rotation.x * Math.max(0, 1 - dt * 1.5)
  }
}
// Badges: things you have done in Maplewood, kept for good. Each pays $10 once. They are all in the Goals panel (G).
const BADGES = [
  ['sip', 'First sip', 'Buy a drink in a café', s => s.tried.length >= 1],
  ['regular', 'Café regular', 'Try 8 different drinks', s => s.tried.length >= 8],
  ['focus', 'First focus', 'Study for 25 minutes', s => s.focus.total >= 25],
  ['deep', 'Deep work', 'Study for 10 hours in all', s => s.focus.total >= 600],
  ['scholar', 'Scholar', 'Study for 50 hours in all', s => s.focus.total >= 3000],
  ['three', 'Three in a row', 'Study on three days in a row', s => streak(s.focus.days) >= 3],
  ['week', 'A whole week', 'Study seven days in a row', s => streak(s.focus.days) >= 7],
  ['errands', 'Helping hand', 'Finish 10 errands', s => s.jobs >= 10],
  ['reader', 'Bookworm', 'Sit down with 5 library books', s => s.read >= 5],
  ['pet', 'Best friend', 'Adopt a pet', s => (s.pets || []).length >= 1],
  ['zoo', 'Animal lover', 'Adopt four pets', s => (s.pets || []).length >= 4],
  ['fish', 'First catch', 'Catch a fish', s => Object.keys(s.fishbook || {}).length >= 1],
  ['angler', 'Angler', 'Catch six kinds of fish', s => Object.keys(s.fishbook || {}).length >= 6],
  ['stars', 'Stargazer', 'Find every sight through a telescope', s => !!s.stargazer],
  ['kite', 'High flyer', 'Buy a kite', s => !!s.kite],
  ['mallow', 'Golden brown', 'Toast 5 marshmallows', s => (s.mallows || 0) >= 5],
  ['lantern', 'Make a wish', 'Let a sky lantern go', s => (s.lanterns || 0) >= 1],
  ['card', 'Wish you were here', 'Take a postcard', s => (s.cards || 0) >= 1],
  ['swing', 'Higher!', 'Sit on a swing by the river', s => !!s.swung],
  ['guitar', 'Campfire songs', 'Play the guitar outside', s => !!s.strummed],
  ['boat', 'Bon voyage', 'Set a paper boat on the river', s => (s.sailed || 0) >= 1],
  ['leaves', 'Leaf collector', 'Press four kinds of leaves in your album', s => LEAF_KINDS.filter(l => s.album?.[l[0]]).length >= 4],
  ['clover', 'Lucky clover', 'Find a four-leaf clover', s => !!s.album?.clover],
  ['float', 'Lantern on the water', 'Set a river lantern afloat', s => (s.floated || 0) >= 1],
  ['soar', "Bird's-eye view", 'Fly over the forest (O)', s => (s.flights || 0) >= 1],
  ['leap', 'Leaf leaper', 'Jump into a leaf pile', s => (s.leaps || 0) >= 1],
  ['acorns', 'Acorn hunter', 'Find all five golden acorns in a day', s => (s.acornDays || 0) >= 1],
  ['jar', 'Jar of light', 'Catch six fireflies in your jar', s => !!s.jarFull],
  ['owl', 'Night owl', 'Hoot with an owl after dark', s => (s.hoots || 0) >= 1],
  ['rainbow', 'After the rain', 'See a rainbow when a shower clears', s => !!s.rainbow],
  ['treehouse', 'Up in the branches', 'Climb into a treehouse', s => !!s.treehouse],
  ['picnic', 'Picnic in the park', 'Lay out a picnic blanket', s => (s.picnics || 0) >= 1],
  ['skip', 'Stone skipper', 'Skip a stone six times in one throw', s => (s.skipBest || 0) >= 6],
  ['hammock', 'Lazy afternoon', 'Lie in a hammock by a campfire', s => !!s.lazed],
  ['shake', 'Leaf shower', 'Shake 10 trees', s => (s.shakes || 0) >= 10],
  ['squirrel', 'Nutty neighbour', 'Startle a squirrel out of a tree', s => (s.squirrels || 0) >= 1],
]
let badgeAt = 0, badgeQueue = []
function badges(now) {
  if (!playing || now < badgeAt) return; if (!badgeAt) { badgeAt = now + 8000; return } badgeAt = now + 2000; if (!Array.isArray(save.badges)) save.badges = []
  if (badgeQueue.length) { const b = badgeQueue.shift(); hud.big(`Badge: ${b[1]}`, `${b[2]}. $10`); audio.tone?.(880, .15, .05); audio.tone?.(1320, .3, .04, (audio.c?.currentTime || 0) + .12); badgeAt = now + 3800; return }
  let got = false; for (const b of BADGES) if (!save.badges.includes(b[0])) { let ok = false; try { ok = !!b[3](save) } catch { } if (ok) { save.badges.push(b[0]); earn(10); badgeQueue.push(b); got = true } }
  if (got) { store.set(save); if ($('d-goals').open) goalsDialog() }
}
function badgeList() {
  if (!Array.isArray(save.badges)) save.badges = []; $('badge-count').textContent = `${save.badges.length} of ${BADGES.length}`
  $('badge-list').replaceChildren(...BADGES.map(b => { const li = document.createElement('li'), h = document.createElement('b'), m = document.createElement('small'), got = save.badges.includes(b[0]); if (got) li.className = 'got'; h.textContent = b[1]; m.textContent = got ? b[2] : `${b[2]}. Pays $10`; li.append(h, m); return li }))
}
// The guitar: a fingerpicked chord progression, the same for everyone near you, worked out from a seed and the phrase number.
const CHORDS = { G: [43, 50, 55, 59, 67], Em: [40, 47, 55, 59, 64], C: [48, 43, 55, 60, 64], D: [50, 45, 57, 62, 66], Am: [45, 52, 57, 60, 64], F: [41, 48, 57, 60, 65], Bm: [47, 54, 59, 62, 66], A: [45, 52, 57, 61, 64], Cmaj7: [48, 43, 55, 59, 64], Am7: [45, 52, 55, 60, 64], Dm7: [50, 45, 57, 60, 65], Fmaj7: [41, 48, 57, 60, 64], Em7: [40, 47, 55, 62, 64] }
const SONGS = [['G', 'Em', 'C', 'D'], ['C', 'Am', 'F', 'G'], ['Am', 'F', 'C', 'G'], ['D', 'Bm', 'G', 'A'], ['Cmaj7', 'Am7', 'Dm7', 'G'], ['Fmaj7', 'Em7', 'Dm7', 'Cmaj7']], FINGERS = [[0, 2, 3, 4, 1, 3, 4, 3], [0, 3, 2, 4, 1, 3, 2, 4], [0, 2, 4, 3, 1, 2, 4, 3]]
const midiHz = (m) => 440 * 2 ** ((m - 69) / 12)
function strum(seed, n, v, at) {
  if (!audio.c || !(v > 0)) return at; let r = seed >>> 0; const rnd = () => (r = (Math.imul(r, 1103515245) + 12345) >>> 0) / 4294967296
  const song = SONGS[rnd() * SONGS.length | 0], pick = FINGERS[(rnd() * FINGERS.length + (n % 4 === 3 ? 1 : 0)) % FINGERS.length | 0], e = 60 / (78 + rnd() * 14) / 2; r = (r ^ Math.imul(n + 1, 2654435761)) >>> 0
  let t = Math.max(audio.c.currentTime + .05, at)
  for (let k = 0; k < 4; k++) {
    const ch = CHORDS[song[k]]
    // Every other time round, the last chord is a slow strum across all five strings, left to ring.
    if (k === 3 && n % 2) { [...ch].sort((a, b) => a - b).forEach((m, i) => audio.pluck(midiHz(m), t + i * .04, .055 * v)); t += e * 8; continue }
    for (let i = 0; i < 8; i++) { const m = ch[pick[i]]; audio.pluck(midiHz(m), t + (rnd() - .5) * .014, (pick[i] < 2 ? .075 : .055) * v * (.85 + rnd() * .3)); if (i === 0 && rnd() < .45) audio.pluck(midiHz(ch[4]), t + .012, .04 * v); t += e * (i % 2 ? .94 : 1.06) }
  }
  return t
}
function toggleGuitar() {
  if (me.guitar) { me.guitar = false; hud.say('You put the guitar down.'); if ($('d-offer').open) bag(); return }
  if (inn) return hud.say('Guitars are for outside: a log by a campfire, a bench or a swing.'); if (!me.seat) return hud.say('Sit down first: a log by a campfire, a bench or a swing.')
  if (me.hold === 'stick') return hud.say('Finish your marshmallow first.'); if (me.hold) me.hold = ''
  audio.start?.(); me.guitar = true; guitarSeed = (Math.random() * 4294967295) >>> 0; guitarN = 0; guitarUntil = 0; save.strummed = 1; store.set(save); $('d-offer').open && $('d-offer').close()
  hud.say('You tune up and start to play. Everyone near you hears it. J or walk off to stop.')
}
function guitarTick() {
  if (!me.seat || inn) { me.guitar = false; return } if (!audio.c || audio.c.currentTime < guitarUntil - 1.2) return
  const n = guitarN++; guitarUntil = strum(guitarSeed, n, 1, guitarUntil); me.actor.notes(); net.set({ gt: [++guitarSeq, guitarSeed, n] })
}
// A paper boat, set on the river from the bank. It drifts downstream on everyone's screen.
function sail(kind = 'boat') {
  const b = save.bag, k = kind === 'lantern' ? 'lantern' : 'boat'; if (!b[k] || inn || !boats.bank(me.x, me.z)) return; const seed = (Math.random() * 4294967295) >>> 0, x = Math.round(me.x * 10) / 10, z = Math.round(me.z * 10) / 10
  if (!boats.add(x, z, seed, k)) return; b[k]--; if (k === 'lantern') save.floated = (save.floated || 0) + 1; else save.sailed = (save.sailed || 0) + 1; store.set(save); $('d-offer').open && $('d-offer').close()
  net.set({ pb: [++boatSeq, seed, x, z, k === 'lantern' ? 1 : 0] }); audio.pop?.(900, 1.2, .3, .04)
  hud.say(k === 'lantern' ? (b[k] ? `You light it and let it go. It drifts away, glowing. ${b[k]} more in your bag.` : 'You light it and let it go. It drifts away downstream, glowing.') : b[k] ? `Off it goes, downstream. ${b[k]} more in your bag.` : 'Off it goes, downstream with the current.')
}
// Shake a tree: a shower of leaves, and now and then a squirrel or a coin. Coins from trees stop at $10 a day.
function shakeTree(tr) {
  shakeAt = performance.now() + 1500; autumn.shake(tr[0], tr[1]); me.wave = .5; save.shakes = (save.shakes || 0) + 1
  const d = dayKey(); if (save.shook?.d !== d) save.shook = { d, paid: 0 }; const S = save.shook, r = Math.random()
  if (r < .13) { autumn.scamper(tr[0], tr[1], me.x, me.z); save.squirrels = (save.squirrels || 0) + 1; hud.say('A squirrel darts down the trunk with an acorn and is off across the grass!') }
  else if (r < .22 && S.paid < 10) { S.paid += 2; earn(2); audio.cash(); hud.say('A shiny coin tumbles down with the leaves. $2.') }
  else if (r < .46 && !(S.trees ||= []).includes(`${Math.round(tr[0])},${Math.round(tr[1])}`)) { S.trees.push(`${Math.round(tr[0])},${Math.round(tr[1])}`); if (S.trees.length > 300) S.trees.shift(); findLeaf() }
  else hud.say(['Leaves come tumbling down all around you.', 'A shower of red and gold.', 'The branches sway, and down the leaves come.', 'Leaves drift down and settle in the grass.'][save.shakes % 4])
  store.set(save)
}
// Skipping stones: face the river and press V. The skips come from a seed, so a friend nearby sees the same throw.
function skipStone() {
  if (!playing || inn || me.seat || me.frozen || fishing || performance.now() < skipAt) return; const c = castSpot()
  if (!c || c.y !== undefined) return hud.say('Face the river to skip a stone.'); skipAt = performance.now() + 1300
  const a = Math.atan2(c.x - me.x, c.z - me.z) + (Math.random() - .5) * .15, seed = (Math.random() * 4294967295) >>> 0, r2 = (v) => Math.round(v * 100) / 100
  me.actor.throwT = 1; audio.whoosh?.(); net.set({ sk: [++skipSeq, seed, r2(me.x), r2(me.z), r2(a)] })
  stones.throw(me.x + Math.sin(a) * .5, 1.1, me.z + Math.cos(a) * .5, a, seed, true, (n, bank) => {
    save.skips = (save.skips || 0) + 1; const day = dayKey(); if (save.skipDay?.d !== day) save.skipDay = { d: day, best: 0 }; if (n > save.skipDay.best) { save.skipDay.best = n; net.set({ sb: n }) } const best = save.skipBest || 0, word = (k) => `${k} skip${k === 1 ? '' : 's'}`
    if (bank) hud.say(n ? `${word(n)}, then it skitters up the far bank!` : 'It skitters up the far bank!')
    else if (n > best) { save.skipBest = n; best ? hud.big(`${word(n)}!`, 'Your best yet') : hud.say(`${word(n)}!`) }
    else hud.say(`${word(n)}.${n >= 6 ? ' A lovely throw!' : n === 1 ? ' Plop.' : ''}`)
    store.set(save)
  })
}
// The leaf album: rare leaves turn up when you shake trees (each tree once a day). A new kind pays $3.
const LEAF_KINDS = [
  ['maple', 'Scarlet maple', 'Five sharp points, red as a fire engine', 26], ['ginkgo', 'Golden ginkgo', 'A little fan, bright as butter', 18],
  ['oak', 'Copper oak', 'Round lobes, the colour of an old penny', 18], ['cherry', 'Cherry petal', 'One pink petal, still soft', 14],
  ['birch', 'Silver birch', 'Small, toothed and pale gold', 10], ['sweetgum', 'Purple sweetgum', 'A star, deep plum at the edges', 7],
  ['sycamore', 'Sycamore key', 'A seed with one wing: a little helicopter', 5], ['clover', 'Four-leaf clover', 'Not from a tree at all. Very lucky', 2],
]
function findLeaf() {
  let r = Math.random() * LEAF_KINDS.reduce((a, l) => a + l[3], 0), k = LEAF_KINDS[0]; for (const l of LEAF_KINDS) { if ((r -= l[3]) < 0) { k = l; break } }
  const A = save.album ||= {}, e = A[k[0]]; if (e) { e.n++; hud.say(`Another ${k[1].toLowerCase()}. You press it in your album (I).`) } else { A[k[0]] = { n: 1, d: dayKey() }; earn(3); audio.cash(); hud.big(`For your album: ${k[1]}`, `${k[2]}. $3`) }
  store.set(save)
}
function leafAlbum() {
  const A = save.album || {}, got = LEAF_KINDS.filter(l => A[l[0]])
  show('Leaf album', `${got.length} of ${LEAF_KINDS.length} pressed. Shake trees to find leaves: each tree once a day, so wander a little. A new kind pays $3.`, LEAF_KINDS.map(l => { const e = A[l[0]]; return e ? { name: l[1], what: `${l[2]}. Found ${e.n === 1 ? 'one' : e.n}`, label: '✓', off: true, do: () => {} } : { name: '???', what: l[3] <= 5 ? 'Rare. Keep shaking' : 'Not found yet', label: '?', off: true, do: () => {} } }))
}
// Break ideas: when a focus session ends, something to do outside for the break, with the way shown to the nearest spot.
function breakIdea() {
  if (!playing) return null; const pk = props.park, R = (p) => Math.hypot(p.x - me.x, p.z - me.z), closest = (l) => l.length ? l.reduce((a, b) => R(a) < R(b) ? a : b) : null, ideas = []
  const sw = closest(pk.benches.filter(b => b.swing)); if (sw) ideas.push([`have a go on the swings at ${sw.park}.`, sw, 'The swings'])
  const hm = closest(pk.benches.filter(b => b.hammock)); if (hm) ideas.push([`lie in the hammock near ${hm.park}.`, hm, 'A hammock'])
  const th = closest(treehouses?.list.map(t => ({ ...t.base, n: t.n })) || []); if (th) ideas.push([`climb into ${th.n.replace(/^The/, 'the')} and look out over the forest.`, th, th.n])
  const f = closest(pk.fires || []); if (f) ideas.push([save.guitar ? `play a tune by ${f.n} (J).` : `toast a marshmallow at ${f.n}.`, f, f.n])
  const n = boats.near(me.x, me.z); if (n && n.d < 400) { const [x, z, tx, tz] = boats.at(n.s), o = n.side * (boats.w / 2 + 1.6), bank = { x: x - tz * o, z: z + tx * o }; ideas.push(['skip stones on the river (V). Can you get six skips?', bank, 'The river bank']); if (save.bag?.boat) ideas.push(['set a paper boat on the river.', bank, 'The river bank']) }
  if (!ideas.length) return null; const [say, at, label] = ideas[Math.floor(Math.random() * ideas.length)]; way = { n: label, x: at.x, z: at.z, i: -1 }; return say.charAt(0).toUpperCase() + say.slice(1) + ' Follow the arrow.'
}
// Your picnic blanket: laid out in front of you on clear grass, shared with everyone in the city until you pack it up or leave.
function picnicToggle() {
  if (myPicnic) { if (me.seat?.bench?.picnic === 'me') standUp(); myPicnic = null; picnics.set('me', null); net.set({ pc: 0 }); hud.say('You fold up the blanket and pack the basket.'); if ($('d-offer').open) bag(); return }
  if (inn) return hud.say('Picnics are for outside.'); if (me.seat) return hud.say('Stand up first.')
  const x = me.x - Math.sin(me.yaw) * 1.7, z = me.z - Math.cos(me.yaw) * 1.7, r2 = (v) => Math.round(v * 100) / 100
  const grass = [[0, 0], [1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2]].every(([dx, dz]) => [K.WALK, K.PARK].includes(city.kindAt(x + dx, z + dz)) && !wet(x + dx, z + dz))
  if (!grass || autumn.tree(x, z, 1.6) || city.wall(x, z) < 1.8 || props.park.benches.some(b => Math.hypot(b.x - x, b.z - z) < 1.8)) return hud.say('Find a clear patch of grass, off the paths and away from trees, benches and the river.')
  myPicnic = [r2(x), r2(z), r2(me.yaw), (save.color | 0) % 4]; picnics.set('me', myPicnic, save.name); net.set({ pc: myPicnic }); save.picnics = (save.picnics || 0) + 1; store.set(save)
  $('d-offer').open && $('d-offer').close(); audio.pop?.(600, .8, .3, .04); hud.say('You shake out the blanket and unpack the basket. Friends can sit with you.')
}
// Up the rope ladder to the first free place on the deck. Getting up brings you back down to the foot of the ladder.
function climb(t) {
  if (me.seat || inn) return; const s = t.seats.find(b => !benchTaken(b)); if (!s) return hud.say('The treehouse is full just now. Try again in a bit.')
  for (let k = 0; k < 4; k++) setTimeout(() => audio.pop?.(220 + k * 40, 2, .08, .05, 'lowpass'), k * 130); sitBench(s); cam.yaw = s.yaw; cam.pitch = .22; if (!save.treehouse) { save.treehouse = 1; store.set(save) }
}
// You hoot, and a moment later the owl hoots back and bobs its head. Friends nearby hear both.
function hootOwl(o) {
  if (performance.now() < hootAt) return; hootAt = performance.now() + 2600; audio.start(); audio.hoot(.09, 330, 0, true); me.wave = .6
  net.set({ ho: [++hootSeq, o.i, Math.round(me.x * 10) / 10, Math.round(me.z * 10) / 10] })
  setTimeout(() => { owls.call(o, 0, .12); hud.say(save.hoots ? ['The owl hoots back.', 'Hoo, hoo-hoo. It answers you.', 'The owl tilts its head, then hoots back.'][save.hoots % 3] : 'The owl turns its head right round... and hoots back!'); save.hoots = (save.hoots || 0) + 1; store.set(save) }, 1300)
}
// Fireflies: a held jar, a quick scoop as one drifts close. Up to six; they glow in the jar after dark until you let them go.
let freeSeq = 0
function catchFly(i) {
  const n = save.flies || 0; if (n >= 6) return hud.say('The jar is full. Let them go first (Bag).')
  nature.take(i); save.flies = n + 1; audio.pop(2600, 6, .08, .14, 'bandpass'); me.wave = .35
  if (save.flies === 6 && !save.jarFull) { save.jarFull = 1; hud.big('A jar full of light', 'Six fireflies, glowing softly. Let them go when you are ready.') } else hud.say(['Got one! It blinks in the jar.', 'Another one. The jar glows a little brighter.', 'Gently does it. In it goes.'][n % 3])
  store.set(save)
}
function freeFlies() {
  const n = save.flies || 0; if (!n || inn) return; $('d-offer').open && $('d-offer').close(); const x = me.x - Math.sin(me.yaw) * .45, z = me.z - Math.cos(me.yaw) * .45
  nature.release(x, me.y + 1.05, z, n); net.set({ fr: [++freeSeq, Math.round(x * 10) / 10, Math.round(z * 10) / 10, n] }); save.flies = 0; save.freed = (save.freed || 0) + n; store.set(save)
  audio.pop(900, 1, .3, .05, 'lowpass'); hud.say(n === 1 ? 'You open the jar. The firefly drifts up and away, blinking.' : 'You open the jar. The fireflies drift up and away, blinking.')
}
// Golden acorns: today's record of which you have found.
function todayAcorns() { const d = dayKey(); if (save.acorn?.d !== d || !Array.isArray(save.acorn.got)) save.acorn = { d, got: [] }; return save.acorn }
function pickAcorn(s) {
  const A = todayAcorns(); if (A.got.includes(s.k)) return; A.got.push(s.k); acorns.place(A.d, A.got); earn(5); audio.start(); const n0 = audio.c?.currentTime || 0; [988, 1319, 1568].forEach((f, k) => audio.tone(f, .45, .05, n0 + k * .08))
  if (A.got.length >= 5) { earn(15); save.acornDays = (save.acornDays || 0) + 1; hud.big('All five golden acorns!', '$5, and a $15 bonus for finding them all. New ones tomorrow.') }
  else hud.say(`A golden acorn! ${A.got.length} of 5 today. $5. ${acorns.hint(me.x, me.z)}`)
  store.set(save)
}
// Into the leaves: a big hop onto the pile and a burst of leaves where you land. Your own pile scatters; anyone else's stays.
function diveIn(m) {
  if (me.hop || me.seat || me.frozen || inn) return; me.yaw = Math.atan2(-(m.x - me.x), -(m.z - me.z)); me.dive = { x: m.x, z: m.z, t: 0 }; me.vy = 6.2; me.hop = .01; audio.pop(500, .7, .25, .05, 'lowpass')
}
function diving(dt) {
  const d = me.dive; d.t += dt; if (d.t < .55) { const k = Math.min(1, dt * 6); me.x += (d.x - me.x) * k; me.z += (d.z - me.z) * k }
  if (d.t < .15 || me.hop) { if (d.t > 3) me.dive = null; return } me.dive = null
  puffs.burst(d.x, .5, d.z, 80, 4.4, .45); audio.splat(.75); net.set({ lp: [++leapSeq, Math.round(d.x * 10) / 10, Math.round(d.z * 10) / 10] })
  const i = myMen.findIndex(q => Math.hypot(q[0] - d.x, q[1] - d.z) < .05); if (i >= 0) { myMen = myMen.filter((q, j) => j !== i); net.set({ sm: myMen }); refreshMen() }
  const w = parkPiles.find(p => Math.hypot(p.x - d.x, p.z - d.z) < .05); if (w) { w.flat = performance.now() + 30000; refreshMen() }
  save.leaps = (save.leaps || 0) + 1; store.set(save)
  hud.say(i >= 0 ? ['Crunch! Leaves everywhere.', 'You land in the pile with a whump, and leaves fly up all round.', 'Worth every leaf you raked.'][save.leaps % 3] : w ? ['Whump! Leaves fly up all round. Someone will rake it back up in a bit.', 'Crunch! Leaves everywhere.', 'You land with a whump, and leaves fly up all round.'][save.leaps % 3] : 'Whump! Leaves fly up all round. The pile shakes itself back into a heap.')
}
// Leaf piles in the parks, two near each campfire on open grass, the same for everyone. Jump in and it is flat for half a minute.
function makePiles() {
  const pk = props.park, out = [], near = (l, x, z, r) => (l || []).some(p => Math.hypot(p.x - x, p.z - z) < r)
  const ok = (x, z) => [K.WALK, K.PARK].includes(city.kindAt(x, z)) && city.wall(x, z) > 2 && [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].every(([a, b]) => !wet(x + a, z + b)) && !autumn.tree(x, z, 1.7)
    && !near(pk.benches, x, z, 2.6) && !near(pk.scopes, x, z, 2.6) && !near(pk.fires, x, z, 5) && !near(out, x, z, 6) && !(treehouses?.list || []).some(t => Math.hypot(t.x - x, t.z - z) < 8.5 || Math.hypot(t.base.x - x, t.base.z - z) < 3.5)
  for (const f of (pk.fires || []).slice(0, 8)) { let n = 0; for (let k = 0; k < 18 && n < 2; k++) { const a = k * 2.4 + 1, r = 7 + (k % 3) * 2, x = f.x + Math.sin(a) * r, z = f.z + Math.cos(a) * r; if (ok(x, z)) { out.push({ x, z, yaw: a, flat: 0 }); n++ } } }
  return out
}
// Signing out: the session cookie goes, and you are back at the first screen with the sign-in buttons.
async function logOut() { await fetch('/auth/logout', { method: 'POST', redirect: 'manual' }).catch(() => {}); location.reload() }
// Why a sign-in did not work, in words, from the short reason the server sent back with you.
function whyFailed() {
  const by = account.by || 'Discord', other = by === 'Discord' ? ($('signin-g').hidden ? '' : ', or sign in with Google') : ($('signin').hidden ? '' : ', or sign in with Discord')
  return ({
    cancel: `You left ${by} without letting Maplewood in. Sign in again when you are ready.`,
    expired: 'That sign-in took too long, or was started in another tab. Try again.',
    busy: `${by} is busy right now. Try again in a minute${other}.`,
    blocked: `${by} is turning the Maplewood server away right now. Try again later${other}.`,
    keys: `${by} did not accept Maplewood's keys, so signing in with ${by} is broken right now${other}.`,
    address: `${by} did not accept Maplewood's return address${other}.`,
    code: `${by} did not accept that sign-in. Try again${other}.`,
    refused: `${by} did not let the sign-in through. Try again${other}.`
  })[account.why] || `${by} sign-in did not go through. Try again${other}.`
}
// Admin: set a pet down for everyone in this city, just in front of you or anywhere you pick on the map.
function petList() { const s = $('ad-pet'); if (s.options.length) return; for (const p of PETS) if (p) { const o = document.createElement('option'); o.value = p.k; o.textContent = p.n; s.append(o) } }
function spawnPet(x, z, k = $('ad-pet').value) {
  const p = PETS.find(q => q?.k === k); if (!net.admin || !p) return
  if (wet(x, z) || city.wall(x, z) < 1 || Math.abs(x) > 500 || Math.abs(z) > 500) { hud.say('Pick a spot on open ground, not in the river or a building.'); return }
  net.command({ x: 'pet', k, px: Math.round(x * 10) / 10, pz: Math.round(z * 10) / 10 }); hud.say(`A ${p.n.toLowerCase()} is out at ${city.where(x, z).main || 'that spot'}. Everyone in this city can see it.`)
}
function patStray(s) { strays.pat(s); audio.pop(760, 2, .16, .05, 'bandpass'); save.pats = (save.pats || 0) + 1; store.set(save); hud.say([`The ${s.n} leans into your hand.`, `You give the ${s.n} a scratch behind the ears.`, `The ${s.n} looks very pleased with itself.`][save.pats % 3]) }
// Who is signed in. While the free server wakes up (it naps when nobody is around) it answers 502 for a while, and the page
// itself came from the copy kept in this browser, so keep asking for a minute and a half before deciding it is not there.
// Once it answers, look for a newer version too: the check made while it was asleep failed.
async function whoAmI() {
  for (let i = 0; i < 30; i++) {
    try { const r = await fetch('/auth/me', { cache: 'no-store' }); if (r.ok) { freshen(); return await r.json() } if (r.status < 500) return null } catch { if (navigator.onLine === false) return null }
    await new Promise(ok => setTimeout(ok, 3000))
  }
  return null
}
