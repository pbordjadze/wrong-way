# Wrong Way

Paul and Wicked's phone game, at https://paulbordjadze.com/wrong-way/ (open to anyone), and an iPhone and
Android app in `app/`. Plain JavaScript modules; playing it on the web needs no build step and no dependencies.

## The game

Everything drives itself now, except you, and you're going the wrong way. One thumb: your car is where your finger is.

- **One rule: they blink first.** Point at a self-driving car and hold; when its ring closes it breaks and swerves away
  from you into whatever is beside it. Come at its left and it goes right. You are aiming the crash. Holding later pays more.
- **What can end a run:** hitting something square while it's still driving, a lorry or tanker in any state, or the
  police, who gain on you whenever you stop scaring people. **Wrecks can't hurt you**: a wrecked car is shoved aside, and
  every look draws it so it can't be mistaken for a live one. Clipping a corner only shoves it aside too.
- **Chains:** each flinch or shave within 1.5 s of the last adds a link: more speed, a bigger multiplier, and at 18 the
  film turns negative and for 5 s you go through everything.
- **Five places**, each adding one kind of driver, each ending in a wall of police cars with no gap: hold your nerve.
  You can start from any place you've reached. Past the last one is the ending (don't spoil it; it's `startHome` in
  `sim.js`), and after it a sixth start, No way home, which has none.
- **Score is damage in dollars**, handed to you as a traffic citation. 30 charges on the rap sheet unlock six cars. Courteous, the company that drives
  everyone, comments on each citation: a light joke about self-driving car makers and AI labs (Paul, 2026-12-29 ET).
- **The end screen stays bare**: one number, one joke, one line of news (Paul, 2026-12-29 ET: busy "reads as AI slop").
  Everything else waits behind Details.
- **Dare a friend:** a link that carries your road and your damage (`game/dare.js`), nothing kept on a server. Its page,
  `/wrong-way/dare/<code>`, opens the app if it's there (`wrongway://dare/<code>`). Fill in
  `STORES` in `server.js` once the app is out and the page shows where to get it.
- **Looks, extras, coins, ads:** what's for sale and why is `MONEY.md`; how to draw a look, `looks/`.
- **Today's road** is the same for everyone that day. **Duel** is 75 seconds of the same road on two phones, most damage wins.

Every cue is drawn on the car it's about, so the game plays the same muted. Keep it to one verb: the earlier version
lost its fun as systems piled up (Paul picked this direction 2026-12-29 ET).

## The website is the plain copy

Driving, the score and the looks, every look free, and hardly any words (Paul, 2026-12-31 ET: "get rid of most of the
text and quirky messaging and just leave core gameplay and the looks"). The app keeps everything above. One code base:
`server.js` serves the page with `class="web"`, `game/web.js` reads it as `WEB`, and `index.html` marks what only the app
shows with `.full` and what only the website shows with `.plain`. Duel needs the website's server, so for now nothing offers it.

## Files

- `game/tune.js`: every number, the kinds of car, the places, the formations (`FORMS`, drawn as strings) and your cars.
- `game/sim.js`: the rules, with no DOM. The road comes from a seed; physics from another, so formations never depend on how you drive.
- `game/looks.js`: the list of looks and the shape each has to have. `game/look.js` is scratched film; `look-kit.js` holds
  what the painted ones share; `look-tour.js` is the Grand Tour, a different hand for each place. `game/cars.js` draws
  every vehicle, `game/extras.js` and `shapes.js` the small cosmetics. Read `looks/terraforma.md` before adding a look.
- `game/smooth.js`: keeps it smooth (see Smoothness). `game/dare.js`: a drive as a link.
- `game/shop.js`: what's for sale and when an ad may show. `game/rewards.js`: wanted levels, warrants, days at large.
  `game/menus.js`: garage, rap sheet, shop. `game/phone.js`: the phone's own features, or the browser's nearest thing.
- `game/sound.js`: all synthesized. `game/charges.js`: the rap sheet. `game/save.js`: what the phone remembers (localStorage).
- `game/courteous.js`: the company's one-line statement on each citation, meant to be edited by hand. No real company is ever named.
- `game/driver.js`: something that can drive; the bots and the demo behind the menu. `game/net.js`: the duel's room and the run log.
- `game/web.js`: whether this is the website's plain copy. `game/main.js`: screens, input and the loop. `index.html`, `login.html`: the pages. `game/fonts.css`: Overpass, embedded (SIL OFL).
- `lab/tree.js`: the idea tree drawn at `/wrong-way/lab` (see The lab).
- `server.js`: everything served under `/wrong-way/`. `worker.js`: the Worker's entry; `wrangler.toml`: its bindings.
- `tools/build.mjs`: the whole game as one HTML file that needs no server (`dist/index.html`): what an app wrapper loads.
  Without a server it hides Duel and sends nothing. `tools/store.mjs`: the App Store's icon and screenshots, into `store/`.

## Smoothness

The target is 60 frames a second on an iPhone 8 (the oldest that runs iOS 16, the oldest the app supports). Three things
hold it there: looks draw kept pictures, all made before a drive starts, so nothing is built mid-drive; the rules run in
even steps of 1/120 s; and `game/smooth.js` watches real frame times and draws fewer dots on a phone that falls behind,
never changing the rules. `node test/perf.mjs` slows the processor four times and judges the **worst** frames. On a real
phone, tap the version in Settings five times to see its frame times.

## The app

`app/` wraps the one-file build with Capacitor (Node 24). `npm ci && npm run sync` there, then open `ios/App` in Xcode or
`android/` in Android Studio. `app/native.js` is everything the phone adds: knocks, sharing, reminders, the store, AdMob.
`app/art.mjs` draws the icons. `.github/workflows/app.yml` builds and starts both when a commit message says [ios] or
[android].

**Before you ship:** put real AdMob ids in `app/ids.json` and set `live` to true (they're Google's test ids now); make the
products in both stores with the ids in `MONEY.md`; settle the app id, `com.paulbordjadze.wrongway`, which can't change
after the first upload; and do what `store/listing.md` lists.

## Serving

This repo is its own Cloudflare Worker, `wrong-way`. Every push to main deploys it (Workers Builds) and every
other branch gets a Preview. paulbordjadze.com has no copy of the game: its Worker hands every `/wrong-way/`
request to this one through a service binding (`WRONG_WAY`). `server.js` bundles the files above into the Worker
(`with { type: 'text' }` imports). A new file under `game/` needs a line in `server.js`'s `FILES`.

- **Open:** anyone can play, no password (Paul, 2026-12-31 ET). Adding to the run log is limited per address.
- **Password:** still asked for by `/wrong-way/lab`, reading `/wrong-way/runs`, and the `idea/` previews. It is the Worker secret `WW_PASSWORD` (Cloudflare dashboard: Workers > wrong-way > Settings >
  Variables and Secrets). Case doesn't matter. Signing in sets a 400-day cookie; changing the password signs everyone
  out. With no secret set, those are closed and the game still plays.
- **Paul's sign-in:** paulbordjadze.com/everything/open/wrong-way signs Paul in without typing it. The site's Worker
  checks him, then asks this one for the cookie through the entrypoint `Door` (`worker.js`, binding `WRONG_WAY_DOOR` there).
- **Duel:** a Durable Object per room (`WrongWayRoom`, binding `WW_ROOM`) relays messages between two phones. Both lay
  the same road from a shared seed; each sends its position and its damages. The room is `main`; `#room=<name>` picks another.
- **Run log:** on by default; Settings > Send run stats turns it off. Each run's summary (no
  name, no device id) goes to Workers KV `paulbordjadze-com-wrong-way` (binding `WW_KV`) as `run:<time>`, kept 400 days.
  Read it signed in at `/wrong-way/runs` (latest 300, JSON). `release` 17 and up is this game: `pay`, `flinches`,
  `wrecks`, `pile`, `burns`, `place` (reached), `from` (started), `car`; `closeCalls` is shaves, `bestStreak` the longest chain.
- **Home screen:** `manifest.webmanifest` and `icons/` (The Sign, drawn in `icons/sign.svg`) are open
  on previews too, so Add to Home Screen gives a full-screen app.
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
node test/money.mjs       # what's offered when, and what a drive earns
node tools/build.mjs      # the next ones read dist/
node test/shots.mjs       # every screen and place in headless Chromium, pictures in shots/
node test/flow.mjs        # the shop, ads, coins and tickets, clicked through
node test/dare.mjs        # a dare from link to rematch, and the quiet resolution step
node test/perf.mjs        # the worst frames of every look on a slowed processor
node app/build.mjs && node test/app.mjs   # the app's page on a pretend phone and store
npx wrangler dev          # needs WW_PASSWORD=... in .dev.vars (git-ignored)
node test/page.mjs        # the served page: what's open and what isn't, a run and its log, sound, a dare, two phones in a duel
node test/lab.mjs         # the lab page and a pretend idea/ preview (its header says how to start the servers)
```

Run the bots after changing anything in `tune.js` or `sim.js`.
