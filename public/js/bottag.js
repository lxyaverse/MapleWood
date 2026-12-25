// The little "Bot" name over everyone the game walks around for you, so real players stand out.
import * as THREE from 'three'
let mat = null
export function botTag(w = 1.15, h = .24) {
  if (!mat) { const c = document.createElement('canvas'); c.width = 192; c.height = 64; const g = c.getContext('2d'); g.fillStyle = 'rgba(24,23,22,.7)'; g.beginPath(); g.roundRect(36, 8, 120, 48, 24); g.fill(); g.fillStyle = '#9aa0a6'; g.beginPath(); g.arc(60, 32, 6, 0, 7); g.fill(); g.fillStyle = '#e8e4dc'; g.font = '700 28px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Bot', 104, 34); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; mat = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false }) }
  const s = new THREE.Sprite(mat); s.scale.set(w, h, 1); s.renderOrder = 8; return s
}
