// Cut paper. After Fyodor Khitruk's Story of a Crime (Soyuzmultfilm, 1962), flat cut shapes for a flat modern town, and
// Wan Guchan's Pigsy Eats Watermelon (Shanghai, 1958), jointed paper on layers, each with its shadow on the one below.
// Everyone who isn't you is a polite little machine with eyes. That's how you read them: they look at you, they widen,
// they cross. Lorries don't care. The police wear dark glasses until they see you're not stopping.
import { makeKit, parts } from './look-kit.js';
import { trace, ell, box, h, lerp, TAU } from './shapes.js';
import { wrapOn } from './extras.js';
import { W, ROAD_L, ROAD_R, LANE, LANES } from './tune.js';
import { clamp } from './sim.js';

const INK = '#1f1b18', CREAM = '#fff7e2', RED = '#d8322a', BLUE = '#1f62e6', GOLD = '#ffc22e', ORANGE = '#f27a1a';
const REELS = {
  expressway: { bg: '#d9992f', verge: '#dc9d34', deco: '#c07f1f', deco2: '#efbd5c', road: '#eadcb9', road2: '#e4d3aa', edge: CREAM, dash: '#fffaf0', word: '#b8965a', shade: 'rgba(90,60,20,.13)', dyes: ['#2b8186', '#8b9a3a', '#7d5a8c', '#b9684a'] },
  city: { bg: '#8e3b35', verge: '#a34a3e', deco: '#7f2f2c', deco2: '#d58a5c', road: '#e3bda4', road2: '#dbb197', edge: '#f7e4cc', dash: '#fbeede', word: '#ad7458', shade: 'rgba(80,20,30,.15)', dyes: ['#2f6f6d', '#5d7d57', '#8a5270', '#d9a441'] },
  tunnel: { bg: '#10201f', verge: '#142726', deco: '#0c1817', deco2: '#24433f', road: '#38524f', road2: '#324a47', edge: '#e6c65a', dash: '#a9c0b4', word: '#6f938e', shade: 'rgba(0,0,0,.2)', dyes: ['#8fc0ab', '#d8c48c', '#a8b0cf', '#d79a86'] },
  bridge: { bg: '#1d6d94', verge: '#1f7299', deco: '#175b7e', deco2: '#7fc4d6', road: '#dfe6de', road2: '#d5ddd5', edge: '#d8322a', dash: '#ffffff', word: '#93aaa4', shade: 'rgba(20,50,70,.14)', dyes: ['#d07b52', '#6d7f3f', '#7a5b93', '#357f79'] },
  suburbs: { bg: '#4b7a52', verge: '#4f8056', deco: '#3d6845', deco2: '#e58f6b', road: '#d3b7c4', road2: '#caabba', edge: '#fff0e4', dash: '#fff4ec', word: '#96708a', shade: 'rgba(60,20,70,.17)', dyes: ['#3f7f78', '#a35c5c', '#7f8a45', '#8a6a4b'] },
  home: { bg: '#e6a13f', verge: '#7d9a4c', deco: '#688740', deco2: '#f0c66a', road: '#f3d9a2', road2: '#edcf92', edge: CREAM, dash: '#fffaf0', word: '#c0954a', shade: 'rgba(120,60,10,.15)', dyes: ['#8b9a3a', '#2b8186', '#b9684a', '#7d5a8c'] },
};
const WORDS = { expressway: ['WRONG WAY', 'TURN AROUND', 'SIR THIS IS A ROAD'], city: ['FULLY DRIVERLESS', 'NEXT YEAR', 'TURN AROUND'], tunnel: ['HANDS OFF THE WHEEL', 'THEY TRUST US'], bridge: ['PLEASE STOP', "THEY'RE LATE", 'ALMOST HOME'], suburbs: ['SLOW DOWN', 'THEY LIVE HERE', 'DO YOU'] };
const MAT = { dark: '#2a2623', pale: '#fbf0d6', window: '#26333d', red: RED, blue: BLUE, gold: GOLD, trim: '#8d8272', skin: '#f0b48a', steel: '#7f8c93', pink: '#f7b9c4' };

const fibre = (q, n, x, y, w, hh, seed, a = 0.1) => { // the paper itself: short hairs, light and dark
  q.lineWidth = 0.6; for (const col of [`rgba(255,255,255,${a * 1.7})`, `rgba(60,40,20,${a})`]) { q.strokeStyle = col; q.beginPath(); for (let i = 0; i < n; i++) { const k = seed + i * 1.7 + col.length * 9, px = x + h(k) * w, py = y + h(k + 0.3) * hh, t = h(k + 0.6) * TAU, l = 2 + h(k + 0.9) * 5; q.moveTo(px, py); q.lineTo(px + Math.cos(t) * l, py + Math.sin(t) * l); } q.stroke(); }
};
// one cut piece laid down: its shadow, its colour, the pale edge where the scissors went
function lay(q, pts, col, k, lift = 1.6, rim = 0.35) {
  q.save(); q.shadowColor = 'rgba(30,15,10,.42)'; q.shadowOffsetX = lift * k; q.shadowOffsetY = lift * 1.25 * k; q.shadowBlur = lift * 0.9 * k; q.fillStyle = col; trace(q, pts); q.fill(); q.restore();
  if (rim) { q.strokeStyle = `rgba(255,255,255,${rim})`; q.lineWidth = 0.8; trace(q, pts); q.stroke(); }
}
const wob = (pts, n, seed) => pts.map(([x, y], i) => [x + (h(seed + i) - 0.5) * n, y + (h(seed + i + 0.5) - 0.5) * n]);

function bake(q, what, dye, wrecked, K, k) {
  const list = parts(what, K.wear), body = dye || (what === 'jumpy' ? '#f6cf52' : what.startsWith('me') ? BLUE : '#2b8186'), me = what.startsWith('me') || what.startsWith('rival');
  if (me) for (const [m, p] of list.filter(([n]) => n !== 'skin' && n !== 'wrap')) { q.strokeStyle = CREAM; q.lineWidth = 4.4; q.lineJoin = 'round'; trace(q, p); q.stroke(); } // you're cut out with a border, like something pasted on after
  list.forEach(([m, p, w], i) => m === 'wrap' ? wrapOn(q, w, p, (g, pts, col) => lay(g, pts, col, k, 0.6, 0.25)) : lay(q, wob(p, 0.7, i * 9 + what.length), m === 'body' ? body : m === 'disc' ? dye || RED : MAT[m], k, m === 'trim' ? 0.4 : i < 5 ? 1.1 : 1.5, m === 'dark' || m === 'window' ? 0.12 : 0.4));
  q.save(); q.globalCompositeOperation = 'source-atop'; fibre(q, 46, -30, -76, 60, 152, what.length * 3, 0.13); q.restore();
  if (wrecked) { // crumpled: folds, a torn corner
    q.save(); q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(70,52,44,.34)'; q.fillRect(-60, -90, 120, 180);
    for (let i = 0; i < 9; i++) { const x = (h(i * 3.1 + what.length) - 0.5) * 44, y = (h(i * 5.3) - 0.5) * 100, a = h(i * 7.7) * TAU, l = 14 + h(i) * 16, x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; q.fillStyle = i % 2 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.22)'; trace(q, [[x, y], [x2, y2], [x2 + Math.cos(a + 2) * l * 0.7, y2 + Math.sin(a + 2) * l * 0.7]]); q.fill(); }
    q.globalCompositeOperation = 'destination-out'; const s = what.length % 2 ? 1 : -1; trace(q, [[s * 40, 40], [s * 40, 12], [s * 13, 18], [s * 17, 25], [s * 9, 29], [s * 12, 40]]); q.fill(); q.restore();
  }
}

// ---- the road and what's beside it, one long sheet per place ----
function tile(q, id, r, { K, wrap, TH, k, l, r: right, sides }) {
  const wide = right - l;
  q.fillStyle = r.verge; q.fillRect(l, 0, wide, TH); fibre(q, wide * 2.2, l, 0, wide, TH, 5, 0.09);
  // the ground's own pattern: scales of sand, roof tiles, waves, tufts
  q.lineCap = 'round';
  for (let i = 0; i < wide * TH / 1500; i++) {
    const x = l + h(i * 1.9) * wide, y = h(i * 2.7) * TH; if (x > ROAD_L + 10 && x < ROAD_R - 10) continue;
    if (id === 'bridge') { q.strokeStyle = r.deco2; q.globalAlpha = 0.55; q.lineWidth = 1.8; q.beginPath(); q.arc(x - 5, y, 5, 0.3, 2.8); q.arc(x + 5, y, 5, 0.3, 2.8); q.stroke(); q.globalAlpha = 1; }
    else if (id !== 'tunnel' && id !== 'city') { q.fillStyle = r.deco; q.beginPath(); q.arc(x, y, 5 + h(i) * 4, Math.PI, TAU); q.arc(x + 1, y + 1.5, 4 + h(i) * 3, TAU, Math.PI, true); q.fill(); }
  }
  // the road: long sheets pasted end to end, each a shade off the last
  const n = 6, L = TH / n;
  for (let i = -1; i <= n; i++) { const j = ((i % n) + n) % n, y = i * L; lay(q, [[ROAD_L - 3 + h(j) * 3, y], [ROAD_R + 2 + h(j + 5) * 3, y + (h(j + 9) - 0.5) * 9], [ROAD_R + 1 + h(j + 3) * 3, y + L + 6], [ROAD_L - 2 + h(j + 2) * 3, y + L + 6]], j % 2 ? r.road : r.road2, k, 2.6, 0.5); }
  q.save(); q.beginPath(); q.rect(ROAD_L, 0, ROAD_R - ROAD_L, TH); q.clip(); fibre(q, 2200, ROAD_L, 0, ROAD_R - ROAD_L, TH, 77, 0.085);
  // shadows falling across it, of things you never see
  q.fillStyle = r.shade;
  if (id === 'city') for (let i = 0; i < 6; i++) wrap(i * 256 + 40, 330, () => { q.beginPath(); q.moveTo(ROAD_L, 0); const w = 150 + h(i) * 190, t = 90 + h(i + 4) * 90; q.lineTo(ROAD_L + w, -60); q.lineTo(ROAD_L + w, t - 60); q.lineTo(ROAD_L, t); q.fill(); if (h(i + 2) > 0.4) q.fillRect(ROAD_L + w - 70, -100, 30, 44); });
  else if (id === 'bridge') { q.lineWidth = 6; q.strokeStyle = r.shade; for (let i = 0; i < 4; i++) wrap(i * 384, 500, () => { q.beginPath(); for (let j = 0; j < 5; j++) { q.moveTo(ROAD_L - 10, j * 62); q.lineTo(ROAD_R + 10, 190 + j * 20); } q.stroke(); q.fillRect(ROAD_L, 300, 400, 26); }); }
  else if (id === 'tunnel') for (let i = 0; i < 8; i++) wrap(i * 192 + 60, 130, () => { for (const x of [ROAD_L, ROAD_R]) for (const z of [120, 84, 48]) { q.fillStyle = 'rgba(255,222,130,.10)'; q.beginPath(); q.ellipse(x, 0, z, z * 0.72, 0, 0, TAU); q.fill(); } });
  else for (let i = 0; i < 7; i++) wrap(h(i * 3 + id.length) * 200 + i * 219, 150, () => { const side = i % 2, cx = side ? ROAD_R - h(i) * 60 : ROAD_L + h(i) * 60; q.beginPath(); q.ellipse(cx, 0, 52, 44, 0, 0, TAU); for (let j = 0; j < 9; j++) { const a = (j / 9) * TAU, d = 58 + h(i + j) * 22; q.moveTo(cx + Math.cos(a) * d * 0.6 + 34, Math.sin(a) * d * 0.5); q.ellipse(cx + Math.cos(a) * d * 0.6, Math.sin(a) * d * 0.5, 34, 28, 0, 0, TAU); } q.rect(side ? cx : ROAD_L - 40, -7, side ? 120 : cx, 14); q.fill('nonzero'); });
  q.restore();
  // lane dashes and edges
  for (let i = 1; i < LANES; i++) for (let y = 0; y < TH; y += 96) lay(q, wob(box(ROAD_L + i * LANE - 2, y + 14 + (i % 2) * 8, 4, 42), 1.4, i * 31 + y), r.dash, k, 0.5, 0);
  for (const x of [ROAD_L, ROAD_R]) for (let y = 0; y < TH; y += 48) { if (id === 'bridge' || id === 'city') lay(q, box(x - 3.5, y, 7, 25), y % 96 ? r.edge : CREAM, k, 1.2, 0.3); lay(q, box(x - 3.5, y + (id === 'bridge' || id === 'city' ? 24 : 0), 7, id === 'bridge' || id === 'city' ? 25 : 49), id === 'bridge' ? CREAM : r.edge, k, 1.2, 0); }
  // beside it
  sides(74, (x, side, c, n) => {
    const p = h(n), col = (a, b = a + 1) => [r.deco, r.deco2, '#efe2c4', '#c9573f'][Math.floor(h(n + a) * 4)] || r.deco, far = c > 0; x += far ? side * (h(n + 3) * 26 + 8) : side * 1;
    if (id === 'expressway') { if (p < 0.5) { const R = far ? 26 : 12; lay(q, wob(ell(x, 0, R, R * 0.92, 11), 5, n), ['#6f8f45', '#879f4b', '#55793f'][Math.floor(p * 6)], k, 4); lay(q, wob(ell(x - 2, -2, R * 0.55, R * 0.5, 9), 4, n + 1), 'rgba(255,240,180,.35)', k, 0, 0); } else if (p < 0.62) { lay(q, box(x - 2, -10, 4, 22), '#6b4a2f', k, 1); lay(q, box(x - 10, -16, 20, 12), CREAM, k, 2); } }
    else if (id === 'city') { const w = far ? 33 : 13; lay(q, box(x - w, -34, w * 2, 66), col(1), k, 5); for (let i = 0; i < (far ? 6 : 2); i++) { q.fillStyle = h(n + i * 7) > 0.4 ? '#ffd46b' : 'rgba(30,20,30,.5)'; q.fillRect(x - w + 5 + (i % (far ? 3 : 1)) * 20, -24 + Math.floor(i / (far ? 3 : 1)) * 27, far ? 11 : 9, 14); } }
    else if (id === 'tunnel') { lay(q, box(x - 14, -36, 29, 34), r.deco2, k, 2, 0.12); lay(q, box(x - 14, 1, 29, 34), '#1c3532', k, 2, 0.12); if (!far && Math.abs(n) % 2 === 0) lay(q, ell(x - side * 4, 0, 5.5), '#ffe08a', k, 2); }
    else if (id === 'bridge') { if (!far) { lay(q, box(x - 4, -37, 8, 74), RED, k, 5); if (p < 0.4) lay(q, box(x - 9, -9, 18, 18), '#b3261f', k, 5); } else if (p < 0.22) { const s = p < 0.11 ? 1 : -1; lay(q, [[x - 16, 6], [x + 16, 6], [x + 9, 16], [x - 11, 16]], '#8c3a2b', k, 3); lay(q, [[x, 3], [x, -26], [x + s * 15, 1]], CREAM, k, 3); } }
    else { // home: little roofs from above, trees like cut circles
      if (far && p < 0.62) { const c1 = ['#c9573f', '#e0854f', '#8d5a78', '#d9a441'][Math.floor(h(n + 8) * 4)]; lay(q, box(x - 25, -26, 50, 52), c1, k, 6); q.fillStyle = 'rgba(0,0,0,.16)'; q.fillRect(x, -26, 25, 52); lay(q, box(x + 9, -16, 8, 9), CREAM, k, 4); } else { const R = far ? 23 : 12; lay(q, wob(ell(x, 0, R, R, 10), 5, n), p > 0.8 ? '#e9a13f' : r.deco, k, 4); lay(q, wob(ell(x - 2, -3, R * 0.5, R * 0.5, 8), 3, n + 2), 'rgba(255,255,255,.2)', k, 0, 0); }
    }
  });
}

// ---- who's driving ----
function face(g, K, c, f, d) {
  const enf = c.kind === 'enforcer', big = c.kind === 'lorry' || c.kind === 'tanker', w = c.kind === 'jumpy' ? 6 : big ? 9.5 : 8.6, y = { pod: 23, jumpy: 13, lorry: 58, tanker: 50, enforcer: 20, cop: 23, vip: 30 }[c.kind];
  const gaze = d.gaze ?? K.s.me.x - c.x, px = clamp(gaze / 90, -1, 1);
  if (d.wrecked) { g.strokeStyle = CREAM; g.lineCap = 'round'; for (const [lw, col] of [[5.4, CREAM], [2.4, INK]]) { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); for (const s of [-1, 1]) { g.moveTo(s * w - 3.4, y - 3.4); g.lineTo(s * w + 3.4, y + 3.4); g.moveTo(s * w + 3.4, y - 3.4); g.lineTo(s * w - 3.4, y + 3.4); } g.stroke(); } return; }
  if (d.asleep) { g.strokeStyle = CREAM; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); for (const s of [-1, 1]) { g.moveTo(s * w - 4.4, y); g.quadraticCurveTo(s * w, y + 4, s * w + 4.4, y); } g.stroke(); return; }
  if (c.kind === 'cop' && f < 0.12) { g.fillStyle = INK; g.beginPath(); g.roundRect(-w - 7, y - 4.6, 13, 9, 3); g.roundRect(w - 6, y - 4.6, 13, 9, 3); g.rect(-3, y - 3.4, 6, 2.4); g.fill(); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(-w - 4, y - 2.6, 3, 1.8); g.fillRect(w - 3, y - 2.6, 3, 1.8); return; }
  const bail = c.state === 'bail', R = Math.min(w - 0.2, (c.kind === 'jumpy' ? 5.2 : 5.9) + f * 3.1 + (bail ? 3 : 0)), pr = big ? 2.9 : enf ? 2.2 : bail ? 1.5 : 3 - f * 1.2;
  g.fillStyle = 'rgba(30,15,10,.3)'; g.beginPath(); g.arc(-w + 1, y + 1.6, R, 0, TAU); g.arc(w + 1, y + 1.6, R, 0, TAU); g.fill();
  g.fillStyle = enf ? '#ffd9c9' : '#fffdf6'; g.beginPath(); g.arc(-w, y, R, 0, TAU); g.arc(w, y, R, 0, TAU); g.fill();
  g.fillStyle = enf ? RED : INK; g.beginPath(); g.arc(-w + px * (R - pr - 0.8), y + 1.4, pr, 0, TAU); g.arc(w + px * (R - pr - 0.8), y + 1.4, pr, 0, TAU); g.fill();
  if (big) { g.fillStyle = '#5f6b72'; g.beginPath(); g.arc(-w, y, R + 0.6, Math.PI - 0.12, TAU + 0.12); g.arc(w, y, R + 0.6, Math.PI - 0.12, TAU + 0.12); g.fill(); } // half shut: it isn't going to move
  if (enf) { g.fillStyle = '#2a2623'; trace(g, [[-w - 8, y - 9], [-w + 8, y - 2.5], [-w + 8, y - 9]]); g.fill(); trace(g, [[w + 8, y - 9], [w - 8, y - 2.5], [w - 8, y - 9]]); g.fill(); }
}

const S = {
  hides: true, piece: (q, p, col, k) => lay(q, p, col, k, 1.3, 0.4), soft: 0.4,
  reels: REELS, words: WORDS, dyes: { jumpy: '#f6cf52' }, bake, tile, skid: 'rgba(40,28,24,.42)', barBack: 'rgba(31,27,24,.82)',
  colours: { ink: INK, pale: CREAM, blue: '#3f86ff', red: RED, gold: GOLD, orange: ORANGE, scraps: ['#2b8186', '#8b9a3a', CREAM, '#b9684a', '#7d5a8c'] },
  back(K) { // a long chain: the sun comes out from under you
    const { g } = K, y = K.youY; g.save(); g.globalAlpha = Math.min(1, K.burn); g.fillStyle = '#ffcf3f'; g.fillRect(-K.ox - 30, -30, K.vw + 60, K.H + 60); g.fillStyle = '#ff8f2b'; g.beginPath(); const t = K.calm ? 0 : K.clock * 0.35, x = K.s.me.x;
    for (let i = 0; i < 14; i++) { const a = t + (i / 14) * TAU; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 1500, y + Math.sin(a) * 1500); g.lineTo(x + Math.cos(a + 0.224) * 1500, y + Math.sin(a + 0.224) * 1500); } g.fill();
    g.fillStyle = CREAM; for (const e of [ROAD_L, ROAD_R]) g.fillRect(e - 3.5, -30, 7, K.H + 60); g.restore();
  },
  under(K, s, c, d) { const { g } = K; g.save(); g.translate(4, 5.5); g.rotate(-d.a); g.globalAlpha = 0.24; K.put(K.flat(c.kind, d.wrecked, '#2a1408')); g.restore(); },
  car(K, s, c, d) {
    const { g } = K; K.s = s; const dye = c.kind === 'pod' ? K.reel.dyes[c.seed % 4] : '';
    if (c.kind === 'cop' && !d.wrecked) { const on = Math.floor(K.clock * 5 + c.x * 0.02) % 2; g.fillStyle = on ? 'rgba(216,50,42,.32)' : 'rgba(31,98,230,.32)'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, R = i % 2 ? 34 : 48; g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } g.fill(); }
    if (c.kind === 'enforcer' && !d.wrecked) { g.fillStyle = 'rgba(216,50,42,.30)'; g.beginPath(); const t = K.clock * 1.5; for (let i = 0; i < 24; i++) { const a = t + (i / 24) * TAU, R = i % 2 ? 38 : 52; g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } g.fill(); }
    if (c.kind === 'vip' && !d.wrecked) { g.fillStyle = 'rgba(255,194,46,.55)'; g.beginPath(); const t = K.clock * 0.8; for (let i = 0; i < 20; i++) { const a = t + (i / 20) * TAU, R = i % 2 ? 42 : 62; g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } g.fill(); }
    if (d.f > 0 || c.state === 'bail') { // sweat
      g.fillStyle = '#7fd0ee'; for (const sd of [-1, 1]) for (let i = 0; i < 2; i++) { const t = (K.clock * 3 + i * 0.5 + (sd > 0 ? 0.25 : 0)) % 1; g.globalAlpha = Math.min(1, d.f * 2 + 0.2) * (1 - t); g.beginPath(); g.ellipse(sd * (20 + t * 14), 14 - t * 24, 2, 3.4, sd * 0.7, 0, TAU); g.fill(); } g.globalAlpha = 1;
    }
    K.put(K.body(c.kind, dye, d.wrecked)); if (d.asleep) { g.globalAlpha = 0.42; K.put(K.flat(c.kind, false, '#6f7f8c')); g.globalAlpha = 1; }
    face(g, K, c, d.f, d);
    if (c.state === 'bail') { g.fillStyle = CREAM; g.beginPath(); for (const e of [-1, 1]) { g.moveTo(e * 9 - 3, -34); g.lineTo(e * 9 + 3, -34); g.lineTo(e * 9, -46); } g.fill(); }
  },
  nerve(K, x, y, f) { const { g } = K, R = lerp(66, 37, f); for (const [col, w] of [[INK, 10], [f > 0.6 ? GOLD : CREAM, 5.4]]) { g.strokeStyle = col; g.lineWidth = w * (0.7 + f * 0.3); g.globalAlpha = Math.min(1, 0.6 + f); g.beginPath(); g.arc(x, y, R, -1.57, -1.57 + TAU * Math.max(0.2, f)); g.stroke(); } g.globalAlpha = 1; },
  wheel(K, x, y, part) { const { g } = K; y -= 8; g.fillStyle = 'rgba(30,15,10,.3)'; g.beginPath(); g.arc(x + 1.5, y + 2, 12.5, 0, TAU); g.fill(); g.fillStyle = CREAM; g.beginPath(); g.arc(x, y, 12.5, 0, TAU); g.fill(); g.fillStyle = part < 0 ? '#8fb8d8' : BLUE; g.beginPath(); g.moveTo(x, y); const a = part < 0 ? K.clock * 8 : -1.57; g.arc(x, y, 9.4, a, a + (part < 0 ? 1.6 : TAU * part)); g.fill(); },
  you(K, s, what, d) {
    const { g } = K, gold = K.burn > 0.3; K.s = s;
    if (d.alive) { // headlights: two sheets of tissue, and torn-paper flames that grow with the chain
      const dir = d.him ? 1 : 1, L = 200 + d.chain * 90; g.fillStyle = gold ? 'rgba(255,255,255,.34)' : K.id === 'tunnel' ? 'rgba(255,240,170,.24)' : 'rgba(255,255,255,.30)'; for (const e of [0, 14]) { g.beginPath(); g.moveTo(-9 + e * 0.2, -22); g.lineTo(9 - e * 0.2, -22); g.lineTo(34 - e, -L + e * 5); g.lineTo(-34 + e, -L + e * 5); g.fill(); }
      const F = 16 + d.chain * 62, st = K.boil; if (d.chain > 0.04) for (const [col, z, w] of [[gold ? RED : '#9fc6ff', 1, 13], [gold ? ORANGE : BLUE, 0.72, 9], [gold ? GOLD : CREAM, 0.42, 5]]) { g.fillStyle = col; g.beginPath(); g.moveTo(-w, 22); for (let i = 0; i <= 6; i++) g.lineTo(-w + (i / 6) * w * 2, 24 + (i % 2 ? F * z * (0.7 + h(i + st) * 0.4) : F * z * 0.3)); g.lineTo(w, 22); g.fill(); }
      if (s.me.inv > 0 && s.burn <= 0) { g.strokeStyle = BLUE; g.lineWidth = 4; g.setLineDash([9, 6]); g.beginPath(); g.arc(0, 0, 44, 0, TAU); g.stroke(); g.setLineDash([]); }
    }
    g.save(); g.translate(4, 6); g.rotate(d.a); g.globalAlpha = 0.28; K.put(K.flat(what, d.dead, '#2a1408')); g.restore();
    g.save(); g.rotate(d.a); K.put(K.body(what, s.paint || '', d.dead)); g.restore();
  },
  rival(K, r) { K.put(K.body(`me:${r.car || 'hatch'}`, ORANGE)); },
  bits(K, bits) { const { g } = K; for (const b of bits) { const k = 1 - b.t / b.life, c = Math.cos(b.a) * b.r, s = Math.sin(b.a) * b.r, y = K.youY - b.z; g.globalAlpha = Math.min(1, k * 3); g.fillStyle = b.col; g.beginPath(); g.moveTo(b.x + c * 1.5, y + s * 1.5); g.lineTo(b.x - s, y + c); g.lineTo(b.x - c * 1.5, y - s * 1.5); g.lineTo(b.x + s * 0.7, y - c * 0.7); g.fill(); } },
  litter(K, L, dist) { const { g } = K; for (const b of L) { const y = K.youY - (b.d - dist), c = Math.cos(b.a) * b.r, s = Math.sin(b.a) * b.r; g.fillStyle = 'rgba(30,15,10,.25)'; g.fillRect(b.x - 2, y, 5, 4); g.fillStyle = b.col; g.beginPath(); g.moveTo(b.x + c, y + s); g.lineTo(b.x - s, y + c); g.lineTo(b.x - c, y - s); g.fill(); } },
  ring(K, x, y, r, k, col) { const { g } = K; g.globalAlpha = Math.min(1, k * 1.6); g.strokeStyle = col; g.lineWidth = 7 * k + 1; g.setLineDash([r * 0.22, r * 0.14]); g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.setLineDash([]); },
  boom(K, t, seed) { const { g } = K, z = Math.min(1, t * 5) * (1 - Math.max(0, t - 0.65) * 2.6); for (const [col, R, o] of [[INK, 150, 5], [RED, 142, 0], [ORANGE, 112, 0], [GOLD, 78, 0], [CREAM, 44, 0]]) { g.fillStyle = col; g.globalAlpha = o ? 0.3 : 1; g.beginPath(); for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + seed + t * 0.3, d = R * z * (i % 2 ? 0.66 : 0.9 + h(i + seed) * 0.25); g.lineTo(Math.cos(a) * d + o, Math.sin(a) * d + o); } g.fill(); } g.globalAlpha = 1; },
  text(K, t, x, y, z, role) { const { g } = K, c = { ink: CREAM, gold: GOLD, blue: '#8fc0ff', orange: '#ffa04d' }[role]; g.strokeStyle = INK; g.lineWidth = z * 0.3; g.strokeText(t, x + z * 0.035, y + z * 0.05); g.fillStyle = c; g.fillText(t, x, y); },
  roadWords(K, t, z) { const { g } = K; g.fillStyle = K.reel.word; g.globalAlpha = K.burn > 0.3 ? 0.2 : 0.95; g.fillText(t, 0, 0); g.globalAlpha = 1; },
  police(K, near, beat) { // bunting nobody wanted: red and blue triangles climbing both edges
    const { g } = K, top = K.H * (1 - near * 1.02), w = 20 + near * 34, step = 46, o = (K.s?.dist ?? 0) % (step * 2);
    for (const side of [0, 1]) for (let y = K.H + step * 2, i = 0; y > top; y -= step, i++) { const yy = y, x = side ? W + K.ox : -K.ox, dir = side ? -1 : 1, on = (i + beat + side) % 2, ww = w * Math.min(1, (yy - top) / 160 + 0.25); g.fillStyle = 'rgba(30,15,10,.26)'; trace(g, [[x, yy - step + 4], [x + dir * ww + 4, yy - step / 2 + 5], [x, yy + 4]]); g.fill(); g.fillStyle = on ? RED : BLUE; trace(g, [[x - dir * 3, yy - step], [x + dir * ww, yy - step / 2], [x - dir * 3, yy]]); g.fill(); }
  },
  homeEnd(K, hit, k) { const { g } = K; g.fillStyle = hit ? '#2a1a1a' : '#ffd98a'; g.fillRect(-K.ox - 60, -60, K.vw + 120, K.H + 120); if (k < 0.3) return; g.globalAlpha = (k - 0.3) / 0.7; const y = K.H * 0.34;
    if (!hit) { g.fillStyle = '#c9573f'; trace(g, [[W / 2 - 92, y], [W / 2, y - 78], [W / 2 + 92, y]]); g.fill(); g.fillStyle = CREAM; g.fillRect(W / 2 - 70, y, 140, 88); g.fillStyle = GOLD; g.fillRect(W / 2 - 14, y + 34, 28, 54); g.fillStyle = '#2b8186'; g.fillRect(W / 2 - 54, y + 22, 26, 26); g.fillRect(W / 2 + 28, y + 22, 26, 26); }
    g.fillStyle = hit ? CREAM : INK; g.font = K.font(hit ? 46 : 76); g.textAlign = 'center'; g.fillText(hit ? 'ALMOST HOME' : 'HOME', W / 2, y + 180); },
};
export const paperTheme = { '--bg': '#2b2420', '--ink': '#fff7e2', '--dim': '#c9b99a', '--blue': '#2a6cf0', '--red': '#d8322a', '--gold': '#ffc22e', '--paper': '#fbf0d6', '--type': '#1f1b18' };
export const makePaper = (canvas) => makeKit(canvas, S);
