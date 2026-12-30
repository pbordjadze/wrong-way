// Every vehicle, scratched into black film: dye brushed on a little out of register, then the outline dug out with a
// needle in a few passes. Each is drawn three times and the frames cycle, so parked cars still boil.
// Drawn once into small canvases and reused; the look asks for sprite(kind, ...) and places it.
import { KINDS, CARS } from './tune.js';
import { parts } from './look-kit.js';
import { wrapOf, wrapOn } from './extras.js';

export const INK = '#f2efe6', BLUE = '#3d8bff', RED = '#e8242f', GOLD = '#ffc83c', ORANGE = '#ff8a2a';
const h = (n) => { const x = Math.sin(n * 91.7) * 43758.5453; return x - Math.floor(x); };

let S = 2, cache = new Map();
export function dropSprites() { for (const c of cache.values()) c.width = c.height = 0; cache.clear(); }
export function setScale(px) { if (Math.abs(px - S) > 0.01) { S = px; dropSprites(); } }

// tools: all in the body's own space, centre 0,0, the nose toward +y
function pen(g, seed) {
  let n = seed * 53 + 3;
  const j = (a) => (h(++n) - 0.5) * 2 * a;
  return {
    j,
    dye(pts, col, a = 1, dx = 1.4, dy = -1) { g.globalAlpha = a; g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, x + dx + j(1), y + dy + j(1))); g.closePath(); g.fill(); g.globalAlpha = 1; },
    cut(pts, col = INK, w = 1.1, passes = 2, close = false, amp = 0.8) {
      g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round';
      for (let p = 0; p < passes; p++) {
        g.lineWidth = w * (0.7 + h(++n) * 0.6); g.globalAlpha = p ? 0.55 : 1; g.beginPath();
        const q = close ? [...pts, pts[0]] : pts;
        q.forEach(([x, y], i) => (i ? g.lineTo : g.moveTo).call(g, x + j(amp), y + j(amp))); g.stroke();
      }
      g.globalAlpha = 1;
    },
    dot(x, y, r, col) { g.fillStyle = col; g.beginPath(); g.arc(x + j(0.3), y + j(0.3), r, 0, 7); g.fill(); },
    ring(x, y, r, col, w = 1) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(x + j(0.3), y + j(0.3), r, r * (0.92 + h(++n) * 0.16), 0, 0, 7); g.stroke(); },
    dust(w, ht, k, col) { g.globalAlpha = 0.45; for (let i = 0; i < k; i++) this.ring(j(w * 0.36), j(ht * 0.4), 1.2 + h(++n) * 2, col, 0.7); g.globalAlpha = 1; },
  };
}
// a body outline: half width a, half height b, corners cut by c at the nose and d at the tail
const shell = (a, b, c = 6, d = 4) => [[-a + d, -b], [a - d, -b], [a, -b + d], [a, b - c], [a - c * 0.7, b], [-a + c * 0.7, b], [-a, b - c], [-a, -b + d]];

const DRAW = {
  pod(g, p, a, b, dye) { // rounded, polite, a sensor on the roof
    p.dye(shell(a, b, 11, 9), dye, 0.95); p.dust(a * 2, b * 2, 4, '#07080c');
    p.cut(shell(a, b, 11, 9), INK, 1.2, 3, true);
    p.cut([[-a + 6, b - 17], [-a + 9, b - 22], [a - 9, b - 22], [a - 6, b - 17]], INK, 1, 2); // windscreen
    p.cut([[-a + 7, -b + 14], [a - 7, -b + 14]], INK, 0.9, 2);
    p.cut([[-a + 6, b - 24], [-a + 6, -b + 17]], INK, 0.6, 1); p.cut([[a - 6, b - 24], [a - 6, -b + 17]], INK, 0.6, 1);
    p.ring(0, -2, 4.2, INK, 1.1); p.dot(0, -2, 1.6, INK);
  },
  jumpy(g, p, a, b, dye) { // tiny, all eyes
    p.dye(shell(a, b, 12, 11), dye, 1); p.cut(shell(a, b, 12, 11), INK, 1.2, 3, true);
    p.cut([[-a + 5, b - 15], [a - 5, b - 15]], INK, 1, 2); p.cut([[0, -b + 6], [0, b - 18]], INK, 1.4, 2);
    p.ring(-6, -4, 2.4, INK, 0.9); p.ring(6, -4, 2.4, INK, 0.9);
    p.cut([[-3, -b], [-7, -b - 6]], INK, 0.8, 1); p.cut([[3, -b], [7, -b - 6]], INK, 0.8, 1);
  },
  lorry(g, p, a, b) {
    const cab = b - 32;
    p.dye([[-a, -b], [a, -b], [a, cab - 5], [-a, cab - 5]], '#c9c4b8', 0.95); p.dye([[-a + 2, cab], [a - 2, cab], [a - 2, b - 4], [a - 7, b], [-a + 7, b], [-a + 2, b - 4]], '#7d8590', 1);
    for (let y = -b + 12; y < cab - 12; y += 13) p.cut([[-a + 4, y], [a - 4, y]], '#07080c', 1, 2);
    p.cut([[-a, -b], [a, -b], [a, cab - 5], [-a, cab - 5]], INK, 1.7, 3, true); p.cut([[-a + 2, cab], [a - 2, cab], [a - 2, b - 4], [a - 7, b], [-a + 7, b], [-a + 2, b - 4]], INK, 1.5, 3, true);
    p.cut([[-a + 6, b - 11], [a - 6, b - 11]], INK, 2, 2); p.cut([[-6, cab], [-6, cab - 5]], INK, 1.5, 1); p.cut([[6, cab], [6, cab - 5]], INK, 1.5, 1);
  },
  tanker(g, p, a, b) {
    const cab = b - 30, tank = [[-a + 9, -b], [a - 9, -b], [a, -b + 10], [a, cab - 14], [a - 9, cab - 5], [-a + 9, cab - 5], [-a, cab - 14], [-a, -b + 10]];
    p.dye(tank, '#b9302f', 0.95); p.dye([[-a + 3, cab], [a - 3, cab], [a - 3, b], [-a + 3, b]], '#4a4f58', 1);
    p.cut(tank, INK, 1.6, 3, true); p.cut([[-a + 3, cab], [a - 3, cab], [a - 3, b], [-a + 3, b]], INK, 1.4, 3, true);
    p.cut([[-a, -b + 30], [a, -b + 30]], INK, 1, 2); p.cut([[-a, cab - 28], [a, cab - 28]], INK, 1, 2);
    const y = (-b + cab) / 2; p.dye([[0, y - 15], [13, y], [0, y + 15], [-13, y]], GOLD, 1, 0, 0); p.cut([[0, y - 15], [13, y], [0, y + 15], [-13, y]], '#07080c', 1.5, 2, true);
    p.cut([[0, y - 7], [0, y + 2]], '#07080c', 2.6, 2); p.dot(0, y + 7, 1.7, '#07080c');
    p.cut([[-a + 7, b - 9], [a - 7, b - 9]], INK, 1.8, 2);
  },
  enforcer(g, p, a, b) { // black, angular, wears The Sign
    const o = [[-a + 3, -b], [a - 3, -b], [a, -b + 12], [a - 2, b - 12], [6, b], [-6, b], [-a + 2, b - 12], [-a, -b + 12]];
    p.dye(o, '#15161c', 1); p.cut(o, RED, 2, 3, true); p.cut([[-a + 7, b - 18], [0, b - 12], [a - 7, b - 18]], RED, 1.6, 2);
    p.dot(0, -3, 11, RED); p.cut([[-6, -3], [6, -3]], INK, 3.4, 2); p.cut([[-a + 5, -b + 7], [a - 5, -b + 7]], RED, 1.2, 2);
  },
  vip(g, p, a, b) { // the chief executive's: long, gold, flags on the wings
    p.dye(shell(a, b, 8, 7), GOLD, 1); p.dust(a * 2, b * 2, 5, '#7a5200'); p.cut(shell(a, b, 8, 7), INK, 1.6, 3, true);
    p.dye([[-a + 5, -b + 14], [a - 5, -b + 14], [a - 6, b - 26], [-a + 6, b - 26]], '#1a150a', 1, 0, 0); p.cut([[-a + 6, 0], [a - 6, 0]], GOLD, 1.4, 2);
    p.ring(0, -13, 6, GOLD, 1.6); p.cut([[-3, -13], [0, -10], [4, -17]], GOLD, 1.5, 2);
    p.cut([[-a + 1, b - 12], [-a - 6, b - 20]], INK, 1.3, 2); p.cut([[a - 1, b - 12], [a + 6, b - 20]], INK, 1.3, 2);
  },
  cop(g, p, a, b) {
    p.dye(shell(a, b, 9, 6), '#e6e2d6', 1); p.dye([[-a + 1, -b + 20], [a - 1, -b + 20], [a - 1, b - 24], [-a + 1, b - 24]], '#14161d', 1, 0, 0);
    p.cut(shell(a, b, 9, 6), INK, 1.5, 3, true); p.cut([[-a + 6, b - 15], [a - 6, b - 15]], '#07080c', 1.6, 2);
    p.dye([[-15, -6], [0, -6], [0, 2], [-15, 2]], RED, 1, 0, 0); p.dye([[0, -6], [15, -6], [15, 2], [0, 2]], BLUE, 1, 0, 0); p.cut([[-15, -6], [15, -6], [15, 2], [-15, 2]], INK, 1, 2, true);
  },
};
// yours: the nose is toward -y
const MINE = {
  hatch(g, p, a, b, dye = BLUE) {
    const o = [[-a + 6, -b], [a - 6, -b], [a, -b + 9], [a, b - 5], [a - 4, b], [-a + 4, b], [-a, b - 5], [-a, -b + 9]];
    p.dye(o, dye, 1); p.dust(a * 2, b * 2, 3, '#07080c'); p.cut(o, INK, 1.5, 3, true);
    p.cut([[-a + 5, -b + 19], [-a + 7, -b + 14], [a - 7, -b + 14], [a - 5, -b + 19]], INK, 1.2, 2); p.cut([[-a + 6, b - 12], [a - 6, b - 12]], INK, 1.2, 2);
    p.cut([[-3, -b + 1], [-3, -b + 12]], INK, 1.1, 1); p.cut([[3, -b + 1], [3, -b + 12]], INK, 1.1, 1);
    p.cut([[-a - 1, b - 2], [a + 1, b - 2]], INK, 2, 2);
  },
  icecream(g, p, a, b, dye = '#5aa2ff') {
    p.dye(shell(a, b, 3, 5), dye, 1); p.cut(shell(a, b, 3, 5), INK, 1.5, 3, true);
    for (let i = 0; i < 4; i++) p.dye([[-a + 2, -b + 26 + i * 8], [a - 2, -b + 26 + i * 8], [a - 2, -b + 30 + i * 8], [-a + 2, -b + 30 + i * 8]], INK, 0.8, 0, 0);
    p.cut([[-a + 5, -b + 10], [a - 5, -b + 10]], INK, 1.6, 2);
    p.dye([[-7, 2], [7, 2], [0, 20]], '#d9a066', 1, 0, 0); p.cut([[-7, 2], [0, 20], [7, 2]], '#07080c', 1, 2); p.dot(0, -3, 8, '#ffd3dc'); p.ring(0, -3, 8, '#07080c', 1); p.dot(0, -10, 2.6, RED);
  },
  dodgem(g, p, a, b, dye = BLUE) {
    const o = [[-a + 9, -b], [a - 9, -b], [a, -b + 10], [a, b - 10], [a - 9, b], [-a + 9, b], [-a, b - 10], [-a, -b + 10]];
    p.dye(o, '#20242e', 1); p.cut(o, INK, 3.2, 3, true); p.dye(o.map(([x, y]) => [x * 0.7, y * 0.74]), dye, 1, 0, 0); p.cut(o.map(([x, y]) => [x * 0.7, y * 0.74]), INK, 1.1, 2, true);
    p.ring(0, 0, 5, INK, 1.3); p.cut([[0, 4], [0, b + 6]], INK, 1.4, 2); p.dot(0, b + 6, 2, GOLD);
  },
  racer(g, p, a, b, dye = BLUE) {
    const o = [[-4, -b], [4, -b], [8, -b + 18], [a - 2, b - 18], [6, b], [-6, b], [-a + 2, b - 18], [-8, -b + 18]];
    p.dye(o, dye, 1); p.cut(o, INK, 1.5, 3, true);
    for (const [x, y] of [[-a + 1, -b + 13], [a - 1, -b + 13], [-a, b - 12], [a, b - 12]]) p.dye([[x - 3, y - 7], [x + 3, y - 7], [x + 3, y + 7], [x - 3, y + 7]], INK, 0.9, 0, 0);
    p.dot(0, 1, 6.5, INK); p.cut([[-1.5, -2], [0.5, -3], [0.5, 5]], '#07080c', 1.5, 1); p.ring(0, 16, 4.5, INK, 1.4);
  },
  hearse(g, p, a, b, dye = BLUE) {
    const o = [[-a + 5, -b], [a - 5, -b], [a, -b + 8], [a, b - 3], [a - 3, b], [-a + 3, b], [-a, b - 3], [-a, -b + 8]];
    p.dye(o, '#0f1830', 1); p.cut(o, INK, 1.4, 3, true); p.cut([[-a + 5, -b + 22], [a - 5, -b + 22]], dye, 2, 2);
    p.cut([[-6, -8], [6, -8], [9, 0], [5, b - 9], [-5, b - 9], [-9, 0]], dye, 1.6, 3, true); p.cut([[0, -2], [0, 14]], INK, 1.3, 2); p.cut([[-4, 3], [4, 3]], INK, 1.3, 2);
  },
  sign(g, p, a, b, dye = RED) {
    p.dot(0, 0, a, dye); p.ring(0, 0, a - 1, INK, 1.8); p.ring(0, 0, a - 1.5, INK, 0.9);
    p.cut([[-11, 1], [4, 1], [9, -1], [12, -7]], INK, 5.5, 3); for (const x of [-a + 2, a - 2]) { p.cut([[x, -8], [x, 8]], BLUE, 3.4, 2); }
  },
};

// what: a kind, or 'me:<car id>', or 'rival:<car id>'. boil 0..2.
// dye: a pod's colour, or your paint job.
export function sprite(what, dye, boil, wrecked = false, on = null) {
  const wrap = on ? wrapOf(on) : '', key = `${what}|${dye}|${boil}|${wrecked}|${wrap}`;
  let c = cache.get(key);
  if (c) return c;
  const [who, id] = what.split(':'), own = CARS.find((k) => k.id === id);
  const K = own ? { w: own.w || 30, h: own.h || 56 } : KINDS[what], pad = 9;
  c = document.createElement('canvas'); c.width = Math.ceil((K.w + pad * 2) * S); c.height = Math.ceil((K.h + pad * 2) * S);
  c.ww = K.w + pad * 2; c.hh = K.h + pad * 2;
  const g = c.getContext('2d'); g.scale(S, S); g.translate(K.w / 2 + pad, K.h / 2 + pad);
  const p = pen(g, boil * 7 + key.length + (dye ? dye.charCodeAt(2) : 0));
  if (own) MINE[id](g, p, K.w / 2, K.h / 2, dye || undefined);
  else DRAW[what](g, p, K.w / 2, K.h / 2, dye);
  if (wrap) { const list = parts(what); for (const [m, o] of list) if (m === (id === 'sign' ? 'disc' : 'body') || (id === 'hearse' && o === list[4][1])) wrapOn(g, wrap, o.map(([x, y]) => [x * 0.93, y * 0.93]), (q, pts, c) => { p.dye(pts, c, 0.75, 0, 0); }); if (id !== 'hearse' && id !== 'sign') for (const [m, o] of list) if (m === 'window') p.cut(o, INK, 1.1, 1, true); }
  if (who === 'rival') { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.72; g.fillStyle = ORANGE; g.fillRect(-60, -90, 120, 180); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  if (wrecked) { // scribbled out
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.5; g.fillStyle = '#07080c'; g.fillRect(-60, -90, 120, 180); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    const a = K.w / 2, b = K.h / 2, z = []; for (let i = 0; i < 9; i++) z.push([(i % 2 ? 1 : -1) * a * (0.4 + h(boil + i) * 0.7), -b + (i / 8) * b * 2]);
    p.cut(z, INK, 0.9, 1, false, 3);
  }
  cache.set(key, c);
  return c;
}
