// Static files, kept in memory with a fingerprint each. A browser that already has a file gets a tiny "not changed" reply,
// and sw.js gets the full list of fingerprints, so a returning visitor downloads only what is new.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.mp3': 'audio/mpeg', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml' }
const tag = (b) => crypto.createHash('sha256').update(b).digest('base64url').slice(0, 16)

export class Files {
  constructor(root) { this.root = root; this.kept = new Map() }
  // Read again only when the file on disk changes, so edits show up at once while developing.
  get(file) {
    let st; try { st = fs.statSync(file) } catch { return null } if (!st.isFile()) return null
    const stamp = st.mtimeMs + ':' + st.size, old = this.kept.get(file); if (old?.stamp === stamp) return old
    const body = fs.readFileSync(file), f = { stamp, body, tag: tag(body), type: TYPES[path.extname(file)] || 'application/octet-stream', br: null }
    // A .br file beside it is the same content packed ahead of time by tools/pack.mjs. It is used only if it was made from this exact version.
    try { const list = JSON.parse(fs.readFileSync(path.join(this.root, 'packed.json'))), name = this.name(file); if (list[name] === f.tag) f.br = fs.readFileSync(file + '.br') } catch { }
    this.kept.set(file, f); return f
  }
  name(file) { return path.relative(this.root, file).split(path.sep).join('/') }
  // Everything a page can ask for, as { name: fingerprint }.
  list() { const out = {}; for (const e of fs.readdirSync(this.root, { recursive: true, withFileTypes: true })) { if (!e.isFile() || /^(__|\.)|\.br$|^(sw\.js|packed\.json|discord-sdk\.js|DISCORD-SDK-LICENSE\.txt)$/.test(e.name)) continue; const p = path.join(e.parentPath ?? e.path, e.name), n = this.name(p); if (!/(^|\/)__/.test(n)) out[n] = this.get(p).tag } return out }
  send(req, res, file) {
    const f = this.get(file); if (!f) { res.writeHead(404).end('Not found'); return }
    let { body, tag: id } = f; const head = { 'content-type': f.type, 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', vary: 'accept-encoding' }
    if (this.name(file) === 'sw.js') { const list = JSON.stringify(this.list()); body = Buffer.from(body.toString().replace('/* FILES */ {}', () => list)); id = tag(body) }
    else if (f.br && /\bbr\b/.test(req.headers['accept-encoding'] || '')) { body = f.br; id += 'b'; head['content-encoding'] = 'br' }
    head.etag = `"${id}"`
    // A proxy that compresses on the way may hand the tag back marked weak, or list several.
    if ((req.headers['if-none-match'] || '').split(',').some(t => t.trim().replace(/^W\//, '') === head.etag)) { res.writeHead(304, { etag: head.etag, 'cache-control': 'no-cache', vary: 'accept-encoding' }).end(); return }
    head['content-length'] = body.length; res.writeHead(200, head); res.end(req.method === 'HEAD' ? undefined : body)
  }
}
