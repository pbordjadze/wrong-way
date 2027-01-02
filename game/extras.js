// The small cosmetics: a pattern over your paint, something on your roof, what you leave behind you, what flies out of
// the cars you wreck, and what your headlights throw. One of each at a time, none of them worth a point.
// Each is a list of [colour, outline]. The look that's on draws the pieces its own way, so a duck is paper in one, glass
// in another, and nobody has to draw it twice. To add one: write its shapes and add a line to EXTRAS.
//   s.extras: { wrap: 'wrap.cow', topper: 'topper.duck', ... }, or nothing. tier: 1 small, 2 bigger, 3 changes the picture.
import { TAU, h, rr, ell, box, star, heart, turned, trace } from './shapes.js';
import { W } from './tune.js';

const K = '#2b2230', WH = '#fff8ea', Y = '#ffd22e', O = '#ff8a2a', R = '#ee3a3f', P = '#ff7fb8', G = '#4cb963', DG = '#2c7a4b', B = '#4a9fe8', V = '#9a6bff', BR = '#a5673f', TAN = '#e9b872', GR = '#aab4bf', T = '#2fc4b2';
const line = (x1, y1, x2, y2, w = 2) => { const a = Math.atan2(y2 - y1, x2 - x1), c = Math.cos(a + 1.571) * w / 2, s = Math.sin(a + 1.571) * w / 2; return [[x1 + c, y1 + s], [x2 + c, y2 + s], [x2 - c, y2 - s], [x1 - c, y1 - s]]; };
const eyes = (x, y, d = 3, r = 1.3) => [[K, ell(x - d, y, r, r, 8)], [K, ell(x + d, y, r, r, 8)]];
const duck = (k = 1) => [[Y, ell(1, 5, 11, 7.5)], [Y, [[9, 3], [16, -3], [12, 8]]], [Y, ell(-5, -5, 6.6)], [O, [[-10, -6], [-17, -3], [-10, -1]]], [K, ell(-6.5, -7, 1.4, 1.4, 8)], ['#ffb400', ell(4, 5, 5, 3.4, 12)]].map(([c, p]) => [c, turned(p, 0, 0, 0, k)]);
const donut = (x, y, k) => [[TAN, ell(x, y, 8 * k)], [P, ell(x, y, 6.7 * k)], [WH, ell(x, y, 2.6 * k, 2.6 * k, 10)], ...[0, 1, 2, 3, 4].map((i) => [[Y, B, WH, G, V][i], turned(box(-1.6, -0.6, 3.2, 1.2), i * 2, x + Math.cos(i * 1.26) * 4.7 * k, y + Math.sin(i * 1.26) * 4.7 * k, k)])];
const note = (k) => [[G, turned(box(-8, -4.6, 16, 9.2), 0.2, 0, 0, k)], ['#bff0c4', turned(ell(0, 0, 3, 3, 12), 0, 0, 0, k)], [DG, turned(box(-0.8, -2.2, 1.6, 4.4), 0.2, 0, 0, k)]];
const fish = [[B, ell(-1, 0, 7.6, 4)], [B, [[5, 0], [11, -4.6], [11, 4.6]]], [WH, ell(-5, -1, 1.7, 1.7, 8)], [K, ell(-5.2, -1, 0.8, 0.8, 6)]];
const flower = (c, k = 1) => [...[0, 1, 2, 3, 4].map((i) => [c, ell(Math.cos(i * 1.257) * 4 * k, Math.sin(i * 1.257) * 4 * k, 3.1 * k, 3.1 * k, 10)]), [Y, ell(0, 0, 2.6 * k, 2.6 * k, 10)]];
const ghost = (k) => [[WH, [...ell(0, -2 * k, 7 * k, 8 * k, 16).slice(8), [7 * k, -2 * k], [7 * k, 9 * k], [3.5 * k, 6 * k], [0, 9 * k], [-3.5 * k, 6 * k], [-7 * k, 9 * k], [-7 * k, -2 * k]]], ...eyes(0, -3 * k, 2.6 * k, 1.4 * k)];
const toast = [[BR, rr(-7, -7, 14, 14, 4, 2)], [TAN, rr(-5.4, -5.4, 10.8, 10.8, 3, 1)], [Y, box(-2.4, -2.4, 5, 5)]];
const cone = (k = 1) => [[O, box(-10 * k, 7 * k, 20 * k, 4.4 * k)], [O, [[-6.5 * k, 7 * k], [-2 * k, -12 * k], [2 * k, -12 * k], [6.5 * k, 7 * k]]], [WH, [[-5 * k, 1 * k], [-3.9 * k, -3.6 * k], [3.9 * k, -3.6 * k], [5 * k, 1 * k]]]];
const smile = (r) => { const p = []; for (let i = 0; i <= 10; i++) { const a = 0.25 + (i / 10) * 2.64; p.push([Math.cos(a) * r, Math.sin(a) * r]); } for (let i = 10; i >= 0; i--) { const a = 0.25 + (i / 10) * 2.64; p.push([Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7]); } return p; };

const TOP = {
  duck: { art: duck() }, cone: { art: cone() },
  sandwich: { art: [[TAN, rr(-14, 4, 28, 7, 1, 4)], [G, [[-15, 4], [-10, 7], [-5, 4], [0, 7], [5, 4], [10, 7], [15, 4], [15, 1], [-15, 1]]], [R, box(-13, -1, 26, 3)], [Y, [[-14, -1], [14, -1], [8, 3], [3, -1]]], [TAN, rr(-14, -10, 28, 9, 8, 1)], ...[-7, -1, 5].map((x) => [WH, ell(x, -6, 1.4, 0.9, 8)])] },
  crown: { art: [[Y, [[-13, 9], [-14, -8], [-7, 0], [0, -12], [7, 0], [14, -8], [13, 9]]], [R, ell(0, 3, 2.7, 2.7, 10)], [B, ell(-8, 4, 2, 2, 10)], [B, ell(8, 4, 2, 2, 10)]] },
  cat: { art: [[O, ell(2, 3, 12, 8.6)], [O, ell(-7, -3, 7, 6)], [O, [[-13, -5], [-13, -13], [-7, -8]]], [O, [[-2, -5], [-1, -13], [-7, -8]]], [K, box(-11, -4, 3.4, 1.1)], [K, box(-6, -4, 3.4, 1.1)], [P, ell(-7.4, -1, 1.2, 0.9, 8)], [WH, turned(box(-7, -1.6, 14, 3.2), 0.5, 11, 8)], ...[1, 6].map((x) => ['#d96a18', box(x, -5, 2, 6)])] },
  egg: { art: [[WH, [[-14, 2], [-10, -9], [-2, -11], [7, -10], [13, -3], [11, 6], [3, 11], [-7, 10]]], [Y, ell(-1, -1, 5.6)], [WH, ell(-3, -3, 1.4, 1.4, 8)]] },
  cactus: { art: [[O, [[-7, 5], [7, 5], [5, 13], [-5, 13]]], [G, rr(-4, -14, 8, 20, 4)], [G, rr(-12, -8, 4.6, 9, 2.2)], [G, box(-10, -2, 7, 3.8)], [G, rr(7.4, -11, 4.6, 10, 2.2)], [G, box(3, -4, 7, 3.8)], [P, ell(0, -14, 3, 2.6, 10)]] },
  shark: { art: [[GR, [[-13, 11], [-3, -14], [4, -12], [6, 0], [13, 11]]], ['#7f8d9c', [[-13, 11], [-9, 5], [0, 9], [8, 4], [13, 11]]]] },
  taxi: { art: [[Y, rr(-15, -7, 30, 14, 3)], ...[-12, -4, 4].map((x) => [K, box(x, -4, 4, 4)]), ...[-8, 0, 8].map((x) => [K, box(x, 0, 4, 4)])] },
  gnome: { art: [[B, [[-8, 13], [-6, 2], [6, 2], [8, 13]]], [WH, [[-6, 0], [6, 0], [0, 11]]], ['#ffc8a0', ell(0, -1, 5, 4.4)], [R, [[-7, -3], [0, -17], [7, -3]]], [K, ell(-2, -1, 0.9, 0.9, 6)], [K, ell(2, -1, 0.9, 0.9, 6)]] },
  propeller: { art: [[R, [...ell(0, 2, 12, 11, 20).slice(10), [12, 4], [-12, 4]]], [B, [[-4, 4], [-4, -8], [4, -8], [4, 4]]], [Y, box(-14, 3, 28, 4)]], over: [[Y, ell(-8, 0, 8, 2.6, 14)], [Y, ell(8, 0, 8, 2.6, 14)], [K, ell(0, 0, 2.2, 2.2, 8)]], at: [0, -9], spin: 16 },
  key: { art: [[GR, box(-1.6, 0, 3.2, 12)]], over: [[Y, ell(-7, 0, 6.4, 5.4)], [Y, ell(7, 0, 6.4, 5.4)], [K, ell(-7, 0, 2.6, 2, 10)], [K, ell(7, 0, 2.6, 2, 10)]], at: [0, -3], flip: 5 },
  dish: { art: [[GR, [[-7, 12], [0, 2], [7, 12]]]], over: [[WH, ell(0, 0, 12, 12)], [GR, ell(0, 0, 8, 8)], [K, line(0, 0, 0, -13, 2)], [R, ell(0, -13, 2.6, 2.6, 10)]], at: [0, 0], spin: 2.2 },
  disco: { art: [[GR, ell(0, 0, 12.4)], ...[-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => [[P, B, Y, WH, V][(i + j * 2 + 9) % 5], turned(box(-2.4, -2.4, 4.8, 4.8), 0, i * 6.4, j * 6.4)]))], glint: true },
  flamingo: { art: [[P, ell(3, 2, 9, 6.4)], [P, line(-4, 2, -9, -9, 3.6)], [P, ell(-9, -10, 4, 3.6)], [K, [[-12, -10], [-17, -6], [-12, -7]]], [K, ell(-9, -11, 1, 1, 6)], [O, line(2, 7, 2, 15, 1.7)], [O, line(6, 7, 8, 12, 1.7)]] },
  balloon: { art: [[R, ell(0, -6, 9.4, 11)], [R, [[-2.6, 6.6], [2.6, 6.6], [0, 4]]], [WH, ell(-3.4, -10, 2, 3, 10)], [K, line(0, 6, 1, 15, 1.2)]], bob: 5 },
  plant: { art: [[BR, [[-7, 5], [7, 5], [5, 13], [-5, 13]]], ...[-1.1, -0.55, 0, 0.55, 1.1].map((a, i) => [i % 2 ? DG : G, turned(ell(0, -9, 3.4, 9, 12), a, 0, 5)])] },
  donut: { art: donut(0, 0, 1.6) },
  ufo: { art: [['#9be8ff', ell(0, -5, 7, 7)], [GR, ell(0, 1, 15, 5.4)], ...[-9, 0, 9].map((x) => [G, ell(x, 2, 1.8, 1.8, 8)])], bob: 3 },
  learner: { art: [[WH, rr(-11, -11, 22, 22, 3)], [R, [[-5, -7], [-1, -7], [-1, 4], [6, 4], [6, 8], [-5, 8]]]] },
};
const THING = { // small enough to be left behind or thrown
  bubbles: [[['#bfe9ff', ell(0, 0, 6)], ['#ffffff', ell(-2, -2, 1.6, 1.6, 8)]], [['#bfe9ff', ell(0, 0, 3.6)], ['#ffffff', ell(-1, -1, 1, 1, 6)]]],
  hearts: [[[P, heart(0, 0, 7)]], [[R, heart(0, 0, 5)]]], stars: [[[Y, star(0, 0, 5, 7.4, 3.2)]], [[WH, star(0, 0, 5, 5, 2.2)]]], notes: [note(1)], toast: [toast],
  paws: [[[K, ell(0, 2, 3.8, 3.2, 12)], ...[-4, -1.4, 1.4, 4].map((x) => [K, ell(x, -3 + Math.abs(x) * 0.4, 1.5, 1.9, 8)])]], petals: [flower(P, 0.8), flower(WH, 0.7)],
  music: [[[K, ell(-3, 5, 3.2, 2.5, 10)], [K, box(-0.8, -7, 1.7, 12)], [K, [[0, -7], [6, -4], [6, -0.5], [0, -3.5]]]], [[V, ell(-4, 5, 2.8, 2.2, 10)], [V, ell(4, 4, 2.8, 2.2, 10)], [V, box(-2, -6, 1.6, 11)], [V, box(5.6, -7, 1.6, 11)], [V, [[-2, -6], [7.2, -7], [7.2, -4], [-2, -3]]]]],
  clouds: [[[WH, ell(-4, 1, 5)], [WH, ell(3, 0, 6)], [WH, ell(0, -4, 4.4)]]], ghosts: [ghost(0.95)], cones: [cone(0.72)], bolts: [[[Y, [[1, -9], [-5, 1], [-1, 1], [-3, 9], [5, -2], [1, -2]]]]],
  popcorn: [[[WH, ell(-2.6, 0, 3.6, 3.6, 10)], [WH, ell(2.6, -1, 3.6, 3.6, 10)], [WH, ell(0, 3, 3.4, 3.4, 10)], [Y, ell(0, 0, 1.8, 1.8, 8)]]],
  springs: [[[GR, star(0, 0, 6, 6, 4.4)], [K, ell(0, 0, 2.2, 2.2, 8)]], [[GR, line(-6, -5, 6, -3, 2)], [GR, line(6, -3, -6, 0, 2)], [GR, line(-6, 0, 6, 2, 2)], [GR, line(6, 2, -6, 5, 2)]]],
  feathers: [[[WH, ell(0, -1, 3, 8, 14)], [GR, line(0, -6, 0, 10, 1.1)]]], flowers: [flower(P), flower(V), flower(O)], fish: [fish],
  socks: [[[R, [[-3, -8], [3, -8], [3, 1], [8, 4], [8, 8], [0, 8], [-3, 4]]], [WH, box(-3, -8, 6, 2.6)]], [[T, [[-3, -8], [3, -8], [3, 1], [8, 4], [8, 8], [0, 8], [-3, 4]]], [WH, box(-3, -3, 6, 2)]]],
  donuts: [donut(0, 0, 0.9)], paperwork: [[[WH, box(-6, -7.6, 12, 15)], ...[-4, -1, 2].map((y) => [GR, box(-4, y, 8, 1.2)]), [R, box(-4, 4.8, 4, 1.4)]]],
  ducks: [duck(0.62)], leaves: [[[G, [[0, -8], [5, -2], [4, 4], [0, 8], [-4, 4], [-5, -2]]], [DG, line(0, -6, 0, 9, 1.1)]], [[O, [[0, -8], [5, -2], [4, 4], [0, 8], [-4, 4], [-5, -2]]], [BR, line(0, -6, 0, 9, 1.1)]]],
  sorry: [[[WH, box(-8, -5.4, 16, 10.8)], [GR, [[-8, -5.4], [8, -5.4], [0, 1.6]]], [R, heart(0, 0.4, 2.8)]]],
};
// patterns, over whatever paint is under them: a list of pieces across a body about 44 x 70
const row = (n, f) => Array.from({ length: n }, (_, i) => f(i)).flat();
const WRAP = {
  stripe: [[WH, box(-9, -40, 4, 80)], [WH, box(5, -40, 4, 80)]], hoops: row(5, (i) => [[WH, box(-30, -32 + i * 14, 60, 6)]]), diagonal: row(8, (i) => [[WH, [[-30, -50 + i * 15], [30, -80 + i * 15], [30, -73 + i * 15], [-30, -43 + i * 15]]]]),
  dots: row(6, (j) => row(4, (i) => [[WH, ell(-18 + i * 12 + (j % 2) * 6, -29 + j * 12, 3, 3, 10)]])), checker: row(9, (j) => row(3, (i) => [[K, box(-24 + i * 16 + (j % 2) * 8, -36 + j * 8, 8, 8)]])),
  cow: [[-12, -24, 9], [10, -12, 8], [-9, 2, 7], [12, 14, 9], [-10, 25, 8]].map(([x, y, r], i) => [K, ell(x, y, r, r * 0.8, 9).map(([u, v], j) => [u + (h(i * 9 + j) - 0.5) * 6, v + (h(i * 5 + j) - 0.5) * 6])]),
  zebra: row(8, (i) => { const y = -32 + i * 9, s = i % 2 ? 1 : -1; return [[K, [[s * 24, y - 3], [s * 4, y + 1], [-s * 6, y + 5], [s * 6, y + 5], [s * 24, y + 3]]]]; }),
  flames: [[Y, [[-24, -40], [24, -40], [24, -2], [16, -16], [11, 6], [4, -14], [-2, 10], [-7, -14], [-13, 4], [-18, -14], [-24, -2]]], [O, [[-24, -40], [24, -40], [24, -14], [16, -24], [11, -8], [4, -24], [-2, -6], [-7, -24], [-13, -10], [-18, -24], [-24, -14]]]],
  stars: [[-11, -20, 6], [9, -8, 5], [-9, 6, 5], [10, 18, 6], [-10, 26, 4]].map(([x, y, r], i) => [i % 2 ? Y : WH, star(x, y, 5, r, r * 0.42)]), gingham: [...row(4, (i) => [[WH, box(-21 + i * 12, -40, 5, 80)]]), ...row(6, (i) => [[WH, box(-30, -33 + i * 12, 60, 5)]])],
  melon: [['#ff5a6e', rr(-15, -28, 30, 56, 10)], ...row(4, (j) => row(2, (i) => [[K, ell(-6 + i * 12 + (j % 2) * 3 - 1.5, -18 + j * 12, 1.5, 2.5, 8)]]))], camo: [[-10, -22, 11, DG], [10, -12, 10, K], [-8, 4, 11, K], [12, 12, 10, DG], [-6, 24, 10, DG]].map(([x, y, r, c], i) => [c, ell(x, y, r, r * 0.7, 9).map(([u, v], j) => [u + (h(i * 3 + j) - 0.5) * 9, v + (h(i * 8 + j) - 0.5) * 7])]),
  barcode: [2, 5, 1, 3, 2, 1, 4, 2, 1, 3, 2, 5, 1, 2].reduce((a, w) => { a.l.push([K, box(-24, a.y, 48, w)]); a.y += w + 2.4; return a; }, { y: -33, l: [] }).l, splat: [[-8, -16, 10, P], [10, 4, 9, Y], [-9, 18, 8, T]].map(([x, y, r, c], i) => [c, star(x, y, 9, r * 1.25, r * 0.7, i)]),
};
const LIGHT = {
  rose: { col: P }, mint: { col: '#5dffb0' }, violet: { col: '#a884ff' }, amber: { col: '#ffb340' }, disco: { cycle: [P, Y, '#5dffb0', B, V] },
  heart: { col: P, art: [heart(0, 0, 34)] }, star: { col: Y, art: [star(0, 0, 5, 38, 16)] }, smile: { col: Y, art: [ell(-13, -10, 5, 8), ell(13, -10, 5, 8), smile(32)] },
  ghost: { col: '#d8f4ff', art: [ghost(4.4)[0][1]], holes: [ell(-11, -13, 5, 7), ell(11, -13, 5, 7)] }, sign: { col: '#ff6a6a', art: [ell(0, 0, 34)], holes: [box(-22, -6, 44, 12)] },
};
export const SLOTS = [{ id: 'wrap', name: 'Patterns', short: 'Pattern' }, { id: 'topper', name: 'On the roof', short: 'Roof' }, { id: 'trail', name: 'Behind you', short: 'Trail' }, { id: 'wreck', name: 'In the wreckage', short: 'Wrecks' }, { id: 'lights', name: 'Headlights', short: 'Lights' }];
const list = (slot, rows) => rows.map(([id, name, line_, tier]) => ({ id: `${slot}.${id}`, slot, name, line: line_, tier }));
export const EXTRAS = [
  ...list('wrap', [['stripe', 'Racing stripes', 'Two of them. Feels faster. Isn\'t.', 1], ['hoops', 'Hoops', 'Like a jumper.', 1], ['diagonal', 'Hazard', 'You were warned.', 1], ['dots', 'Polka dots', 'Cheerful, considering.', 1], ['gingham', 'Picnic', 'Bring sandwiches.', 1], ['checker', 'Chequered', 'You finished. Technically.', 1], ['stars', 'Five stars', 'Rated by nobody.', 1], ['barcode', 'Barcode', 'Unexpected item.', 2], ['cow', 'Friesian', 'Moo.', 2], ['zebra', 'Crossing', 'Give way.', 2], ['camo', 'Camouflage', 'They can still see you.', 2], ['flames', 'Flames', 'Painted on. So far.', 2], ['melon', 'Watermelon', 'Ripe.', 2], ['splat', 'Paint job', 'He said he was a professional.', 2]]),
  ...list('topper', [['cone', 'Traffic cone', 'It was like that when you found it.', 1], ['egg', 'Fried egg', 'Sunny side up.', 1], ['donut', 'Doughnut', 'Not evidence.', 1], ['learner', 'Learner', 'Everyone starts somewhere.', 1], ['taxi', 'Taxi', 'Not taking you home.', 1], ['plant', 'House plant', 'Needs light.', 1], ['cactus', 'Cactus', 'Needs nothing.', 1], ['shark', 'Fin', 'Da dum.', 1], ['sandwich', 'Large sandwich', 'For the drive.', 2], ['duck', 'Rubber duck', 'It knows what you did.', 2], ['gnome', 'Gnome', 'Missing from a garden.', 2], ['flamingo', 'Flamingo', 'Missing from a lawn.', 2], ['balloon', 'Balloon', 'Somebody\'s birthday.', 2], ['crown', 'Crown', 'Self appointed.', 2], ['cat', 'Sleeping cat', 'Do not wake.', 3], ['propeller', 'Propeller', 'It spins.', 3], ['key', 'Wind-up key', 'So that\'s how it works.', 3], ['dish', 'Radar', 'Looking for other drivers. None found.', 3], ['disco', 'Mirror ball', 'Friday.', 3], ['ufo', 'Saucer', 'Also from out of town.', 3]]),
  ...list('trail', [['bubbles', 'Bubbles', 'Squeaky clean getaway.', 1], ['hearts', 'Hearts', 'No hard feelings.', 1], ['stars', 'Stars', 'Make a wish.', 1], ['petals', 'Petals', 'Like a wedding.', 1], ['clouds', 'Little clouds', 'Fair weather.', 1], ['bolts', 'Lightning', 'Still not electric.', 1], ['music', 'Music', 'Loud, probably.', 2], ['paws', 'Paw prints', 'Something is following you.', 2], ['toast', 'Toast', 'Buttered.', 2], ['cones', 'Cones', 'You\'re closing the lane.', 2], ['notes', 'Banknotes', 'For the damage.', 3], ['ghosts', 'Ghosts', 'Of traffic past.', 3]]),
  ...list('wreck', [['springs', 'Springs', 'Those looked important.', 1], ['popcorn', 'Popcorn', 'Enjoy the show.', 1], ['leaves', 'Leaves', 'Seasonal.', 1], ['feathers', 'Feathers', 'There was a pillow.', 1], ['flowers', 'Flowers', 'Get well soon.', 1], ['socks', 'Socks', 'Never two the same.', 2], ['donuts', 'Doughnuts', 'Police cars were full of them.', 2], ['fish', 'Fish', 'Fresh this morning.', 2], ['paperwork', 'Paperwork', 'In triplicate.', 2], ['ducks', 'Ducks', 'A full bath of them.', 3], ['sorry', 'Apologies', 'One from each of them.', 3]]),
  ...list('lights', [['amber', 'Amber', 'Old bulbs.', 1], ['rose', 'Rose', 'Flattering.', 1], ['mint', 'Mint', 'Cool.', 1], ['violet', 'Violet', 'Moody.', 1], ['heart', 'Heart', 'For everyone coming the other way.', 2], ['star', 'Star', 'Follow it.', 2], ['smile', 'Smile', 'The last thing they see.', 2], ['ghost', 'Ghost', 'Boo.', 2], ['sign', 'No entry', 'It\'s for them, really.', 3], ['disco', 'Disco', 'All of them.', 3]]),
];
const key = (x, slot) => { const v = x?.[slot]; return v ? v.split('.')[1] : ''; };
export const wrapOf = (x) => (WRAP[key(x, 'wrap')] ? key(x, 'wrap') : '');
// a pattern, cut to the outline of a body. fill(q, points, colour): how this look lays a colour down
export function wrapOn(q, id, body, fill) { q.save(); trace(q, body); q.clip(); for (const [c, p] of WRAP[id]) fill(q, p, c); q.restore(); }

// what a look keeps to draw them. piece(q, points, colour, k): one piece, this look's way; k: pixels per unit.
// finish(q, canvas): a last pass over each finished piece. soft: how strongly the lights tint the road (0..1)
export function makeWear({ piece, soft = 0.3, finish }) {
  let made = new Map(), k = 2, trail = [], things = [], since = 0, clock = 0;
  const art = (name, list_, r) => { let c = made.get(name); if (c) return c; c = document.createElement('canvas'); c.width = c.height = Math.ceil(r * 2 * k); c.r = r; const q = c.getContext('2d'); q.scale(k, k); q.translate(r, r); for (const [col, p] of list_) piece(q, p, col, k); finish?.(q, c); made.set(name, c); return c; };
  const put = (g, c, x, y, a = 0, s = 1, sx = 1) => { g.save(); g.translate(x, y); if (a) g.rotate(a); g.scale(s * sx, s); g.drawImage(c, -c.r, -c.r, c.r * 2, c.r * 2); g.restore(); };
  const thing = (g, id, n, x, y, a, s) => { const v = THING[id]; put(g, art(`${id}${n % v.length}`, v[n % v.length], 13), x, y, a, s); };
  function roof(g, id, still) {
    const t = TOP[id]; if (!t) return; const y = t.bob && !still ? Math.sin(clock * 5) * t.bob * 0.4 - t.bob : 0; put(g, art(`top ${id}`, t.art, 20), 0, 6 + y);
    if (t.over) put(g, art(`over ${id}`, t.over, 20), t.at[0], 6 + t.at[1], t.spin && !still ? clock * t.spin : 0, 1, t.flip && !still ? Math.cos(clock * t.flip) || 0.01 : 1);
    if (t.glint && !still) { g.fillStyle = '#ffffff'; for (let i = 0; i < 3; i++) { const n = Math.floor(clock * 6) + i * 7; trace(g, star((h(n) - 0.5) * 18, 6 + (h(n + 0.5) - 0.5) * 18, 4, 4, 1)); g.fill(); } }
  }
  return {
    scale(v) { if (Math.abs(v - k) > 0.01) { k = v; this.release(); } },
    reset() { trail = []; things = []; since = 0; },
    release() { for (const c of made.values()) c.width = c.height = 0; made.clear(); },
    ready(x, todo) { const t = TOP[key(x, 'topper')]; if (t) { const id = key(x, 'topper'); todo.push(() => { art(`top ${id}`, t.art, 20); if (t.over) art(`over ${id}`, t.over, 20); }); } for (const slot of ['trail', 'wreck']) { const id = key(x, slot), v = THING[id]; if (v) v.forEach((a, i) => todo.push(() => art(`${id}${i}`, a, 13))); } },
    // in a shop window: around a car already drawn nose up at 0,0
    wide: (x) => !!(x && (x.trail || x.wreck || x.lights)),
    show(g, x, scale) {
      const was = [k, made]; k = scale; made = new Map(); const L = LIGHT[key(x, 'lights')], t = key(x, 'trail'), w = key(x, 'wreck');
      if (L) { const y = -30, len = L.art ? 26 : 60, r = L.art ? 0.6 : 1; g.save(); g.globalCompositeOperation = 'destination-over'; (L.cycle || [L.col]).forEach((c, i, a) => { g.fillStyle = c; g.globalAlpha = 0.6; const u = -26 + (52 / a.length) * i, v = u + 52 / a.length; g.beginPath(); g.moveTo(u * 0.35, y); g.lineTo(v * 0.35, y); g.lineTo(v * r, y - len); g.lineTo(u * r, y - len); g.fill(); }); if (L.art) { g.globalAlpha = 1; g.beginPath(); for (const p of [...L.art, ...(L.holes || [])]) { p.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a * 0.62, y - len + b * 0.62)); g.closePath(); } g.fill('evenodd'); } g.restore(); }
      if (THING[t]) for (let i = 0; i < 3; i++) thing(g, t, i, [3, -5, 5][i], 40 + i * 15, [0.2, -0.4, 0.5][i], 0.85);
      if (THING[w]) for (let i = 0; i < 7; i++) thing(g, w, i, [-33, 32, -30, 34, -28, 29, 1][i], [-40, -30, -4, 8, 34, 42, -52][i], i * 1.3, 1.05);
      if (x.topper) roof(g, key(x, 'topper'), true); [k, made] = was;
    },
    top(g, s, a, x, y) { // on the car, leaning a little late; off it when it ends
      const id = key(s.extras, 'topper'); if (!TOP[id]) return; const me = s.me, t = me.dead ? s.overT || 0 : 0; if (t > 1.2) return;
      g.save(); g.translate(x + Math.sin(me.spin || 0) * t * 60, y - t * 90); g.rotate(a * 0.6 + t * 7); g.scale(1 + t * 0.9, 1 + t * 0.9); if (t > 0.7) g.globalAlpha = Math.max(0, (1.2 - t) / 0.5); roof(g, id); g.restore();
    },
    under(g, s, dt, moved, youY, calm) { // on the road, below every car: the lights and what's been left behind
      clock += dt; const me = s.me, L = LIGHT[key(s.extras, 'lights')], T_ = key(s.extras, 'trail');
      if (THING[T_]) { since += moved; if (since > 40 && !me.dead) { since = 0; trail.push({ x: me.x + (h(clock * 9) - 0.5) * 16, d: s.dist - 42, n: Math.floor(clock * 7), a: (h(clock * 3) - 0.5) * 0.9 }); if (trail.length > 14) trail.shift(); } }
      trail = trail.filter((t) => t.d - s.dist > -330); for (const t of trail) { const y = youY - (t.d - s.dist), age = Math.min(1, (s.dist - t.d - 30) / 40); thing(g, T_, t.n, t.x, y, t.a, 0.5 + age * 0.6); }
      things = things.filter((t) => t.d - s.dist > -300); for (const t of things) if (t.t >= 0.5) thing(g, t.id, t.n, t.x, youY - (t.d - s.dist), t.a, 0.9);
      if (L && !me.dead) {
        const col = L.cycle ? L.cycle[Math.floor(clock * (calm ? 0.5 : 2.4)) % L.cycle.length] : L.col, y = youY - 22, len = L.art ? 200 : 260; g.save(); g.fillStyle = col;
        for (const [w, a] of [[1, 0.6], [0.6, 0.6]]) { g.globalAlpha = soft * a; g.beginPath(); g.moveTo(me.x - 9, y); g.lineTo(me.x + 9, y); g.lineTo(me.x + 38 * w, y - len); g.lineTo(me.x - 38 * w, y - len); g.fill(); }
        if (L.art) { g.globalAlpha = Math.min(1, soft * 2); g.beginPath(); for (const p of [...L.art, ...(L.holes || [])]) { p.forEach(([u, v], i) => (i ? g.lineTo(me.x + u, y - len + 6 + v) : g.moveTo(me.x + u, y - len + 6 + v))); g.closePath(); } g.fill('evenodd'); } g.restore();
      }
    },
    wreck(s, e) { const id = key(s.extras, 'wreck'); if (!THING[id]) return false; for (let i = 0; i < 4; i++) { const a = Math.random() * TAU, v = 90 + Math.random() * 190; things.push({ id, n: Math.floor(Math.random() * 9), x: e.x, d: s.dist + e.z, vx: Math.cos(a) * v, vd: Math.sin(a) * v, a: Math.random() * TAU, va: (Math.random() - 0.5) * 14, t: 0 }); } if (things.length > 70) things.splice(0, things.length - 70); return true; },
    over(g, s, dt, youY) { for (const t of things) if (t.t < 0.5) { t.t += dt; t.x = Math.max(34, Math.min(W - 34, t.x + t.vx * dt)); t.d += t.vd * dt; t.a += t.va * dt; const up = Math.sin(Math.min(1, t.t / 0.5) * Math.PI); thing(g, t.id, t.n, t.x, youY - (t.d - s.dist) - up * 26, t.a, 0.9 + up * 0.7); } },
  };
}
