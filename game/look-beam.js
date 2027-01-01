// Machine vision: what the cars think they see. After the Rutt/Etra scan processor (1973), whose picture is its own
// scan lines pushed about by a voltage, and the vector monitor of Asteroids (1979), whose beam draws like a pen.
// The road is one long scan. Everything on it is a lump in the signal with a guess drawn round it, and the guesses
// about you are not going well.
import { WEB } from './web.js';
import { makeKit, parts, size } from './look-kit.js';
import { trace, ell, box, h, lerp, TAU } from './shapes.js';
import { wrapOn } from './extras.js';
import { W, ROAD_L, ROAD_R, LANE, LANES } from './tune.js';
import { clamp } from './sim.js';

const BG = '#05060d', PALE = '#eafff6', RED = '#ff3b4e', BLUE = '#3d8bff', GOLD = '#ffd34d', ORANGE = '#ff8a2a';
const REELS = {
  expressway: { bg: '#04090c', line: '46,214,160', hot: '#7dffd2', word: '#2a8f72', dyes: ['#54f0b4', '#4fd6e8', '#a4e85a', '#5ce0d0'] },
  city: { bg: '#0b0703', line: '232,140,44', hot: '#ffc67a', word: '#94602a', dyes: ['#ffb35c', '#e8d36a', '#ff9d7a', '#d8c08a'] },
  tunnel: { bg: '#090511', line: '150,92,255', hot: '#c9a6ff', word: '#6a49b0', dyes: ['#b78bff', '#ff7ad9', '#6fc3ff', '#8f9bff'] },
  bridge: { bg: '#030a12', line: '44,164,226', hot: '#8fe0ff', word: '#2b7299', dyes: ['#6fdcff', '#7af0c8', '#a7c4ff', '#5cc8e8'] },
  suburbs: { bg: '#0d0510', line: '240,82,170', hot: '#ffa6d6', word: '#99396f', dyes: ['#ff8ac8', '#ffb08a', '#c99bff', '#ff9fb0'] },
  home: { bg: '#0c0805', line: '255,186,96', hot: '#ffe2b0', word: '#a0713a', dyes: ['#ffd08a', '#ffb98a', '#e8e08a', '#ffc6a0'] },
};
const WORDS = { expressway: ['OBSTACLE: HUMAN', 'PROBABLY A BAG', 'WRONG WAY ?'], city: ['CONFIDENCE: HIGH', 'OBSTACLE: HUMAN', 'NEXT YEAR'], tunnel: ['HANDS OFF', 'NOBODY IS DRIVING'], bridge: ['PLEASE ADVISE', 'STILL A HUMAN'], suburbs: ['THEY LIVE HERE', 'ASK A GROWN UP'] };
const WORRY = ['MINOR CONCERN', 'IS THAT A MAN', 'A BAG, SURELY', 'AFTER YOU', 'RECALCULATING', 'OH', 'NOT IN TRAINING', 'PLEASE'];
const FLAT = { jumpy: '#fff27a', lorry: '#c3ccd6', tanker: RED, enforcer: RED, vip: GOLD, cop: '#ffffff' };
const LABEL = '700 13px "Overpass Mono", ui-monospace, Menlo, monospace';

function glow(q, pts, col, k, w = 1.5, open = false) { // the beam: a halo, then the line itself, then where it burns white
  trace(q, pts); q.lineJoin = 'round'; q.save(); q.shadowColor = col; q.shadowBlur = 7 * k; q.strokeStyle = col; q.lineWidth = w; q.stroke(); q.restore(); q.strokeStyle = 'rgba(255,255,255,.55)'; q.lineWidth = w * 0.35; q.stroke();
}
function bake(q, what, dye, wrecked, K, k) {
  const me = what.startsWith('me') || what.startsWith('rival'), big = what === 'lorry' || what === 'tanker', own = dye || FLAT[what] || (me ? BLUE : '#54f0b4'), z = size(what);
  const list = parts(what, K.wear), jit = (p, i) => (wrecked ? p.map(([x, y], j) => [x + (h(i * 13 + j * 3.1) - 0.5) * 7, y + (h(i * 7 + j * 5.3) - 0.5) * 7]) : p);
  q.save();
  for (const [i, [m, raw, w]] of list.entries()) {
    if (m === 'wrap') { if (!wrecked) wrapOn(q, w, raw, (g, p, c) => { trace(g, p); g.fillStyle = c === '#2b2230' ? '#07133a' : c; g.globalAlpha = 0.8; g.fill(); g.globalAlpha = 1; }); continue; }
    const p = jit(raw, i); if (m === 'trim' && !me && !big) continue;
    if (wrecked) q.globalAlpha = 0.72;
    if (me) { trace(q, p); q.fillStyle = m === 'body' ? own : m === 'disc' ? dye || RED : { pale: '#ffffff', skin: '#ffd2a8', gold: GOLD, red: RED, pink: '#ffb5cf', blue: BLUE }[m] || '#07133a'; q.fill(); if (m === 'body' || (m === 'dark' && z.h > 40 && i > 3)) glow(q, p, m === 'body' ? own : BLUE, k, 1.6); continue; }
    const col = { red: RED, blue: BLUE, gold: what === 'tanker' ? GOLD : own, pale: what === 'enforcer' ? '#ffffff' : own }[m] || own;
    trace(q, p); q.fillStyle = what === 'enforcer' && m !== 'dark' ? (m === 'pale' ? '#fff' : RED) : m === 'window' ? '#0a0f1c' : what === 'cop' && (m === 'red' || m === 'blue') ? col : '#05070e'; q.fill(); if (m === 'body' || m === 'pale' || m === 'steel' || (m === 'red' && big)) { const a = q.globalAlpha; q.globalAlpha = a * 0.2; q.fillStyle = col; q.fill(); q.globalAlpha = a; }
    q.globalAlpha *= m === 'dark' && !(what === 'enforcer') ? 0.55 : 1; glow(q, p, col, k, big && (m === 'pale' || m === 'steel' || m === 'red') ? 2.4 : m === 'window' ? 1 : 1.5); q.globalAlpha = 1;
  }
  if (big) { q.save(); trace(q, list.find(([m]) => m === (what === 'lorry' ? 'pale' : 'red'))[1]); q.clip(); q.strokeStyle = what === 'lorry' ? 'rgba(195,204,214,.4)' : 'rgba(255,59,78,.4)'; q.lineWidth = 1.6; q.beginPath(); for (let y = -130; y < 130; y += 11) { q.moveTo(-40, y); q.lineTo(40, y + 46); } q.stroke(); q.restore(); }
  if (wrecked) { q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 7; i++) q.fillRect(-60, (h(i * 3.7 + what.length) - 0.5) * z.h, 120, 1.6 + h(i) * 2.4); }
  q.restore();
}

// the land beside the road, as the scan has it: how high the line is pushed, s in from the edge, d along
const U = TAU / 1536; // one sheet of road: everything here has to meet itself at the end of it
const LAND = {
  expressway: (s, d) => Math.min(1, s / 26) * (9 + 9 * Math.sin(d * U * 3) + 7 * Math.sin(d * U * 8 + s * 0.05)),
  city: (s, d) => (s < 7 ? 0 : 6 + h((Math.floor(d / 96) % 16 + 16) % 16 + Math.floor(s / 40) * 7) * 26),
  tunnel: (s) => Math.min(30, s * 1.7),
  bridge: (s, d) => (s < 7 ? 0 : -9 + 4.5 * Math.sin(s * 0.13 + d * U * 12) + 3 * Math.sin(d * U * 5 - s * 0.07)),
  suburbs: (s, d) => { if (s < 6) return 0; const n = ((d / 96) % 16 + 16) % 16, k = n % 1; return h(Math.floor(n)) > 0.35 ? Math.max(0, 1 - Math.abs(k - 0.5) * 3.2) * 24 + 3 : 4 + 2 * Math.sin(d * U * 48); },
  home: (s, d) => Math.min(1, s / 20) * (8 + 7 * Math.sin(d * U * 3) + 4 * Math.sin(d * U * 7)),
};
const STEP = 12;
function tile(q, id, r, { TH, l, r: right }) { // the road with nobody on it, scanned once
  const land = LAND[id]; q.fillStyle = r.bg; q.fillRect(l, 0, right - l, TH); q.beginPath();
  for (let n = -4; n <= TH / STEP + 4; n++) { const d = n * STEP, y = TH - d; q.moveTo(ROAD_L, y); q.lineTo(ROAD_R, y); for (const e of [-1, 1]) for (let u = 0; ; u += 9) { const x = e < 0 ? ROAD_L - 4 - u : ROAD_R + 4 + u, yy = y - land(u, d) * 1.35; u ? q.lineTo(x, yy) : q.moveTo(x, yy); if (x < l || x > right) break; } }
  q.strokeStyle = `rgba(${r.line},.52)`; q.lineWidth = 1.15; q.stroke(); q.fillStyle = r.hot; q.globalAlpha = 0.62; for (let i = 1; i < LANES; i++) for (let y = 0; y < TH; y += 96) q.fillRect(ROAD_L + i * LANE - 1, y, 2, 40); q.globalAlpha = 1;
  for (const x of [ROAD_L, ROAD_R]) { q.fillStyle = `rgba(${r.line},.3)`; q.fillRect(x - 4, 0, 8, TH); q.fillStyle = r.hot; q.fillRect(x - 1, 0, 2, TH); }
}
function ground(K, s, id, r, dist) {
  const { g } = K, l = -K.ox - 12, right = W + K.ox + 12, calm = K.calm, land = LAND[id], b = K.burn;
  if (b) { g.fillStyle = r.bg; g.fillRect(l - 40, -40, right - l + 80, K.H + 80); } else K.sheet(id, dist);
  // no signal: a long chain and all the road can do is put up its test card
  if (b > 0) { const C = ['#c9ccd2', '#cfc53a', '#2fbfcb', '#37b653', '#b93fbd', '#cf3f3f']; g.globalAlpha = b * (K.calm ? 0.4 : 0.78); for (let i = 0; i < LANES; i++) { g.fillStyle = C[i]; g.fillRect(ROAD_L + i * LANE, -40, LANE + 0.5, K.H + 80); } g.globalAlpha = 1; }
  const bumps = [], me = s.me; if (!s.home) { for (const c of s.cars) { const z = size(c.kind), big = c.kind === 'lorry' || c.kind === 'tanker'; if (big || c.state !== 'wreck') bumps.push([c.x, c.z, z.w * 0.62 + 9, z.h / 2 + 12, (big ? 26 : 17) + (c.fear || 0) * 12]); } // a dead car leaves no mark on the scan: nothing there to hit
    bumps.push([me.x, 0, 26, 40, 14]); }
  const rings = K.fx.rings.slice(-4), dim = [], hot = [], n0 = Math.ceil((dist - (K.H - K.youY) - 30) / STEP), n1 = Math.floor((dist + K.youY + 40) / STEP), col = Math.ceil((K.ox + 40) / 9);
  g.lineWidth = 1.15; const flat = new Path2D(), lit = new Path2D(), gone = new Path2D();
  for (let n = n0; n <= n1; n++) {
    const d = n * STEP, z = d - dist, y = K.youY - z;
    if (b) for (const e of [-1, 1]) for (let i = 0; i <= col; i++) { const u = i * 9, x = e < 0 ? ROAD_L - 4 - u : ROAD_R + 4 + u; if (x < l || x > right) break; const yy = y - land(u, d) * 1.35; i ? flat.lineTo(x, yy) : flat.moveTo(x, yy); }
    const near = []; for (const q of bumps) { const dz = Math.abs(z - q[1]); if (dz < q[3]) near.push([q[0], q[2], q[4] * Math.min(1, (q[3] - dz) / 16)]); }
    for (const q of rings) { const dy = z - q.z, w = q.r * q.r - dy * dy; if (w > 0) { const x = Math.sqrt(w), a = 15 * (1 - q.t / q.life); near.push([q.x - x, 24, a]); near.push([q.x + x, 24, a]); } }
    if (!near.length) { if (b) flat.moveTo(ROAD_L, y); if (b) flat.lineTo(ROAD_R, y); continue; }
    near.sort((p, q) => p[0] - q[0]); let at = ROAD_L;
    for (let i = 0; i < near.length;) { // stretches where something pushes the beam up; between them it runs level
      let a = near[i][0] - near[i][1], z1 = near[i][0] + near[i][1], j = i + 1; while (j < near.length && near[j][0] - near[j][1] < z1) z1 = Math.max(z1, near[j][0] + near[j++][1]);
      a = Math.max(ROAD_L, a); z1 = Math.min(ROAD_R, z1); if (a > at) { flat.moveTo(at, y); flat.lineTo(a, y); }
      if (z1 > a) { gone.rect(a, y - 1.3, z1 - a, 2.6); const m = Math.max(4, Math.ceil((z1 - a) / 6)); for (let q = 0; q <= m; q++) { const x = lerp(a, z1, q / m); let up = 0; for (let v = i; v < j; v++) { const t = 1 - Math.abs(x - near[v][0]) / near[v][1]; if (t > 0) up = Math.max(up, near[v][2] * t * t * (3 - 2 * t)); } q ? lit.lineTo(x, y - up) : lit.moveTo(x, y - up); } }
      at = Math.max(at, z1); i = j;
    }
    if (at < ROAD_R) { flat.moveTo(at, y); flat.lineTo(ROAD_R, y); }
  }
  if (!b) { g.fillStyle = r.bg; g.fill(gone); g.strokeStyle = `rgba(${r.line},1)`; g.stroke(lit); return; }
  g.strokeStyle = b > 0.3 ? 'rgba(4,5,12,.6)' : `rgba(${r.line},.52)`; if (b > 0.3) g.lineWidth = 2.6; g.stroke(flat);
  g.strokeStyle = b > 0.3 ? 'rgba(4,5,12,.6)' : `rgba(${r.line},1)`; g.stroke(lit);
  // lanes: the one thing it's sure of
  const o = ((dist % 96) + 96) % 96, P = new Path2D(); for (let i = 1; i < LANES; i++) for (let y = o - 96; y < K.H + 30; y += 96) { P.moveTo(ROAD_L + i * LANE, y); P.lineTo(ROAD_L + i * LANE, y + 40); }
  g.strokeStyle = b > 0.3 ? 'rgba(255,255,255,.75)' : r.hot; g.globalAlpha = 0.62; g.lineWidth = 2; g.stroke(P); g.globalAlpha = 1;
  g.beginPath(); for (const x of [ROAD_L, ROAD_R]) { g.moveTo(x, -40); g.lineTo(x, K.H + 40); } g.strokeStyle = `rgba(${r.line},.3)`; g.lineWidth = 8; g.stroke(); g.strokeStyle = r.hot; g.lineWidth = 2; g.stroke();
}
function brackets(g, a, b, n, col, w) { g.beginPath(); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(x * a, y * (b - n)); g.lineTo(x * a, y * b); g.lineTo(x * (a - n), y * b); } g.strokeStyle = 'rgba(4,5,12,.85)'; g.lineWidth = w + 3; g.stroke(); g.strokeStyle = col; g.lineWidth = w; g.stroke(); }
function label(K, t, x, y, col, free = false) {
  const c = K.stamp(`label|${t}|${col}`, t.length * 7.9 + 10, 18, (q) => { const w = t.length * 7.9 + 9; q.fillStyle = col; q.fillRect(-w / 2, -8.5, w, 17); q.font = LABEL; q.fillStyle = '#05060d'; q.textAlign = 'center'; q.textBaseline = 'alphabetic'; q.fillText(t, 0, 4.4); });
  K.put(c, free ? x : clamp(x, 4 - K.ox + c.ww / 2, W + K.ox - c.ww / 2 - 4), y - 6.5);
}

const S = {
  piece: (q, p, col, k) => { const c = col === '#2b2230' ? '#8fa3b0' : col; trace(q, p); q.fillStyle = '#05070e'; q.fill(); q.globalAlpha = 0.45; q.fillStyle = c; q.fill(); q.globalAlpha = 1; glow(q, p, c, k, 1.1); }, soft: 0.34,
  reels: REELS, words: WORDS, dyes: { jumpy: FLAT.jumpy }, bake, tile, ground, skid: 'rgba(210,235,255,.3)', barBack: 'rgba(8,12,24,.86)',
  colours: { ink: '#dffcf0', pale: '#ffffff', blue: '#5b9dff', red: RED, gold: GOLD, orange: ORANGE, scraps: ['#ffffff', '#7dffd2', '#ff7ad9', '#6fdcff'] },
  car(K, s, c, d) {
    const { g } = K, dye = c.kind === 'pod' ? K.reel.dyes[c.seed % 4] : '', col = dye || FLAT[c.kind], z = size(c.kind), kind = c.kind, soft = kind === 'pod' || kind === 'jumpy' || kind === 'vip';
    if (soft && !d.wrecked && !d.asleep) { // where it means to go. it's less and less sure
      const j = d.f * (K.calm ? 5 : 16), n = K.boil + c.id * 7, L = 84, turn = clamp((c.vx || 0) * 0.12, -40, 40); g.beginPath(); for (let i = 0; i <= 5; i++) { const k = i / 5, x = turn * k * k + (h(n + i) - 0.5) * j * k; g.lineTo(x - 11 + 4 * k, z.h / 2 + 4 + L * k); } for (let i = 5; i >= 0; i--) { const k = i / 5, x = turn * k * k + (h(n + i) - 0.5) * j * k; g.lineTo(x + 11 - 4 * k, z.h / 2 + 4 + L * k); }
      g.closePath(); g.fillStyle = col; g.globalAlpha = 0.26; g.fill(); g.globalAlpha = 1;
    }
    if (kind === 'enforcer' && !d.wrecked) { const t = (K.clock * 1.6) % 1; for (const k of [t, (t + 0.5) % 1]) { g.globalAlpha = 1 - k; g.strokeStyle = RED; g.lineWidth = 2.4; g.beginPath(); g.arc(0, 0, 30 + k * 40, 0, TAU); g.stroke(); } g.globalAlpha = 1; }
    if (kind === 'vip' && !d.wrecked) { g.save(); g.rotate(K.clock * 0.7); brackets(g, 45, 45, 14, GOLD, 2.6); g.restore(); }
    if (kind === 'cop' && !d.wrecked) { g.fillStyle = Math.floor(K.clock * 5 + c.x * 0.02) % 2 ? RED : BLUE; g.globalAlpha = 0.34; g.fillRect(-27, -34, 54, 68); g.globalAlpha = 1; }
    const im = K.body(kind, dye, d.wrecked);
    if (d.f > 0.12 && !K.calm) { const e = d.f * 5 * (K.boil % 2 ? 1 : 0.4); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6; K.put(K.flat(kind, false, 'rgba(255,40,70,.6)'), -e, 0); K.put(K.flat(kind, false, 'rgba(40,190,255,.6)'), e, 0); g.restore(); }
    g.globalAlpha = d.asleep ? 0.38 : d.wrecked ? 0.6 : 1; K.put(im); g.globalAlpha = 1;
    if (!d.wrecked && !d.asleep && soft) { g.fillStyle = col; const y = z.h / 2 - 7, r = 3 + d.f * 2.4; for (const e of [-1, 1]) { g.beginPath(); g.arc(e * (z.w / 2 - 6), y, r, 0, TAU); g.fill(); } g.fillStyle = '#fff'; for (const e of [-1, 1]) { g.beginPath(); g.arc(e * (z.w / 2 - 6), y, r * 0.5, 0, TAU); g.fill(); } }
    const up = d.home ? Math.PI : 0;
    if (d.wrecked) { if (c.state === 'wreck' && c.id % 4 === 0) { g.save(); g.rotate((d.a || 0) + up); K.put(K.stamp('?', 30, 36, (q) => { q.font = K.font(24); q.textAlign = 'center'; q.lineWidth = 5; q.lineJoin = 'round'; q.strokeStyle = BG; q.strokeText('?', 0, 9); q.fillStyle = '#fff'; q.fillText('?', 0, 9); })); g.restore(); } return; }
    g.save(); g.rotate((d.a || 0) + up); // the guess, level with the picture however the car is turned
    if (d.home) label(K, d.f > 0.2 ? 'OH' : 'YOU', 0, 56, PALE, true);
    else if (kind === 'lorry' || kind === 'tanker') { label(K, 'NO', 0, 8, kind === 'tanker' ? GOLD : '#fff', true); }
    g.restore();
  },
  nerve(K, x, y, f, c) { const { g } = K, z = size(c.kind), k = 1 - f, col = f > 0.62 ? '#ffffff' : c.kind === 'cop' ? '#ffffff' : K.burn > 0.3 ? '#fff' : K.reel.hot; g.save(); g.translate(x, y); g.globalAlpha = Math.min(1, 0.5 + f); brackets(g, z.w / 2 + 6 + k * 30, z.h / 2 + 5 + k * 30, 13, col, 2 + f * 1.6); g.restore(); g.globalAlpha = 1; if (!WEB && f > 0.35 && c.kind !== 'cop') label(K, WORRY[Math.abs(c.id * 5 + c.seed) % WORRY.length], x, y - z.h / 2 - 12 - k * 30, '#ffffff'); },
  wheel(K, x, y, part) { const { g } = K; y -= 4; g.fillStyle = BG; g.beginPath(); g.arc(x, y, 14, 0, TAU); g.fill(); g.lineWidth = 3.4; g.strokeStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.arc(x, y, 10, 0, TAU); g.stroke(); g.strokeStyle = '#fff'; const a = part < 0 ? K.clock * 8 : -1.57; g.beginPath(); g.arc(x, y, 10, a, a + (part < 0 ? 1.7 : TAU * part)); g.stroke(); },
  you(K, s, what, d) {
    const { g } = K, on = K.burn > 0.3, paint = s.paint || BLUE;
    if (d.alive) {
      const L = 210 + d.chain * 80; g.drawImage(K.stamp(on ? 'beam on' : 'beam', 76, 300, (q) => { const gr = q.createLinearGradient(0, 150, 0, -150); gr.addColorStop(0, on ? 'rgba(255,255,255,.55)' : 'rgba(120,175,255,.42)'); gr.addColorStop(1, 'rgba(120,175,255,0)'); q.fillStyle = gr; q.beginPath(); q.moveTo(-9, 150); q.lineTo(9, 150); q.lineTo(35, -150); q.lineTo(-35, -150); q.fill(); }, 1), -38, -L, 76, L - 22);
      if (d.chain > 0.04) { const F = 18 + d.chain * 74; g.strokeStyle = on ? '#fff' : paint; g.lineWidth = 2.4; g.beginPath(); for (const e of [-9, -3, 3, 9]) { const n = F * (0.55 + 0.6 * h(e + K.boil)); g.moveTo(e, 27); g.lineTo(e + (h(K.boil + e * 2) - 0.5) * 7, 27 + n); } g.stroke(); }
      if (s.me.inv > 0 && s.burn <= 0) { g.strokeStyle = '#fff'; g.lineWidth = 2.4; g.setLineDash([7, 6]); g.beginPath(); g.arc(0, 0, 44, 0, TAU); g.stroke(); g.setLineDash([]); }
    }
    g.save(); g.rotate(d.a); if (on && !K.calm) { g.globalAlpha = 0.6; K.put(K.flat(what, false, '#ff3bd0'), -5, 2); K.put(K.flat(what, false, '#22e6ff'), 5, 2); g.globalAlpha = 1; } K.put(K.body(what, s.paint || '', d.dead)); g.restore();
    if (d.him) { g.save(); g.rotate(Math.PI); brackets(g, 34, 46, 13, '#fff', 2.6); label(K, 'HUMAN', 0, -54, '#ffffff', true); g.restore(); }
  },
  rival(K, r) { K.put(K.body(`me:${r.car || 'hatch'}`, ORANGE)); },
  bits(K, bits) { const { g } = K; for (const b of bits) { const k = 1 - b.t / b.life; g.globalAlpha = Math.min(1, k * 2.4); g.fillStyle = b.col; const y = K.youY - b.z, r = b.r * 0.9; g.fillRect(b.x - r, y - r * 0.4, r * 2.6, r * 0.8); } },
  litter(K, L, dist) { const { g } = K; g.globalAlpha = 0.7; g.lineWidth = 1.4; for (const b of L) { const y = K.youY - (b.d - dist), c = Math.cos(b.a) * b.r, s = Math.sin(b.a) * b.r; g.strokeStyle = b.col; g.beginPath(); g.moveTo(b.x + c, y + s); g.lineTo(b.x - s, y + c); g.lineTo(b.x - c, y - s); g.closePath(); g.stroke(); } g.globalAlpha = 1; },
  ring(K, x, y, r, k, col) { const { g } = K; g.strokeStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.globalAlpha = k * 0.3; g.lineWidth = 9; g.stroke(); g.globalAlpha = Math.min(1, k * 1.5); g.lineWidth = 2; g.stroke(); },
  boom(K, t, seed) { const { g } = K, z = Math.min(1, t * 4), a = 1 - Math.max(0, t - 0.5) * 2; g.globalAlpha = a; for (const [R, col, n, lw] of [[150, RED, 14, 3], [118, ORANGE, 12, 3], [84, GOLD, 10, 3], [48, '#ffffff', 8, 4]]) { const p = []; for (let i = 0; i < n * 2; i++) { const q = (i / n) * Math.PI + seed + t * (n % 4 ? 1 : -1), d = R * z * (i % 2 ? 0.62 : 0.9 + h(i + seed) * 0.25); p.push([Math.cos(q) * d, Math.sin(q) * d]); } trace(g, p); g.fillStyle = R === 150 ? 'rgba(20,4,8,.8)' : 'rgba(255,90,60,.13)'; g.fill(); g.strokeStyle = col; g.lineWidth = lw; g.stroke(); } g.globalAlpha = 1; },
  text(K, t, x, y, z, role) { const { g } = K, col = { ink: '#ffffff', gold: GOLD, blue: '#7fb4ff', orange: ORANGE }[role], e = z * 0.055; g.strokeStyle = 'rgba(5,6,13,.92)'; g.lineWidth = z * 0.32; g.strokeText(t, x, y); g.fillStyle = '#ff2f6d'; g.fillText(t, x - e, y); g.fillStyle = '#20e3ff'; g.fillText(t, x + e, y); g.fillStyle = col; g.fillText(t, x, y); },
  roadWords(K, t, z) { const { g } = K; if (K.burn > 0.3) return; g.fillStyle = K.reel.bg; g.globalAlpha = 0.8; g.fillText(t, 0, 0); g.strokeStyle = K.reel.hot; g.lineWidth = 1.7; g.lineJoin = 'round'; g.globalAlpha = 0.8; g.strokeText(t, 0, 0); g.globalAlpha = 1; },
  police(K, near, beat) { // interference, red and blue, eating in from both sides
    const { g } = K, top = K.H * (1 - near * 1.02), n = K.calm ? 0 : K.boil; for (const e of [0, 1]) for (const on of [0, 1]) { g.fillStyle = on ? RED : BLUE; g.beginPath(); for (let y = K.H, i = 0; y > top; y -= 9, i++) { if ((Math.floor(i / 5) + beat + e) % 2 !== on) continue; const w = (16 + near * 40) * (0.5 + 0.6 * h(i * 3 + n)) * Math.min(1, (y - top) / 160 + 0.2); g.rect(e ? W + K.ox - w : -K.ox, y, w, 5.6); } g.fill(); }
  },
  front(K, s) { // the picture tears when something big happens
    const { g } = K, t = K.fx.trauma; if (K.calm || t < 0.32 || K.ui.bare) return; const x0 = -K.ox - 9, w = K.vw + 18; // bars of interference; never by copying the screen, which stops a phone dead
    for (let i = 0; i < 3; i++) { const y = h(K.boil * 3 + i) * K.H * 0.8, hh = 8 + h(K.boil + i * 7) * 26, dx = (h(K.boil * 5 + i) - 0.5) * 90 * t; g.fillStyle = 'rgba(5,6,13,.55)'; g.fillRect(x0, y, w, hh); for (const [col, o] of [['rgba(255,47,109,.75)', -dx], ['rgba(32,227,255,.75)', dx], ['rgba(255,255,255,.8)', 0]]) { g.fillStyle = col; g.beginPath(); for (let j = 0; j < hh / 5; j++) { const a = h(K.boil + j * 3 + i), b = 0.12 + h(j + K.boil * 2) * 0.5; g.rect(x0 + a * w * 0.7 + o, y + j * 5, w * b, o ? 1.6 : 1); } g.fill(); } }
  },
  warm(K, r, todo) { for (const t of WORRY) todo.push(() => label(K, t, 200, 0, '#ffffff')); },
  homeEnd(K, hit, k) { const { g } = K; g.fillStyle = BG; g.fillRect(-K.ox - 60, -60, K.vw + 120, K.H + 120); g.strokeStyle = hit ? 'rgba(255,59,78,.2)' : 'rgba(255,186,96,.22)'; g.lineWidth = 1.1; g.beginPath(); const y0 = K.H * 0.34;
    for (let y = 20; y < K.H; y += 12) { g.moveTo(-K.ox, y); for (let x = -K.ox; x <= W + K.ox; x += 8) { const near = !hit && Math.abs(y - y0 - 40) < 130 ? Math.max(0, 1 - Math.abs(x - W / 2) / 120) * (1 - Math.abs(y - y0 - 40) / 130) * 40 : hit ? (h(x + y * 3) - 0.5) * 7 : 0; g.lineTo(x, y - near); } } g.stroke(); if (k < 0.3) return; g.globalAlpha = (k - 0.3) / 0.7;
    if (!hit) { const q = [[[-92, 0], [0, -78], [92, 0]], box(-70, 0, 140, 88), box(-14, 34, 28, 54), box(-54, 22, 26, 26), box(28, 22, 26, 26)]; g.save(); g.translate(W / 2, y0); q.forEach((p, i) => { trace(g, p); g.fillStyle = i > 1 ? '#ffba60' : BG; g.fill(); g.strokeStyle = '#ffe2b0'; g.lineWidth = 2.4; g.stroke(); }); brackets(g, 112, 104, 24, '#fff', 3); g.restore(); }
    g.font = K.font(hit ? 46 : 76); g.textAlign = 'center'; S.text(K, hit ? 'ALMOST HOME' : 'HOME', W / 2, y0 + 196, hit ? 46 : 76, 'ink'); },
};
export const beamTheme = { '--bg': '#070812', '--ink': '#eafff6', '--dim': '#8fa3b0', '--blue': '#2f78f0', '--red': '#ff3b4e', '--gold': '#ffd34d', '--paper': '#e4f6ee', '--type': '#0b1018' };
export const makeBeam = (canvas) => makeKit(canvas, S);
