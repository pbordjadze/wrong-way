// Big pixels. After Ken Knowlton's BEFLIX (Bell Labs, 1963), the first language for making films by computer: 252 squares
// across, a few levels of tone, and patterns of dots for everything in between. The canvas really is that small, which
// also makes this the lightest look to run.
import { makeKit, parts } from './look-kit.js';
import { trace, box, ell, h, lerp, TAU } from './shapes.js';
import { wrapOn } from './extras.js';
import { W, ROAD_L, ROAD_R, LANE, LANES } from './tune.js';

const PX = 0.6, U = 1 / PX; // 0.6 squares to a unit: 258 across the road
const INK = '#140f1f', PALE = '#fff6d8', RED = '#ff3b4e', BLUE = '#2f7bff', GOLD = '#ffd23a', ORANGE = '#ff8a2a';
const REELS = {
  expressway: { bg: '#e8a04a', deco: '#c8743a', deco2: '#f7cf6c', road: '#5b4a78', road2: '#4c3d69', edge: PALE, dash: '#b9a6d8', word: '#8d79b4', dyes: ['#ff7f6a', '#5fd3b0', '#f4c04e', '#c79bff'] },
  city: { bg: '#1c1440', deco: '#ff4fa0', deco2: '#3de0e8', road: '#332a66', road2: '#2a2158', edge: '#ff4fa0', dash: '#7c6fd0', word: '#5d50ac', dyes: ['#3de0e8', '#ff8ac2', '#ffd66b', '#9dff8a'] },
  tunnel: { bg: '#0b1f22', deco: '#1f5650', deco2: '#58e0a8', road: '#123a3a', road2: '#0f3031', edge: '#58e0a8', dash: '#2f8a78', word: '#1f6a5f', dyes: ['#b8ffd0', '#58e0a8', '#e6f58a', '#7fc8ff'] },
  bridge: { bg: '#2a8fd0', deco: '#1a6fb4', deco2: '#bdf0ff', road: '#dfe3ef', road2: '#cfd5e6', edge: '#ff4d4d', dash: '#8f9bc0', word: '#a9b3d0', dyes: ['#e0574f', '#3f9a6a', '#7a5bd0', '#e09a2a'] },
  suburbs: { bg: '#3f9a5a', deco: '#2a7a4a', deco2: '#ff9ab0', road: '#6a5a86', road2: '#5d4e78', edge: '#ffe6ee', dash: '#b7a4cc', word: '#907fae', dyes: ['#ffb36a', '#8fe0ff', '#ff8ea0', '#d8f07a'] },
  home: { bg: '#ffb86a', deco: '#e07f5a', deco2: '#ffe0a0', road: '#a85f7a', road2: '#98536e', edge: PALE, dash: '#f0b0a8', word: '#d08a90', dyes: ['#7fe0c0', '#ffd66b', '#ff8f7a', '#bda0ff'] },
};
const WORDS = { expressway: ['WRONG WAY', 'TURN AROUND', 'SIR THIS IS A ROAD'], city: ['INSERT DRIVER', 'NEXT YEAR', 'TURN AROUND'], tunnel: ['HANDS OFF THE WHEEL', 'THEY TRUST US'], bridge: ['PLEASE STOP', "THEY'RE LATE", 'ALMOST HOME'], suburbs: ['SLOW DOWN', 'THEY LIVE HERE', 'DO YOU'] };
const MAT = { dark: '#241c36', pale: PALE, window: '#2c3f63', red: RED, blue: BLUE, gold: GOLD, trim: '#8a80a0', skin: '#ffb98a', steel: '#8f97b8', pink: '#ffb0d0' };

// ---- letters: five squares by seven ----
const GLYPH = {}, rows = (s) => s.split(' ').map((r) => parseInt(r, 16));
for (const [ch, s] of Object.entries({ A: 'e 11 11 1f 11 11 11', B: '1e 11 11 1e 11 11 1e', C: 'f 10 10 10 10 10 f', D: '1e 11 11 11 11 11 1e', E: '1f 10 10 1e 10 10 1f', F: '1f 10 10 1e 10 10 10', G: 'f 10 10 13 11 11 f', H: '11 11 11 1f 11 11 11', I: '1f 4 4 4 4 4 1f', J: '7 2 2 2 2 12 c', K: '11 12 14 18 14 12 11', L: '10 10 10 10 10 10 1f', M: '11 1b 15 15 11 11 11', N: '11 19 19 15 13 13 11', O: 'e 11 11 11 11 11 e', P: '1e 11 11 1e 10 10 10', Q: 'e 11 11 11 15 12 d', R: '1e 11 11 1e 14 12 11', S: 'f 10 10 e 1 1 1e', T: '1f 4 4 4 4 4 4', U: '11 11 11 11 11 11 e', V: '11 11 11 11 a a 4', W: '11 11 11 15 15 1b 11', X: '11 11 a 4 a 11 11', Y: '11 11 a 4 4 4 4', Z: '1f 1 2 4 8 10 1f', 0: 'e 11 13 15 19 11 e', 1: '4 c 4 4 4 4 e', 2: 'e 11 1 6 8 10 1f', 3: '1e 1 1 e 1 1 1e', 4: '2 6 a 12 1f 2 2', 5: '1f 10 1e 1 1 11 e', 6: '6 8 10 1e 11 11 e', 7: '1f 1 2 4 8 8 8', 8: 'e 11 11 e 11 11 e', 9: 'e 11 11 f 1 2 c', $: '4 f 14 e 5 1e 4', ',': '0 0 0 0 c 4 8', '.': '0 0 0 0 0 c c', "'": '8 8 10 0 0 0 0', '!': '4 4 4 4 4 0 4', '?': 'e 11 1 2 4 0 4', '-': '0 0 0 e 0 0 0', '+': '0 4 4 1f 4 4 0', ':': '0 c c 0 c c 0', '/': '1 1 2 4 8 10 10', x: '0 0 11 a 4 a 11' })) GLYPH[ch] = rows(s);
const adv = (ch) => (ch === ' ' ? 4 : ",.':".includes(ch) ? 4 : 6), long = (t) => [...t].reduce((a, ch) => a + adv(ch), -1);
function letters(q, t, x, y, u) { q.beginPath(); for (const ch of t) { (GLYPH[ch] || []).forEach((r, j) => { for (let i = 0; i < 5; i++) if (r >> (4 - i) & 1) q.rect(x + (i - (",.':".includes(ch) ? 1 : 0)) * u, y - (7 - j) * u, u * 1.02, u * 1.02); }); x += adv(ch) * u; } q.fill(); }

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const rgb = (c) => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
// every square is on or off
function finish(q, c) { const im = q.getImageData(0, 0, c.width, c.height), d = im.data; for (let i = 3; i < d.length; i += 4) d[i] = d[i] > 118 ? 255 : 0; q.putImageData(im, 0, 0); }
// ...and one of the colours it was drawn with, with a dark line all round
function crisp(q, c, cols, shade) {
  const w = c.width, hh = c.height, im = q.getImageData(0, 0, w, hh), d = im.data, pal = cols.map(rgb), on = new Uint8Array(w * hh); let x0 = w, x1 = 0;
  for (let i = 0; i < w * hh; i++) if (d[i * 4 + 3] > 118) { on[i] = 1; x0 = Math.min(x0, i % w); x1 = Math.max(x1, i % w); let best = 1e9, b = pal[0]; for (const p of pal) { const e = (p[0] - d[i * 4]) ** 2 + (p[1] - d[i * 4 + 1]) ** 2 + (p[2] - d[i * 4 + 2]) ** 2; if (e < best) { best = e; b = p; } } const x = i % w, y = i / w | 0, k = shade * ((x - x0) / (w * 0.6)) > (BAYER[(y % 4) * 4 + x % 4] + 1) / 17 ? 0.72 : 1; d[i * 4] = b[0] * k; d[i * 4 + 1] = b[1] * k; d[i * 4 + 2] = b[2] * k; d[i * 4 + 3] = 255; } else d[i * 4 + 3] = 0;
  const ink = rgb(INK); for (let i = 0; i < w * hh; i++) if (!on[i]) { const x = i % w; if ((x && on[i - 1]) || (x < w - 1 && on[i + 1]) || on[i - w] || on[i + w]) { d[i * 4] = ink[0]; d[i * 4 + 1] = ink[1]; d[i * 4 + 2] = ink[2]; d[i * 4 + 3] = 255; } }
  q.putImageData(im, 0, 0);
}

function bake(q, what, dye, wrecked, K, k) {
  // drawn small on its own sheet, whatever size it's wanted at
  const c = document.createElement('canvas'); c.width = 48; c.height = 108; const o = c.getContext('2d', { willReadFrequently: true }); o.setTransform(PX, 0, 0, PX, 24, 54);
  const body = dye || (what === 'jumpy' ? GOLD : what.startsWith('rival') ? ORANGE : what.startsWith('me') ? BLUE : '#5fd3b0'), used = new Set([INK, body]);
  for (const [m, p, w] of parts(what, K.wear)) { if (m === 'wrap') { wrapOn(o, w, p, (g, pts, col) => { used.add(col); g.fillStyle = col; trace(g, pts); g.fill(); }); continue; } const col = m === 'body' ? body : m === 'disc' ? dye || RED : MAT[m]; used.add(col); o.fillStyle = col; trace(o, p); o.fill(); }
  if (wrecked) { o.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 26; i++) o.fillRect(Math.round((h(i * 3.1 + what.length) - 0.5) * 24) * U, Math.round((h(i * 5.3) - 0.5) * 40) * U, U * (1 + i % 3), U * (1 + i % 2)); o.globalCompositeOperation = 'source-over'; }
  crisp(o, c, [...used].filter((x) => x[0] === '#' && x.length === 7), 0.8);
  if (wrecked) { o.globalCompositeOperation = 'source-atop'; o.fillStyle = 'rgba(30,22,50,.45)'; o.fillRect(-60, -100, 120, 200); }
  q.save(); q.imageSmoothingEnabled = false; q.drawImage(c, -24 * U, -54 * U, 48 * U, 108 * U); q.restore();
}

function tile(q, id, r, { wrap, TH, l, r: right, sides }) {
  const s = (v) => Math.round(v * PX) * U, B = (x, y, w, hh, col) => { q.fillStyle = col; q.fillRect(s(x), s(y), Math.max(U, s(w)), Math.max(U, s(hh))); };
  const dots = (x, y, w, hh, col, f) => { q.fillStyle = col; q.beginPath(); for (let j = 0; j < hh * PX; j++) for (let i = 0; i < w * PX; i++) if (f(i / (w * PX), j / (hh * PX)) > (BAYER[(j % 4) * 4 + i % 4] + 0.5) / 16) q.rect(s(x) + i * U, s(y) + j * U, U, U); q.fill(); };
  q.imageSmoothingEnabled = false; B(l, 0, right - l, TH, r.bg); B(ROAD_L, 0, ROAD_R - ROAD_L, TH, r.road);
  dots(l, 0, right - l, TH, r.deco, (i, j) => 0.1 + 0.1 * Math.sin(j * TAU * 6 + i * 9)); B(ROAD_L, 0, ROAD_R - ROAD_L, TH, r.road);
  // the road's tone comes and goes in broad bands of dots
  dots(ROAD_L, 0, ROAD_R - ROAD_L, TH, r.road2, (i, j) => 0.5 + 0.5 * Math.sin(j * TAU * 4 + (id === 'city' ? i * 6 : Math.abs(i - 0.5) * 5)));
  for (let i = 1; i < LANES; i++) for (let y = 0; y < TH; y += 96) B(ROAD_L + i * LANE - 2, y + 14, 4, 40, r.dash);
  for (const x of [ROAD_L, ROAD_R]) for (let y = 0; y < TH; y += 24) B(x - 4, y, 7, 24, id === 'bridge' || id === 'expressway' ? ((y / 24) % 2 ? r.edge : id === 'bridge' ? '#ffffff' : RED) : r.edge);
  sides(74, (x, side, c, n) => {
    const p = h(n), far = c > 0; x += far ? side * (h(n + 3) * 24 + 8) : side;
    const disc = (cx, cy, R, col) => { for (let j = -R; j <= R; j += U) { const w = Math.sqrt(R * R - j * j); B(cx - w, cy + j, w * 2, U * 1.01, col); } };
    if (id === 'expressway') { if (p < 0.4) { B(x - 3, -20, 7, 40, '#3f8f5a'); B(x - 10, -8, 5, 14, '#3f8f5a'); B(x - 10, 2, 8, 5, '#3f8f5a'); B(x + 5, -14, 5, 14, '#3f8f5a'); B(x + 2, -4, 8, 5, '#3f8f5a'); B(x - 3, -20, 2, 40, '#7fd08a'); } else if (p < 0.6) { disc(x, 4, far ? 14 : 8, r.deco); disc(x - 2, 2, far ? 8 : 4, r.deco2); } }
    else if (id === 'city') { const w = far ? 30 : 12, col = p < 0.5 ? r.deco : r.deco2; B(x - w, -32, w * 2, 62, '#0e0930'); B(x - w, -32, w * 2, 3, col); B(x - w, 27, w * 2, 3, col); for (let i = 0; i < (far ? 9 : 3); i++) if (h(n + i * 7) > 0.35) B(x - w + 5 + (i % (far ? 3 : 1)) * 17, -22 + Math.floor(i / (far ? 3 : 1)) * 16, 9, 7, h(n + i) > 0.6 ? col : GOLD); }
    else if (id === 'tunnel') { B(x - 13, -35, 27, 33, r.deco); B(x - 13, 2, 27, 33, r.deco); if (!far && Math.abs(n) % 2 === 0) { B(x - side * 4 - 4, -5, 9, 9, PALE); B(x - side * 4 - 7, -2, 15, 3, r.deco2); } }
    else if (id === 'bridge') { if (!far) { B(x - 4, -37, 8, 74, RED); B(x - 4, -37, 2, 74, '#ff9a8a'); if (p < 0.4) disc(x, 0, 9, '#c02838'); } else { for (let i = 0; i < 3; i++) { const a = x + (h(n + i) - 0.5) * 50, b = (h(n + i * 5) - 0.5) * 60; B(a, b, 10, 2, r.deco2); B(a + 10, b + 2, 6, 2, r.deco2); } if (p < 0.18) { B(x - 14, 4, 28, 7, '#8a3a2a'); B(x - 9, 11, 18, 3, '#8a3a2a'); for (let i = 0; i < 12; i++) B(x, -20 + i * 2, i * 1.4 + 1, 2, PALE); } } }
    else if (far && p < 0.6) { const c1 = [RED, '#ff9a4a', '#8a5bc0', GOLD][Math.floor(h(n + 8) * 4)]; for (let i = 0; i < 12; i++) B(x - 4 - i * 2, -26 + i * 2, 8 + i * 4, 2.2, c1); B(x - 20, -2, 40, 26, PALE); B(x - 5, 8, 10, 16, '#7a4a3a'); B(x - 16, 4, 8, 8, '#5fc0ff'); B(x + 9, 4, 8, 8, '#5fc0ff'); }
    else { disc(x, 0, far ? 18 : 10, r.deco); disc(x - 2, -2, far ? 11 : 6, id === 'home' ? '#f0a070' : '#5fc070'); if (p > 0.75) for (let i = 0; i < 4; i++) B(x + (h(n + i) - 0.5) * 18, (h(n + i * 3) - 0.5) * 18, 3, 3, r.deco2); }
  });
}

const cone = (K, col, dir) => K.stamp(`cone${col}${dir}`, 80, 300, (q) => { q.fillStyle = col; q.beginPath(); for (let j = 0; j < 180; j++) { const t = j / 180, w = lerp(9, 36, t) * PX, y = dir < 0 ? 90 - j : j - 90; for (let i = Math.round(-w); i <= w; i++) if (0.42 * (1 - t) > (BAYER[(j % 4) * 4 + ((i % 4) + 4) % 4] + 0.5) / 16) q.rect(i * U, y * U, U, U); } q.fill(); });
const lampLight = (K, col) => K.stamp(`lamp${col}`, 130, 130, (q) => { q.fillStyle = col; q.beginPath(); for (let j = -38; j < 38; j++) for (let i = -38; i < 38; i++) if (0.8 * (1 - Math.hypot(i, j) / 38) > (BAYER[((j % 4 + 4) % 4) * 4 + (i % 4 + 4) % 4] + 0.5) / 16) q.rect(i * U, j * U, U, U); q.fill(); });
const round = (g, x, y, R, n, z, k = 1, turn = 0) => { g.beginPath(); for (let i = 0; i < n * k; i++) { const a = turn - 1.57 + (i / n) * TAU; g.rect(Math.round((x + Math.cos(a) * R) * PX) * U - z / 2, Math.round((y + Math.sin(a) * R) * PX) * U - z / 2, z, z); } g.fill(); };
const eyes = { pod: [8.6, 23], jumpy: [6, 13], lorry: [9.5, 58], tanker: [9.5, 50], enforcer: [8.6, 20], cop: [8.6, 23], vip: [8.6, 30] };

const S = {
  px: PX, finish, hides: true, faded: 0.55, soft: 0.5, reels: REELS, words: WORDS, dyes: { jumpy: GOLD }, bake, tile, skid: 'rgba(20,15,31,.4)', barBack: INK,
  piece(q, p, col) { q.fillStyle = col; trace(q, p); q.fill(); },
  colours: { ink: PALE, pale: PALE, blue: '#6aa8ff', red: RED, gold: GOLD, orange: ORANGE, scraps: ['#5fd3b0', GOLD, PALE, '#ff7f6a', '#c79bff'] },
  width: (t, z) => long(t) * z * 0.1, size(z, t) { let n = Math.max(1, Math.round(z * 0.076)); while (n > 1 && long(t) * n * U > W - 48) n--; return n / 0.06; },
  text(K, t, x, y, z, role) { const { g } = K, u = z * 0.1; x = Math.round(x * PX) * U; y = Math.round(y * PX) * U; g.fillStyle = INK; for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [0, 2], [1, 2], [-1, 1]]) letters(g, t, x + i * U, y + j * U, u); g.fillStyle = { ink: PALE, gold: GOLD, blue: '#8fc0ff', orange: '#ffa04d' }[role]; letters(g, t, x, y, u); },
  roadWords(K, t, z) { const { g } = K; g.fillStyle = K.burn > 0.3 ? '#f7a02a' : K.reel.word; letters(g, t, -long(t) * z * 0.05, 0, z * 0.1); },
  back(K) { const { g } = K, y = K.youY, x = K.s.me.x, t = K.calm ? 0 : Math.floor(K.clock * 8) * 0.045; g.globalAlpha = Math.min(1, K.burn); g.fillStyle = '#ffd23a'; g.fillRect(-K.ox - 30, -30, K.vw + 60, K.H + 60); g.fillStyle = '#ff7a3a'; g.beginPath(); for (let i = 0; i < 12; i++) { const a = t + (i / 12) * TAU; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 1500, y + Math.sin(a) * 1500); g.lineTo(x + Math.cos(a + 0.26) * 1500, y + Math.sin(a + 0.26) * 1500); } g.fill(); g.fillStyle = PALE; for (const e of [ROAD_L, ROAD_R]) g.fillRect(e - 4, -30, 7, K.H + 60); g.globalAlpha = 1; },
  under(K, s, c, d) { const { g } = K; g.save(); g.translate(5, 6.7); g.rotate(-d.a); g.globalAlpha = 0.35; K.put(K.flat(c.kind, d.wrecked, INK)); g.restore(); },
  warm(K, r, todo) { todo.push(() => cone(K, PALE, -1), () => cone(K, PALE, 1), () => lampLight(K, RED), () => lampLight(K, BLUE), () => lampLight(K, GOLD)); },
  car(K, s, c, d) {
    const { g } = K, dye = c.kind === 'pod' ? K.reel.dyes[c.seed % 4] : '', f = d.f;
    if (!d.wrecked && !d.down) { if (c.kind === 'cop') K.put(lampLight(K, Math.floor(K.clock * 5 + c.x * 0.02) % 2 ? RED : BLUE)); if (c.kind === 'enforcer') K.put(lampLight(K, RED)); if (c.kind === 'vip') K.put(lampLight(K, GOLD)); }
    K.put(K.body(c.kind, dye, d.wrecked)); if (d.wrecked) return;
    if (d.asleep) { g.globalAlpha = 0.5; K.put(K.flat(c.kind, false, '#8f97b8')); g.globalAlpha = 1; }
    const [ex, ey] = eyes[c.kind], big = c.kind === 'lorry' || c.kind === 'tanker', z = d.asleep ? 2 : c.kind === 'jumpy' ? 5 : 5 + Math.round(f * 2 + (c.state === 'bail' ? 1.4 : 0)) * U; // headlamps that open wide
    g.fillStyle = INK; g.fillRect(-ex - z / 2 - U, ey - (d.asleep ? 1 : z / 2) - U, z + 2 * U, (d.asleep ? 2 : z) + 2 * U); g.fillRect(ex - z / 2 - U, ey - (d.asleep ? 1 : z / 2) - U, z + 2 * U, (d.asleep ? 2 : z) + 2 * U);
    g.fillStyle = c.kind === 'enforcer' ? RED : f > 0.05 || c.state === 'bail' ? '#ffffff' : big ? '#ffb070' : '#fff0a0'; g.fillRect(-ex - z / 2, ey - z / 2, z, d.asleep ? 2 : big ? z * 0.6 : z); g.fillRect(ex - z / 2, ey - z / 2, z, d.asleep ? 2 : big ? z * 0.6 : z);
    if (z > 7) { g.fillStyle = INK; const p = Math.max(-1, Math.min(1, (d.gaze ?? s.me.x - c.x) / 80)) * U; g.fillRect(-ex - U + p, ey - U, 2 * U, 2 * U); g.fillRect(ex - U + p, ey - U, 2 * U, 2 * U); }
    if (c.state === 'bail') { g.fillStyle = GOLD; for (const e of [-1, 1]) { g.fillRect(e * 9 - 2.5, -48, 5, 10); g.fillRect(e * 9 - 2.5, -35, 5, 4); } }
  },
  nerve(K, x, y, f) { const { g } = K, R = lerp(66, 38, f); g.fillStyle = INK; round(g, x, y, R, 28, 4 * U, Math.max(0.2, f)); g.fillStyle = f > 0.6 ? GOLD : PALE; round(g, x, y, R, 28, 2 * U, Math.max(0.2, f)); },
  wheel(K, x, y, part) { const { g } = K, w = 34; y -= 8; g.fillStyle = INK; g.fillRect(x - w / 2 - 3, y - 6, w + 6, 12); if (part < 0) { g.fillStyle = PALE; const n = Math.floor(K.clock * 6) % 4; for (let i = 0; i < 3; i++) if (i !== n) g.fillRect(x - 13 + i * 10, y - 2.5, 5, 5); } else { g.fillStyle = BLUE; g.fillRect(x - w / 2, y - 3, Math.round(w * part * PX) * U, 6); } },
  you(K, s, what, d) {
    const { g } = K; if (d.alive) {
      const L = 210 + d.chain * 80; g.drawImage(cone(K, K.burn > 0.3 ? '#ffffff' : '#fff6d8', -1), -40, -L, 80, L - 20);
      const F = 5 + Math.round(d.chain * 12), n = K.boil; if (d.chain > 0.04) for (let j = 0; j < F; j++) { const w = 1 + Math.round((1 - j / F) * 4 + h(j + n) * 1.6); g.fillStyle = K.burn > 0.3 ? (j < F * 0.4 ? PALE : j < F * 0.7 ? GOLD : RED) : j < F * 0.35 ? PALE : j < F * 0.7 ? '#7fd0ff' : BLUE; g.fillRect(-w * 2 + (h(j * 3 + n) - 0.5) * 3, 27 + j * 4, w * 4, 4.2); }
      if (s.me.inv > 0 && s.burn <= 0) { g.fillStyle = BLUE; round(g, 0, 0, 44, 16, 3 * U, 1, K.clock * 3); }
    }
    g.save(); g.translate(5, 6.7); g.rotate(d.a); g.globalAlpha = 0.35; K.put(K.flat(what, d.dead, INK)); g.restore();
    g.save(); g.rotate(d.a); K.put(K.body(what, s.paint || '', d.dead)); g.restore();
  },
  rival(K, r) { K.put(K.body(`me:${r.car || 'hatch'}`, ORANGE)); },
  bits(K, bits) { const { g } = K; for (const b of bits) { const z = Math.max(1, Math.round(b.r * PX * 1.3 * (1 - b.t / b.life) + 0.5)) * U; g.fillStyle = b.col; g.fillRect(Math.round(b.x * PX) * U, Math.round((K.youY - b.z) * PX) * U, z, z); } },
  litter(K, L, dist) { const { g } = K; for (const b of L) { g.fillStyle = b.col; g.fillRect(b.x, K.youY - (b.d - dist), Math.round(b.r * 0.6) * U, U * 2); } },
  ring(K, x, y, r, k, col) { const { g } = K; g.fillStyle = col; round(g, x, y, r, 24, Math.max(1, Math.round(k * 4)) * U); },
  boom(K, t, seed) { const { g } = K; for (const [col, R, o] of [[INK, 140, 0], [RED, 128, 1], [ORANGE, 100, 2], [GOLD, 70, 3], [PALE, 38, 4]]) { const z = R * Math.min(1, t * 5) * (1 - Math.max(0, t - 0.6) * 2.4); if (z <= 0) continue; g.fillStyle = col; g.beginPath(); for (let j = -8; j <= 8; j++) { const y = j / 8.5, w = Math.sqrt(1 - y * y) * z * (0.8 + h(j + seed + o + Math.floor(t * 8)) * 0.3); g.rect(-w, y * z - z / 17, w * 2, z / 8 + 1); } g.fill(); } },
  police(K, near, beat) { const { g } = K, z = 20, top = K.H * (1 - near * 1.02), n = 1 + Math.round(near * 3); for (const side of [0, 1]) for (const col of [0, 1]) { g.fillStyle = col ? RED : BLUE; g.beginPath(); for (let y = K.H, j = 0; y > top; y -= z, j++) for (let i = 0; i < n; i++) if ((i + j + beat + side) % 2 === col && (i === 0 || h(j * 3 + i + side) < 1.1 - (i / n) * 0.8)) g.rect(side ? W + K.ox - (i + 1) * z : -K.ox + i * z, y - z, z, z); g.fill(); } },
  homeEnd(K, hit, k) { const { g } = K; g.fillStyle = hit ? INK : '#ffb86a'; g.fillRect(-K.ox - 60, -60, K.vw + 120, K.H + 120); if (k < 0.3) return; const y = K.H * 0.34; if (!hit) { for (let i = 0; i < 12; i++) { g.fillStyle = RED; g.fillRect(W / 2 - 14 - i * 7, y - 84 + i * 7, 28 + i * 14, 7.4); } g.fillStyle = PALE; g.fillRect(W / 2 - 70, y, 140, 84); g.fillStyle = '#8a5a3a'; g.fillRect(W / 2 - 14, y + 35, 28, 49); g.fillStyle = '#5fc0ff'; g.fillRect(W / 2 - 56, y + 21, 28, 28); g.fillRect(W / 2 + 28, y + 21, 28, 28); } K.text(hit ? 'ALMOST HOME' : 'HOME', W / 2, y + 130, hit ? 34 : 66, 'ink'); },
};
export const pixelTheme = { '--bg': '#1c1430', '--ink': '#fff6d8', '--dim': '#a99fc8', '--blue': '#2f7bff', '--red': '#ff3b4e', '--gold': '#ffd23a', '--paper': '#fff6d8', '--type': '#1c1430' };
export const makePixel = (canvas) => makeKit(canvas, S);
