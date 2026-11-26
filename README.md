# Wrong Way

Paul and Wicked's phone game, at https://paulbordjadze.com/wrong-way/ behind one shared password. Plain
JavaScript modules, no build step and no dependencies. The design brief is kept with the game's project, not here.

## Files

- `game/config.js`: every tuning number (speeds, unlocks, rage, the difficulty dial, the voice's pacing).
- `game/sim.js`: the rules, with no DOM: traffic, steering, crashes, races, rage, mood, bots. Deterministic from a seed.
- `game/draw.js`, `game/audio.js`: picture and sound (all sound is synthesized).
- `game/voice.js`: the voice's lines and when it speaks. `game/trash-talk.js`: race trash talk, meant to be edited by hand.
- `game/profile.js`: what the phone remembers (localStorage only). `game/net.js`: race room and run log.
- `game/main.js`: screens, input and the loop. `index.html`, `login.html`: the pages.
- `server.js`: what the Worker (`terra.js`) runs for `/wrong-way/`: the password, the files, race rooms, run log.

## Serving

`terra.js` hands every `/wrong-way/` request to `server.js`, which bundles the files above into the Worker
(`with { type: 'text' }` imports). A new file under `game/` needs a line in `server.js`'s `FILES`.

- **Password:** the Worker secret `WW_PASSWORD` (Cloudflare dashboard: Workers > paulbordjadze-com > Settings >
  Variables and Secrets). Case doesn't matter. Signing in sets a 400-day cookie (a home-screen app keeps its own, so it
  signs in once); changing the password signs everyone out. With no secret set, `/wrong-way/` is the site's 404.
- **Race a friend:** a Durable Object per room (`WrongWayRoom`, binding `WW_ROOM`) relays each phone's car to the
  other. Both phones run the same traffic from a shared seed, so only positions travel. The room is `main`;
  `#room=<name>` on the link picks another.
- **Run log:** off by default; Settings > Send run stats turns it on per phone. Each run's summary (no name, no
  device id) goes to Workers KV `paulbordjadze-com-wrong-way` (binding `WW_KV`) as `run:<time>`, kept 400 days.
  Read it signed in at `/wrong-way/runs` (latest 300, JSON).
- **Home screen:** `manifest.webmanifest` and `icons/` (The Sign, drawn in `icons/sign.svg`) are served without the
  password, so Add to Home Screen gives a full-screen app. In a browser tab, the first tap on a mode goes full screen
  where the browser allows it.
- **Versions:** the home screen shows `version <RELEASE> · <build>`. RELEASE is in `game/config.js` (bump it when you
  ship); the build is a hash of the game's files, also at `/wrong-way/version`. Between runs the page checks that
  address and reloads itself into a new deploy, so nobody clears caches or reinstalls.

## Testing

```bash
node wrong-way/test/bots.mjs        # bots play the rules in Node: distances, causes of death, rage, CPU races, online determinism
npx wrangler dev                    # needs WW_PASSWORD=... in .dev.vars (git-ignored)
node wrong-way/test/page.mjs        # the real page in headless Chromium: password, Endless, Race the voice, two phones racing
```

The oracle bot reads the road and steers perfectly under the steering cap; if it dies in a rage attack, that attack
is unfair. Run the bots after changing spawning, steering, rage or race tuning.
