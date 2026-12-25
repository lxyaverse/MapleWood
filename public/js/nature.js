// Small life in the forest: fireflies after dusk, and how close the river is (for its sound).
import * as THREE from 'three'

const N = 110, R = 26
export class Nature {
  constructor(scene, areas = []) {
    const seed = new Float32Array(N * 4); for (let i = 0; i < seed.length; i++) seed[i] = Math.random()
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4))
    this.u = { center: { value: new THREE.Vector3() }, time: { value: 0 }, glow: { value: 0 }, px: { value: 600 } }
    this.flies = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 seed; uniform vec3 center; uniform float time, px; varying float a;
        void main(){ vec2 drift = vec2(sin(time * .11 + seed.w * 6.3), cos(time * .09 + seed.x * 6.3)) * .04;
          vec2 xz = center.xz + (fract(seed.xy - center.xz / ${(R * 2).toFixed(1)} + drift) - .5) * ${(R * 2).toFixed(1)};
          float y = .35 + seed.z * 2.1 + sin(time * (.6 + seed.w) + seed.x * 9.) * .35;
          vec4 mv = modelViewMatrix * vec4(xz.x, y, xz.y, 1.); gl_Position = projectionMatrix * mv;
          float blink = .3 + .7 * smoothstep(.2, 1., sin(time * (1.1 + seed.y * 1.5) + seed.w * 40.)); a = blink * smoothstep(${R.toFixed(1)}, ${(R * .55).toFixed(1)}, length(xz - center.xz));
          gl_PointSize = clamp(px * .24 / -mv.z, 6., 34.); }`,
      fragmentShader: `uniform float glow; varying float a; void main(){ float d = length(gl_PointCoord - .5), halo = pow(smoothstep(.5, 0., d), 2.2) * .55, core = smoothstep(.12, .03, d); gl_FragColor = vec4(mix(vec3(.75, 1., .35), vec3(1., 1., .85), core) * 1.6, min(1., halo + core) * a * glow); }`,
    }))
    this.flies.frustumCulled = false; this.flies.visible = false; scene.add(this.flies)
    // The river as points along its banks, so the brook can be heard as you walk near it.
    this.bank = []; for (const ar of areas) if (ar.k === 'water') { const P = ar.p, L = P.length; for (let i = 0; i < L; i += 2) { const ax = P[i], az = P[i + 1], bx = P[(i + 2) % L], bz = P[(i + 3) % L], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 5)); for (let j = 0; j < n; j++) this.bank.push(ax + (bx - ax) * j / n, az + (bz - az) * j / n) } }
    this.near = 0; this.checkAt = 0
  }
  update(dt, t, at, night, w, px) {
    const glow = Math.max(0, night - .45) / .55 * (1 - w.storm) * (1 - (w.snow || 0) * .7)
    this.u.glow.value += (glow - this.u.glow.value) * Math.min(1, dt * .8); this.flies.visible = this.u.glow.value > .02
    this.u.time.value = t; this.u.center.value.set(at.x, 0, at.z); this.u.px.value = px
    if (t > this.checkAt) { this.checkAt = t + .5; let d = 1e9; const B = this.bank; for (let i = 0; i < B.length; i += 2) { const q = (B[i] - at.x) ** 2 + (B[i + 1] - at.z) ** 2; if (q < d) d = q } this.near = Math.max(0, 1 - Math.sqrt(d) / 45) }
  }
}
