// The places you can walk into: which doors in the city open, and how each room is laid out.
// What is drawn, what you bump into and what you can use all come from the same list. No drawing here, so it can be tested.
import { hash } from './config.js'
import { Indoors } from './solid.js'

export const KINDS = {
  cafe: { name: 'Café', many: 'Cafés', color: '#d97757', what: 'Hot drinks and a warm seat' },
  books: { name: 'Books', many: 'Library and bookshop', color: '#5aa08f', what: 'Shelves, reading tables, quiet' },
  market: { name: 'Supermarket', many: 'Supermarkets', color: '#e0b040', what: 'Groceries, boots and rakes' },
  pets: { name: 'Pet shop', many: 'Pet shop', color: '#c77dbb', what: 'Cats, foxes and bunnies to adopt' },
}
// The last number is the most of each kind. The map has a few big cafés and one bookshop now (tools/forest.mjs picks them).
const MATCH = [['market', /whole foods|deli\b|delis|mart\b|dean & deluca/i, 8], ['books', /barnes|bookoff|kinokuniya|mcnally/i, 1], ['cafe', /coffee|caf[eé]|caffe|espresso|bakery|dunkin|starbucks|watchhouse|ground central|bluestone/i, 5], ['pets', /^maplewood pets$/i, 1]]
export const kindOf = (name) => /hard rock/i.test(name) ? null : MATCH.find(m => m[1].test(name))?.[0] || null

// Picks the doors, spread over the map. Everyone has the same map, so everyone gets the same list in the same order.
export function findPlaces(city) {
  const out = [], add = (n, kind, s) => { const x = s.wx + s.nx * 1.5, z = s.wz + s.nz * 1.5; out.push({ i: out.length + 1, nth: out.filter(p => p.kind === kind).length, n, kind, x, z, wx: s.wx, wz: s.wz, nx: s.nx, nz: s.nz, seed: out.length * 7 + n.length }) }
  const lib = city.d.names.find(n => /Schwarzman/.test(n.n)); if (lib) { let x = 280, z = lib.z; while (x > 200 && city.wall(x, z) > .25) x -= .1; add('Public Library', 'books', { wx: x, wz: z, nx: 1, nz: 0 }) }
  for (const [kind, , most] of MATCH) { let n = 0; for (const s of city.shops) if (kindOf(s.n) === kind && n < most && !out.some(p => Math.hypot(p.wx - s.wx, p.wz - s.wz) < (p.kind === kind ? 55 : 12)) && city.wall(s.wx + s.nx * 1.5, s.wz + s.nz * 1.5) > .9) { add(s.n, kind, s); n++ } }
  return out
}

export const GOODS = { Apples: 3, Oranges: 3, Bread: 4, Milk: 3, Cheese: 6, Soup: 4, Cocoa: 5, Pasta: 2, Tea: 4 }
// What cafés pour. warm: seconds a drink keeps you warm. quick: seconds you are quicker on your feet.
// ask: how a customer orders it when you work behind the counter, so no two may sound alike.
const d = (name, what, price, warm, quick, ask) => ({ name, what, price, warm, quick, ask })
export const DRINKS = [
  // Every café has these four...
  d('Candy cane espresso', 'A strong shot, stirred with a candy cane', 3, 45, 180, 'just a shot, with a candy cane'), d('Cinnamon americano', 'Espresso, hot water and a cinnamon stick', 3, 120, 0, 'espresso topped up with hot water'),
  d('Gingerbread latte', 'Espresso, plenty of steamed milk and gingerbread', 5, 240, 0, 'coffee with lots of milk and gingerbread'), d('Peppermint hot chocolate', 'No coffee: chocolate, mint and whipped cream', 5, 300, 0, 'no coffee, just chocolate and mint'),
  // ...and two of these.
  d('Snowflake cappuccino', 'Foam with a cocoa snowflake on top', 4, 150, 60, 'coffee under a thick hat of foam'), d('Nutmeg flat white', 'A short coffee with silky milk and nutmeg', 5, 180, 90, 'a short coffee with silky milk'),
  d('Peppermint mocha', 'Coffee, chocolate and mint', 6, 240, 120, 'coffee and chocolate together, with mint'), d('Christmas chai', 'Spiced tea with milk, cloves and orange', 5, 270, 0, 'spiced tea with milk'), d('Matcha snow latte', 'Green tea and milk under white chocolate snow', 6, 210, 150, 'something green'),
]
// Each café also pours one Christmas drink nobody else does.
export const SPECIALS = [
  d('Eggnog latte', 'Eggnog steamed into a latte', 7, 300, 0, 'the eggnog one'), d('Toasted marshmallow cocoa', 'Hot chocolate under toasted marshmallows', 7, 360, 0, 'hot chocolate with marshmallows on top'),
  d('Mulled apple cider', 'Hot apple juice with cloves and cinnamon', 5, 300, 0, 'warm apple with cloves'), d('Chestnut praline latte', 'Roasted chestnuts and caramel', 6, 240, 60, 'something with roasted chestnuts'),
  d('Sugar cookie latte', 'Tastes like a sugar cookie, sprinkles too', 6, 240, 30, 'the one that tastes like a sugar cookie'), d('Spiced orange mocha', 'Chocolate, coffee and orange peel', 7, 270, 90, 'chocolate and coffee with orange'),
  d('Mexican hot chocolate', 'Chocolate with cinnamon and a little chili', 6, 330, 0, 'chocolate with a little chili'), d('Maple pecan latte', 'Maple syrup and toasted pecans', 6, 270, 0, 'maple and pecans'),
  d('Caramel brulée latte', 'Under a crust of burnt sugar', 6, 240, 60, 'burnt sugar on top'), d('Cardamom cappuccino', 'Foam dusted with cardamom', 6, 210, 60, 'foam with cardamom on it'),
  d('Snowball latte', 'Coconut and white chocolate', 7, 270, 30, 'coconut and white chocolate'), d('Iced candy cane cold brew', 'Iced, in this weather. Hardly warm, very quick', 6, 30, 300, 'something iced, even in this weather'),
  d('Cinnamon star latte', 'Tastes like cinnamon star cookies', 7, 300, 30, 'the one that tastes like cinnamon stars'), d('Figgy pudding latte', 'Figs, brown sugar and spice', 7, 300, 0, 'the figgy pudding one'),
]
// Christmas sweets, to eat later when you are cold. Bakeries have more of them.
export const PASTRIES = [['Gingerbread man', 3, 'Icing buttons and a smile'], ['Candy cane', 1, 'Red and white peppermint'], ['Sugar cookie star', 2, 'Iced white, with sprinkles'], ['Slice of stollen', 4, 'Fruit, almonds and powdered sugar'], ['Yule log slice', 5, 'Chocolate cake rolled up and frosted like bark'], ['Mince pie', 3, 'Spiced fruit in a little pie'], ['Panettone slice', 4, 'Tall, soft and full of raisins'], ['Peppermint bark', 3, 'Dark and white chocolate with crushed candy cane'], ['Linzer cookie', 2, 'Jam showing through a cut-out star'], ['Snowman cupcake', 3, 'Frosting, coconut and a carrot nose']].map(([name, price, w]) => ({ name, price, what: `${w}. Eat it later, when you are cold` }))
export const STAMPS = 6   // the coffee card: every sixth drink is free
const mins = (s) => s < 60 ? `${s} seconds` : s === 60 ? 'a minute' : `${+(s / 60).toFixed(1)} minutes`
export const effect = (k) => [k.warm >= 60 && `warm for ${mins(k.warm)}`, k.quick && `quicker on your feet for ${mins(k.quick)}`].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase())
// What one café has. The same café always has the same things.
export function menu(place) {
  const s = place.nth ?? place.seed ?? 0, by = (l, k, n) => l.map((v, i) => [hash(s * 31 + (i + k) * 7), v]).sort((a, b) => a[0] - b[0]).slice(0, n).map(e => e[1])
  return { drinks: [{ ...SPECIALS[s % SPECIALS.length], special: true }, ...DRINKS.slice(0, 4), ...by(DRINKS.slice(4), 0, 2)], food: by(PASTRIES, 20, /bakery|boulangerie/i.test(place.n || '') ? 5 : 3) }
}
// A shift behind the counter: n customers, each wanting one of the drinks, offered among four.
export function orders(drinks, n, rand = Math.random) {
  return Array.from({ length: n }, () => { const want = drinks[rand() * drinks.length | 0], rest = drinks.filter(k => k !== want).map(k => [rand(), k]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(e => e[1]); return { want, options: [want, ...rest].map(k => [rand(), k]).sort((a, b) => a[0] - b[0]).map(e => e[1]) } })
}
export const BOOKS = {
  Stories: [['Little Women', 'Louisa May Alcott, 1868', 'Four sisters, one cold winter, and not much money.'], ['A Christmas Carol', 'Charles Dickens, 1843', 'A miser, three ghosts, and one night to change.'], ['The Snow Queen', 'Hans Christian Andersen, 1844', 'Gerda walks to the end of the north to find her friend.']],
  Poems: [['Poems', 'Emily Dickinson, 1890', 'Short, strange and exact. Several about snow.'], ['Leaves of Grass', 'Walt Whitman, 1855', 'A New Yorker walks the city and writes all of it down.'], ['The Raven and Other Poems', 'Edgar Allan Poe, 1845', 'Best on a dark afternoon in December.']],
  'New York': [['The Age of Innocence', 'Edith Wharton, 1920', 'Old New York, its rules, and the cost of keeping them.'], ['Washington Square', 'Henry James, 1880', 'A daughter, a fortune, and a man who may only want one.'], ['The Gift of the Magi', 'O. Henry, 1905', 'Two people, two presents, one dollar and eighty-seven cents.']],
  Science: [['Snow Crystals', 'W. A. Bentley and W. J. Humphreys, 1931', 'More than two thousand photographs of single snowflakes.'], ['On the Origin of Species', 'Charles Darwin, 1859', 'How one kind of living thing becomes many.'], ['The Voyage of the Beagle', 'Charles Darwin, 1839', 'Five years at sea, looking at everything.']],
}
export const MOVE = .3   // half the width of someone walking indoors

const HALF_PI = Math.PI / 2, item = (t, x, z, w, d, h, o) => ({ t, x, z, w, d, h, ...o }), at = (id, x, z, mx, my, mz) => ({ id, x, z, mx, my, mz })
// Rooms are measured from their middle. The street is at +z, and yaw 0 looks away from it, like everywhere in this game.
const PLANS = {
  cafe() {
    // 18 by 13 m: the counter along the back, two rows of tables with four chairs each, armchairs by the fire on the right, and two bars with stools
    // along the big front windows.
    const items = [item('counter', -5.5, -4.2, 7, .8, 1.08), item('case', -1.25, -4.2, 1.5, .8, 1.36), item('half', -.4, -5.2, .2, 2.6, 1.08), item('fire', 8.72, -1.2, .56, 2, 4), item('bar', -1.9, 6.18, 5.8, .5, 1.02), item('bar', 4.4, 6.18, 5.8, .5, 1.02), item('xmas', 8.45, -5.9, .8, .8, 2.3, { round: true }), item('plant', -8.45, 5.95, .7, .7, 1.4, { round: true }), item('plant', 8.45, 5.95, .7, .7, 1.4, { round: true }), item('plant', -8.45, -3.1, .7, .7, 1.4, { round: true }), item('spiral', 5.4, -5.1, 2.2, 2.2, 4, { round: true })], seats = []
    for (const [x, z] of [[-7.2, -1.2], [-4, -1.2], [-.8, -1.2], [2.4, -1.2], [-5.6, 2.4], [-2.4, 2.4], [.8, 2.4], [4, 2.4], [7.2, 2.4]]) { items.push(item('table', x, z, .8, .8, .74, { round: true })); for (const [u, v, yaw] of [[-.78, 0, -HALF_PI], [.78, 0, HALF_PI], [0, -.78, Math.PI], [0, .78, 0]]) { items.push(item('chair', x + u, z + v, .4, .4, .9, { round: true, yaw })); seats.push({ x: x + u, z: z + v, y: .46, yaw }) } }
    for (const z of [-2.2, -.2]) { items.push(item('armchair', 7.05, z, .72, .72, .95, { round: true, yaw: -HALF_PI })); seats.push({ x: 7.05, z, y: .42, yaw: -HALF_PI, fire: true }) }
    for (const x0 of [-4.3, 2]) for (let i = 0; i < 5; i++) { items.push(item('stool', x0 + i * 1.1, 5.5, .36, .36, .66, { round: true })); seats.push({ x: x0 + i * 1.1, z: 5.5, y: .66, yaw: Math.PI }) }
    // Light: four tables, the counter, the window bars, the fire (always seventh: it flickers) and one more table.
    return { w: 18, d: 13, h: 4, door: -7, wins: [[-5.6, 1, .95, 3.3], [1.6, 8.2, .95, 3.3]], back: [], items, seats, spots: [at('counter', -4.2, -3.45, -4.2, 1.5, -4.2), at('up', 5.4, -3.5, 5.4, 1.6, -5.1)], foot: [5.4, -3.3, Math.PI], staff: [[-4.2, -5.1, Math.PI], [-7.2, -5.1, Math.PI]], guests: 12, lamps: [[-4, 2.4, -1.2, 1], [2.4, 2.4, -1.2, 1], [-5.6, 2.4, 2.4, 1], [.8, 2.4, 2.4, 1], [-4.8, 2.6, -4.2, 1], [1.3, 2.7, 5.4, 1], [8.3, .7, -1.2, 1.5], [5.6, 2.4, 2.4, .9]] }
  },
  // 18 by 13 m: the counter on the left at the back, pens along the back and down the right wall with a hedgehog, a red panda, a cat,
  // a fox, a bunny and a dog in them, the owl on a perch by the window, pet food along the left wall and a table of toys in the middle.
  pets() {
    const back = [['hedgehog', .6], ['redpanda', 3.5]], side = [['cat', -5.15], ['fox', -2.35], ['bunny', .45], ['dog', 3.25]]
    const items = [item('counter', -5.5, -4.6, 6, .8, 1.05), item('half', -2.4, -5.75, .2, 1.5, 1.05), ...back.map(([k, x]) => item('pen', x, -5.15, 2.8, 2.7, .62, { pet: k, back: true })), ...side.map(([k, z]) => item('pen', 7.6, z, 2.8, 2.7, .62, { pet: k })), item('perch', -1.6, 4.9, .7, .7, 1.6, { round: true }), item('petshelf', -8.6, .8, .7, 4.2, 1.9), item('toys', 1.6, .6, 1.7, 1, .78), item('plant', -8.4, 5.8, .7, .7, 1.4, { round: true }), item('plant', 4.9, -6, .6, .6, 1.3, { round: true })]
    return { w: 18, d: 13, h: 3.8, door: -6, wins: [[-4.6, 4.2, .95, 3]], back: [], items, seats: [], guests: 0, staff: [[-5.5, -5.6, Math.PI]],
      spots: [at('counter', -5.5, -3.75, -5.5, 1.5, -4.6), ...back.map(([k, x]) => at('pen:' + k, x, -3.35, x, 1.2, -5.15)), ...side.map(([k, z]) => at('pen:' + k, 5.8, z, 7.4, 1.2, z)), at('pen:owl', -1.6, 4, -1.6, 2.1, 4.9)],
      lamps: [[-5.5, 3.2, -4.6, .9], [0, 3.2, -.4, 1], [1, 3.2, 3.4, 1], [2, 3.2, -5.1, .8], [7.6, 3.2, -3.75, .8], [7.6, 3.2, 1.85, .8], [-1.6, 3.2, 4.6, .8], [-7.4, 3.2, .8, .8]] }
  },
  books() {
    const items = [item('desk', -5.6, 4.7, 3.6, .9, 1.08), item('globe', 4.6, 5.2, .9, .9, 1.25, { round: true }), item('cards', 8, 5.6, 2.6, .6, 1.3), item('xmas', 0, -7.1, .9, .9, 2.8, { round: true }), item('spiral', 9.45, 4.05, 2, 2, 6.8, { round: true })], seats = [], spots = [at('desk', -5.6, 3.9, -5.6, 1.5, 4.7), at('up', 8, 4.05, 9.45, 1.6, 4.05)]
    for (const x of [-2.5, 2.5]) { items.push(item('long', x, -2, 1.3, 6.6, .76)); for (const z of [-4.2, -2, .2]) for (const s of [-1, 1]) { items.push(item('chair', x + s * .98, z, .42, .42, .95, { round: true, yaw: s * HALF_PI })); seats.push({ x: x + s * .98, z, y: .46, yaw: s * HALF_PI }) } }
    Object.keys(BOOKS).forEach((name, i) => { const x = [-8.8, -6.1, 6.1, 8.8][i]; items.push(item('stack', x, -2, .7, 8, 2.35, { name })); spots.push(at('shelf:' + name, x, 2.75, x, 1.5, 2.02)) })
    return { w: 22, d: 16, h: 6.8, door: 0, wins: [[-9.5, -6.5, 1.1, 5.4], [-5, -2.4, 1.1, 5.4], [2.4, 5, 1.1, 5.4], [6.5, 9.5, 1.1, 5.4]], back: [[-6.4, -3.6, 1.8, 5.9], [-1.4, 1.4, 1.8, 5.9], [3.6, 6.4, 1.8, 5.9]], items, seats, spots, foot: [7.85, 4.05, HALF_PI], staff: [[-5.6, 5.75, 0]], guests: 5, lamps: [[-2.5, 1.35, -3.4, .55], [-2.5, 1.35, -.6, .55], [2.5, 1.35, -3.4, .55], [2.5, 1.35, -.6, .55], [-7.45, 4.6, -2, 2], [7.45, 4.6, -2, 2], [0, 4.6, 4, 2.2], [0, 4.6, -4.5, 1.6]] }
  },
  // Upstairs over a café: the same 18 by 13 m, lower and quieter. Tables with four chairs, two sofas by a fire with a cat asleep
  // in front of it, a piano between the windows, a bookcase, and window seats. The spiral stair comes up in the back right corner, where it leaves downstairs.
  cafeUp() {
    const items = [item('spiral', 5.4, -5.1, 2.2, 2.2, 3.4, { round: true, down: true }), item('bookcase', -8.62, 3.2, .5, 3.6, 2.2), item('coffee', 6, 2.6, 1.3, .7, .42), item('fire', 8.72, 2.6, .56, 2, 3.4), item('napcat', 7.8, 2.6, .5, .62, .3), item('piano', 1, 5.9, 1.5, 1, 1.3), item('pbench', 1, 5, .9, .35, .48), item('bar', -3.6, 6.18, 7, .5, 1.02), item('plant', -8.45, 5.95, .7, .7, 1.4, { round: true }), item('plant', 8.45, 5.95, .7, .7, 1.4, { round: true }), item('plant', 8.45, -1, .7, .7, 1.4, { round: true })], seats = []
    for (const [x, z] of [[-6.4, -3.7], [-3, -3.7], [-6.4, -.2], [-3, -.2], [.4, -2.2], [3.4, -1.2], [6.6, -1.6]]) { items.push(item('table', x, z, .8, .8, .74, { round: true })); for (const [u, v, yaw] of [[-.78, 0, -HALF_PI], [.78, 0, HALF_PI], [0, -.78, Math.PI], [0, .78, 0]]) { items.push(item('chair', x + u, z + v, .4, .4, .9, { round: true, yaw })); seats.push({ x: x + u, z: z + v, y: .46, yaw }) } }
    for (const [z, yaw] of [[1.45, Math.PI], [3.75, 0]]) { items.push(item('sofa', 6, z, 2.1, .8, .9, { yaw })); for (const u of [-.62, 0, .62]) seats.push({ x: 6 + u, z: z + (yaw ? -.06 : .06), y: .42, yaw, fire: true }) }
    for (let i = 0; i < 6; i++) { items.push(item('stool', -6.4 + i * 1.12, 5.5, .36, .36, .66, { round: true })); seats.push({ x: -6.4 + i * 1.12, z: 5.5, y: .66, yaw: Math.PI }) }
    return { w: 18, d: 13, h: 3.4, up: true, wins: [[-7.6, .4, .9, 2.9], [1.6, 7.6, .9, 2.9]], back: [], items, seats, spots: [at('piano', 1, 4.45, 1, 1.7, 5.9), at('napcat', 7.8, 1.75, 7.8, .9, 2.6), at('down', 5.4, -3.5, 5.4, 1.4, -5.1)], arrive: [5.4, -3.3, Math.PI], staff: [], guests: 8,
      // The fire is seventh, as downstairs: it flickers.
      lamps: [[-6.4, 2.1, -3.7, 1], [-3, 2.1, -3.7, 1], [-6.4, 2.1, -.2, 1], [-3, 2.1, -.2, 1], [.4, 2.1, -2.2, 1], [3.4, 2.1, -1.2, 1], [8.3, .7, 2.6, 1.5], [-3.6, 2.4, 5.6, 1]] }
  },
  // Upstairs in the library and the bookshop: a reading loft, 22 by 16 m and much lower than the hall below.
  // Four long tables, bookcases all round, armchairs by the front windows, a sofa corner. The spiral stair comes up at the front right.
  booksUp() {
    const items = [item('spiral', 9.45, 4.05, 2, 2, 4.2, { round: true, down: true }), item('coffee', -6.6, 4.4, 1.3, .7, .42), item('xmas', 0, -7.1, .9, .9, 2.6, { round: true })], seats = []
    for (const [x, z] of [[-10.62, -3.4], [-10.62, 1.4], [10.62, -3.4], [10.62, -.2]]) items.push(item('bookcase', x, z, .5, 4.2, 2.6, { side: Math.sign(x) }))
    for (const x of [-8.6, -5.4, 5.4, 8.6]) items.push(item('bookcase', x, -7.62, .5, 2.6, 2.6, { back: true }))
    for (const x of [-7.2, -2.5, 2.5, 7.2]) { items.push(item('long', x, -2.2, 1.3, 6.6, .76)); for (const z of [-4.4, -2.2, 0]) for (const s of [-1, 1]) { items.push(item('chair', x + s * .98, z, .42, .42, .95, { round: true, yaw: s * HALF_PI })); seats.push({ x: x + s * .98, z, y: .46, yaw: s * HALF_PI }) } }
    for (const [z, yaw] of [[3.25, Math.PI], [5.55, 0]]) { items.push(item('sofa', -6.6, z, 2.1, .8, .9, { yaw })); for (const u of [-.62, 0, .62]) seats.push({ x: -6.6 + u, z: z + (yaw ? -.06 : .06), y: .42, yaw }) }
    for (const x of [-1.6, 1.6, 4.6]) { items.push(item('armchair', x, 6.4, .72, .72, .95, { round: true, yaw: Math.PI })); seats.push({ x, z: 6.4, y: .42, yaw: Math.PI }) }
    return { w: 22, d: 16, h: 4.2, up: true, wins: [[-9.5, -6.5, 1, 3.4], [-5, -2.4, 1, 3.4], [-1, 1, 1, 3.4], [2.4, 5, 1, 3.4]], back: [[-1.4, 1.4, 1.2, 3.5]], items, seats, spots: [at('down', 8, 4.05, 9.45, 1.4, 4.05)], arrive: [7.85, 4.05, HALF_PI], staff: [], guests: 7,
      lamps: [[-2.5, 1.3, -3.6, .55], [-2.5, 1.3, -.8, .55], [2.5, 1.3, -3.6, .55], [2.5, 1.3, -.8, .55], [-6.6, 2.8, 4.4, 1.3], [1.5, 3, 6, 1.3], [-8, 3.4, -3, 1.4], [8, 3.4, -3, 1.4]], cool: true }
  },
  market() {
    const items = [item('till', -2.6, 4.2, .9, 2.4, .95), item('till', .7, 4.2, .9, 2.4, .95, { shut: true }), item('fridge', 0, -6.05, 14, .9, 2.3), item('bread', -8.55, -1.5, .8, 4.2, 1.95), item('fruit', 6.4, -.6, 1.7, 4.4, .9), item('gear', 6.2, 5.2, 3.2, .7, 1.9), item('xmas', -8.25, 5.6, .8, .8, 2.3, { round: true })]
    for (const x of [-4.5, -1, 2.5]) items.push(item('aisle', x, -1.6, 1, 5.4, 1.75)); const s = (n, x, z, mx, mz) => at('shelf:' + n, x, z, mx, 1.35, mz)
    return { w: 18, d: 13, h: 4.1, door: -6.6, wins: [[-3.6, 8.4, .8, 3.2]], back: [], items, seats: [], guests: 0, staff: [[-1.55, 4.2, HALF_PI]],
      spots: [at('till', -3.55, 4.2, -2.6, 1.5, 4.2), at('gear', 6.2, 4.4, 6.2, 1.5, 5.2), s('Apples', 5.05, .7, 6, .7), s('Oranges', 5.05, -1.6, 6, -1.6), s('Bread', -7.6, -1.5, -8.4, -1.5), s('Milk', -3.2, -5.1, -3.2, -5.8), s('Cheese', 3.2, -5.1, 3.2, -5.8), s('Soup', -3.5, -.6, -4.1, -.6), s('Cocoa', -.02, -2.8, -.6, -2.8), s('Pasta', 1.5, .2, 2.1, .2), s('Tea', 3.5, -3, 2.9, -3)],
      lamps: [[-6.5, 3.8, -3.4, 1.6], [-1, 3.8, -3.4, 1.6], [4.8, 3.8, -3.4, 1.6], [-6.5, 3.8, 1, 1.6], [-1, 3.8, 1, 1.6], [4.8, 3.8, 1, 1.6], [-3.4, 3.8, 5, 1.3], [5, 3.8, 5, 1.3]], cool: true }
  },
}
// The plan of a room, with its walls to bump into and the seats that regulars have taken.
export function plan(place) {
  const p = PLANS[place.floor ? place.kind + 'Up' : place.kind](); p.solid = new Indoors(p.w, p.d, p.h, [...p.items, ...p.staff.map(([x, z]) => ({ x, z, w: .5, d: .5, h: 1, round: true }))]); p.taken = new Set()
  for (let k = 0; p.taken.size < p.guests && k < 60; k++) p.taken.add(hash((place.seed + (place.floor ? 11 : 0)) * 131 + k * 17) * p.seats.length | 0)
  // Upstairs has no door: you come up the stairs and go back down them.
  const f = p.items.find(i => i.t === 'fire'); if (f) { p.fx = f.x - 3; p.fz = f.z + .3 }
  if (p.up) p.enter = p.arrive; else { p.spots.push(at('door', p.door, p.d / 2 - .75, p.door, 1.5, p.d / 2)); p.enter = [p.door, p.d / 2 - 2.3] }
  // Where you stand up to: the nearest free floor beside each seat.
  for (const s of p.seats) { let best = null; for (let r = .5; r < 1.5 && !best; r += .1) for (let a = 0; a < 6.28; a += .4) { const q = { x: s.x + Math.cos(a) * r, z: s.z + Math.sin(a) * r }; if (p.solid.ok(q, MOVE + .03)) { best = q; break } } s.out = best }
  return p
}

// The holiday market in Bryant Park. What each stall sells. Warm things warm you now, food goes in your pocket for later, hand warmers keep the cold off.
export const STALLS = [
  { n: 'Skate rental', color: '#2f6fd0', items: [{ name: 'Skates for the day', what: 'Glide on the ice, and fast', price: 6, skates: true }] },
  { n: 'Hot cider', color: '#c8202b', items: [{ name: 'Mulled apple cider', what: 'Hot, with cinnamon and orange', price: 4, warm: 240, cup: true }, { name: 'Spiced hot chocolate', what: 'With a cloud of cream', price: 4, warm: 240, cup: true }] },
  { n: 'Roasted chestnuts', color: '#7a4f2e', items: [{ name: 'Bag of chestnuts', what: 'Hot from the brazier. For later', price: 3, food: 1 }] },
  { n: 'Hand warmers', color: '#d9a51f', items: [{ name: 'Pair of hand warmers', what: 'No cold outside for 10 minutes', price: 5, warmers: 600 }] },
  { n: 'Knitted hats', color: '#3f8f7b', items: [{ name: 'Wool hat', what: 'The cold gets to you a third slower. Yours to keep', price: 25, hat: true }] },
  { n: 'Gingerbread', color: '#b5653f', items: [{ name: 'Gingerbread house', what: 'Two pieces, for later', price: 5, food: 2 }, { name: 'Soft pretzel', what: 'Warm and salty, for later', price: 3, food: 1 }] },
  { n: 'Ornaments', color: '#b0266e', items: [{ name: 'Glass ornament', what: 'Hang it on the big tree here. It stays there for you', price: 6, ornament: true }] },
  { n: 'Dumplings', color: '#3a4a5e', items: [{ name: 'Hot dumplings', what: 'Warms you right through', price: 6, warm: 150 }] },
]
