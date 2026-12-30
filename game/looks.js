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
import { makePixel, pixelTheme } from './look-pixel.js';
import { makeWash, washTheme } from './look-wash.js';
import { makePlot, plotTheme } from './look-plot.js';
import { makeOil, oilTheme } from './look-oil.js';
import { makeTour, tourTheme } from './look-tour.js';

export const LOOKS = [
  { id: 'tour', name: 'The Grand Tour', line: 'A different hand draws every place.', need: 0, make: makeTour, theme: tourTheme },
  { id: 'film', name: 'Scratched Film', line: 'Needle on black leader, and dye.', need: 10, make: makeLook, theme: {} },
  { id: 'paper', name: 'Cut Paper', line: 'Scissors, bright paper and very worried little cars.', shop: 'look.paper', make: makePaper, theme: paperTheme },
  { id: 'beam', name: 'Machine Vision', line: 'What the cars think they see.', shop: 'look.beam', make: makeBeam, theme: beamTheme },
  { id: 'glass', name: 'Stained Light', line: 'Coloured glass on a lit table. Mind it.', shop: 'look.glass', make: makeGlass, theme: glassTheme },
  { id: 'pixel', name: 'Big Pixels', line: '258 squares across. 1963 called, it wants its computer back.', shop: 'look.pixel', make: makePixel, theme: pixelTheme },
  { id: 'wash', name: 'Ink Wash', line: 'Wet ink, blank paper, one bad brushstroke. You.', shop: 'look.wash', make: makeWash, theme: washTheme },
  { id: 'plot', name: 'Pen Plotter', line: 'A very calm machine draws a very bad day.', shop: 'look.plot', make: makePlot, theme: plotTheme },
  { id: 'oil', name: 'Wet Oil Paint', line: 'Big brush, thick paint, still wet. Don\'t touch.', shop: 'look.oil', make: makeOil, theme: oilTheme },
];
export const lookOf = (id) => LOOKS.find((l) => l.id === id) || LOOKS[0];
