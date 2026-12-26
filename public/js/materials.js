// Shared shader pieces: city light that pools on streets and walls, and snow that settles on anything facing up.
import * as THREE from 'three'
import { HALF, MAP, N, UNIT } from './config.js'

export const U = { tSnow: { value: null }, tMask: { value: null }, tLight: { value: null }, tNoise: { value: null }, uNight: { value: 0 }, uTime: { value: 0 }, uSky: { value: new THREE.Color() }, uFlurry: { value: 0 }, uRain: { value: 0 }, uWet: { value: 0 }, uFrost: { value: 0 } }

export const LIB = /* glsl */`
  uniform sampler2D tSnow, tMask, tLight, tNoise; uniform float uNight, uTime, uFlurry, uRain, uWet, uFrost; uniform vec3 uSky;
  float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 cuv(vec3 w){ return (w.xz + ${HALF.toFixed(1)}) / ${(HALF * 2).toFixed(1)}; }
  vec3 leafC(float g){ return g < .26 ? vec3(.86, .6, .16) : g < .46 ? vec3(.8, .4, .11) : g < .62 ? vec3(.5, .28, .1) : g < .74 ? vec3(.62, .17, .08) : g < .8 ? vec3(.93, .74, .3) : g < .93 ? vec3(.92, .62, .72) : vec3(.88, .5, .64); }
  vec3 cityLight(vec3 w){ vec3 c = texture2D(tLight, cuv(w)).rgb; return c * c * 2.6 * (.12 + .88 * uNight) * exp(-max(w.y - 2.5, 0.) * .085); }
`
export function noiseTexture(d) { const t = new THREE.DataTexture(d, 256, 256); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t }
const world = `#include <begin_vertex>
  vec4 w4 = vec4(transformed, 1.); vec3 wn3 = objectNormal;
  #ifdef USE_SKINNING
    w4 = bindMatrixInverse * (boneMatX * (bindMatrix * w4));
  #endif
  #ifdef USE_INSTANCING
    w4 = instanceMatrix * w4; wn3 = mat3(instanceMatrix) * wn3;
  #endif
  w4 = modelMatrix * w4; vW = w4.xyz; vWN = normalize(mat3(modelMatrix) * wn3);`

// Any ordinary object: catches snow on top and picks up lamp light. opts.cap 0..1 is how much snow it wears.
export function dress(mat, { cap = .9, low = 0, glow = 0, vertex = '', head = '', vox = false } = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vWN, vL, vLN; uniform float uTime;' + head).replace('#include <begin_vertex>', world.replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position; vLN = objectNormal;\n' + vertex))
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW, vWN, vL, vLN;' + LIB)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 pc = floor((vW - vWN * .01) * 8.); float nz = h1(pc.xz + pc.y * 7.13), pxf = 1. - smoothstep(18., 70., distance(cameraPosition, vW));
        diffuseColor.rgb *= mix(1., .84 + .32 * nz, pxf);${vox ? ' vec3 vc = floor(vL + vec3(.5, 0., .5) - vLN * .01); diffuseColor.rgb *= .78 + .44 * h1(vc.xz + vc.y * 3.7);' : ''}
        float capA = step(${(.6 - low).toFixed(2)}, vWN.y + (nz - .5) * .3) * ${cap.toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb, leafC(h1(pc.xz * 1.7 + pc.y)), capA);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .9, capA);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * cityLight(vW)${glow > 0 ? ' + diffuseColor.rgb * ' + glow.toFixed(2) : glow < 0 ? ' + diffuseColor.rgb * ' + (-glow).toFixed(2) + ' * smoothstep(.45, .75, max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b))' : ''};`)
  }
  mat.customProgramCacheKey = () => 'dress' + cap + ':' + low + ':' + glow + vox + vertex
  return mat
}
// Shadows are drawn with one plain material. Things with bones, copies or coloured copies need different versions of it, and
// swapping versions inside one material is slow, so each sort of thing gets its own.
const DEPTH = new Map()
export const shade = (m) => { const k = m.isSkinnedMesh ? 1 : !m.isInstancedMesh ? 0 : m.instanceColor ? 3 : 2; if (!DEPTH.has(k)) DEPTH.set(k, new THREE.MeshDepthMaterial()); return DEPTH.get(k) }
export const shadeAll = (root) => root.traverse(m => { if (m.isMesh && m.castShadow) m.customDepthMaterial = shade(m) })
// Pictures drawn on a canvas go to the graphics card as they are and are turned into linear light here.
// Letting the browser convert them while uploading takes five times as long.
export const LINEAR = 'vec4 linear(vec4 c){ return vec4(mix(pow(c.rgb * .9478672986 + .0521327014, vec3(2.4)), c.rgb * .0773993808, vec3(lessThanEqual(c.rgb, vec3(.04045)))), c.a); }'
export function pictured(mat) {
  const was = mat.onBeforeCompile, key = 'pictured' + mat.customProgramCacheKey()
  mat.onBeforeCompile = (s, r) => { was.call(mat, s, r); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + LINEAR).replace('#include <map_fragment>', 'diffuseColor *= linear(texture2D(map, vMapUv));') }
  mat.customProgramCacheKey = () => key; return mat
}

export function snowTexture(grid) { const t = new THREE.DataTexture(grid.H, N, N, THREE.RedFormat, THREE.UnsignedByteType); t.internalFormat = 'R8'; t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t }
// Only the graphics card reads the mask, so the 16 MB copy in memory is dropped once it is sent.
// The 16 MB picture of what is underfoot is let go once the graphics card has it.
const lend = (t, data) => { t.image = { width: MAP, height: MAP, data }; t.onUpdate = () => { t.image = { width: MAP, height: MAP, data: null }; t.onUpdate = null }; t.needsUpdate = true }
// A driver restart or a phone short of memory can wipe the graphics card. The engine puts back what it still has; the rest is worked out again.
export const redraw = []
export function survive(renderer, again) {
  renderer.domElement.addEventListener('webglcontextrestored', async () => { for (const paint of redraw) paint(); U.tSnow.value.clearUpdateRanges(); for (const u of Object.values(U)) if (u.value?.isTexture && u.value.image?.data !== null) u.value.needsUpdate = true; renderer.shadowMap.needsUpdate = true; try { lend(U.tMask.value, (await (await again()).baked).mask) } catch { location.reload() } })
}
export function maskTexture(city) { const t = new THREE.DataTexture(city.mask, MAP, MAP); lend(t, city.mask); city.mask = null; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; return t }

function groundMaterial(near, uniforms) {
  const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .9 })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, uniforms)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform vec2 uAt; uniform float uSpan; uniform sampler2D tSnow, tMask;`)
      .replace('#include <begin_vertex>', `vec3 transformed = position; vec4 w4 = modelMatrix * vec4(position, 1.); vec2 g = (w4.xz + 512.) / 1024.;
        ${near ? `float h = texture2D(tSnow, g).r * ${(255 * UNIT).toFixed(4)}; float kerb = .14 * (1. - smoothstep(.35, .65, texture2D(tMask, g).r));
        float e = max(abs(position.x), abs(position.z)) / uSpan; transformed.y = mix(h + kerb, .22, smoothstep(.86, .99, e)); vec4 wm = texture2D(tMask, g); transformed.y -= .5 * smoothstep(.7, .74, wm.b) * (1. - smoothstep(.86, .9, wm.b)) * smoothstep(.65, .35, wm.r);` : 'transformed.y = .22;'}
        w4.y += transformed.y; vW = w4.xyz;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform vec2 uAt; uniform float uSpan; vec3 gN; float cov; float wet; float sparkle;` + LIB)
      .replace('#include <color_fragment>', `
        ${near ? '' : 'if (max(abs(vW.x - uAt.x), abs(vW.z - uAt.y)) < uSpan - .3) discard;'}
        vec2 g = cuv(vW), bq = (floor(vW.xz * 8.) + .5) / 8.; vec4 mk = texture2D(tMask, g); vec4 n1 = texture2D(tNoise, vW.xz * .021), n2 = textureLod(tNoise, bq * .17, 0.), n3 = textureLod(tNoise, bq * .9, 0.); float g8 = h1(floor(vW.xz * 8.));
        float px = length(fwidth(vW.xz)), fine = 1. - smoothstep(.06, .5, px), e = max(.25, px * .5) / 1024.;
        float h = texture2D(tSnow, g).r * 255.;
        float hx = texture2D(tSnow, g + vec2(e, 0.)).r - texture2D(tSnow, g - vec2(e, 0.)).r, hz = texture2D(tSnow, g + vec2(0., e)).r - texture2D(tSnow, g - vec2(0., e)).r;
        float road = smoothstep(.35, .65, mk.r), ice = smoothstep(.9, .97, mk.b), wat = smoothstep(.7, .74, mk.b) * (1. - smoothstep(.86, .9, mk.b)) * (1. - road), park = smoothstep(.3, .5, mk.b) * (1. - ice) * (1. - wat);
        cov = smoothstep(2., 15., h + (n2.r - .5) * 13. * fine + (n3.g - .5) * 7. * fine); cov = mix(cov, step(.5, cov), fine) * (1. - wat) * smoothstep(.7, .8, n3.g + n2.r * .25) * .6;
        vec2 cb = fract(vW.xz * 2.); float stone = h1(floor(vW.xz * 2.) + 5.), mortar = step(.88, max(cb.x, cb.y)) * fine; vec3 asphalt = vec3(.34, .31, .26) * (.72 + stone * .45) * (.9 + g8 * .2) * (1. - mortar * .45);
        vec3 walk = mix(vec3(.16, .3, .08), vec3(.27, .42, .12), n3.r) * (.8 + n2.b * .35) * (.9 + g8 * .2); walk = mix(walk, vec3(.62, .42, .12), step(.975, g8) * .55); walk = mix(walk, vec3(.5, .2, .08), step(.992, g8) * .5);
        vec3 grass = mix(vec3(.14, .32, .08), vec3(.24, .46, .12), n3.r) * (.85 + g8 * .3);
        float rip = step(.86, fract(h1(floor(vW.xz * 4.)) + uTime * .12)), flow = h1(floor(vec2(vW.x * 2. - uTime * .8, vW.z * 4.)));
        float sheen = smoothstep(.55, .95, h1(floor(vec2(vW.x * 1.5 - uTime * 1.1, vW.z * 6.))) * (.6 + .4 * sin(vW.x * .7 + uTime * 1.3)));
        vec3 river = mix(vec3(.04, .19, .3), vec3(.08, .31, .43), flow) + vec3(.55, .75, .8) * rip * .4 + vec3(.8, .9, .85) * sheen * .22;
        vec3 col = mix(walk, grass, park); col = mix(col, vec3(.55, .68, .76), ice); col = mix(col, river, wat); col = mix(col, asphalt, road);
        // Snow on roads is grey-brown where it is thin or freshly thrown, and clean where it settled.
        float churn = road * (1. - smoothstep(20., 44., h)) + smoothstep(62., 130., h) * .55 * smoothstep(.25, .6, n1.r + (1. - mk.a) * .3);
        vec3 snow = leafC(h1(floor(vW.xz * .45) + 11.) * .62) * (.84 + h1(floor(vW.xz * 8.) + 4.) * .2) * (.8 + n1.g * .25); snow = mix(snow, vec3(.32, .2, .1), clamp(churn, 0., 1.) * (.25 + n2.a * .5));
        col = mix(col, snow, cov); col *= mix(1., .9 + g8 * .2, fine * cov); wet = max(road * (1. - cov) * smoothstep(.42, .62, n1.b + n2.r * .15) * .5, wat);
        // After rain: the ground darkens, the stone paths shine, and puddles gather in the low places. Rain rings them while it falls.
        float pud = 0., ring = 0.; if (uWet > .01) { float dry = 1. - wat; pud = smoothstep(.615, .64, n2.g * .65 + n3.b * .35 + (n1.b - .5) * .25 - (1. - uWet) * .3) * dry * max(road, (1. - park) * .7) * (1. - cov * .8);
          col *= 1. - uWet * .16 * dry; col = mix(col, vec3(.03, .035, .04), pud * .85); wet = max(wet, max(road * (1. - cov) * uWet * .55, pud));
          if (uRain > .05) { vec2 rc = floor(vW.xz * 2.), rf = fract(vW.xz * 2.) - .5 - (vec2(h1(rc), h1(rc + 3.)) - .5) * .5; float rt = fract(uTime * 1.1 + h1(rc + 9.)); ring = step(abs(length(rf) - rt * .42), .022) * (1. - rt) * step(.5, pud) * uRain * fine; } }
        // Light snow settles in white blocks half a metre across, more the longer it falls, and melts away after.
        if (uFrost > .01) { float fr = step(1. - uFrost * .42, h1(floor(vW.xz * 2.) + 7.) * .55 + n3.b * .45) * (1. - wat) * (1. - road * .4); col = mix(col, vec3(.9, .93, .97) * (.93 + g8 * .08), fr); }
        float ao = mix(.62, 1., smoothstep(0., .5, mk.a)); diffuseColor.rgb = col * ao;
        vec2 bump = (vec2(texture2D(tNoise, (vW.xz + vec2(.08, 0.)) * .5).r - texture2D(tNoise, (vW.xz - vec2(.08, 0.)) * .5).r, texture2D(tNoise, (vW.xz + vec2(0., .08)) * .5).r - texture2D(tNoise, (vW.xz - vec2(0., .08)) * .5).r)) * cov * 1.3 * fine;
        float k = ${(255 * UNIT).toFixed(3)} / (2. * e * 1024.); gN = normalize(vec3(-hx * k - bump.x, 1., -hz * k - bump.y));
        vec2 cell = floor(vW.xz * 8.); vec3 V = normalize(cameraPosition - vW); sparkle = 0. * step(.9965, h1(cell)) * pow(max(0., sin(h1(cell + 7.) * 40. + dot(V, vec3(31., 17., 23.)))), 18.) * cov * fine;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(mix(.78, .16, max(wet, ice)), .38, wat), .92, cov);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gN, 0.)).xyz);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float fr = pow(1. - max(dot(V, gN), 0.), 4.); vec3 cl = cityLight(vW);
        totalEmissiveRadiance += diffuseColor.rgb * cl + (mix(uSky, vec3(.36, .58, .8), wat * .65) * (.5 - wat * .14) + cl * .5) * fr * max(wet, ice * .7) * (1. - cov) + sparkle * (vec3(.5) + cl) + (uSky * .75 + cl * .9) * (pud * (.55 + fr * .6) + ring * .5);`)
  }
  m.customProgramCacheKey = () => 'ground' + near; m.userData.first = near ? 2 : 3; return m
}

export class Ground {
  constructor(scene, quality) {
    const step = quality > 1 ? .25 : quality ? .35 : .5, span = this.span = quality > 1 ? 42 : 36, seg = Math.round(span * 2 / step)
    this.step = span * 2 / seg; this.uni = { uAt: { value: new THREE.Vector2() }, uSpan: { value: span } }
    const flat = (size, s) => { const g = new THREE.PlaneGeometry(size, size, s, s); g.rotateX(-Math.PI / 2); return g }
    this.near = new THREE.Mesh(flat(span * 2, seg), groundMaterial(true, this.uni)); this.far = new THREE.Mesh(flat(HALF * 2, 8), groundMaterial(false, this.uni))
    for (const m of [this.near, this.far]) { m.receiveShadow = true; m.frustumCulled = false; scene.add(m) }
    // Beyond the mapped blocks the ground just goes white into the weather.
    const rim = new THREE.Mesh(new THREE.RingGeometry(1, 4, 4, 1, Math.PI / 4), new THREE.MeshStandardMaterial({ color: '#9a6a2a', roughness: 1 })); rim.geometry.scale(HALF * Math.SQRT2, HALF * Math.SQRT2, 1); rim.geometry.rotateX(-Math.PI / 2); rim.position.y = .2; rim.material.userData.first = 4; scene.add(rim)
  }
  follow(x, z) { const s = this.step * 4; x = Math.round(x / s) * s; z = Math.round(z / s) * s; this.near.position.set(x, 0, z); this.uni.uAt.value.set(x, z) }
}

// Everything that glows at street level is painted once into a top-down light map.
export class LightMap {
  constructor() { this.c = document.createElement('canvas'); this.c.width = this.c.height = 1024; this.g = this.c.getContext('2d'); this.g.fillStyle = '#000'; this.g.fillRect(0, 0, 1024, 1024); this.g.globalCompositeOperation = 'lighter' }
  add(x, z, r, color, a = 1) { const g = this.g, px = x + HALF, pz = z + HALF, q = g.createRadialGradient(px, pz, 0, px, pz, r); g.globalAlpha = a; q.addColorStop(0, color); q.addColorStop(.35, color + '88'); q.addColorStop(1, color + '00'); g.fillStyle = q; g.fillRect(px - r, pz - r, r * 2, r * 2) }
  texture() { const t = new THREE.CanvasTexture(this.c); t.flipY = false; t.magFilter = t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t }
}
