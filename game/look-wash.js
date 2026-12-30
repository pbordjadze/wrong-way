// Ink wash. After Te Wei's Little Tadpoles Look for Mama (Shanghai, 1960), the first film painted in brush and ink:
// soft wet shapes on bare paper, most of the picture left empty. The traffic are tadpoles, more or less. All the
// bleeding is done once, when a thing is first painted; on the road it's only pictures being moved about.
import { makeKit, parts, size } from './look-kit.js';
import { trace, ell, box, h, lerp, TAU } from './shapes.js';
import { wrapOn } from './extras.js';
import { W, ROAD_L, ROAD_R, LANE, LANES } from './tune.js';

const INK = '#1b1c20', PAPER = '#efe7d6', RED = '#c8321f', BLUE = '#1c55c4', GOLD = '#c98a12', ORANGE = '#d8641c';
const REELS = {
  expressway: { bg: PAPER, tint: '148,132,84', edge: '40,40,44', word: 'rgba(50,48,44,.20)', dyes: ['#2b2d33', '#54584f', '#40444f', '#6a5f50'] },
  city: { bg: '#ece0d0', tint: '150,84,66', edge: '58,36,36', word: 'rgba(80,40,34,.19)', dyes: ['#33272c', '#5c4640', '#3f4450', '#74573f'] },
  tunnel: { bg: '#b9bdb6', tint: '20,28,30', edge: '14,18,20', word: 'rgba(16,22,22,.22)', dyes: ['#17191c', '#33403d', '#2b3140', '#4a453a'] },
  bridge: { bg: '#e6ebe6', tint: '52,110,128', edge: '30,58,70', word: 'rgba(30,70,84,.19)', dyes: ['#24333c', '#3f5a5c', '#4a4a58', '#5f6650'] },
  suburbs: { bg: '#f1e6df', tint: '92,122,78', edge: '52,50,44', word: 'rgba(70,56,60,.19)', dyes: ['#2f3330', '#5a4f58', '#46543f', '#6f5a4a'] },
  home: { bg: '#f3e6c8', tint: '196,140,50', edge: '70,52,34', word: 'rgba(96,70,30,.20)', dyes: ['#46543f', '#2f3330', '#6f5a4a', '#5a4f58'] },
};
const WORDS = { expressway: ['WRONG WAY', 'TURN AROUND', 'SIR THIS IS A ROAD'], city: ['FULLY DRIVERLESS', 'NEXT YEAR', 'TURN AROUND'], tunnel: ['HANDS OFF THE WHEEL', 'THEY TRUST US'], bridge: ['PLEASE STOP', "THEY'RE LATE", 'ALMOST HOME'], suburbs: ['SLOW DOWN', 'THEY LIVE HERE', 'DO YOU'] };
const MAT = { dark: '#1a1a1e', pale: '#f6efe0', window: '#0f1014', red: RED, blue: BLUE, gold: GOLD, trim: '#55534e', skin: '#e8b48c', steel: '#4a4c50', pink: '#d98a8a' };

// a shape put down wet: a pale bleed, the colour, and the darker line where the water dried last
function wet(q, p, col, k, bleed = 4, a = 0.92, rim = 0.5) {
  q.save(); q.lineJoin = 'round'; q.shadowColor = col; q.shadowOffsetX = 4000 * k; q.fillStyle = col; q.globalAlpha = a * 0.55; q.shadowBlur = bleed * 2.6 * k; q.translate(-4000, 0); trace(q, p); q.fill(); q.globalAlpha = a; q.shadowBlur = bleed * 0.45 * k; trace(q, p); q.fill(); q.restore();
  if (rim) { q.strokeStyle = 'rgba(12,12,18,.55)'; q.globalAlpha = rim; q.lineWidth = 1.3; q.lineJoin = 'round'; trace(q, p); q.stroke(); q.globalAlpha = 1; }
}
// one stroke of a brush: thick in the belly, hairs parting toward the end
function brush(q, pts, w, col, a, seed, dry = 0.4) {
  q.strokeStyle = col; q.lineCap = 'round'; q.lineJoin = 'round'; const n = Math.max(3, Math.round(w * 1.3));
  for (let i = 0; i < n; i++) { const o = (i / (n - 1) - 0.5) * w, stop = 1 - h(seed + i) * dry, m = Math.max(2, Math.ceil(pts.length * stop)); q.globalAlpha = a * (0.55 + h(seed + i * 3) * 0.45); q.lineWidth = w / n * 1.9; q.beginPath(); for (let j = 0; j < m; j++) { const t = j / (pts.length - 1), b = Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) ** 0.5, x = pts[j][0] + o * b, y = pts[j][1] + (h(seed + i) - 0.5) * 2; j ? q.lineTo(x, y) : q.moveTo(x, y); } q.stroke(); }
  q.globalAlpha = 1;
}
const line = (x1, y1, x2, y2, n = 8, amp = 0, seed = 0) => Array.from({ length: n + 1 }, (_, i) => [lerp(x1, x2, i / n) + (h(seed + i) - 0.5) * amp, lerp(y1, y2, i / n)]);
const mottle = (q, n, r, seed, col) => { for (let i = 0; i < n; i++) { const x = (h(seed + i) - 0.5) * 44, y = (h(seed + i * 1.7) - 0.5) * 120, R = r * (0.5 + h(seed + i * 2.3)); q.fillStyle = col(i); q.beginPath(); q.ellipse(x, y, R, R * 0.8, i, 0, TAU); q.fill(); } };

function bake(q, what, dye, wrecked, K, k) {
  const me = what.startsWith('me') || what.startsWith('rival'), body = dye || (what === 'jumpy' ? '#8a6a1e' : what.startsWith('rival') ? ORANGE : me ? BLUE : '#2b2d33'), list = parts(what, K.wear), z = size(what);
  if (me) for (const [m, p] of list.filter(([n]) => n === 'body' || n === 'disc')) wet(q, p, 'rgba(250,245,232,1)', k, 5, 1, 0); // the paper round you was kept dry
  for (const [m, p, w] of list) {
    if (m === 'wrap') { wrapOn(q, w, p, (g, pts, col) => wet(g, pts, col, k, 1, 0.9, 0.12)); continue; }
    if (what === 'pod' && m === 'window') { q.fillStyle = 'rgba(246,239,224,.82)'; trace(q, p); q.fill(); continue; }
    const col = m === 'body' ? body : m === 'disc' ? dye || RED : MAT[m]; wet(q, p, col, k, m === 'body' || m === 'disc' ? 4.5 : m === 'pale' || m === 'window' ? 0.8 : 1.8, m === 'pale' ? 1 : 0.9, m === 'pale' || m === 'trim' ? 0.15 : 0.45);
  }
  // the pigment never dries evenly
  q.save(); q.globalCompositeOperation = 'source-atop'; mottle(q, 18, 15, what.length * 7, (i) => (i % 3 ? 'rgba(255,250,235,.07)' : 'rgba(8,8,16,.10)')); q.fillStyle = 'rgba(255,250,236,.16)'; q.fillRect(-z.w / 2 + 3, -z.h / 2 + 4, 3.5, z.h - 14);
  if (wrecked) { q.fillStyle = 'rgba(200,196,186,.45)'; q.fillRect(-70, -100, 140, 200); q.globalCompositeOperation = 'destination-out'; mottle(q, 12, 9, what.length * 3 + 2, () => 'rgba(0,0,0,.34)'); }
  q.restore();
  if (wrecked) { q.save(); q.translate((h(what.length) - 0.5) * 6, 0); brush(q, line(-z.w * 0.45, -z.h * 0.36, z.w * 0.4, z.h * 0.32, 8, 5, 3), 4, INK, 0.55, 5); brush(q, line(z.w * 0.42, -z.h * 0.3, -z.w * 0.4, z.h * 0.3, 8, 5, 9), 4, INK, 0.5, 8); q.restore(); }
}

function tile(q, id, r, { K, wrap, TH, k, l, r: right, sides }) {
  q.fillStyle = r.bg; q.fillRect(l, 0, right - l, TH);
  const cloud = (x, y, R, col, a) => wrap(y, R + 10, () => { const c = q.createRadialGradient(x, 0, R * 0.1, x, 0, R); c.addColorStop(0, `rgba(${col},${a})`); c.addColorStop(0.7, `rgba(${col},${a * 0.7})`); c.addColorStop(1, `rgba(${col},0)`); q.fillStyle = c; q.beginPath(); q.ellipse(x, 0, R, R, 0, 0, TAU); q.fill(); });
  // a little water on the road, and the colour of the place run in from both sides
  for (let i = 0; i < 9; i++) cloud(ROAD_L + h(i * 3) * 300, h(i * 5 + id.length) * TH, 90 + h(i) * 90, r.tint, id === 'tunnel' ? 0.13 : 0.055);
  for (let i = 0; i < 26; i++) for (const s of [-1, 1]) cloud(s < 0 ? ROAD_L - 34 - h(i) * 50 : ROAD_R + 34 + h(i + 5) * 50, i * TH / 26, 62 + h(i * 7 + s) * 46, r.tint, id === 'tunnel' ? 0.5 : 0.24);
  for (let i = 0; i < 1500; i++) { q.fillStyle = i % 2 ? 'rgba(255,255,255,.13)' : 'rgba(70,56,36,.07)'; q.fillRect(l + h(i * 1.3) * (right - l), h(i * 2.9) * TH, 1 + h(i) * 6, 0.7); } // the fibres
  for (let i = 1; i < LANES; i++) for (let y = 0; y < TH; y += 96) brush(q, line(ROAD_L + i * LANE, y + 16, ROAD_L + i * LANE + (h(i + y) - 0.5) * 2, y + 56, 5, 0.8, y + i), 3.4, `rgb(${r.edge})`, 0.2, y + i * 7, 0.6);
  for (const x of [ROAD_L, ROAD_R]) for (let y = 0; y < TH; y += 256) wrap(y, 300, () => brush(q, line(x, 0, x + (h(y + x) - 0.5) * 3, 262, 14, 1.6, y + x), 5.6, `rgb(${r.edge})`, 0.62, y + x, 0.16));
  sides(74, (x, side, c, n) => {
    const p = h(n), far = c > 0; x += far ? side * (h(n + 3) * 24 + 8) : side * 2; const ink = `rgb(${r.edge})`;
    if (id === 'expressway' || id === 'home') { // bamboo, or pines on the way home
      if (id === 'expressway') { if (p < 0.62) for (let i = 0; i < (far ? 8 : 5); i++) { const a = side * 0.5 + (h(n + i) - 0.5) * 2.2, L = 14 + h(n + i * 3) * 16, x0 = x + (h(n + i * 5) - 0.5) * 14, y0 = (h(n + i * 7) - 0.5) * 34; const p2 = [[x0, y0], [x0 + Math.cos(a) * L * 0.5 - Math.sin(a) * 3.4, y0 + Math.sin(a) * L * 0.5 + Math.cos(a) * 3.4], [x0 + Math.cos(a) * L, y0 + Math.sin(a) * L], [x0 + Math.cos(a) * L * 0.5 + Math.sin(a) * 3, y0 + Math.sin(a) * L * 0.5 - Math.cos(a) * 3]]; wet(q, p2, i % 3 ? '#4e5a3a' : '#23271f', k, 1.6, 0.4 + h(n + i) * 0.5, 0); } }
      else for (let i = 0; i < 5; i++) wet(q, ell(x + (h(n + i) - 0.5) * 24, (h(n + i * 3) - 0.5) * 30, 8 + h(n + i) * 7, 6 + h(n + i * 2) * 5, 12), i % 2 ? '#7c7a34' : '#4c5a30', k, 5, 0.42, 0);
    } else if (id === 'city') { const w = far ? 30 : 12; wet(q, box(x - w, -30, w * 2, 58), p < 0.4 ? '#8a4a3a' : '#4a4448', k, 3, 0.55, 0.35); for (let i = 0; i < (far ? 5 : 3); i++) brush(q, line(x - w + 3, -24 + i * 13, x + w - 3, -24 + i * 13, 5, 0), 2.4, INK, 0.45, n + i); if (p > 0.72) wet(q, ell(x, 0, 6.5, 7.5, 14), RED, k, 5, 0.9, 0.2); }
    else if (id === 'tunnel') { brush(q, line(x - 12, -30 + h(n) * 8, x + 13, -26 + h(n + 1) * 8, 5, 3, n), 9, '#0c1012', 0.5, n); if (!far && Math.abs(n) % 2 === 0) wet(q, ell(x - side * 4, 4, 6, 7, 14), '#e8b850', k, 8, 1, 0); }
    else if (id === 'bridge') { if (!far) { brush(q, line(x, -37, x, 38, 8, 1, n), 5, ink, 0.6, n, 0.1); if (p < 0.4) wet(q, ell(x, 0, 7, 7, 14), RED, k, 4, 0.85, 0.2); } else { for (let i = 0; i < 3; i++) brush(q, line(x - 20, -20 + i * 20, x + 18, -22 + i * 20, 8, 4, n + i), 2.6, '#2f7488', 0.45, n + i, 0.6); if (p < 0.35) { wet(q, ell(x, 4, 5.5, 13, 16), p < 0.2 ? RED : ORANGE, k, 2.4, 0.85, 0.15); wet(q, [[x, -7], [x - 7, -18], [x, -14], [x + 6, -19]], p < 0.2 ? RED : ORANGE, k, 2, 0.5, 0); } } }
    else { brush(q, line(x - side * 14, 24, x + side * 10, -26, 8, 7, n), far ? 5 : 3, '#38302c', 0.8, n, 0.3); for (let i = 0; i < (far ? 11 : 7); i++) wet(q, ell(x + (h(n + i) - 0.5) * 32, (h(n + i * 3) - 0.5) * 50, 2.6 + h(n + i) * 2.6, 2.6 + h(n + i) * 2, 9), i % 4 ? '#d2606a' : '#c8321f', k, 1.8, 0.7, 0); }
  });
}

const tail = (K, col, i) => K.stamp(`tail|${col}|${i}`, 30, 74, (q, k) => { const s = [0, 1, -1][i]; const L = [], R = []; for (let j = 0; j <= 10; j++) { const t = j / 10, x = Math.sin(t * 4.2) * 6 * s * t, w = 7.5 * (1 - t) ** 1.2 + 0.4; L.push([x - w, 32 - t * 64]); R.unshift([x + w, 32 - t * 64]); } wet(q, [...L, ...R], col, k, 3, 0.55, 0); });
const blot = (K, key, col, R, a = 0.55) => K.stamp(`blot|${key}|${R}`, R * 3, R * 3, (q, k) => { const p = []; for (let i = 0; i < 60; i++) { const t = (i / 60) * TAU, d = R * (R > 100 ? 0.95 + 0.02 * Math.sin(t * 3 + 1) + 0.012 * Math.sin(t * 7) : 0.92 + 0.07 * Math.sin(t * 5 + R) + 0.04 * Math.sin(t * 9)); p.push([Math.cos(t) * d, Math.sin(t) * d]); } wet(q, p, col, k, R > 100 ? 7 : R * 0.16, a, 0); }, R > 100 ? 1 : undefined);
const enso = (K, col) => K.stamp(`enso|${col}`, 100, 100, (q) => { for (let i = 0; i < 11; i++) { q.strokeStyle = col; q.lineWidth = 1.5; q.globalAlpha = 0.5 + h(i) * 0.5; q.beginPath(); q.arc((h(i + 3) - 0.5) * 1.5, (h(i + 9) - 0.5) * 1.5, 36 + i * 0.85, -1.4 + h(i + 4) * 0.12, 4.0 + h(i * 7) * 0.75); q.stroke(); } });
const cone = (K, gold) => K.stamp(`cone${gold}`, 84, 300, (q, k) => { const c = q.createLinearGradient(0, 150, 0, -150); c.addColorStop(0, gold ? 'rgba(255,250,235,.8)' : 'rgba(205,219,244,.95)'); c.addColorStop(1, 'rgba(255,253,244,0)'); q.fillStyle = c; trace(q, [[-9, 150], [9, 150], [38, -150], [-38, -150]]); q.fill(); }, 1);
const flame = (K, gold) => K.stamp(`flame${gold}`, 44, 100, (q) => { for (const [x, l, w, c, a] of gold ? [[-6, 80, 7, RED, 0.8], [7, 70, 6, ORANGE, 0.8], [0, 92, 8, RED, 0.7]] : [[-6, 76, 7, '#1c55c4', 0.62], [7, 68, 6, '#4f86e0', 0.6], [0, 92, 8, '#163f98', 0.6]]) brush(q, line(x, -46, x * 1.4, -46 + l, 9, 2, x + 20), w, c, a, x + 31, 0.7); });
const EYE = { pod: [7.6, 21], jumpy: [5.6, 12], lorry: [9.5, 57], tanker: [9.5, 49], enforcer: [8, 19], cop: [8.6, 22], vip: [8.6, 29] };

const S = {
  hides: true, faded: 0.7, soft: 0.35, reels: REELS, words: WORDS, dyes: { jumpy: '#8a6a1e' }, bake, tile, skid: 'rgba(27,28,32,.30)', barBack: 'rgba(27,28,32,.75)',
  piece: (q, p, col, k) => wet(q, p, col, k, 1.4, 0.95, 0.35),
  colours: { ink: INK, pale: PAPER, blue: '#4f8cf0', red: RED, gold: '#e8a82a', orange: ORANGE, scraps: ['#2b2d33', '#54584f', INK, '#6a5f50', '#40444f'] },
  text(K, t, x, y, z, role) { const { g } = K; g.strokeStyle = 'rgba(243,235,218,.94)'; g.lineWidth = z * 0.34; g.strokeText(t, x, y); g.fillStyle = { ink: INK, gold: '#b3261a', blue: BLUE, orange: ORANGE }[role]; g.fillText(t, x, y); },
  roadWords(K, t, z) { const { g } = K; g.fillStyle = K.burn > 0.3 ? 'rgba(255,240,220,.28)' : K.reel.word; g.fillText(t, 0, 0); },
  back(K) { const { g } = K; g.globalAlpha = Math.min(1, K.burn); g.fillStyle = '#f3e4c6'; g.fillRect(-K.ox - 30, -30, K.vw + 60, K.H + 60); const c = blot(K, 'sun', '#d63a1e', 205, 0.95), z = K.calm ? 1 : 1 + Math.sin(K.clock * 5) * 0.012; g.drawImage(c, W / 2 - c.ww * z / 2, K.H * 0.4 - c.hh * z / 2, c.ww * z, c.hh * z); g.fillStyle = INK; g.fillRect(ROAD_L - 2.5, -30, 5, K.H + 60); g.fillRect(ROAD_R - 2.5, -30, 5, K.H + 60); g.globalAlpha = 1; },
  warm(K, r, todo) { for (const d of r.dyes) for (const i of [0, 1, 2]) todo.push(() => tail(K, d, i)); for (const i of [0, 1, 2]) todo.push(() => tail(K, '#8a6a1e', i)); todo.push(() => blot(K, 'sun', '#d63a1e', 205, 0.95), () => cone(K, false), () => cone(K, true), () => flame(K, false), () => flame(K, true), () => enso(K, INK), () => enso(K, RED), () => enso(K, BLUE), () => blot(K, 'splash', INK, 70, 0.9), () => blot(K, 'hot', RED, 48, 0.9), () => blot(K, 'red', RED, 40, 0.42), () => blot(K, 'blue', BLUE, 40, 0.42), () => blot(K, 'gold', '#e8a82a', 40, 0.5)); },
  car(K, s, c, d) {
    const { g } = K, dye = c.kind === 'pod' ? K.reel.dyes[c.seed % 4] : '', f = d.f, z = size(c.kind);
    if (!d.wrecked && !d.down) { if (c.kind === 'cop') K.put(Math.floor(K.clock * 5 + c.x * 0.02) % 2 ? blot(K, 'red', RED, 40, 0.42) : blot(K, 'blue', BLUE, 40, 0.42)); if (c.kind === 'enforcer') K.put(blot(K, 'red', RED, 40, 0.42)); if (c.kind === 'vip') K.put(blot(K, 'gold', '#e8a82a', 40, 0.5)); }
    if (!d.wrecked && (c.kind === 'pod' || c.kind === 'jumpy')) { const i = d.asleep ? 0 : [0, 1, 0, 2][Math.floor(K.clock * (6 + f * 14) + c.id) % 4]; K.put(tail(K, dye || '#8a6a1e', i), 0, -z.h / 2 - 28); } // the tail goes faster as it loses its nerve
    K.put(K.body(c.kind, dye, d.wrecked)); if (d.wrecked) return;
    if (d.asleep) { g.globalAlpha = 0.6; K.put(K.flat(c.kind, false, '#c9c4b6')); g.globalAlpha = 1; }
    const [ex, ey] = EYE[c.kind], big = c.kind === 'lorry' || c.kind === 'tanker', R = d.asleep ? 1.2 : (c.kind === 'jumpy' ? 3.4 : 3.8) + f * 2.6 + (c.state === 'bail' ? 1.8 : 0), px = Math.max(-1, Math.min(1, (d.gaze ?? s.me.x - c.x) / 90)) * (R - 1.8);
    g.fillStyle = '#fbf6ea'; g.beginPath(); g.ellipse(-ex, ey, R, big ? R * 0.55 : R, 0, 0, TAU); g.ellipse(ex, ey, R, big ? R * 0.55 : R, 0, 0, TAU); g.fill();
    if (!d.asleep) { g.fillStyle = c.kind === 'enforcer' ? RED : INK; g.beginPath(); g.arc(-ex + px, ey + 0.6, 1.7, 0, TAU); g.arc(ex + px, ey + 0.6, 1.7, 0, TAU); g.fill(); }
    if (c.state === 'bail') { g.strokeStyle = RED; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); for (const e of [-1, 1]) { g.moveTo(e * 8, 34); g.lineTo(e * 11, 44); } g.stroke(); }
  },
  nerve(K, x, y, f, c) { const { g } = K, z = lerp(1.6, 0.92, f), e = enso(K, f > 0.6 ? RED : INK); g.save(); g.translate(x, y); g.rotate((c?.id || 0) + f * 2.2); g.globalAlpha = Math.min(1, 0.35 + f); g.drawImage(e, -50 * z, -50 * z, 100 * z, 100 * z); g.restore(); },
  wheel(K, x, y, part) { const { g } = K; y -= 8; g.fillStyle = 'rgba(243,235,218,.92)'; g.beginPath(); g.arc(x, y, 13, 0, TAU); g.fill(); g.strokeStyle = part < 0 ? '#7a7a78' : BLUE; g.lineWidth = 5; g.lineCap = 'round'; const a = part < 0 ? K.clock * 8 : -1.57; g.beginPath(); g.arc(x, y, 8.4, a, a + (part < 0 ? 1.6 : TAU * part)); g.stroke(); },
  you(K, s, what, d) {
    const { g } = K, gold = K.burn > 0.3; if (d.alive) {
      const L = 210 + d.chain * 80; g.globalAlpha = 0.8; g.drawImage(cone(K, gold), -42, -L, 84, L - 22); g.globalAlpha = 1;
      if (d.chain > 0.04) { const F = 26 + d.chain * 84, w = 30 + d.chain * 14, i = K.boil % 2 ? 1 : -1; g.save(); g.scale(i, 1); g.drawImage(flame(K, gold), -w / 2, 20, w, F * (0.92 + h(K.boil) * 0.16)); g.restore(); }
      if (s.me.inv > 0 && s.burn <= 0) { g.globalAlpha = 0.8; g.save(); g.rotate(K.clock * 3); K.put(enso(K, BLUE)); g.restore(); g.globalAlpha = 1; }
    }
    g.save(); g.rotate(d.a); K.put(K.body(what, s.paint || '', d.dead)); g.restore();
  },
  rival(K, r) { K.put(K.body(`me:${r.car || 'hatch'}`, ORANGE)); },
  bits(K, bits) { const { g } = K; for (const b of bits) { const k = 1 - b.t / b.life, y = K.youY - b.z, r = b.r * (0.5 + k * 0.7); g.globalAlpha = Math.min(1, k * 2) * 0.85; g.fillStyle = b.col; g.beginPath(); g.arc(b.x, y, r, 0, TAU); g.fill(); } },
  litter(K, L, dist) { const { g } = K; g.fillStyle = 'rgba(27,28,32,.42)'; g.beginPath(); for (const b of L) { const y = K.youY - (b.d - dist), r = b.r * 0.7; g.moveTo(b.x + r, y); g.arc(b.x, y, r, 0, TAU); } g.fill(); },
  ring(K, x, y, r, k, col) { const { g } = K; g.strokeStyle = col === '#e8a82a' ? GOLD : col === PAPER ? INK : col; g.globalAlpha = k * 0.8; g.lineWidth = 1 + 9 * k; g.beginPath(); g.arc(x, y, r, 0.3, 5.6); g.stroke(); },
  boom(K, t, seed) { const { g } = K, z = 0.7 + Math.min(1, t * 5) * 0.75; g.rotate(seed); g.globalAlpha = Math.min(1, (1 - t) * 2.4); for (const [c, m] of [[blot(K, 'splash', INK, 70, 0.9), z], [blot(K, 'hot', RED, 48, 0.9), z * 0.95]]) g.drawImage(c, -c.ww * m / 2, -c.hh * m / 2, c.ww * m, c.hh * m); g.fillStyle = INK; g.beginPath(); for (let i = 0; i < 14; i++) { const a = h(i + seed) * TAU, D = (80 + h(i * 3) * 70) * z, r = 3 + h(i * 7) * 6; g.moveTo(Math.cos(a) * D + r, Math.sin(a) * D); g.arc(Math.cos(a) * D, Math.sin(a) * D, r, 0, TAU); } g.fill(); g.globalAlpha = 1; },
  police(K, near, beat) { const { g } = K, y = K.H * (1 - near * 0.95), w = 60 + near * 70; for (const side of [0, 1]) { const c = blot(K, side ? 'blueE' : 'redE', side ? BLUE : RED, 90, 0.85); g.globalAlpha = K.calm ? 0.6 : (side === beat ? 0.95 : 0.4); g.drawImage(c, side ? W + K.ox - w * 0.62 : -K.ox - w * 1.38, y, w * 2, K.H - y + 160); } g.globalAlpha = 1; },
  homeEnd(K, hit, k) { const { g } = K; g.fillStyle = hit ? '#1b1c20' : '#f3e6c8'; g.fillRect(-K.ox - 60, -60, K.vw + 120, K.H + 120); if (k < 0.3) return; const y = K.H * 0.34; if (!hit) { const c = blot(K, 'sun', '#d63a1e', 205, 0.95); g.drawImage(c, W / 2 - 120, y - 160, 240, 240); g.strokeStyle = INK; g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(W / 2 - 96, y + 6); g.quadraticCurveTo(W / 2 - 30, y - 34, W / 2, y - 66); g.quadraticCurveTo(W / 2 + 30, y - 34, W / 2 + 96, y + 6); g.stroke(); g.lineWidth = 5; g.beginPath(); for (const x of [-62, 62]) { g.moveTo(W / 2 + x, y + 4); g.lineTo(W / 2 + x, y + 84); } g.moveTo(W / 2 - 84, y + 86); g.lineTo(W / 2 + 88, y + 84); g.stroke(); } g.fillStyle = hit ? PAPER : INK; g.font = K.font(hit ? 46 : 76); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(hit ? 'ALMOST HOME' : 'HOME', W / 2, y + 180); },
};
export const washTheme = { '--bg': '#26272b', '--ink': '#f6efe0', '--dim': '#b5ad9c', '--blue': '#2c66d8', '--red': '#c8321f', '--gold': '#e8a82a', '--paper': '#f3ebda', '--type': '#1b1c20' };
export const makeWash = (canvas) => makeKit(canvas, S);
