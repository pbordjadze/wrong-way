// The Grand Tour: every place drawn by a different hand, and the road goes through all of them. Paper by day, scratched
// film downtown, the machine's own eyes in the tunnel, coloured glass on the bridge, and paper again for the way home.
// Each hand's look is whole and knows nothing about this one; all of them put the same car in the same place at the
// same size, so the thumb never notices the change. Going through a wall tears one picture off the next.
import { makeLook } from './look.js';
import { makePaper, paperTheme } from './look-paper.js';
import { makeBeam } from './look-beam.js';
import { makeGlass } from './look-glass.js';
import { PLACES } from './tune.js';

const HAND = { expressway: 'paper', city: 'film', tunnel: 'beam', bridge: 'glass', suburbs: 'paper' }, MAKE = { paper: makePaper, film: makeLook, beam: makeBeam, glass: makeGlass }, TEAR = 0.55, PLACES_OF = { paper: ['expressway', 'suburbs', 'home'], film: ['city'], beam: ['tunnel'], glass: ['bridge'] };
export function makeTour(canvas) {
  const g = canvas.getContext('2d', { alpha: false }), made = {}, old = document.createElement('canvas');
  let on = 'paper', calm = false, said = [], quality = 1, done = false, theirs = null, tear = 0, at = null, run = null;
  const look = (id) => { if (!made[id]) { made[id] = MAKE[id](canvas); made[id].resize(); made[id].calm = calm; made[id].lend(); if (quality !== 1) made[id].quality = quality; } return made[id]; };
  const all = (f) => Object.values(made).forEach(f);
  function pick(s) {
    if (said.length && s !== run) { const q = said; said = []; run = null; pick(s); for (const [k, ...a] of q) look(on)[k](...a); return; }
    const want = s.home ? 'paper' : HAND[PLACES[s.place].id];
    if (want === on && s === run) return; const fresh = s !== run; run = s;
    if (want === on) return;
    if (!fresh && !s.home) { if (old.width !== canvas.width || old.height !== canvas.height) { old.width = canvas.width; old.height = canvas.height; } old.getContext('2d').drawImage(canvas, 0, 0); tear = TEAR; at = s.me.x; } // keep the last picture, to tear
    on = want; look(on).reset();
  }
  const get = (s, spend) => { for (const id in PLACES_OF) if (look(id).ready(s, PLACES_OF[id], spend)) return !(done = false); done = true; return false; };
  look('paper');
  return {
    resize() { all((l) => l.resize()); tear = 0; },
    frame(s, dt, ui = {}) {
      pick(s); const l = look(on); l.frame(s, dt, ui); get(ui.bare && theirs || s, ui.bare || s.over || s.home ? 4 : 0); // every hand gets its pictures ready behind the menus
      if (tear <= 0) return;
      // the old picture comes apart where you went through it, and slides off both sides
      tear -= Math.max(dt, 0); const k = 1 - Math.max(0, tear) / TEAR, e = k * k * (3 - 2 * k), W = canvas.width, H = canvas.height, x = (at - l.toWorld(0)) / (l.toWorld(innerWidth) - l.toWorld(0)) * W, n = 22;
      if (calm) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1 - k; g.drawImage(old, 0, 0); g.restore(); return; }
      const edge = (i) => x + (((Math.sin(i * 127.1) * 43758.5453) % 1) * 0.06 + (i % 2 ? 0.02 : -0.02)) * W;
      for (const side of [-1, 1]) {
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.translate(side * e * W * 1.12, e * H * 0.05); g.translate(x, H); g.rotate(side * e * 0.16); g.translate(-x, -H);
        for (const lip of [1, 0]) { g.beginPath(); g.moveTo(side < 0 ? -W : W * 2, -H); for (let i = 0; i <= n; i++) g.lineTo(edge(i) + lip * -side * W * 0.022, (i / n) * H * 1.2 - H * 0.1); g.lineTo(side < 0 ? -W : W * 2, H * 2); g.closePath(); if (lip) { g.fillStyle = '#fff7e2'; g.fill(); } else { g.clip(); g.drawImage(old, 0, 0); } }
        g.restore();
      }
    },
    event(s, e) { pick(s); look(on).event(s, e); }, get prepared() { return done; }, prepare(s, spend = 4) { theirs = s; return get(s, spend); },
    release() { all((l) => l.release()); old.width = old.height = 0; }, reset() { all((l) => l.reset()); tear = 0; run = null; said = []; },
    title(t) { run ? look(on).title(t) : said.push(['title', t]); }, paint(t, z) { run ? look(on).paint(t, z) : said.push(['paint', t, z]); },
    portrait(...a) { look('paper').portrait(...a); },
    toWorld: (x) => look(on).toWorld(x), set calm(v) { calm = v; all((l) => { l.calm = v; }); }, get calm() { return calm; }, get quality() { return quality; }, set quality(v) { quality = v; all((l) => { l.quality = v; }); }, get H() { return look(on).H; }, get youY() { return look(on).youY; },
  };
}
export const tourTheme = paperTheme;
