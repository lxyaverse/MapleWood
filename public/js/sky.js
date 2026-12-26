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
  [.86, '#5f8ed0', '#d6e4ef', '#fff0dc', 2.6, '#b9c8de', '#a3a5ab', 1.25, .12, [.6, .6, .45]],
  [.94, '#6a8cc6', '#e8c9a0', '#ffd2a0', 2.9, '#b3b4c6', '#ab957f', 1.25, .18, [-.55, .5, .4]],
  [1, '#6b7596', '#e3a870', '#ffb978', 3.1, '#a9a4b8', '#b48a66', 1.25, .32, [-.9, .3, .16]],
].map(k => k.map(v => typeof v === 'string' ? C(v) : v))

// A fifteen-minute round: falling leaves with a spell of soft rain, clear skies, a cherry blossom shower, a gust of wind, light snow,
// then clear again.
export const ROUND = 900
// Star patterns to find with the telescope, as offsets in degrees round a centre at [azimuth, elevation]: the Plough, Cassiopeia,
// Orion and the Pleiades. They are drawn a little brighter than the other stars, so you can find them by eye too.
const PATTERNS = [
  ['The Plough', 'Seven bright stars in the shape of a ladle', 35, 58, [[0, 0], [0, -5], [-8, -6], [-9, -1], [-14, 0], [-19, -1], [-25, -4]]],
  ['Cassiopeia', 'Five stars in a big W', 150, 52, [[0, 0], [4, -4], [8, -1], [12, -5], [16, 0]]],
  ['Orion', 'The hunter, with three stars in a row for his belt', 250, 38, [[0, 0], [1.6, -.5], [3.2, -1], [-4, 8], [6, 7], [-3, -8], [6, -9]]],
  ['The Pleiades', 'The seven sisters: a tiny, tight cluster', 310, 62, [[0, 0], [.7, .3], [1.1, -.2], [.4, -.7], [-.5, -.4], [.9, .9], [-.2, .6]]],
]
export const SIGHTS = [], STARS = []
for (const [n, what, az, el, pts] of PATTERNS) {
  const D = Math.PI / 180, c = new THREE.Vector3(Math.cos(el * D) * Math.sin(az * D), Math.sin(el * D), Math.cos(el * D) * Math.cos(az * D)), e = new THREE.Vector3(c.z, 0, -c.x).normalize(), u = c.clone().cross(e).normalize(), mid = new THREE.Vector3()
  // Drawn at a bit over half their real size, so each fits in the telescope's eyepiece.
  const k = n === 'The Pleiades' ? 1 : .55; for (const [x, y] of pts) { const s = c.clone().addScaledVector(e, Math.tan(x * k * D)).addScaledVector(u, Math.tan(y * k * D)).normalize(); STARS.push(s); mid.add(s) } SIGHTS.push({ n, what, dir: mid.normalize() })
}
const WHITE = new THREE.Color('#f2f4f8'), AURORA = new THREE.Color('#7dffb0')
export function weatherAt(sec) {
  const t = (sec % ROUND) / ROUND, win = (a, b) => smooth(a, a + .03, t) * (1 - smooth(b - .03, b, t))
  const calm = Math.max(win(.3, .45), smooth(.88, .91, t)), bloom = win(.45, .6), storm = sec < ROUND ? 0 : win(.6, .72), snow = win(.72, .88), rain = win(.08, .26), bow = smooth(.245, .26, t) * (1 - smooth(.29, .31, t))
  const fall = lerp(lerp(lerp(lerp(.75, .04, calm), 1.15, bloom), 2.4, storm), 1.3, snow) * (1 - rain * .7)
  return { fall, storm, calm, bloom, snow, rain, bow, name: storm > .4 ? 'Gusty wind' : snow > .5 ? 'Light snow' : bloom > .5 ? 'Cherry blossom shower' : calm > .5 ? 'Clear skies' : rain > .5 ? 'Soft rain' : 'Falling leaves', soon: sec >= ROUND && t > .52 && t < .6 ? Math.ceil((.6 - t) * ROUND) : 0 }
}

export class Sky {
  constructor(scene, quality) {
    this.scene = scene; this.fog = scene.fog = new THREE.FogExp2('#fff', .003)
    this.sun = new THREE.DirectionalLight('#fff', 2); this.sun.castShadow = quality > 0; const s = this.sun.shadow; s.mapSize.set(quality > 1 ? 2048 : 1024, quality > 1 ? 2048 : 1024); Object.assign(s.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 620 }); s.bias = -.0006; s.normalBias = .35
    this.fill = new THREE.HemisphereLight('#fff', '#888', 1); scene.add(this.sun, this.sun.target, this.fill)
    this.u = { stars: { value: STARS }, top: { value: C('#000') }, low: { value: C('#000') }, sunC: { value: C('#000') }, dir: { value: new THREE.Vector3() }, storm: { value: 0 }, bow: { value: 0 }, aur: { value: 0 }, shoot: { value: new THREE.Vector4(0, 0, 1, -99) }, night: U.uNight, time: U.uTime, tNoise: U.tNoise }
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 top, low, sunC, dir; uniform vec4 shoot; uniform float storm, bow, night, time; uniform sampler2D tNoise; uniform vec3 stars[26]; uniform float aur;
        void main(){ vec3 v = normalize(d); float y = max(v.y, 0.); vec3 c = mix(low, top, pow(smoothstep(0., .75, y), .62));
          float s = max(dot(v, normalize(dir)), 0.); vec3 sd = normalize(dir), st = normalize(cross(sd, vec3(0., 1., 0.)) + vec3(1e-4)), sb = cross(st, sd); vec2 sq = abs(vec2(dot(v, st), dot(v, sb))); float disk = step(max(sq.x, sq.y), .045) * step(0., dot(v, sd)); c += sunC * (pow(s, 7.) * .28 + disk * 1.3) * (1. - night * .75);
          // By night the same square is a blocky moon with a few darker patches.
          vec2 mp = floor(vec2(dot(v, st), dot(v, sb)) * 100.); c = mix(c, vec3(.9, .91, .88) - step(.76, fract(sin(dot(mp, vec2(12.9, 78.2))) * 43758.5)) * .1, disk * smoothstep(.75, 1., night));
          vec2 p = floor(v.xz / (v.y + .22) * 7. + vec2(time * .02, 0.)) / 7.; float cl = textureLod(tNoise, p * .11, 0.).r * .65 + textureLod(tNoise, p * .31, 0.).g * .35;
          c = mix(c, mix(mix(low, sunC, .18) * 1.12 + .04, vec3(.97, .96, .94), .4 * (1. - night)), step(.56, cl) * smoothstep(.02, .3, y) * .7);
          float ph = (time - shoot.w) / 1.3; if (ph > 0. && ph < 1.) { vec2 a = vec2(atan(v.z, v.x), asin(clamp(v.y, -1., 1.))), dr = normalize(vec2(shoot.z, -.55)), ab = dr * .15, q = a - shoot.xy - dr * ph * .5 + ab; q.x = mod(q.x + 3.14159, 6.28318) - 3.14159; float ca = cos(a.y); q.x *= ca; ab.x *= ca; float tt = clamp(dot(q, ab) / dot(ab, ab), 0., 1.);
            c += vec3(1., .94, .82) * smoothstep(.003, .0, length(q - ab * tt)) * tt * tt * sin(ph * 3.14159) * 2. * smoothstep(.6, .9, night) * (1. - step(.56, cl) * .55); }
          c += step(.9975, fract(sin(dot(floor(v.xz / (v.y + .4) * 190.), vec2(12.9, 78.2))) * 43758.5)) * smoothstep(.8, 1., night) * smoothstep(.5, .35, cl) * y;
          float sn = smoothstep(.75, 1., night) * smoothstep(.5, .35, cl); if (sn > .01) for (int i = 0; i < 26; i++) { float dd = distance(v, stars[i]); c += vec3(1., .96, .88) * (smoothstep(.0042, .0028, dd) + smoothstep(.009, 0., dd) * .06) * sn; }
          // On clear nights, the northern lights: green curtains with pink tops, in blocky rays, waving slowly over the north of the sky.
          if (aur > .01 && v.y > 0.) { float az = floor(atan(v.x, v.z) * 140.) / 140., el = floor(asin(v.y) * 110.) / 110., base = .17 + .06 * sin(az * 3. + time * .035) + .035 * sin(az * 7.3 - time * .06), h = el - base;
            float band = smoothstep(-.02, .01, h) * (1. - smoothstep(0., .34 + .08 * sin(az * 5. + time * .05), h)), ray = .5 + .5 * sin(az * 53. + time * .22 + sin(az * 9. + time * .08) * 5.), north = smoothstep(-.25, .65, cos(az - .6)), pulse = .55 + .45 * sin(az * 2.1 - time * .07);
            vec3 ac = mix(vec3(.12, 1., .48), vec3(.9, .32, .85), smoothstep(.06, .3, h)); c += ac * band * (.35 + ray * .65) * north * pulse * aur * .55 * (1. - step(.56, cl) * .85); }
          // After the rain, a rainbow away from the sun, in blocky bands: red outside, violet inside. Drawn as if the sun were low, so it always arcs high.
          if (bow > .01) { vec3 ah = normalize(vec3(-dir.x, 0., -dir.z) + vec3(1e-4, 0., 0.)), ap = normalize(ah * .966 - vec3(0., .259, 0.)); float an = degrees(acos(clamp(dot(v, ap), -1., 1.))), rq = (an - 40.2) / 2.6;
            if (rq > 0. && rq < 1.) { float hb = (1. - (floor(rq * 6.) + .5) / 6.) * .8; vec3 rb = clamp(abs(mod(hb * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); c += rb * sin(rq * 3.14159) * bow * (1. - smoothstep(.3, .6, night)) * smoothstep(0., .1, y) * .42; } }
          gl_FragColor = vec4(mix(c, low, storm * .8), 1.);
#include <tonemapping_fragment>
          #include <colorspace_fragment> }` })); this.dome.material.userData.first = 9; this.dome.frustumCulled = false; scene.add(this.dome)
    this.flakes(quality); this.drops(quality)
  }
  // Rain: thin streaks that fall fast, a little on the slant, only in a box around the camera.
  drops(q) {
    const n = [1600, 3200, 6400][q], p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n * 3; i++) p[i] = Math.random(); for (let i = 0; i < n; i++) s[i] = Math.random()
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1))
    this.ru = { off: { value: new THREE.Vector3() }, px: { value: 600 }, col: { value: C('#fff') } }
    this.rain = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.ru,
      vertexShader: `attribute float s; uniform vec3 off; uniform float px; varying float a; const vec3 B = vec3(34., 22., 34.);
        void main(){ vec3 p = position * B + off * (.85 + s * .3); p = mod(p - cameraPosition, B) - B * .5; vec4 m = viewMatrix * vec4(p + cameraPosition, 1.); gl_Position = projectionMatrix * m; float z = -m.z;
          gl_PointSize = min(.55 * px / max(z, .3), 46.); a = smoothstep(.6, 2., z) * (1. - smoothstep(12., 17., length(p))) * (.45 + s * .4); if (a < .01) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: `uniform vec3 col; varying float a; void main(){ vec2 q = gl_PointCoord - .5; float x = abs(q.x + q.y * .12); if (x > .022) discard; gl_FragColor = vec4(col, a * .42 * (1. - x / .022 * .5)); }` }))
    this.rain.frustumCulled = false; this.rain.renderOrder = 5; this.rain.visible = false; this.scene.add(this.rain); this.rainAmt = 0
  }
  flakes(q) {
    const n = [2600, 6000, 13000][q], p = new Float32Array(n * 3), s = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p[i * 3] = Math.random(); p[i * 3 + 1] = Math.random(); p[i * 3 + 2] = Math.random(); s[i * 2] = Math.random(); s[i * 2 + 1] = i / n }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 2))
    this.fu = { off: { value: new THREE.Vector3() }, amt: { value: .5 }, col: { value: C('#fff') }, px: { value: 600 }, storm: this.u.storm, time: U.uTime, inside: { value: 0 }, snowy: { value: 0 }, bloom: { value: 0 } }
    this.snow = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.fu,
      vertexShader: `attribute vec2 s; uniform vec3 off; uniform float amt, px, time, storm, inside, snowy; varying float a, lc, rr; const vec3 B = vec3(52., 30., 52.);
        void main(){ vec3 p = position * B + off * (.75 + s.x * .5); p.x += sin(time * (.5 + s.x) + s.y * 60.) * 1.4; p.z += cos(time * (.4 + s.x) + s.y * 90.) * 1.4; lc = fract(s.y * 7.31); rr = fract(s.y * 13.73);
          p = mod(p - cameraPosition, B) - B * .5; vec4 m = viewMatrix * vec4(p + cameraPosition, 1.); gl_Position = projectionMatrix * m; float z = -m.z;
          gl_PointSize = min((.13 + s.x * .1) * (1. + storm * .3) * (rr < snowy * .9 ? 1.9 : 1.) * px / max(z, .3), 40.); a = step(s.y, amt) * step(inside, z) * smoothstep(.4, 1.6, z) * (1. - smoothstep(18., 26., length(p))) * (.5 + s.x * .5);
          if (a < .01) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: `uniform vec3 col; uniform float time, snowy, bloom; varying float a, lc, rr;
        void main(){ if (a < .01) discard; vec2 q = gl_PointCoord - .5; float an = time * (.8 + lc * 2.2) + lc * 40.; q = mat2(cos(an), -sin(an), sin(an), cos(an)) * q; vec3 c; float k = 1.;
          if (rr < snowy * .9) { float r = length(q); if (r > .47) discard; float sa = mod(atan(q.y, q.x) + .5236, 1.0472) - .5236; vec2 f = vec2(cos(sa), abs(sin(sa))) * r, d = f - vec2(.2 + lc * .08, 0.);
            float along = dot(d, vec2(.5, .866)), side = abs(d.x * .866 - d.y * .5); if (!(r < .07 || (f.y < .032 && f.x < .45) || (side < .028 && along > 0. && along < .12))) discard; c = vec3(.93, .96, 1.); k = .95; }
          else if (lc > .7 - bloom * .45) { vec2 e = q / vec2(.36, .2); if (dot(e, e) > 1.) discard; c = lc > .9 ? vec3(.99, .8, .87) : rr > .5 ? vec3(.96, .58, .72) : vec3(.93, .45, .62); }
          else { vec2 v = abs(q); if (v.x + v.y * .75 > .4 || (v.y > .3 && v.x > .05) || (q.y < -.2 && v.x > .04 && v.x + v.y > .33)) discard; c = lc < .22 ? vec3(.96, .62, .1) : lc < .4 ? vec3(.9, .36, .06) : lc < .52 ? vec3(.74, .14, .06) : lc < .62 ? vec3(.55, .27, .09) : vec3(.98, .76, .2); }
          gl_FragColor = vec4(c * (.78 + col * .22), a * k);
#include <colorspace_fragment>
        }` })); this.snow.frustumCulled = false; this.snow.renderOrder = 5; this.scene.add(this.snow)
  }
  update(dt, sec, cam, focus, height, weather) {
    const t = (sec % DAY) / DAY; let i = 0; while (KEYS[i + 1][0] < t) i++; const a = KEYS[i], b = KEYS[i + 1], k = smooth(a[0], b[0], t), w = this.weather = weather || weatherAt(sec), u = this.u
    const mix = (o, n) => o.copy(a[n]).lerp(b[n], k)
    mix(u.top.value, 1); mix(u.low.value, 2); mix(u.sunC.value, 3); const night = U.uNight.value = lerp(a[8], b[8], k), rain = U.uRain.value = w.rain || 0, grey = Math.max(w.storm, rain * .6); u.storm.value = grey; u.bow.value = w.bow || 0; const aur = u.aur.value = smooth(.62, .92, night) * (1 - grey) * (1 - (w.snow || 0) * .7); if (aur > .5 && !this.aurOn) this.onaurora?.(); this.aurOn = aur > .5 ? true : aur < .2 ? false : this.aurOn
    u.top.value.lerp(u.low.value, grey * .7); u.dir.value.set(...a[9].map((v, n) => lerp(v, b[9][n], k))).normalize()
    this.sun.color.copy(u.sunC.value); this.sun.intensity = lerp(a[4], b[4], k) * (1 - grey * .7); mix(this.fill.color, 5); this.fill.color.lerp(AURORA, aur * .14); mix(this.fill.groundColor, 6); this.fill.intensity = lerp(a[7], b[7], k) * 1.35
    this.fog.color.copy(u.low.value).lerp(u.top.value, .12); this.fog.density = (lerp(.0026, .0195, w.storm) + (w.fall > .5 ? .0007 : 0)) * (1 - (w.calm || 0) * .45) + (w.snow || 0) * .002 + rain * .0035; if (w.snow) this.fog.color.lerp(WHITE, w.snow * .3); this.fu.snowy.value = w.snow || 0; this.fu.bloom.value = w.bloom || 0; U.uSky.value.copy(u.low.value).lerp(u.top.value, .45)
    const g = 6; focus = { x: Math.round(focus.x / g) * g, z: Math.round(focus.z / g) * g }; this.sun.target.position.set(focus.x, 0, focus.z); this.sun.position.copy(u.dir.value); this.sun.position.y = Math.max(.24, this.sun.position.y); this.sun.position.normalize().multiplyScalar(330).add(this.sun.target.position)
    this.dome.position.copy(cam.position); const wind = lerp(.9, 11, w.storm); this.fu.off.value.x += wind * dt; this.fu.off.value.z += wind * .35 * dt; this.fu.off.value.y -= lerp(lerp(1.5, 4.5, w.storm), 1.1, w.snow || 0) * dt
    this.fu.amt.value += (clamp(w.fall * .5, .06, 1) - this.fu.amt.value) * Math.min(1, dt); this.snow.geometry.setDrawRange(0, Math.ceil(this.snow.geometry.attributes.position.count * this.fu.amt.value)); this.fu.px.value = height
    // Now and then on a clear night, a shooting star a little above where you are looking.
    const now = U.uTime.value; if (night > .85 && w.storm < .2 && !w.snow) { if (!this.shootAt || this.shootAt - now > 120) this.shootAt = now + 15 + Math.random() * 25; else if (now > this.shootAt) { this.shootAt = now + 30 + Math.random() * 60; const f = cam.getWorldDirection(this.dirV ||= new THREE.Vector3()); this.u.shoot.value.set(Math.atan2(f.z, f.x) + (Math.random() - .5) * .8, clamp(Math.asin(f.y) + .28 + Math.random() * .12, .2, 1.1), Math.random() < .5 ? 1 : -1, now); this.onshoot?.() } } else this.shootAt = 0
    this.fu.col.value.set('#fff').lerp(this.fog.color, .2).multiplyScalar(lerp(1, .8, night)); this.night = night
    // The rain comes and goes over half a minute, and falls straight down through the box around you.
    // The ground gets wet over a minute of rain and dries over about three.
    this.wet = (this.wet || 0) + ((rain > .3 ? 1 : 0) - (this.wet || 0)) * Math.min(1, dt / (rain > .3 ? 45 : 170)); U.uWet.value = this.wet; this.frost = (this.frost || 0) + (((w.snow || 0) > .4 ? 1 : 0) - (this.frost || 0)) * Math.min(1, dt / ((w.snow || 0) > .4 ? 40 : 150)); U.uFrost.value = this.frost
    this.rainAmt += (rain - this.rainAmt) * Math.min(1, dt * .5); this.rain.visible = this.rainAmt > .02; if (this.rain.visible) { const r = this.rain.geometry; r.setDrawRange(0, Math.ceil(r.attributes.position.count * this.rainAmt)); this.ru.off.value.y -= 15 * dt; this.ru.off.value.x -= 1.6 * dt; this.ru.px.value = height; this.ru.col.value.set('#c9d3df').lerp(this.fog.color, .3).multiplyScalar(lerp(1, .55, night)) }
  }
}
