// Time of day, weather, and the leaves in the air.
import * as THREE from 'three'
import { DAY, clamp, lerp, smooth } from './config.js'
import { U } from './materials.js'

const C = (h) => new THREE.Color(h)
// t, zenith, horizon, sun colour, sun power, sky fill, ground fill, fill power, night, sun direction
const KEYS = [
  [0, '#6b7596', '#e3a870', '#ffb978', 3.1, '#a9a4b8', '#b48a66', 1.25, .32, [-.9, .3, .16]],
  [.13, '#4a527a', '#c97f5c', '#ff9a62', 1.9, '#7f83aa', '#8a6a5c', 1.0, .62, [-.95, .16, .14]],
  [.24, '#1f2a4c', '#5b5670', '#a5a2cf', .7, '#5a678f', '#3f3f50', .85, .92, [-.6, .5, .4]],
  [.34, '#0b1124', '#2a3149', '#9db4e8', .62, '#42506f', '#2b3040', .8, 1, [-.4, .7, .5]],
  [.66, '#0b1124', '#2a3149', '#9db4e8', .62, '#42506f', '#2b3040', .8, 1, [.4, .7, .5]],
  [.76, '#4b5a86', '#d99f98', '#ffb7a0', 1.5, '#8a93b8', '#7d6d74', 1.0, .6, [.92, .2, .2]],
  [.86, '#7f9cc4', '#dfe3e8', '#fff0dc', 2.6, '#b9c8de', '#a3a5ab', 1.25, .12, [.6, .6, .45]],
  [.94, '#7f8fb2', '#e4c39c', '#ffd2a0', 2.9, '#b3b4c6', '#ab957f', 1.25, .18, [-.55, .5, .4]],
  [1, '#6b7596', '#e3a870', '#ffb978', 3.1, '#a9a4b8', '#b48a66', 1.25, .32, [-.9, .3, .16]],
].map(k => k.map(v => typeof v === 'string' ? C(v) : v))

export function weatherAt(sec) {
  const t = (sec % 420) / 420, storm = sec < 420 ? 0 : smooth(.62, .7, t) * (1 - smooth(.9, .97, t)), calm = smooth(.36, .42, t) * (1 - smooth(.55, .62, t))
  return { fall: lerp(lerp(.75, .12, calm), 2.4, storm), storm, name: storm > .4 ? 'Gusty wind' : calm > .5 ? 'Still air' : 'Falling leaves', soon: sec % 420 > 230 && t < .64 && (sec > 420) ? Math.ceil(.64 * 420 - sec % 420) : 0 }
}

export class Sky {
  constructor(scene, quality) {
    this.scene = scene; this.fog = scene.fog = new THREE.FogExp2('#fff', .003)
    this.sun = new THREE.DirectionalLight('#fff', 2); this.sun.castShadow = quality > 0; const s = this.sun.shadow; s.mapSize.set(quality > 1 ? 2048 : 1024, quality > 1 ? 2048 : 1024); Object.assign(s.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 620 }); s.bias = -.0006; s.normalBias = .35
    this.fill = new THREE.HemisphereLight('#fff', '#888', 1); scene.add(this.sun, this.sun.target, this.fill)
    this.u = { top: { value: C('#000') }, low: { value: C('#000') }, sunC: { value: C('#000') }, dir: { value: new THREE.Vector3() }, storm: { value: 0 }, night: U.uNight, time: U.uTime, tNoise: U.tNoise }
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 top, low, sunC, dir; uniform float storm, night, time; uniform sampler2D tNoise;
        void main(){ vec3 v = normalize(d); float y = max(v.y, 0.); vec3 c = mix(low, top, pow(smoothstep(0., .75, y), .62));
          float s = max(dot(v, normalize(dir)), 0.); vec3 sd = normalize(dir), st = normalize(cross(sd, vec3(0., 1., 0.)) + vec3(1e-4)), sb = cross(st, sd); vec2 sq = abs(vec2(dot(v, st), dot(v, sb))); c += sunC * (pow(s, 7.) * .28 + step(max(sq.x, sq.y), .045) * step(0., dot(v, sd)) * 1.3) * (1. - night * .75);
          vec2 p = floor(v.xz / (v.y + .22) * 7. + vec2(time * .02, 0.)) / 7.; float cl = textureLod(tNoise, p * .11, 0.).r * .65 + textureLod(tNoise, p * .31, 0.).g * .35;
          c = mix(c, mix(low, sunC, .18) * 1.12 + .04, step(.56, cl) * smoothstep(.02, .3, y) * .7);
          c += step(.9975, fract(sin(dot(floor(v.xz / (v.y + .4) * 190.), vec2(12.9, 78.2))) * 43758.5)) * smoothstep(.8, 1., night) * smoothstep(.5, .35, cl) * y;
          gl_FragColor = vec4(mix(c, low, storm * .8), 1.);
#include <tonemapping_fragment>
          #include <colorspace_fragment> }` })); this.dome.material.userData.first = 9; this.dome.frustumCulled = false; scene.add(this.dome)
    this.flakes(quality)
  }
  flakes(q) {
    const n = [2600, 6000, 13000][q], p = new Float32Array(n * 3), s = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p[i * 3] = Math.random(); p[i * 3 + 1] = Math.random(); p[i * 3 + 2] = Math.random(); s[i * 2] = Math.random(); s[i * 2 + 1] = i / n }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 2))
    this.fu = { off: { value: new THREE.Vector3() }, amt: { value: .5 }, col: { value: C('#fff') }, px: { value: 600 }, storm: this.u.storm, time: U.uTime, inside: { value: 0 } }
    this.snow = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.fu,
      vertexShader: `attribute vec2 s; uniform vec3 off; uniform float amt, px, time, storm, inside; varying float a, lc; const vec3 B = vec3(52., 30., 52.);
        void main(){ vec3 p = position * B + off * (.75 + s.x * .5); p.x += sin(time * (.5 + s.x) + s.y * 60.) * 1.4; p.z += cos(time * (.4 + s.x) + s.y * 90.) * 1.4; lc = fract(s.y * 7.31);
          p = mod(p - cameraPosition, B) - B * .5; vec4 m = viewMatrix * vec4(p + cameraPosition, 1.); gl_Position = projectionMatrix * m; float z = -m.z;
          gl_PointSize = min((.07 + s.x * .07) * (1. + storm * .5) * px / max(z, .3), 18.); a = step(s.y, amt) * step(inside, z) * smoothstep(.4, 1.6, z) * (1. - smoothstep(18., 26., length(p))) * (.5 + s.x * .5);
          if (a < .01) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: `uniform vec3 col; varying float a, lc; void main(){ vec2 q = abs(gl_PointCoord - .5); if (a < .01 || max(q.x, q.y) > .36 || q.x + q.y > .55) discard; vec3 c = lc < .28 ? vec3(.95, .65, .15) : lc < .46 ? vec3(.88, .4, .1) : lc < .58 ? vec3(.6, .3, .1) : lc < .68 ? vec3(.7, .16, .08) : lc < .88 ? vec3(.97, .66, .78) : vec3(1., .88, .93); gl_FragColor = vec4(c * (.55 + col * .45), a);
#include <colorspace_fragment>
        }` })); this.snow.frustumCulled = false; this.snow.renderOrder = 5; this.scene.add(this.snow)
  }
  update(dt, sec, cam, focus, height, weather) {
    const t = (sec % DAY) / DAY; let i = 0; while (KEYS[i + 1][0] < t) i++; const a = KEYS[i], b = KEYS[i + 1], k = smooth(a[0], b[0], t), w = this.weather = weather || weatherAt(sec), u = this.u
    const mix = (o, n) => o.copy(a[n]).lerp(b[n], k)
    mix(u.top.value, 1); mix(u.low.value, 2); mix(u.sunC.value, 3); const night = U.uNight.value = lerp(a[8], b[8], k); u.storm.value = w.storm
    u.top.value.lerp(u.low.value, w.storm * .7); u.dir.value.set(...a[9].map((v, n) => lerp(v, b[9][n], k))).normalize()
    this.sun.color.copy(u.sunC.value); this.sun.intensity = lerp(a[4], b[4], k) * (1 - w.storm * .7); mix(this.fill.color, 5); mix(this.fill.groundColor, 6); this.fill.intensity = lerp(a[7], b[7], k) * 1.35
    this.fog.color.copy(u.low.value).lerp(u.top.value, .12); this.fog.density = lerp(.0026, .0195, w.storm) + (w.fall > .5 ? .0007 : 0); U.uSky.value.copy(u.low.value).lerp(u.top.value, .45)
    const g = 6; focus = { x: Math.round(focus.x / g) * g, z: Math.round(focus.z / g) * g }; this.sun.target.position.set(focus.x, 0, focus.z); this.sun.position.copy(u.dir.value); this.sun.position.y = Math.max(.24, this.sun.position.y); this.sun.position.normalize().multiplyScalar(330).add(this.sun.target.position)
    this.dome.position.copy(cam.position); const wind = lerp(.9, 11, w.storm); this.fu.off.value.x += wind * dt; this.fu.off.value.z += wind * .35 * dt; this.fu.off.value.y -= lerp(1.5, 4.5, w.storm) * dt
    this.fu.amt.value += (clamp(w.fall * .5, .06, 1) - this.fu.amt.value) * Math.min(1, dt); this.snow.geometry.setDrawRange(0, Math.ceil(this.snow.geometry.attributes.position.count * this.fu.amt.value)); this.fu.px.value = height; this.fu.col.value.set('#fff').lerp(this.fog.color, .2).multiplyScalar(lerp(1, .8, night)); this.night = night
  }
}
