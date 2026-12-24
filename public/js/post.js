// Draws the scene, spreads a soft glow from its brightest parts, and maps the result to the screen.
// The glow is added while the picture is written to the screen, so the big anti-aliased buffer is resolved only once a frame.
import * as THREE from 'three'
import { breathe } from './pace.js'

const VERT = 'varying vec2 v; void main(){ v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', SIZES = [6, 10, 14, 18, 22], FACTORS = [1, .8, .6, .4, .2]
// A Gaussian whose taps sit between two pixels, so the filter hardware reads two for the price of one.
function gauss(n) {
  const s = n / 3, w = Array.from({ length: n }, (_, i) => .39894 * Math.exp(-.5 * i * i / (s * s)) / s), taps = []; for (let i = 1; i < n; i += 2) { const a = w[i], b = w[i + 1] || 0; taps.push([(i * a + (i + 1) * b) / (a + b), a + b]) }
  return `vec3 c = texture2D(t, v).rgb * ${w[0].toFixed(6)};` + taps.map(([o, k]) => `c += (texture2D(t, v + d * ${o.toFixed(5)}).rgb + texture2D(t, v - d * ${o.toFixed(5)}).rgb) * ${k.toFixed(6)};`).join('')
}
const pass = (uniforms, fragmentShader, o) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...o })

export class Post {
  constructor(renderer, scene, camera, { samples = 0, strength = .3, radius = .6, threshold = 1, fine = false, glow = true } = {}) {
    this.r = renderer; this.scene = scene; this.camera = camera; this.fine = fine; this.enabled = glow; this.ratio = 1
    // Three packed floats use half the memory of four half floats, and nothing here needs alpha.
    const packed = renderer.extensions.has('EXT_color_buffer_float') ? { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type } : { type: THREE.HalfFloatType }, target = (o) => new THREE.WebGLRenderTarget(4, 4, { ...packed, depthBuffer: false, ...o })
    this.rt = target({ samples, depthBuffer: true, resolveDepthBuffer: false }); this.bright = target(); this.mips = SIZES.map(() => [target(), target()])
    this.high = pass({ t: { value: this.rt.texture }, k: { value: threshold } }, 'varying vec2 v; uniform sampler2D t; uniform float k; void main(){ vec3 c = texture2D(t, v).rgb; gl_FragColor = vec4(c * smoothstep(k, k + .01, dot(c, vec3(.2126729, .7151522, .072175))), 1.); }')
    this.blur = SIZES.map(n => pass({ t: { value: null }, d: { value: new THREE.Vector2() } }, `varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ ${gauss(n)} gl_FragColor = vec4(c, 1.); }`))
    this.mix = pass(Object.fromEntries(this.mips.map((m, i) => ['t' + i, { value: m[1].texture }])), `varying vec2 v; uniform sampler2D ${SIZES.map((_, i) => 't' + i)}; void main(){ gl_FragColor = vec4(${FACTORS.map((f, i) => `texture2D(t${i}, v).rgb * ${(3 * strength * (f + (1.2 - f * 2) * radius)).toFixed(5)}`).join(' + ')}, 1.); }`)
    // A trace of noise hides the steps between nearly equal dark colours.
    this.out = pass({ t: { value: this.rt.texture }, g: { value: this.mips[0][0].texture }, on: { value: 1 } }, `varying vec2 v; uniform sampler2D t, g; uniform float on; void main(){ gl_FragColor = vec4(texture2D(t, v).rgb + (on > .5 ? texture2D(g, v).rgb : vec3(0.)), 1.);
#include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.; }`, { toneMapped: true })
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.tri = new THREE.Mesh(g, this.out); this.tri.frustumCulled = false; this.tri.matrixAutoUpdate = false; this.stage = new THREE.Scene(); this.stage.matrixWorldAutoUpdate = false; this.stage.add(this.tri); this.eye = new THREE.Camera(); this.eye.matrixWorldAutoUpdate = false
  }
  setPixelRatio(d) { this.ratio = d }
  setSize(w, h) {
    w = Math.max(4, Math.floor(w * this.ratio)); h = Math.max(4, Math.floor(h * this.ratio)); this.rt.setSize(w, h); const k = this.fine ? 2 : 4; let x = Math.round(w / k), y = Math.round(h / k); this.bright.setSize(x, y); this.steps = []
    for (const m of this.mips) { m[0].setSize(x, y); m[1].setSize(x, y); this.steps.push([1 / x, 1 / y]); x = Math.max(1, Math.round(x / 2)); y = Math.max(1, Math.round(y / 2)) }
  }
  quad(mat, to) { this.tri.material = mat; this.r.setRenderTarget(to); this.r.render(this.stage, this.eye) }
  // Builds every shader without freezing the page, on browsers that can compile in the background. Then draws each thing once,
  // a few at a time with pauses in between: the first use of a shader or a shape is slow, and all of them in one frame is a freeze.
  // Call it again after adding things to the scene; what is already warm is skipped. With `spare` milliseconds it works on another scene
  // while the game goes on, that much per frame, until someone sets `rush`.
  async warm(scene = this.scene, spare = 0) {
    const rest = () => spare && !this.rush ? new Promise(requestAnimationFrame) : breathe(), r = this.r, cam = this.camera, keep = cam.layers.mask, ONE = 30, todo = [], lights = [], jobs = [], ready = (scene, eye, to) => { r.setRenderTarget(to); jobs.push(r.compileAsync(scene, eye)); r.setRenderTarget(null) }
    ready(scene, cam, this.rt); if (!this.warmed) for (const m of [this.high, this.mix, ...this.blur]) { this.tri.material = m; ready(this.stage, this.eye, this.bright) } if (!this.warmed) { this.tri.material = this.out; ready(this.stage, this.eye, null) } const warmed = this.warmed ||= new WeakSet(); await Promise.race([Promise.all(jobs), new Promise(k => setTimeout(k, 12e3))])
    scene.traverse(o => { if (o.isLight) { o.layers.enable(ONE); lights.push(o) } else if ((o.isMesh || o.isPoints || o.isLine) && !warmed.has(o)) { warmed.add(o); todo.push(o) } }); let t = performance.now()
    for (const o of todo) {
      const { frustumCulled: f, layers: { mask } } = o; o.layers.set(ONE); o.frustumCulled = false; cam.layers.set(ONE); if (lights.length) r.shadowMap.needsUpdate = true; r.setRenderTarget(this.rt); r.render(scene, cam); r.setRenderTarget(null); cam.layers.mask = keep; o.layers.mask = mask; o.frustumCulled = f
      if (performance.now() - t > (spare && !this.rush ? spare : 20)) { await rest(); t = performance.now() }
    }
    for (const l of lights) l.layers.disable(ONE); if (lights.length) r.shadowMap.needsUpdate = true; await breathe()
  }
  render() {
    const r = this.r; r.setRenderTarget(this.rt); r.render(this.scene, this.camera)
    if (this.enabled) {
      const clear = r.autoClear; r.autoClear = false; this.quad(this.high, this.bright); let from = this.bright.texture
      this.blur.forEach((b, i) => { const [h, v] = this.mips[i], [x, y] = this.steps[i], u = b.uniforms; u.t.value = from; u.d.value.set(x, 0); this.quad(b, h); u.t.value = h.texture; u.d.value.set(0, y); this.quad(b, v); from = v.texture })
      this.quad(this.mix, this.mips[0][0]); r.autoClear = clear
    }
    this.out.uniforms.on.value = this.enabled ? 1 : 0; this.quad(this.out, null)
  }
}

// What hides the most is drawn first, and the sky last, so little is painted that ends up covered.
// A material says when with userData.first; lower is earlier.
const rank = (o) => o.material.userData.first || 0
export const drawOrder = (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || rank(a) - rank(b) || a.material.id - b.material.id || a.materialVariant - b.materialVariant || a.z - b.z || a.id - b.id
