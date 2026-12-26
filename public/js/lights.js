// Lights in the night sky: paper lanterns that people let go, and fireworks over the river.
// The fireworks follow the clock, not the network: every game night at midnight a short show goes up over the river, and on
// New Year's Eve a big one from two minutes to midnight until five past. Everyone works out the same rockets from the time.
import * as THREE from 'three'
import { DAY, hash } from './config.js'
import { Kit } from './shapes.js'

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  r.addColorStop(0, 'rgba(255,226,170,1)'); r.addColorStop(.22, 'rgba(255,176,86,.6)'); r.addColorStop(1, 'rgba(255,140,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}
const PALETTES = [['#ff5a5a', '#ffd166'], ['#7ad7ff', '#ffffff'], ['#b892ff', '#ff8fd8'], ['#8dff8a', '#fff3a0'], ['#ffb347', '#ffe0a0'], ['#ff7ad0', '#7ad7ff']]
const N = 4200

export class Lights {
  constructor(scene, audio) {
    this.scene = scene; this.audio = audio; this.lanterns = []; this.rockets = []; this.slot = -1; this.next = 0
    // A paper lantern: warm paper sides, a dark rim at the top, a flame inside. Unlit, so it glows on its own.
    this.lanternGeo = new Kit().box(.46, .56, .46, '#ffb35a', 0, 0, 0).box(.5, .05, .5, '#8a4a22', 0, .3, 0).box(.42, .04, .42, '#c96a2a', 0, -.3, 0).box(.12, .14, .12, '#fff2c0', 0, -.2, 0).build()
    this.lanternMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })
    this.glowMat = new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })
    // Fireworks: one cloud of square sparks, added together so they glow.
    this.pos = new Float32Array(N * 3); this.vel = new Float32Array(N * 3); this.col = new Float32Array(N * 3); this.a = new Float32Array(N); this.life = new Float32Array(N); this.max = new Float32Array(N); this.fall = new Float32Array(N); this.twinkle = new Uint8Array(N)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('a', new THREE.BufferAttribute(this.a, 1).setUsage(THREE.DynamicDrawUsage))
    this.px = { value: 700 }
    this.sparks = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: this.px },
      vertexShader: `attribute vec3 color; attribute float a; uniform float px; varying vec3 vc; varying float va;
        void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = a > .003 ? clamp(px * .55 / -m.z, 1.5, 18.) : 0.; vc = color; va = a; }`,
      fragmentShader: `varying vec3 vc; varying float va; void main(){ if (va < .003) discard; vec2 q = abs(gl_PointCoord - .5); gl_FragColor = vec4(vc * (1.25 - max(q.x, q.y)), va); }` }))
    this.sparks.frustumCulled = false; this.sparks.renderOrder = 6; this.sparks.visible = false; scene.add(this.sparks); this.live = 0
  }

  // ---- Lanterns ----
  lantern(x, y, z, seed) {
    if (this.lanterns.length >= 48) this.drop(this.lanterns[0])
    const g = new THREE.Group(), m = new THREE.Mesh(this.lanternGeo, this.lanternMat), s = new THREE.Sprite(this.glowMat.clone()); s.scale.setScalar(2.6); g.add(m, s); g.position.set(x, y, z); this.scene.add(g)
    const r = (k) => hash((seed + k * 7919) >>> 0); this.lanterns.push({ g, s, t: 0, vx: (r(1) - .5) * .6, vz: (r(2) - .5) * .6, ph: r(3) * 9, spin: (r(4) - .5) * .5 })
  }
  drop(l) { l.g.removeFromParent(); l.s.material.dispose(); this.lanterns.splice(this.lanterns.indexOf(l), 1) }

  // ---- Fireworks ----
  spark(x, y, z, vx, vy, vz, c, life, fall, twinkle = 0) {
    const i = this.next; this.next = (this.next + 1) % N; const k = i * 3
    this.pos[k] = x; this.pos[k + 1] = y; this.pos[k + 2] = z; this.vel[k] = vx; this.vel[k + 1] = vy; this.vel[k + 2] = vz; this.col[k] = c.r; this.col[k + 1] = c.g; this.col[k + 2] = c.b
    this.life[i] = this.max[i] = life; this.fall[i] = fall; this.twinkle[i] = twinkle; this.a[i] = 1
  }
  launch(x, z, seed, far) {
    const r = (k) => hash((seed + k * 104729) >>> 0); this.rockets.push({ x, y: 1, z, vx: (r(1) - .5) * 3, vy: 30 + r(2) * 9, vz: (r(3) - .5) * 3, t: 0, life: 1.5 + r(4) * .6, seed, far })
    this.audio.pop?.(900, 1.2, .5, .02 * far.v, 'highpass')
  }
  burst(x, y, z, seed, far) {
    const r = (k) => hash((seed + k * 15485863) >>> 0), pal = PALETTES[Math.floor(r(1) * PALETTES.length)], kind = Math.floor(r(2) * 4), n = 110 + Math.floor(r(3) * 60), sp = 13 + r(4) * 7, c0 = new THREE.Color(pal[0]), c1 = new THREE.Color(pal[1]), gold = new THREE.Color('#ffcf7a')
    // A tilted plane for rings.
    const tx = r(5) - .5, tz = r(6) - .5
    for (let i = 0; i < n; i++) {
      let dx, dy, dz
      if (kind === 1) { const an = i / n * Math.PI * 2; dx = Math.cos(an); dz = Math.sin(an); dy = dx * tx + dz * tz } else { const u = r(10 + i) * 2 - 1, an = r(400 + i) * Math.PI * 2, s = Math.sqrt(1 - u * u); dx = s * Math.cos(an); dy = u; dz = s * Math.sin(an) }
      const k = sp * (kind === 1 ? 1 : .75 + r(800 + i) * .3)
      if (kind === 2) this.spark(x, y, z, dx * k * .8, dy * k * .8, dz * k * .8, gold, 2.6 + r(900 + i) * .8, 2.2, 1)
      else this.spark(x, y, z, dx * k, dy * k, dz * k, kind === 3 && i % 2 ? c1 : c0, 1.5 + r(900 + i) * .7, 5, kind === 0 && i % 5 === 0 ? 1 : 0)
    }
    // The bang arrives a moment later from far away, and quieter.
    const a = this.audio; if (!a.c) return; const at = a.c.currentTime + Math.min(1.5, far.d / 340), v = far.v
    a.tone(52 + r(7) * 30, .7, .32 * v, at, 'sine'); a.tone(90 + r(8) * 40, .25, .12 * v, at, 'triangle')
    if (kind === 2 || kind === 0) for (let j = 0; j < 7; j++) a.tone(2400 + r(20 + j) * 2400, .03, .02 * v, at + .9 + r(30 + j) * 1.1, 'square')
  }

  // Where the fireworks go up: over the river, by the campfires. `fires` is the park's list.
  sites(fires) { return (fires || []).slice(0, 3).map(f => [f.x, f.z + 15]) }
  // Fireworks right now: the game's own midnight, or the real New Year.
  plan(now, dayT) {
    const t = (dayT % DAY) / DAY, d = new Date(now * 1000), nye = (d.getMonth() === 11 && d.getDate() === 31 && d.getHours() === 23 && d.getMinutes() >= 58) || (d.getMonth() === 0 && d.getDate() === 1 && d.getHours() === 0 && d.getMinutes() < 5)
    if (nye) return { every: .3, odds: .95 }
    if (t > .49 && t < .52) return { every: .75, odds: .7 }
    return null
  }

  update(dt, now, dayT, cam, fires, inside) {
    // Lanterns rise slowly, faster as they warm, drift and turn, flicker, and fade out high over the forest after a minute and a half.
    for (let i = this.lanterns.length - 1; i >= 0; i--) {
      const l = this.lanterns[i], g = l.g; l.t += dt; const up = Math.min(1.7, .45 + l.t * .05); g.position.y += up * dt; g.position.x += (l.vx + .35) * dt; g.position.z += l.vz * dt; g.rotation.y += l.spin * dt
      const f = .78 + Math.sin(l.t * 11 + l.ph) * .08 + Math.sin(l.t * 23 + l.ph * 2) * .05, out = l.t > 80 ? Math.max(0, 1 - (l.t - 80) / 20) : 1
      l.s.material.opacity = f * out; g.children[0].scale.setScalar(Math.max(.01, out)); if (l.t > 100) this.drop(l)
    }
    // The show: a rocket in each slot that the clock picks.
    const p = this.plan(now, dayT), sites = this.sites(fires); if (p && !this.showing && sites.length) this.onshow?.(); this.showing = !!p
    if (p && sites.length) { const slot = Math.floor(now / p.every); if (slot !== this.slot) { this.slot = slot; const r = (k) => hash((slot * 31 + k) >>> 0); if (r(1) < p.odds) { const s = sites[Math.floor(r(2) * sites.length)], x = s[0] + (r(3) - .5) * 40, z = s[1] + (r(4) - .5) * 10, d = Math.hypot(x - cam.position.x, z - cam.position.z); this.launch(x, z, (slot * 2654435761) >>> 0, { d, v: Math.max(.08, Math.min(1, 90 / Math.max(d, 1))) * (inside ? .35 : 1) }) } } }
    // Rockets climb with a short trail of sparks, then burst.
    const trail = new THREE.Color('#d9965a')
    for (let i = this.rockets.length - 1; i >= 0; i--) { const q = this.rockets[i]; q.t += dt; q.vy -= 9 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (Math.random() < .6) this.spark(q.x + (Math.random() - .5) * .3, q.y, q.z + (Math.random() - .5) * .3, (Math.random() - .5) * 1.5, -2, (Math.random() - .5) * 1.5, trail, .22, 2, 1); if (q.t > q.life) { this.burst(q.x, q.y, q.z, q.seed, { d: Math.hypot(q.x - cam.position.x, q.z - cam.position.z), v: q.far.v }); this.rockets.splice(i, 1) } }
    let live = 0
    for (let i = 0; i < N; i++) {
      if (this.life[i] <= 0) { this.a[i] = 0; continue } live++; const k = i * 3, drag = Math.max(0, 1 - dt * 1.3)
      this.life[i] -= dt; this.vel[k] *= drag; this.vel[k + 1] = this.vel[k + 1] * drag - this.fall[i] * dt; this.vel[k + 2] *= drag
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt
      const left = Math.max(0, this.life[i] / this.max[i]); this.a[i] = Math.min(1, left * 2.2) * (this.twinkle[i] && left < .5 ? (Math.random() < .5 ? 1 : .15) : 1)
    }
    this.live = live; this.sparks.visible = live > 0
    if (live) { const g = this.sparks.geometry; g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = g.attributes.a.needsUpdate = true }
  }
}
