export const HALF = 512          // the world is 1024 m square, centred on 0,0
export const MAP = 2048          // raster maps: 0.5 m per pixel
export const N = 4096            // snow grid: 0.25 m per cell
export const UNIT = .006         // metres of snow per grid unit (a byte holds up to 1.53 m)
export const EDGE = 498          // players stay inside this
export const K = { WALK: 0, ROAD: 1, PARK: 2, ICE: 3, WALL: 4 }
export const BASE = [54, 46, 78, 4, 0]   // settled snow for each kind of ground
export const CLEAR = 17          // a road cell below this counts as open
export const DAY = 960           // seconds in a game day
export const SONG = { id: '73QwtBFmZq8', title: 'Golden Brown x Wahdon', by: 'Juan' }

export const VEHICLES = {
  plow: { name: 'Plow truck', max: 15, accel: 7.5, grip: 7, gripSnow: 5.2, sinkAt: 70, sink: .05, base: 4.2, steer: .62, r: 1.35, len: 3.1, cam: [12.5, 6.4], hp: 1 },
  cab: { name: 'Yellow cab', max: 24, accel: 9.5, grip: 7.5, gripSnow: 2.1, sinkAt: 20, sink: .3, base: 2.7, steer: .6, r: .98, len: 1.7, cam: [8, 3.4], hp: 1 },
  sled: { name: 'Snowmobile', max: 21, accel: 12, grip: 3.2, gripSnow: 6, sinkAt: 120, sink: .05, base: 1.8, steer: .72, r: .75, len: 1, cam: [6.6, 2.9], price: 900 },
}
export const TYPES = ['foot', 'plow', 'cab', 'sled', 'ride']
export const COLORS = ['#d97757', '#3f8f8b', '#e0b040', '#7a6bd0', '#c44f6d', '#4f86c6', '#6f9a4a', '#efe9dd']
export const UPGRADES = {
  blade: { name: 'Wider blade', what: 'Clears more road in one pass', cost: [250, 700, 1600], val: [4.2, 5.2, 6.2, 7.4] },
  engine: { name: 'Stronger engine', what: 'Holds speed under a full blade', cost: [200, 600, 1400], val: [1, 1.18, 1.36, 1.55] },
  tires: { name: 'Winter tires', what: 'More grip when streets are white', cost: [180, 500, 1100], val: [1, 1.35, 1.75, 2.2] },
}
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v) }
export const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a))
export const hash = (n) => { n = Math.imul(n ^ (n >>> 15), 2246822519); n = Math.imul(n ^ (n >>> 13), 3266489917); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
