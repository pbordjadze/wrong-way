// The game's looks. Each is one module that draws everything; the rules never know which is on. To add one: write
// game/look-<id>.js, add it here and to FILES in server.js.
//
// make(canvas) returns { resize(), frame(s, dt, ui), event(s, e), reset(), title(text), paint(text, z), toWorld(clientX),
//   portrait(g, carId, w, h, paint), calm (get/set), H, youY }  (look.js is the reference).
//   s: the run (sim.js). dt: seconds since the last drawing, 0 while frozen. ui: { bare (behind the menu: no numbers, no
//   flashes), safeTop (px), rival, rivalPay (in a duel) }. portrait draws your car nose up into a w x h box.
//   s.paint: your car's paint job as a hex colour, or null for its own. s.upd: { phase: 'warn' | 'on' | 'after', t, len } while
//   the update runs: in 'on', every yielding car but the ones marked c.old (and the wall) is frozen and must look it.
// theme: CSS variables for the menus. need: charges that unlock it (0: from the start); shop: an id the store sells.
import { makeLook } from './look.js';
import { makePaper, paperTheme } from './look-paper.js';
import { makeBeam, beamTheme } from './look-beam.js';
import { makeGlass, glassTheme } from './look-glass.js';
import { makeTour, tourTheme } from './look-tour.js';

export const LOOKS = [
  { id: 'tour', name: 'The Grand Tour', line: 'A different hand draws every place.', need: 0, make: makeTour, theme: tourTheme },
  { id: 'film', name: 'Scratched Film', line: 'Needle on black leader, and dye.', need: 10, make: makeLook, theme: {} },
  { id: 'paper', name: 'Cut Paper', line: 'Scissors, bright paper and very worried little cars.', shop: 'look.paper', make: makePaper, theme: paperTheme },
  { id: 'beam', name: 'Machine Vision', line: 'What the cars think they see.', shop: 'look.beam', make: makeBeam, theme: beamTheme },
  { id: 'glass', name: 'Stained Light', line: 'Coloured glass on a lit table. Mind it.', shop: 'look.glass', make: makeGlass, theme: glassTheme },
];
export const lookOf = (id) => LOOKS.find((l) => l.id === id) || LOOKS[0];
