// What a player looks like: walking, sitting, carrying something, or briefly buried in a leaf pile.
import * as THREE from 'three'
import { COLORS, angle, clamp, lerp } from './config.js'
import { dress, shade } from './materials.js'
import { HELD, KITES, UMBRELLAS, kite, person, snowman, umbrella } from './shapes.js'

// Bodies have bones and the things they hold do not. Each kind has a material of its own, because switching one back and forth is slow.
const cloth = () => dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }), { cap: .25 }), plain = cloth(); person.mat = cloth()
const KV = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], G = {}, geo = (k, f) => G[k] ||= f(), TOAST = [new THREE.Color('#e0a148'), new THREE.Color('#8a4a1c'), new THREE.Color('#1c1512')]
// Where a pet stands outdoors: on top of any block under it, so it can follow you onto your builds. Set by the game.
export const petFloor = { f: null, scene: null }
const label = (text, color) => { const c = document.createElement('canvas'); c.width = 384; c.height = 80; const g = c.getContext('2d'); g.font = '700 38px Overpass, Arial, sans-serif'; const w = Math.min(360, g.measureText(text).width + 56); g.fillStyle = 'rgba(24,23,22,.82)'; g.beginPath(); g.roundRect(192 - w / 2, 10, w, 60, 30); g.fill(); g.fillStyle = color; g.beginPath(); g.arc(192 - w / 2 + 26, 40, 8, 0, 7); g.fill(); g.fillStyle = '#f4f1ea'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 202, 43, 320); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, fog: false, toneMapped: false })); s.scale.set(1.9, .4, 1); s.renderOrder = 9; return s }

let JAR = null
function jarGlow() {
  if (!JAR) { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(235,255,150,1)'); r.addColorStop(.35, 'rgba(200,245,90,.5)'); r.addColorStop(1, 'rgba(160,230,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); JAR = new THREE.CanvasTexture(c) }
  return new THREE.SpriteMaterial({ map: JAR, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })
}
export class Actor {
  // How hard it is raining outdoors, 0 to 1. Set by the game every frame.
  static rain = 0; static wind = 0
  constructor(scene, name, color, tag, deco = 0) { this.scene = scene; this.deco = deco; this.mat = person.mat; this.stuff = plain; this.root = new THREE.Group(); scene.add(this.root); this.color = COLORS[color] || COLORS[0]; this.name = name; this.phase = 0; this.throwT = 0; this.sitting = 0; this.dress(); this.man = new THREE.Mesh(geo('man', snowman), plain); this.man.castShadow = true; this.man.customDepthMaterial = shade(this.man); this.man.visible = false; this.root.add(this.man); if (tag) { this.tag = label(name, this.color); this.root.add(this.tag) } }
  dress() { if (this.body) { this.root.remove(this.body); this.body.skeleton.dispose() } this.body = person(this.color, undefined, undefined, this.deco); this.root.add(this.body); this.held = null; this.holding = ''; this.wear() }
  wear() { this.body.material = this.mat; if (this.man) this.man.material = this.stuff; if (this.held) this.held.material = this.stuff }
  // Indoors people are lit by that room's lamps, so they change scene and material at the door.
  moveTo(scene, mat = person.mat, stuff = plain) { if (scene === this.scene) return; this.scene.remove(this.root); this.scene = scene; scene.add(this.root); if (this.pet) { this.pet.removeFromParent(); scene.add(this.pet); this.pet.material = stuff; this.pet.userData.snap = true } this.mat = mat; this.stuff = stuff; this.wear() }
  setLook(name, color, deco = 0) { const c = COLORS[color] || COLORS[0]; if (name === this.name && c === this.color && deco === this.deco) return; const relabel = name !== this.name || c !== this.color; this.name = name; if (c !== this.color || deco !== this.deco) { this.color = c; this.deco = deco; this.dress() } if (relabel && this.tag) { this.tag.material.map.dispose(); this.tag.material.dispose(); this.root.remove(this.tag); this.tag = label(name, c); this.root.add(this.tag) } }
  hold(k) { if (k === this.holding) return; this.holding = k; this.held?.removeFromParent(); this.held = null; if (k === 'laptop') { this.held = new THREE.Mesh(geo('desk', HELD.desk), this.stuff); this.root.add(this.held) } else if (k === 'guitar') { this.held = new THREE.Mesh(geo('guitar', HELD.guitar), this.stuff); this.held.position.set(.03, .4, -.3); this.held.rotation.z = -.42; this.held.castShadow = true; this.root.add(this.held) } else if (k) { this.held = new THREE.Mesh(geo(k, HELD[k]), this.stuff); this.body.userData.ar.add(this.held); if (k === 'jar') { const s = new THREE.Sprite(this.glowMat ||= jarGlow()); s.position.set(0, -.56, -.1); s.scale.setScalar(.8); this.held.add(s) } } }
  // How brightly the fireflies in a held jar glow, 0 to 1.
  jarGlow(v) { if (this.glowMat) this.glowMat.opacity = v }
  // s: { x, y, z, yaw, speed, frozen, shovel, aim, sit, wave, hold }
  update(dt, s, t) {
    const r = this.root, b = this.body, u = b.userData; r.position.set(s.x, s.y, s.z); r.rotation.y = s.yaw; if (this.tag) this.tag.position.y = 2.5 - this.sitting * .4; if (this.bubble) { const b = this.bubble, left = b.userData.until - performance.now(), k = this.tag ? this.tag.scale.x / 1.9 : 1; if (left <= 0) { b.removeFromParent(); b.material.map.dispose(); b.material.dispose(); this.bubble = null } else { b.material.opacity = Math.min(1, left / 600); b.scale.set(2.4 * k, .75 * k, 1); b.position.y = 2.5 - this.sitting * .4 + .62 * k } } this.man.visible = !!s.frozen; b.visible = !s.frozen; if (this.throwT > 0) this.throwT -= dt * 2.6; this.hold(s.shovel ? 'shovel' : s.hold || ''); this.petStep(dt, s)
    this.sitting += ((s.sit ? 1 : 0) - this.sitting) * Math.min(1, dt * 9); const q = this.sitting; this.phase += Math.abs(s.speed) * dt * 2.6; const a = s.sit ? 0 : clamp(Math.abs(s.speed) / 4, 0, 1), k = Math.sin(this.phase) * a
    u.l.rotation.x = k * .85 + q * 1.5; u.r.rotation.x = -k * .85 + q * 1.5; u.al.rotation.x = -k * .8 + q * .7; u.ar.rotation.x = k * .8 + q * .7; u.ar.rotation.z = 0; b.position.y = Math.abs(Math.cos(this.phase)) * .05 * a - q * .66; b.rotation.x = -a * .1
    if (this.holding === 'guitar') this.held.visible = q > .5; else if (this.holding === 'laptop') { this.held.visible = q > .6; u.al.rotation.x = u.ar.rotation.x = .7 + q * .5 + Math.sin(t * 13) * .04 } else if (this.holding === 'kite') { u.ar.rotation.x = 2.25 + Math.sin(t * 2.3) * .05 * (1 + Actor.wind * 2); u.ar.rotation.z = -.15 } else if (this.holding === 'stick') { u.ar.rotation.x = 1.08 + Math.sin(t * 1.7) * .03; this.toasting(s) } else if (this.holding === 'cup' || this.holding === 'book') u.ar.rotation.x = 1.05 + k * .1 + (this.holding === 'cup' && Math.sin(t * .8 + s.x) > .93 ? .6 : 0); if (s.shovel) { u.al.rotation.x = u.ar.rotation.x = .75 + Math.sin(t * 9) * .4; b.rotation.x = -.3 }
    if (s.wave) { u.ar.rotation.x = 2.9; u.ar.rotation.z = Math.sin(t * 11) * .45 } if (this.throwT > 0) u.ar.rotation.x = this.throwT > .6 ? lerp(3.1, 2.4, (1 - this.throwT) / .4) : 1.1 * this.throwT / .6; else if (s.aim) u.ar.rotation.x = 2.9
    this.pose(s, t, b, u); this.shelter(s, u); this.flyKite(t, dt); const f = this.fx; if (f?.parent) { f.userData.t -= dt; f.position.y = 2.9 - this.sitting * .45 + (2.4 - f.userData.t) * .28; f.material.opacity = Math.min(1, f.userData.t * 1.5); if (f.userData.t <= 0) f.removeFromParent() }
  }
  // The marshmallow on a toasting stick: white, then golden, brown and at last black. s.toast runs from 0 to 1.2.
  toasting(s) {
    if (!this.mallow) { this.mallow = new THREE.Mesh(new THREE.BoxGeometry(.1, .13, .1), dress(new THREE.MeshStandardMaterial({ color: '#f6f1e6', roughness: .85 }), { cap: .3 })); this.mallow.position.set(0, -1.5, 0); this.mallow.castShadow = true }
    if (this.mallow.parent !== this.held) this.held.add(this.mallow); const v = s.toast || 0, c = this.mallow.material.color
    if (v < .5) c.set('#f6f1e6').lerp(TOAST[0], v / .5); else if (v < .95) c.copy(TOAST[0]).lerp(TOAST[1], (v - .5) / .45 * .6); else c.copy(TOAST[1]).lerp(TOAST[2], Math.min(1, (v - .95) / .15))
  }
  // A kite on a string from the right hand. It flies downwind of you: low and lazy in a breeze, high and lively in the gusty wind.
  // It hangs off the body, so it goes wherever you go, and only flies outdoors.
  flyKite(t, dt) {
    const fly = this.holding === 'kite' && this.held && this.mat === person.mat; if (!fly) { if (this.kite?.parent) { this.kite.removeFromParent(); this.kiteLine.removeFromParent(); this.kiteAt = null } return }
    if (!this.kite) { let h = 0; for (const ch of this.name || '') h = h * 31 + ch.charCodeAt(0) | 0; h = Math.abs(h); const c = KITES[h % KITES.length]; this.kite = new THREE.Mesh(geo('kite' + c[0], () => kite(c)), this.stuff); this.kite.castShadow = true; this.kite.scale.setScalar(1.7); this.kiteSeed = h % 100; this.kiteLine = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(48), 3)), new THREE.LineBasicMaterial({ color: '#f4efe6', transparent: true, opacity: .75 })); this.kiteLine.frustumCulled = false }
    if (!this.kite.parent) this.root.add(this.kite, this.kiteLine); this.kite.material = this.stuff
    const w = Actor.wind, L = lerp(13, 22, w), up = lerp(.85, 1.05, w), sway = Math.sin(t * .63 + this.kiteSeed) * lerp(1.2, 3.4, w) + Math.sin(t * 1.9 + this.kiteSeed) * w * .8, bob = Math.sin(t * 1.4 + this.kiteSeed) * lerp(.4, 1.2, w), dx = .944, dz = .33
    this.root.updateWorldMatrix(true, true); const hand = KV[0].set(0, -.6, -.04).applyMatrix4(this.held.matrixWorld), far = L * Math.cos(up)
    const goal = KV[1].set(hand.x + dx * far - dz * sway, hand.y + L * Math.sin(up) + bob, hand.z + dz * far + dx * sway); if (!this.kiteAt) this.kiteAt = goal.clone(); else this.kiteAt.lerp(goal, Math.min(1, dt * 1.6))
    const k = this.kite; k.position.copy(this.kiteAt); this.root.worldToLocal(k.position); k.rotation.set(-.45, Math.atan2(-dx, -dz) - this.root.rotation.y, Math.sin(t * 1.1 + this.kiteSeed) * .25 * (.5 + w), 'YXZ')
    // The string sags in a light wind and pulls nearly straight in a strong one.
    const a = this.root.worldToLocal(KV[2].copy(hand)), b = k.position, sag = lerp(1.6, .35, w), pos = this.kiteLine.geometry.attributes.position; for (let i = 0; i < 16; i++) { const f = i / 15; pos.setXYZ(i, a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f - Math.sin(f * Math.PI) * sag, a.z + (b.z - a.z) * f) } pos.needsUpdate = true
  }
  // In the rain, outdoors and on your feet, an umbrella goes up in your left hand: one colour for each name, held upright as you walk.
  shelter(s, u) {
    const want = Actor.rain > .35 && this.mat === person.mat && !s.sit && !s.frozen && !s.emote && !['laptop', 'shovel', 'rod'].includes(this.holding)
    if (want && !this.brolly) { let h = 0; for (const ch of this.name || '') h = h * 31 + ch.charCodeAt(0) | 0; const c = UMBRELLAS[Math.abs(h) % UMBRELLAS.length]; this.brolly = new THREE.Mesh(geo('umbrella' + c, () => umbrella(c)), this.stuff); this.brolly.position.set(0, -.54, 0); this.brolly.castShadow = true }
    if (!this.brolly) return; if (want !== !!this.brolly.parent) want ? u.al.add(this.brolly) : this.brolly.removeFromParent(); if (!want) return
    this.brolly.material = this.stuff; u.al.rotation.x = .62; u.al.rotation.z = .3; this.brolly.rotation.order = 'ZYX'; this.brolly.rotation.set(-.62 - this.body.rotation.x, 0, -.3)
  }
  // Holding a fishing rod, and the emotes: cheer, dance, clap and sleepy.
  pose(s, t, b, u) {
    u.al.rotation.z = 0; b.rotation.z = 0; u.head.rotation.set(0, 0, 0)
    if (this.holding === 'guitar') { const st = Math.sin(t * 9.5); u.ar.rotation.x = .78 + st * .07; u.ar.rotation.z = -.47 + st * .05; u.al.rotation.x = 1; u.al.rotation.z = -.36; u.head.rotation.set(.1 + Math.sin(t * 2.8) * .05, 0, Math.sin(t * 1.4) * .05) }
    else if (this.holding === 'rod') { u.ar.rotation.x = 1.1 + Math.sin(t * 1.3) * .03 + (s.tug ? .14 + Math.sin(t * 21) * .09 : 0); u.al.rotation.x = .95; u.al.rotation.z = .35 }
    const e = s.emote || ''; if (e !== this.emoting) { this.emoting = e; if (FX[e]) this.float(FX[e]) } if (!e) return; const w = Math.sin(t * 7)
    if (e === 'cheer') { u.al.rotation.x = u.ar.rotation.x = 2.9; u.al.rotation.z = -.4; u.ar.rotation.z = .4; if (!s.sit) b.position.y += Math.abs(Math.sin(t * 8)) * .16 }
    else if (e === 'dance') { u.al.rotation.x = 1.7 + w * 1.1; u.ar.rotation.x = 1.7 - w * 1.1; b.rotation.z = Math.sin(t * 3.5) * .13; if (!s.sit) { b.position.y += Math.abs(w) * .07; u.l.rotation.x = Math.max(0, w) * .55; u.r.rotation.x = Math.max(0, -w) * .55 } }
    else if (e === 'clap') { const c = .5 + Math.sin(t * 15) * .22; u.al.rotation.x = u.ar.rotation.x = 1.35; u.al.rotation.z = c; u.ar.rotation.z = -c }
    else if (e === 'sleep') { const n = Math.sin(t * 1.6); u.head.rotation.set(.32 + n * .06, 0, .1); b.rotation.x += .05 + n * .015 }
  }
  // A word that rises over the head and fades: 'Yay!' for a cheer, notes for a dance.
  float(text) { this.fx?.removeFromParent(); this.fx?.material.map.dispose(); this.fx?.material.dispose(); const f = this.fx = word(text, 'rgba(30,22,18,.62)', '#fff3d6'); f.scale.set(1.35, .42, 1); f.userData.t = 2.4; this.root.add(f) }
  // Where the end of the fishing rod is, in the world, or null if there is no rod in hand.
  rodTip(v) { if (this.holding !== 'rod' || !this.held) return null; this.held.updateWorldMatrix(true, false); return v.set(0, -1.55, -1.9).applyMatrix4(this.held.matrixWorld) }
  // A speech bubble over the head for a few seconds after someone writes in chat.
  say(text) {
    this.bubble?.removeFromParent(); this.bubble?.material.map.dispose(); this.bubble?.material.dispose()
    const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d'); g.font = '600 34px Overpass, Arial, sans-serif'
    const words = String(text).split(/\s+/), lines = ['']; for (const w of words) { const t = lines.at(-1) ? lines.at(-1) + ' ' + w : w; if (g.measureText(t).width > 440 && lines.at(-1)) { if (lines.length === 2) { lines[1] += '…'; break } lines.push(w) } else lines[lines.length - 1] = t }
    const w = Math.min(480, Math.max(...lines.map(l => g.measureText(l).width)) + 48), h = lines.length * 44 + 28
    g.fillStyle = 'rgba(250,247,240,.95)'; g.beginPath(); g.roundRect(256 - w / 2, 8, w, h, 22); g.fill(); g.beginPath(); g.moveTo(244, 8 + h); g.lineTo(256, 8 + h + 16); g.lineTo(268, 8 + h); g.fill()
    g.fillStyle = '#2a2420'; g.textAlign = 'center'; g.textBaseline = 'middle'; lines.forEach((l, i) => g.fillText(l, 256, 8 + 14 + 22 + i * 44))
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = this.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); s.renderOrder = 10; s.userData.until = performance.now() + 6500; this.root.add(s)
  }
  // A pet that trots after you: '', 'cat', 'fox' or 'bunny'.
  setPet(k) { if ((k || '') === (this.petKind || '')) return; this.petKind = k || ''; this.pet?.removeFromParent(); this.pet = null; this.petLabel = null; if (k && HELD[k]) { this.pet = new THREE.Mesh(geo(k, HELD[k]), this.stuff); this.pet.castShadow = true; this.pet.scale.setScalar(1.7); this.pet.userData = { snap: true, hop: 0 }; this.scene.add(this.pet) } }
  // A small name tag over the pet, and hearts when someone pets it.
  setPetName(n) { n = n || ''; if (n === this.petLabel) return; this.petLabel = n; this.petTag?.material.map.dispose(); this.petTag?.material.dispose(); this.petTag?.removeFromParent(); this.petTag = null; if (n && this.pet) { this.petTag = word(n, 'rgba(30,22,18,.7)', '#ffe9c9'); this.petTag.scale.set(.5, .16, 1); this.petTag.position.y = .62; this.pet.add(this.petTag) } }
  notes() { const h = this.music || (this.music = word('♪ ♫', 'rgba(0,0,0,0)', '#ffe9a8')); h.scale.set(.5, .17, 1); this.root.add(h); h.position.set(.3, 2.5, 0); h.userData.t = 2.4; h.material.opacity = 1 }
  petHearts() { if (!this.pet) return; const h = this.hearts || (this.hearts = word('♥ ♥', 'rgba(0,0,0,0)', '#ff6b8b')); h.scale.set(.42, .14, 1); this.pet.add(h); h.position.y = .7; h.userData.t = 1.6; h.material.opacity = 1 }
  petStep(dt, s) {
    const p = this.pet; if (!p) return; p.visible = this.root.visible && !s.frozen; const u = p.userData, side = s.sit ? 1.3 : .95, back = s.sit ? -.1 : -.15
    const tx = s.x + Math.sin(s.yaw) * back + Math.cos(s.yaw) * side, tz = s.z + Math.cos(s.yaw) * back - Math.sin(s.yaw) * side, dx = tx - p.position.x, dz = tz - p.position.z, d = Math.hypot(dx, dz)
    if (u.snap || d > 9) { p.position.set(tx, s.y > .3 && !s.sit ? s.y : 0, tz); p.rotation.y = s.yaw; u.snap = false; return }
    // Indoors, a seated owner's pet hops up and curls up on the table beside them.
    if (s.sit && this.petOnTable) { const r = this.root.position, sy = Math.sin(s.yaw), cy = Math.cos(s.yaw), k = Math.min(1, dt * 5), ty = r.y + .31
      p.position.x += (r.x - sy * .5 + cy * .42 - p.position.x) * k; p.position.z += (r.z - cy * .5 - sy * .42 - p.position.z) * k; p.position.y += (ty - p.position.y) * k
      p.rotation.y += angle(s.yaw + 1.2 - p.rotation.y) * k; u.idle = (u.idle || 0) + dt; u.lie = (u.lie || 0) + (1 - (u.lie || 0)) * Math.min(1, dt * 2); p.scale.set(1.05, 1.05 * (1 - u.lie * .4), 1.05 * (1 + u.lie * .12)); u.table = true; return }
    if (u.table) { u.table = false; u.snap = true }
    const go = d > .25 ? Math.min(d, Math.max(2.2, d * 3.2) * dt) : 0; if (go) { p.position.x += dx / d * go; p.position.z += dz / d * go; p.rotation.y += angle(Math.atan2(-dx, -dz) - p.rotation.y) * Math.min(1, dt * 10) } else p.rotation.y += angle(s.yaw - p.rotation.y) * Math.min(1, dt * 3)
    u.idle = go ? 0 : (u.idle || 0) + dt; const rest = s.sit && u.idle > 1.5; u.lie = (u.lie || 0) + ((rest ? 1 : 0) - (u.lie || 0)) * Math.min(1, dt * 3); p.scale.set(1.7, 1.7 * (1 - u.lie * .4), 1.7 * (1 + u.lie * .12)); if (!go && !rest && u.idle > 2) p.rotation.y += Math.sin(u.idle * .9) * dt * .6;
    const mu = this.music; if (mu?.parent) { mu.userData.t -= dt; mu.position.y = 2.5 + (2.4 - mu.userData.t) * .3; mu.material.opacity = Math.min(1, mu.userData.t); if (mu.userData.t <= 0) mu.removeFromParent() }
    const h = this.hearts; if (h?.parent) { h.userData.t -= dt; h.position.y = .7 + (1.6 - h.userData.t) * .25; h.material.opacity = Math.min(1, h.userData.t); if (h.userData.t <= 0) h.removeFromParent() }
    const kd = this.petKind, owl = kd === 'owl'; u.hop += go ? dt * (kd === 'bunny' ? 9 : kd === 'hedgehog' ? 20 : 14) : owl ? dt * 3 : 0; p.position.y = (petFloor.f && this.scene === petFloor.scene ? petFloor.f(p.position.x, p.position.z, s.y) : s.y > .3 && !s.sit ? s.y : 0) + (owl ? (s.sit ? .5 : 1.3) + Math.sin(u.hop) * .07 : go ? Math.abs(Math.sin(u.hop)) * (kd === 'bunny' ? .14 : kd === 'dog' ? .07 : kd === 'hedgehog' ? .015 : .04) : 0)
  }
  remove() { this.pet?.removeFromParent(); this.scene.remove(this.root); this.body.skeleton.dispose(); if (this.tag) { this.tag.material.map.dispose(); this.tag.material.dispose() } }
}
// Smooths another player's updates by playing them back a moment late.
export class Track {
  constructor() { this.q = []; this.now = null }
  push(p) { const l = this.q.at(-1); if (l && l.k === p[8]) return; this.q.push({ at: performance.now(), k: p[8], x: p[0], z: p[1], y: p[2], yaw: p[3], speed: p[4], place: p[5] }); if (this.q.length > 20) this.q.shift() }
  get() {
    const q = this.q, t = performance.now() - 130; if (!q.length) return null; while (q.length > 2 && q[1].at < t) q.shift(); const a = q[0], b = q[1]; if (!b) return { ...a }; if (a.place !== b.place) return { ...b }
    const k = clamp((t - a.at) / (b.at - a.at || 1), 0, 1.6), far = Math.hypot(b.x - a.x, b.z - a.z) > 25; if (far) return { ...b }
    return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), y: lerp(a.y, b.y, k), yaw: a.yaw + angle(b.yaw - a.yaw) * k, speed: lerp(a.speed, b.speed, Math.min(k, 1)), place: b.place }
  }
}
export class Puffs {
  constructor(scene, n = 1400) { this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.l = new Float32Array(n * 2); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('l', new THREE.BufferAttribute(this.l, 2)); this.u = { px: { value: 700 }, col: { value: new THREE.Color() } }
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'attribute vec2 l; uniform float px; varying float a, hu; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; a = clamp(l.x * 1.6, 0., 1.); hu = fract(l.y * 91.7); gl_PointSize = l.x > 0. ? min(l.y * (1.7 - l.x * .7) * px / -m.z, 160.) : 0.; }', fragmentShader: `uniform vec3 col; varying float a, hu; void main(){ vec2 q = abs(gl_PointCoord - .5) * 2.; if (max(q.x, q.y) > .7 || a <= 0.) discard; vec3 c = hu < .4 ? vec3(.92, .62, .16) : hu < .7 ? vec3(.85, .38, .1) : hu < .9 ? vec3(.55, .28, .1) : vec3(.68, .16, .08); gl_FragColor = vec4(c * (.5 + col * .5), a);
#include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m) }
  add(x, y, z, vx, vy, vz, size = .3, life = 1) { const i = this.i = (this.i + 1) % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.l[i * 2] = life; this.l[i * 2 + 1] = size }
  burst(x, y, z, n, s, size) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, r = Math.random() * s; this.add(x, y, z, Math.cos(a) * r, Math.random() * s, Math.sin(a) * r, size * (.6 + Math.random() * .8), .5 + Math.random() * .5) } }
  update(dt) { const { p, v, l, n } = this, d = Math.exp(-dt * 1.6); for (let i = 0; i < n; i++) { if (l[i * 2] <= 0) continue; l[i * 2] -= dt * .95; const j = i * 3; v[j + 1] -= 6.5 * dt; v[j] *= d; v[j + 2] *= d; p[j] += v[j] * dt; p[j + 1] = Math.max(.05, p[j + 1] + v[j + 1] * dt); p[j + 2] += v[j + 2] * dt } this.m.geometry.attributes.position.needsUpdate = this.m.geometry.attributes.l.needsUpdate = true }
}

const FX = { cheer: 'Yay!', dance: '♪ ♫ ♪', clap: 'clap clap', sleep: 'z z Z' }
// A text sprite, used for pet names and hearts.
function word(text, bg, fg) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 80; const g = c.getContext('2d')
  g.font = '700 44px system-ui, sans-serif'; const w = Math.min(248, g.measureText(text).width + 36)
  if (bg !== 'rgba(0,0,0,0)') { g.fillStyle = bg; g.beginPath(); g.roundRect((256 - w) / 2, 8, w, 64, 32); g.fill() }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 42)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); sp.renderOrder = 5; return sp
}
