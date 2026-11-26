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
- `lab/tree.js`: the idea tree drawn at `/wrong-way/lab` (see The lab).
- `server.js`: everything served under `/wrong-way/`: the password, the files, race rooms, run log, the lab page.
- `worker.js`: the Worker's entry; `wrangler.toml`: its bindings.

## Serving

This repo is its own Cloudflare Worker, `wrong-way`. Every push to main deploys it (Workers Builds) and every
other branch gets a Preview. paulbordjadze.com has no copy of the game: its Worker hands every `/wrong-way/`
request to this one through a service binding (`WRONG_WAY`). `server.js` bundles the files above into the Worker
(`with { type: 'text' }` imports). A new file under `game/` needs a line in `server.js`'s `FILES`.

- **Password:** the Worker secret `WW_PASSWORD` (Cloudflare dashboard: Workers > wrong-way > Settings >
  Variables and Secrets). Case doesn't matter. Signing in sets a 400-day cookie (a home-screen app keeps its own, so it
  signs in once); changing the password signs everyone out. With no secret set, `/wrong-way/` is a 404.
- **Race a friend:** a Durable Object per room (`WrongWayRoom`, binding `WW_ROOM`) relays each phone's car to the
  other. Both phones run the same traffic from a shared seed, so only positions travel. The room is `main`;
  `#room=<name>` on the link picks another.
- **Run log:** on by default since release 9 (the password page says so; phones that had the game were switched on
  once); Settings > Send run stats turns it off. Each run carries its release, the phone's run count (`runNo`, no id)
  and the safe grain's numbers (`grain`: share of the run on the line, trusted share, tests passed, saves).
  Since release 13 also: `retryS` (seconds since the last run ended), quits (`cause: quit`), race `margin` (m, + = you
  ahead) and `leadChanges`, `road` in Race the road (its show-offs and all-out pushes, and your tension, crashes and panic
  swerves in the 5 s after each), Sleep's outcome (`sleep`), and `lockTries`/`woke` (opening the game during Sleep's lock). Each run's summary (no name, no
  device id) goes to Workers KV `paulbordjadze-com-wrong-way` (binding `WW_KV`) as `run:<time>`, kept 400 days.
  Read it signed in at `/wrong-way/runs` (latest 300, JSON).
- **Home screen:** `manifest.webmanifest` and `icons/` (The Sign, drawn in `icons/sign.svg`) are served without the
  password, so Add to Home Screen gives a full-screen app. In a browser tab, the first tap on a mode goes full screen
  where the browser allows it.
- **Versions:** the home screen shows `version <RELEASE> · <build>`. RELEASE is in `game/config.js` (bump it when you
  ship); the build is a hash of the game's files, also at `/wrong-way/version`. Between runs the page checks that
  address and reloads itself into a new deploy, so nobody clears caches or reinstalls.

## The lab

Experiments live on branches named `idea/<something>`. Each gets a Worker Preview, a full copy of the game at
`https://idea-<something>-wrong-way.paul-bordjadze.workers.dev/wrong-way/`, behind the same password, with a
LAB tag naming its branch, its own race rooms and its own run log (KV `paulbordjadze-com-wrong-way-lab`, keys
`run:<branch slug>:<time>`). Previews of any other branch serve no game. Deleting the branch deletes its preview.

- **Tree:** `lab/tree.js` (hand-edited; main's copy counts) arranges idea nodes and the branches under each.
  `/wrong-way/lab` draws it with each live preview's link (signed in already), last commit line and time. Live
  `idea/` branches it doesn't place show as Unsorted; listed ones that are gone show struck through.
- **Live previews** come from the Cloudflare API, read with the Worker secret `WW_CF_TOKEN` (an account token that
  can only read Workers). Without it the page still draws the tree and says why.
- **Lab run log:** a lab build logs every run, ended or quit, whatever its Send run stats setting: the summary plus
  `extra` (what the idea adds), `events` (close calls, crashes, new kinds, rage, pickups, forks...), `samples` (every
  2 s: time, metres, speed, mood, x, tension, style, dial) and `trace` (seed, settings and every change of the thumb's
  target), which `node test/replay.mjs run.json` replays in the rules. Anonymous like main's. Read it signed in at the
  preview's `/wrong-way/runs`, or straight from the KV namespace (keys `run:idea-<name>:<time>`) with the Cloudflare
  connector or `npx wrangler kv key list --namespace-id cf17cd547a86404f8c4c1ef0aefd353c --prefix run:idea-`.
- **Previews' password** is the preview base config's secret `WW_PASSWORD` (`npx wrangler preview base-config secret
  put WW_PASSWORD`). It reaches new previews only; change an existing one with `npx wrangler preview secret put`.

## Testing

```bash
node test/bots.mjs        # bots play the rules in Node: distances, causes of death, rage, CPU races, online determinism
npx wrangler dev          # needs WW_PASSWORD=... in .dev.vars (git-ignored)
node test/page.mjs        # the real page in headless Chromium: password, Endless, Race the voice, two phones racing
node test/lab.mjs         # the lab page and a pretend idea/ preview (its header says how to start the servers)
```

The oracle bot reads the road and steers perfectly under the steering cap; if it dies in a rage attack, that attack
is unfair. Run the bots after changing spawning, steering, rage or race tuning.
