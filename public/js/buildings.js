// Real footprints and heights, extruded, with windows drawn in the shader.
import * as THREE from 'three'
import { U, LIB } from './materials.js'

const BAY = [3.1, 1.7, 2.9, 3.4, 2.2]

export function makeBuildings(scene, blds) {
  const chunks = new Map()
  for (const b of blds) {
    const p = b.p, k = Math.floor(p[0] / 170) + ':' + Math.floor(p[1] / 170), c = chunks.get(k) || chunks.set(k, { pos: [], nor: [], uv: [], inf: [] }).get(k)
    const n = p.length / 2, m = b.m || 0, spire = b.rh && b.rh > 3, top = spire ? Math.max(m + .1, b.h - b.rh) : b.h, info = [b.s, b.r / 999, b.h, m]
    const v = (x, y, z, nx, ny, nz, u) => { c.pos.push(x, y, z); c.nor.push(nx, ny, nz); c.uv.push(u, y); c.inf.push(...info) }
    let cx = 0, cz = 0; for (let i = 0; i < n; i++) { cx += p[i * 2] / n; cz += p[i * 2 + 1] / n }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, x0 = p[i * 2], z0 = p[i * 2 + 1], x1 = p[j * 2], z1 = p[j * 2 + 1], l = Math.hypot(x1 - x0, z1 - z0); if (l < .05) continue
      const nx = (z1 - z0) / l, nz = -(x1 - x0) / l, bays = Math.max(1, Math.round(l / BAY[b.s])), u = l < 1.4 ? .001 : bays
      // Counter-clockwise in x,z means the outside is to the right of each edge.
      v(x0, m, z0, nx, 0, nz, 0); v(x0, top, z0, nx, 0, nz, 0); v(x1, top, z1, nx, 0, nz, u); v(x0, m, z0, nx, 0, nz, 0); v(x1, top, z1, nx, 0, nz, u); v(x1, m, z1, nx, 0, nz, u)
      if (spire) { const s = new THREE.Vector3(nx * b.rh, l * .5, nz * b.rh).normalize(); v(x0, top, z0, s.x, s.y, s.z, 0); v(cx, b.h, cz, s.x, s.y, s.z, 0); v(x1, top, z1, s.x, s.y, s.z, 0) }
    }
    if (!spire) { const pts = []; for (let i = 0; i < n; i++) pts.push(new THREE.Vector2(p[i * 2], p[i * 2 + 1])); for (const f of THREE.ShapeUtils.triangulateShape(pts, [])) for (const i of [f[0], f[2], f[1]]) v(pts[i].x, top, pts[i].y, 0, 1, 0, 0) }
  }
  // One draw call for the lot. The nearest block goes first, so what stands behind it is never painted.
  const list = [...chunks.values()], mesh = new THREE.BatchedMesh(list.length, list.reduce((s, c) => s + c.pos.length / 3, 0), 0, facade()), box = []
  for (const c of list) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(c.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(c.uv, 2)); g.setAttribute('info', new THREE.Float32BufferAttribute(c.inf, 4)); g.computeBoundingBox(); box[mesh.addInstance(mesh.addGeometry(g))] = g.boundingBox }
  const eye = new THREE.Vector3(), near = (b) => Math.hypot(Math.max(b.min.x - eye.x, 0, eye.x - b.max.x), Math.max(b.min.z - eye.z, 0, eye.z - b.max.z)); mesh.setCustomSort((l, cam) => { eye.setFromMatrixPosition(cam.matrixWorld); for (const i of l) i.z = near(box[i.index]); l.sort((a, b) => a.z - b.z) })
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; scene.add(mesh); return mesh
}

function facade() {
  const m = new THREE.MeshStandardMaterial({ roughness: .85, shadowSide: THREE.DoubleSide }); m.userData.first = 1
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 info; varying vec4 vI; varying vec3 vW, vWN; varying vec2 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvI = info; vF = uv; vW = position; vWN = normal;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vI; varying vec3 vW, vWN; varying vec2 vF; vec3 lit; float glassy;` + LIB + `
      vec3 pal(float s, float r){
        if (s < .5) return mix(mix(vec3(.47,.38,.29), vec3(.56,.48,.38), fract(r * 7.)), vec3(.38,.33,.29), step(.7, r));
        if (s < 1.5) return mix(vec3(.13,.16,.19), vec3(.21,.24,.26), fract(r * 5.));
        if (s < 2.5) return mix(vec3(.33,.15,.11), vec3(.42,.22,.15), fract(r * 9.));
        if (s < 3.5) return mix(vec3(.55,.52,.47), vec3(.66,.61,.53), fract(r * 11.));
        return mix(vec3(.10,.095,.09), vec3(.17,.14,.12), fract(r * 3.)); }`)
      .replace('#include <color_fragment>', `
        float s = floor(vI.x + .5), r = vI.y; vec3 V = normalize(cameraPosition - vW), base = pal(s, r), col; vec4 nz = texture2D(tNoise, vec2(vW.x + vW.z, vW.y) * .03); lit = vec3(0.); glassy = 0.;
        float up = smoothstep(.35, .7, vWN.y);
        float fh = s == 1. ? 3.9 : 3.5, sh = 5.2; vec2 f = vec2(vF.x, (vF.y - sh) / fh), c = floor(f), q = fract(f); vec2 fw = fwidth(f); float far = smoothstep(.25, .8, max(fw.x, fw.y)), hasWin = step(.01, fwidth(vF.x) + vF.x) * (1. - up);
        vec4 b = s == 1. ? vec4(.05, .95, .12, .96) : s == 4. ? vec4(.1, .9, .16, .9) : s == 2. ? vec4(.29, .71, .24, .78) : vec4(.24, .76, .2, .82);
        vec2 a2 = fw * .7 + .006; float win = smoothstep(b.x - a2.x, b.x + a2.x, q.x) * (1. - smoothstep(b.y - a2.x, b.y + a2.x, q.x)) * smoothstep(b.z - a2.y, b.z + a2.y, q.y) * (1. - smoothstep(b.w - a2.y, b.w + a2.y, q.y));
        win = mix(win, (b.y - b.x) * (b.w - b.z), far) * hasWin;
        float rnd = h1(c + r * 91.), rf = h1(vec2(c.y, r * 57.));
        float on = step(1. - (.16 + .3 * uNight) * (.45 + rf), rnd), warm = h1(c + 3.7);
        vec3 lamp = mix(vec3(1., .56, .23), vec3(1., .77, .5), warm); if (s == 1. || s == 4.) lamp = mix(lamp, vec3(.8, .92, 1.), step(.72, warm));
        float fre = .12 + .6 * pow(1. - abs(dot(V, vWN)), 3.); vec3 pane = mix(vec3(.028, .035, .045), uSky, fre * (s == 1. ? 1.1 : .75));
        vec2 pk = vec2(vF.x * 3., vF.y); float g8 = h1(floor(pk * 8.) + r * 31.); col = base * (.82 + g8 * .32) * (1. - .22 * max(step(fract(pk.x), .05), step(fract(pk.y), .06)) * (1. - far)); if (s != 1. && s != 4.) col *= 1. - .16 * smoothstep(.9, 1., q.y) * (1. - far);
        // Snow lies on every sill.
        float sill = (s == 1. || s == 4.) ? 0. : smoothstep(b.x - .05, b.x, q.x) * (1. - smoothstep(b.y, b.y + .05, q.x)) * smoothstep(b.z - .085, b.z - .06, q.y) * (1. - smoothstep(b.z + .02, b.z + .045, q.y)) * (1. - far) * hasWin;
        col = mix(col, pane, win); glassy = win; col = mix(col, leafC(h1(floor(vF * 8.) + r)), sill);
        float inner = .55 + .45 * smoothstep(b.z, b.w, q.y); lit = lamp * mix(on, .14 + .3 * uNight, far) * win * mix(inner, .8, far) * (.10 + .7 * uNight) * (.35 + .85 * fract(rnd * 17.));
        // Ground floor: shopfronts, lit all day, under a snowy sign band.
        if (vF.y < sh && vI.w < 1. && up < .5) {
          vec2 sq = vec2(fract(vF.x * (s == 1. || s == 4. ? .5 : 1.)), vF.y); float sid = h1(vec2(floor(vF.x / 4.), r * 33.));
          float glass = step(.05, sq.x) * step(sq.x, .95) * step(.55, sq.y) * step(sq.y, 3.7) * hasWin, band = step(3.9, sq.y) * step(sq.y, 4.65);
          vec3 shop = mix(vec3(1., .5, .2), vec3(1., .74, .46), sid), sign = sid < .25 ? vec3(.55, .12, .1) : sid < .5 ? vec3(.08, .22, .2) : sid < .7 ? vec3(.12, .13, .2) : vec3(.4, .25, .1);
          col = mix(base * .62, vec3(.05, .045, .04), glass); col = mix(col, sign, band); col = mix(col, vec3(.88, .9, .95), step(4.65, sq.y) * step(sq.y, 4.88));
          float open = step(.24, sid); vec2 sc = vec2(vF.x * 5., sq.y * 2.2); float goods = h1(floor(sc) + r * 13.), shelf = step(.12, fract(sc.y)) * step(.1, fract(sc.x)), lowf = 1. - smoothstep(1.4, 2.3, sq.y); goods = mix(goods, .5, smoothstep(.3, .9, max(fwidth(sc.x), fwidth(sc.y))));
          lit = shop * glass * open * (.2 + .5 * uNight) * (.3 + .7 * smoothstep(.6, 3.5, sq.y)) * mix(1., mix(.25, .3 + goods * 1.1, shelf), lowf); lit += shop * vec3(1., 1.05, 1.2) * glass * open * smoothstep(.16, .05, abs(sq.y - 3.45)) * (.25 + .5 * uNight); glassy = glass; win = glass; }
        // Drifts against the walls, and a white rim on every roof edge.
        float colh = h1(vec2(floor(vF.x * 24.), r * 7.)); col = mix(col, leafC(h1(vec2(floor(vF.x * 24.), floor(vF.y * 8.)) + r)), step(vF.y + colh * .6, .45) * step(vI.w, .5) * (1. - up));
        float rim = step(vI.z - .7 - colh * .5, vF.y); vec2 sh8 = floor(vec2(vW.x + vW.z, vW.y) * vec2(2., 4.)); vec3 roof = mix(vec3(.36, .17, .11), vec3(.48, .24, .14), h1(sh8 + r)) * (1. - .25 * step(fract(vW.y * 4.), .12)); roof = mix(roof, leafC(h1(floor(vW.xz * 8.))), step(.88, h1(floor(vW.xz * 8.) + 3.))); col = mix(col, roof, up); col = mix(col, leafC(h1(vec2(floor(vF.x * 24.), r))), rim * (1. - up)); lit *= 1. - max(rim, up); glassy *= 1. - max(rim, up);
        diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.9, .22, glassy);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lit * 1.25 + diffuseColor.rgb * cityLight(vW + vWN * 1.2) * 1.15;')
  }
  return m
}
