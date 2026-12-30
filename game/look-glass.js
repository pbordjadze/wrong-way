// Stained light. After Noburō Ōfuji's coloured cellophane, lit from behind (The Whale, 1952), and Lotte Reiniger's
// black card on a lit table (The Adventures of Prince Achmed, 1926). Whatever yields is glass: light comes through it,
// falls on the road ahead of it in its own colour, and it breaks. Whatever doesn't yield is black card, and lets
// nothing through but a slit.
import { makeKit, parts, size } from './look-kit.js';
import { trace, ell, box, rr, h, lerp, TAU } from './shapes.js';
import { wrapOn } from './extras.js';
import { W, ROAD_L, ROAD_R, LANE, LANES } from './tune.js';
import { clamp } from './sim.js';

const INK = '#170b1c', LIGHT = '#fffbe8', RED = '#f0202e', BLUE = '#1e6bff', GOLD = '#ffc928', ORANGE = '#ff7a1a';
const REELS = {
  expressway: { bg: '#b8471d', road: '#f7bd62', gels: ['#ffd98a', '#f59a4a', '#f7c9a0', '#f2a93b'], verge: '#c95322', verge2: '#e98a2e', word: '#c06a1c', dyes: ['#12a08c', '#b3123f', '#7a2fb0', '#5f9a16'] },
  city: { bg: '#4a1560', road: '#e79ac0', gels: ['#f7b8c8', '#b98be0', '#f59a9a', '#d58ae0'], verge: '#5a1a78', verge2: '#a02a84', word: '#a34a90', dyes: ['#0f9a9a', '#e8641a', '#7a22b8', '#c21444'] },
  tunnel: { bg: '#04231f', road: '#3fae94', gels: ['#6fd0a8', '#4aa8b0', '#8fd08a', '#5ab8a0'], verge: '#07332d', verge2: '#0f5a48', word: '#c8f5dc', dyes: ['#ffb02e', '#ff6f5a', '#d8e84a', '#ff8ad0'] },
  bridge: { bg: '#0c4a86', road: '#a9e0e6', gels: ['#c8f0e0', '#8ccbe8', '#d8ecf7', '#9fdccc'], verge: '#0f5aa0', verge2: '#1c8fc0', word: '#4a9ab0', dyes: ['#e8501e', '#b81866', '#5f8f12', '#8a2cc0'] },
  suburbs: { bg: '#7a1650', road: '#ffa27a', gels: ['#ffc08a', '#f57a8a', '#ffb0a8', '#f5a04a'], verge: '#8c1c58', verge2: '#d83a5c', word: '#cf5a4a', dyes: ['#0c8f96', '#6a24a8', '#9a1038', '#4f8a1a'] },
  home: { bg: '#c0601a', road: '#ffd27a', gels: ['#ffe6a0', '#ffb85a', '#ffd8b0', '#ffc24a'], verge: '#c8661c', verge2: '#f0a030', word: '#cc8426', dyes: ['#12a08c', '#b3123f', '#7a2fb0', '#5f9a16'] },
};
const WORDS = { expressway: ['WRONG WAY', 'TURN AROUND', 'NOT THIS WAY'], city: ['FULLY DRIVERLESS', 'NEXT YEAR', 'MIND THE GLASS'], tunnel: ['HANDS OFF THE WHEEL', 'THEY TRUST US'], bridge: ['PLEASE STOP', "THEY'RE FRAGILE", 'ALMOST HOME'], suburbs: ['SLOW DOWN', 'THEY LIVE HERE', 'DO YOU'] };
const GEL = { red: RED, blue: BLUE, gold: GOLD, pale: '#fff4cf', skin: '#ffc28f', pink: '#ff9fc0', window: '#fff1b8', steel: '#ffffff' };

const mix = (a, b, k) => { const p = (s, i) => parseInt(s.slice(i, i + 2), 16); return `rgb(${[1, 3, 5].map((i) => Math.round(lerp(p(a, i), p(b, i), k))).join(',')})`; };
function pane(q, pts, col, lead = 2.4, lit = 0.55) { // one piece of glass: brightest in the middle, held in black lead
  let x0 = 99, x1 = -99, y0 = 99, y1 = -99; for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.max(x1 - x0, y1 - y0) * 0.62, gr = q.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, mix(col, '#fffbe8', lit)); gr.addColorStop(0.55, mix(col, '#fffbe8', lit * 0.25)); gr.addColorStop(1, mix(col, '#170b1c', 0.18));
  trace(q, pts); q.fillStyle = gr; q.fill(); if (lead) { q.strokeStyle = INK; q.lineWidth = lead; q.lineJoin = 'round'; q.stroke(); }
}
const card = (q, pts) => { trace(q, pts); q.fillStyle = INK; q.fill(); };
function bake(q, what, dye, wrecked, K) {
  const me = what.startsWith('me') || what.startsWith('rival'), list = parts(what, K.wear), own = dye || (what === 'jumpy' ? '#ffd21f' : me ? BLUE : '#12a08c'), z = size(what), a = z.w / 2, b = z.h / 2;
  if (me) for (const [m, p] of list.filter(([n]) => n !== 'skin' && n !== 'wrap')) { trace(q, p); q.strokeStyle = '#ffffff'; q.lineWidth = 7; q.lineJoin = 'round'; q.stroke(); }
  if (what === 'lorry' || what === 'tanker') { // card: nothing gets through
    const cab = b - (what === 'lorry' ? 34 : 32); for (const [m, p] of list) if (m === 'pale' || m === 'red' || m === 'steel' || m === 'dark') if (!(m === 'pale' && what === 'tanker')) card(q, p);
    if (what === 'lorry') { for (const k of [0.18, 0.36, 0.54, 0.72]) pane(q, box(-a + 6, lerp(-b, cab, k), a * 2 - 12, 4), '#ffe9a8', 0, 0.6); }
    else { const m = (-b + cab - 5) / 2; for (const y of [-b + 15, cab - 24]) pane(q, box(-a + 3, y, a * 2 - 6, 6), RED, 0, 0.3); pane(q, [[0, m - 15], [14, m], [0, m + 15], [-14, m]], '#ff3b1e', 0, 0.7); card(q, [[-2, m - 8], [2, m - 8], [1.2, m + 2], [-1.2, m + 2]]); card(q, ell(0, m + 6, 1.8, 1.8, 8)); }
    pane(q, [[-a + 6, b - 13], [a - 6, b - 13], [a - 8, b - 20], [-a + 8, b - 20]], '#ffe9a8', 0, 0.4);
  } else if (what === 'enforcer') { for (const [m, p] of list) if (m === 'dark') card(q, p); for (const [m, p] of list) if (m === 'red') pane(q, p, RED, 1.4, 0.35); card(q, box(-7.5, -9.4, 15, 4.8)); }
  else if (what === 'cop') { card(q, rr(-a, -b, a * 2, b * 2, 7, 11)); pane(q, rr(-a + 4, -b + 4, a * 2 - 8, 13, 4, 2), '#ffffff', 0, 0.8); pane(q, rr(-a + 4, b - 18, a * 2 - 8, 14, 2, 8), '#ffffff', 0, 0.8); pane(q, box(-15, -8, 14.5, 13), RED, 0, 0.4); pane(q, box(0.5, -8, 14.5, 13), BLUE, 0, 0.4); }
  else for (const [m, p, w] of list) { if (m === 'wrap') { wrapOn(q, w, p, (g, pts, col) => pane(g, pts, col, 1.3, 0.35)); trace(q, p); q.strokeStyle = INK; q.lineWidth = 2.8; q.stroke(); continue; } if (m === 'dark' || m === 'trim') { if (m === 'dark' && what === 'me:hearse' && p === list[4]?.[1]) pane(q, p, '#4a3a78', 2.4, 0.2); else card(q, p); continue; } pane(q, p, m === 'body' ? own : m === 'disc' ? dye || RED : GEL[m] || '#fff4cf', m === 'body' || m === 'disc' ? 2.8 : m === 'gold' && what === 'vip' ? 2.4 : 1.5, m === 'body' ? 0.5 : 0.65); }
  if (wrecked) { // it broke. light comes through the cracks now
    q.save(); q.globalCompositeOperation = 'source-atop'; q.fillStyle = 'rgba(23,11,28,.26)'; q.fillRect(-60, -90, 120, 180); q.globalCompositeOperation = 'destination-out'; q.lineCap = 'round'; const cx = (h(what.length) - 0.5) * 10, cy = (h(what.length + 3) - 0.5) * 20;
    for (let i = 0; i < 7; i++) { const g1 = (i / 7) * TAU + h(i) * 0.6; q.lineWidth = 3 - (i % 3) * 0.7; q.beginPath(); q.moveTo(cx, cy); q.lineTo(cx + Math.cos(g1) * 18, cy + Math.sin(g1) * 22); q.lineTo(cx + Math.cos(g1 + 0.25) * 90, cy + Math.sin(g1 + 0.25) * 110); q.stroke(); }
    trace(q, [[cx - 6, cy - 7], [cx + 7, cy - 3], [cx + 1, cy + 9]]); q.fill(); q.restore();
  }
}
// the colour a car's glass throws on the road ahead of it (a shadow with the thing casting it out of the picture: Safari has no canvas filters)
const cast = (K, what, col) => { const z = size(what); return K.stamp(`cast|${what}|${col}`, z.w + 40, z.h + 70, (q, k) => { q.save(); q.shadowColor = col; q.shadowBlur = 9 * k; q.shadowOffsetX = 400 * k; q.translate(-400, 0); trace(q, rr(-z.w / 2 + 1, -z.h / 2 - 6, z.w - 2, z.h + 20, 10, 16)); q.fill(); q.restore(); }, Math.min(1.6, K.sc * K.dpr)); };

function tree(q, x, y, R, n) { // Reiniger's leaves, cut one by one
  q.fillStyle = INK; q.beginPath(); for (let i = 0; i < 26; i++) { const a = h(n + i * 1.3) * TAU, d = Math.sqrt(h(n + i * 2.1)) * R, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, s = 4 + h(n + i) * 5; q.moveTo(px - Math.cos(a) * s, py - Math.sin(a) * s); q.quadraticCurveTo(px + Math.sin(a) * s * 0.7, py - Math.cos(a) * s * 0.7, px + Math.cos(a) * s * 1.3, py + Math.sin(a) * s * 1.3); q.quadraticCurveTo(px - Math.sin(a) * s * 0.7, py + Math.cos(a) * s * 0.7, px - Math.cos(a) * s, py - Math.sin(a) * s); } q.fill();
}
function tile(q, id, r, { K, wrap, TH, l, r: right, sides }) {
  const wide = right - l, dark = id === 'tunnel';
  q.fillStyle = r.verge; q.fillRect(l, 0, wide, TH);
  for (let i = 0; i < wide * TH / 9000; i++) wrap(h(i * 2.3) * TH, 160, () => { const x = l + h(i * 1.7) * wide, s = 34 + h(i) * 60; trace(q, [[x - s, -s * h(i + 2)], [x + s * h(i + 4), -s], [x + s, s * h(i + 1)], [x - s * 0.4, s]]); q.fillStyle = h(i + 9) > 0.5 ? r.verge2 : r.bg; q.globalAlpha = 0.4; q.fill(); q.globalAlpha = 1; });
  q.save(); q.beginPath(); q.rect(ROAD_L, 0, ROAD_R - ROAD_L, TH); q.clip(); q.fillStyle = r.road; q.fillRect(ROAD_L, 0, ROAD_R - ROAD_L, TH);
  // the road: sheets of cellophane, each laid across the last, darker where they lap
  for (let i = 0; i < 22; i++) wrap(i * (TH / 22) + h(i) * 40, 330, () => { const s = i % 2 ? 1 : -1, x = W / 2 + (h(i * 3) - 0.5) * 420, w = 120 + h(i * 5) * 150, t = 120 + h(i * 7) * 130, p = [[x - w, -t + s * 40], [x + w * 0.9, -t * 0.7 - s * 40], [x + w, t * 0.8], [x - w * 0.8, t + s * 20]]; q.globalCompositeOperation = 'multiply'; q.globalAlpha = dark ? 0.75 : 0.5; trace(q, p); q.fillStyle = r.gels[i % 4]; q.fill(); q.globalCompositeOperation = 'source-over'; q.globalAlpha = dark ? 0.16 : 0.42; q.strokeStyle = LIGHT; q.lineWidth = 1.2; q.stroke(); });
  q.globalAlpha = 1;
  // where the lamp under the table shines through hardest
  for (let i = 0; i < 6; i++) wrap(i * 256 + 90, 230, () => { const x = dark ? (i % 2 ? ROAD_R - 6 : ROAD_L + 6) : W / 2 + (h(i * 11) - 0.5) * 260, R = dark ? 170 : 210, gr = q.createRadialGradient(x, 0, 0, x, 0, R); gr.addColorStop(0, dark ? 'rgba(255,214,110,.62)' : 'rgba(255,253,236,.62)'); gr.addColorStop(1, 'rgba(255,253,236,0)'); q.fillStyle = gr; q.fillRect(x - R, -R, R * 2, R * 2); });
  // creases in the cellophane
  q.lineWidth = 0.9; for (let i = 0; i < 46; i++) wrap(h(i * 4.1) * TH, 90, () => { const x = ROAD_L + h(i * 6.7) * 372, a = h(i * 8.3) * TAU, s = 24 + h(i) * 60; q.strokeStyle = i % 3 ? 'rgba(255,255,255,.4)' : 'rgba(80,20,40,.16)'; q.beginPath(); q.moveTo(x, 0); q.lineTo(x + Math.cos(a) * s, Math.sin(a) * s); q.lineTo(x + Math.cos(a + 0.5) * s * 1.5, Math.sin(a + 0.5) * s * 1.5); q.stroke(); });
  if (id === 'bridge') { q.fillStyle = 'rgba(12,50,90,.2)'; for (let i = 0; i < 4; i++) wrap(i * 384, 300, () => { for (let j = 0; j < 5; j++) trace(q, [[ROAD_L, j * 44], [ROAD_R, 170 + j * 16], [ROAD_R, 175 + j * 16], [ROAD_L, 6 + j * 44]]), q.fill(); }); }
  q.restore();
  for (let i = 1; i < LANES; i++) for (let y = 0; y < TH; y += 96) { const x = ROAD_L + i * LANE, yy = y + 18; q.fillStyle = dark ? 'rgba(255,250,220,.16)' : 'rgba(255,255,255,.22)'; q.fillRect(x - 5, yy - 3, 10, 46); q.fillStyle = dark ? '#fff2c0' : 'rgba(255,255,255,.86)'; q.fillRect(x - 2, yy, 4, 40); }
  for (const x of [ROAD_L, ROAD_R]) { q.fillStyle = INK; q.fillRect(x - 4, 0, 8, TH); }
  sides(74, (x, side, c, n) => {
    const p = h(n), far = c > 0, wx = far ? x + side * (h(n + 3) * 20 + 8) : x;
    if (id === 'expressway' || id === 'home') { if (id === 'home' && far && p < 0.4) house(q, wx, n); else if (p < 0.72) tree(q, far ? wx : wx + side * 2, 0, far ? 34 : 15, n); }
    else if (id === 'city') { const w = far ? 34 : 12; q.fillStyle = INK; q.fillRect(wx - w, -36, w * 2, 70 - h(n + 2) * 12); for (let i = 0; i < (far ? 12 : 4); i++) if (h(n + i * 7) > 0.35) { q.fillStyle = [GOLD, '#ff6f9a', '#ffe9a8', '#4fd8d0'][Math.floor(h(n + i * 3) * 4)]; const cols = far ? 4 : 2; q.fillRect(wx - w + 4 + (i % cols) * (far ? 16 : 11), -30 + Math.floor(i / cols) * 20, far ? 9 : 7, 12); } }
    else if (id === 'tunnel') { q.fillStyle = INK; q.fillRect(x - 15, -37, 30, 12); if (!far && Math.abs(n) % 2 === 0) { const gr = q.createRadialGradient(x, 6, 0, x, 6, 24); gr.addColorStop(0, '#fffbe0'); gr.addColorStop(0.3, GOLD); gr.addColorStop(1, 'rgba(255,190,40,0)'); q.fillStyle = gr; q.fillRect(x - 24, -18, 48, 48); } }
    else if (id === 'bridge') { if (!far) { q.strokeStyle = INK; q.lineWidth = 4; q.beginPath(); q.moveTo(x - 9, -37); q.lineTo(x + 9, 0); q.lineTo(x - 9, 37); q.moveTo(x + 9, -37); q.lineTo(x - 9, 0); q.lineTo(x + 9, 37); q.stroke(); q.fillStyle = INK; q.fillRect(x + side * 10 - 2, -38, 4, 76); } else { q.strokeStyle = 'rgba(220,250,255,.5)'; q.lineWidth = 2.4; q.beginPath(); for (let j = 0; j < 3; j++) { q.moveTo(wx - 24, -20 + j * 18); q.quadraticCurveTo(wx - 12, -30 + j * 18, wx, -20 + j * 18); q.quadraticCurveTo(wx + 12, -10 + j * 18, wx + 24, -20 + j * 18); } q.stroke(); } }
    else if (far && p < 0.55) house(q, wx, n); else tree(q, far ? wx : wx + side * 2, 0, far ? 26 : 13, n);
  });
}
function house(q, x, n) { q.fillStyle = INK; trace(q, [[x - 26, -4], [x, -32], [x + 26, -4], [x + 20, -4], [x + 20, 26], [x - 20, 26], [x - 20, -4]]); q.fill(); for (const [dx, i] of [[-12, 0], [4, 1]]) { q.fillStyle = h(n + i) > 0.3 ? GOLD : '#ff8a5a'; q.fillRect(x + dx, 3, 9, 11); } }

function eyes(g, c, d) { // two holes in the card, and how wide they are is how it feels
  const w = c.kind === 'jumpy' ? 6 : 9, y = { pod: 21, jumpy: 12, vip: 27 }[c.kind]; if (y === undefined || d.wrecked) return;
  const o = d.asleep ? 0.8 : 3.1 + d.f * 5 + (c.state === 'bail' ? 3 : 0), R = Math.min(w - 0.8, 4.8 + d.f * 2.6);
  g.fillStyle = INK; g.beginPath(); for (const e of [-1, 1]) { g.moveTo(e * w + R + 2, y); g.ellipse(e * w, y, R + 2, o + 2, 0, 0, TAU); } g.fill(); g.fillStyle = d.asleep ? '#cbb8d0' : '#ffffff'; g.beginPath(); for (const e of [-1, 1]) { g.moveTo(e * w + R, y); g.ellipse(e * w, y, R, o, 0, 0, TAU); } g.fill();
}
const petals = (g, R, n, inner, cols, turn, lead) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + turn, w = Math.PI / n; g.beginPath(); g.moveTo(Math.cos(a - w) * inner, Math.sin(a - w) * inner); g.quadraticCurveTo(Math.cos(a - w) * R, Math.sin(a - w) * R, Math.cos(a) * R * 1.1, Math.sin(a) * R * 1.1); g.quadraticCurveTo(Math.cos(a + w) * R, Math.sin(a + w) * R, Math.cos(a + w) * inner, Math.sin(a + w) * inner); g.closePath(); g.fillStyle = cols[i % cols.length]; g.fill(); g.strokeStyle = INK; g.lineWidth = lead; g.stroke(); } };

const S = {
  hides: true, piece: (q, p, col) => pane(q, p, col, 1.1, 0.45), soft: 0.5,
  reels: REELS, words: WORDS, dyes: { jumpy: '#ffd21f' }, bake, tile, skid: 'rgba(23,11,28,.42)', barBack: 'rgba(23,11,28,.85)',
  colours: { ink: INK, pale: '#ffffff', blue: '#5a9bff', red: RED, gold: GOLD, orange: ORANGE, scraps: ['#12a08c', '#f0202e', '#7a2fb0', '#ffc928', '#ff7a1a'] },
  back(K, s) { // a long chain: nothing between you and the lamp
    const { g } = K, x = s.me.x, y = K.youY, R = Math.max(K.H, K.vw) + 60; g.globalAlpha = K.burn; K.put(K.stamp('lamp', R * 2, R * 2, (q) => { const gr = q.createRadialGradient(0, 0, 20, 0, 0, K.H * 0.95); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.3, '#fff3b0'); gr.addColorStop(0.68, '#ffc63a'); gr.addColorStop(1, '#f5761e'); q.fillStyle = gr; q.fillRect(-R, -R, R * 2, R * 2); }, 0.3), x, y);
    const o = ((s.dist % 96) + 96) % 96; g.fillStyle = 'rgba(200,80,20,.4)'; for (let i = 1; i < LANES; i++) for (let q = o - 96; q < K.H; q += 96) g.fillRect(ROAD_L + i * LANE - 2, q + 18, 4, 40); g.fillStyle = INK; for (const e of [ROAD_L, ROAD_R]) g.fillRect(e - 4, -30, 8, K.H + 60); g.globalAlpha = 1;
  },
  under(K, s, c, d) { // coloured light thrown forward, or a plain shadow
    const { g } = K, soft = c.kind === 'pod' || c.kind === 'jumpy' || c.kind === 'vip'; g.save(); g.rotate(-d.a);
    if (soft && !d.asleep) { const col = c.kind === 'pod' ? K.reel.dyes[c.seed % 4] : c.kind === 'vip' ? '#ffb400' : '#ffd21f'; g.globalAlpha = d.wrecked ? 0.28 : 0.5; K.put(cast(K, c.kind, col), 3, 20); }
    else { g.globalAlpha = 0.3; K.put(cast(K, c.kind, INK), 4, 8); } g.restore();
  },
  car(K, s, c, d) {
    const { g } = K, dye = c.kind === 'pod' ? K.reel.dyes[c.seed % 4] : '', soft = c.kind === 'pod' || c.kind === 'jumpy';
    if (c.kind === 'enforcer' && !d.wrecked) { const k = 1 + Math.sin(K.clock * 9) * 0.08; g.save(); g.rotate(K.clock * 1.4); g.scale(k, k); K.put(K.stamp('shards', 124, 124, (q) => { for (let i = 0; i < 11; i++) { q.save(); q.rotate((i / 11) * TAU); pane(q, [[-8, -26], [(h(i) - 0.5) * 8, -50 - h(i + 4) * 9], [8, -26]], i % 2 ? RED : '#ff5236', 2.4, 0.3); q.restore(); } })); g.restore(); }
    if (c.kind === 'vip' && !d.wrecked) { g.save(); g.rotate(K.clock * 0.7); g.globalAlpha = 0.9; K.put(K.stamp('halo', 124, 124, (q) => petals(q, 54, 12, 20, ['#ffe27a', GOLD, '#fff6cf'], 0, 1.8))); g.restore(); }
    if (c.kind === 'cop' && !d.wrecked) { g.fillStyle = Math.floor(K.clock * 5 + c.x * 0.02) % 2 ? RED : BLUE; g.globalAlpha = 0.4; g.beginPath(); g.arc(0, 0, 44, 0, TAU); g.fill(); g.globalAlpha = 1; }
    K.put(K.body(c.kind, dye, d.wrecked)); if (K.burn > 0.05 && soft) { g.globalAlpha = K.burn * (d.wrecked ? 0.5 : 0.82); K.put(K.flat(c.kind, d.wrecked, INK)); g.globalAlpha = 1; }
    if (d.asleep) { g.globalAlpha = 0.55; K.put(K.flat(c.kind, false, '#5a4468')); g.globalAlpha = 1; } eyes(g, c, d);
  },
  nerve(K, x, y, f) { // a ring of glass, a pane at a time, until it closes
    const { g } = K, R = lerp(68, 38, f), n = 8, on = Math.max(1, Math.ceil(f * n)); g.save(); g.translate(x, y); for (const [col, w, e] of [[INK, 11, 0], [f > 0.6 ? '#ff4a3a' : '#fff6c8', 6, 0.07]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (let i = 0; i < on; i++) { const a = -1.57 + (i / n) * TAU; g.moveTo(Math.cos(a + e) * R, Math.sin(a + e) * R); g.arc(0, 0, R, a + e, a + TAU / n - e); } g.stroke(); } g.restore();
  },
  wheel(K, x, y, part) { const { g } = K; y -= 6; g.fillStyle = INK; g.beginPath(); g.arc(x, y, 14.5, 0, TAU); g.fill(); g.fillStyle = '#7f6a92'; g.beginPath(); g.arc(x, y, 11, 0, TAU); g.fill(); g.fillStyle = '#ffffff'; const a = part < 0 ? K.clock * 8 : -1.57; g.beginPath(); g.moveTo(x, y); g.arc(x, y, 11, a, a + (part < 0 ? 1.7 : TAU * part)); g.fill(); g.fillStyle = INK; for (let i = 0; i < 4; i++) { g.save(); g.translate(x, y); g.rotate(i * 0.785); g.fillRect(-12, -0.7, 24, 1.4); g.restore(); } },
  you(K, s, what, d) {
    const { g } = K, on = K.burn > 0.3, paint = s.paint || BLUE;
    if (d.alive) {
      const L = 210 + d.chain * 90; g.drawImage(K.stamp('beam', 76, 300, (q) => { const gr = q.createLinearGradient(0, 150, 0, -150); gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = gr; q.beginPath(); q.moveTo(-9, 150); q.lineTo(9, 150); q.lineTo(37, -150); q.lineTo(-37, -150); q.fill(); }, 1), -38, -L, 76, L - 22);
      if (d.chain > 0.04) { const F = 20 + d.chain * 62, n = K.boil; for (const [col, z, w] of [[INK, 1.06, 13], [on ? RED : '#1048d8', 1, 10], [on ? ORANGE : '#3aa0ff', 0.68, 7], [on ? '#fff3b0' : '#d8f4ff', 0.38, 4]]) { g.fillStyle = col; g.beginPath(); g.moveTo(-w, 22); g.quadraticCurveTo(-w * 1.2, 24 + F * z * 0.5, (h(n) - 0.5) * 8, 24 + F * z * (0.85 + h(n + 1) * 0.25)); g.quadraticCurveTo(w * 1.2, 24 + F * z * 0.5, w, 22); g.fill(); } }
      if (s.me.inv > 0 && s.burn <= 0) { for (const [c, w] of [[INK, 7], ['#ffffff', 3.6]]) { g.strokeStyle = c; g.lineWidth = w; g.setLineDash([13, 7]); g.beginPath(); g.arc(0, 0, 45, 0, TAU); g.stroke(); } g.setLineDash([]); }
    }
    g.save(); g.rotate(d.a); g.globalAlpha = 0.5; K.put(cast(K, what, paint), 0, d.him ? 0 : 6); g.globalAlpha = 1; K.put(K.body(what, s.paint || '', d.dead)); g.restore();
  },
  rival(K, r) { K.put(K.body(`me:${r.car || 'hatch'}`, ORANGE)); },
  bits(K, bits) { const { g } = K; for (const b of bits) { const k = 1 - b.t / b.life, c = Math.cos(b.a) * b.r * 1.25, s = Math.sin(b.a) * b.r * 1.25, y = K.youY - b.z; g.globalAlpha = Math.min(1, k * 3); g.fillStyle = b.col; g.beginPath(); g.moveTo(b.x + c * 1.5, y + s * 1.5); g.lineTo(b.x - s, y + c); g.lineTo(b.x - c * 1.2, y - s * 1.2); g.fill(); } },
  litter(K, L, dist) { const { g } = K; g.save(); g.globalAlpha = 0.8; for (const b of L) { const y = K.youY - (b.d - dist), c = Math.cos(b.a) * b.r * 1.5, s = Math.sin(b.a) * b.r * 1.5; g.fillStyle = b.col; g.beginPath(); g.moveTo(b.x + c * 1.4, y + s * 1.4); g.lineTo(b.x - s, y + c); g.lineTo(b.x - c, y - s); g.fill(); } g.restore(); },
  ring(K, x, y, r, k, col) { const { g } = K; g.globalAlpha = Math.min(1, k * 1.5); g.beginPath(); g.arc(x, y, r, 0, TAU); g.strokeStyle = INK; g.lineWidth = 8 * k + 2; g.stroke(); g.strokeStyle = col === INK ? '#fff6c8' : col; g.lineWidth = 4 * k + 0.6; g.stroke(); },
  boom(K, t, seed) { const { g } = K, z = Math.min(1, t * 5), a = 1 - Math.max(0, t - 0.6) * 2.5; g.globalAlpha = a; petals(g, 142 * z, 16, 70 * z, [RED, '#c01058', ORANGE], seed + t * 0.5, 4); petals(g, 100 * z, 12, 40 * z, [GOLD, ORANGE], seed - t * 0.8, 3.4); petals(g, 58 * z, 8, 6, ['#fffbe0', '#ffe27a'], seed + t, 3); g.globalAlpha = 1; },
  text(K, t, x, y, z, role) { const { g } = K; g.strokeStyle = INK; g.lineWidth = z * 0.34; g.strokeText(t, x, y); g.fillStyle = { ink: '#fff8dc', gold: GOLD, blue: '#7fc0ff', orange: '#ff9a4a' }[role]; g.fillText(t, x, y); },
  roadWords(K, t) { const { g } = K; g.fillStyle = K.reel.word; g.globalAlpha = K.burn > 0.3 ? 0.18 : 0.72; g.fillText(t, 0, 0); g.globalAlpha = 1; },
  police(K, near, beat) { // two lamps with coloured gels swinging, closer each time
    const { g } = K, top = K.H * (1 - near * 1.02), step = 64, R = 26 + near * 42; for (const e of [0, 1]) { const x = e ? W + K.ox : -K.ox; for (let y = K.H + 20, i = 0; y > top; y -= step, i++) { const r = R * Math.min(1, (y - top) / 170 + 0.3); g.beginPath(); g.arc(x, y, r + 4, 0, TAU); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = (i + beat + e) % 2 ? RED : BLUE; g.fill(); g.beginPath(); g.arc(x, y, r * 0.5, 0, TAU); g.fillStyle = (i + beat + e) % 2 ? '#ff8a6a' : '#7fc4ff'; g.fill(); } }
  },
  homeEnd(K, hit, k) { const { g } = K, x = W / 2, y = K.H * 0.34; g.fillStyle = hit ? '#1c0a20' : '#f08a2a'; g.fillRect(-K.ox - 60, -60, K.vw + 120, K.H + 120); if (k < 0.3) return; g.globalAlpha = (k - 0.3) / 0.7; g.save(); g.translate(x, y + 10);
    if (!hit) { petals(g, 178, 20, 60, ['#ffd23a', '#ff9a3a', '#ffe68a', '#f5605a'], K.clock * 0.08, 3.4); for (const [p, c] of [[[[-92, 0], [0, -78], [92, 0]], '#c01858'], [box(-70, 0, 140, 88), '#fff0b8'], [box(-14, 34, 28, 54), BLUE], [box(-54, 22, 26, 26), '#12a08c'], [box(28, 22, 26, 26), '#12a08c']]) pane(g, p, c, 5, 0.5); }
    else for (let i = 0; i < 26; i++) { const a = h(i) * TAU, R = 40 + h(i * 3) * 150, s = 8 + h(i * 5) * 20; g.save(); g.translate(Math.cos(a) * R, Math.sin(a) * R * 0.8); g.rotate(a * 3); trace(g, [[-s, 0], [s * 0.6, -s * 0.7], [s, s * 0.6]]); g.fillStyle = ['#12a08c', '#ffc928', BLUE, '#c01858'][i % 4]; g.globalAlpha *= 0.8; g.fill(); g.restore(); }
    g.restore(); g.font = K.font(hit ? 46 : 76); g.textAlign = 'center'; g.lineJoin = 'round'; S.text(K, hit ? 'ALMOST HOME' : 'HOME', x, y + 250, hit ? 46 : 76, 'ink'); },
};
export const glassTheme = { '--bg': '#1c0d24', '--ink': '#fff8dc', '--dim': '#cdb3c4', '--blue': '#1e6bff', '--red': '#e01f35', '--gold': '#ffc928', '--paper': '#fff1cf', '--type': '#22102a' };
export const makeGlass = (canvas) => makeKit(canvas, S);
