// Packs the few big files that hardly ever change, as small as Brotli can make them. Run again after changing one of them: npm run pack
import fs from 'node:fs'
import zlib from 'node:zlib'
import crypto from 'node:crypto'
const at = (n) => new URL('../public/' + n, import.meta.url), list = {}
for (const n of ['data/city.json', 'vendor/three.core.min.js', 'vendor/three.module.min.js', 'vendor/discord-sdk.js']) {
  const b = fs.readFileSync(at(n)), c = zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_LGWIN]: 22, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: b.length } })
  fs.writeFileSync(at(n + '.br'), c); list[n] = crypto.createHash('sha256').update(b).digest('base64url').slice(0, 16); console.log(n, b.length, '->', c.length)
}
fs.writeFileSync(at('packed.json'), JSON.stringify(list, null, 1) + '\n')
