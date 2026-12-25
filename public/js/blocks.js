// Building with blocks: nine kinds on a hotbar, a grid of whole metres, and every player's builds drawn together.
// Each player's own blocks travel in their state as a short string: five letters a block, six for the newer kinds.
import * as THREE from 'three'
import { U, dress, pictured, shade } from './materials.js'
import { LEAVES } from './shapes.js'
import { outOfBox } from './solid.js'

// Every look is painted here, sixteen pixels to a side, from a seed: no pictures are loaded.
const rnd = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
const px = (g, x, y, c) => { g.fillStyle = c; g.fillRect(x, y, 1, 1) }
const pick = (R, a) => a[R() * a.length | 0]
const each = (f) => { for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) f(x, y) }
function planks(g, R) { const tone = ['#b9814a', '#ad7642', '#c28a52', '#a46e3c']; for (let r = 0; r < 4; r++) { const c = tone[r], cut = (r % 2 ? 5 : 11); for (let y = r * 4; y < r * 4 + 4; y++) for (let x = 0; x < 16; x++) px(g, x, y, y === r * 4 + 3 ? '#6e4826' : x === cut ? '#7c522c' : R() < .12 ? '#9c6a3a' : c) } }
function speckle(g, R, pal = ['#8c8a86', '#7f7d79', '#9a9893', '#74726e']) { each((x, y) => px(g, x, y, pick(R, pal))); for (let i = 0; i < 6; i++) { const x = R() * 15 | 0, y = R() * 15 | 0; px(g, x, y, '#5f5d5a'); px(g, x + 1, y, '#66645f') } }
function moss(g, R) { speckle(g, R); each((x, y) => { if (R() < .5 - y * .028 + (y < 3 ? .4 : 0)) px(g, x, y, pick(R, ['#6f8f3a', '#5f7f30', '#86a54a'])) }) }
const leaves = (pal) => (g, R) => { each((x, y) => px(g, x, y, R() < .08 ? '#6a4a1c' : pick(R, pal))) }
function brick(g, R) { g.fillStyle = '#d8cfc2'; g.fillRect(0, 0, 16, 16); for (let r = 0; r < 4; r++) for (let b = -1; b < 2; b++) { const x0 = b * 8 + (r % 2 ? 4 : 0), c = pick(R, ['#a8452f', '#b5543a', '#9a3d2a']); for (let y = r * 4; y < r * 4 + 3; y++) for (let x = x0; x < x0 + 7; x++) if (x >= 0 && x < 16) px(g, x, y, R() < .15 ? '#8c3424' : c) } }
function glass(g) { g.clearRect(0, 0, 16, 16); g.fillStyle = 'rgba(200,232,240,.22)'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#e8f6fa'; g.fillRect(0, 0, 16, 1); g.fillRect(0, 15, 16, 1); g.fillRect(0, 0, 1, 16); g.fillRect(15, 0, 1, 16); for (const [x, y] of [[3, 4], [4, 3], [5, 2], [10, 9], [11, 8]]) px(g, x, y, 'rgba(255,255,255,.75)') }
function lantern(g, R) { each((x, y) => px(g, x, y, pick(R, ['#ffcf6a', '#ffc04a', '#ffd98a', '#ffb43c']))); g.fillStyle = '#2b2320'; g.fillRect(0, 0, 16, 2); g.fillRect(0, 14, 16, 2); g.fillRect(0, 0, 2, 16); g.fillRect(14, 0, 2, 16); g.fillRect(7, 0, 2, 16); g.fillRect(0, 7, 16, 2) }
const woodBoards = (tone, cut, line) => (g, R) => { for (let r = 0; r < 4; r++) { const c = tone[r % tone.length], k = (r % 2 ? 4 : 10); for (let y = r * 4; y < r * 4 + 4; y++) for (let x = 0; x < 16; x++) px(g, x, y, y === r * 4 + 3 ? line : x === k ? cut : R() < .1 ? cut : c) } }
function birch(g, R) { each((x, y) => px(g, x, y, pick(R, ['#ece2cb', '#e4d8bd', '#f3ead6']))); for (let i = 0; i < 7; i++) { const y = R() * 16 | 0, x = R() * 13 | 0, w = 2 + (R() * 3 | 0); for (let k = 0; k < w; k++) px(g, x + k, y, '#2f2a26') } }
function cobble(g, R) { each((x, y) => px(g, x, y, '#5d5b57')); for (let i = 0; i < 11; i++) { const cx = R() * 16, cy = R() * 16, r = 2 + R() * 2.2, c = pick(R, ['#8f8d88', '#a19f99', '#7e7c77', '#96938c']); each((x, y) => { const dx = x - cx, dy = y - cy; if (dx * dx + dy * dy < r * r) px(g, x, y, dy < -r * .4 ? '#b4b1aa' : c) }) } }
function sand(g, R) { each((x, y) => px(g, x, y, y % 5 === 4 ? '#c9b07a' : pick(R, ['#e6d3a3', '#dfca95', '#ead9ad']))) }
function tile(g, R) { for (let r = 0; r < 4; r++) for (let x = 0; x < 16; x++) for (let y = r * 4; y < r * 4 + 4; y++) { const k = (x + (r % 2) * 2) % 4, edge = y === r * 4 + 3 || (k === 3 && y > r * 4); px(g, x, y, edge ? '#7d3220' : y === r * 4 ? '#cf6e45' : pick(R, ['#b5532f', '#ab4c2b', '#bd5a34'])) } }
function plaster(g, R) { each((x, y) => px(g, x, y, pick(R, ['#efe9df', '#e9e2d6', '#f4efe7', '#e4dccf']))); for (const [x, y] of [[4, 9], [5, 10], [5, 11], [6, 12]]) px(g, x, y, '#cfc6b8') }
function shelf(g, R) { g.fillStyle = '#8a5a34'; g.fillRect(0, 0, 16, 16); g.fillStyle = '#6e4826'; g.fillRect(0, 7, 16, 2); g.fillRect(0, 15, 16, 1); for (const top of [1, 9]) { let x = 1; while (x < 15) { const w = 1 + (R() * 2 | 0), h = 5 + (R() < .3 ? -1 : 0), c = pick(R, ['#a8452f', '#3f6e8c', '#5f8f3a', '#d9a51f', '#6b4a8a', '#e8dcc0']); g.fillStyle = c; g.fillRect(x, top + 6 - h, w, h); x += w + (R() < .2 ? 1 : 0) } } }
function pumpkin(g, R) { each((x, y) => px(g, x, y, x % 4 === 0 ? '#b85a12' : pick(R, ['#e2801f', '#d87518', '#ea8c2a']))); g.fillStyle = '#4e6b25'; g.fillRect(6, 0, 4, 2) }
function soil(g, R) { each((x, y) => px(g, x, y, y % 4 === 0 ? '#7a5434' : pick(R, ['#5b3b24', '#4e321e', '#644229']))) }
// Plants are drawn on two crossed panes, with see-through gaps.
const stem = (g, top, c = '#5f8f3a') => { for (let y = top; y < 16; y++) px(g, 7, y, c); for (let y = top + 2; y < 16; y += 3) { px(g, 6, y, '#6fa443'); px(g, 5, y - 1, '#6fa443'); px(g, 8, y + 1, '#6fa443'); px(g, 9, y, '#6fa443') } }
const sprout = (g) => { g.clearRect(0, 0, 16, 16); for (let y = 12; y < 16; y++) px(g, 7, y, '#5f8f3a'); for (const [x, y] of [[5, 11], [6, 12], [8, 12], [9, 11], [4, 11], [10, 11]]) px(g, x, y, '#7cb84a') }
const PLANTS = {
  sun: [sprout, (g) => { g.clearRect(0, 0, 16, 16); stem(g, 5); g.fillStyle = '#7cb84a'; g.fillRect(6, 3, 3, 3) }, (g) => { g.clearRect(0, 0, 16, 16); stem(g, 6); g.fillStyle = '#f2c230'; g.fillRect(4, 0, 7, 7); g.fillStyle = '#ffd95a'; g.fillRect(5, 1, 5, 5); g.fillStyle = '#6b4220'; g.fillRect(6, 2, 3, 3) }],
  lav: [sprout, (g) => { g.clearRect(0, 0, 16, 16); for (const x of [4, 7, 10]) for (let y = 7 + (x % 3); y < 16; y++) px(g, x, y, '#6f9a52') }, (g, R) => { g.clearRect(0, 0, 16, 16); for (const x of [3, 5, 7, 9, 11, 13]) { const top = 3 + (R() * 4 | 0); for (let y = top; y < 16; y++) px(g, x, y, y < top + 5 ? pick(R, ['#9a7fd1', '#8a6cc4', '#b39ae0']) : '#6f9a52') } }],
  berry: [sprout, (g, R) => { g.clearRect(0, 0, 16, 16); each((x, y) => { if (y > 8 && Math.abs(x - 7.5) < 7 - (15 - y) * .4 && R() < .8) px(g, x, y, pick(R, ['#5f8f3a', '#6fa443', '#4e7a2f'])) }); for (const [x, y] of [[4, 10], [10, 11], [7, 9]]) px(g, x, y, '#fff6e0') }, (g, R) => { g.clearRect(0, 0, 16, 16); each((x, y) => { if (y > 7 && Math.abs(x - 7.5) < 7.5 - (15 - y) * .4 && R() < .85) px(g, x, y, pick(R, ['#5f8f3a', '#6fa443', '#4e7a2f'])) }); for (const [x, y] of [[3, 11], [6, 9], [10, 10], [12, 13], [7, 13], [4, 14]]) { g.fillStyle = '#d8323a'; g.fillRect(x, y, 2, 2); px(g, x, y, '#ff7a7a') } }],
}
const sapling = (g, R) => { g.clearRect(0, 0, 16, 16); for (let y = 8; y < 16; y++) px(g, 7, y, '#6b4a2c'); px(g, 8, 12, '#6b4a2c'); px(g, 9, 11, '#6b4a2c'); each((x, y) => { const dx = x - 7.5, dy = y - 5.5; if (dx * dx + dy * dy * 1.3 < 18 && R() < .85) px(g, x, y, pick(R, ['#e0a531', '#f0bf45', '#c9861f', '#d07a2e'])) }) }
const NAMES = { sun: 'Sunflower', lav: 'Lavender', berry: 'Strawberries' }, SEEDS = { sun: 'Sunflower seeds', lav: 'Lavender seeds', berry: 'Strawberry seeds' }, STAGES = ['sprout', 'growing', 'ready to pick']
// Doors: the lower half has the handle, the upper half a little window.
const doorBoards = (g, R) => { const tone = ['#b07a45', '#a87242', '#b8834c']; each((x, y) => px(g, x, y, x % 4 === 3 ? '#7c522c' : R() < .08 ? '#93633a' : tone[(x / 4 | 0) % 3])); g.fillStyle = '#6e4826'; g.fillRect(0, 0, 1, 16); g.fillRect(15, 0, 1, 16) }
const doorLow = (g, R) => { doorBoards(g, R); g.fillStyle = '#6e4826'; g.fillRect(0, 15, 16, 1); g.fillRect(1, 7, 14, 1); g.fillStyle = '#d9a51f'; g.fillRect(12, 2, 2, 2); px(g, 12, 4, '#8a6a12') }
const doorHigh = (g, R) => { doorBoards(g, R); g.fillStyle = '#6e4826'; g.fillRect(0, 0, 16, 1); g.fillRect(2, 3, 12, 7); g.fillStyle = '#bfe0ea'; g.fillRect(3, 4, 4, 5); g.fillRect(9, 4, 4, 5); px(g, 3, 4, '#eef9fc'); px(g, 9, 4, '#eef9fc'); px(g, 4, 5, '#eef9fc') }
const rug = (a, b, c) => (g, R) => each((x, y) => { const e = Math.min(x, y, 15 - x, 15 - y); px(g, x, y, e === 0 ? c : e === 1 ? b : (x + y) % 6 === 0 || (x - y + 18) % 6 === 0 ? b : R() < .1 ? c : a) })
const wool = (a, b, c) => (g, R) => each((x, y) => px(g, x, y, (x + (y >> 1 & 1) * 2) % 4 === 0 ? b : R() < .14 ? c : a))
// A hearth: a stone box with a fire in it. Only the flames glow.
function hearth(g, R) { each((x, y) => px(g, x, y, pick(R, ['#8f8d88', '#7f7d79', '#9a9893', '#74726e']))); g.fillStyle = '#5f5d5a'; g.fillRect(0, 4, 16, 1); g.fillStyle = '#22160f'; g.fillRect(3, 6, 10, 10)
  for (let y = 7; y < 16; y++) for (let x = 3; x < 13; x++) { const heat = (y - 6) / 9 - Math.abs(x - 7.5) / 9 + R() * .35; if (heat > .5) px(g, x, y, heat > .95 ? '#ffe08a' : heat > .72 ? '#ffb43c' : '#e8701c') } g.fillStyle = '#5a3a22'; g.fillRect(4, 14, 8, 2); px(g, 5, 13, '#6b4a2c'); px(g, 10, 13, '#6b4a2c') }
function windowPane(g) { g.clearRect(0, 0, 16, 16); g.fillStyle = 'rgba(200,232,240,.24)'; g.fillRect(1, 1, 14, 14); g.fillStyle = '#5a3a22'; g.fillRect(0, 0, 16, 2); g.fillRect(0, 14, 16, 2); g.fillRect(0, 0, 2, 16); g.fillRect(14, 0, 2, 16); g.fillRect(7, 0, 2, 16); g.fillRect(0, 7, 16, 2); for (const [x, y] of [[3, 4], [4, 3], [10, 11], [11, 10]]) px(g, x, y, '#eef9fc') }
function stoneBricks(g, R) { g.fillStyle = '#5f5d5a'; g.fillRect(0, 0, 16, 16); for (let r = 0; r < 2; r++) for (let b = -1; b < 2; b++) { const x0 = b * 8 + (r % 2 ? 4 : 0); for (let y = r * 8; y < r * 8 + 7; y++) for (let x = x0; x < x0 + 7; x++) if (x >= 0 && x < 16) px(g, x, y, y === r * 8 ? '#a19f99' : R() < .2 ? '#7f7d79' : pick(R, ['#8f8d88', '#96938c', '#8a8883'])) } }
// Fairy lights on a dark green strand, drawn on crossed panes. Only the bulbs glow.
function lights(g, R) { g.clearRect(0, 0, 16, 16); const C = ['#ff5a4a', '#ffd45a', '#5aa0ff', '#6ae06a', '#ff8ad0']; for (let x = 0; x < 16; x++) { const y = Math.round(3 + Math.sin(x / 15 * Math.PI) * 3), y2 = Math.round(10 + Math.sin(x / 15 * Math.PI) * 3); px(g, x, y, '#2f4a2a'); px(g, x, y2, '#2f4a2a') } let k = R() * 5 | 0; for (const x of [1, 5, 9, 13]) { const y = Math.round(3 + Math.sin(x / 15 * Math.PI) * 3) + 1; g.fillStyle = C[k++ % 5]; g.fillRect(x, y, 2, 2) } for (const x of [3, 7, 11, 15]) { const y = Math.round(10 + Math.sin(x / 15 * Math.PI) * 3) + 1; g.fillStyle = C[k++ % 5]; g.fillRect(x - 1, y, 2, 2) } }
function gift(g, R) { each((x, y) => px(g, x, y, R() < .1 ? '#a8382c' : pick(R, ['#c0443a', '#b83e34', '#c94b40']))); g.fillStyle = '#e8b83a'; g.fillRect(7, 0, 2, 16); g.fillRect(0, 7, 16, 2); g.fillStyle = '#f6d36a'; g.fillRect(7, 0, 1, 16); g.fillRect(0, 7, 16, 1) }
// Water: see-through blue with lighter ripples. Its picture drifts slowly, so the surface seems to move.
function water(g, R) { g.clearRect(0, 0, 16, 16); each((x, y) => { const w = Math.sin((x + y * .5) * .9) + Math.sin((x * .4 - y) * 1.3); px(g, x, y, w > 1.35 ? 'rgba(222,240,250,.86)' : w > .7 ? 'rgba(124,182,216,.8)' : pick(R, ['rgba(52,110,160,.7)', 'rgba(46,100,150,.7)', 'rgba(58,118,168,.7)'])) }) }
// Flames for a campfire, drawn again every few frames so they flicker. They fill the top twelve rows; the logs under them use the rest.
function flames(g, R, t = 0) {
  g.clearRect(0, 0, 16, 12)
  for (let y = 0; y < 12; y++) { const k = (y + 1) / 12, sway = Math.sin(t * 5 + y * .7) * (1 - k) * 1.4, w = (1.2 + 5.8 * k) * (.85 + .15 * Math.sin(t * 11 + y))
    for (let x = 0; x < 16; x++) { const d = Math.abs(x + .5 - 8 - sway) / w; if (d > 1 || (d > .6 && R() < .3) || (k < .35 && R() < .35)) continue; px(g, x, y, d < .4 && k > .3 ? (k > .7 ? '#fff0b0' : '#ffd25e') : d < .75 ? '#f7962e' : '#e0502a') } }
}
function campfire(g, R) { flames(g, R, 0); for (let y = 12; y < 16; y++) for (let x = 0; x < 16; x++) px(g, x, y, pick(R, ['#5a3a22', '#4a2f1b', '#654229', '#3e2716'])) }
// Bark, with the grain running along the log.
function bark(g, R) { each((x, y) => px(g, x, y, y % 4 === 0 ? '#3b2516' : (x * 7 + y * 3) % 11 === 0 ? '#2f1d11' : pick(R, ['#5a3a22', '#654229', '#4f331e', '#6b4a2c']))) }
function hay(g, R) { each((x, y) => px(g, x, y, (y === 6 || y === 9) ? '#8a6a2a' : pick(R, x % 3 ? ['#d9b04a', '#e2bc58'] : ['#c89a35', '#d0a43e']))) }
export const BLOCKS = [
  { k: 'plank', n: 'Maple planks', paint: planks },
  { k: 'stone', n: 'River stone', paint: (g, R) => speckle(g, R) },
  { k: 'moss', n: 'Mossy stone', paint: moss },
  { k: 'gold', n: 'Golden leaves', paint: leaves(LEAVES[0]) },
  { k: 'bloom', n: 'Blossom', paint: leaves(LEAVES[2]) },
  { k: 'brick', n: 'Red brick', paint: brick },
  { k: 'glass', n: 'Glass', paint: glass, glass: true },
  { k: 'lamp', n: 'Lantern', paint: lantern, glow: true },
  { k: 'hay', n: 'Hay bale', paint: hay, snd: 'soft' },
  { k: 'birch', n: 'Birch log', paint: birch },
  { k: 'walnut', n: 'Walnut planks', paint: woodBoards(['#5a3a22', '#4f321d', '#63412a', '#553620'], '#3b2414', '#2e1c10') },
  { k: 'cobble', n: 'Cobblestone', paint: cobble, snd: 'stone' },
  { k: 'sand', n: 'Sandstone', paint: sand, snd: 'stone' },
  { k: 'tile', n: 'Roof tiles', paint: tile, snd: 'stone' },
  { k: 'plaster', n: 'White plaster', paint: plaster, snd: 'stone' },
  { k: 'shelf', n: 'Bookshelf', paint: shelf },
  { k: 'pumpkin', n: 'Pumpkin', paint: pumpkin, snd: 'soft' },
  { k: 'rust', n: 'Rust leaves', paint: leaves(LEAVES[1]), snd: 'leaf' },
  { k: 'soil', n: 'Garden soil', paint: soil, snd: 'soft' },
  ...Object.entries(PLANTS).flatMap(([k, list]) => list.map((paint, stage) => ({ k: k + stage, n: stage ? `${NAMES[k]}, ${STAGES[stage]}` : SEEDS[k], paint, plant: k, stage, snd: 'plant' }))),
  // Half blocks: walk up them without jumping, and sit on them like a bench.
  { k: 'pslab', n: 'Maple slab', paint: planks, h: .5 },
  { k: 'sslab', n: 'Stone slab', paint: (g, R) => speckle(g, R), h: .5, snd: 'stone' },
  { k: 'bslab', n: 'Brick slab', paint: brick, h: .5, snd: 'stone' },
  // A sapling grows into a small tree made of blocks while you focus.
  { k: 'sapling', n: 'Maple sapling', paint: sapling, plant: 'tree', stage: 0, snd: 'plant' },
  // Doors swing open as anyone walks up, and never block the way. Placing one puts its upper half on top.
  { k: 'door', n: 'Maple door', paint: doorLow, door: 'x' },
  { k: 'doorz', n: 'Maple door', paint: doorLow, door: 'z', hide: true },
  { k: 'doorup', n: 'Maple door, upper half', paint: doorHigh, door: 'x', up: true, hide: true },
  { k: 'doorupz', n: 'Maple door, upper half', paint: doorHigh, door: 'z', up: true, hide: true },
  // Rugs: flat on the floor, to walk on.
  { k: 'rugred', n: 'Red rug', paint: rug('#a8452f', '#e0b04a', '#7d3220'), h: .0625, snd: 'soft' },
  { k: 'rugcream', n: 'Cream rug', paint: rug('#e9dfc8', '#b5543a', '#c9bc9e'), h: .0625, snd: 'soft' },
  { k: 'rugsage', n: 'Sage rug', paint: rug('#7f9a6a', '#e9dfc8', '#5f7a4f'), h: .0625, snd: 'soft' },
  // A fence post joins up with the fences beside it.
  { k: 'fence', n: 'Maple fence', paint: planks, fence: true },
  { k: 'wcream', n: 'Cream wool', paint: wool('#ece4d2', '#d8cdb5', '#f6f0e2'), snd: 'soft' },
  { k: 'wsage', n: 'Sage wool', paint: wool('#8faa78', '#76925f', '#a2bb8c'), snd: 'soft' },
  { k: 'wsky', n: 'Sky wool', paint: wool('#8fb4d8', '#7399c0', '#a6c5e2'), snd: 'soft' },
  { k: 'wrose', n: 'Rose wool', paint: wool('#e0a2ae', '#c98794', '#ebb7c1'), snd: 'soft' },
  { k: 'wcoal', n: 'Charcoal wool', paint: wool('#4a4644', '#3a3634', '#5a5654'), snd: 'soft' },
  // Furniture for a study room of your own: tables join into a long desk, and a chair faces the way you look as you put it down.
  { k: 'table', n: 'Walnut table', paint: woodBoards(['#5a3a22', '#4f321d', '#63412a', '#553620'], '#3b2414', '#2e1c10'), shape: 'table', h: .95, table: true },
  ...[0, 1, 2, 3].map(r => ({ k: 'chair' + r, n: 'Maple chair', paint: planks, shape: 'chair', h: .5, rot: r, turn: 0, hide: r > 0 })),
  // Smoke from a hearth rises out of the top of a chimney built straight over it.
  { k: 'hearth', n: 'Stone hearth', paint: hearth, glow: true, hot: true, snd: 'stone' },
  { k: 'window', n: 'Window', paint: windowPane, glass: true },
  { k: 'sbrick', n: 'Stone bricks', paint: stoneBricks, snd: 'stone' },
  { k: 'lights', n: 'Fairy lights', paint: lights, cross: true, glow: true, hot: true, snd: 'glass' },
  { k: 'gift', n: 'Gift box', paint: gift, snd: 'soft' },
  // Stairs rise away from you as you put them down: walk up them a half step at a time, or line a roof with them.
  ...[0, 1, 2, 3].map(r => ({ k: 'pstair' + r, n: 'Maple stairs', paint: planks, shape: 'stairs', h: .5, rot: r, turn: Math.PI, stairs: true, hide: r > 0 })),
  ...[0, 1, 2, 3].map(r => ({ k: 'tstair' + r, n: 'Roof tile stairs', paint: tile, shape: 'stairs', h: .5, rot: r, turn: Math.PI, stairs: true, snd: 'stone', hide: r > 0 })),
  // Water for ponds and fountains: wade through it, slowly. Ring it with blocks to hold it in.
  { k: 'water', n: 'Water', paint: water, glass: true, water: true, snd: 'water' },
  // A campfire to gather round, and log benches to sit on beside it.
  { k: 'campfire', n: 'Campfire', paint: campfire, shape: 'fire', glow: true, hot: true, cut: true, pic: true, snd: 'wood' },
  ...[0, 1, 2, 3].map(r => ({ k: 'log' + r, n: 'Log bench', paint: bark, shape: 'log', h: .45, rot: r, turn: 0, snd: 'wood', hide: r > 0 })),
]
// What each sort sounds like when it goes down: [pitch, sharpness, length, loudness, filter].
export const SND = { water: [760, .7, .24, .26, 'lowpass'], wood: [520, 1.2, .07, .3, 'lowpass'], stone: [1150, 2.4, .05, .3, 'bandpass'], leaf: [3200, .7, .09, .13, 'highpass'], glass: [2600, 6, .08, .24, 'bandpass'], soft: [360, .8, .1, .24, 'lowpass'], plant: [2400, .6, .06, .1, 'highpass'] }
for (const b of BLOCKS) b.snd ||= b.glass || b.glow ? 'glass' : /gold|bloom/.test(b.k) ? 'leaf' : /stone|moss|brick/.test(b.k) ? 'stone' : 'wood'
export const SOIL = BLOCKS.findIndex(b => b.k === 'soil'), isPlant = (t) => !!BLOCKS[t]?.plant, DOOR = BLOCKS.findIndex(b => b.k === 'door'), FENCE = BLOCKS.findIndex(b => b.k === 'fence')
// Which kind a door half turns into for a given way of facing, and which kind stands for it in the box and the hotbar.
export const CHAIR = BLOCKS.findIndex(b => b.k === 'chair0'), HEARTH = BLOCKS.findIndex(b => b.k === 'hearth'), WATER = BLOCKS.findIndex(b => b.k === 'water'), GIFT = BLOCKS.findIndex(b => b.k === 'gift')
// The box of blocks in four parts.
export const CATS = ['Blocks', 'Slabs and stairs', 'Home', 'Garden and outdoors']
const WINDOW = BLOCKS.findIndex(b => b.k === 'window'), LAMP = BLOCKS.findIndex(b => b.k === 'lamp'), CAMPFIRE = BLOCKS.findIndex(b => b.k === 'campfire')
export const catOf = (t) => { const b = BLOCKS[t]; return b.plant || b.water || b.k === 'soil' || b.k === 'campfire' || b.shape === 'log' ? 3 : b.h === .5 && !b.shape || b.stairs ? 1 : b.door || b.shape || b.h < .1 || b.fence || b.cross || b.glow || /shelf|pumpkin|gift|window/.test(b.k) ? 2 : 0 }
export const doorFor = (t, alongX) => BLOCKS[t]?.door ? DOOR + (BLOCKS[t].up ? 2 : 0) + (alongX ? 0 : 1) : t, kindOf = (t) => BLOCKS[t]?.door ? DOOR : BLOCKS[t]?.rot !== undefined ? t - BLOCKS[t].rot : isPlant(t) ? t - BLOCKS[t].stage : t
// Turned for someone looking along yaw: a chair faces the way you look (put it in front of a desk and it faces the desk), stairs rise away from you.
export const chairFor = (t, yaw) => BLOCKS[t]?.rot !== undefined ? t - BLOCKS[t].rot + ((Math.round((yaw + BLOCKS[t].turn) / (Math.PI / 2)) % 4) + 4) % 4 : t
// A block turned a quarter round k times along with everything around it: chairs and stairs turn, doors swap sides.
export const turned = (t, k) => { const b = BLOCKS[t]; if (!(k & 3) || !b) return t; if (b.rot !== undefined) return t - b.rot + (b.rot + k) % 4; if (b.door && k % 2) return b.door === 'x' ? t + 1 : t - 1; return t }
// Which way each turn of stairs rises.
const RISE = [[0, 1], [1, 0], [0, -1], [-1, 0]]
const solid = (t) => !BLOCKS[t].plant && !BLOCKS[t].door && !BLOCKS[t].cross && !BLOCKS[t].water
// Rugs lie under things: a rug and a block can share a cell.
export const isFlat = (t) => (BLOCKS[t]?.h || 1) < .1
// The hotbar starts with these; the rest are in the box of blocks.
export const PICKS = [...BLOCKS.map((b, i) => i).filter(i => !BLOCKS[i].plant && !BLOCKS[i].hide), ...BLOCKS.map((b, i) => i).filter(i => BLOCKS[i].plant && BLOCKS[i].stage === 0)], heightOf = (t) => BLOCKS[t]?.h || 1
export const MAX_BLOCKS = 400, TOP = 24
const canvases = BLOCKS.map((b, i) => { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); b.paint(g, rnd(i * 7919 + 17)); return c })
// One colour for each, for the map: the average of its picture.
export const TINT = canvases.map(c => { const d = c.getContext('2d').getImageData(0, 0, 16, 16).data; let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++ } n ||= 1; return `rgb(${r / n | 0},${g / n | 0},${b / n | 0})` })

// A small cube for the hotbar: the top, then the two sides a little darker.
export function icon(i, size = 48) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), t = canvases[BLOCKS[i].plant && BLOCKS[i].plant !== 'tree' ? i - BLOCKS[i].stage + 2 : i], s = size / 48; g.imageSmoothingEnabled = false
  if (BLOCKS[i].door) { g.drawImage(canvases[i + 2], 13 * s, 2 * s, 22 * s, 22 * s); g.drawImage(canvases[i], 13 * s, 24 * s, 22 * s, 22 * s); return c }
  if (BLOCKS[i].stairs) { g.fillStyle = '#2e1c10'; g.fillRect(5 * s, 23 * s, 38 * s, 21 * s); g.fillRect(23 * s, 5 * s, 20 * s, 20 * s); g.drawImage(t, 6 * s, 24 * s, 36 * s, 19 * s); g.drawImage(t, 24 * s, 6 * s, 18 * s, 18 * s); return c }
  if (BLOCKS[i].pic) { g.drawImage(t, 4 * s, 4 * s, 40 * s, 40 * s); return c }
  if (BLOCKS[i].shape === 'chair' || BLOCKS[i].table) { const P = BLOCKS[i].table ? [[2, 12, 44, 6], [20, 18, 8, 22], [12, 40, 24, 4]] : [[12, 2, 6, 40], [12, 22, 26, 6], [32, 22, 6, 18], [12, 26, 4, 16]], dark = BLOCKS[i].table ? '#2e1c10' : '#6e4826', light = BLOCKS[i].table ? '#5a3a22' : '#b9814a'; g.fillStyle = dark; for (const [x, y, w, h] of P) g.fillRect((x - 1) * s, (y - 1) * s, (w + 2) * s, (h + 2) * s); g.fillStyle = light; for (const [x, y, w, h] of P) g.fillRect(x * s, y * s, w * s, h * s); return c }
  if (BLOCKS[i].fence) { g.fillStyle = '#6e4826'; for (const [x, y, w, h] of [[9, 4, 8, 40], [31, 4, 8, 40], [4, 13, 40, 7], [4, 27, 40, 7]]) g.fillRect(x * s, y * s, w * s, h * s); g.fillStyle = '#b9814a'; for (const [x, y, w, h] of [[10, 5, 6, 38], [32, 5, 6, 38], [5, 14, 38, 5], [5, 28, 38, 5]]) g.fillRect(x * s, y * s, w * s, h * s); return c }
  if (BLOCKS[i].h) { const h = BLOCKS[i].h, dr = 24 * (1 - h); for (const [m, dark] of [[[1.25, .625, -1.25, .625, 24, 4 + dr], 0], [[1.25, .625, 0, 1.375 * h, 4, 14 + dr], .18], [[1.25, -.625, 0, 1.375 * h, 24, 24 + dr], .36]]) { g.setTransform(m[0] * s, m[1] * s, m[2] * s, m[3] * s, m[4] * s, m[5] * s); g.drawImage(t, 0, 0); if (dark) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(20,12,6,${dark})`; g.fillRect(0, 0, 16, 16); g.globalCompositeOperation = 'source-over' } } return c }
  if (BLOCKS[i].cross) { g.drawImage(t, 4 * s, 4 * s, 40 * s, 40 * s); return c }
  if (BLOCKS[i].plant) { g.drawImage(t, 6 * s, 4 * s, 36 * s, 36 * s); g.fillStyle = '#6b4a2c'; g.fillRect(8 * s, 38 * s, 32 * s, 6 * s); return c }
  for (const [m, dark] of [[[1.25, .625, -1.25, .625, 24, 4], 0], [[1.25, .625, 0, 1.375, 4, 14], .18], [[1.25, -.625, 0, 1.375, 24, 24], .36]]) { g.setTransform(m[0] * s, m[1] * s, m[2] * s, m[3] * s, m[4] * s, m[5] * s); g.drawImage(t, 0, 0); if (dark) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(20,12,6,${dark})`; g.fillRect(0, 0, 16, 16); g.globalCompositeOperation = 'source-over' } }
  return c
}

// Five letters a block: x and z in 10 bits each, the height in 5, the kind in 5. Kinds past 31 come after a ~, six letters each, the kind in 11 bits.
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', IDX = Object.fromEntries([...ABC].map((c, i) => [c, i]))
export function pack(list) { let s = '', more = ''; for (const [x, y, z, t] of list) { if (t < 32) { const v = ((x + 512) & 1023) * 1048576 + ((z + 512) & 1023) * 1024 + (y & 31) * 32 + (t & 31); for (let k = 4; k >= 0; k--) s += ABC[(v >> (6 * k)) & 63] } else { let v = ((((x + 512) & 1023) * 1024 + ((z + 512) & 1023)) * 32 + (y & 31)) * 2048 + (t & 2047), c = ''; for (let k = 0; k < 6; k++) { c = ABC[v % 64] + c; v = Math.floor(v / 64) } more += c } } return more ? s + '~' + more : s }
export function unpack(s) {
  const out = []; if (typeof s !== 'string') return out
  const [a, b = ''] = s.split('~'), add = (x, y, z, t) => { if (Math.abs(x) <= 505 && Math.abs(z) <= 505 && y <= TOP && t < BLOCKS.length) out.push([x, y, z, t]) }
  for (let i = 0; i + 5 <= a.length && out.length < MAX_BLOCKS; i += 5) { let v = 0, ok = true; for (let k = 0; k < 5; k++) { const d = IDX[a[i + k]]; if (d === undefined) { ok = false; break } v = v * 64 + d } if (!ok) continue
    add(Math.floor(v / 1048576) - 512, (v >> 5) & 31, (Math.floor(v / 1024) & 1023) - 512, v & 31) }
  for (let i = 0; i + 6 <= b.length && out.length < MAX_BLOCKS; i += 6) { let v = 0, ok = true; for (let k = 0; k < 6; k++) { const d = IDX[b[i + k]]; if (d === undefined) { ok = false; break } v = v * 64 + d } if (!ok) continue
    const t = v % 2048; v = Math.floor(v / 2048); const y = v % 32; v = Math.floor(v / 32); add(Math.floor(v / 1024) - 512, y, (v % 1024) - 512, t) }
  return out
}
const key = (x, y, z) => ((x + 512) * 1024 + (z + 512)) * 32 + y, col = (x, z) => (x + 512) * 1024 + (z + 512)

const GEO = new THREE.BoxGeometry(1, 1, 1).translate(.5, .5, .5), M = new THREE.Matrix4(), M2 = new THREE.Matrix4()
// A part-height block, with its sides showing the lower part of the picture.
const SLABS = {}, slab = (h) => SLABS[h] ||= (() => { const g = new THREE.BoxGeometry(1, h, 1).translate(.5, h / 2, .5), uv = g.attributes.uv; for (const f of [0, 1, 4, 5]) for (let j = 0; j < 4; j++) uv.setY(f * 4 + j, uv.getY(f * 4 + j) * h); return g })()
// Several boxes as one shape, the picture laid on at one pixel to a sixteenth of a metre.
function boxes(list) {
  const pos = [], nor = [], uv = [], idx = []; for (const [w, h, d, x, y, z] of list) { const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z), p = g.attributes.position, n = g.attributes.normal, base = pos.length / 3
    for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), ny = n.getY(i), nx = n.getX(i); pos.push(X, Y, Z); nor.push(nx, ny, n.getZ(i)); uv.push(...(Math.abs(ny) > .5 ? [X, Z] : Math.abs(nx) > .5 ? [Z, Y] : [X, Y])) } for (const i of g.index.array) idx.push(base + i) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g
}
const DOORG = boxes([[1, 1, .14, .5, .5, .5]]), POSTG = boxes([[.25, 1, .25, .5, .5, .5]]), RAILG = boxes([[1, .12, .09, 1, .4, .5], [1, .12, .09, 1, .78, .5]])
const SHAPES = { chair: boxes([[.76, .1, .76, .5, .45, .5], [.1, .4, .1, .17, .2, .17], [.1, .4, .1, .83, .2, .17], [.1, .4, .1, .17, .2, .83], [.1, .4, .1, .83, .2, .83], [.76, .62, .1, .5, .81, .83]]),
  table: boxes([[1, .1, 1, .5, .9, .5], [.16, .85, .16, .5, .425, .5], [.56, .06, .56, .5, .03, .5]]),
  stairs: boxes([[1, .5, 1, .5, .25, .5], [1, .5, .5, .5, .75, .75]]), log: boxes([[1, .44, .34, .5, .22, .5], [1, .3, .48, .5, .2, .5]]),
  // Logs laid crosswise under two crossed panes of flame. The logs take the bottom rows of the picture and the flames the rest.
  fire: (() => { const logs = boxes([[.82, .18, .2, .5, .09, .3], [.82, .18, .2, .5, .09, .7], [.2, .18, .82, .3, .27, .5], [.2, .18, .82, .7, .27, .5]]), uv = logs.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * .25)
    const a = .2, b = .8, y0 = .16, y1 = .95, fp = [a, y0, a, b, y0, b, b, y1, b, a, y1, a, a, y0, b, b, y0, a, b, y1, a, a, y1, b], lp = [...logs.attributes.position.array], base = lp.length / 3, g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([...lp, ...fp], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([...logs.attributes.normal.array, ...Array.from({ length: 8 }, () => [0, 1, 0]).flat()], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([...uv.array, 0, .25, 1, .25, 1, 1, 0, 1, 0, .25, 1, .25, 1, 1, 0, 1], 2)); g.setIndex([...logs.index.array, ...[0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7].map(i => i + base)]); return g })() }
// The water's surface sits a little below the top of its cell; its sides show only where open air is next to it.
const WATERG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(.5, .88, .5), SKIRTG = new THREE.PlaneGeometry(1, .88).rotateY(Math.PI).translate(.5, .44, 0), SIDES = [[0, -1], [-1, 0], [0, 1], [1, 0]]
const geoOf = (b) => b.water ? WATERG : b.plant || b.cross ? CROSS : b.door ? DOORG : b.fence ? POSTG : b.shape ? SHAPES[b.shape] : b.h ? slab(b.h) : GEO
// Two panes crossing corner to corner, lit from above so both sides look alike.
const CROSS = (() => { const g = new THREE.BufferGeometry(), a = .08, b = .92, p = [a, 0, a, b, 0, b, b, 1, b, a, 1, a, a, 0, b, b, 0, a, b, 1, a, a, 1, b]; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 8 }, () => [0, 1, 0]).flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); return g })()
// Soft grey puffs that drift up and away on the wind, and stop at any block in their way.
class Smoke {
  constructor(scene) {
    const n = this.n = 200; this.p = new Float32Array(n * 3); this.l = new Float32Array(n * 2); this.v = new Float32Array(n * 2); this.i = 0; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('l', new THREE.BufferAttribute(this.l, 2)); this.u = { px: { value: 700 }, night: U.uNight }
    this.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u,
      vertexShader: 'attribute vec2 l; uniform float px; varying float a; void main(){ vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; float age = 1. - l.x; a = l.x > 0. ? smoothstep(0., .08, age) * l.x * .5 : 0.; gl_PointSize = l.x > 0. ? min((.35 + age * 1.2) * l.y * px / -m.z, 220.) : 0.; }',
      fragmentShader: `uniform float night; varying float a; void main(){ vec2 q = abs(gl_PointCoord - .5) * 2.; if (max(q.x, q.y) > .8 || a <= .01) discard; gl_FragColor = vec4(vec3(.74, .72, .7) * (1. - night * .65), a);
#include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` })); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m)
  }
  add(x, y, z) { const i = this.i = (this.i + 1) % this.n; this.p.set([x + (Math.random() - .5) * .3, y, z + (Math.random() - .5) * .3], i * 3); this.l[i * 2] = 1; this.l[i * 2 + 1] = .8 + Math.random() * .5; this.v[i * 2] = (Math.random() - .5) * .15; this.v[i * 2 + 1] = (Math.random() - .5) * .15 }
  update(dt, blocked) { const { p, l, v, n } = this; for (let i = 0; i < n; i++) { if (l[i * 2] <= 0) continue; l[i * 2] -= dt / 6; const j = i * 3; p[j] += (v[i * 2] + .18) * dt; p[j + 1] += (.45 + l[i * 2] * .3) * dt; p[j + 2] += v[i * 2 + 1] * dt; if (blocked(p[j], p[j + 1], p[j + 2])) l[i * 2] = 0 } this.m.geometry.attributes.position.needsUpdate = this.m.geometry.attributes.l.needsUpdate = true }
}
export class Builds {
  constructor(scene) {
    this.scene = scene; this.owners = new Map(); this.names = new Map(); this.cells = new Map(); this.flats = new Map(); this.cols = new Map(); this.stairs = new Map(); this.count = 0
    this.mats = BLOCKS.map((b, i) => { const t = new THREE.CanvasTexture(canvases[i]); t.magFilter = t.minFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = false; return pictured(dress(new THREE.MeshStandardMaterial({ map: t, roughness: b.glass ? .12 : .88, transparent: !!b.glass, depthWrite: !b.glass, alphaTest: b.plant || b.cross || b.cut ? .5 : 0, side: b.glass || b.plant || b.cross || b.cut ? THREE.DoubleSide : THREE.FrontSide }), { cap: 0, glow: b.hot ? -2.4 : b.glow ? 1.6 : 0 })) })
    this.meshes = BLOCKS.map((b, i) => this.mesh(i, b.plant || b.door || b.h < .1 ? 32 : 64)); this.rails = this.mesh(FENCE, 64, RAILG); this.doorA = new Map(); this.doorList = []; this.hearths = []; this.fireNear = 0; this.skirts = this.mesh(WATER, 64, SKIRTG)
    // Windows with a lantern or hearth near them glow warm at night: the same glass, with light from inside on the panes.
    const warm = document.createElement('canvas'); warm.width = warm.height = 16; const wg = warm.getContext('2d'); wg.fillStyle = '#000'; wg.fillRect(0, 0, 16, 16); wg.fillStyle = '#ffc274'; for (const [x, y] of [[2, 2], [9, 2], [2, 9], [9, 9]]) wg.fillRect(x, y, 5, 5); wg.fillStyle = '#ffe0a8'; for (const [x, y] of [[3, 3], [10, 3], [3, 10], [10, 10]]) wg.fillRect(x, y, 2, 1)
    const wt = new THREE.CanvasTexture(warm); wt.magFilter = wt.minFilter = THREE.NearestFilter; wt.generateMipmaps = false; this.litMat = this.mats[WINDOW].clone(); this.litMat.onBeforeCompile = this.mats[WINDOW].onBeforeCompile; this.litMat.customProgramCacheKey = this.mats[WINDOW].customProgramCacheKey; this.litMat.emissive = new THREE.Color('#ffffff'); this.litMat.emissiveMap = wt; this.litMat.emissiveIntensity = 0
    this.lit = this.mesh(WINDOW, 16); this.lit.material = this.litMat; this.smoke = new Smoke(scene); this.blocked = (x, y, z) => { const c = this.cells.get(key(Math.floor(x), Math.floor(y), Math.floor(z))); return !!c && solid(c.t) }
    // Where a block would go, and the block you would break.
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.02, 1.02, 1.02).translate(.5, .5, .5))
    this.ghost = new THREE.Group(); this.ghost.add(new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: '#fff6e0', transparent: true, opacity: .9, fog: false })), new THREE.Mesh(GEO, new THREE.MeshBasicMaterial({ color: '#fff6e0', transparent: true, opacity: .16, depthWrite: false, fog: false })))
    // The block in your hand while you build, low on the right.
    this.hand = new THREE.Mesh(GEO, this.mats[0]); this.hand.visible = false; this.hand.scale.setScalar(.2); this.hand.renderOrder = 7; this.swingT = 0; scene.add(this.hand); this.bob = 0
    this.mark = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: '#ff8a6a', fog: false })); this.ghost.visible = this.mark.visible = false; this.ghost.renderOrder = this.mark.renderOrder = 6; scene.add(this.ghost, this.mark)
  }
  mesh(i, cap, geo) { const m = new THREE.InstancedMesh(geo || geoOf(BLOCKS[i]), this.mats[i], cap); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = !BLOCKS[i].glass && !BLOCKS[i].plant && !BLOCKS[i].cross && !BLOCKS[i].cut; m.receiveShadow = true; m.customDepthMaterial = shade(m); this.scene.add(m); return m }
  // Someone's whole list of blocks, or null when they leave. 'me' is you.
  set(owner, list, name) { if (list?.length) this.owners.set(owner, list); else this.owners.delete(owner); if (name) this.names.set(owner, name); this.rebuild() }
  rebuild() {
    this.cells.clear(); this.flats.clear(); this.cols.clear(); this.stairs.clear(); const n = BLOCKS.map(() => [])
    for (const [o, list] of this.owners) for (const b of list) { const k = key(b[0], b[1], b[2]), store = isFlat(b[3]) ? this.flats : this.cells; if (store.has(k)) continue; store.set(k, { t: b[3], o }); n[b[3]].push(b); if (!solid(b[3])) continue; const c = col(b[0], b[2]); if (BLOCKS[b[3]].stairs) { if (!this.stairs.has(c)) this.stairs.set(c, []); this.stairs.get(c).push(b[1], BLOCKS[b[3]].rot); continue } if (!this.cols.has(c)) this.cols.set(c, []); this.cols.get(c).push(b[1], b[1] + heightOf(b[3])) }
    this.count = this.cells.size + this.flats.size; this.lamps = []; for (const [k, c] of this.cells) if (BLOCKS[c.t].glow && !BLOCKS[c.t].cross && this.lamps.length < 160) this.lamps.push([Math.floor(k / 32 / 1024) - 512, (Math.floor(k / 32) % 1024) - 512]); const sig = this.lamps.join(';'); if (sig !== this.lampSig) { this.lampSig = sig; this.onlamps?.(this.lamps) }
    // The top of each column, for the map.
    const top = new Map(); for (const [k, c] of [...this.flats, ...this.cells]) { const cc = Math.floor(k / 32), y = k % 32, t = top.get(cc); if (!t || t[1] < y) top.set(cc, [c.t, y]) } this.tops = [...top].map(([cc, [t]]) => [Math.floor(cc / 1024) - 512, (cc % 1024) - 512, TINT[t]]); this.version = (this.version || 0) + 1
    n.forEach((list, i) => { let m = this.meshes[i]; if (list.length > m.instanceMatrix.count) { this.scene.remove(m); m.dispose(); m = this.meshes[i] = this.mesh(i, Math.max(list.length, m.instanceMatrix.count * 2)) } const r = BLOCKS[i].rot; list.forEach((b, j) => m.setMatrixAt(j, BLOCKS[i].door ? this.doorM(b, this.doorA.get(key(b[0], b[1], b[2])) || 0) : r ? M.makeTranslation(b[0] + .5, b[1], b[2] + .5).multiply(M2.makeRotationY(r * Math.PI / 2)).multiply(M2.makeTranslation(-.5, 0, -.5)) : M.makeTranslation(b[0], b[1], b[2]))); m.count = list.length; m.visible = list.length > 0; m.instanceMatrix.needsUpdate = true })
    // Fence rails between neighbouring posts, along x and along z.
    const rails = []; for (const b of n[FENCE]) { if (this.at(b[0] + 1, b[1], b[2])?.t === FENCE) rails.push([b, 0]); if (this.at(b[0], b[1], b[2] + 1)?.t === FENCE) rails.push([b, 1]) }
    if (rails.length > this.rails.instanceMatrix.count) { this.scene.remove(this.rails); this.rails.dispose(); this.rails = this.mesh(FENCE, rails.length * 2, RAILG) }
    rails.forEach(([b, z], j) => this.rails.setMatrixAt(j, z ? M.makeTranslation(b[0], b[1], b[2] + 1).multiply(M2.makeRotationY(Math.PI / 2)) : M.makeTranslation(b[0], b[1], b[2]))); this.rails.count = rails.length; this.rails.visible = rails.length > 0; this.rails.instanceMatrix.needsUpdate = true
    this.doorList = []; for (let i = DOOR; i < DOOR + 4; i++) n[i].forEach((b, j) => this.doorList.push({ b, i, j, k: key(b[0], b[1], b[2]) }))
    // Sides for water wherever the cell beside it is open: not water, and not a solid block.
    const skirts = []; for (const b of n[WATER]) SIDES.forEach(([dx, dz], k) => { const c = this.cells.get(key(b[0] + dx, b[1], b[2] + dz)); if (!c || (!solid(c.t) && !BLOCKS[c.t].water)) skirts.push([b, k]) })
    if (skirts.length > this.skirts.instanceMatrix.count) { this.scene.remove(this.skirts); this.skirts.dispose(); this.skirts = this.mesh(WATER, skirts.length * 2, SKIRTG) }
    skirts.forEach(([b, k], j) => this.skirts.setMatrixAt(j, M.makeTranslation(b[0] + .5, b[1], b[2] + .5).multiply(M2.makeRotationY(k * Math.PI / 2)).multiply(M2.makeTranslation(-.5, 0, -.5)))); this.skirts.count = skirts.length; this.skirts.visible = skirts.length > 0; this.skirts.instanceMatrix.needsUpdate = true; this.waterN = n[WATER].length
    // Which windows have a light within a few blocks of them. They move to the warm mesh; the rest stay plain glass.
    const glowers = [...n[LAMP], ...n[HEARTH], ...n[CAMPFIRE]], lit = [], plain = []; for (const b of n[WINDOW]) (glowers.some(l => Math.abs(l[0] - b[0]) <= 4 && Math.abs(l[2] - b[2]) <= 4 && Math.abs(l[1] - b[1]) <= 2) ? lit : plain).push(b)
    if (lit.length > this.lit.instanceMatrix.count) { this.scene.remove(this.lit); this.lit.dispose(); this.lit = this.mesh(WINDOW, lit.length * 2); this.lit.material = this.litMat }
    lit.forEach((b, j) => this.lit.setMatrixAt(j, M.makeTranslation(b[0], b[1], b[2]))); this.lit.count = lit.length; this.lit.visible = lit.length > 0; this.lit.instanceMatrix.needsUpdate = true
    const wm = this.meshes[WINDOW]; plain.forEach((b, j) => wm.setMatrixAt(j, M.makeTranslation(b[0], b[1], b[2]))); wm.count = plain.length; wm.visible = plain.length > 0; wm.instanceMatrix.needsUpdate = true
    // Each hearth's smoke starts above the solid blocks stacked on it: the top of its chimney, if it has one.
    this.fireN = n[CAMPFIRE].length; this.hearths = [...n[HEARTH], ...n[CAMPFIRE]].map(b => { let y = b[1] + 1; while (y <= TOP + 1 && this.blocked(b[0], y, b[2])) y++; return [b[0] + .5, y + .05, b[2] + .5, b[0] + .5, b[2] + .5] })
  }
  // The water's ripples drift.
  tick(dt) { if (this.lit.count) this.litMat.emissiveIntensity = Math.max(0, U.uNight.value - .35) / .65 * 3.4
    if (this.fireN && (this.flick = (this.flick || 0) - dt) <= 0) { this.flick = .11; flames(canvases[CAMPFIRE].getContext('2d'), Math.random, performance.now() / 1000); this.mats[CAMPFIRE].map.needsUpdate = true }
    if (!this.waterN) return; const o = this.mats[WATER].map.offset; o.x = (o.x + dt * .035) % 1; o.y = (o.y + dt * .02) % 1 }
  // Hearth smoke, and how close the nearest hearth is, for its crackle.
  fire(dt, at, px) {
    if (!this.hearths.length && !(this.smokeT > 0)) { this.fireNear = 0; return } this.smoke.u.px.value = px; this.puffAt = (this.puffAt || 0) - dt; const emit = this.puffAt <= 0; if (emit) this.puffAt = .32; let near = 0
    for (const h of this.hearths) { const d = Math.hypot(h[3] - at.x, h[4] - at.z); near = Math.max(near, 1 - d / 10); if (emit && d < 80) { this.smoke.add(h[0], h[1], h[2]); this.smokeT = 7 } }
    this.smokeT -= dt; this.smoke.update(dt, this.blocked); this.fireNear = near
  }
  // A door turned a on its hinge. Doors along z are doors along x turned a quarter round.
  doorM(b, a) { M.makeTranslation(b[0], b[1], b[2]); if (BLOCKS[b[3]].door === 'z') M.multiply(M2.makeTranslation(.5, 0, .5)).multiply(M2.makeRotationY(Math.PI / 2)).multiply(M2.makeTranslation(-.5, 0, -.5)); return M.multiply(M2.makeTranslation(0, 0, .5)).multiply(M2.makeRotationY(a)).multiply(M2.makeTranslation(0, 0, -.5)) }
  // Each door opens away from anyone within reach of it, and closes again behind them.
  doors(dt, who) {
    for (const d of this.doorList) {
      const b = d.b, cx = b[0] + .5, cz = b[2] + .5, alongX = BLOCKS[b[3]].door === 'x'; let want = 0, was = d.w || 0
      for (const p of who) if (Math.abs(p.x - cx) < 1.7 && Math.abs(p.z - cz) < 1.7 && p.y > b[1] - 2.2 && p.y < b[1] + 1) { want = Math.sign(alongX ? p.z - cz : p.x - cx) * 1.45 || 1.45; break }
      const a = this.doorA.get(d.k) || 0; if (want && Math.abs(a) > .3 && Math.sign(want) !== Math.sign(a)) want = -want; d.w = want; if (!BLOCKS[b[3]].up && !was !== !want) this.ondoor?.(cx, b[1], cz, !!want); if (Math.abs(want - a) < .002) continue; const na = a + (want - a) * Math.min(1, dt * 7); this.doorA.set(d.k, na); const m = this.meshes[d.i]; m.setMatrixAt(d.j, this.doorM(b, na)); m.instanceMatrix.needsUpdate = true
    }
  }
  at(x, y, z) { const k = key(x, y, z); return this.cells.get(k) || this.flats.get(k) }
  free(x, y, z, t) { return !(isFlat(t) ? this.flats : this.cells).has(key(x, y, z)) }
  // The highest block top under a circle of radius r at height y or a little above, or -Infinity.
  floor(x, z, y, r) {
    let top = -Infinity; for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) for (let j = Math.floor(z - r); j <= Math.floor(z + r); j++) { const c = this.cols.get(col(i, j)); if (c) for (let k = 1; k < c.length; k += 2) if (c[k] <= y + .6 && c[k] > top) top = c[k]
      // Stairs: the low step covers the cell, the high step only its back half.
      const s = this.stairs.get(col(i, j)); if (s) for (let k = 0; k < s.length; k += 2) { const lo = s[k] + .5, hi = s[k] + 1, [rx, rz] = RISE[s[k + 1]]; if (lo <= y + .6 && lo > top) top = lo
        if (hi <= y + .6 && hi > top && x + r > i + (rx > 0 ? .5 : 0) && x - r < i + (rx < 0 ? .5 : 1) && z + r > j + (rz > 0 ? .5 : 0) && z - r < j + (rz < 0 ? .5 : 1)) top = hi } }
    return top
  }
  // Pushes p out of any block beside it at height y. Blocks under the feet and over the head do not count.
  push(p, r, y) {
    const cx = Math.floor(p.x), cz = Math.floor(p.z); for (let i = cx - 1; i <= cx + 1; i++) for (let j = cz - 1; j <= cz + 1; j++) { const c = this.cols.get(col(i, j)); if (c) for (let k = 0; k < c.length; k += 2) if (c[k + 1] > y + .55 && c[k] < y + 1.6) outOfBox(p, r, i + .5, j + .5, 1, 0, .5, .5)
      const s = this.stairs.get(col(i, j)); if (s) for (let k = 0; k < s.length; k += 2) { const y0 = s[k], [rx, rz] = RISE[s[k + 1]]; if (y0 >= y + 1.6) continue; if (y0 + .5 > y + .55) outOfBox(p, r, i + .5, j + .5, 1, 0, .5, .5); else if (y0 + 1 > y + .55) outOfBox(p, r, i + .5 + rx * .25, j + .5 + rz * .25, rx, rz, .25, .5) } }
  }
  // Steps through the grid along a ray. Returns the first block or the ground it meets, and the cell just before it.
  ray(o, d, max, solidOnly) {
    let x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z), t = 0; const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z)
    const dx = sx ? Math.abs(1 / d.x) : Infinity, dy = sy ? Math.abs(1 / d.y) : Infinity, dz = sz ? Math.abs(1 / d.z) : Infinity
    let mx = sx > 0 ? (x + 1 - o.x) * dx : sx < 0 ? (o.x - x) * dx : Infinity, my = sy > 0 ? (y + 1 - o.y) * dy : sy < 0 ? (o.y - y) * dy : Infinity, mz = sz > 0 ? (z + 1 - o.z) * dz : sz < 0 ? (o.z - z) * dz : Infinity
    let px = x, py = y, pz = z
    for (let i = 0; i < 256 && t <= max; i++) {
      if (y < 0) return { place: [px, py, pz], t, ground: true }
      const b = i ? this.at(x, y, z) : null; if (b && (!solidOnly || solid(b.t))) return { cell: [x, y, z], block: b, place: [px, py, pz], t }
      px = x; py = y; pz = z; if (mx < my && mx < mz) { x += sx; t = mx; mx += dx } else if (my < mz) { y += sy; t = my; my += dy } else { z += sz; t = mz; mz += dz }
    }
    return null
  }
  swing() { this.swingT = .22 }
  held(i, camera, dt = 0, speed = 0) {
    const h = this.hand; h.visible = i >= 0 && !BLOCKS[i].plant && !BLOCKS[i].cross && !BLOCKS[i].water; if (!h.visible) return; h.material = this.mats[i]; h.geometry = BLOCKS[i].fence ? GEO : geoOf(BLOCKS[i]); this.swingT = Math.max(0, this.swingT - dt); this.bob += dt * Math.min(speed, 7) * 1.6; const s = Math.sin(this.swingT / .22 * Math.PI)
    h.position.set(.44, -.36 + Math.abs(Math.sin(this.bob)) * .025 + s * .05, -.78 - s * .1).applyQuaternion(camera.quaternion).add(camera.position); h.quaternion.copy(camera.quaternion); h.rotateY(-.6 + s * .3); h.rotateX(.18 - s * .6); h.translateX(-.1); h.translateY(-.1); h.translateZ(-.1)
  }
  show(place, cell, ph = 1, ch = 1) { this.ghost.visible = !!place; if (place) this.ghost.position.set(...place); this.ghost.scale.y = ph; this.mark.visible = !!cell; if (cell) this.mark.position.set(...cell); this.mark.scale.y = ch }
}
