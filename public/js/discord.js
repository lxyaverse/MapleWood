// Maplewood inside Discord, as an Activity. Discord opens the game on its own address (<app id>.discordsays.com) with a
// frame_id in the link, and everything the game asks for goes through Discord's proxy to this server. On the normal
// website none of this runs, and Discord's SDK is never even downloaded.
export const inDiscord = /\.discordsays\.com$/.test(location.hostname) && new URLSearchParams(location.search).has('frame_id')
let sdk = null, last = '', lastAt = 0, timer = 0

// Signs in through Discord itself, without leaving the game: Discord asks once, the server trades the code for a pass
// to the city, and Discord is told who we are so the game may show what you are doing on your profile.
export async function joinDiscord() {
  const id = location.hostname.split('.')[0], { DiscordSDK } = await import('../vendor/discord-sdk.js')
  sdk = new DiscordSDK(id); await sdk.ready()
  const { code } = await sdk.commands.authorize({ client_id: id, response_type: 'code', state: '', prompt: 'none', scope: ['identify', 'rpc.activities.write'] })
  const r = await fetch('/auth/activity', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) })
  if (!r.ok) throw new Error('sign-in ' + r.status); const a = await r.json()
  await sdk.commands.authenticate({ access_token: a.access_token })
  return { pass: a.pass, user: a.user, instance: sdk.instanceId }
}

// Everyone who opens Maplewood together in one voice channel shares one Activity, so they get one city between them.
export const cityFor = (instance) => { let h = 2166136261; for (const ch of String(instance)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return 'dc-' + (h >>> 0).toString(36) }

// What your Discord profile says you are doing, such as "Studying at Gregory Coffee". Sent only when it changes,
// and at most every five seconds.
export function presence(details, state, size, start) {
  if (!sdk) return; const key = `${details}|${state}|${size}`; if (key === last) return; last = key
  clearTimeout(timer); const send = () => { lastAt = Date.now(); sdk.commands.setActivity({ activity: { type: 0, details, state, timestamps: { start: Math.floor(start / 1000) }, ...(size ? { party: { size: [size, 24] } } : {}) } }).catch(() => {}) }
  const wait = 5000 - (Date.now() - lastAt); if (wait > 0) timer = setTimeout(send, wait); else send()
}

// An Activity cannot open pages itself, so links open in your browser, through Discord, which asks you first.
export function outsideLinks() {
  document.addEventListener('click', (e) => { const a = e.target.closest?.('a[target=_blank]'); if (!a || !sdk || !a.href) return; e.preventDefault(); sdk.commands.openExternalLink({ url: a.href }).catch(() => {}) })
}
