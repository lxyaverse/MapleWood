// Registers the offline copy, once the page has finished its own loading. onNew runs when a newer version is ready to use.
// On your own computer it stays off, so an edit shows at the next refresh. Add ?offline to the address to try it there.
// Read now, because the page tidies its address later.
const asked = new URLSearchParams(location.search).has('offline')
export async function keepOffline(onNew) {
  // Inside Discord the game always comes through Discord's proxy, so it keeps no copy there.
  if (window.claude?.use || !('serviceWorker' in navigator) || !location.protocol.startsWith('http') || /\.discordsays\.com$/.test(location.hostname)) return
  const sw = navigator.serviceWorker, had = !!sw.controller; let told = false
  try {
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !asked) { for (const r of await sw.getRegistrations()) await r.unregister(); return }
    sw.addEventListener('controllerchange', () => { if (had && !told) { told = true; onNew() } })
    const r = await sw.register('sw.js', { updateViaCache: 'none' }); setInterval(() => r.update().catch(() => {}), 36e5)
  } catch { }
}
