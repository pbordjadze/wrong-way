// The idea tree that /wrong-way/lab draws. Edit it by hand: it is yours, not git's.
//
// Each node is an idea: where the game could go. `parent` is the id of the node it grows from ('main' is the
// stable game). `branches` lists the idea/ branches that belong to it; several can share a node, merged in git
// or not. Any live idea/ branch missing from here shows under "Unsorted". A branch listed here whose preview is
// gone (the branch was deleted) shows struck through, so you can drop it from this file.
//
// Only the copy on main counts: the lab page is served from main.

export const TREE = [
  { id: 'main', name: 'Wrong Way', line: 'The stable game, the one Wicked plays.', parent: null, branches: [] },

  // Two of your parked ideas, as examples. Rename, rewrite or delete them.
  { id: 'ghosts', name: 'Ghosts', line: 'Race a friend\'s recorded run when they\'re not online.', parent: 'main', branches: [] },
  { id: 'forks', name: 'Forks in the road', line: 'Endless as a road that branches into stories.', parent: 'main', branches: ['idea/forks'] },

  // Idea jam, the night of 2026-11-25 ET. Each leaf is one idea/ branch: your words, then what got built.
  { id: 'jam-1125', name: 'Jam 2026-11-25', line: 'One night of quick ideas. Prune freely: deleting a branch deletes its preview.', parent: 'main', branches: [] },
  { id: 'mused', name: 'Mused', line: 'Things you mused about earlier, built as thin slices during the jam.', parent: 'jam-1125', branches: [] },
  { id: 'roast', name: 'End-screen roast', line: 'Mused: an end-screen roast. Built: Endless end screen roasts how you drove (panic swerves, grip, close calls, what hit you). Local rules, no LLM. Update: no numbers in the lines.', parent: 'mused', branches: ['idea/roast'] },
  { id: 'moments', name: 'Designed road moments', line: 'Mused: "a gap that swaps sides twice". Built: every ~16 rows past 250 m, three full rows whose one gap goes far side, other side, back. Left: the pileup reward and the amber wall.', parent: 'mused', branches: ['idea/moments'] },
  { id: 'best-ghost', name: 'Ghost of your best', line: 'Mused: a local ghost of your best run to race. Built: Endless replays your best run\'s road (same seed) with a faint car on your old line. Drifts if your dial moved or a rage went differently.', parent: 'mused', branches: ['idea/best-ghost'] },
  { id: 'temper', name: 'Traffic with a temper', line: 'Paul: "make the personality even more visible (I\'m playing muted)... like the cars drive angry... an action game if you drive aggressive, but a peaceful defensive driving game if you do that." Built: how you steer (fast, twitchy, close calls) sets a hidden style. Mean: cars\' headlights narrow into frowns and go hot, high beams flicker, they honk (lines off the bumper) when you shave them, lean toward you, rows fill up, road warms red. Calm: round soft lights, hazards blinking, cars ease away, fewer of them, road cools blue. No text, no sound needed. Left: no tuning yet; the lean is gentle. Update: Paul, "wasn\'t one of them like, none at all? I thought that was temper. And temper needs the cars driving with me dodge traffic fix too": no captions, no voice, end screen shows only the distance; solid traffic added.', parent: 'jam-1125', branches: ['idea/temper'] },
  { id: 'story-web', name: 'Choose-your-own-adventure web', line: 'Paul: "craft the whole choose your own adventure web" ... "the road in endless mode but also even like, the overarching story of the whole game" ... "a story lets a character like that voice be much more expressive and interesting". Built (on idea/forks): every 450 m a green sign gantry offers two places; the side you are on as it passes is where you go. Eight places in a loop web (Downtown, Coast Road, Tunnel, Suburbs, Lighthouse, Desert, Airport, back), each tints the road and leans the traffic. The voice says a chapter line the first time you ever reach a place, asides after; finding all eight gets a last line. End screen shows your route and places found. Left: the story is eight lines, a sketch; no map screen; races ignore it. Update (no captions mid-run): the chapter line shows on the end screen instead; places found shown as dots.', parent: 'jam-1125', branches: ['idea/forks'] },
  { id: 'solid-traffic', name: 'Solid traffic', line: 'Paul: "cars driving forward with me shouldn\'t faze through cars going the other way unless there\'s a reason". Built: an amber car about to be hit by an oncoming one blinks and moves over a lane if there\'s room; if not, they crash and both fly (a pileup, sparks and shake). Bots survive as before. Main candidate: it fixes cars passing through each other everywhere.', parent: 'jam-1125', branches: ['idea/solid-traffic', 'idea/temper'] },
  { id: 'lab-log', name: 'Lab logs everything', line: 'Paul: "all these jam versions should be logging data to project context pretty aggressively, right?" and "log even more data, like direct gameplay logs". Built on main (inert there): every lab build logs every run, ended or quit, with events, 2 s samples and the full thumb input trace, which test/replay.mjs replays exactly. README › The lab says how to read it.', parent: 'jam-1125', branches: [] },
];
