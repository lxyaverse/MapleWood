// Gets the city ready. This file has no other imports, so it starts while the 3D engine is still downloading, and
// the slow part (what is underfoot, how far the walls are, the first snowfall) runs in a worker instead of freezing the page.
const listeners = new Set(); let got = 0
const tell = (n) => { got = n; for (const f of listeners) f(n) }
async function here() {
  const [{ City }, { SnowGrid }, { noise }] = await Promise.all([import('./city.js'), import('./snow.js'), import('./noise.js')]), res = await fetch('data/city.json')
  if (!res.ok) throw new Error('The city map did not load (' + res.status + ')')
  const d = await res.json(), c = new City(d); return { d, baked: Promise.resolve({ kind: c.kind, mask: c.mask, sdf: c.sdf, H: new SnowGrid(c).H, noise: noise() }) }
}
function away(quiet) {
  return new Promise((ok, no) => {
    const url = new URL('./world.worker.js', import.meta.url), w = new Worker(url, { type: 'module' }); let mate = null, baked, fail; const later = new Promise((a, b) => { baked = a; fail = b }); later.catch(() => {})
    if (navigator.hardwareConcurrency > 2) try { const { port1, port2 } = new MessageChannel(); mate = new Worker(url, { type: 'module', name: 'mate' }); mate.onerror = (e) => { e.preventDefault(); w.postMessage({}) }; mate.postMessage({ port: port2 }, [port2]); w.postMessage({ port: port1 }, [port1]) } catch { }
    w.onmessage = ({ data: m }) => { if (m.n) { if (!quiet) tell(m.n) } else if (m.d) ok({ d: m.d, baked: later }); else if (m.H) { baked(m); w.terminate(); mate?.terminate() } else w.onerror(m) }
    w.onerror = (e) => { const x = new Error(e.error || e.message || 'The map worker did not start'); w.terminate(); mate?.terminate(); no(x); fail(x) }
  })
}
// { d, baked }: the map itself, and a promise for the arrays worked out from it.
const ready = (async () => {
  let w; try { w = await away() } catch { return here() }
  return { d: w.d, baked: w.baked.catch(async () => (await here()).baked) }
})()
ready.catch(() => {})
export function loadWorld(progress) { if (progress) { listeners.add(progress); if (got) progress(got) } return ready }
// Works the arrays out once more, for when the graphics card forgot everything.
export const again = () => away(true).catch(here)
// The sign lettering. Its style sheet does not hold up the page, so wait for that first, but never for long.
export function signFont(ms = 2000) {
  const l = document.getElementById('font'), sheet = !l || l.media === 'all' ? null : new Promise(r => { l.addEventListener('load', r); l.addEventListener('error', r) })
  return Promise.race([(async () => { await sheet; await document.fonts?.load('800 40px Overpass') })().catch(() => {}), new Promise(r => setTimeout(r, ms))])
}
