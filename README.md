# Wrong Way

Paul and Wicked's phone game, at https://paulbordjadze.com/wrong-way/ behind one shared password. Plain
JavaScript modules, no build step to play it and no dependencies.

## The game

Everything drives itself now, except you, and you're going the wrong way. One thumb: your car is where your finger is.

- **One rule: they blink first.** Point at a self-driving car and hold; when its ring closes it breaks and swerves away
  from you into whatever is beside it. Come at its left and it goes right. You are aiming the crash. Holding later pays more.
- **What can end a run:** hitting something square (lorries and tankers can't turn, wrecks don't care), or the police,
  who gain on you whenever you stop scaring people. Clipping a corner only shoves it aside.
- **Chains:** each flinch or shave within 1.5 s of the last adds a link: more speed, a bigger multiplier, and at 18 the
  film turns negative and for 5 s you go through everything.
- **Five places**, each adding one kind of driver, each ending in a wall of police cars with no gap: hold your nerve.
  You can start from any place you've reached. Past the last one is the ending (don't spoil it; it's `startHome` in `sim.js`).
- **Score is damage in dollars**, handed to you as a traffic citation. 30 charges on the rap sheet unlock six cars. Courteous, the company that drives
  everyone, comments on each citation: a light joke about self-driving car makers and AI labs (Paul, 2026-12-29 ET).
- **Today's road** is the same for everyone that day. **Duel** is 75 seconds of the same road on two phones, most damage wins.

Every cue is drawn on the car it's about, so the game plays the same muted. Keep it to one verb: the earlier version
lost its fun as systems piled up (Paul picked this direction 2026-12-29 ET).

## Files

- `game/tune.js`: every number, the kinds of car, the places, the formations (`FORMS`, drawn as strings) and your cars.
- `game/sim.js`: the rules, with no DOM. The road comes from a seed; physics from another, so formations never depend on how you drive.
- `game/looks.js`: the list of looks and the shape each has to have. `game/look.js` (scratched film), `game/cars.js` (every vehicle), `game/letters.js` (the scratched lettering). See `looks/scratched-film.md`.
- `game/sound.js`: all synthesized. `game/charges.js`: the rap sheet. `game/save.js`: what the phone remembers (localStorage).
- `game/courteous.js`: the company's one-line statement on each citation, meant to be edited by hand. No real company is ever named.
- `game/driver.js`: something that can drive; the bots and the demo behind the menu. `game/net.js`: the duel's room and the run log.
- `game/main.js`: screens, input and the loop. `index.html`, `login.html`: the pages. `game/fonts.css`: Overpass, embedded (SIL OFL).
- `lab/tree.js`: the idea tree drawn at `/wrong-way/lab` (see The lab).
- `server.js`: everything served under `/wrong-way/`. `worker.js`: the Worker's entry; `wrangler.toml`: its bindings.
- `tools/build.mjs`: the whole game as one HTML file that needs no server (`dist/index.html`): what an app wrapper loads.
  Without a server it hides Duel and sends nothing. `tools/store.mjs`: the App Store's icon and screenshots, into `store/`.

## Serving

This repo is its own Cloudflare Worker, `wrong-way`. Every push to main deploys it (Workers Builds) and every
other branch gets a Preview. paulbordjadze.com has no copy of the game: its Worker hands every `/wrong-way/`
request to this one through a service binding (`WRONG_WAY`). `server.js` bundles the files above into the Worker
(`with { type: 'text' }` imports). A new file under `game/` needs a line in `server.js`'s `FILES`.

- **Password:** the Worker secret `WW_PASSWORD` (Cloudflare dashboard: Workers > wrong-way > Settings >
  Variables and Secrets). Case doesn't matter. Signing in sets a 400-day cookie; changing the password signs everyone
  out. With no secret set, `/wrong-way/` is a 404.
- **Duel:** a Durable Object per room (`WrongWayRoom`, binding `WW_ROOM`) relays messages between two phones. Both lay
  the same road from a shared seed; each sends its position and its damages. The room is `main`; `#room=<name>` picks another.
- **Run log:** on by default (the password page says so); Settings > Send run stats turns it off. Each run's summary (no
  name, no device id) goes to Workers KV `paulbordjadze-com-wrong-way` (binding `WW_KV`) as `run:<time>`, kept 400 days.
  Read it signed in at `/wrong-way/runs` (latest 300, JSON). `release` 17 and up is this game: `pay`, `flinches`,
  `wrecks`, `pile`, `burns`, `place` (reached), `from` (started), `car`; `closeCalls` is shaves, `bestStreak` the longest chain.
- **Home screen:** `manifest.webmanifest` and `icons/` (The Sign, drawn in `icons/sign.svg`) are served without the
  password, so Add to Home Screen gives a full-screen app.
- **Versions:** Settings shows `version <RELEASE> · <build>`. RELEASE is in `game/tune.js` (bump it when you ship); the
  build is a hash of the game's files, also at `/wrong-way/version`. Between runs the page checks that address and
  reloads itself into a new deploy.

## The lab

Experiments live on branches named `idea/<something>`. Each gets a Worker Preview, a full copy of the game at
`https://idea-<something>-wrong-way.paul-bordjadze.workers.dev/wrong-way/`, behind the same password, with a
LAB tag naming its branch, its own duel rooms and its own run log (KV `paulbordjadze-com-wrong-way-lab`, keys
`run:<branch slug>:<time>`). Previews of any other branch serve no game. Deleting the branch deletes its preview.

- **Tree:** `lab/tree.js` (hand-edited; main's copy counts) arranges idea nodes and the branches under each.
  `/wrong-way/lab` draws it with each live preview's link (signed in already), last commit line and time. Live
  `idea/` branches it doesn't place show as Unsorted; listed ones that are gone show struck through.
- **Live previews** come from the Cloudflare API, read with the Worker secret `WW_CF_TOKEN` (an account token that
  can only read Workers). Without it the page still draws the tree and says why.
- **Previews' password** is the preview base config's secret `WW_PASSWORD` (`npx wrangler preview base-config secret
  put WW_PASSWORD`). It reaches new previews only; change an existing one with `npx wrangler preview secret put`.

## The ads

`ads/` films the launch videos from the real game: `node ads/record.mjs all` (into `dist/ads/`), one frame at a time from
seeded runs, with the game's own sound. After a change to the rules run `node ads/takes.mjs` first, which finds the runs
worth filming again. What each ad says is in `ads/spots.mjs`; captions and the order to post in are in `ads/POSTS.md`.

## Testing

```bash
node test/bots.mjs        # bots play the rules: how long each lasts and earns, and the promises the tuning must keep
node tools/build.mjs && node test/shots.mjs   # every screen and place in headless Chromium, pictures in shots/
npx wrangler dev          # needs WW_PASSWORD=... in .dev.vars (git-ignored)
node test/page.mjs        # the served page: password, a run and its log, sound, two phones in a duel
node test/lab.mjs         # the lab page and a pretend idea/ preview (its header says how to start the servers)
```

Run the bots after changing anything in `tune.js` or `sim.js`.
