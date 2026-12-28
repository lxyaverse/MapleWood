// Registers the offline copy, once the page has finished its own loading. onNew runs when a newer version is ready to use.
// On your own computer it stays off, so an edit shows at the next refresh. Add ?offline to the address to try it there.
// Read now, because the page tidies its address later.
const asked = new URLSearchParams(location.search).has('offline'), sw = 'serviceWorker' in navigator ? navigator.serviceWorker : null
// Which copy this page opened from. A newer one can take over before the page is ready to hear about it, so listen from the start.
const first = sw?.controller || null; let changed = false, tell = null
sw?.addEventListener('controllerchange', () => { if (first && !changed) { changed = true; tell?.() } })
export async function keepOffline(onNew) {
  // Inside Discord the game always comes through Discord's proxy, so it keeps no copy there.
  if (window.claude?.use || !sw || !location.protocol.startsWith('http') || /\.discordsays\.com$/.test(location.hostname)) return
  tell = onNew; if (changed) onNew()
  try {
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !asked) { for (const r of await sw.getRegistrations()) await r.unregister(); return }
    const r = await sw.register('sw.js', { updateViaCache: 'none' }); setInterval(() => r.update().catch(() => {}), 36e5)
  } catch { }
}
// Look for a newer version now. The page calls this once the server answers: the check the browser made on its own when the
// page opened fails while the server is still waking up, and would not be tried again for an hour.
export function freshen() { sw?.getRegistration().then(r => r?.update()).catch(() => {}) }
