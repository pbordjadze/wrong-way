// Pen plotter. After the Computer Technique Group's drawings (Tokyo, 1968), made on a CalComp 563: a machine that moved
// a pen across a roll of paper. No fills, no greys: tone is lines, closer together or crossed. Four pens in the holder.
import { makeKit, parts, size } from './look-kit.js';
import { trace, ell, box, h, lerp, TAU } from './shapes.js';
import { wrapOn } from './extras.js';
import { write, width } from './letters.js';
import { W, ROAD_L, ROAD_R, LANE, LANES } from './tune.js';

const INK = '#22242c', PAPER = '#faf8f1', RED = '#e0322c', BLUE = '#1f55e0', GOLD = '#e39a00', ORANGE = '#f06a12', GREEN = '#0f8f63', PLUM = '#8a3fa8', TEAL = '#0b87a0';
const REELS = {
  expressway: { bg: PAPER, pen: '#c98a3a', grid: '#dfe8d8', word: '#c9b48e', dyes: [GREEN, PLUM, '#b5541c', TEAL] },
  city: { bg: '#fbf5f2', pen: '#c2405a', grid: '#f1dcdc', word: '#dcaab0', dyes: [TEAL, '#b5541c', GREEN, PLUM] },
  tunnel: { bg: '#eef3ef', pen: '#2c4a44', grid: '#cfded4', word: '#a3bcb0', dyes: [PLUM, '#b5541c', TEAL, GREEN] },
  bridge: { bg: '#f3f8fb', pen: '#2a7fb0', grid: '#d3e4ee', word: '#a5c6d8', dyes: ['#b5541c', GREEN, PLUM, TEAL] },
  suburbs: { bg: '#f8f9f0', pen: '#3f8f4a', grid: '#dcebd2', word: '#b0caa0', dyes: [PLUM, TEAL, '#b5541c', GREEN] },
  home: { bg: '#fff8e6', pen: '#d08a1a', grid: '#f3e4bc', word: '#e0c380', dyes: [GREEN, TEAL, PLUM, '#b5541c'] },
};
const WORDS = { expressway: ['WRONG WAY', 'TURN AROUND', 'SIR THIS IS A ROAD'], city: ['FULLY DRIVERLESS', 'NEXT YEAR', 'TURN AROUND'], tunnel: ['HANDS OFF THE WHEEL', 'THEY TRUST US'], bridge: ['PLEASE STOP', "THEY'RE LATE", 'ALMOST HOME'], suburbs: ['SLOW DOWN', 'THEY LIVE HERE', 'DO YOU'] };
const MAT = { dark: INK, pale: PAPER, window: INK, red: RED, blue: BLUE, gold: GOLD, trim: INK, skin: '#c8783a', steel: '#5a6070', pink: '#e0608a' };

// fill a shape with ruled lines, a apart, at an angle
function hatch(q, p, col, gap, a, w = 1, alpha = 1) {
  q.save(); trace(q, p); q.clip(); const c = Math.cos(a), s = Math.sin(a), R = 100; let x0 = 0, y0 = 0; for (const [x, y] of p) { x0 += x / p.length; y0 += y / p.length; }
  q.strokeStyle = col; q.lineWidth = w; q.globalAlpha = alpha; q.beginPath(); for (let i = -R; i <= R; i += gap) { q.moveTo(x0 + c * -R - s * i, y0 + s * -R + c * i); q.lineTo(x0 + c * R - s * i, y0 + s * R + c * i); } q.stroke(); q.restore();
}
const pen = (q, p, col, w = 1.3, over = 1.4) => { q.strokeStyle = col; q.lineWidth = w; q.lineCap = 'round'; q.lineJoin = 'round'; trace(q, p); q.stroke(); if (over) { const [x, y] = p[0], [u, v] = p[1], d = Math.hypot(u - x, v - y) || 1; q.beginPath(); q.moveTo(x, y); q.lineTo(x - (u - x) / d * over, y - (v - y) / d * over); q.stroke(); } };
const solid = (q, p, col) => { q.fillStyle = col; trace(q, p); q.fill(); };

function bake(q, what, dye, wrecked, K, k) {
  const me = what.startsWith('me') || what.startsWith('rival'), body = dye || (what === 'jumpy' ? GOLD : what.startsWith('rival') ? ORANGE : me ? BLUE : GREEN), list = parts(what, K.wear), z = size(what), ang = me ? 0.78 : { pod: 0.6, jumpy: 0, cop: 0, enforcer: 0.78, vip: 0.4 }[what] ?? 0;
  for (const [m, p] of list) if (m !== 'wrap') { q.strokeStyle = PAPER; q.lineWidth = 5; q.lineJoin = 'round'; trace(q, p); q.stroke(); }
  for (const [m, p, w] of list) {
    if (m === 'wrap') { wrapOn(q, w, p, (g, pts, col) => { solid(g, pts, PAPER); hatch(g, pts, col, 1.5, 0.78, 1.05); pen(g, pts, col, 0.8, 0); }); continue; }
    if (m === 'trim') { pen(q, p, INK, 0.8, 0); continue; }
    const col = m === 'body' ? body : m === 'disc' ? dye || RED : MAT[m]; solid(q, p, PAPER);
    if (wrecked) { pen(q, p, m === 'pale' ? INK : col, 0.8, 3); continue; }
    if (m === 'body' || m === 'disc') { solid(q, p, me ? col : PAPER); if (me) { hatch(q, p, 'rgba(255,255,255,.34)', 2.7, ang, 0.8); } else { q.save(); q.globalAlpha = 0.24; solid(q, p, col); q.restore(); hatch(q, p, col, 2.6, ang, 1.15); } pen(q, p, col, 1.9, me ? 0 : 3.4); } // you are inked solid: every line there is
    else if (m === 'dark') { hatch(q, p, INK, 1.4, -0.78, 1.1); pen(q, p, INK, 1.1); }
    else if (m === 'window') { hatch(q, p, INK, 2.1, 0, 0.9); pen(q, p, INK, 1.1); }
    else if (m === 'pale') pen(q, p, me ? BLUE : INK, me ? 0.6 : 1.2);
    else { q.save(); q.globalAlpha = 0.3; solid(q, p, col); q.restore(); hatch(q, p, col, 1.9, m === 'steel' ? 1.57 : -0.6, 1.1); pen(q, p, col === GOLD ? INK : col, 1.3); }
  }
  if (what === 'lorry' || what === 'tanker') { const b = z.h / 2, a = z.w / 2; pen(q, box(-a - 3, -b - 3, z.w + 6, z.h + 6), INK, 1.8, 6); } // boxed twice: it isn't moving
  if (wrecked) { q.strokeStyle = INK; q.lineWidth = 0.9; q.beginPath(); for (let i = 0; i < 26; i++) { const x = (h(i * 3 + what.length) - 0.5) * z.w * 1.15, y = (h(i * 7) - 0.5) * z.h; i ? q.lineTo(x, y) : q.moveTo(x, y); } q.globalAlpha = 0.6; q.stroke(); q.globalAlpha = 1; } // the pen lost its place
}

function tile(q, id, r, { wrap, TH, l, r: right, sides }) {
  q.fillStyle = r.bg; q.fillRect(l, 0, right - l, TH); q.lineCap = 'round'; const L = (f, col, w, a = 1) => { q.strokeStyle = col; q.lineWidth = w; q.globalAlpha = a; q.beginPath(); f(); q.stroke(); q.globalAlpha = 1; };
  L(() => { for (let y = 0; y < TH; y += 12) { q.moveTo(l, y); q.lineTo(right, y); } for (let x = Math.ceil(l / 12) * 12; x < right; x += 12) { q.moveTo(x, 0); q.lineTo(x, TH); } }, r.grid, 0.6, 0.6); L(() => { for (let y = 0; y < TH; y += 96) { q.moveTo(l, y); q.lineTo(right, y); } }, r.grid, 1.3);
  // the sides: one wave ruled again and again, a little further on each time
  const wave = { expressway: (i, y) => 9 * Math.sin(y * TAU * 8 / TH + i * 0.3) + 4 * Math.sin(y * TAU * 21 / TH - i * 0.5), city: (i, y) => (Math.floor(y / 48) % 2 ? 9 : -4) * (1 - i * 0.03), tunnel: (i, y) => 5 * Math.sin(y * TAU * 32 / TH) * Math.cos(i * 0.4), bridge: (i, y) => 7 * Math.sin(y * TAU * 24 / TH + i * 0.9), suburbs: (i, y) => 8 * Math.abs(Math.sin(y * TAU * 12 / TH + i * 0.12)), home: (i, y) => 10 * Math.sin(y * TAU * 6 / TH + i * 0.22) }[id];
  for (const s of [-1, 1]) L(() => { for (let i = 0; i < (right - ROAD_R) / 3.4; i++) for (let y = 0; y <= TH; y += id === 'city' ? 8 : 6) { const x = (s < 0 ? ROAD_L : ROAD_R) + s * (7 + i * 3.4 + Math.max(-4, wave(i, y)) * Math.min(1, i / 4)); y ? q.lineTo(x, y) : q.moveTo(x, y); } }, r.pen, 0.95, 0.75);
  L(() => { for (let i = 1; i < LANES; i++) for (let y = 0; y < TH; y += 96) for (const o of [-1.3, 1.3]) { q.moveTo(ROAD_L + i * LANE + o, y + 18); q.lineTo(ROAD_L + i * LANE + o, y + 56); } }, INK, 0.8, 0.45);
  for (const x of [ROAD_L, ROAD_R]) { q.fillStyle = r.bg; q.fillRect(x - 4, 0, 8, TH); L(() => { for (const o of [-3, 0, 3]) { q.moveTo(x + o, 0); q.lineTo(x + o, TH); } }, INK, 1); }
  sides(74, (x, side, c, n) => {
    const p = h(n), far = c > 0; if (far) x += side * h(n + 3) * 24; const put = (pts, col, gap, a) => { solid(q, pts, r.bg); hatch(q, pts, col, gap, a, 1); pen(q, pts, col, 1.3, 3); };
    if (id === 'city' && far) put(box(x - 24, -28, 50, 54), [RED, BLUE, INK][Math.floor(p * 3)], 3, p * 3);
    else if (id === 'bridge' && !far) { if (Math.abs(n) % 2) { solid(q, box(x - 7, -7, 14, 14), r.bg); pen(q, box(x - 7, -7, 14, 14), RED, 1.6, 4); hatch(q, box(x - 7, -7, 14, 14), RED, 2.6, 0.78); } }
    else if (id === 'tunnel') { if (!far && Math.abs(n) % 2) { for (const R of [3, 6, 9]) { q.strokeStyle = GOLD; q.lineWidth = 1.2; q.beginPath(); q.arc(x - side * 3, 0, R, 0, TAU); q.stroke(); } } }
    else if (p < (far ? 0.55 : 0.36)) { const R = far ? 20 : 9.5, col = id === 'home' ? '#d08a1a' : id === 'expressway' ? GREEN : p < 0.12 ? RED : GREEN; if ((id === 'suburbs' || id === 'home') && far && p > 0.25) { put([[x - 24, 0], [x, -22], [x + 24, 0], [x + 24, 26], [x - 24, 26]], RED, 3.4, 0.5); return; } solid(q, ell(x, 0, R), r.bg); q.strokeStyle = col; q.lineWidth = 1.1; q.beginPath(); for (let i = 0; i <= 90; i++) { const a = i * 0.42, d = R * (0.62 + 0.38 * Math.sin(a * 2.618)); q.lineTo(x + Math.cos(a) * d, Math.sin(a) * d); } q.stroke(); } // a spirograph, which is what trees are to a plotter
  });
}
const cone = (K, col) => K.stamp(`cone${col}`, 84, 300, (q) => { q.strokeStyle = col; q.lineWidth = 0.95; for (let i = 0; i < 11; i++) { const t = i / 5 - 1; q.globalAlpha = 0.75 - Math.abs(t) * 0.25; q.beginPath(); q.moveTo(t * 9, 150); q.lineTo(t * 38, -148 + Math.abs(t) * 40 + (i % 2) * 46); q.stroke(); } });
const rings = (K, key, col, R, gap, w) => K.stamp(`rings|${key}`, R * 2, R * 2, (q) => { q.strokeStyle = col; q.lineWidth = w; q.beginPath(); for (let r = gap; r < R - 1; r += gap) { q.moveTo(r, 0); q.arc(0, 0, r, 0, TAU); } q.stroke(); }, R > 200 ? Math.min(1.25, K.sc * K.dpr) : undefined);
const sun = (K) => K.stamp('sun', 1240, 1240, (q) => { q.strokeStyle = RED; q.lineWidth = 2.6; q.beginPath(); for (let i = 0; i < 150; i++) { const a = (i / 150) * TAU; q.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); q.lineTo(Math.cos(a) * 900, Math.sin(a) * 900); } q.stroke(); }, 1);
const EYE = { pod: [8, 22], jumpy: [6, 12], lorry: [9.5, 58], tanker: [9.5, 50], enforcer: [8, 19], cop: [8.6, 23], vip: [8.6, 30] };
const PENS = { ink: INK, gold: RED, blue: BLUE, orange: ORANGE };

const S = {
  hides: true, faded: 0.62, soft: 0.3, reels: REELS, words: WORDS, dyes: { jumpy: GOLD }, bake, tile, skid: 'rgba(34,36,44,.34)', barBack: PAPER,
  piece(q, p, col, k) { solid(q, p, PAPER); q.save(); q.globalAlpha = 0.35; solid(q, p, col); q.restore(); hatch(q, p, col, 1.7, 0.78, 1.1); pen(q, p, col === '#fff' || col === '#ffffff' || col === '#fff7e2' ? INK : col, 1.1, 0); q.strokeStyle = INK; q.lineWidth = 0.5; trace(q, p); q.stroke(); },
  colours: { ink: INK, pale: INK, blue: BLUE, red: RED, gold: GOLD, orange: ORANGE, scraps: [GREEN, PLUM, RED, TEAL, INK] },
  width: (t, z) => width(t, z * 0.72),
  text(K, t, x, y, z, role) { const { g } = K, c = z * 0.72; g.strokeStyle = PAPER; write(g, t, x, y - c, c, { align: 0, seed: 1, wobble: 0, passes: 1, line: 0.56 }); g.strokeStyle = PENS[role]; write(g, t, x, y - c, c, { align: 0, seed: 1, wobble: 0, passes: 1, line: 0.17 }); },
  roadWords(K, t, z) { const { g } = K, c = z * 0.72; g.strokeStyle = K.burn > 0.3 ? 'rgba(224,50,44,.5)' : K.reel.word; for (const o of [-3.2, -1.1, 1.1, 3.2]) write(g, t, o, -c, c, { seed: 1, wobble: 0, passes: 1, line: 0.02 }); },
  back(K) { const { g } = K, x = K.s.me.x, y = K.youY; g.globalAlpha = Math.min(1, K.burn); g.fillStyle = '#fff3c4'; g.fillRect(-K.ox - 30, -30, K.vw + 60, K.H + 60); const c = sun(K); for (const a of [0, K.calm ? 0.03 : K.clock * 0.05]) { g.save(); g.translate(x, y); g.rotate(a); g.drawImage(c, -c.ww * 0.75, -c.hh * 0.75, c.ww * 1.5, c.hh * 1.5); g.restore(); } g.fillStyle = INK; for (const e of [ROAD_L, ROAD_R]) for (const o of [-3, 0, 3]) g.fillRect(e + o - 0.6, -30, 1.2, K.H + 60); g.globalAlpha = 1; }, // the same lines twice, one sheet turning on the other
  warm(K, r, todo) { todo.push(() => cone(K, BLUE), () => cone(K, INK), () => sun(K), () => rings(K, 'red', RED, 48, 4, 1.4), () => rings(K, 'blue', BLUE, 48, 4, 1.4), () => rings(K, 'gold', GOLD, 48, 4, 1.4)); },
  car(K, s, c, d) {
    const { g } = K, dye = c.kind === 'pod' ? K.reel.dyes[c.seed % 4] : '', f = d.f;
    if (!d.wrecked && !d.down) { if (c.kind === 'cop') K.put(Math.floor(K.clock * 5 + c.x * 0.02) % 2 ? rings(K, 'red', RED, 48, 4, 1.4) : rings(K, 'blue', BLUE, 48, 4, 1.4)); if (c.kind === 'enforcer') K.put(rings(K, 'red', RED, 48, 4, 1.4)); if (c.kind === 'vip') K.put(rings(K, 'gold', GOLD, 48, 4, 1.4)); }
    K.put(K.body(c.kind, dye, d.wrecked)); if (d.wrecked) return;
    if (d.asleep) { g.globalAlpha = 0.66; K.put(K.flat(c.kind, false, '#d9dbd6')); g.globalAlpha = 1; }
    const [ex, ey] = EYE[c.kind], big = c.kind === 'lorry' || c.kind === 'tanker', R = d.asleep ? 0 : (c.kind === 'jumpy' ? 4 : 4.4) + f * 3 + (c.state === 'bail' ? 2 : 0), px = Math.max(-1, Math.min(1, (d.gaze ?? s.me.x - c.x) / 90)) * (R - 2);
    g.strokeStyle = c.kind === 'enforcer' ? RED : INK; g.lineWidth = 1.5; if (d.asleep) { g.beginPath(); for (const e of [-ex, ex]) { g.moveTo(e - 4, ey); g.lineTo(e + 4, ey); } g.stroke(); return; }
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-ex + R, ey); g.arc(-ex, ey, R, 0, big ? Math.PI : TAU); g.closePath(); g.moveTo(ex + R, ey); g.arc(ex, ey, R, 0, big ? Math.PI : TAU); g.closePath(); g.fill(); g.stroke(); g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(-ex + px, ey + 1, 1.8, 0, TAU); g.arc(ex + px, ey + 1, 1.8, 0, TAU); g.fill();
    if (c.state === 'bail') { g.strokeStyle = RED; g.lineWidth = 1.8; g.beginPath(); for (const e of [-1, 1]) for (const o of [0, 4]) { g.moveTo(e * (7 + o), -33); g.lineTo(e * (8 + o * 1.4), -45); } g.stroke(); }
  },
  nerve(K, x, y, f) { const { g } = K, R = lerp(66, 38, f); g.strokeStyle = f > 0.6 ? RED : INK; g.lineWidth = 1.4; g.beginPath(); for (const o of [0, 3.4, 6.8]) { const a = TAU * Math.max(0.2, f); g.moveTo(x, y - R - o); g.arc(x, y, R + o, -1.57, -1.57 + a * (1 - o * 0.02)); } g.stroke(); },
  wheel(K, x, y, part) { const { g } = K; y -= 8; g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 1.3; g.beginPath(); g.arc(x, y, 12.5, 0, TAU); g.fill(); g.stroke(); g.strokeStyle = part < 0 ? INK : BLUE; g.beginPath(); if (part < 0) { const a = Math.floor(K.clock * 10) * 0.6; for (let i = 0; i < 3; i++) { g.moveTo(x, y); g.lineTo(x + Math.cos(a + i * 0.3) * 10, y + Math.sin(a + i * 0.3) * 10); } } else for (let i = 0; i < 24 * part; i++) { const a = -1.57 + (i / 24) * TAU; g.moveTo(x + Math.cos(a) * 3, y + Math.sin(a) * 3); g.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10); } g.stroke(); },
  you(K, s, what, d) {
    const { g } = K, gold = K.burn > 0.3; if (d.alive) {
      const L = 210 + d.chain * 80; g.drawImage(cone(K, gold ? INK : BLUE), -42, -L, 84, L - 24);
      const F = d.chain * 86, t = K.clock * 26; if (d.chain > 0.04) for (const [ph, col] of [[0, gold ? RED : BLUE], [2.1, gold ? ORANGE : RED], [4.2, INK]]) { g.strokeStyle = col; g.lineWidth = 1.7; g.beginPath(); for (let i = 0; i <= 14; i++) { const u = i / 14, y = 27 + u * (14 + F), x = Math.sin(u * 13 - t + ph) * (3 + 7 * (1 - u)); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); } // three pens plaiting
      if (s.me.inv > 0 && s.burn <= 0) { g.strokeStyle = BLUE; g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = (i / 60) * TAU + K.clock, R = 44 + 4 * Math.sin(a * 12 + K.clock * 9); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } g.stroke(); }
    }
    g.save(); g.rotate(d.a); K.put(K.body(what, s.paint || '', d.dead)); g.restore();
  },
  rival(K, r) { K.put(K.body(`me:${r.car || 'hatch'}`, ORANGE)); },
  bits(K, bits) { const { g } = K; g.lineWidth = 1.5; g.lineCap = 'round'; for (const b of bits) { const k = 1 - b.t / b.life, c = Math.cos(b.a) * b.r * 1.7, s = Math.sin(b.a) * b.r * 1.7, y = K.youY - b.z; g.globalAlpha = Math.min(1, k * 2.4); g.strokeStyle = b.col; g.beginPath(); g.moveTo(b.x - c, y - s); g.lineTo(b.x + c, y + s); g.stroke(); } },
  litter(K, L, dist) { const { g } = K; g.strokeStyle = INK; g.lineWidth = 0.9; g.globalAlpha = 0.6; g.beginPath(); for (const b of L) { const y = K.youY - (b.d - dist), c = Math.cos(b.a) * b.r, s = Math.sin(b.a) * b.r; g.moveTo(b.x - c, y - s); g.lineTo(b.x + c, y + s); } g.stroke(); g.globalAlpha = 1; },
  ring(K, x, y, r, k, col) { const { g } = K; g.strokeStyle = col; g.globalAlpha = Math.min(1, k * 2); g.lineWidth = 1.3; g.beginPath(); for (let i = 0; i < 1 + k * 4; i++) { const R = Math.max(1, r - i * 4); g.moveTo(x + R, y); g.arc(x, y, R, 0, TAU); } g.stroke(); },
  boom(K, t, seed) { const { g } = K, z = Math.min(1, t * 5) * (1 - Math.max(0, t - 0.65) * 2.6); if (z <= 0) return; g.beginPath(); for (let i = 0; i < 28; i++) { const a = (i / 28) * TAU + seed, d = 142 * z * (i % 2 ? 0.62 : 0.9 + h(i + seed) * 0.2); g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.closePath(); g.fillStyle = '#fff3c4'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); for (const [col, n, R0, R1, o] of [[RED, 60, 46, 104, 0], [ORANGE, 44, 14, 70, 0.05]]) { g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + o + seed, k = R1 * z * (0.7 + h(i + seed) * 0.4); g.moveTo(Math.cos(a) * R0 * z, Math.sin(a) * R0 * z); g.lineTo(Math.cos(a) * k, Math.sin(a) * k); } g.stroke(); } },
  police(K, near, beat) { const { g } = K, top = K.H * (1 - near * 1.02), n = 4 + Math.round(near * 9); for (const side of [0, 1]) { g.strokeStyle = (side + beat) % 2 ? RED : BLUE; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < n; i++) { for (let y = K.H + 20, j = 0; y > top + i * 14; y -= 24, j++) { const x = (i * 5.4 + 3 + (j % 2 ? 7 : 0)), X = side ? W + K.ox - x : -K.ox + x; j ? g.lineTo(X, y) : g.moveTo(X, y); } } g.stroke(); } },
  homeEnd(K, hit, k) { const { g } = K; g.fillStyle = hit ? '#22242c' : '#fff8e6'; g.fillRect(-K.ox - 60, -60, K.vw + 120, K.H + 120); if (k < 0.3) return; const y = K.H * 0.34; if (!hit) { g.strokeStyle = RED; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < 12; i++) { g.moveTo(W / 2 - 92 + i * 7.6, y); g.lineTo(W / 2, y - 78 + i * 6.4); g.lineTo(W / 2 + 92 - i * 7.6, y); } g.stroke(); g.strokeStyle = INK; g.beginPath(); for (let i = 0; i < 12; i++) { g.moveTo(W / 2 - 70, y + 6 + i * 7); g.lineTo(W / 2 - 16, y + 6 + i * 7); g.moveTo(W / 2 + 16, y + 6 + i * 7); g.lineTo(W / 2 + 70, y + 6 + i * 7); } g.stroke(); g.strokeStyle = BLUE; g.strokeRect(W / 2 - 14, y + 34, 28, 52); } g.strokeStyle = hit ? '#faf8f1' : INK; const z = hit ? 32 : 56; write(g, hit ? 'ALMOST HOME' : 'HOME', W / 2, y + 122, z, { wobble: 0, passes: 1, line: 0.14 }); },
};
export const plotTheme = { '--bg': '#22242c', '--ink': '#faf8f1', '--dim': '#a7abb8', '--blue': '#2f66f0', '--red': '#e0322c', '--gold': '#f0a81a', '--paper': '#faf8f1', '--type': '#22242c' };
export const makePlot = (canvas) => makeKit(canvas, S);
