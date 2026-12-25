export const HALF = 512          // the world is 1024 m square, centred on 0,0
export const MAP = 2048          // raster maps: 0.5 m per pixel
export const N = 4096            // snow grid: 0.25 m per cell
export const UNIT = .006         // metres of snow per grid unit (a byte holds up to 1.53 m)
export const EDGE = 498          // players stay inside this
export const K = { WALK: 0, ROAD: 1, PARK: 2, ICE: 3, WALL: 4 }
export const BASE = [26, 22, 26, 4, 0]   // settled leaves for each kind of ground: about 16 cm, low enough that benches, rocks and bushes stand clear
export const CLEAR = 17          // a road cell below this counts as open
export const DAY = 960           // seconds in a game day
export const SONG = { id: 'PxdVJNh0eyI', title: 'Salamuri Chill', by: 'KARTVELIAN' }

export const COLORS = ['#d97757', '#3f8f8b', '#e0b040', '#7a6bd0', '#c44f6d', '#4f86c6', '#6f9a4a', '#efe9dd']
// Bought in a supermarket. val: how much deep snow slows you, and how wide a shovel cuts.
export const GEAR = {
  boots: { name: 'Hiking boots', what: 'Deep leaves slow you down less', cost: [60, 160], val: [1, .55, .2] },
  shovel: { name: 'Wide rake', what: 'Clears more with every push', cost: [50, 140], val: [.6, .85, 1.1] },
}
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v) }
export const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export const hash = (n) => { n = Math.imul(n ^ (n >>> 15), 2246822519); n = Math.imul(n ^ (n >>> 13), 3266489917); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
