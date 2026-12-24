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

## How it works

- `public/js/snow.js`: snow is one byte of depth per 25 cm. Plowing moves it into a ridge; tyres and boots pack it; weather refills it.
- `public/js/drive.js`: grip and drag come from the snow under the wheels, so open streets are faster.
- `public/js/net.js`: each player publishes one small object. Plowing is replayed on every screen from the plow's movement, so no snow data is sent while playing. A joining player gets a bitmap of the open streets.
- `public/js/traffic.js`: cars follow trips worked out in advance and played from the clock, so everyone sees the same traffic without a host.
- `server.mjs`: static files and a relay with rooms, size limits and rate limits.

Players are trusted: each client counts its own money. That suits playing with friends, not a public ranking.

## Tests

`npm test` starts the real server and checks relaying, rooms, late joiners, junk input, flooding, the player cap and file access.

## Rebuild the map

```
bash tools/fetch-osm.sh osm.json
node tools/build-city.mjs osm.json
```

To use another place, change the box in `fetch-osm.sh` and the centre and rotation at the top of
`build-city.mjs`. Lane widths and the two avenues that start open are written for Midtown.

## Credits

Map data © OpenStreetMap contributors, ODbL. three.js, MIT (`public/vendor/THREE-LICENSE.txt`).
Overpass typeface from Google Fonts. All models, sound and the default radio music are generated in code.
