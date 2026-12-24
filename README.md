# Snow day Midtown

A multiplayer snow simulator set in a real square kilometre of Manhattan, 40th to 53rd Street and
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
| W A S D | Drive or walk |
| Mouse | Look. On foot, hold and release to throw a snowball |
| Space | Plow: lift or drop the blade. Others: handbrake |
| E | Get in, get out, or ride with a friend |
| F / B | On foot: shovel / build a snowman |
| N, H, T | New job, horn, chat |
| G, M, R | Garage, map, radio |

## Study: the reading room

Open `/study`. It is a focus timer in a warm room above the same snowy streets.

- Timer: 25/5, 50/10, 90/20, custom, or no limit. It survives reloads and counts correctly in a background tab.
- Each focused minute drives your plow along one more 14 m stretch. All of Midtown takes about 19 hours.
- Tasks and notes, kept in the browser.
- Four styles of endless generated music, a mixer (fireplace, wind, street, café), or any YouTube link.
- Five views, five times of day (one follows New York), four kinds of weather.
- Rooms: send the invite link and friends sit at the desk next to you. "Join timer" puts you in step with them. Chat waits for your break.
- On a break you can get up, walk around, pet the cat and sit next to a friend. When the next session starts you walk back to your stool.

Keys: W A S D or arrows walk (or click the floor), E uses what is near, Space starts and pauses, M is music, F is full screen, Esc closes a panel.

Code: `study.js` (page), `focus.js` (timer), `lofi.js` (sound), `scene.js` (views and plow route), `room.js` (interior and people), `walk.js` (walking and seats).

## How it works

- `public/js/snow.js`: snow is one byte of depth per 25 cm. Plowing moves it into a ridge; tyres and boots pack it; weather refills it.
- `public/js/drive.js`: grip and drag come from the snow under the wheels, so open streets are faster.
- `public/js/net.js`: each player publishes one small object. Plowing is replayed on every screen from the plow's movement, so no snow data is sent while playing. A joining player gets a bitmap of the open streets.
- `public/js/traffic.js`: cars follow trips worked out in advance and played from the clock, so everyone sees the same traffic without a host.
- `server.mjs`: a relay with rooms, size limits and rate limits. Nobody is sent their own news. `files.mjs` serves the static files and answers "not changed" when the browser already has one.

### What keeps it fast

- `public/js/world.js`: starts before the 3D engine has loaded. The slow map work is shared by two workers (`world.worker.js`), and everything that does not need it is made ready in the meantime.
- `public/js/post.js`: glow and tone mapping with one resolve a frame, and a warm-up that draws everything once in small steps, so the first picture does not freeze the page.
- `public/js/pace.js`: lowers the resolution only if that really helps. The study room runs at 30 frames a second in use, 20 while you work and 15 on battery. The city game drops to 30 behind the menu or another window.
- `public/js/buildings.js`, `props.js`: one draw call for all buildings, nearest first, and one per kind of prop, holding only what is in view.
- `public/sw.js`: keeps a copy in the browser, so a second visit opens even while the server is asleep. An update fetches only the files that changed. It is off on localhost; add `?offline` to try it.
- `.br` files: three big files packed ahead of time. After changing one of them (or rebuilding the map), run `npm run pack`. The tests remind you.

Players are trusted: each client counts its own money. That suits playing with friends, not a public ranking.

## Tests

`npm test` starts the real server and checks relaying, rooms, late joiners, junk input, flooding, the player cap, file access and caching.
It also checks the timer, walking, frame pacing, and that pages ask for every script they need.

## Rebuild the map

```
bash tools/fetch-osm.sh osm.json
node tools/build-city.mjs osm.json
npm run pack
```

To use another place, change the box in `fetch-osm.sh` and the centre and rotation at the top of
`build-city.mjs`. Lane widths and the two avenues that start open are written for Midtown.

## Credits

Map data © OpenStreetMap contributors, ODbL. three.js, MIT (`public/vendor/THREE-LICENSE.txt`).
Overpass typeface from Google Fonts. All models, sound and the default radio music are generated in code.
