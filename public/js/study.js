import { COLORS, SONG, clamp } from './config.js'
import { Focus, MIN, dayKey, mmss, streak } from './focus.js'
import { Lofi, SOUNDS, STYLES } from './lofi.js'
import { MiniMap, SnowCap } from './hud.js'
import { Net } from './net.js'
import { power } from './pace.js'
import { keepOffline } from './offline.js'
import { GIFTS } from './room.js'
import { BEHIND, CAT, PET, SEATS, Walker, beside, freeSeat } from './walk.js'
import { Scene, TIMES, VIEWS, WEATHER, nyClock } from './scene.js'

const $ = (id) => document.getElementById(id), el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e }, put = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t }
const KEY = 'snowday.study.v1', TOTAL = 1148, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer: coarse)').matches
const num = (v, lo, hi, d = 0) => typeof v === 'number' && Number.isFinite(v) ? clamp(v, lo, hi) : d, str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n) : ''
const slug = (v) => str(v, 60).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 20), pick = (a) => a[Math.random() * a.length | 0], newCode = () => `${pick(['cocoa', 'mitten', 'lantern', 'radiator', 'scarf', 'toboggan', 'kettle', 'blanket'])}-${100 + Math.random() * 900 | 0}`
const gpu = (() => { try { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'), n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; g.getExtension('WEBGL_lose_context')?.loseContext(); return n } catch { return '' } })()

// ---- What is remembered --------------------------------------------------------------------------------------
let old = {}; try { old = JSON.parse(localStorage.getItem(KEY)) || {} } catch { }
const S = { name: '', color: Math.random() * 7 | 0, code: '', seed: Math.random() * 1e6 | 0, total: 0, days: {}, tasks: [], active: null, notes: '', view: 'avenue', time: 'dusk', weather: 'light', still: false, quality: null, style: 'beats', vol: 70, mix: { fire: 45, wind: 25, street: 15, cafe: 0 }, share: false, ping: false, panel: null, ...old }
S.tasks = Array.isArray(S.tasks) ? S.tasks.filter(t => t && typeof t.t === 'string') : []; if (!S.days || typeof S.days !== 'object') S.days = {}; S.total = num(S.total, 0, 1e7) | 0; if (S.view === 'plow') S.view = 'walk'; if (!VIEWS[S.view]) S.view = 'avenue'; if (!TIMES[S.time]) S.time = 'dusk'; if (!WEATHER[S.weather]) S.weather = 'light'; if (!STYLES[S.style]) S.style = 'beats'
const asked = slug(new URLSearchParams(location.search).get('room') || ''); S.code = asked || S.code || newCode()
let dirty = false; const save = () => { S.timer = F.save(); dirty = false; try { localStorage.setItem(KEY, JSON.stringify(S)) } catch { } }

// ---- Timer ---------------------------------------------------------------------------------------------------
const F = new Focus(S.timer, {
  minute() { const d = dayKey(); S.days[d] = (S.days[d] || 0) + 1; S.total++; const t = S.tasks.find(t => t.id === S.active && !t.done); if (t) { t.min = (t.min || 0) + 1; tasks() } if (scene.ready) { scene.progress(S.total); const g = scene.room.gift(S.total); if (g) toast(`New on your desk: ${GIFTS.find(x => x[1] === g)[2].toLowerCase()}`) } progress(); dirty = true },
  done(kind, min, rest) {
    if (kind === 'focus') { audio.chime('focus'); if (min) { const m = `${min} ${min === 1 ? 'minute' : 'minutes'} focused. You cleared ${min * 14} metres of street.`; toast(m); notify('Time for a break', `${m} Rest for ${rest} minutes.`) } if (held.length) { const h = held.splice(0); for (const x of h) line(...x) } }
    else { audio.chime('break'); toast('Break is over.'); notify('Break is over', F.auto ? 'Your next session has started.' : 'Start again when you are ready.') }
  },
  change() { dirty = true; if (busy()) backToDesk(); dress(); publish(true) },
})
const notify = (a, b) => { try { if (S.ping && 'Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification(a, { body: b, tag: 'snowday' }) } catch { } }
let toastT; function toast(m) { put('toast', m); $('toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('show'), 5200) }
const W = new Walker(), busy = () => F.phase === 'focus' && F.running

function dress() {
  const idle = F.phase === 'idle', rest = F.phase === 'break'; document.body.classList.toggle('break', rest); put('phase', idle ? 'Ready' : rest ? 'Break' : F.running ? 'Focusing' : 'Paused'); put('rounds', F.round && !F.open ? `${(F.round - 1) % 4 + 1} of 4 done` : '')
  put('go', F.running ? 'Pause' : idle ? 'Start focusing' : rest ? 'Start break' : 'Resume'); $('lengths').hidden = !idle; if (!idle) $('custom').hidden = true; $('skip').hidden = $('stop').hidden = idle; $('more').hidden = idle || F.counting; put('skip', rest ? 'Skip break' : 'Finish'); $('play').hidden = !rest
  const own = !F.open && ![[25, 5], [50, 10], [90, 20]].some(p => p[0] === F.f && p[1] === F.b); for (const b of $('lengths').children) { const on = b.id === 'own' ? own : b.dataset.open ? F.open : !F.open && +b.dataset.f === F.f && +b.dataset.b === F.b; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on) } put('own', own ? `${F.f} / ${F.b}` : 'Custom')
  const t = S.tasks.find(t => t.id === S.active && !t.done); put('doing', rest ? W.up ? 'Stretch your legs.' : 'Get up and say hello to the cat.' : t ? t.t : idle ? 'Pick a task, or just start.' : 'Heads down.'); $('msg').disabled = busy(); $('msg').placeholder = busy() ? 'Opens on your break' : 'Say something'; hold(); face(); feet()
}
function face() { const now = Date.now(), t = mmss(F.face(now), F.open && F.phase !== 'break'); put('face', t); $('face').classList.toggle('long', t.length > 5); const title = F.phase === 'idle' ? 'Snowed in Midtown' : `${t} ${F.phase === 'break' ? 'break' : 'focus'}`; if (document.title !== title) document.title = title }
$('go').onclick = () => { audio.wake(); const n = Date.now(); F.running ? F.pause(n) : F.start(n); save() }
$('skip').onclick = () => { F.skip(Date.now()); save() }; $('stop').onclick = () => { F.stop(Date.now()); save() }; $('more').onclick = () => { F.add(5, Date.now()); save() }
for (const b of $('lengths').children) if (b.id !== 'own') b.onclick = () => { $('custom').hidden = true; b.dataset.open ? F.preset(F.f, F.b, true) : F.preset(+b.dataset.f, +b.dataset.b) }
$('own').onclick = () => { const c = $('custom'); c.hidden = !c.hidden; $('cf').value = F.f; $('cb').value = F.b; if (!c.hidden) $('cf').select() }
$('custom').onsubmit = (e) => { e.preventDefault(); F.preset(clamp(Math.round(+$('cf').value) || 25, 1, 180), clamp(Math.round(+$('cb').value) || 5, 1, 60)); $('custom').hidden = true }

// ---- Tasks and notes -----------------------------------------------------------------------------------------
let gone = null
function tasks() {
  const ul = $('tasks'), typing = document.activeElement?.closest?.('#tasks li'), keep = typing && { id: typing.dataset.id, at: document.activeElement.selectionStart }
  ul.replaceChildren(...S.tasks.map(t => { const li = el('li', undefined, (t.done ? 'done ' : '') + (t.id === S.active && !t.done ? 'now' : '')), c = el('input'), i = el('input'), b = el('button', t.min ? `${t.min} min` : t.id === S.active ? 'Now' : 'Do this'), x = el('button', 'Delete', 'del'); li.dataset.id = t.id; c.type = 'checkbox'; c.checked = !!t.done; c.setAttribute('aria-label', 'Finished: ' + t.t); c.onchange = () => { t.done = c.checked; if (t.done && S.active === t.id) S.active = S.tasks.find(q => !q.done)?.id ?? null; tasks(); dress(); save(); publish(true) }
    i.type = 'text'; i.value = t.t; i.maxLength = 120; i.setAttribute('aria-label', 'Task'); i.onchange = () => { const v = str(i.value, 120); if (v) t.t = v; tasks(); dress(); save(); publish(true) }; b.onclick = () => { S.active = t.id; tasks(); dress(); save(); publish(true) }; b.title = 'Work on this now'; b.hidden = !!t.done; x.onclick = () => { gone = { t, i: S.tasks.indexOf(t) }; S.tasks.splice(gone.i, 1); if (S.active === t.id) S.active = S.tasks.find(q => !q.done)?.id ?? null; $('undo').hidden = false; $('undo').firstElementChild.textContent = 'Task deleted.'; tasks(); dress(); save(); publish(true) }; li.append(c, i, b, x); return li }))
  if (keep) { const i = ul.querySelector(`li[data-id="${CSS.escape(keep.id)}"] input[type=text]`); if (i) { i.focus(); try { i.setSelectionRange(keep.at, keep.at) } catch { } } } $('clear').hidden = !S.tasks.some(t => t.done)
}
$('add').onsubmit = (e) => { e.preventDefault(); const v = str($('new').value, 120); if (!v) return; const t = { id: Date.now().toString(36) + (Math.random() * 1e4 | 0), t: v, done: false, min: 0 }; S.tasks.push(t); if (!S.tasks.some(q => q.id === S.active && !q.done)) S.active = t.id; $('new').value = ''; tasks(); dress(); save(); publish(true) }
$('undo').lastElementChild.onclick = () => { if (gone) for (const g of [gone].flat().reverse()) S.tasks.splice(g.i, 0, g.t); gone = null; $('undo').hidden = true; if (!S.active) S.active = S.tasks.find(q => !q.done)?.id ?? null; tasks(); dress(); save() }
$('clear').onclick = () => { gone = S.tasks.map((t, i) => ({ t, i })).filter(g => g.t.done).reverse(); S.tasks = S.tasks.filter(t => !t.done); $('undo').hidden = false; $('undo').firstElementChild.textContent = 'Finished tasks cleared.'; tasks(); save() }
$('notes').value = S.notes; $('notes').oninput = () => { S.notes = $('notes').value; dirty = true }

// ---- Music and sounds ----------------------------------------------------------------------------------------
const audio = new Lofi(); audio.style = S.style; audio.vol = S.vol / 100; for (const k in audio.mix) audio.mix[k] = num(S.mix?.[k], 0, 100, 0) / 100
function sound() { const y = !$('yt').hidden, on = audio.playing; put('toggle', on ? 'Pause' : 'Play'); put('play-music', on ? 'Pause music' : 'Play music'); put('title', on ? audio.title : y ? 'Playing your YouTube link' : 'Nothing playing'); $('next').hidden = !on; for (const b of $('styles').children) { const s = b.dataset.k === S.style; b.classList.toggle('on', s); b.setAttribute('aria-pressed', s) } }
audio.onTitle = sound; const music = (on, style) => { if (on) { closeVideo(); audio.play(style || S.style) } else audio.stop(); sound() }
$('toggle').onclick = $('play-music').onclick = () => music(!audio.playing); $('next').onclick = () => audio.next(); $('vol').value = S.vol; $('vol').oninput = () => { S.vol = +$('vol').value; audio.volume(S.vol / 100); dirty = true }
for (const [k, v] of Object.entries(STYLES)) { const b = el('button', v.name); b.append(el('span', v.what)); b.dataset.k = k; b.onclick = () => { S.style = k; music(true, k); save() }; $('styles').append(b) }
for (const [k, name] of Object.entries(SOUNDS)) { const l = el('label', name), i = el('input'); i.type = 'range'; i.min = 0; i.max = 100; i.id = 'mix-' + k; l.htmlFor = i.id; i.value = audio.mix[k] * 100; i.oninput = () => { audio.wake(); S.mix[k] = +i.value; audio.sound(k, i.value / 100); dirty = true }; l.append(i); $('mixer').append(l) }
$('hush').onclick = () => { for (const k in SOUNDS) { S.mix[k] = 0; $('mix-' + k).value = 0; audio.sound(k, 0) } save() }
// Only an id of the right shape ever reaches the player address.
function youtube(link) { let u; try { u = new URL(/^https?:/i.test(link) ? link : 'https://' + link) } catch { return null } const h = u.hostname.replace(/^(www|m|music)\./, ''), ok = (v, r) => v && r.test(v) ? v : null; if (!['youtube.com', 'youtu.be', 'youtube-nocookie.com'].includes(h)) return null; const list = ok(u.searchParams.get('list'), /^[\w-]{10,64}$/), id = ok(h === 'youtu.be' ? u.pathname.slice(1).split('/')[0] : u.searchParams.get('v') || u.pathname.match(/^\/(?:embed|live|shorts)\/([^/]+)/)?.[1], /^[\w-]{11}$/); return id || list ? { id, list } : null }
function video(v) { const note = $('yt-note'); if (window.claude?.use) { note.textContent = 'This copy of the page cannot show YouTube. Open the link in another tab instead.'; return } audio.stop(); const f = el('iframe'), q = new URLSearchParams({ autoplay: 1, loop: 1 }); if (v.list) q.set('list', v.list); else q.set('playlist', v.id); f.src = `https://www.youtube-nocookie.com/embed/${v.id || 'videoseries'}?${q}`; f.allow = 'autoplay; encrypted-media'; f.title = 'YouTube player'; f.referrerPolicy = 'strict-origin-when-cross-origin'; $('yt').lastElementChild.replaceChildren(f); $('yt').hidden = false; note.textContent = ''; if (innerWidth < 800) panel(null); sound() }
function closeVideo() { $('yt').lastElementChild.replaceChildren(); $('yt').hidden = true } $('yt-x').onclick = () => { closeVideo(); sound() }
$('yt-form').onsubmit = (e) => { e.preventDefault(); const v = youtube($('yt-link').value.trim()); v ? video(v) : $('yt-note').textContent = 'That does not look like a YouTube link.' }; put('yt-song', `Play "${SONG.title}" by ${SONG.by}`); $('yt-song').onclick = () => video({ id: SONG.id })

// ---- The view ------------------------------------------------------------------------------------------------
const auto = coarse || /SwiftShader|llvmpipe|Basic Render/i.test(gpu) ? 0 : /NVIDIA|GeForce|RTX|Radeon (RX|Pro)|Arc|Apple M/i.test(gpu) ? 2 : 1, scene = new Scene($('view'), { view: S.view, time: S.time, weather: S.weather, still: S.still, calm, rest: () => ({ focused: document.hasFocus(), idle: performance.now() - moved, battery: power.battery }), quality: [0, 1, 2].includes(S.quality) ? S.quality : auto })
function place() { put('where', VIEWS[S.view].name); put('when', `${WEATHER[S.weather][0]}, ${S.time === 'live' ? nyClock() + ' in New York' : TIMES[S.time][0].toLowerCase()}`) }
const choices = (box, map, key, label, apply) => { for (const [k, v] of Object.entries(map)) { const b = el('button', label(v)); if (v.what) b.append(el('span', v.what)); b.onclick = () => { S[key] = k; apply(k); marks(); place(); save(); publish(true) }; b.dataset.k = k; $(box).append(b) } }, marks = () => { for (const [box, key] of [['views', 'view'], ['times', 'time'], ['weathers', 'weather']]) for (const b of $(box).children) { b.classList.toggle('on', b.dataset.k === S[key]); b.setAttribute('aria-pressed', b.dataset.k === S[key]) } }
choices('views', VIEWS, 'view', v => v.name, k => { sitDown(W.seat); settle(true); if (scene.ready) scene.setView(k); else scene.view = k; people(); feet() }); choices('times', TIMES, 'time', v => v[0], k => { scene.o.time = k; scene.drawn = 0 }); choices('weathers', WEATHER, 'weather', v => v[0], k => { scene.o.weather = k; scene.drawn = 0 })
$('still').checked = S.still; $('still').onchange = () => { S.still = scene.o.still = $('still').checked; scene.drawn = 0; save() }; $('quality').value = scene.o.quality; $('quality').onchange = () => { S.quality = +$('quality').value; save(); location.reload() }

// ---- Progress ------------------------------------------------------------------------------------------------
let map = null
const hm = (m) => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`
function progress() {
  const n = Math.min(S.total, TOTAL), today = S.days[dayKey()] || 0; $('bar').style.width = n / TOTAL * 100 + '%'; put('count', n ? `${(n * 14 / 1000).toFixed(n < 72 ? 2 : 1)} km of Midtown cleared. ${hm(today)} today.` : 'Each focused minute clears a stretch of Midtown.')
  if ($('p-progress').hidden) return; const run = streak(S.days); $('stats').replaceChildren(...[[hm(today), 'today'], [run, run === 1 ? 'day in a row' : 'days in a row'], [Math.floor(n / TOTAL * 1000) / 10 + '%', 'of Midtown open']].map(([a, b]) => { const d = el('div'); d.append(el('b', String(a)), el('span', b)); return d }))
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - 6 + i); return [d.toLocaleDateString('en', { weekday: 'short' }), S.days[dayKey(d)] || 0] }), top = Math.max(30, ...days.map(d => d[1])); $('week').replaceChildren(...days.map(([d, m], i) => { const c = el('div', undefined, i === 6 ? 'today' : ''), b = el('i'); b.style.height = m / top * 100 + '%'; const w = el('div'); w.style.cssText = 'display:block;height:74px;position:relative'; b.style.cssText += ';position:absolute;bottom:0;left:0;right:0'; w.append(b); c.append(el('span', m ? String(m) : ''), w, el('span', d)); return c }))
  $('gifts').replaceChildren(...GIFTS.map(([m, , t]) => { const li = el('li', undefined, S.total >= m ? '' : 'no'); li.append(el('span', t), el('span', S.total >= m ? 'Yours' : `${hm(m - S.total)} to go`)); return li }))
  if (!scene.ready) return; map ||= new MiniMap(scene.city); for (const { s } of scene.route.slice(0, n)) if (!s.drawn) { s.drawn = s.open = true; map.seg(s) } map.draw($('map'), 0, 0, scene.tp.yaw, 1010, [], null); map.mx = scene.tp.x; map.mz = scene.tp.z; map.draw($('map'), 0, 0, scene.tp.yaw, 1010, [], null)
  const w = scene.route[Math.min(n, scene.route.length - 1)].s; put('mapnote', n >= TOTAL ? 'You dug out all of Midtown.' : `You are clearing ${scene.city.name(w.s, w.x)}. ${hm(TOTAL - n)} of focus left to open every street.`)
}

// ---- Studying together ---------------------------------------------------------------------------------------
const net = new Net(), log = [], held = []; let msgSeq = Date.now() % 1e6 | 0, sent = '', beat = 0; const seen = new Map()
const me = () => ({ n: S.name || 'Guest', e: W.seat, c: S.color, d: S.seed, v: S.view, k: S.days[dayKey()] || 0, f: F.phase === 'idle' ? null : [F.phase === 'focus' ? 1 : 2, F.running ? 1 : 0, F.counting ? 0 : F.running ? Math.round(F.endsAt) : 0, F.f, F.b], t: S.share && F.phase === 'focus' ? S.tasks.find(t => t.id === S.active && !t.done)?.t.slice(0, 60) || null : null })
function publish(force) { if (!net.connect || !started) return; const m = me(), j = JSON.stringify(m); if (j === sent && !force) return; if (j === sent) return; sent = j; net.set(m); people() }
function read(p) { const s = p.s, f = Array.isArray(s.f) && s.f.every(Number.isFinite) ? s.f : null, now = Date.now(); let q = { id: p.id, name: str(s.n, 16) || 'Guest', color: num(s.c, 0, 7) | 0, seed: num(s.d, 0, 1e6) | 0, view: s.v, min: num(s.k, 0, 1440) | 0, task: str(s.t, 60), phase: f ? (f[0] === 1 ? 'focus' : 'break') : 'idle', run: !!f?.[1], ends: f ? num(f[2], 0, now + 200 * MIN) : 0, f: f ? num(f[3], 1, 180, 25) : 25, b: f ? num(f[4], 1, 60, 5) : 5 }; if (q.ends && q.ends < now) q.run = false; q.want = Number.isInteger(s.e) && s.e >= 0 && s.e < SEATS.length ? s.e : -1; q.pos = Array.isArray(s.p) && s.p.length === 4 && s.p.every(Number.isFinite) ? [clamp(s.p[0], -3.7, 3.7), clamp(s.p[1], -1.2, 2.6), s.p[2] % 7, s.p[3] === 1 ? 1 : 0] : null; return q }
const state = (q) => q.phase === 'idle' ? `${q.min} min today` : !q.run ? 'Paused' : !q.ends ? 'Focusing' : `${q.phase === 'focus' ? 'Focusing' : 'On a break'}, ${Math.max(1, Math.ceil((q.ends - Date.now()) / MIN))} min left`
let crewKey = ''
function people() {
  const all = [...net.peers.values()].filter(p => p.s.n !== undefined).map(read), rows = all.slice(0, 9).map(q => [q, state(q)]), same = (q) => q.phase === F.phase && Math.abs(q.ends - F.endsAt) < 3000
  const key = JSON.stringify([rows, S.name, S.color, F.phase, Math.round(F.endsAt / 1000), net.online, net.full, S.days[dayKey()]]); if (key !== crewKey) { crewKey = key; const li = (name, color, sub, btn) => { const l = el('li'), i = el('i'), d = el('div'); i.style.background = COLORS[color]; d.append(el('b', name), el('small', sub)); l.append(i, d); if (btn) l.append(btn); return l }
    $('people').replaceChildren(li(`${S.name || 'Guest'} (you)`, S.color, net.full ? 'That room is full. Studying alone.' : net.mode === 'solo' ? 'Not connected. Studying alone.' : net.mode === 'connecting' ? 'Connecting' : !net.online ? 'Reconnecting' : all.length ? `${S.days[dayKey()] || 0} min today` : 'Nobody else here yet'), ...rows.map(([q, st]) => { let b = null; if (q.run && q.ends > Date.now() + 5000 && !same(q)) { b = el('button', 'Join timer'); b.onclick = () => { const r = read(net.peers.get(q.id) || { s: {} }); if (!r.run) return; audio.wake(); F.join(r.phase, r.ends, r.f, r.b, Date.now()); save(); toast(`You are in step with ${r.name}.`) } } return li(q.name, q.color, q.task && q.phase === 'focus' ? `${st}. ${q.task}` : st, b) })); $('invite').hidden = false }
  settle(); const here = seating(all); scene.walker = W; scene.people([{ id: 'me', color: S.color, seed: S.seed, busy: busy(), me: true, seat: W.seat, up: W.up }, ...here.map(q => ({ id: q.id, color: q.color, seed: q.seed, busy: q.phase === 'focus' && q.run, seat: q.seat, up: !!q.pos }))]); tags(here); if (scene.ready) scene.room.lay(W.seat)
  for (const p of net.peers.values()) { const m = p.s.m; if (!Array.isArray(m) || typeof m[0] !== 'number') continue; const was = seen.get(p.id); if (was === m[0]) continue; seen.set(p.id, m[0]); const t = str(m[1], 140); if (!t || (was === undefined && Date.now() - num(m[2], 0, 1e14) > 6e4)) continue; const q = read(p), x = [q.name, q.color, t]; if (busy()) { held.push(x); hold() } else { line(...x); if ($('p-room').hidden) toast(`${q.name}: ${t}`) } }
}
const labels = new Map()
function tags(here) { const show = scene.ready && VIEWS[S.view].at && (innerWidth >= 800 || W.up), ids = new Set(show ? here.map(q => q.id) : []); for (const [id, l] of labels) if (!ids.has(id)) { l.el.remove(); labels.delete(id) } if (show) for (const q of here) { const key = q.name + q.color; if (labels.get(q.id)?.key === key) continue; labels.get(q.id)?.el.remove(); const t = el('div', undefined, 'tag'), d = el('i'); d.style.background = COLORS[q.color]; t.append(d, el('span', q.name)); $('tags').append(t); labels.set(q.id, { el: t, key }) } moveTags() }
function moveTags() { for (const [id, l] of labels) { const p = scene.head(id); l.el.hidden = !p; if (p) l.el.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-100%)` } }
function line(name, color, t) { const l = el('li'), b = el('b', name); b.style.color = COLORS[color]; l.append(b, t); $('log').append(l); while ($('log').children.length > 80) $('log').firstChild.remove(); $('log').scrollTop = 1e6 }
function hold() { put('hold', busy() ? held.length ? `${held.length} ${held.length === 1 ? 'message is' : 'messages are'} waiting for your break.` : 'Chat stays quiet while you focus. Messages wait for your break.' : '') }
$('say').onsubmit = (e) => { e.preventDefault(); const t = str($('msg').value, 140); if (!t || busy()) return; net.set({ m: [++msgSeq, t, Date.now()] }); line(S.name || 'Guest', S.color, t); $('msg').value = '' }
let started = false; const link = () => { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('room', S.code); return u.href }
function join() { started = true; sent = ''; if (!window.claude?.use) { try { history.replaceState(null, '', link()) } catch { } } $('play').href = $('to-game').href = `index.html?city=${encodeURIComponent(S.code)}`; net.connect('s-' + S.code).then(() => { settle(true); publish(true); crewKey = ''; people() }) }
net.onjoin = net.onleave = net.onstatus = () => { crewKey = ''; people() }

// ---- Getting up from the desk --------------------------------------------------------------------------------
// Stools are shared: everyone in the same place sees the same people on the same stools.
const sameRoom = (q) => (VIEWS[q.view] ? q.view : 'avenue') === S.view, crew = () => [...net.peers.values()].filter(p => p.s.n !== undefined).map(read).filter(sameRoom)
// If two people want one stool, the lower id keeps it. Someone just arriving always gives way.
function settle(arriving) { const all = crew(); if (!all.some(q => q.want === W.seat && (arriving || q.id < net.id))) return; const s = freeSeat(new Set(all.map(q => q.want)), SEATS[W.seat]); if (s < 0) return; if (W.goal?.then?.sit !== undefined) W.go(SEATS[s], BEHIND, { sit: s }, W.goal.hurry); W.seat = s; publish(true) }
function seating(all) { const used = new Set([W.seat]), out = []; for (const q of all.filter(sameRoom).sort((a, b) => a.id < b.id ? -1 : 1)) { q.seat = q.want >= 0 && !used.has(q.want) ? q.want : -1; if (q.seat >= 0) used.add(q.seat); out.push(q) } for (const q of out) if (q.seat < 0) { q.seat = freeSeat(used, SEATS[Math.max(0, q.want)]); used.add(q.seat) } return seated = out.filter(q => q.seat >= 0 || q.pos) }
let seated = [], sentPos = '', sentAt = 0, hinted = false, near = null, petUntil = 0; const keys = new Set(), taken = () => new Set(seated.map(q => q.seat)), roomy = () => scene.ready && !!VIEWS[S.view].at
function getUp() { if (W.up || busy() || !roomy()) return false; W.stand(); if (!hinted) { hinted = true; toast(coarse ? 'Tap the floor to walk.' : 'Walk with W A S D or the arrow keys, or click the floor.') } shifted(); return true }
function sitDown(seat) { if (!W.up) return; const change = seat !== W.seat; W.sit(seat); keys.clear(); petUntil = 0; shifted(); if (change) { const b = seated.find(q => !q.pos && beside(q.seat, seat)); if (b) toast(`You are sitting next to ${b.name}.`) } }
function shifted() { sendPos(true); publish(true); people(); dress() }
// Work starts: walk back to your stool on your own.
function backToDesk() { if (!W.up) return; keys.clear(); petUntil = 0; if (!roomy() || document.hidden) return sitDown(W.seat); W.go(SEATS[W.seat], BEHIND, { sit: W.seat }, true); setTimeout(() => { if (busy()) sitDown(W.seat) }, 5000) }
function sendPos(force) { const now = performance.now(); if (!force && now - sentAt < 125) return; const p = W.up ? [+W.x.toFixed(2), +W.z.toFixed(2), +W.yaw.toFixed(2), W.act] : null, j = JSON.stringify(p); if (j === sentPos) return; sentPos = j; sentAt = now; net.set({ p }) }
function pet() { W.goal = null; W.face(...CAT); W.act = 1; petUntil = performance.now() + 3400; audio.purr() }
function use(what) { if (busy() || !W.up || what === null) return; if (what === 'cat') { if (Math.hypot(W.x - CAT[0], W.z - CAT[1]) < 1) pet(); else W.go(...PET, { pet: true }) } else if (!taken().has(what)) W.go(SEATS[what], BEHIND, { sit: what }) }
// A tap or click in the picture: the cat, a stool, a friend, or anywhere on the floor.
function tapped(x, y) { if (busy()) return; const h = scene.pick(x, y); if (!h) return; if (!W.up) { if (h.seat === W.seat || !getUp()) return } if (h.cat) return use('cat')
  if (h.seat !== undefined) { const t = taken(); if (!t.has(h.seat)) return use(h.seat); const open = SEATS.map((_, i) => i).filter(i => beside(i, h.seat) && !t.has(i)).sort((a, b) => Math.abs(SEATS[a] - W.x) - Math.abs(SEATS[b] - W.x))[0]; if (open === undefined) return toast('Both stools beside them are taken.'); return use(open) }
  if (h.id) { const d = Math.hypot(W.x - h.x, W.z - h.z) || 1; return W.go(h.x + (W.x - h.x) / d * .75, h.z + (W.z - h.z) / d * .75) } W.go(h.x, h.z) }
const DIR = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }
function legs(e) { if (e.target.closest?.('input,textarea,select') || busy() || !roomy()) return false; if (DIR[e.code]) { e.preventDefault(); if (!W.up) getUp(); keys.add(e.code); return true } if (e.code === 'KeyE' && !e.repeat) { W.up ? use(near) : getUp(); return true } return false }
addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear())
let down = null; $('view').addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY] }); $('view').addEventListener('pointerup', (e) => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 12) tapped(e.clientX, e.clientY); down = null })
$('stand').onclick = () => { if (W.up) use(W.seat); else getUp() }; $('act').onclick = () => use(near)
scene.onStep = (dt) => {
  if (W.up) { let kx = 0, kz = 0; for (const k of keys) { kx += DIR[k]?.[0] || 0; kz += DIR[k]?.[1] || 0 } const got = W.step(dt, Math.sign(kx), Math.sign(kz)); if (got?.pet) pet(); else if (got?.sit !== undefined) sitDown(taken().has(got.sit) ? W.seat : got.sit); if (W.act && (performance.now() > petUntil || kx || kz)) W.act = 0; sendPos(); if (W.up) scene.room.move('me', W.x, W.z, W.yaw, W.act); feet() }
  for (const q of seated) { const p = net.peers.get(q.id); if (q.pos && Array.isArray(p?.s.p)) { const r = read(p).pos; if (r) scene.room.move(q.id, ...r) } }
}
// The two buttons that go with being on your feet.
function feet() { const can = roomy() && !busy(); $('stand').hidden = !can; put('stand', W.up ? 'Sit down' : 'Get up'); document.body.classList.toggle('up', W.up); $('view').classList.toggle('floor', can); near = can && !W.act && !W.goal?.then?.pet && W.goal?.then?.sit === undefined ? W.near(taken()) : null; $('act').hidden = near === null; if (near === null) return; const b = near === 'cat' ? null : seated.find(q => !q.pos && beside(q.seat, near)); put('act', (near === 'cat' ? 'Pet the cat' : near === W.seat ? 'Sit down' : b ? `Sit next to ${b.name}` : 'Sit here') + (coarse ? '' : ' (E)')) }
$('invite').onclick = async () => { const l = link(); try { await navigator.clipboard.writeText(l); toast('Invite link copied. Friends who open it sit down next to you.') } catch { panel('room'); toast(`Room code: ${S.code}`) } }
$('name').value = S.name; $('code').value = S.code; $('who').onsubmit = (e) => { e.preventDefault(); S.name = str($('name').value, 16); const c = slug($('code').value) || S.code; $('code').value = c; const move = c !== S.code; S.code = c; save(); if (move) { location.search = '?room=' + encodeURIComponent(c); return } publish(true); toast('Saved.') }
COLORS.forEach((c, i) => { const l = el('label'), r = el('input'), s = el('i'); r.type = 'radio'; r.name = 'color'; r.id = 'color-' + i; r.checked = i === S.color; r.setAttribute('aria-label', ['Coral', 'Teal', 'Gold', 'Violet', 'Rose', 'Blue', 'Green', 'Cream'][i]); s.style.background = c; r.onchange = () => { S.color = i; save(); publish(true) }; l.append(r, s); $('colors').append(l) })
$('share').checked = S.share; $('share').onchange = () => { S.share = $('share').checked; save(); publish(true) }; $('auto').checked = F.auto; $('auto').onchange = () => { F.auto = $('auto').checked; save() }
$('ping').checked = S.ping; $('ping').onchange = async () => { S.ping = $('ping').checked; if (S.ping) { let ok = false; try { ok = await Notification.requestPermission() === 'granted' } catch { } if (!ok) { S.ping = $('ping').checked = false; toast('Your browser blocked notifications. The chime still plays.') } } save() }

// ---- Panels, keys, quiet mode --------------------------------------------------------------------------------
function panel(k) { for (const b of document.querySelectorAll('[data-panel]')) { const on = b.dataset.panel === k; $('p-' + b.dataset.panel).hidden = !on; b.setAttribute('aria-expanded', on) } S.panel = k; if (k === 'progress') progress() }
for (const b of document.querySelectorAll('[data-panel]')) b.onclick = () => panel(S.panel === b.dataset.panel ? null : b.dataset.panel); for (const b of document.querySelectorAll('.x')) b.onclick = () => { const k = S.panel; panel(null); document.querySelector(`[data-panel=${k}]`)?.focus() }
$('cleared').onclick = () => panel(S.panel === 'progress' ? null : 'progress'); $('full').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => {}) }; document.addEventListener('fullscreenchange', () => put('full', document.fullscreenElement ? 'Exit full screen' : 'Full screen'))
$('to-game').addEventListener('click', (e) => e.currentTarget.blur())
addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Escape') { panel(null); return } if (legs(e)) return; if (e.target.closest?.('input,textarea,select,button,a')) return; if (e.code === 'Space') { e.preventDefault(); $('go').click() } else if (e.code === 'KeyM') $('toggle').click(); else if (e.code === 'KeyF') $('full').click() })
let moved = performance.now(); for (const n of ['pointermove', 'pointerdown', 'keydown', 'focusin']) addEventListener(n, () => { moved = performance.now(); document.body.classList.remove('quiet-ui') }, { passive: true })

// ---- Running -------------------------------------------------------------------------------------------------
const cap = new SnowCap($('timer'), { max: 24, grow: .02, seed: 2, live: true }); let lastTick = 0, lastCap = 0
function tick() { const n = Date.now(); F.tick(n); audio.pump(); if (net.peers.size) people(); if (n - lastTick < 900) return; lastTick = n; face(); if (dirty || (F.running && n - beat > 15e3)) { beat = n; save() } publish(); people(); feet(); if (n % 20e3 < 1000) place(); const typing = document.activeElement?.matches?.('input,textarea,select'); if (busy() && !S.panel && !typing && !coarse && performance.now() - moved > 7000) document.body.classList.add('quiet-ui'); if (!busy()) document.body.classList.remove('quiet-ui') }
// A worker's clock keeps running at full speed when this tab is in the background.
try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 250)'], { type: 'text/javascript' }))); w.onmessage = tick; w.onerror = () => setInterval(tick, 250) } catch { setInterval(tick, 250) }
function loop(now) { requestAnimationFrame(loop); if (now - lastCap > 60) { cap.tick(Math.min(.2, (now - lastCap) / 1000)); lastCap = now } try { scene.frame(now); moveTags() } catch (e) { if (!loop.err) { loop.err = e; console.error(e) } } }
addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); else scene.drawn = 0 }); scene.onLayout = () => people(); addEventListener('resize', () => people())
window.__study = { W, S, F, scene, net, audio, tick, save, youtube }
place(); marks(); tasks(); dress(); progress(); sound(); if (innerWidth >= 1080) panel('tasks'); else S.panel = null; join(); requestAnimationFrame(loop)
scene.boot((t) => put('load', t)).then(() => { scene.setView(S.view); scene.progress(S.total); scene.room.gift(S.total); people(); progress(); $('veil').classList.add('gone') }).catch((e) => { console.error(e); put('load', /WebGL/i.test(String(e)) ? 'This browser could not start 3D graphics. The timer, music and tasks still work.' : 'The city could not load, but the timer, music and tasks still work.') }).finally(() => keepOffline(() => toast('A new version is ready. Refresh when it suits you; your timer keeps going.')))
