// Works out the city off the page. The page starts two of these and joins them: the mate takes half of the load.
// Without a mate the first one does it all.
import { City, distance } from './city.js'
import { settle } from './snow.js'
import { noise } from './noise.js'
import { N } from './config.js'
const send = (m, to = self) => to.postMessage(m, Object.values(m).map(a => a.buffer))
async function lead() {
  let mate = null; const got = {}, wake = []; const need = async (k) => { while (mate && !got[k]) await new Promise(r => wake.push(r)); return got[k] }, stir = () => { for (const f of wake.splice(0)) f() }
  onmessage = ({ data }) => { mate = data.port || null; if (mate) mate.onmessage = (e) => { Object.assign(got, e.data); stir() }; stir() }
  const res = await fetch('../data/city.json'); if (!res.ok) throw new Error('The city map did not load (' + res.status + ')')
  let d; if (!res.body) d = await res.json(); else { const rd = res.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); postMessage({ n: n += value.length }) } d = JSON.parse(await new Blob(parts).text()) }
  postMessage({ d }); const c = new City(d, false), p = c.paint(); mate?.postMessage({ kind: c.kind, solid: p.solid })
  const out = distance(p.solid, 1); c.measureWalls(p, out, await need('inn') || distance(p.solid, 0))
  // The mate has laid the northern half of the snow by now, or soon will.
  const south = mate && settle(c.kind, N / 2, N), north = await need('north'); let H; if (north) { H = new Uint8Array(N * N); H.set(north); H.set(south, north.length) } else H = settle(c.kind)
  send({ kind: c.kind, mask: c.mask, sdf: c.sdf, H, noise: await need('noise') || noise() })
}
if (self.name === 'mate') onmessage = ({ data: { port } }) => { port.onmessage = ({ data: { kind, solid } }) => { send({ inn: distance(solid, 0) }, port); send({ north: settle(kind, 0, N / 2) }, port) }; send({ noise: noise() }, port) }
else lead().catch(e => postMessage({ error: String(e?.message || e) }))
