// What the painted looks share: the camera, what just happened (scraps, rings, damages, litter), the order things are
// drawn in, and the shapes of the vehicles as lists of parts. A look supplies the materials: how a part, a road, a
// letter or a siren is made. (look.js, the scratched film, came first and stands alone.)
import { WEB } from './web.js';
import { W, ROAD_L, ROAD_R, LANE, LANES, KINDS, CARS, T, PLACES } from './tune.js';
import { mult, clamp } from './sim.js';
import { TAU, h, lerp, rr, ell, box } from './shapes.js';
import { makeWear, wrapOf } from './extras.js';

const cash = (n) => '$' + Math.round(n).toLocaleString('en-US');


// Each part is [what it's made of, its points]. Oncoming cars point their nose at +y (down the screen, at you).
// materials: body (the car's own colour), dark, pale, window, red, blue, gold, trim (a line's worth of dark), skin
const wheels = (a, b, k = 12) => [[-a - 2, -b + 8], [a - 3, -b + 8], [-a - 2, b - 8 - k], [a - 3, b - 8 - k]].map(([x, y]) => ['dark', rr(x, y, 5, k, 1.5)]);
const SHAPE = {
  pod: (a, b) => [...wheels(a, b), ['body', rr(-a, -b, a * 2, b * 2, 9, 15)], ['window', [[-a + 6, b - 24], [a - 6, b - 24], [a - 8, b - 33], [-a + 8, b - 33]]], ['window', [[-a + 8, -b + 12], [a - 8, -b + 12], [a - 6, -b + 6], [-a + 6, -b + 6]]], ['pale', ell(0, -6, 6)], ['dark', ell(0, -6, 2.2)]],
  jumpy: (a, b) => [...wheels(a, b, 9), ['trim', box(-6, -b - 6, 1.6, 9)], ['trim', box(4.4, -b - 6, 1.6, 9)], ['body', rr(-a, -b, a * 2, b * 2, 11, 13)], ['window', rr(-a + 5, -b + 8, a * 2 - 10, 11, 4)]],
  lorry: (a, b) => { const cab = b - 34; return [['dark', box(-6, cab - 8, 12, 12)], ...[-b + 12, -b + 28, cab - 30].flatMap((y) => [['dark', rr(-a - 2, y, 5, 13, 1.5)], ['dark', rr(a - 3, y, 5, 13, 1.5)]]), ['pale', rr(-a, -b, a * 2, b + cab - 5, 2)], ...[0.2, 0.4, 0.6, 0.8].map((k) => ['trim', box(-a + 4, lerp(-b, cab - 5, k), a * 2 - 8, 1.6)]), ['steel', rr(-a + 1, cab, a * 2 - 2, 34, 3, 8)], ['window', [[-a + 5, b - 15], [a - 5, b - 15], [a - 7, b - 23], [-a + 7, b - 23]]]]; },
  tanker: (a, b) => { const cab = b - 32, m = (-b + cab - 5) / 2; return [['dark', box(-5, cab - 8, 10, 12)], ...[-b + 10, cab - 26].flatMap((y) => [['dark', rr(-a - 2, y, 5, 13, 1.5)], ['dark', rr(a - 3, y, 5, 13, 1.5)]]), ['red', rr(-a, -b, a * 2, b + cab - 5, 13)], ['pale', box(-a, -b + 20, a * 2, 4)], ['pale', box(-a, cab - 28, a * 2, 4)], ['gold', [[0, m - 14], [13, m], [0, m + 14], [-13, m]]], ['dark', [[-2, m - 8], [2, m - 8], [1.2, m + 2], [-1.2, m + 2]]], ['dark', ell(0, m + 6, 1.8, 1.8, 8)], ['steel', rr(-a + 2, cab, a * 2 - 4, 32, 3, 8)], ['window', [[-a + 6, b - 14], [a - 6, b - 14], [a - 8, b - 22], [-a + 8, b - 22]]]]; },
  enforcer: (a, b) => [['red', [[-a - 3, -b + 14], [-a + 4, -b + 8], [-a + 4, b - 18]]], ['red', [[a + 3, -b + 14], [a - 4, -b + 8], [a - 4, b - 18]]], ['dark', [[-a + 3, -b], [a - 3, -b], [a, -b + 12], [a - 1, b - 14], [7, b], [-7, b], [-a + 1, b - 14], [-a, -b + 12]]], ['red', ell(0, -7, 11.5)], ['pale', box(-7.5, -9.4, 15, 4.8)]],
  vip: (a, b) => [...wheels(a, b, 13), ['red', [[-a, b - 14], [-a - 8, b - 24], [-a, b - 24]]], ['red', [[a, b - 14], [a + 8, b - 24], [a, b - 24]]], ['gold', rr(-a, -b, a * 2, b * 2, 7, 10)], ['dark', rr(-a + 5, -b + 13, a * 2 - 10, b * 2 - 42, 4, 4)], ['window', [[-a + 6, b - 19], [a - 6, b - 19], [a - 8, b - 26], [-a + 8, b - 26]]], ['gold', box(-a + 6, 2, a * 2 - 12, 2)], ['gold', ell(0, -11, 7)], ['pale', [[-3.5, -11.5], [-1, -8.6], [4.4, -15], [3, -16.4], [-1, -11.6], [-2.2, -13]]]],
  cop: (a, b) => [...wheels(a, b), ['pale', rr(-a, -b, a * 2, b * 2, 7, 11)], ['dark', box(-a, -b + 19, a * 2, b * 2 - 45)], ['window', [[-a + 6, b - 20], [a - 6, b - 20], [a - 8, b - 26], [-a + 8, b - 26]]], ['pale', box(-a + 6, -14, a * 2 - 12, 24)], ['red', box(-15, -6, 15, 9)], ['blue', box(0, -6, 15, 9)]],
};
// you: the nose is toward -y, and you can see who's driving
const driver = (x, y) => [['skin', ell(x, y, 5.2, 5.6)], ['dark', [[x - 5.4, y + 0.6], [x - 5, y + 5], [x, y + 7], [x + 5, y + 5], [x + 5.4, y + 0.6], [x, y + 2]]]];
const MINE = {
  hatch: (a, b) => [...wheels(a, b, 11), ['body', rr(-a, -b, a * 2, b * 2, 9, 5)], ['pale', box(-5, -b + 1, 3.4, 13)], ['pale', box(1.6, -b + 1, 3.4, 13)], ['window', [[-a + 4, -b + 24], [a - 4, -b + 24], [a - 7, -b + 16], [-a + 7, -b + 16]]], ['window', rr(-a + 5, -3, a * 2 - 10, 16, 3)], ...driver(0, 3), ['dark', box(-a - 1.5, b - 5, a * 2 + 3, 4)]],
  icecream: (a, b) => [...wheels(a, b, 11), ['body', rr(-a, -b, a * 2, b * 2, 7, 4)], ['window', rr(-a + 4, -b + 5, a * 2 - 8, 9, 2)], ...[0, 1, 2, 3].map((i) => ['pale', box(-a + 1, -b + 20 + i * 9, a * 2 - 2, 4.4)]), ['gold', [[-7.5, 4], [7.5, 4], [0, 24]]], ['pink', ell(0, -2, 9)], ['red', ell(0, -10, 3, 3, 10)]],
  dodgem: (a, b) => [['dark', rr(-a, -b, a * 2, b * 2, 13, 13)], ['body', rr(-a + 5, -b + 5, a * 2 - 10, b * 2 - 10, 10, 9)], ['pale', box(-2, -b + 6, 4, 10)], ['window', rr(-7.5, -5, 15, 15, 6)], ...driver(0, 1), ['trim', box(-1, 8, 2, b - 3)], ['gold', ell(0, b + 5, 2.6, 2.6, 10)]],
  racer: (a, b) => [...[[-a - 1, -b + 7], [a - 5, -b + 7], [-a - 2, b - 20], [a - 5, b - 20]].map(([x, y], i) => ['dark', rr(x, y, 7, i < 2 ? 13 : 16, 2)]), ['trim', box(-a, -b + 13, a * 2, 2)], ['trim', box(-a, b - 13, a * 2, 2)], ['body', [[-3.5, -b], [3.5, -b], [8, -b + 16], [9, 4], [7.5, b - 4], [4, b], [-4, b], [-7.5, b - 4], [-9, 4], [-8, -b + 16]]], ['pale', ell(0, -b + 19, 5.8)], ['dark', box(-1.2, -b + 15.5, 2.4, 7)], ['window', rr(-6, 0, 12, 13, 5)], ...driver(0, 6)],
  hearse: (a, b) => [...wheels(a, b, 12), ['dark', rr(-a, -b, a * 2, b * 2, 8, 4)], ['blue', box(-a, -b + 14, a * 2, 2.6)], ['window', [[-a + 4, -b + 26], [a - 4, -b + 26], [a - 7, -b + 19], [-a + 7, -b + 19]]], ['window', rr(-a + 4, -4, a * 2 - 8, b - 1, 3)], ['body', [[-5, 0], [5, 0], [9, 8], [5, b - 9], [-5, b - 9], [-9, 8]]], ['pale', box(-1.1, 5, 2.2, 15)], ['pale', box(-4, 9, 8, 2.2)]],
  sign: (a) => [['body', rr(-a - 2, -9, 6, 18, 2)], ['body', rr(a - 4, -9, 6, 18, 2)], ['pale', ell(0, 0, a, a, 28)], ['disc', ell(0, 0, a - 2.4, a - 2.4, 28)], ['pale', [[-13, -3.5], [3, -3.5], [8, -5.5], [10.5, -11], [15.5, -9.5], [13, -1.5], [6, 3.5], [-13, 3.5]]]],
};
export const size = (what) => { const id = what.split(':')[1], own = CARS.find((k) => k.id === id); return own ? { w: own.w || 30, h: own.h || 56 } : KINDS[what]; };
// wear: what's on your car (s.extras); a pattern comes as an extra part, ['wrap', the body's outline, which pattern]
export function parts(what, wear) { const id = what.split(':')[1], K = size(what); const list = (MINE[id] || SHAPE[what])(K.w / 2, K.h / 2), wrap = MINE[id] && wrapOf(wear); return wrap ? list.flatMap((q) => (q[0] === (id === 'sign' ? 'disc' : 'body') || (id === 'hearse' && q[1] === list[4][1]) ? [q, ['wrap', q[1], wrap]] : [q])) : list; }

// ---- the look itself ----
// S, the materials: { reels, words, tile(q, id, reel, api) or ground(K, s, id, reel, dist), bake(q, what, dye, wrecked, K),
//   car(K, s, c, d), you(K, s, x, y, d), bit(K, b, k), ring, boom, text, roadWords, police, back, front, homeEnd, dyes }
const heavy = (c) => KINDS[c.kind].mass > 3;
export function makeKit(canvas, S) {
  const g = canvas.getContext('2d', { alpha: !!S.clear });
  const wear = makeWear({ piece: (q, p, col, k) => S.piece(q, p, col, k), soft: S.soft, finish: S.finish });
  const K = { g, W, wear: null, dpr: 1, sc: 1, ox: 0, H: 860, youY: 640, vw: W, clock: 0, boil: 0, calm: false, burn: 0, fx: null, S, h };
  let cache = new Map(), tiles = new Map(), solo = true, q_ = 1;
  const letters = new Map();
  const TH = 1536; // a tile of road: long enough not to notice, a whole number of lane dashes (96) so nothing jumps
  K.TH = TH;
  const reset = () => { K.fx = { bits: [], rings: [], booms: [], pays: [], words: [], skids: [], litter: [], title: null, trauma: 0, flash: 0, pile: null, hud: 0 }; wear.reset(); };
  reset(); document.fonts?.ready?.then(() => { let n = 0; for (const [k, c] of [...letters]) if (!k.startsWith('blank')) { letters.delete(k); letters.set(`blank f${n++}`, c); } for (const k of [...cache.keys()]) if (k.startsWith('word|')) cache.delete(k); });

  // px: a look made of big pixels says how many there are to a unit, and gets a canvas that small
  const density = () => (S.px ? S.px / K.sc : Math.min(devicePixelRatio || 1, 2.5) * q_);
  function resize() {
    const w = innerWidth, hh = innerHeight; K.sc = Math.min(w / W, hh / 740); K.dpr = density(); K.H = hh / K.sc; K.ox = (w / K.sc - W) / 2; K.vw = w / K.sc; K.youY = K.H - Math.max(188, K.H * 0.25);
    canvas.width = Math.round(w * K.dpr); canvas.height = Math.round(hh * K.dpr); canvas.style.imageRendering = S.px ? 'pixelated' : ''; g.imageSmoothingEnabled = !S.px; release(); wear.scale(K.sc * K.dpr / q_); S.resize?.(K);
  }
  // a small drawing kept: centred on 0,0, w x h world pixels
  K.stamp = (key, w, hh, draw, scale = K.sc * K.dpr / q_) => {
    let c = cache.get(key); if (c) return c;
    c = document.createElement('canvas'); c.width = Math.ceil(w * scale); c.height = Math.ceil(hh * scale); c.ww = w; c.hh = hh; c.k = scale;
    const q = c.getContext('2d'); q.scale(scale, scale); q.translate(w / 2, hh / 2); draw(q, scale); if (S.px) { c.ww = c.width / scale; c.hh = c.height / scale; } S.finish?.(q, c, key); cache.set(key, c); return c;
  };
  K.put = (c, x = 0, y = 0) => g.drawImage(c, x - c.ww / 2, y - c.hh / 2, c.ww, c.hh);
  K.body = (what, dye = '', wrecked = false) => { const z = size(what), on = what.startsWith('me:') ? wrapOf(K.wear) : ''; return K.stamp(`${what}|${dye}|${wrecked}|${on}`, z.w + 26, z.h + 26, (q, k) => S.bake(q, what, dye, wrecked, K, k)); };
  // the same outline in one flat colour: a shadow, or a silhouette
  K.flat = (what, wrecked, col) => { const z = size(what); return K.stamp(`flat|${what}|${wrecked}|${col}`, z.w + 26, z.h + 26, (q) => { K.put2(q, K.body(what, S.dyes?.[what] || '#888888', wrecked)); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(-100, -140, 200, 280); }); };
  K.put2 = (q, c) => q.drawImage(c, -c.ww / 2, -c.hh / 2, c.ww, c.hh);
  function tile(id) {
    let t = tiles.get(id); if (t) return t;
    const k = Math.min(K.sc * K.dpr / q_, 1.9), w = K.vw + 44; t = document.createElement('canvas'); t.width = Math.ceil(w * k); t.height = Math.round(TH * k); t.w = w;
    const q = t.getContext('2d', { alpha: false }); q.setTransform(t.width / w, 0, 0, t.height / TH, 0, 0); q.translate(K.ox + 22, 0);
    // everything that could cross the join is drawn twice
    const wrap = (y, reach, f) => { for (const d of [0, -TH, TH]) if (y + d > -reach && y + d < TH + reach) { q.save(); q.translate(0, y + d); f(q); q.restore(); } };
    S.tile(q, id, S.reels[id], { K, wrap, TH, k: t.height / TH, l: -K.ox - 22, r: W + K.ox + 22, sides: (step, f) => { const n = Math.round(TH / step), cols = Math.max(1, Math.ceil(K.ox / 74) + 1); for (let i = 0; i < n; i++) for (const side of [-1, 1]) for (let c = 0; c < cols; c++) wrap((i + 0.5) * (TH / n), 170, () => f((side < 0 ? ROAD_L : ROAD_R) + side * (15 + c * 74), side, c, i * 13 + side * 5 + c * 101)); } });
    if (tiles.size > 6) tiles.delete(tiles.keys().next().value); tiles.set(id, t); return t;
  }
  // Everything is drawn for the first time behind the menus, never in the middle of a drive: the roads of every place, then
  // every car in every state, shown to nobody. A few milliseconds a frame, the roads spaced out.
  let todo = [], planned = '', gap = 0;
  const PLACE_IDS = Object.keys(S.reels), nobody = (kind, seed, state, f = 0.5) => [{ kind, seed, state, id: seed, x: 200, z: 300, vx: 1, a: 0, fear: f, looseT: 1, popAt: 0 }, { x: 0, y: 0, a: 0, f, wrecked: state === 'wreck', asleep: state === 'asleep', down: false, gaze: 0 }];
  function plan(s, ids) {
    const on = s.extras || null; todo = []; K.s = s;
    const as = (id, f) => () => { K.id = id; K.reel = S.reels[id]; K.wear = on; f(); }, car = (id, kind, seed) => { for (const state of ['drive', 'bail', 'asleep', 'wreck']) { if (state === 'wreck' && KINDS[kind].mass > 3) continue; todo.push(as(id, () => { const [c, d] = nobody(kind, seed, state), was = K.clock, burn = K.burn; for (const t of [0, 0.15, 0.3]) { K.clock = t; K.burn = t > 0.2 ? 1 : 0; S.under?.(K, s, c, d); S.car(K, s, c, d); } K.clock = was; K.burn = burn; })); } };
    const mine = (id) => { for (const burn of [0, 1]) for (const dead of [false, true]) todo.push(as(id, () => { const was = K.burn, b = K.boil; K.burn = burn; for (K.boil = 0; K.boil < 3; K.boil++) S.you(K, s, `me:${s.car.id}`, { a: 0, dead, alive: !dead, chain: 0.5 }); K.burn = was; K.boil = b; })); };
    for (let i = letters.size; i < 30; i++) todo.push(() => { if (letters.size >= 30) return; const c = document.createElement('canvas'), k = K.sc * K.dpr / q_; c.width = Math.ceil(300 * k); c.height = Math.ceil(54 * k); letters.set(`blank ${letters.size}`, c); });
    ids.forEach((id, n) => {
      if (S.tile) todo.push(Object.assign(() => tile(id), { big: true })); mine(id); for (const seed of [0, 1, 2, 3]) car(id, 'pod', seed); if (n && id !== 'home') { for (const k of ['jumpy', 'cop', 'enforcer', 'vip', 'lorry', 'tanker']) car(id, k, 0); } else for (const k of ['jumpy', 'lorry', 'tanker', 'cop', 'enforcer', 'vip']) car(id, k, 0);
      const l = []; S.warm?.(K, S.reels[id], l); for (const f of l) todo.push(as(id, f)); for (const w of [...S.words[id] || [], ...(n ? [] : ['DRIVE AT THEM'])]) for (const part of split(w)) todo.push(as(id, () => word(part)));
    });
    todo.push(as(ids[0], () => { S.nerve(K, 0, 0, 0.3, nobody('pod', 0, 'drive')[0]); S.nerve(K, 0, 0, 0.9, nobody('pod', 0, 'drive')[0]); S.boom(K, 0.3, 1); S.back?.(K, s); S.police(K, 0.5, 0); S.police(K, 0.5, 1); })); wear.ready(on, todo);
  }
  let theirs = null; // the run they'll drive, once someone's said; until then, whichever is on
  const prepare = (s, spend = 4) => { theirs = s; return ready(s, PLACE_IDS, spend); };
  function ready(s, ids = PLACE_IDS, spend = 4) { // true if there was something to do
    const key = `${s.car.id}|${s.paint}|${ids}|${JSON.stringify(Object.entries(s.extras || {}).filter((x) => x[1]))}`; if (key !== planned) { planned = key; plan(s, ids); } if (!todo.length) return false; if (gap > 0) { gap--; return true; }
    const t0 = performance.now(), was = [K.id, K.reel, K.wear, K.s]; K.warming = true; g.save(); g.setTransform(1, 0, 0, 1, -9999, -9999); g.beginPath(); g.rect(0, 0, 1, 1); g.clip(); // off the edge of the picture
    do { const f = todo.shift(); g.save(); f(); g.restore(); if (f.big) { gap = 6; break; } } while (todo.length && performance.now() - t0 < spend);
    g.restore(); K.warming = false; [K.id, K.reel, K.wear, K.s] = was; return true;
  }
  K.sheet = sheet; K.tileOf = tile;
  function ground(s, id, dist) {
    if (S.ground) return S.ground(K, s, id, S.reels[id], dist);
    sheet(id, dist);
  }
  function sheet(id, dist) { // the long picture of a place, laid at whole pixels so it stays sharp and copies fast
    const px = K.sc * K.dpr; dist = Math.round(dist * px) / px; const t = tile(id), o = ((dist % TH) + TH) % TH; g.drawImage(t, -K.ox - 22, o - TH, t.w, TH); if (o < K.H + 30) g.drawImage(t, -K.ox - 22, o, t.w, TH);
    if (o - TH > -30) g.drawImage(t, -K.ox - 22, o - TH * 2, t.w, TH);
  }

  // give the memory back: a phone only has so much for pictures
  function release() { for (const m of [cache, tiles, letters]) { for (const c of m.values()) c.width = c.height = 0; m.clear(); } wear.release(); todo = []; planned = ''; }

  // ---- what just happened ----
  const bit = (x, z, vx, vz, col, life, r) => { const f = K.fx.bits; if (f.length < 300) f.push({ x, z, vx, vz, col, life, t: 0, r, a: Math.random() * 6, va: (Math.random() - 0.5) * 22 }); };
  const burst = (x, z, n, sp, cols, r = 3) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (0.3 + Math.random()); bit(x, z, Math.cos(a) * v, Math.sin(a) * v, cols[i % cols.length], 0.3 + Math.random() * 0.5, r * (0.6 + Math.random() * 0.9)); } };
  const litter = (s, x, z, n, cols, r) => { const L = K.fx.litter; for (let i = 0; i < n; i++) { L.push({ x: x + (Math.random() - 0.5) * 70, d: s.dist + z + (Math.random() - 0.5) * 70, col: cols[i % cols.length], a: Math.random() * 6, r: r * (0.6 + Math.random()) }); if (L.length > 110) L.shift(); } };
  const shake = (k) => { K.fx.trauma = Math.min(1, K.fx.trauma + (K.calm ? k * 0.25 : k)); };
  const flash = (k) => { K.fx.flash = Math.max(K.fx.flash, K.calm ? k * 0.25 : k); };
  const ring = (x, z, r, v, life, col) => K.fx.rings.push({ x, z, r, v, t: 0, life, col });
  const C = S.colours; // { ink, blue, red, gold, orange, scraps: [] }
  function event(s, e) {
    const fx = K.fx; S.event?.(K, s, e);
    switch (e.type) {
      case 'flinch': burst(e.x, e.z - 20, 5 + e.late * 9, 200 + e.late * 160, [C.ink, C.pale]); if (e.late > 0.5) { ring(e.x, e.z, 30, 300, 0.35, C.ink); shake(0.12 + e.late * 0.1); } break;
      case 'shave': for (let i = 0; i < 7; i++) bit(e.x, (Math.random() - 0.5) * 40, e.side * -(60 + Math.random() * 120), -200 - Math.random() * 260, i % 3 ? C.pale : C.gold, 0.35, 2.2); break;
      case 'hit': burst(e.x, e.z, 7, 180 + e.speed * 0.4, C.scraps); break;
      case 'wreck': shake(Math.min(0.3, 0.07 + e.n * 0.02)); if (!wear.wreck(s, e)) { burst(e.x, e.z, 5, 230, C.scraps, 4); litter(s, e.x, e.z, 4, C.scraps, 4); } if (e.n >= 3 && e.n >= s.bestPile - 1) fx.pile = { n: e.n, id: e.pile, x: e.x, z: e.z, t: 0 }; break;
      case 'scrape': for (let i = 0; i < 8; i++) bit(e.x, e.z + (Math.random() - 0.5) * 50, (e.x < W / 2 ? 1 : -1) * (80 + Math.random() * 180), Math.random() * 300 - 100, C.gold, 0.35, 2); break;
      case 'boom': shake(0.7); flash(0.45); burst(e.x, e.z, 36, 520, [C.gold, C.orange, C.pale, C.red], 5); litter(s, e.x, e.z, 14, [C.ink, C.red, C.gold], 6); fx.booms.push({ x: e.x, z: e.z, t: 0, seed: Math.floor(e.x) }); ring(e.x, e.z, 34, 560, 0.5, C.pale); break;
      case 'strike': shake(0.9); flash(0.5); burst(e.x, e.z, 50, 560, [C.pale, C.red, C.blue], 5); ring(e.x, e.z, 30, 760, 0.6, C.ink); break;
      case 'glance': { // a dead car is nothing much: a knock, and it hops aside. A lorry's corner is a scrape you got away with
        const c = s.cars.find((q) => q.glanced && !q.popAt && Math.abs(q.z) < 110); if (c) c.popAt = K.clock;
        if (c && heavy(c)) { shake(0.4); burst(e.x, 10, 16, 380, [C.gold, C.red, C.pale]); } else { shake(0.12); for (let i = 0; i < 7; i++) bit(e.x, (Math.random() - 0.5) * 40, e.side * (120 + Math.random() * 260), 40 + Math.random() * 160, i % 3 ? C.scraps[i % C.scraps.length] : C.pale, 0.4, 3); ring(e.x, 30, 8, 210, 0.16, C.pale); }
        break; }
      case 'ram': shake(0.3); burst(e.x, e.z, 16, 460, C.scraps, 4); break;
      case 'bounce': shake(0.8); burst(e.x, 20, 30, 420, [C.pale, C.blue], 4); break;
      case 'die': shake(1); flash(0.7); burst(e.x, 0, 46, 480, [C.pale, C.blue, C.ink], 5); break;
      case 'pay': {
        if (e.got < s.pay * 0.02 && e.what !== 'late') { fx.hud = 1; break; } // small change: the total says it, the road stays clear
        const near = fx.pays.find((p) => p.t < 0.45 && Math.abs(p.z - e.z) < 190 && Math.abs(p.x - e.x) < 170);
        if (near) { near.got += e.got; near.t = Math.min(near.t, 0.08); near.what = e.what === 'late' ? 'late' : near.what; } else { fx.pays = fx.pays.slice(-1); let z = e.z; for (const p of fx.pays) if (Math.abs(p.z - z) < 30) z = p.z + 34; fx.pays.push({ x: clamp(e.x, 74, 356), z, got: e.got, t: 0, what: e.what }); }
        fx.hud = 1; break; }
      case 'update': if (e.phase && !WEB) title({ warn: 'UPDATING', on: 'DO NOT TURN OFF', after: 'UPDATE COMPLETE' }[e.phase]); break;
      case 'beat': title(WEB ? 'NEW BEST' : 'WORST YET'); ring(s.me.x, 0, 30, 700, 0.7, C.gold); burst(s.me.x, 20, 36, 420, [C.gold, C.pale], 4); break;
      case 'revive': ring(s.me.x, 0, 20, 900, 0.6, C.blue); break;
      case 'sign': { if (WEB) break; const l = S.words[PLACES[e.place].id]; paint(l[e.n % l.length], 900); break; }
      case 'paint': paint(e.text, e.z); break;
      case 'through': fx.title = null; break;
      case 'wall': if (S.tile && solo && todo.length) { const n = s.place === PLACES.length - 1 ? (s.mode === 'drive' && !s.loop ? 'home' : 'expressway') : PLACES[s.place + 1].id; if (!s.loop) setTimeout(() => { try { tile(n); } catch {} }, 700); } break;
      case 'homeHit': flash(0.8); shake(1); burst(s.home.me.x, 0, 46, 480, C.scraps, 5); break;
      case 'pass': shake(0.35); break;
    }
  }
  const paint = (text, z) => K.fx.words.push({ text, z });
  const title = (text) => { K.fx.title = { text, t: 0 }; };

  const FACE = S.face || 'Overpass, system-ui, sans-serif', FAT = S.weight || 900, FONT = `${FAT} 100px ${FACE}`, widths = new Map();
  K.width = S.width || ((t, z) => { const key = t.replace(/\d/g, '0'); let w = widths.get(key); if (w === undefined) { g.font = FONT; w = g.measureText(key).width / 100; if (widths.size > 400) widths.clear(); if (document.fonts?.check?.(FONT) !== false) widths.set(key, w); } return w * z; });
  K.font = (z) => `${FAT} ${z.toFixed(1)}px ${FACE}`;
  // Letters are dear on an old phone, so a line is drawn once, kept, and put down as a picture until it changes. The
  // canvases go round: the one not used for longest is wiped for the next line.
  const text = (t, x, y, z, role, align = 0.5, base = z) => { // base: its size at rest, so a line that pops is still only drawn once
    if (S.size) z = S.size(base, t); const zz = S.size ? z : Math.max(12, Math.ceil(base / 6) * 6 + (base > 12 ? 2 : 0)), key = `${t}|${zz}|${role}`; let c = letters.get(key), k = K.sc * K.dpr / q_;
    if (!c) {
      const w = Math.ceil((K.width(t, zz) + zz) * k), hh = Math.ceil(zz * 1.8 * k); if (letters.size >= 30) { const old = letters.keys().next().value; c = letters.get(old); letters.delete(old); } else c = document.createElement('canvas');
      const q = c.getContext('2d'); if (c.width < w || c.height < hh) { c.width = Math.max(w, c.width); c.height = Math.max(hh, c.height); } else { q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, c.width, c.height); }
      c.ww = c.width / k; c.hh = c.height / k; c.k = K.width(t, zz); q.setTransform(k, 0, 0, k, 0, 0); q.font = K.font(zz); q.textAlign = 'left'; q.textBaseline = 'alphabetic'; q.lineJoin = 'round'; q.globalAlpha = 1; K.g = q; S.text(K, t, zz * 0.5, zz * 1.22, zz, role); K.g = g;
    }
    letters.delete(key); letters.set(key, c); const s = z / zz; g.drawImage(c, x - (align * c.k + zz * 0.5) * s, y - zz * 0.5 * s, c.ww * s, c.hh * s);
  };
  K.text = text;

  // ---- one frame ----
  function frame(s, dt, ui = {}) {
    const fx = K.fx; K.s = s; K.wear = s.extras || null; if (solo) ready(ui.bare && theirs || s, PLACE_IDS, ui.bare || s.over || s.home ? 4 : 0); K.clock += dt; K.boil = Math.floor(K.clock * 12); K.ui = ui;
    if (S.clear) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); } // a look the road shows through
    g.setTransform(K.dpr * K.sc, 0, 0, K.dpr * K.sc, 0, 0); g.translate(K.ox, 0); g.globalAlpha = 1;
    fx.trauma = Math.max(0, fx.trauma - dt * 1.7); const tr = fx.trauma ** 2;
    const want = s.burn > 0 && !s.home ? (s.burn < 0.9 && !K.calm ? (Math.floor(s.burn * 9) % 2 ? 1 : 0.25) : 1) : 0;
    K.burn += (want - K.burn) * Math.min(1, dt * 20); if (K.burn < 0.01) K.burn = 0; if (K.burn > 0.985) K.burn = 1;
    g.save(); g.translate((h(K.clock * 50) - 0.5) * 22 * tr, (h(K.clock * 57) - 0.5) * 22 * tr);
    if (s.home) homeScene(s, dt); else scene(s, dt, ui);
    g.restore();
    S.front?.(K, s);
    if (ui.bare) fx.flash = 0;
    if (fx.flash > 0.01) { g.fillStyle = `rgba(255,252,240,${fx.flash})`; g.fillRect(-K.ox - 9, -9, K.vw + 18, K.H + 18); fx.flash *= Math.exp(-dt * 9); }
    if (!ui.bare && !s.home) hud(s, dt, ui);
  }
  function scene(s, dt, ui) {
    const P = PLACES[s.place], moved = s.v * dt, fx = K.fx;
    K.id = P.id; K.reel = S.reels[P.id]; if (!(S.hides && K.burn === 1)) ground(s, P.id, s.dist); if (K.burn) S.back?.(K, s);
    words(moved); marks(s); wear.under(g, s, dt, moved, K.youY, K.calm);
    for (const pass of [0, 1, 2]) for (const c of s.cars) if ((c.state !== 'wreck' ? 2 : heavy(c) ? 1 : 0) === pass) car(s, c); // the harmless at the bottom
    if (ui.rival) { const r = ui.rival, y = K.youY - clamp(r.z || 0, -90, 260); g.save(); g.globalAlpha = 0.72; g.translate(r.x, y); K.wear = null; S.rival(K, r); K.wear = s.extras || null; g.restore(); }
    you(s); wear.over(g, s, dt, K.youY);
    air(dt, moved); if (ui.bare) { fx.pays.length = 0; fx.pile = null; } else pays(dt, moved);
    const near = s.mode === 'duel' || (s.me.dead && s.cause !== 'busted') ? 0 : clamp((0.55 - s.lead) / 0.55, 0, 1);
    if (near > 0) {
      const beat = K.calm ? 0 : Math.floor(K.clock * (3 + near * 4)) % 2; S.police(K, near, beat);
      for (const [i, x] of [ROAD_L + 34, ROAD_R - 34].entries()) { const y = lerp(K.H + 90, K.youY + 44, near) + Math.sin(K.clock * 5 + i * 2) * 4; g.save(); g.translate(x, y); g.rotate(Math.PI); S.car(K, s, { kind: 'cop', state: 'drive', id: i, seed: i, x, z: K.youY - y, vx: 0 }, { x, y, f: 0, wrecked: false, chasing: true }); g.restore(); }
    }
  }
  const split = (t) => { const a = t.split(' '), m = Math.ceil(a.length / 2); return t.length > 9 && a.length > 1 ? [a.slice(0, m).join(' '), a.slice(m).join(' ')] : [t]; };
  function word(t) { const z = Math.min(66, 330 / K.width(t, 1)); return K.stamp(`word|${t}|${K.id}`, 350, 150, (q) => { q.translate(0, 58); q.scale(1, 118 / z); q.font = K.font(z); q.textAlign = 'center'; q.textBaseline = 'alphabetic'; K.g = q; const was = K.burn; K.burn = 0; S.roadWords(K, t, z); K.burn = was; K.g = g; }, K.sc * K.dpr / q_ * (S.px ? 1 : 0.7)); } // big and soft: fewer pixels do
  function words(moved) {
    const fx = K.fx; fx.words = fx.words.filter((w) => w.z > -300);
    for (const w of fx.words) {
      w.z -= moved; const y = K.youY - w.z; if (y < -260 || y > K.H + 220) continue;
      const L = split(w.text); g.globalAlpha = K.burn > 0.3 ? 0.4 : 1; L.forEach((l, i) => { const yy = y - 58 - (L.length - 1 - i) * 126; S.word ? S.word(K, l, W / 2, yy, () => word(l)) : K.put(word(l), W / 2, yy); });
    }
    g.globalAlpha = 1;
  }
  function marks(s) { // what stays on the road: tyre marks and scraps
    if (S.noMarks) return;
    const fx = K.fx; fx.skids = fx.skids.filter((k) => k.d - s.dist > -260);
    if (fx.skids.length) { g.strokeStyle = S.skid || 'rgba(0,0,0,.45)'; g.lineWidth = 3.4; g.lineCap = 'butt'; g.beginPath(); for (const k of fx.skids) { const y = K.youY - (k.d - s.dist); g.moveTo(k.x - 11, y); g.lineTo(k.x0 - 11, y + k.dy); g.moveTo(k.x + 11, y); g.lineTo(k.x0 + 11, y + k.dy); } g.stroke(); }
    if (fx.litter.length) { fx.litter = fx.litter.filter((l) => l.d - s.dist > -260); S.litter?.(K, fx.litter, s.dist); }
  }
  function car(s, c) {
    const y = K.youY - c.z; if (y < -150 || y > K.H + 150) return;
    // a wrecked car can't hurt you and looks it: faded, flat, broken. A lorry can in any state, so it's never drawn as a wreck
    const f = c.fear || 0, big = heavy(c), down = big && c.state === 'wreck', wrecked = !big && c.state === 'wreck' && c.looseT > 0.12; let x = c.x, a = c.a;
    if (f > 0) { x += (h(K.clock * 60 + c.id) - 0.5) * 5 * f; a += (h(K.clock * 70 + c.id) - 0.5) * 0.16 * f; }
    const since = K.clock - c.popAt, pop = since >= 0 && since < 0.2 ? 1 - since / 0.2 : 0; if (pop) a += pop * 0.22 * Math.sign(c.vx || 1);
    g.save(); g.translate(x, y); if (pop) g.scale(1 + pop * 0.2, 1 + pop * 0.2); if (!wrecked) S.under?.(K, s, c, { x, y, a, f, wrecked, down }); else g.globalAlpha = S.faded ?? 0.66; g.rotate(-a); if (f > 0) g.scale(1 + f * 0.05, 1 - f * 0.07);
    // installing the update: it can't break until it's done. The one in each row that never got it stays wide awake
    const upd = s.upd, could = upd && upd.phase !== 'after' && c.state === 'drive' && KINDS[c.kind].yields && !c.old && c.wall === undefined, asleep = could && upd.phase === 'on';
    S.car(K, s, c, { x, y, a, f, wrecked, asleep, down }); if (down) S.hazards ? S.hazards(K, c) : hazards(c); g.restore();
    if (could && y < K.youY + 40) S.wheel(K, x, y, asleep ? 1 - upd.t / upd.len : -1);
    if (f > 0.04 && c.state === 'drive') S.nerve(K, x, y, f, c); // closes in as it loses its nerve
    if (c.state !== 'drive' && Math.abs(c.vx) > 90 && K.fx.skids.length < 260) { const d = s.dist + c.z; if (c.skX !== undefined && Math.abs(c.skX - c.x) < 60) K.fx.skids.push({ x: c.x, x0: c.skX, d, dy: d - c.skD }); c.skX = c.x; c.skD = d; }
  }
  function hazards(c) { // a lorry on its side is still a lorry
    if (!K.calm && Math.floor(K.clock * 5 + c.id) % 2) return; const z = size(c.kind), pts = [[-1, -1], [1, -1], [-1, 1], [1, 1]]; for (const [r, col] of [[10, 'rgba(255,40,40,.4)'], [5, S.colours.pale], [3.8, '#ff2b2b']]) { g.fillStyle = col; g.beginPath(); for (const [i, j] of pts) { const px = i * (z.w / 2 - 3), py = j * (z.h / 2 - 5); g.moveTo(px + r, py); g.arc(px, py, r, 0, TAU); } g.fill(); }
  }
  function you(s) {
    const me = s.me, y = K.youY, dead = me.dead && s.overT > 0.15, a = me.dead ? me.spin : clamp(me.vx / 1050, -1, 1) * 0.3;
    g.save(); g.translate(me.x, y); S.you(K, s, `me:${s.car.id}`, { a, dead, alive: !me.dead, chain: clamp(s.chain / 16, 0, 1) }); g.restore(); wear.top(g, s, a, me.x, y);
  }
  function air(dt, moved) {
    const fx = K.fx;
    fx.booms = fx.booms.filter((b) => (b.t += dt) < 0.55); for (const b of fx.booms) { b.z -= moved; g.save(); g.translate(b.x, K.youY - b.z); S.boom(K, b.t / 0.55, b.seed); g.restore(); }
    fx.bits = fx.bits.filter((b) => (b.t += dt) < b.life); const slow = Math.exp(-dt * 2.4);
    for (const b of fx.bits) { b.x += b.vx * dt; b.z += b.vz * dt - moved * 0.75; b.vx *= slow; b.vz *= slow; b.a += b.va * dt; }
    S.bits(K, fx.bits); g.globalAlpha = 1;
    fx.rings = fx.rings.filter((r) => (r.t += dt) < r.life); for (const r of fx.rings) { r.r += r.v * dt; r.z -= moved; S.ring(K, r.x, K.youY - r.z, r.r, 1 - r.t / r.life, r.col); } g.globalAlpha = 1;
  }
  function pays(dt, moved) {
    const fx = K.fx; fx.pays = fx.pays.filter((p) => (p.t += dt) < 0.95);
    for (const p of fx.pays) {
      p.z += dt * 40 - moved * 0.55; const k = p.t / 0.95, y = clamp(K.youY - p.z, 96, K.H - 40), z0 = clamp(11 + Math.log10(Math.max(10, p.got)) * 2.6, 14, 30), z = z0 * (1 + Math.max(0, 0.16 - p.t) * 3);
      if (fx.pile && fx.pile.n >= 3 && Math.abs(y - (K.youY - fx.pile.z - 44)) < 46) continue;
      const hw = K.width(cash(p.got), z) / 2 + 8; if (S.clear && y < (K.ui.safeTop || 0) / K.sc + 110) continue; // not across the score's glass
      g.globalAlpha = k > 0.65 ? (1 - k) / 0.35 : 1; text(cash(p.got), clamp(p.x, hw, W - hw), y, z, p.what === 'late' ? 'gold' : 'ink', 0.5, z0);
    }
    g.globalAlpha = 1; const p = fx.pile;
    if (p) { p.t += dt; p.z -= moved * 0.6; if (p.t > 1.1) fx.pile = null; else if (p.n >= 3) { g.globalAlpha = p.t > 0.8 ? (1.1 - p.t) / 0.3 : 1; const t = `${p.n} CAR PILEUP`, z = Math.min(23 + Math.min(18, p.n * 1.8) + Math.max(0, 0.15 - p.t) * 60, 400 / K.width(t, 1)); text(t, W / 2, clamp(K.youY - p.z - 44, 130, K.H * 0.62), z, p.n >= 6 ? 'gold' : 'ink', 0.5, Math.min(23 + Math.min(18, p.n * 1.8), 400 / K.width(t, 1))); g.globalAlpha = 1; } }
  }
  function bar(x, y, w, k, role, hh) { g.fillStyle = S.barBack; g.beginPath(); g.roundRect(x - 1.5, y - 1.5, w + 3, hh + 3, 2); g.fill(); if (k > 0) { g.fillStyle = role === 'ink' ? C.pale : C[role]; g.fillRect(x, y, w * k, hh); } }
  function hud(s, dt, ui) {
    const top = (ui.safeTop || 0) / K.sc + 18, fx = K.fx; fx.hud = Math.max(0, fx.hud - dt * 5);
    text(cash(s.pay), 16, top, 27 + fx.hud * 3, s.beat ? 'gold' : 'ink', 0, 27);
    if (s.best > 0 && !s.beat && s.pay > s.best * 0.5) bar(17, top - 8, K.width(cash(s.pay), 27), clamp((s.pay / s.best) * 2 - 1, 0, 1), 'gold', 2.4);
    const m = mult(s); if (s.chain > 1) {
      const y = top + 36, role = m >= 6 ? 'gold' : 'blue', x0 = m > 1 ? 62 : 17; if (m > 1) text(`x${m}`, 16, y, 22, role, 0);
      bar(x0, y + 4, 84, clamp(s.chainT / (T.CHAIN_S * (s.car.chainS || 1)), 0, 1), role, 5); if (s.burn <= 0) bar(x0, y + 14, 84, clamp(s.chain / s.burnAt, 0, 1), 'ink', 2.4);
    }
    if (ui.rivalPay !== undefined) { text(cash(ui.rivalPay), W - 18, top + 44, 20, 'orange', 1); text(String(Math.max(0, Math.ceil(T.DUEL_S - s.t))), W / 2, top + 40, 26, 'ink'); }
    const t = fx.title; if (t) { t.t += dt; if (t.t > 2) fx.title = null; else { g.globalAlpha = t.t > 1.6 ? (2 - t.t) / 0.4 : Math.min(1, t.t * 8); text(t.text, W / 2, K.H * 0.24, Math.min(44, 370 / K.width(t.text, 1)), 'ink'); g.globalAlpha = 1; } }
  }

  // ---- the end: the view turns over, and you're one of them ----
  function homeScene(s, dt) {
    const Z = s.home, him = Z.him; K.id = 'home'; K.reel = S.reels.home; K.burn = 0;
    if (Z.phase === 'turn') {
      const k = clamp((Z.t - 0.5) / 2.3, 0, 1), e = k * k * (3 - 2 * k), z = (1 - 0.16 * Math.sin(Math.PI * e));
      if (!S.clear) g.fillStyle = K.reel.bg || '#000', g.fillRect(-K.ox - 60, -60, K.vw + 120, K.H + 120);
      g.save(); g.translate(W / 2, K.H / 2); g.rotate(Math.PI * e); g.scale(z, z); g.translate(-W / 2, -K.H / 2); ground(s, e > 0.5 ? 'home' : 'suburbs', Z.d); you(s); g.restore(); return;
    }
    ground(s, 'home', Z.d);
    for (const at of [900, 2600]) { const y = K.youY - (at - Z.d); if (y > -260 && y < K.H + 220) for (const [i, t] of ['RIGHT', 'WAY'].entries()) { g.save(); g.translate(W / 2, y + i * 126); g.scale(1, 1.9); g.font = K.font(62); g.textAlign = 'center'; S.roadWords(K, t, 62); g.restore(); } }
    g.globalAlpha = 1;
    const come = Z.phase === 'drive' && him.n === 0 ? clamp(1 - Z.t * 1.4, 0, 1) : 0, y = K.youY + come * 260, hy = K.youY - him.z;
    const f = Z.phase === 'drive' ? clamp(1 - (him.z - 60) / 420, 0, 1) * (him.z > -40 ? 1 : 0) : 0, x = Z.me.x + (h(K.clock * 60) - 0.5) * 4 * f;
    g.save(); g.translate(x, y); g.rotate(Math.PI + (Z.hit ? Z.t * 2 * Math.exp(-Z.t) : 0)); S.car(K, s, { kind: 'pod', state: Z.hit ? 'wreck' : 'drive', id: 1, seed: 0, x, z: 0, vx: 0 }, { x, y, f, wrecked: Z.hit, home: true, gaze: him.x - x }); g.restore();
    if ((Z.phase === 'drive' || Z.hit) && hy > -140 && hy < K.H + 140) { g.save(); g.translate(him.x, hy); g.rotate(Math.PI); S.you(K, s, `me:${s.car.id}`, { a: 0, dead: false, alive: true, chain: 0.6, him: true }); g.restore(); }
    air(dt, Z.v * dt);
    if (Z.phase === 'end') { const k = clamp((Z.t - 0.8) / 1.6, 0, 1); g.globalAlpha = k; S.homeEnd(K, Z.hit, k); g.globalAlpha = 1; }
  }
  function portrait(q, id, w, hh, paintJob, on) { const z = size(`me:${id}`), k = Math.min(w / (z.w + 26), hh / (z.h + 26)) * (wear.wide(on) ? 0.62 : 1); q.save(); q.translate(w / 2, hh / 2); q.scale(k, k); const was = K.wear; K.wear = on || null; S.bake(q, `me:${id}`, paintJob || '', false, K, k); K.wear = was; if (on) wear.show(q, on, k); q.restore(); }

  return { resize, frame, event, reset, title, paint, portrait, toWorld: (x) => x / K.sc - K.ox,
    // 1 down to 0.5: fewer pixels on the screen, for a phone that can't keep up. Nothing kept is thrown away
    get quality() { return q_; }, set quality(v) { if (v === q_ || S.px) return; q_ = v; K.dpr = density(); canvas.width = Math.round(innerWidth * K.dpr); canvas.height = Math.round(innerHeight * K.dpr); }, lend() { solo = false; }, prepare, ready, release, get prepared() { return !!planned && !todo.length; }, // for a look that borrows this one a place at a time
    set calm(v) { K.calm = v; }, get calm() { return K.calm; }, get H() { return K.H; }, get youY() { return K.youY; }, get K() { return K; } };
}
