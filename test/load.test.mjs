// Things that make loading fast and are easy to break by accident.
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import crypto from 'node:crypto'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { BASE, MAP, N } from '../public/js/config.js'
import { settle } from '../public/js/snow.js'
const pub = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public'), read = (f) => fs.readFileSync(path.join(pub, f), 'utf8')
let n = 0; const test = (name, f) => { f(); n++; console.log('ok  ' + name) }
const reach = (f, seen = new Set()) => { if (seen.has(f)) return seen; seen.add(f); for (const [, m] of read(f).matchAll(/(?:^|[;}\n])\s*(?:import|export)\b[^'";]*?from\s*["']([^"']+)["']/g)) reach(m === 'three' ? 'vendor/three.module.min.js' : path.posix.normalize(path.posix.join(path.posix.dirname(f), m)), seen); return seen }
for (const [page, entry] of [['study.html', 'js/study.js'], ['index.html', 'js/main.js']]) test(`${page} asks for every script it needs at once, and nothing else`, () => { const have = [...read(page).matchAll(/rel="modulepreload" href="([^"]+)"/g)].map(m => m[1]).sort(); assert.deepEqual(have, [...reach(entry)].sort()) })
test('the map worker does not pull in the 3D engine', () => { assert.deepEqual([...reach('js/world.worker.js')].sort(), ['js/city.js', 'js/config.js', 'js/noise.js', 'js/snow.js', 'js/solid.js', 'js/world.worker.js']); assert.deepEqual([...reach('js/world.js')], ['js/world.js']) })
test('packed files hold exactly the current files (if not: npm run pack)', () => { const list = JSON.parse(read('packed.json')); assert.equal(Object.keys(list).length, 3); for (const f in list) { const b = fs.readFileSync(path.join(pub, f)); assert.equal(crypto.createHash('sha256').update(b).digest('base64url').slice(0, 16), list[f], f); assert.ok(zlib.brotliDecompressSync(fs.readFileSync(path.join(pub, f + '.br'))).equals(b), f) } })
test('the first snowfall is the same as working it out cell by cell', () => {
  const kind = new Uint8Array(MAP * MAP).map((_, i) => Math.imul(i, 2654435761) >>> 24 & 3), H = settle(kind); let off = 0, all = 0
  for (let z = 0; z < N; z += 37) for (let x = 0; x < N; x += 11) { const b = BASE[kind[(z >> 1) * MAP + (x >> 1)]], w = Math.sin(x * .021 + z * .013) + Math.sin(z * .037 - x * .009) + Math.sin((x + z) * .11) * .4, h = new Uint8Array([b + w * b * .11 + ((Math.imul(x * 73 ^ z * 151, 2654435761) >>> 28) - 8) * .35])[0]; all++; if (H[z * N + x] !== h) off++ }
  assert.ok(off / all < 1e-4, `${off} of ${all} differ`)
})
console.log(`\n${n} passed`)
