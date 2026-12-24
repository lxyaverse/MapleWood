// Four layers of soft tiling noise, 256 by 256, used by every shader.
export function noise() {
  const n = 256, d = new Uint8Array(n * n * 4), lat = (s, f) => { const g = new Float32Array(f * f).map((_, i) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v) }); return (x, y) => { x *= f / n; y *= f / n; const i = x | 0, j = y | 0, a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b), q = (p, r) => g[(r % f) * f + p % f]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v } }
  const oct = [0, 1, 2, 3].map(c => [8, 16, 32, 64, 128].map((f, k) => lat(c * 10 + k, f)))
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) { let v = 0, a = .5; for (const o of oct[c]) { v += o(x, y) * a; a *= .5 } d[(y * n + x) * 4 + c] = v * 263 }
  return d
}
