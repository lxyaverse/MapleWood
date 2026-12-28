// One interface, three ways to be together: the live room of a claude.ai page, this game's own server, or alone.
// Each player publishes one small object describing themselves; everyone receives everyone's.
export class Net {
  constructor() { this.id = 'me'; this.peers = new Map(); this.mode = 'solo'; this.mine = {}; this.online = false; this.memo = null; this.onjoin = this.onleave = this.onstatus = this.onadmin = this.onkept = this.onpets = () => {}; this.pets = []; this.yours = null; this.admin = false }
  async connect(code) {
    this.code = code; this.mode = 'connecting'; this.onstatus()
    if (window.claude?.use) return this.viaRoom(code)
    if (location.protocol.startsWith('http')) return this.viaServer(code)
    this.mode = 'solo'; this.onstatus()
  }
  put(id, state, patch) { let p = this.peers.get(id); const fresh = !p; if (!p) this.peers.set(id, p = { id, s: {} }); p.s = patch ? { ...p.s, ...state } : state; for (const k in p.s) if (p.s[k] === null) delete p.s[k]; p.at = performance.now(); if (fresh) this.onjoin(p) }
  drop(id) { const p = this.peers.get(id); if (p) { this.peers.delete(id); this.onleave(p) } }
  set(patch) {
    Object.assign(this.mine, patch)
    if (this.room) this.room.presence(patch).catch(() => {})
    else if (this.ws?.readyState === 1 && this.online) this.ws.send(JSON.stringify(patch))
  }
  async viaRoom(code) {
    let lobby = null; try { lobby = await window.claude.use('room') } catch { }
    if (!lobby) { this.mode = 'solo'; return this.onstatus() }
    let room = lobby; if (code !== 'welcome') { try { room = await lobby.join(code) } catch { } }
    this.room = room; this.mode = 'room'
    room.onPeers(({ joined, updated, left }) => {
      for (const p of [...joined, ...updated]) { if (p.sameTab) { this.id = p.peer; continue } if (p.kind === 'viewer') this.put(p.peer, { ...p.presence }) }
      for (const p of left) this.drop(p.peer)
    }, () => { this.online = false; this.onstatus() })
    room.onConnection(c => { this.online = c; if (c && Object.keys(this.mine).length) room.presence(this.mine).catch(() => {}); this.onstatus() }, () => { this.online = false; this.onstatus() })
  }
  // Settles once we are in, or never will be. A sleeping server can take a while and a few tries to answer.
  viaServer(code) {
    return new Promise(done => { const dial = (tries) => {
      let ws; try { ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/ws?room=' + encodeURIComponent(code) + (this.pass ? '&pass=' + encodeURIComponent(this.pass) : '')) } catch { return done() }
      this.ws = ws; const retry = () => { this.online = false; for (const id of [...this.peers.keys()]) this.drop(id); this.onstatus(); if (tries < 40) setTimeout(dial, Math.min(8000, 800 * 1.5 ** tries), tries + 1); else { this.mode = 'solo'; this.onstatus(); done() } }
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data)
        if (m.t === 'hi') { tries = 0; this.id = m.id; this.admin = !!m.admin; this.mode = 'server'; this.online = true; this.memo = m.memo; this.yours = typeof m.yours === 'string' ? m.yours : null; this.pets = Array.isArray(m.pets) ? m.pets : []; this.onpets(this.pets); this.onkept(null); if (m.kept && typeof m.kept === 'object') for (const [k, v] of Object.entries(m.kept)) this.onkept(k, v?.bk, v?.n); for (const [id, s] of Object.entries(m.peers)) this.put(id, s); if (Object.keys(this.mine).length) ws.send(JSON.stringify(this.mine)); this.onstatus(); done() }
        else if (m.t === 'admin') this.onadmin(m)
        else if (m.t === 'kept') this.onkept(m.k, m.bk, m.n)
        else if (m.t === 'up') { for (const [id, s] of Object.entries(m.up)) if (id !== this.id) this.put(id, s, true); for (const id of m.left) this.drop(id) }
      }
      ws.onclose = (e) => { if (e.code === 4004 || e.code === 4005) { this.closedCity = e.code; this.online = false; this.mode = 'solo'; this.onstatus(); done() } else if (e.code === 4003) { this.kicked = true; this.online = false; this.mode = 'solo'; this.onstatus(); done() } else if (e.code === 4001) { this.full = true; this.online = false; this.onstatus(); done() } else if (e.code === 4401) { this.signin = true; this.online = false; this.mode = 'solo'; for (const id of [...this.peers.keys()]) this.drop(id); this.onstatus(); done() } else retry() }
      ws.onerror = () => {}
    }; dial(0) })
  }
  // Admin commands go to the server, which checks who is asking.
  command(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)) }
}
