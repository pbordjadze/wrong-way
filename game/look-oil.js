// Wet oil paint. After Georges Schwizgebel, who paints his films on cels in "large touches of vivid colours", with the
// hairs of the brush left showing and nothing outlined. Every car is a handful of strokes, painted twice, and the two
// take turns so the paint never quite settles. The strokes are laid once; the road is one long canvas.
import { makeKit, parts, size } from './look-kit.js';
import { trace, ell, box, h, lerp, TAU } from './shapes.js';
import { wrapOn } from './extras.js';
import { W, ROAD_L, ROAD_R, LANE, LANES } from './tune.js';

const INK = '#1c1626', PALE = '#fff1d0', RED = '#e3271f', BLUE = '#1b4fe8', GOLD = '#ffc21a', ORANGE = '#ff7a14';
const REELS = {
  expressway: { bg: '#e0862a', a: ['#f0a63a', '#d96f22', '#f6c258'], road: '#34507a', b: ['#3d5f8c', '#2c4468', '#48709a'], edge: PALE, dash: '#f2d9a0', word: '#7fa0c0', shade: '#22365a', dyes: ['#f2703a', '#2fae9a', '#f3b72e', '#c34a7a'] },
  city: { bg: '#5a1f4a', a: ['#8a2a5a', '#3f1a4a', '#d9483f'], road: '#3b2a5e', b: ['#49356f', '#2f2150', '#5a3f80'], edge: '#ffb04a', dash: '#d08a9a', word: '#8468a8', shade: '#241a42', dyes: ['#ff8a3a', '#35b0b0', '#f04f6a', '#f5c63c'] },
  tunnel: { bg: '#0c2a30', a: ['#12404a', '#081c22', '#1c5a58'], road: '#1f4a4c', b: ['#27585a', '#183c40', '#30696a'], edge: '#ffd050', dash: '#8fc0a0', word: '#4a8a86', shade: '#10292e', dyes: ['#f0a050', '#7fd6b0', '#e8705a', '#c8b0f0'] },
  bridge: { bg: '#1668a8', a: ['#2384c0', '#0f4f8a', '#5fb8d8'], road: '#c9d3d6', b: ['#d9e0dc', '#b4c4cc', '#e6e6d8'], edge: '#e3271f', dash: '#7f98a8', word: '#93a9b4', shade: '#93a8b8', dyes: ['#d8482a', '#1f8a6a', '#7a3f9a', '#e08a1a'] },
  suburbs: { bg: '#2f7a3f', a: ['#4a9a48', '#1f5f38', '#8abf4a'], road: '#8a6f94', b: ['#9a7fa2', '#775c84', '#ab90ae'], edge: '#fff1d0', dash: '#f0d6d0', word: '#c0a8c4', shade: '#5f4a72', dyes: ['#f08a3a', '#2f9ab0', '#e0485a', '#f0d04a'] },
  home: { bg: '#e8a02a', a: ['#f6c14a', '#d07f22', '#7a9a3a'], road: '#c86a4a', b: ['#d87c56', '#b4583e', '#e4925f'], edge: PALE, dash: '#ffd8a0', word: '#eba880', shade: '#9a4636', dyes: ['#2fae9a', '#f3b72e', '#3f7ac0', '#c34a7a'] },
};
const WORDS = { expressway: ['WRONG WAY', 'TURN AROUND', 'SIR THIS IS A ROAD'], city: ['FULLY DRIVERLESS', 'NEXT YEAR', 'TURN AROUND'], tunnel: ['HANDS OFF THE WHEEL', 'THEY TRUST US'], bridge: ['PLEASE STOP', "THEY'RE LATE", 'ALMOST HOME'], suburbs: ['SLOW DOWN', 'THEY LIVE HERE', 'DO YOU'] };
const MAT = { dark: '#1f1a2c', pale: '#fff1d0', window: '#22345a', red: RED, blue: BLUE, gold: GOLD, trim: '#6a5a6a', skin: '#ffae7a', steel: '#6f86a0', pink: '#ff9ab0' };

const rgb = (c) => { const n = parseInt(c.slice(1), 16); return c.length === 4 ? [17 * (n >> 8), 17 * (n >> 4 & 15), 17 * (n & 15)] : [n >> 16, n >> 8 & 255, n & 255]; };
const tone = (c, k) => { const v = rgb(c).map((u) => Math.round(k > 0 ? lerp(u, 255, k) : u * (1 + k))); return `rgb(${v})`; };
// one touch of a loaded brush: hairs side by side, each a shade off the next, lifting off at their own time
function touch(q, x1, y1, x2, y2, w, col, seed, vary = 0.2, bow = 0) {
  const n = Math.max(3, Math.round(w / 1.25)), dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L; q.lineCap = 'round';
  for (let i = 0; i < n; i++) { const o = (i / (n - 1) - 0.5) * w, r = h(seed + i * 1.37), s = h(seed + i * 2.11) * 0.08, e = 1 - h(seed + i * 3.7) * 0.14, ridge = Math.sin(i * 1.9 + seed) * 0.5 + r - 0.5; q.strokeStyle = tone(col, ridge * vary * 1.6); q.lineWidth = w / n * 1.7; q.beginPath(); const mx = x1 + dx * 0.5 + nx * (o + bow), my = y1 + dy * 0.5 + ny * (o + bow); q.moveTo(x1 + dx * s + nx * o, y1 + dy * s + ny * o); q.quadraticCurveTo(mx, my, x1 + dx * e + nx * o * 0.94, y1 + dy * e + ny * o * 0.94); q.stroke(); }
}
// a shape blocked in: flat colour, then touches across it that run a hair past the edge
function paint(q, p, col, seed, k = 1, along = true) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const w = x1 - x0, hh = y1 - y0;
  q.fillStyle = col; trace(q, p.map(([x, y], i) => [x + (h(seed + i) - 0.5) * k, y + (h(seed + i * 2) - 0.5) * k])); q.fill(); if (w < 5 || hh < 5) return;
  q.save(); q.lineJoin = 'round'; trace(q, p.map(([x, y], i) => [x + (h(seed + i * 3) - 0.5) * 1.6 * k, y + (h(seed + i * 5) - 0.5) * 1.6 * k])); q.clip();
  if (along && hh > w) { const n = Math.max(2, Math.round(w / 9)); for (let i = 0; i < n; i++) { const x = lerp(x0, x1, (i + 0.5) / n); touch(q, x + (h(seed + i) - 0.5) * 3, y0 - 3, x + (h(seed + i + 4) - 0.5) * 3, y1 + 6, w / n + 2, i === 0 ? tone2(col, 0.16) : i === n - 1 ? tone2(col, -0.2) : col, seed + i * 9, 0.22, (h(seed + i * 7) - 0.5) * 5); } }
  else { const n = Math.max(1, Math.round(hh / 8)); for (let i = 0; i < n; i++) { const y = lerp(y0, y1, (i + 0.5) / n); touch(q, x0 - 3, y + (h(seed + i) - 0.5) * 3, x1 + 5, y + (h(seed + i + 4) - 0.5) * 3, hh / n + 2, col, seed + i * 9, 0.24, (h(seed + i * 7) - 0.5) * 3); } }
  q.restore();
}
const tone2 = (c, k) => { const v = rgb(c).map((u) => Math.round(k > 0 ? lerp(u, 255, k) : u * (1 + k))); return '#' + v.map((u) => u.toString(16).padStart(2, '0')).join(''); };

function bakeN(q, what, dye, wrecked, K, n) {
  const me = what.startsWith('me') || what.startsWith('rival'), body = dye || (what === 'jumpy' ? GOLD : what.startsWith('rival') ? ORANGE : me ? BLUE : '#2fae9a'), z = size(what), sd = n * 31 + what.length; let i = 0;
  if (me) for (const [m, p] of parts(what, K.wear)) if (m === 'body' || m === 'disc') { q.strokeStyle = PALE; q.lineWidth = 5; q.lineJoin = 'round'; trace(q, p.map(([x, y], j) => [x + (h(sd + j) - 0.5) * 1.6, y + (h(sd + j * 2) - 0.5) * 1.6])); q.stroke(); }
  for (const [m, p, w] of parts(what, K.wear)) { i++; if (m === 'wrap') { wrapOn(q, w, p, (g, pts, col) => paint(g, pts, col, sd + i, 0.6)); continue; } paint(q, p, m === 'body' ? body : m === 'disc' ? dye || RED : MAT[m], sd + i * 5, m === 'body' ? 1.3 : 0.7); }
  if (!wrecked && z.w > 24) { q.globalAlpha = 0.85; touch(q, -z.w / 2 + 5, -z.h * 0.28, -z.w / 2 + 5, z.h * 0.16, 2.6, tone2(body, 0.55), sd, 0.1); q.globalAlpha = 1; } // one wet light
  if (wrecked) { q.save(); q.globalCompositeOperation = 'source-atop'; q.globalAlpha = 0.62; for (let j = 0; j < 8; j++) { const a = h(sd + j) * TAU, x = (h(j * 3 + what.length) - 0.5) * z.w, y = (h(j * 5) - 0.5) * z.h; touch(q, x - Math.cos(a) * 16, y - Math.sin(a) * 16, x + Math.cos(a) * 16, y + Math.sin(a) * 16, 9, j % 3 ? '#6f6572' : '#4a4252', j * 7 + n, 0.3, 5); } q.restore(); q.globalAlpha = 0.8; for (const s of [-1, 1]) touch(q, s * z.w * 0.42, -z.h * 0.4, -s * z.w * 0.4, z.h * 0.38, 4.5, '#2a2434', sd + s, 0.3, 4); q.globalAlpha = 1; } // rubbed out with a rag
}
const bake = (q, what, dye, wrecked, K) => bakeN(q, what, dye, wrecked, K, 0);

function tile(q, id, r, { wrap, TH, l, r: right, sides }) {
  const pick = (L, n) => L[Math.floor(h(n) * L.length)];
  q.fillStyle = r.bg; q.fillRect(l, 0, right - l, TH);
  for (const s of [-1, 1]) { const x0 = s < 0 ? l : ROAD_R, w = s < 0 ? ROAD_L - l : right - ROAD_R; for (let i = 0; i < TH / 9; i++) { const x = x0 + h(i * 3 + s) * w, y = i * 9, L = 24 + h(i) * 30; wrap(y, 60, () => id === 'bridge' ? touch(q, x - L * 0.6, 0, x + L * 0.6, (h(i) - 0.5) * 8, 7, pick(r.a, i * 7 + s), i, 0.2, 5) : touch(q, x, -L / 2, x + (h(i + 2) - 0.5) * 20, L / 2, 10, pick(r.a, i * 7 + s), i, 0.2, 6)); } }
  q.save(); q.beginPath(); q.rect(ROAD_L - 2, 0, ROAD_R - ROAD_L + 4, TH); q.clip(); q.fillStyle = r.road; q.fillRect(ROAD_L - 2, 0, ROAD_R - ROAD_L + 4, TH);
  // the road: long loaded touches down the way you're going, then a few across
  for (let i = 0; i < 150; i++) { const x = ROAD_L + h(i * 1.7) * (ROAD_R - ROAD_L), y = h(i * 2.9) * TH, L = 120 + h(i) * 170, w = 15 + h(i * 5) * 16; wrap(y, 320, () => touch(q, x, 0, x + (h(i + 1) - 0.5) * 26, L, w, pick(r.b, i * 3), i * 13, 0.09, (h(i * 4) - 0.5) * 14)); }
  if (id !== 'tunnel') for (let i = 0; i < 7; i++) { const y = i * 219 + h(i + id.length) * 90, s = i % 2 ? 1 : -1, x = s > 0 ? ROAD_R : ROAD_L; q.globalAlpha = 0.55; for (let j = 0; j < 5; j++) wrap(y + j * 17, 90, () => touch(q, x + s * 10, 0, x - s * (70 + h(i * 5 + j) * 110), 22, 19, r.shade, i * 9 + j, 0.1, 4)); q.globalAlpha = 1; }
  q.restore();
  for (let i = 1; i < LANES; i++) for (let y = 0; y < TH; y += 96) touch(q, ROAD_L + i * LANE + (h(i + y) - 0.5) * 2, y + 16, ROAD_L + i * LANE + (h(i * 3 + y) - 0.5) * 3, y + 56, 4, r.dash, y + i, 0.16);
  for (const x of [ROAD_L, ROAD_R]) for (let y = 0; y < TH; y += 64) wrap(y, 90, () => touch(q, x + (h(y + x) - 0.5) * 2, -2, x + (h(y * 2 + x) - 0.5) * 2, 74, 7.5, id === 'bridge' && (y / 64) % 2 ? '#fff1d0' : r.edge, y + x, 0.16));
  sides(74, (x, side, c, n) => {
    const p = h(n), far = c > 0; x += far ? side * (h(n + 3) * 24 + 8) : side * 2;
    const dab = (m, R, cols, w) => { for (let i = 0; i < m; i++) { const a = h(n + i) * TAU, d = h(n + i * 3) * R; touch(q, x + Math.cos(a) * d - w * 0.5, Math.sin(a) * d * 1.2 - w * 0.3, x + Math.cos(a) * d + w * 0.7, Math.sin(a) * d * 1.2 + w * 0.4, w, cols[i % cols.length], n + i * 7, 0.3, 3); } };
    if (id === 'expressway') { if (p < 0.55) dab(far ? 12 : 7, far ? 18 : 9, ['#2f6a3a', '#5f8a3a', '#24523a', '#a8b04a'], far ? 11 : 7); }
    else if (id === 'city') { const w = far ? 30 : 12; paint(q, box(x - w, -33, w * 2, 64), ['#2a1a4a', '#7a2450', '#c03a3a', '#1f3a6a'][Math.floor(p * 4)], n); for (let i = 0; i < (far ? 6 : 3); i++) if (h(n + i * 7) > 0.3) touch(q, x - w + 6 + (i % (far ? 3 : 1)) * 18, -22 + Math.floor(i / (far ? 3 : 1)) * 19, x - w + 15 + (i % (far ? 3 : 1)) * 18, -22 + Math.floor(i / (far ? 3 : 1)) * 19, 8, GOLD, n + i, 0.2); }
    else if (id === 'tunnel') { if (!far && Math.abs(n) % 2 === 0) { for (const [R, col, a] of [[17, '#b87a20', 0.35], [10, '#ffb030', 0.8], [5, '#fff1d0', 1]]) { q.globalAlpha = a; for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU; touch(q, x + Math.cos(t) * R * 0.8, Math.sin(t) * R * 0.8, x + Math.cos(t + 1.3) * R * 0.8, Math.sin(t + 1.3) * R * 0.8, R * 0.55, col, n + i, 0.15, -R * 0.25); } } q.globalAlpha = 1; } }
    else if (id === 'bridge') { if (!far) { touch(q, x, -37, x, 39, 9, RED, n, 0.22); if (p < 0.4) paint(q, box(x - 9, -9, 18, 18), '#a81a1a', n); } else if (p < 0.4) { paint(q, [[x - 16, 6], [x + 16, 6], [x + 9, 16], [x - 11, 16]], '#7a2a1a', n); paint(q, [[x, 3], [x, -28], [x + (p < 0.2 ? 16 : -16), 1]], PALE, n); } }
    else if (far && p < 0.6) { const c1 = ['#d8402a', '#f08a2a', '#7a3f8a', '#e0b02a'][Math.floor(h(n + 8) * 4)]; paint(q, box(x - 25, -26, 25, 52), tone2(c1, 0.12), n, 1.6, false); paint(q, box(x, -26, 25, 52), tone2(c1, -0.22), n + 3, 1.6, false); }
    else dab(far ? 12 : 7, far ? 17 : 9, id === 'home' ? ['#7a9a3a', '#d8602a', '#f0b83a', '#4f7a34'] : ['#1f5f38', '#4a9a48', '#8abf4a', p > 0.7 ? '#ff9ab0' : '#2f7a3f'], far ? 11 : 7);
  });
}
const two = (K, what, dye, wrecked) => { const z = size(what); return K.stamp(`2|${what}|${dye}|${wrecked}`, z.w + 26, z.h + 26, (q) => bakeN(q, what, dye, wrecked, K, 1)); };
const alt = (K, id) => !K.calm && (Math.floor(K.clock * 7) + id) % 2;
const cone = (K) => K.stamp('cone', 90, 300, (q) => { for (let i = 0; i < 7; i++) { const t = i / 3 - 1; q.globalAlpha = 0.3; touch(q, t * 7, 148, t * 36, -120 + Math.abs(t) * 40 + (i % 2) * 40, 13, '#fff1d0', i * 5, 0.05); } q.globalCompositeOperation = 'destination-in'; q.globalAlpha = 1; const c = q.createLinearGradient(0, 150, 0, -150); c.addColorStop(0, 'rgba(0,0,0,.85)'); c.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = c; q.fillRect(-60, -160, 120, 320); }, 1.4);
const halo = (K, name, cols) => K.stamp(`halo${name}`, 120, 120, (q) => { for (const [R, a, col] of [[46, 0.5, cols[0]], [34, 0.75, cols[1]]]) { q.globalAlpha = a; for (let i = 0; i < 9; i++) { const t = (i / 9) * TAU; touch(q, Math.cos(t) * R, Math.sin(t) * R, Math.cos(t + 0.9) * R, Math.sin(t + 0.9) * R, 12, col, i + R, 0.2, -5); } } });
const flame = (K, gold, n) => K.stamp(`flame${gold}${n}`, 46, 104, (q) => { const cols = gold ? [RED, ORANGE, PALE] : ['#1b4fe8', '#58a0ff', PALE]; [[24, 92], [15, 70], [7, 44]].forEach(([w, L], j) => { for (let i = 0; i < 3; i++) { const t = i - 1; touch(q, t * w * 0.32, -48, t * w * 0.2 + (h(i + n * 3 + j) - 0.5) * 9, -48 + L * (i === 1 ? 1 : 0.7 + h(n * 5 + i) * 0.2), w * 0.44, cols[j], n * 9 + i + j, 0.2, (h(n + i) - 0.5) * 8); } }); });
// a sun painted in rings of touches, too bright to look at
const sun = (K) => K.stamp('sun', 1300, 1300, (q) => { q.fillStyle = '#ffb81a'; q.fillRect(-650, -650, 1300, 1300); const cols = ['#ffd23a', '#ff9a1a', '#ffc21a', '#ff7a14', '#ffe06a', '#f55a1a']; for (let R = 640; R > 30; R -= 24) { const m = Math.max(7, Math.round(R * TAU / 95)); for (let i = 0; i < m; i++) { const t = (i / m) * TAU + R * 0.13, e = t + 105 / R; touch(q, Math.cos(t) * R, Math.sin(t) * R, Math.cos(e) * R, Math.sin(e) * R, 26, cols[Math.floor(h(i * 3 + R) * 6)], i + R, 0.12, -R * (1 - Math.cos((e - t) / 2)) * 2); } } for (const R of [26, 12]) for (let i = 0; i < 7; i++) { const t = (i / 7) * TAU; touch(q, Math.cos(t) * R, Math.sin(t) * R, Math.cos(t + 1.2) * R, Math.sin(t + 1.2) * R, 26, '#fff1d0', i, 0.06, -R * 0.35); } }, 0.75);
const EYE = { pod: [8, 22], jumpy: [6, 12], lorry: [9.5, 58], tanker: [9.5, 50], enforcer: [8, 19], cop: [8.6, 23], vip: [8.6, 30] };
const HALO = { red: ['#e3271f', '#ff6a4a'], blue: ['#1b4fe8', '#58a0ff'], gold: ['#ffc21a', '#ffe06a'] };

const S = {
  hides: true, faded: 0.6, soft: 0.5, reels: REELS, words: WORDS, dyes: { jumpy: GOLD }, bake, tile, skid: 'rgba(24,16,34,.42)', barBack: 'rgba(28,22,38,.85)',
  piece: (q, p, col) => paint(q, p, col[0] === '#' ? col : '#fff1d0', p.length + Math.round(p[0][0] * 7), 0.6),
  colours: { ink: PALE, pale: PALE, blue: '#5a94ff', red: RED, gold: GOLD, orange: ORANGE, scraps: ['#2fae9a', '#f3b72e', PALE, '#f2703a', '#c34a7a'] },
  text(K, t, x, y, z, role) { const { g } = K; g.strokeStyle = INK; g.lineWidth = z * 0.3; g.strokeText(t, x + z * 0.03, y + z * 0.05); g.fillStyle = { ink: PALE, gold: GOLD, blue: '#8fc0ff', orange: '#ffa04d' }[role]; g.fillText(t, x, y); },
  roadWords(K, t, z) { const { g } = K; g.fillStyle = K.burn > 0.3 ? 'rgba(200,50,10,.4)' : K.reel.word; g.fillText(t, 0, 0); g.save(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 0.9; for (let i = 0; i < 46; i++) { const y = -z * 0.75 + h(i * 3) * z * 0.8, x = (h(i) - 0.5) * 340; g.globalAlpha = 0.5 * h(i * 7); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30 + h(i) * 70, y + 0.6); g.stroke(); } g.restore(); }, // the brush was running dry
  back(K) { const { g } = K, c = sun(K); g.save(); g.globalAlpha = Math.min(1, K.burn); g.fillStyle = '#ffb81a'; g.fillRect(-K.ox - 30, -30, K.vw + 60, K.H + 60); g.translate(K.s.me.x, K.youY); g.rotate(K.calm ? 0 : -K.clock * 0.25); g.drawImage(c, -c.ww * 0.72, -c.hh * 0.72, c.ww * 1.44, c.hh * 1.44); g.restore(); g.globalAlpha = Math.min(1, K.burn); g.fillStyle = PALE; for (const e of [ROAD_L, ROAD_R]) g.fillRect(e - 3.5, -30, 7, K.H + 60); g.globalAlpha = 1; },
  under(K, s, c, d) { const { g } = K; g.save(); g.translate(5, 6.5); g.rotate(-d.a); g.globalAlpha = 0.36; K.put(K.flat(c.kind, d.wrecked, '#160e20')); g.restore(); },
  warm(K, r, todo) { for (const d of r.dyes) todo.push(() => two(K, 'pod', d, false)); for (const k of ['jumpy', 'cop', 'enforcer', 'vip', 'lorry', 'tanker']) todo.push(() => two(K, k, '', false)); todo.push(() => cone(K), () => sun(K)); for (const k in HALO) todo.push(() => halo(K, k, HALO[k])); for (const b of [false, true]) for (const n of [0, 1, 2]) todo.push(() => flame(K, b, n)); },
  car(K, s, c, d) {
    const { g } = K, dye = c.kind === 'pod' ? K.reel.dyes[c.seed % 4] : '', f = d.f;
    if (!d.wrecked && !d.down) { const q = c.kind === 'cop' ? (Math.floor(K.clock * 5 + c.x * 0.02) % 2 ? 'red' : 'blue') : c.kind === 'enforcer' ? 'red' : c.kind === 'vip' ? 'gold' : ''; if (q) K.put(halo(K, q, HALO[q])); }
    K.put(!d.wrecked && alt(K, c.id) ? two(K, c.kind, dye, false) : K.body(c.kind, dye, d.wrecked)); if (d.wrecked) return;
    if (d.asleep) { g.globalAlpha = 0.55; K.put(K.flat(c.kind, false, '#8a93a8')); g.globalAlpha = 1; }
    const [ex, ey] = EYE[c.kind], big = c.kind === 'lorry' || c.kind === 'tanker', R = (c.kind === 'jumpy' ? 4.2 : 4.7) + f * 3 + (c.state === 'bail' ? 2.2 : 0), px = Math.max(-1, Math.min(1, (d.gaze ?? s.me.x - c.x) / 90)) * (R - 2.2);
    g.lineCap = 'round'; if (d.asleep) { g.strokeStyle = PALE; g.lineWidth = 2.6; g.beginPath(); for (const e of [-ex, ex]) { g.moveTo(e - 3.6, ey); g.lineTo(e + 3.6, ey); } g.stroke(); return; }
    g.fillStyle = c.kind === 'enforcer' ? '#ffb09a' : '#fffaf0'; g.beginPath(); g.ellipse(-ex, ey, R, big ? R * 0.55 : R * 0.94, 0.2, 0, TAU); g.ellipse(ex, ey, R * 0.96, big ? R * 0.55 : R, -0.2, 0, TAU); g.fill();
    g.fillStyle = c.kind === 'enforcer' ? RED : INK; g.beginPath(); g.arc(-ex + px, ey + 0.8, 2.3, 0, TAU); g.arc(ex + px, ey + 0.8, 2.3, 0, TAU); g.fill();
    if (c.state === 'bail') { g.strokeStyle = PALE; g.lineWidth = 4; g.beginPath(); for (const e of [-1, 1]) { g.moveTo(e * 9, -34); g.lineTo(e * 11, -44); } g.stroke(); }
  },
  nerve(K, x, y, f) { const { g } = K, R = lerp(66, 38, f), a = TAU * Math.max(0.2, f); g.lineCap = 'round'; for (const [o, w, col] of [[0, 8, f > 0.6 ? '#ff8a14' : '#c9bfae'], [-1.6, 3.4, f > 0.6 ? GOLD : PALE], [2.6, 1.4, '#ffffff']]) { g.strokeStyle = col; g.lineWidth = w; g.globalAlpha = Math.min(1, 0.55 + f); g.beginPath(); g.arc(x, y, R + o, -1.57, -1.57 + a); g.stroke(); } g.globalAlpha = 1; },
  wheel(K, x, y, part) { const { g } = K; y -= 8; g.fillStyle = PALE; g.beginPath(); g.arc(x, y, 13, 0, TAU); g.fill(); g.strokeStyle = part < 0 ? '#7f98a8' : BLUE; g.lineWidth = 6; g.lineCap = 'round'; const a = part < 0 ? K.clock * 8 : -1.57; g.beginPath(); g.arc(x, y, 7.6, a, a + (part < 0 ? 1.6 : TAU * part)); g.stroke(); },
  you(K, s, what, d) {
    const { g } = K, gold = K.burn > 0.3; if (d.alive) {
      const L = 210 + d.chain * 80; g.drawImage(cone(K), -45, -L, 90, L - 22);
      if (d.chain > 0.04) { const F = 24 + d.chain * 86, w = 30 + d.chain * 14; g.drawImage(flame(K, gold, K.boil % 3), -w / 2, 21, w, F); }
      if (s.me.inv > 0 && s.burn <= 0) { g.strokeStyle = '#58a0ff'; g.lineCap = 'round'; g.lineWidth = 5; g.beginPath(); for (let i = 0; i < 6; i++) { const a = K.clock * 3 + (i / 6) * TAU; g.moveTo(Math.cos(a) * 44, Math.sin(a) * 44); g.arc(0, 0, 44, a, a + 0.6); } g.stroke(); }
    }
    g.save(); g.translate(5, 6.5); g.rotate(d.a); g.globalAlpha = 0.38; K.put(K.flat(what, d.dead, '#160e20')); g.restore();
    g.save(); g.rotate(d.a); K.put(K.body(what, s.paint || '', d.dead)); g.restore();
  },
  rival(K, r) { K.put(K.body(`me:${r.car || 'hatch'}`, ORANGE)); },
  bits(K, bits) { const { g } = K; g.lineCap = 'round'; for (const b of bits) { const k = 1 - b.t / b.life, y = K.youY - b.z; g.globalAlpha = Math.min(1, k * 3); g.strokeStyle = b.col; g.lineWidth = b.r * (0.7 + k); g.beginPath(); g.moveTo(b.x, y); g.lineTo(b.x - b.vx * 0.03, y + b.vz * 0.03); g.stroke(); } },
  litter(K, L, dist) { const { g } = K; g.lineCap = 'round'; for (const b of L) { const y = K.youY - (b.d - dist); g.strokeStyle = b.col; g.lineWidth = b.r * 0.9; g.beginPath(); g.moveTo(b.x, y); g.lineTo(b.x + Math.cos(b.a) * b.r, y + Math.sin(b.a) * b.r); g.stroke(); } },
  ring(K, x, y, r, k, col) { const { g } = K; g.strokeStyle = col; g.lineCap = 'round'; g.globalAlpha = Math.min(1, k * 1.7); g.lineWidth = 1 + 9 * k; g.beginPath(); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + r * 0.004; g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.arc(x, y, r, a, a + 0.66); } g.stroke(); },
  boom(K, t, seed) { const { g } = K, z = Math.min(1, t * 5) * (1 - Math.max(0, t - 0.65) * 2.6); if (z <= 0) return; g.lineCap = 'round'; for (const [col, R, n, w] of [[INK, 142, 13, 40], [RED, 124, 12, 38], [ORANGE, 94, 10, 36], [GOLD, 62, 8, 32], [PALE, 28, 5, 28]]) { g.strokeStyle = col; g.lineWidth = w * z; g.beginPath(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + seed + R, d = R * z * (0.74 + h(i + seed + R) * 0.26); g.moveTo(Math.cos(a) * d * 0.25, Math.sin(a) * d * 0.25); g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.stroke(); } },
  police(K, near, beat) { const { g } = K, top = K.H * (1 - near * 1.02), w = 24 + near * 40; g.lineCap = 'round'; for (const side of [0, 1]) for (const pass of [0, 1]) { g.strokeStyle = (side + beat) % 2 ? (pass ? '#ff6a4a' : RED) : (pass ? '#58a0ff' : BLUE); g.lineWidth = pass ? 6 : 25; g.beginPath(); for (let y = K.H + 10, i = 0; y > top; y -= 23, i++) { const ww = w * Math.min(1, (y - top) / 160 + 0.25) * (0.75 + h(i + side) * 0.4), x = side ? W + K.ox : -K.ox, e = side ? -1 : 1; g.moveTo(x - e * 8, y - pass * 5); g.lineTo(x + e * ww * (pass ? 0.8 : 1), y - 13 - pass * 5); } g.stroke(); } },
  homeEnd(K, hit, k) { const { g } = K; g.fillStyle = hit ? '#1c1626' : '#ffb81a'; g.fillRect(-K.ox - 60, -60, K.vw + 120, K.H + 120); if (k < 0.3) return; const y = K.H * 0.34; if (!hit) { const c = K.stamp('house', 230, 210, (q) => { paint(q, box(-72, -10, 144, 92), '#fff1d0', 3, 3); paint(q, [[-98, -8], [0, -92], [98, -8]], '#d8402a', 5, 4, false); paint(q, box(-15, 28, 30, 54), '#1b4fe8', 7, 2); paint(q, box(-56, 12, 28, 26), '#2fae9a', 9, 2); paint(q, box(28, 12, 28, 26), '#2fae9a', 11, 2); }); K.put(c, W / 2, y); } g.fillStyle = hit ? PALE : INK; g.font = K.font(hit ? 46 : 76); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(hit ? 'ALMOST HOME' : 'HOME', W / 2, y + 180); },
};
export const oilTheme = { '--bg': '#231a30', '--ink': '#fff1d0', '--dim': '#b8a4b8', '--blue': '#2a62f4', '--red': '#e3271f', '--gold': '#ffc21a', '--paper': '#fff1d0', '--type': '#1c1626' };
export const makeOil = (canvas) => makeKit(canvas, S);
