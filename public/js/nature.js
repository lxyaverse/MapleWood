// Small life in the forest: fireflies after dusk, and how close the river is (for its sound).
import * as THREE from 'three'

const N = 110, R = 26
export class Nature {
  constructor(scene, areas = []) {
    this.scene = scene
    const seed = new Float32Array(N * 4); for (let i = 0; i < seed.length; i++) seed[i] = Math.random()
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4))
    this.u = { center: { value: new THREE.Vector3() }, time: { value: 0 }, glow: { value: 0 }, px: { value: 600 } }
    this.flies = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 seed; uniform vec3 center; uniform float time, px; varying float a;
        void main(){ vec2 drift = vec2(sin(time * .11 + seed.w * 6.3), cos(time * .09 + seed.x * 6.3)) * .04;
          vec2 xz = center.xz + (fract(seed.xy - center.xz / ${(R * 2).toFixed(1)} + drift) - .5) * ${(R * 2).toFixed(1)};
          float y = .35 + seed.z * 2.1 + sin(time * (.6 + seed.w) + seed.x * 9.) * .35;
          vec4 mv = modelViewMatrix * vec4(xz.x, y, xz.y, 1.); gl_Position = projectionMatrix * mv;
          float blink = .3 + .7 * smoothstep(.2, 1., sin(time * (1.1 + seed.y * 1.5) + seed.w * 40.)); a = blink * smoothstep(${R.toFixed(1)}, ${(R * .55).toFixed(1)}, length(xz - center.xz)) * step(seed.z, 1.5);
          gl_PointSize = clamp(px * .24 / -mv.z, 6., 34.); }`,
      fragmentShader: `uniform float glow; varying float a; void main(){ float d = length(gl_PointCoord - .5), halo = pow(smoothstep(.5, 0., d), 2.2) * .55, core = smoothstep(.12, .03, d); gl_FragColor = vec4(mix(vec3(.75, 1., .35), vec3(1., 1., .85), core) * 1.6, min(1., halo + core) * a * glow); }`,
    }))
    this.flies.frustumCulled = false; this.flies.visible = false; scene.add(this.flies)
    // The river as points along its banks, so the brook can be heard as you walk near it.
    this.bank = []; for (const ar of areas) if (ar.k === 'water') { const P = ar.p, L = P.length; for (let i = 0; i < L; i += 2) { const ax = P[i], az = P[i + 1], bx = P[(i + 2) % L], bz = P[(i + 3) % L], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 5)); for (let j = 0; j < n; j++) this.bank.push(ax + (bx - ax) * j / n, az + (bz - az) * j / n) } }
    this.near = 0; this.checkAt = 0; this.fireNear = 0; this.fires = []; this.freed = []
  }
  // Where firefly i is just now, by the same sums as the shader, into out [x, y, z].
  fly(i, out) {
    const S = this.flies.geometry.attributes.seed.array, sx = S[i * 4], sy = S[i * 4 + 1], sz = S[i * 4 + 2], sw = S[i * 4 + 3], t = this.u.time.value, c = this.u.center.value, W = R * 2, fr = (v) => v - Math.floor(v)
    out[0] = c.x + (fr(sx - c.x / W + Math.sin(t * .11 + sw * 6.3) * .04) - .5) * W; out[2] = c.z + (fr(sy - c.z / W + Math.cos(t * .09 + sx * 6.3) * .04) - .5) * W; out[1] = .35 + sz * 2.1 + Math.sin(t * (.6 + sw) + sx * 9) * .35; return out
  }
  // The nearest firefly to (x, y, z) within r m, while they are out, or -1.
  nearFly(x, y, z, r) {
    if (!this.flies.visible || this.u.glow.value < .3) return -1; const S = this.flies.geometry.attributes.seed.array, p = [0, 0, 0]; let best = -1, d = r
    for (let i = 0; i < N; i++) { if (S[i * 4 + 2] > 1.5) continue; this.fly(i, p); const e = Math.hypot(p[0] - x, p[1] - y, p[2] - z); if (e < d) { d = e; best = i } } return best
  }
  // Into the jar: this one goes dark, and a minute later another comes out.
  take(i) { const A = this.flies.geometry.attributes.seed, z = A.array[i * 4 + 2]; A.array[i * 4 + 2] = 9; A.needsUpdate = true; setTimeout(() => { A.array[i * 4 + 2] = z; A.needsUpdate = true }, 60000) }
  // Out of the jar: n little lights drift up and away, blinking, then fade.
  release(x, y, z, n) {
    if (!this.freeMat) { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(240,255,170,1)'); r.addColorStop(.3, 'rgba(200,245,90,.55)'); r.addColorStop(1, 'rgba(160,230,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); this.freeTex = new THREE.CanvasTexture(c) }
    for (let k = 0; k < Math.min(12, n); k++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.freeTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.set(x, y, z); m.scale.setScalar(.32); this.scene.add(m); this.freed.push({ m, t: 0, a: Math.random() * 6.3, s: .5 + Math.random() * .6, k: Math.random() * 9, x, y, z }) }
  }
  // Flickering flames and rising embers for each campfire.
  addFires(list) {
    this.fires = list; if (!list.length) return
    const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, .42, .08) }), core = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.05, .28) })
    this.flames = []
    for (const f of list) { const g = new THREE.Group(); g.position.set(f.x, .14, f.z); for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(geo, i < 4 ? hot : core), t = i / 7 * Math.PI * 2, r = i < 4 ? .2 : .07; m.position.set(Math.cos(t) * r, 0, Math.sin(t) * r); m.userData = { s: i < 4 ? .3 : .2, h: i < 4 ? .7 : .95, k: Math.random() * 10 }; g.add(m) } this.scene.add(g); this.flames.push(g) }
    const E = 26, n = list.length * E, pos = new Float32Array(n * 3), seed = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const f = list[i / E | 0]; pos.set([f.x, .3, f.z], i * 3); for (let j = 0; j < 4; j++) seed[i * 4 + j] = Math.random() }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4))
    this.embers = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { time: this.u.time, px: this.u.px }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 seed; uniform float time, px; varying float a; void main(){ float t = fract(time * (.22 + seed.x * .25) + seed.y); vec3 p = position + vec3((seed.z - .5) * .5 + sin(time * 2. + seed.w * 9.) * .25 * t, t * 3.2, (seed.w - .5) * .5 + cos(time * 1.7 + seed.z * 9.) * .25 * t);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; a = (1. - t) * smoothstep(0., .08, t); gl_PointSize = clamp(px * .05 / -mv.z, 1.5, 6.); }`,
      fragmentShader: `varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(1.6, .75, .25), smoothstep(.5, .1, d) * a); }` }))
    this.embers.frustumCulled = false; this.scene.add(this.embers)
  }
  update(dt, t, at, night, w, px) {
    for (const f of [...this.freed]) { f.t += dt; const u = f.t / 5, r = f.t * f.s; f.m.position.set(f.x + Math.cos(f.a + f.t * .8) * r, f.y + f.t * .55 + Math.sin(f.t * 2 + f.k) * .15, f.z + Math.sin(f.a + f.t * .8) * r); f.m.material.opacity = (1 - u) * (.55 + .45 * Math.sin(f.t * 5 + f.k)); if (u >= 1) { this.scene.remove(f.m); f.m.material.dispose(); this.freed.splice(this.freed.indexOf(f), 1) } }
    const glow = Math.max(0, night - .45) / .55 * (1 - w.storm) * (1 - (w.snow || 0) * .7) * (1 - (w.rain || 0) * .8)
    this.u.glow.value += (glow - this.u.glow.value) * Math.min(1, dt * .8); this.flies.visible = this.u.glow.value > .02
    this.u.time.value = t; this.u.center.value.set(at.x, 0, at.z); this.u.px.value = px
    if (this.flames) { let near = 0; for (let i = 0; i < this.fires.length; i++) { const f = this.fires[i], d = Math.hypot(f.x - at.x, f.z - at.z), g = this.flames[i]; near = Math.max(near, 1 - d / 12); g.visible = d < 160; if (!g.visible) continue
      for (const m of g.children) { const u = m.userData, k = u.k + t * 7, w = u.s * (.8 + .25 * Math.sin(k * 1.3)); m.scale.set(w, u.h * (.75 + .3 * Math.sin(k) + .15 * Math.sin(k * 2.7)), w); m.rotation.y = t * .6 + u.k } }
      this.fireNear = Math.max(0, near) }
    if (t > this.checkAt) { this.checkAt = t + .5; let d = 1e9; const B = this.bank; for (let i = 0; i < B.length; i += 2) { const q = (B[i] - at.x) ** 2 + (B[i + 1] - at.z) ** 2; if (q < d) d = q } this.near = Math.max(0, 1 - Math.sqrt(d) / 45) }
  }
}
