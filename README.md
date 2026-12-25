# Maplewood

![Maplewood: a calm, blocky autumn study town](docs/banner.png)

**Play: https://maplewood.onrender.com**

A calm, blocky multiplayer study town in a golden autumn forest, laid out on the real map of Midtown Manhattan,
40th to 53rd Street and 8th to Madison Avenue. Every café, shop, bookshop and the library is a cabin at its real spot;
the rest is a forest of maples and cherry blossoms with a winding river and cobble paths. Study in a café or the
library, take your breaks walking the forest paths, and spend what you earn on drinks and sweets. Places, streets and
shop names come from OpenStreetMap; `tools/forest.mjs` turns that street map into the forest.

## Sign in with Discord

On the live site you sign in with Discord, and only with Discord: no Discord account, no city. Your Discord name is
the one everyone sees; the server puts it on you and ignores any other name. Only your Discord id, display name and
picture are used (the `identify` scope), kept in a signed cookie for 30 days. Nothing is stored on the server.

Sign-in turns on when the server has two settings, and is off without them (on your own computer you just type a name):

1. At https://discord.com/developers/applications make an application. Under OAuth2, add the redirect
   `https://<your site>/auth/discord/callback`.
2. On the server (on Render: the service's Environment page), set `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` to
   that application's Client ID and Client Secret. On Render the site's address is found on its own; elsewhere also
   set `PUBLIC_URL`.

## Inside Discord (an Activity)

Maplewood also runs inside Discord, from the Activities button in any voice channel. Everyone who opens it in the same
channel starts in the same city, and each player's Discord profile shows what they are doing, such as "Studying at
Gregory Coffee", with the city and how many are there. The normal website is unchanged, and never downloads Discord's SDK.

To switch it on, in the Discord Developer Portal for the app:

1. **Activities > URL Mappings**: set the root mapping, prefix `/`, to target `maplewood.onrender.com` (no `https://`).
2. **Activities > Settings**: turn on Enable Activities.

It needs the same `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` as sign-in. Inside Discord, the game signs in through
Discord itself (`POST /auth/activity`), asks for `identify` and `rpc.activities.write`, and carries its pass to the city
instead of a cookie. `public/vendor/discord-sdk.js` is Discord's Embedded App SDK 2.5.0, bundled into one file with esbuild;
it loads only inside Discord. Fonts from Google are blocked inside Discord, so it falls back to the system fonts there.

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
| Mouse | Look. Hold and release to toss an armful of leaves |
| E | Go in, sit down, order, take, pay |
| F / B | Rake / make a leaf pile |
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
go for a walk outside (a real break pays $3), and when it ends the light shows the way back to your seat. Press Start studying on the first screen to go straight to a seat in a café, or Study at
the top to start, or to see how far the nearest place to sit is. The old address, `/study`, now brings you here.

## Parks

Every park big enough to sit in has benches along its edges, park lamps and snowy bushes. Sit on a bench with E, and
press E again to study there, as in a café; it is colder, so bring a hot drink or hand warmers. A walk through a park on
a break pays $2 more.

Bryant Park's lawn is a skating rink, as it is every winter. On the ice you slide; skates from the rental stall make
you glide, and fast. Eight market stalls sell skates for the day, hot cider and cocoa, chestnuts, hand warmers, a wool
hat (the cold gets to you a third slower, for good), gingerbread and pretzels, dumplings, and glass ornaments that stay
on the big tree for you. Benches face the ice, and the fountain at the Sixth Avenue end is frozen.

When you study you can say what you are working on. It shows in the clock at the top and, while you focus, next to your
name in your friends' list. "Your week" shows the last seven days as bars, with your streak.

## Christmas

The city is dressed for it: lights strung across the side streets and along the shop fronts, a wreath on every lamp post
and on the doors you can open, a decorated tree on each side of those doors and inside each room, and the big tree at
Rockefeller Center. The cafés serve a Christmas menu: candy cane espresso, gingerbread latte, peppermint hot chocolate,
a drink of their own like eggnog latte or figgy pudding latte, and sweets such as stollen, yule log and gingerbread men.

## How it works

- `public/js/snow.js`: snow is one byte of depth per 25 cm. Shovels throw it, tyres and boots pack it, weather refills it.
- `public/js/solid.js`: everything you cannot walk through. Things are sorted into 8 m squares, so a step looks at one short list. Long steps are split up, so nothing thin is skipped on a slow computer.
- `public/js/places.js`: finds the places on the map and lays out their rooms. The same plan is used to draw a room (`inside.js`) and to walk in it.
- `public/js/jobs.js`: errands, as lists of steps.
- `public/js/net.js`: each player publishes one small object. Footprints and shovelling are replayed on every screen from the player's movement, so no snow data is sent.
- `public/js/traffic.js`: cars follow trips worked out in advance and played from the clock, so everyone sees the same traffic without a host.
- `server.mjs`: a relay with rooms, size limits and rate limits. `auth.mjs` is the Discord sign-in. Nobody is sent their own news. `files.mjs` serves the static files and answers "not changed" when the browser already has one.

### What keeps it fast

- Each room is a scene of its own. While you are inside, the city is not drawn and its traffic, crowd and snow stand still. The room behind a door is built a few milliseconds at a time while you walk up to it, so going in does not stop the picture.
- `public/js/shapes.js`: a person is one mesh with six bones, not seven meshes.
- `public/js/snow.js`: snow falls at full pace within 128 m of you. The rest of the city catches up in bigger, rarer steps and ends up just as deep.
- `public/js/world.js`: starts before the 3D engine has loaded. The slow map work is shared by two workers (`world.worker.js`), and everything that does not need it is made ready in the meantime.
- `public/js/post.js`: glow and tone mapping with one resolve a frame, and a warm-up that draws everything once in small steps, so the first picture does not freeze the page.
- `public/js/pace.js`: lowers the resolution only if that really helps. If the processor is what is slow, the glow goes instead and shadows are redrawn less often. The game drops to 30 frames a second behind the menu or another window.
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
