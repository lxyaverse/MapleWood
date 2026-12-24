# Snow day Midtown

A multiplayer winter walk through a real square kilometre of Manhattan, 40th to 53rd Street and
8th to Madison Avenue. Buildings, heights, streets, trees, signals and shop names come from OpenStreetMap.

## Play

```
npm install
npm start
```

Open http://localhost:8790. The terminal also prints a same-Wi-Fi address for friends.
Everyone who types the same **city code** is in the same city (up to 24 players). A link such as
`http://localhost:8790/?city=friday` fills the code in.

To play over the internet, run `server.mjs` on any host that runs Node 20+ and allows WebSockets.
It reads `PORT` from the environment.

| Key | Does |
| --- | --- |
| W A S D | Walk. Hold Shift to run |
| Mouse | Look. Hold and release to throw a snowball |
| E | Go in, sit down, order, take, pay |
| F / B | Shovel / build a snowman |
| Q | Eat something from your pocket |
| Space, H, T | Jump, wave, chat |
| N | Ask for a different errand |
| P, M, R | Places, map, radio |

You can walk into the Public Library, bookshops, cafés and supermarkets, all where the real ones are. Places (P) lists the
nearest and shows the way. Cafés sell hot drinks, books can be read in a chair, and supermarkets have food, boots and shovels.
Being cold slows you down a little; a warm room or a hot drink fixes it. Errands pay: deliveries, groceries for a neighbour,
library books, putting returns back, stocking shelves, and doorways to dig out. Every café has the basics, two more drinks and
one drink nobody else pours, with a coffee card (every sixth drink is free) and a count of the drinks you have tried. Behind any
café counter you can work a shift: customers say what they want, and the right drink earns a tip.

## Studying in the city

Sit down in any café, library or bookshop and press E to start the focus timer: 25, 50 or 90 minutes, or no timer at all.
Study music plays while you work. The clock runs only while you sit, and every focused minute pays $1. When a break starts,
go for a walk outside (a real break pays $3), and when it ends the light shows the way back to your seat. Press Study at
the top to start, or to see how far the nearest place to sit is.

## Christmas

The city is dressed for it: lights strung across the side streets and along the shop fronts, a wreath on every lamp post
and on the doors you can open, a decorated tree on each side of those doors and inside each room, and the big tree at
Rockefeller Center. The cafés serve a Christmas menu: candy cane espresso, gingerbread latte, peppermint hot chocolate,
a drink of their own like eggnog latte or figgy pudding latte, and sweets such as stollen, yule log and gingerbread men.

## Study: the reading room

The older study page is still at `/study` (its Game button brings you back). It is a focus timer in a warm room above the same snowy streets.

- Timer: 25/5, 50/10, 90/20, custom, or no limit. It survives reloads and counts correctly in a background tab.
- Each focused minute clears one more 14 m stretch of street. The Walk along view follows you as you do it. All of Midtown takes about 19 hours.
- Tasks and notes, kept in the browser.
- Four styles of endless generated music, a mixer (fireplace, wind, street, café), or any YouTube link.
- Five views, five times of day (one follows New York), four kinds of weather.
- Rooms: send the invite link and friends sit at the desk next to you. "Join timer" puts you in step with them. Chat waits for your break.
- On a break you can get up, walk around, pet the cat and sit next to a friend. When the next session starts you walk back to your stool.

Keys: W A S D or arrows walk (or click the floor), E uses what is near, Space starts and pauses, M is music, F is full screen, Esc closes a panel.

Code: `study.js` (page), `focus.js` (timer), `lofi.js` (sound), `scene.js` (views and the route you clear), `room.js` (interior and people), `walk.js` (walking and seats).

## How it works

- `public/js/snow.js`: snow is one byte of depth per 25 cm. Shovels throw it, tyres and boots pack it, weather refills it.
- `public/js/solid.js`: everything you cannot walk through. Things are sorted into 8 m squares, so a step looks at one short list. Long steps are split up, so nothing thin is skipped on a slow computer.
- `public/js/places.js`: finds the places on the map and lays out their rooms. The same plan is used to draw a room (`inside.js`) and to walk in it.
- `public/js/jobs.js`: errands, as lists of steps.
- `public/js/net.js`: each player publishes one small object. Footprints and shovelling are replayed on every screen from the player's movement, so no snow data is sent.
- `public/js/traffic.js`: cars follow trips worked out in advance and played from the clock, so everyone sees the same traffic without a host.
- `server.mjs`: a relay with rooms, size limits and rate limits. Nobody is sent their own news. `files.mjs` serves the static files and answers "not changed" when the browser already has one.

### What keeps it fast

- Each room is a scene of its own. While you are inside, the city is not drawn and its traffic, crowd and snow stand still. The room behind a door is built a few milliseconds at a time while you walk up to it, so going in does not stop the picture.
- `public/js/shapes.js`: a person is one mesh with six bones, not seven meshes.
- `public/js/snow.js`: snow falls at full pace within 128 m of you. The rest of the city catches up in bigger, rarer steps and ends up just as deep.
- `public/js/world.js`: starts before the 3D engine has loaded. The slow map work is shared by two workers (`world.worker.js`), and everything that does not need it is made ready in the meantime.
- `public/js/post.js`: glow and tone mapping with one resolve a frame, and a warm-up that draws everything once in small steps, so the first picture does not freeze the page.
- `public/js/pace.js`: lowers the resolution only if that really helps. If the processor is what is slow, the glow goes instead and shadows are redrawn less often. The study room runs at 30 frames a second in use, 20 while you work and 15 on battery. The city game drops to 30 behind the menu or another window.
- `public/js/buildings.js`, `props.js`: one draw call for all buildings, nearest first, and one per kind of prop, holding only what is in view. People, cars and traffic lights outside the picture are left out too. The lists are made again only after you have moved or turned a little.
- `public/sw.js`: keeps a copy in the browser, so a second visit opens even while the server is asleep. An update fetches only the files that changed. It is off on localhost; add `?offline` to try it.
- `.br` files: three big files packed ahead of time. After changing one of them (or rebuilding the map), run `npm run pack`. The tests remind you.

Players are trusted: each client counts its own money. That suits playing with friends, not a public ranking.

## Tests

`npm test` starts the real server and checks relaying, rooms, late joiners, junk input, flooding, the player cap, file access and caching.
It also checks the timer, walking, collision, rooms, errands, frame pacing, and that pages ask for every script they need.

## Rebuild the map

```
bash tools/fetch-osm.sh osm.json
node tools/build-city.mjs osm.json
npm run pack
```

To use another place, change the box in `fetch-osm.sh` and the centre and rotation at the top of
`build-city.mjs`. Lane widths are written for Midtown, and so is the library (`places.js`).

## Credits

Map data © OpenStreetMap contributors, ODbL. three.js, MIT (`public/vendor/THREE-LICENSE.txt`).
Overpass typeface from Google Fonts. All models, sound and the default radio music are generated in code.
