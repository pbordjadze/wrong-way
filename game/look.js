// The picture. Scratched film (after Len Lye and Norman McLaren): black leader, needle lines, dye, twelve drawings a
// second. Each place is a different reel of dye. Everything the rules need you to know is drawn on the car it is about:
//  - in your lights, about to break: it lights up, shakes, and the ring round it closes
//  - knocked loose: scribbled out; the police close in as light climbing the edges of the frame
//  - burning (a long chain): the film turns negative and you go through everything
import { WEB } from './web.js';
import { W, ROAD_L, ROAD_R, LANE, LANES, KINDS, T, PLACES, PX_PER_M } from './tune.js';
import { half, mult, clamp } from './sim.js';
import { sprite, setScale, dropSprites, INK, BLUE, RED, GOLD, ORANGE } from './cars.js';
import { write, width } from './letters.js';
import { trace } from './shapes.js';
import { makeWear } from './extras.js';

const h = (n) => { const x = Math.sin(n * 127.1 + 11.3) * 43758.5453; return x - Math.floor(x); };
const lerp = (a, b, k) => a + (b - a) * k;
export const money = (n) => '$' + Math.round(n).toLocaleString('en-US');

export const REEL = {
  expressway: { bg: '#07080c', road: '#0e1016', edge: '#4a78c8', glow: 'rgba(61,110,200,.16)', dyes: ['#5d6b82', '#7d8590', '#4f6f78', '#8a7f8c'] },
  city:       { bg: '#120903', road: '#19110a', edge: '#ff9a3c', glow: 'rgba(255,140,50,.17)', dyes: ['#a0673a', '#7c6a58', '#8d4f45', '#b08a4e'] },
  tunnel:     { bg: '#020d0a', road: '#08130f', edge: '#36c9a4', glow: 'rgba(50,200,160,.13)', dyes: ['#3f7f70', '#557a6a', '#6f8f86', '#2f6670'] },
  bridge:     { bg: '#0b0718', road: '#130f24', edge: '#9a7cff', glow: 'rgba(140,100,255,.18)', dyes: ['#6d5fa0', '#87709e', '#55689e', '#9a5f8c'] },
  suburbs:    { bg: '#241018', road: '#2b161d', edge: '#ff8f7a', glow: 'rgba(255,140,110,.24)', dyes: ['#b5706a', '#a88468', '#8c6a86', '#c49a72'] },
  home:       { bg: '#2b1b10', road: '#33220f', edge: '#ffc83c', glow: 'rgba(255,200,90,.26)', dyes: ['#a88468', '#8d7a58', '#7c8a70', '#b5806a'] },
};
const WORDS = {
  expressway: ['WRONG WAY', 'TURN AROUND', 'WRONG WAY'], city: ['FULLY DRIVERLESS', 'NEXT YEAR', 'TURN AROUND'], tunnel: ['HANDS OFF THE WHEEL', 'THEY TRUST US'],
  bridge: ['PLEASE STOP', "THEY'RE LATE", 'ALMOST HOME'], suburbs: ['SLOW DOWN', 'THEY LIVE HERE', 'DO YOU'],
};

export function makeLook(canvas) {
  const screen = canvas.getContext('2d', { alpha: false }); let g = screen; // g is wherever the needle is: the screen, or a small canvas being kept
  let quality = 1, glows = new Map(); // glow: a soft light painted once and kept
  let solo = true; const letters = new Map(), kept = new Map(), px = () => sc * dpr / quality;
  // draw once, keep, reuse: w by hh with 0,0 at (ax, ay) inside it
  const keep = (key, w, hh, ax, ay, k, draw, from = kept, max = 400) => {
    let c = from.get(key); if (c) { if (from === letters) { from.delete(key); from.set(key, c); } return c; }
    if (from.size >= max) { const old = from.keys().next().value; c = from.get(old); from.delete(old); } else c = document.createElement('canvas');
    const cw = Math.ceil(w * k), ch = Math.ceil(hh * k), q = c.getContext('2d'); if (c.width < cw || c.height < ch) { c.width = Math.max(cw, c.width); c.height = Math.max(ch, c.height); } else { q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, c.width, c.height); }
    c.w = c.width / k; c.hh = c.height / k; c.ax = ax; c.ay = ay; g = q; g.setTransform(k, 0, 0, k, ax * k, ay * k); g.lineCap = 'round'; g.lineJoin = 'round'; g.globalAlpha = 1; draw(); g = screen; from.set(key, c); return c;
  };
  const glow = (col, x, y, r, a) => { const key = `${col}|${a}`; let c = glows.get(key); if (!c) { c = document.createElement('canvas'); c.width = c.height = 96; const q = c.getContext('2d'), k = q.createRadialGradient(48, 48, 5, 48, 48, 48); k.addColorStop(0, `rgba(${col},${a})`); k.addColorStop(1, `rgba(${col},0)`); q.fillStyle = k; q.fillRect(0, 0, 96, 96); glows.set(key, c); } g.drawImage(c, x - r, y - r, r * 2, r * 2); };
  let dpr = 1, sc = 1, vw = 0, vh = 0, ox = 0, H = 860, youY = 640, night = null, grain = [];
  let fx = null, clock = 0, calm = false; // calm: reduce flashing and shaking
  // cosmetics here are dye with a scratched edge
  const wear = makeWear({ soft: 0.3, piece(q, p, col) { trace(q, p); q.fillStyle = col === '#2b2230' ? '#0b0c12' : col; q.globalAlpha = 0.92; q.fill(); q.globalAlpha = 1; q.strokeStyle = INK; q.lineWidth = 0.9; q.lineJoin = 'round'; q.beginPath(); p.forEach(([x, y], i) => q[i ? 'lineTo' : 'moveTo'](x + (h(i * 3 + p.length) - 0.5) * 1.1, y + (h(i * 5 + p.length) - 0.5) * 1.1)); q.closePath(); q.stroke(); } });
  const reset = () => { wear.reset(); fx = { bits: [], rings: [], pays: [], words: [], skids: [], title: null, trauma: 0, flash: 0, neg: 0, pile: null, hud: 0, dying: 0, side: [0, 0] }; };
  reset();

  function resize() {
    vw = innerWidth; vh = innerHeight; dpr = Math.min(devicePixelRatio || 1, 2.5) * quality;
    sc = Math.min(vw / W, vh / 740); H = vh / sc; ox = (vw / sc - W) / 2;
    youY = H - Math.max(188, H * 0.25);
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr); canvas.style.imageRendering = ''; setScale(sc * dpr / quality); wear.scale(sc * dpr / quality); release();
    grain = [0, 1, 2].map((k) => { const c = document.createElement('canvas'); c.width = c.height = 220; const q = c.getContext('2d'); for (let i = 0; i < 420; i++) { q.fillStyle = h(i * 3 + k * 997) > 0.4 ? 'rgba(242,239,230,.20)' : 'rgba(0,0,0,.5)'; const r = h(i + k * 31) > 0.97 ? 1.8 : 0.8; q.fillRect(h(i * 7 + k) * 220, h(i * 13 + k) * 220, r, r); } return g.createPattern(c, 'repeat'); });
    night = null;
  }
  const toWorld = (clientX) => clientX / sc - ox;

  // ---- what just happened ----
  const bit = (x, z, vx, vz, col, life, r = 1.6, line = true) => { if (fx.bits.length < 420) fx.bits.push({ x, z, vx, vz, col, life, t: 0, r, line }); };
  function burst(x, z, n, sp, col, up = 0) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = sp * (0.3 + Math.random()); bit(x, z, Math.cos(a) * v, Math.sin(a) * v + up, Array.isArray(col) ? col[i % col.length] : col, 0.25 + Math.random() * 0.5, 0.8 + Math.random() * 1.8); } }
  function shake(k) { fx.trauma = Math.min(1, fx.trauma + (calm ? k * 0.25 : k)); }
  function event(s, e) {
    switch (e.type) {
      case 'flinch': burst(e.x, e.z - 20, 7 + e.late * 12, 200 + e.late * 160, INK); if (e.late > 0.5) { fx.rings.push({ x: e.x, z: e.z, r: 30, v: 300, t: 0, life: 0.35, col: INK }); shake(0.12 + e.late * 0.1); } break;
      case 'shave': for (let i = 0; i < 9; i++) bit(e.x, (Math.random() - 0.5) * 40, e.side * -(60 + Math.random() * 120), -200 - Math.random() * 260, i % 3 ? INK : GOLD, 0.3 + Math.random() * 0.2, 1.4); break;
      case 'hit': burst(e.x, e.z, 8, 180 + e.speed * 0.4, [INK, GOLD, INK]); break;
      case 'wreck': shake(Math.min(0.3, 0.07 + e.n * 0.02)); if (!wear.wreck(s, e)) burst(e.x, e.z, 6, 230, INK); if (e.n >= 3 && e.n >= s.bestPile - 1) fx.pile = { n: e.n, id: e.pile, x: e.x, z: e.z, t: 0 }; break;
      case 'scrape': for (let i = 0; i < 12; i++) bit(e.x, e.z + (Math.random() - 0.5) * 50, (e.x < W / 2 ? 1 : -1) * (80 + Math.random() * 180), Math.random() * 300 - 100, GOLD, 0.35, 1.4); break;
      case 'boom': shake(0.7); fx.flash = Math.max(fx.flash, calm ? 0.12 : 0.5); burst(e.x, e.z, 60, 520, [GOLD, ORANGE, INK, RED]); for (const k of [0, 1, 2]) fx.rings.push({ x: e.x, z: e.z, r: 20 + k * 14, v: 560 - k * 130, t: 0, life: 0.5, col: k ? ORANGE : INK }); break;
      case 'strike': shake(0.9); fx.flash = calm ? 0.1 : 0.55; burst(e.x, e.z, 70, 560, [INK, RED, BLUE, INK]); fx.rings.push({ x: e.x, z: e.z, r: 30, v: 760, t: 0, life: 0.6, col: INK }); break;
      case 'glance': { const c = s.cars.find((q) => q.glanced && !q.popAt && Math.abs(q.z) < 110), big = c && KINDS[c.kind].mass > 3; if (c) c.popAt = clock; shake(big ? 0.4 : 0.12); burst(e.x, 10, big ? 20 : 9, big ? 380 : 240, big ? [INK, GOLD, RED] : INK); if (!big) fx.rings.push({ x: e.x, z: 30, r: 8, v: 210, t: 0, life: 0.16, col: INK }); break; }
      case 'kick': { const c = s.cars.find((q) => q.id === e.id); if (c) c.popAt = clock; shake(0.14); for (let i = 0; i < 5; i++) bit(e.x + (Math.random() - 0.5) * 34, e.z - 28, (Math.random() - 0.5) * 260, -40 - Math.random() * 200, i % 3 ? GOLD : INK, 0.35, 1.6); break; }
      case 'kickHit': shake(0.2); fx.rings.push({ x: e.x, z: e.z, r: 24, v: 420, t: 0, life: 0.32, col: GOLD }); burst(e.x, e.z, 5, 380, [GOLD, INK]); break;
      case 'ram': shake(0.3); burst(e.x, e.z, 22, 460, INK); break;
      case 'bounce': shake(0.8); burst(e.x, 20, 40, 420, [INK, BLUE]); break;
      case 'die': shake(1); fx.flash = calm ? 0.2 : 0.8; burst(e.x, 0, 60, 480, [INK, BLUE, INK]); fx.dying = 0.01; break;
      case 'pay': { // near the car it's for; several at once stack into one
        if (e.got < s.pay * 0.02 && e.what !== 'late') { fx.hud = 1; break; } // small change: the total says it, the road stays clear
        const near = fx.pays.find((p) => p.t < 0.45 && Math.abs(p.z - e.z) < 190 && Math.abs(p.x - e.x) < 170);
        if (near) { near.got += e.got; near.t = Math.min(near.t, 0.08); near.what = e.what === 'late' ? 'late' : near.what; } else { fx.pays = fx.pays.slice(-1); fx.pays.push({ x: clamp(e.x, 74, 356), z: e.z, got: e.got, t: 0, what: e.what }); }
        fx.hud = 1; break; }
      case 'update': if (e.phase && !WEB) title({ warn: 'UPDATING', on: 'DO NOT TURN OFF', after: 'UPDATE COMPLETE' }[e.phase]); break;
      case 'beat': title(WEB ? 'NEW BEST' : 'WORST YET'); fx.rings.push({ x: s.me.x, z: 0, r: 30, v: 700, t: 0, life: 0.7, col: GOLD }); burst(s.me.x, 20, 50, 420, GOLD); break;
      case 'revive': fx.dying = 0; fx.rings.push({ x: s.me.x, z: 0, r: 20, v: 900, t: 0, life: 0.6, col: BLUE }); break;
      case 'sign': { if (WEB) break; const l = WORDS[PLACES[e.place].id]; paint(l[e.n % l.length], 900); break; }
      case 'paint': paint(e.text, e.z); break;
      case 'through': fx.title = null; break;
      case 'homeHit': fx.flash = calm ? 0.2 : 0.9; shake(1); burst(s.home.me.x, 0, 60, 480, INK); break;
      case 'pass': shake(0.35); break;
    }
  }
  const paint = (text, z) => fx.words.push({ text, z });
  const title = (text) => { fx.title = { text, t: 0 }; };

  // ---- strokes ----
  // the road and what stands beside it, scratched three times over and kept; the three take turns, so it still boils
  const LEN = 864, lands = new Map();
  function land(id, reel, dist, boil) {
    const b = boil % 3, key = `${id}|${b}`, k = Math.min(px(), 1.6), w = vw / sc + 44; let c = lands.get(key);
    if (!c) {
      if (lands.size >= 18) lands.delete(lands.keys().next().value);
      c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.round(LEN * k); g = c.getContext('2d', { alpha: false }); g.setTransform(k, 0, 0, k, (ox + 22) * k, 0); road(reel); verge(id === 'home' ? 'suburbs' : id, b); g = screen; lands.set(key, c);
    }
    const o = Math.round((youY + dist % LEN) * sc * dpr) / (sc * dpr); for (let y = o - LEN * Math.ceil((o + 22) / LEN); y < H + 22; y += LEN) g.drawImage(c, -ox - 22, y, w, LEN + 0.6);
  }
  // everything cut ahead of time, behind the menus, a few milliseconds a frame
  let todo = [], planned = '', gap = 0;
  function release() { for (const m of [kept, lands, letters]) { for (const c of m.values()) c.width = c.height = 0; m.clear(); } wear.release(); dropSprites(); todo = []; planned = ''; }
  let theirs = null; // the run they'll drive, once someone's said; until then, whichever is on
  const prepare = (s, spend = 4) => { theirs = s; return ready(s, undefined, spend); };
  function ready(s, ids = Object.keys(REEL), spend = 4) {
    const key = `${s.car.id}|${s.paint}|${ids}|${JSON.stringify(Object.entries(s.extras || {}).filter((x) => x[1]))}`;
    if (key !== planned) {
      planned = key; todo = []; const me = `me:${s.car.id}`; for (let i = letters.size; i < 44; i++) todo.push(() => { if (letters.size < 44) letters.set(`blank ${letters.size}`, document.createElement('canvas')); });
      for (const id of ids) { for (const b of [0, 1, 2]) todo.push(Object.assign(() => land(id, REEL[id], 0, b), { big: true })); for (const w of [...WORDS[id] || [], 'DRIVE AT THEM']) for (const l of w.length > 9 && w.includes(' ') ? split(w) : [w]) for (const b of [0, 1]) todo.push(() => roadWord(l, b)); }
      for (const dead of [false, true]) for (const b of [0, 1, 2]) { todo.push(() => sprite(me, s.paint || '', b, dead, s.extras)); for (const id of ids) for (const d of REEL[id].dyes) todo.push(() => sprite('pod', d, b, dead)); todo.push(() => sprite('jumpy', '#e9d7a0', b, dead)); for (const q of ['enforcer', 'vip', 'cop']) todo.push(() => sprite(q, '', b, dead)); if (!dead) todo.push(() => sprite('lorry', '', b), () => sprite('tanker', '', b)); }
      for (const v of [0, 1, 2]) { for (const col of [INK, RED]) for (const n of [5, 9]) todo.push(() => beams(0, 0, 1, 9, 50, col, 1, v, 0, n)); for (const [col, n] of [[GOLD, 9], ['#bcd6ff', 9], [BLUE, 6], [RED, 6], [INK, 8]]) todo.push(() => beams(0, 0, -1, 9, 50, col, 1, v, 0, n)); }
      todo.push(() => { for (const c of ['232,36,47', '61,139,255']) { glow(c, 0, 0, 9, 0.42); glow(c, 0, 0, 9, 0.4); } }, () => { light(); dusk(); edge(0); edge(1); }); wear.ready(s.extras, todo);
    }
    if (!todo.length) return false; if (gap > 0) { gap--; return true; }
    const t0 = performance.now(); g.save(); g.setTransform(1, 0, 0, 1, -9999, -9999); do { const f = todo.shift(); f(); if (f.big) { gap = 3; break; } } while (todo.length && performance.now() - t0 < spend); g.restore(); return true;
  }

  function cut(x1, y1, x2, y2, seed, amp = 1) { g.moveTo(x1 + (h(seed) - 0.5) * 2 * amp, y1); g.lineTo(x2 + (h(seed + 0.7) - 0.5) * 2 * amp, y2); }
  function road(reel) {
    g.fillStyle = reel.bg; g.fillRect(-ox - 22, 0, vw / sc + 44, LEN); g.fillStyle = reel.road; g.fillRect(ROAD_L, 0, ROAD_R - ROAD_L, LEN);
    // dye soaked in from the edges
    for (const [a, b] of [[ROAD_L - 30, ROAD_L + 90], [ROAD_R + 30, ROAD_R - 90]]) { const q = g.createLinearGradient(a, 0, b, 0); q.addColorStop(0, reel.glow); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(Math.min(a, b), 0, 120, LEN); }
    g.lineCap = 'round'; const n = h(g.canvas.width + lands.size * 7.3) * 40;
    g.strokeStyle = reel.edge; g.lineWidth = 2.6; g.beginPath(); for (const x of [ROAD_L, ROAD_R]) for (let y = 0; y < LEN; y += 72) cut(x, y, x, y + 74, y * 0.13 + x + n, 1.2);
    g.stroke(); g.strokeStyle = INK; g.lineWidth = 0.9; g.globalAlpha = 0.7; g.beginPath(); for (const x of [ROAD_L - 4, ROAD_R + 4]) for (let y = 0; y < LEN; y += 54) cut(x, y, x, y + 57, y * 0.19 + x + n * 2, 1.4);
    g.stroke(); g.globalAlpha = 1;
  }
  function dashes(dist, boil, v) { // they stretch into streaks as you speed up
    const gap = 96, len = 26 + v * 0.05, o = dist % gap; g.strokeStyle = INK; g.lineCap = 'round'; g.lineWidth = 1.2; g.globalAlpha = 0.34; g.beginPath();
    for (let i = 1; i < LANES; i++) for (let y = -gap + o; y < H + gap; y += gap) cut(ROAD_L + i * LANE, y, ROAD_L + i * LANE, y + len, Math.floor((dist - y) / gap) * 7 + i + boil * 0.31, 1.3);
    g.stroke(); g.globalAlpha = 1;
  }

  // beside the road: one thing every 72 px a side, the same thing each time you pass that spot
  function verge(id, boil) {
    const step = 72, around = LEN / step, spread = Math.max(1, Math.ceil(ox / 70) + 1);
    g.lineCap = 'round';
    for (let j = -1; j <= around + 1; j++) {
      const k = (j + around) % around, y = LEN - j * step;
      for (const side of [-1, 1]) for (let c = 0; c < spread; c++) {
        const n = k * 13 + side * 5 + c * 101, r = h(n), x = side < 0 ? ROAD_L - 17 - c * 70 - (c ? r * 30 : 0) : ROAD_R + 17 + c * 70 + (c ? r * 30 : 0), w = n + boil * 0.37;
        g.strokeStyle = INK; g.globalAlpha = c ? 0.3 : 0.55; g.lineWidth = 1.1; g.beginPath();
        if (id === 'expressway') { // guard rail posts, scrub, the odd lamp
          if (!c) { cut(x + side * -7, y - 5, x + side * -7, y + 5, w); if (k % 6 === 0) lamp(x, y, side, '#cfe0ff', w); } else for (let i = 0; i < 4; i++) cut(x, y, x + (h(n + i) - 0.5) * 26, y - 8 - h(n + i * 2) * 14, w + i, 1.5);
        } else if (id === 'city') { // lit windows
          if (!c && k % 3 === 0) lamp(x, y, side, '#ffb060', w);
          else { const bw = c ? 26 : 9, bh = 28; g.rect(x - bw + h(w), y - bh + h(w + 1), bw * 2, bh * 2); g.fillStyle = r > 0.45 ? 'rgba(255,170,80,.5)' : 'rgba(255,170,80,.10)'; for (let i = 0; i < (c ? 6 : 2); i++) if (h(n + i * 3) > 0.35) g.fillRect(x - bw + 5 + (i % 3) * 16, y - 18 + Math.floor(i / 3) * 24, c ? 8 : 5, 11); }
        } else if (id === 'tunnel') { // tiles, and lamps rushing past
          g.rect(x - 13, y - 36, 26, 34); g.rect(x - 13, y + 1, 26, 34); if (!c && k % 4 === 0) lamp(x + side * -4, y, side, '#7dffd8', w);
        } else if (id === 'bridge') { // cables, and water far below
          if (!c) { cut(x, y - 37, x, y + 37, w); cut(x - 9, y - 30, x + 9, y + 30, w + 1); cut(x + 9, y - 30, x - 9, y + 30, w + 2); } else for (let i = 0; i < 3; i++) { const a = x + (h(n + i) - 0.5) * 50, b = y + (h(n + i * 5) - 0.5) * 60; g.moveTo(a, b); g.quadraticCurveTo(a + 9, b - 5, a + 18, b); }
        } else { // hedges, letterboxes, porch lights
          if (!c && k % 4 === 0) { cut(x, y, x, y + 12, w); g.rect(x - 5, y - 7, 10, 7); }
          else if (c && r > 0.4) { g.moveTo(x - 24, y); g.lineTo(x, y - 22); g.lineTo(x + 24, y); g.rect(x - 19, y, 38, 26); g.fillStyle = 'rgba(255,205,110,.75)'; g.fillRect(x - 5, y + 7, 10, 12); }
          else for (let i = 0; i < 3; i++) g.ellipse(x + (i - 1) * 6, y + i * 5, 7 + h(w + i) * 2, 6, 0, 0.2, 6);
        }
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  }
  function lamp(x, y, side, col, w) { cut(x, y, x - side * 13, y - 3, w, 0.8); g.fillStyle = col; g.globalAlpha = 0.9; g.beginPath(); g.arc(x - side * 13, y - 3, 2.6, 0, 7); g.fill(); const q = g.createRadialGradient(x - side * 13, y - 3, 2, x - side * 13, y - 3, 58); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 0.26; g.fillStyle = q; g.fillRect(x - side * 13 - 58, y - 61, 116, 116); g.globalAlpha = 0.55; g.beginPath(); }

  function words(dt, moved, boil, reel) {
    fx.words = fx.words.filter((w) => w.z > -300);
    for (const w of fx.words) {
      w.z -= moved; const y = youY - w.z; if (y < -200 || y > H + 60) continue;
      g.strokeStyle = INK; g.globalAlpha = 0.5;
      const parts = w.text.length > 9 && w.text.includes(' ') ? split(w.text) : [w.text];
      parts.forEach((p, i) => { const c = roadWord(p, boil % 2); g.drawImage(c, W / 2 - c.ax, y - (parts.length - 1 - i) * 128 - 100 - c.ay, c.w, c.hh); });
      g.globalAlpha = 1;
    }
  }
  function roadWord(p, b) { const size = Math.min(40, 330 / width(p, 1)); return keep(`road|${p}|${b}`, 380, 150, 190, 25, px() * 0.6, () => { g.strokeStyle = INK; write(g, p, 0, 0, size, { seed: 3 + (b), sy: 96 / size, line: 0.11, wobble: 0.035 }); }); }
  const light = () => keep('light', 64, 300, 32, 0, 1, () => { const q = g.createLinearGradient(0, 300, 0, 0); q.addColorStop(0, 'rgba(120,170,255,.24)'); q.addColorStop(1, 'rgba(120,170,255,0)'); g.fillStyle = q; g.beginPath(); g.moveTo(-10, 300); g.lineTo(10, 300); g.lineTo(30, 0); g.lineTo(-30, 0); g.fill(); }), dusk = () => keep('dark', 4, 200, 0, 0, 1, () => { const q = g.createLinearGradient(0, 0, 0, 200); q.addColorStop(0, 'rgba(0,6,4,.8)'); q.addColorStop(0.55, 'rgba(0,6,4,.45)'); q.addColorStop(1, 'rgba(0,6,4,0)'); g.fillStyle = q; g.fillRect(0, 0, 4, 200); }), edge = (side) => keep(`edge|${side}`, 64, 4, 0, 0, 1, () => { const l = g.createLinearGradient(side ? 64 : 0, 0, side ? 0 : 64, 0); l.addColorStop(0, `rgba(${side ? '61,139,255' : '232,36,47'},1)`); l.addColorStop(1, `rgba(${side ? '61,139,255' : '232,36,47'},0)`); g.fillStyle = l; g.fillRect(0, 0, 64, 4); });
  function split(t) { const a = t.split(' '), m = Math.ceil(a.length / 2); return [a.slice(0, m).join(' '), a.slice(m).join(' ')]; }

  function beams(x, y, dir, w, len, col, a, boil, seed, n = 7) { // light as a spray of scratches
    const v = (boil + seed) % 3, c = keep(`beam|${dir}|${col}|${n}|${v}`, 60, 110, 30, 5, Math.min(px(), 1.6), () => { g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < n; i++) { const k = (i / (n - 1) - 0.5) * 2, l = 100 * (0.55 + h(v * 7 + i * 3) * 0.45); cut(k * 8.4, dir > 0 ? 0 : 100, k * 21, dir > 0 ? l : 100 - l, v * 5 + i, 3); } g.stroke(); });
    g.globalAlpha = a; g.drawImage(c, x - 30 * w / 20, dir > 0 ? y - 5 * len / 100 : y - len * 1.05, c.w * w / 20, c.hh * len / 100); g.globalAlpha = 1;
  }

  function car(s, c, boil, reel, dark) {
    const y = youY - c.z; if (y < -150 || y > H + 150) return;
    const K = KINDS[c.kind], b = (boil + c.id) % 3, wrecked = c.state === 'wreck', dye = c.kind === 'pod' ? reel.dyes[c.seed % 4] : c.kind === 'jumpy' ? '#e9d7a0' : '';
    const big = K.mass > 3, dead = wrecked && !big && c.looseT > 0.12, since = clock - c.popAt, pop = since >= 0 && since < 0.2 ? 1 - since / 0.2 : 0; // a wrecked car is scribbled out and faded: harmless. A lorry never is
    const sp = sprite(c.kind, dye, b, dead);
    let x = c.x, a = c.a;
    const f = c.fear;
    if (f > 0) { x += (h(clock * 60 + c.id) - 0.5) * 5 * f; a += (h(clock * 70 + c.id) - 0.5) * 0.16 * f; }
    if (c.state !== 'wreck') {
      const enf = c.kind === 'enforcer', cop = c.kind === 'cop';
      if (enf) glow('232,36,47', x, y, 74, 0.42);
      if (cop) glow(Math.floor(clock * 5 + c.x * 0.02) % 2 ? '232,36,47' : '61,139,255', x, y, 80, 0.4);
      beams(x, y + K.h / 2, 1, K.w * 0.45, (dark ? 95 : 48) + f * 60, enf ? RED : INK, (dark ? 0.5 : 0.26) + f * 0.5, boil, c.id, f > 0.2 ? 9 : 5);
    }
    g.save(); g.translate(x, y); g.rotate(-a); if (f > 0) g.scale(1 + f * 0.05, 1 - f * 0.07);
    if (pop) { g.scale(1 + pop * 0.2, 1 + pop * 0.2); g.rotate(-pop * 0.22 * Math.sign(c.vx || 1)); } if (dead) g.globalAlpha = 0.55;
    g.drawImage(sp, -sp.ww / 2, -sp.hh / 2, sp.ww, sp.hh);
    if (!wrecked) { // eyes
      const e = K.w * 0.31, wide = 2.3 + f * 2.6; g.fillStyle = c.kind === 'enforcer' ? RED : f > 0.05 ? '#fff' : '#ffe9b8'; g.beginPath(); g.arc(-e, K.h / 2 - 5, wide, 0, 7); g.arc(e, K.h / 2 - 5, wide, 0, 7); g.fill();
      if (c.state === 'bail') { g.strokeStyle = GOLD; g.lineWidth = 2.2; g.beginPath(); g.moveTo(-e, -K.h / 2 - 3); g.lineTo(-e, -K.h / 2 - 13); g.moveTo(e, -K.h / 2 - 3); g.lineTo(e, -K.h / 2 - 13); g.stroke(); }
    } else if (big && (calm || Math.floor(clock * 5 + c.id) % 2)) for (const [r, col] of [[11, 'rgba(255,40,40,.4)'], [4.4, '#ff3038']]) { g.fillStyle = col; for (const [a1, b1] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.arc(a1 * (K.w / 2 - 3), b1 * (K.h / 2 - 5), r, 0, 7); g.fill(); } }
    g.restore();
    if (s.upd && s.upd.phase !== 'after' && c.state === 'drive' && KINDS[c.kind].yields && !c.old && c.wall === undefined && y > -40) { // installing: a wheel that goes round, slowly
      const on = s.upd.phase === 'on', part = on ? 1 - s.upd.t / s.upd.len : 0; g.fillStyle = 'rgba(7,8,12,.62)'; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill();
      g.strokeStyle = on ? INK : '#7fc4ff'; g.lineWidth = 3; g.beginPath(); if (on) g.arc(x, y, 10, -1.57, -1.57 + 6.28 * part); else { const a0 = clock * 9; g.arc(x, y, 10, a0, a0 + 2); } g.stroke();
    }
    if (f > 0.04 && c.state === 'drive') { // the ring that closes as it loses its nerve
      const r = lerp(64, 34, f); g.strokeStyle = INK; g.lineWidth = 1 + f * 2; g.globalAlpha = 0.35 + 0.65 * f; g.beginPath();
      const st = h(c.id + boil) * 6; g.arc(x, y, r, st, st + 5.4 * Math.max(0.25, f)); g.stroke(); g.globalAlpha = 1;
    }
    if (c.state !== 'drive' && Math.abs(c.vx) > 90 && fx.skids.length < 260) { const d = s.dist + c.z; if (c.skX !== undefined && Math.abs(c.skX - c.x) < 60) fx.skids.push({ x: c.x, x0: c.skX, d, dy: d - c.skD }); c.skX = c.x; c.skD = d; }
  }

  function you(s, boil, x, y) {
    const me = s.me, id = `me:${s.car.id}`, sp = sprite(id, s.paint || '', boil % 3, me.dead && s.overT > 0.15, s.extras);
    if (!me.dead) {
      const len = 250 + Math.min(120, s.chain * 7), col = s.burn > 0 ? GOLD : '#bcd6ff';
      const lc = light(); g.drawImage(lc, x - 32, y - len, 64, len - 24);
      beams(x, y - me.h / 2, -1, 15, len * 0.7, col, 0.42, boil, 5, 9);
      // the chain: flames of dye behind you, one more for each few links
      const n = 2 + Math.min(9, s.chain * 0.6), L = 18 + Math.min(80, s.chain * 5) * (0.75 + 0.25 * h(clock * 30));
      g.lineWidth = 2; for (let i = 0; i < n; i++) { g.strokeStyle = s.burn > 0 ? GOLD : i % 3 ? BLUE : INK; g.beginPath(); const k = (i / (n - 1) - 0.5) * 1.5; cut(x + k * me.w * 0.55, y + me.h / 2, x + k * me.w * 0.75 - me.vx * 0.02, y + me.h / 2 + L * (0.4 + h(i + boil) * 0.6), i + boil, 2); g.stroke(); }
      if (me.inv > 0 && s.burn <= 0) { g.strokeStyle = BLUE; g.lineWidth = 2; g.globalAlpha = 0.8; g.beginPath(); g.arc(x, y, 42 + h(boil) * 4, 0, 6.3); g.stroke(); g.globalAlpha = 1; }
    }
    g.save(); g.translate(x, y); g.rotate(me.dead ? me.spin : clamp(me.vx / 1050, -1, 1) * 0.3); g.drawImage(sp, -sp.ww / 2, -sp.hh / 2, sp.ww, sp.hh); g.restore(); wear.top(g, s, me.dead ? 0 : clamp(me.vx / 1050, -1, 1) * 0.3, x, y);
  }

  function particles(dt, moved) {
    // skid marks belong to the road; bits and rings fly over it
    fx.bits = fx.bits.filter((b) => (b.t += dt) < b.life);
    g.lineCap = 'round';
    for (const b of fx.bits) { b.x += b.vx * dt; b.z += b.vz * dt - moved * 0.75; b.vx *= Math.exp(-dt * 2.4); b.vz *= Math.exp(-dt * 2.4); const k = 1 - b.t / b.life, y = youY - b.z; g.globalAlpha = Math.min(1, k * 1.6); g.strokeStyle = b.col; g.lineWidth = b.r; g.beginPath(); g.moveTo(b.x, y); g.lineTo(b.x - b.vx * 0.035, y + b.vz * 0.035 - moved * 0.4); g.stroke(); }
    fx.rings = fx.rings.filter((r) => (r.t += dt) < r.life);
    for (const r of fx.rings) { r.r += r.v * dt; r.z -= moved; g.globalAlpha = 1 - r.t / r.life; g.strokeStyle = r.col; g.lineWidth = 3 * (1 - r.t / r.life) + 0.5; g.beginPath(); g.ellipse(r.x, youY - r.z, r.r, r.r * 0.94, h(r.r), 0, 6.3); g.stroke(); }
    g.globalAlpha = 1;
  }
  function pays(s, dt, moved, boil) {
    fx.pays = fx.pays.filter((p) => (p.t += dt) < 0.95);
    for (const p of fx.pays) { p.z += dt * 40 - moved * 0.55; const k = p.t / 0.95, y = clamp(youY - p.z, 96, H - 40), pop = 1 + Math.max(0, 0.16 - p.t) * 3, size0 = clamp(9 + Math.log10(Math.max(10, p.got)) * 2.4, 12, 27), size = size0 * pop; if (fx.pile && fx.pile.n >= 3 && Math.abs(y - (youY - fx.pile.z - 44)) < 46) continue; g.globalAlpha = k > 0.65 ? (1 - k) / 0.35 : 1; const hw = width(money(p.got), size) / 2 + 8; ink(money(p.got), clamp(p.x, hw, W - hw), y, size, p.what === 'late' ? GOLD : INK, boil, 0.5, size0, p); }
    g.globalAlpha = 1;
    if (fx.pile) { const p = fx.pile; p.t += dt; p.z -= moved * 0.6; if (p.t > 1.1) fx.pile = said.pile.said = null; else if (p.n >= 3) { g.globalAlpha = p.t > 0.8 ? (1.1 - p.t) / 0.3 : 1; const y = clamp(youY - p.z - 44, 130, H * 0.62); const say = `${p.n} CAR PILEUP`; let size = 19 + Math.min(16, p.n * 1.6) + Math.max(0, 0.15 - p.t) * 60; size *= Math.min(1, (W - 36) / width(say, size)); ink(say, W / 2, y, size, p.n >= 6 ? GOLD : INK, boil, 0.5, 19 + Math.min(16, p.n * 1.6), said.pile); g.globalAlpha = 1; } }
  }
  // dark bed first so it reads over anything. base: its size at rest, so a line that pops isn't cut again. One new cutting a
  // frame is plenty: until its turn comes, a line shows one it already has
  let cutAt = -1; const said = { total: {}, pile: {} };
  // who: a number that keeps changing (the total, a pay, the pileup) shows what it last said until its turn comes, a frame or two later
  function ink(text, x, y, size, col, boil, align = 0.5, base = size, who = null) {
    if (who) { const any = (t) => [0, 1, 2].some((v) => letters.has(`${t}|${Math.max(12, Math.ceil(base / 6) * 6)}|${col}|${v}`)); if (cutAt === clock && who.said && !any(text) && any(who.said)) text = who.said; else who.said = text; }
    const z = Math.max(12, Math.ceil(base / 6) * 6), wd = width(text, z), s = size / z, has = (v) => letters.has(`${text}|${z}|${col}|${v}`); let b = boil % 3; if (!has(b)) { const v = [0, 1, 2].find(has); if (v !== undefined && cutAt === clock) b = v; else cutAt = clock; }
    const c = keep(`${text}|${z}|${col}|${b}`, wd + z * 1.4, z * 2, z * 0.7, z * 0.5, px(), () => {
      g.strokeStyle = 'rgba(0,0,0,.72)'; write(g, text, 0, 0, z, { align: 0, seed: b, line: 0.42, passes: 1, wobble: 0.02 }); g.strokeStyle = col; write(g, text, 0, 0, z, { align: 0, seed: b + 1, line: 0.13 }); }, letters, 44);
    g.drawImage(c, x - (align * wd + c.ax) * s, y - c.ay * s, c.w * s, c.hh * s);
  }

  function film(boil, dt) {
    g.fillStyle = grain[boil % 3]; g.save(); g.translate(h(boil) * 200, h(boil * 3) * 200); g.fillRect(-ox - 220, -220, vw / sc + 460, H + 460); g.restore();
    g.strokeStyle = 'rgba(242,239,230,.22)'; g.lineWidth = 0.7; g.beginPath(); const e = Math.floor(clock / 2.6); // two long scratches that wander
    for (const k of [0, 1]) { const x = -ox + h(e + k * 40) * (vw / sc); if (h(e * 2 + k) > 0.35) cut(x, -10, x + (h(e + k) - 0.5) * 8, H + 10, boil * 0.1 + k, 0.7); }
    if (h(boil * 7.7) > 0.965) { const x = h(boil) * W, y = h(boil * 2) * H; g.moveTo(x, y); g.bezierCurveTo(x + 20, y - 30, x + 44, y + 22, x + 30, y + 50); } g.stroke();
  }

  // ---- one frame ----
  function frame(s, dt, ui = {}) {
    if (solo) ready(ui.bare && theirs || s, undefined, ui.bare || s.over || s.home ? 4 : 0); clock += dt; const boil = Math.floor(clock * 12);
    g.setTransform(dpr * sc, 0, 0, dpr * sc, 0, 0); g.translate(ox, 0); g.globalAlpha = 1;
    fx.trauma = Math.max(0, fx.trauma - dt * 1.7); const tr = fx.trauma ** 2;
    const weave = calm ? 0 : 0.6;
    g.save(); g.translate((h(boil * 1.3) - 0.5) * weave + (h(clock * 50) - 0.5) * 22 * tr, (h(boil * 2.1) - 0.5) * weave + (h(clock * 57) - 0.5) * 22 * tr);
    if (s.home) homeScene(s, dt, boil);
    else scene(s, dt, boil, ui);
    g.restore();
    film(boil, dt);
    // negative
    const want = s.burn > 0 && !s.home && !ui.bare ? (s.burn < 0.9 && !calm ? (Math.floor(s.burn * 9) % 2 ? 1 : 0.0) : 1) : 0;
    fx.neg += (want - fx.neg) * Math.min(1, dt * 26);
    if (fx.neg > 0.02) { if (calm) { g.fillStyle = `rgba(255,200,60,${0.2 * fx.neg})`; g.fillRect(-ox - 9, -9, vw / sc + 18, H + 18); } else { const k = Math.round(255 * (fx.neg > 0.5 ? 1 : fx.neg)); g.globalCompositeOperation = 'difference'; g.fillStyle = `rgb(${k},${k},${k})`; g.fillRect(-ox - 9, -9, vw / sc + 18, H + 18); g.globalCompositeOperation = 'source-over'; } }
    if (fx.flash > 0.01) { g.fillStyle = `rgba(255,252,240,${fx.flash})`; g.fillRect(-ox - 9, -9, vw / sc + 18, H + 18); fx.flash *= Math.exp(-dt * 9); }
    if (!ui.bare && !s.home) hud(s, dt, boil, ui);
  }

  function scene(s, dt, boil, ui) {
    const P = PLACES[s.place], reel = REEL[P.id], moved = s.v * dt, dark = P.id === 'tunnel';
    land(P.id, reel, s.dist, boil); dashes(s.dist, boil, s.v); words(dt, moved, boil, reel);
    fx.skids = fx.skids.filter((k) => k.d - s.dist > -260); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3; g.beginPath(); for (const k of fx.skids) { const y = youY - (k.d - s.dist); g.moveTo(k.x - 11, y); g.lineTo(k.x0 - 11, y + k.dy); g.moveTo(k.x + 11, y); g.lineTo(k.x0 + 11, y + k.dy); } g.stroke();
    if (dark) { const c = dusk(); g.drawImage(c, 1, 0, 2, 200, -ox, 0, vw / sc, youY); }
    wear.under(g, s, dt, moved, youY, calm);
    for (const big of [false, true]) for (const c of s.cars) if (c.state === 'wreck' && KINDS[c.kind].mass > 3 === big) car(s, c, boil, reel, dark);
    for (const c of s.cars) if (c.state !== 'wreck') car(s, c, boil, reel, dark);
    if (ui.rival) { const r = ui.rival, y = youY - clamp(r.z || 0, -90, 260), sp = sprite(`rival:${r.car || 'hatch'}`, '', boil % 3); g.globalAlpha = 0.6; g.drawImage(sp, r.x - sp.ww / 2, y - sp.hh / 2, sp.ww, sp.hh); beams(r.x, y - 26, -1, 14, 120, ORANGE, 0.35, boil, 9, 6); g.globalAlpha = 1; }
    you(s, boil, s.me.x, youY); wear.over(g, s, dt, youY);
    particles(dt, moved); if (ui.bare) { fx.pays.length = 0; fx.pile = null; fx.flash = 0; } else pays(s, dt, moved, boil);
    // the police: light climbing both edges, then their bonnets
    const near = s.mode === 'duel' || s.me.dead && s.cause !== 'busted' ? 0 : clamp((0.55 - s.lead) / 0.55, 0, 1);
    if (near > 0) {
      const beat = calm ? 0.5 : Math.floor(clock * (3 + near * 4)) % 2;
      for (const side of [0, 1]) { const col = side === beat || calm ? (side ? '61,139,255' : '232,36,47') : null; if (!col) continue; const x = side ? W + ox : -ox, top = H * (1 - near * 1.05), wide = 60 + 70 * near, q = edge(side); for (let k = 0; k < 8; k++) { g.globalAlpha = (k + 1) / 8 * (0.35 + near * 0.5); const y0 = lerp(top, H, k / 14), y1 = k === 7 ? H + 20 : lerp(top, H, (k + 1) / 14); g.drawImage(q, 0, 1, 64, 2, side ? x - wide : x, y0, wide, y1 - y0); } g.globalAlpha = 1; }
      for (const [i, x] of [ROAD_L + 34, ROAD_R - 34].entries()) { const y = lerp(H + 90, youY + 44, near) + Math.sin(clock * 5 + i * 2) * 4, sp = sprite('cop', '', boil % 3); g.save(); g.translate(x, y); g.rotate(Math.PI); g.drawImage(sp, -sp.ww / 2, -sp.hh / 2, sp.ww, sp.hh); g.restore(); beams(x, y - 32, -1, 16, 70, i ? BLUE : RED, 0.6, boil, i, 6); }
    }
  }

  function hud(s, dt, boil, ui) {
    const top = (ui.safeTop || 0) / sc + 18;
    fx.hud = Math.max(0, fx.hud - dt * 5);
    ink(money(s.pay), 18, top, 23 + fx.hud * 3, s.beat ? GOLD : INK, boil, 0, 23, said.total);
    if (s.best > 0 && !s.beat && s.pay > s.best * 0.5) { const k = s.pay / s.best; g.strokeStyle = GOLD; g.lineWidth = 2; g.globalAlpha = 0.45 + 0.55 * k; g.beginPath(); g.moveTo(18, top - 7); g.lineTo(18 + width(money(s.pay), 23) * (k * 2 - 1), top - 7); g.stroke(); g.globalAlpha = 1; }
    const m = mult(s); if (s.chain > 1) { // the chain: its multiplier, and a scratch that burns down as it runs out
      const y = top + 36; if (m > 1) ink(`x${m}`, 18, y, 18, m >= 6 ? GOLD : BLUE, boil, 0);
      const k = clamp(s.chainT / (T.CHAIN_S * (s.car.chainS || 1)), 0, 1), x0 = m > 1 ? 58 : 18; g.strokeStyle = m >= 6 ? GOLD : BLUE; g.lineWidth = 3; g.beginPath(); cut(x0, y + 9, x0 + 84 * k, y + 9, boil, 0); g.stroke();
      if (s.burn <= 0) { const left = clamp(s.chain / s.burnAt, 0, 1); g.strokeStyle = INK; g.globalAlpha = 0.6; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x0, y + 15); g.lineTo(x0 + 84 * left, y + 15); g.stroke(); g.globalAlpha = 1; }
    }
    if (ui.rivalPay !== undefined) { ink(money(ui.rivalPay), W - 18, top + 44, 16, ORANGE, boil, 1); ink(String(Math.max(0, Math.ceil(T.DUEL_S - s.t))), W / 2, top + 40, 20, INK, boil); }
    if (fx.title) { const t = fx.title; t.t += dt; if (t.t > 2) fx.title = null; else { g.globalAlpha = t.t > 1.6 ? (2 - t.t) / 0.4 : Math.min(1, t.t * 8); const size = Math.min(34, 350 / width(t.text, 1)); ink(t.text, W / 2, H * 0.24, size, INK, boil); g.globalAlpha = 1; } }
  }

  // ---- the end: the film turns over ----
  function homeScene(s, dt, boil) {
    const H0 = s.home, turn = H0.phase === 'turn', reel = REEL.home, spinH = H / 2;
    if (turn) {
      const k = clamp((H0.t - 0.5) / 2.3, 0, 1), e = k * k * (3 - 2 * k);
      g.fillStyle = REEL.home.bg; g.fillRect(-ox - 60, -60, vw / sc + 120, H + 120);
      g.save(); g.translate(W / 2, spinH); g.rotate(Math.PI * e); const z = 1 - 0.16 * Math.sin(Math.PI * e); g.scale(z, z); g.translate(-W / 2, -spinH);
      land(e > 0.5 ? 'home' : 'suburbs', e > 0.5 ? reel : REEL.suburbs, H0.d, boil); dashes(H0.d, boil, 150); you(s, boil, s.me.x, youY); g.restore();
      return;
    }
    const d = H0.d; land('home', reel, d, boil); dashes(d, boil, H0.v);
    // paint for people going the right way
    g.strokeStyle = INK; g.globalAlpha = 0.4; for (const at of [900, 2600]) { const y = youY - (at - H0.d); if (y > -150 && y < H + 50) { write(g, 'RIGHT', W / 2, y, 34, { seed: 3 + boil % 2, sy: 2.4 }); write(g, 'WAY', W / 2, y + 100, 34, { seed: 4 + boil % 2, sy: 2.4 }); } } g.globalAlpha = 1;
    const come = H0.phase === 'drive' && H0.him.n === 0 ? clamp(1 - H0.t * 1.4, 0, 1) : 0;
    // you, an ordinary car
    const y = youY + come * 260, sp = sprite('pod', '#7c8a70', boil % 3, H0.hit);
    if (!H0.hit) beams(H0.me.x, y - 30, -1, 17, 170, INK, 0.45, boil, 4, 8);
    g.save(); g.translate(H0.me.x, y); g.rotate(Math.PI + (H0.hit ? H0.t * 2 * Math.exp(-H0.t) : 0)); g.drawImage(sp, -sp.ww / 2, -sp.hh / 2, sp.ww, sp.hh); g.restore();
    // and him
    const him = H0.him, hy = youY - him.z, me = sprite(`me:${s.car.id}`, s.paint || '', boil % 3, false, s.extras);
    if (H0.phase === 'drive' || H0.hit) { glow('61,139,255', him.x, hy, 120, 0.5); beams(him.x, hy + 28, 1, 16, 260, '#bcd6ff', 0.7, boil, 6, 11); g.save(); g.translate(him.x, hy); g.rotate(Math.PI); g.drawImage(me, -me.ww / 2, -me.hh / 2, me.ww, me.hh); g.restore(); }
    particles(dt, H0.v * dt);
    if (H0.phase === 'end') { // the porch light, or the dark
      const k = clamp((H0.t - 0.8) / 1.6, 0, 1); g.fillStyle = H0.hit ? `rgba(4,4,6,${k})` : `rgba(255,214,130,${k * 0.92})`; g.fillRect(-ox - 60, -60, vw / sc + 120, H + 120);
      if (k > 0.3) { g.globalAlpha = (k - 0.3) / 0.7; g.strokeStyle = H0.hit ? INK : '#2b1b10'; write(g, H0.hit ? 'ALMOST HOME' : 'HOME', W / 2, H * 0.42, H0.hit ? 32 : 54, { seed: boil % 3, line: 0.12 }); g.globalAlpha = 1; }
    }
  }

  // your car, nose up, for the garage
  function portrait(q, id, w, h, paint, on) { const sp = sprite(`me:${id}`, paint || '', 0, false, on), k = Math.min(w / sp.ww, h / sp.hh) * (wear.wide(on) ? 0.62 : 1); q.drawImage(sp, (w - sp.ww * k) / 2, (h - sp.hh * k) / 2, sp.ww * k, sp.hh * k); if (on) { q.save(); q.translate(w / 2, h / 2); q.scale(k, k); wear.show(q, on, k); q.restore(); } }
  return { portrait, resize, frame, event, reset, prepare, ready, release, lend() { solo = false; }, get prepared() { return !!planned && !todo.length; }, title, paint, toWorld, set calm(v) { calm = v; }, get calm() { return calm; }, get quality() { return quality; }, set quality(v) { if (v === quality) return; quality = v; dpr = Math.min(devicePixelRatio || 1, 2.5) * v; canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr); }, get H() { return H; }, get youY() { return youY; } };
}
