// Liquid. Nothing here draws a car: this look tells the iPhone where everything is, and the phone puts its own Liquid
// Glass there (app/ios/App/App/GlassStage.swift). From the back: the road, light and words on it (pictures made here,
// moved by the phone), glass cars, glass behind the menus, then this page, see-through, with the letters and sparks.
// Only the iPhone app on iOS 26 or later says `wwGlass`, so nobody else is offered it.
//
// What's sent to `glass`:
//   { t: 'on', kinds: { name: { w, h, top, end, eyes, big, lamp } } }     sizes in points; eyes: headlights
//   { t: 'img', k, url }                                                      a picture, once
//   { t: 'f', road: [k, a, b, c, d, e, f, x, w, h, off], under: [[k, x, y, w, h, turn, alpha]], cars: [[id, kind, colour, x, y, turn, state, open]], hud: [x, y, w, h] | null }
//   { t: 'menu', items: [[x, y, w, h, r, colour | -1]] }, { t: 'press', i, on }, { t: 'off' }
import { makeKit, size } from './look-kit.js';
import { trace, ell, rr, h, TAU } from './shapes.js';
import { wrapOf, wrapOn } from './extras.js';
import { W, ROAD_L, ROAD_R, LANE, LANES, CARS } from './tune.js';

export const hasGlass = () => !!(globalThis.wwGlass && globalThis.webkit?.messageHandlers?.glass);
const post = (m) => globalThis.webkit.messageHandlers.glass.postMessage(m);
const num = (hex) => parseInt(hex.slice(1), 16), BLUE = '#0a4dff', RED = '#ff2d20', GOLD = '#e8c986', ORANGE = '#ff9a4a', WHITE = '#ffffff';

// Night, after rain. The road is black, and what the glass has to bend is light: lamps along the kerb, their long
// reflections, headlights.
const REELS = {
  expressway: { lamp: '#ffb067', far: '#2b4a78', road: '#0b0d12', dyes: ['#c9d3de', '#8f9cab', '#b7ada0', '#6f7c8c'] },
  city: { lamp: '#ff5f8a', far: '#3d5cff', road: '#0b0a14', dyes: ['#c9d3de', '#8f9cab', '#a99fb8', '#6f7c8c'] },
  tunnel: { lamp: '#ffc98a', far: '#1f8f86', road: '#080d0e', dyes: ['#c9d3de', '#8f9cab', '#a3b5ae', '#6f7c8c'] },
  bridge: { lamp: '#9fd0ff', far: '#1c4fa8', road: '#070c16', dyes: ['#c9d3de', '#8f9cab', '#a0b2c8', '#6f7c8c'] },
  suburbs: { lamp: '#ff9a5a', far: '#6a3a8c', road: '#0e0a10', dyes: ['#c9d3de', '#8f9cab', '#bcaaa2', '#6f7c8c'] },
  home: { lamp: '#ffd9a0', far: '#a8683c', road: '#100c0a', dyes: ['#c9d3de', '#8f9cab', '#b7ada0', '#6f7c8c'] },
};
const WORDS = { expressway: ['WRONG WAY', 'TURN AROUND'], city: ['NO ENTRY', 'WRONG WAY'], tunnel: ['KEEP CLEAR', 'WRONG WAY'], bridge: ['NO ENTRY', 'STOP'], suburbs: ['SLOW', 'NO ENTRY'] };

// Colour only where it means something: pearl and smoke for whatever yields, darker and heavier for whatever doesn't.
const TINT = { jumpy: '#f2ede2', lorry: '#3b414e', tanker: '#8a0a1c', enforcer: '#050507', vip: '#c9a45c', cop: '#dfe5ee' };
const LAMP = { pod: '#fff1d6', jumpy: '#ffffff', lorry: '#ff9a2e', tanker: '#ff3b30', enforcer: '#ff2d20', vip: '#ffe2a6', cop: '#ffffff' };
const MINE = { hatch: [9, 6], icecream: [7, 4], dodgem: [17, 17], racer: [13, 6], hearse: [8, 4], sign: [20, 20] };
const ROUND = { pod: [9, 15], jumpy: [12, 14], lorry: [5, 9], tanker: [16, 9], enforcer: [6, 18], vip: [9, 12], cop: [9, 13] };
const STATE = { drive: 0, bail: 1, asleep: 2 };

export function makeLiquid(canvas) {
  // the page's own canvas can't be seen through, so this one goes over it, and that one gives its memory back
  const top = document.createElement('canvas'); top.id = 'over'; top.style.pointerEvents = 'none'; canvas.after(top); document.body.classList.add('liquid');
  const sent = new Set(); let K = null, now = null, items = '', dead = false;
  const road = (id) => { const t = K.tileOf(id), k = `road ${id}`; if (!sent.has(k)) { picture(k, t, 'image/jpeg', 0.9); t.width = t.height = 0; } return t; }; // the phone has it now
  const picture = (k, c, type, q) => { if (!sent.has(k)) { sent.add(k); post({ t: 'img', k, url: c.toDataURL(type, q) }); } return k; };
  const spot = () => { const m = K.g.getTransform(), d = K.dpr; return { x: m.e / d, y: m.f / d, a: Math.atan2(m.b, m.a) }; }; // where the kit's pen is, in points
  const round = (v) => Math.round(v * 100) / 100;
  const glow = (col) => { const k = `glow${col}`; if (!sent.has(k)) { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), gr = q.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, col); gr.addColorStop(0.35, `${col}aa`); gr.addColorStop(1, `${col}00`); q.fillStyle = gr; q.fillRect(0, 0, 128, 128); picture(k, c); c.width = c.height = 0; } return k; };
  const under = (k, x, y, w, hh, alpha = 1, a = 0) => { if (now && !K.warming) now.under.push([k, round(x * K.sc), round(y * K.sc), round(w * K.sc), round(hh * K.sc), round(a), round(alpha)]); };
  const at = (x, y) => [x + K.ox, y]; // from the road's own measure to the screen's
  const car = (id, kind, col, state, open) => { if (!now || K.warming) return; const p = spot(); now.cars.push([id, kind, num(col), round(p.x), round(p.y), Math.round(p.a * 1000) / 1000, state, round(open)]); };

  const shell = (what) => { const z = size(what), r = MINE[what.split(':')[1]] || [9, 9]; return rr(-z.w / 2, -z.h / 2, z.w, z.h, r[0], r[1]); };
  const pattern = (q, what, a) => { const w = wrapOf(K.wear); if (w) { q.save(); q.globalAlpha *= a; wrapOn(q, w, shell(what), (o, pts, col) => { trace(o, pts); o.fillStyle = col; o.fill(); }); q.restore(); } return w; }; // the one you bought, like film on the glass

  const S = {
    clear: true, face: '-apple-system, system-ui, sans-serif', weight: 600, reels: REELS, words: WORDS, soft: 0.5, skid: 'rgba(0,0,0,0)', barBack: 'rgba(255,255,255,.22)', noMarks: true,
    colours: { ink: WHITE, pale: WHITE, blue: '#a9c4ff', red: RED, gold: GOLD, orange: ORANGE, scraps: ['#ffffff', '#d8f0ff', '#ffffff', '#bfe4ff', '#ffffff'] },
    piece: (q, p, col) => { trace(q, p); q.fillStyle = col; q.fill(); },
    // only for the garage's little pictures, which a page has to draw itself: a plain outline in your paint
    bake(q, what, dye) { const z = size(what), id = what.split(':')[1]; trace(q, shell(what)); const gr = q.createLinearGradient(0, -z.h / 2, 0, z.h / 2), c = dye || (id === 'sign' ? RED : BLUE); gr.addColorStop(0, `${c}88`); gr.addColorStop(1, `${c}ee`); q.fillStyle = gr; q.fill(); pattern(q, what, 0.8); trace(q, shell(what)); q.strokeStyle = 'rgba(255,255,255,.7)'; q.lineWidth = 1.4; q.stroke(); },
    tile(q, id, r, { wrap, TH, l, r: right }) {
      const wide = right - l, blob = (x, y, R, stretch, col, a) => wrap(y, R * stretch, () => { q.save(); q.translate(x, 0); q.scale(1, stretch); const gr = q.createRadialGradient(0, 0, 0, 0, 0, R); gr.addColorStop(0, col); gr.addColorStop(0.4, `${col}66`); gr.addColorStop(1, `${col}00`); q.globalAlpha = a; q.fillStyle = gr; q.fillRect(-R, -R, R * 2, R * 2); q.restore(); });
      q.fillStyle = r.road; q.fillRect(l, 0, wide, TH);
      for (let i = 0; i < 5; i++) blob(l + h(i * 7.3 + 2) * wide, (i + 0.5) * (TH / 5), 190, 1.7, r.far, 0.34); // the glow of somewhere else
      for (let i = 0; i < 8; i++) { const left = i % 2, y = i * (TH / 8) + 60, x = left ? ROAD_L - 6 : ROAD_R + 6, on = left ? 1 : -1; blob(x, y, 130, 1.25, r.lamp, 0.42); blob(x + on * (46 + h(i) * 70), y + 40, 17, 9, r.lamp, 0.5); blob(x + on * (130 + h(i + 5) * 60), y + 90, 9, 13, r.lamp, 0.3); blob(x, y, 9, 1, '#ffffff', 0.95); } // lamps, and what the wet road makes of them
      for (let i = 0; i < 260; i++) { const y = h(i * 4.1) * TH; q.fillStyle = `rgba(255,255,255,${0.02 + h(i * 2.7) * 0.05})`; q.fillRect(ROAD_L + h(i * 6.7) * (ROAD_R - ROAD_L), y, 0.8, 14 + h(i) * 46); } // grain, along the way you're going
      q.fillStyle = 'rgba(0,0,0,.45)'; q.fillRect(l, 0, ROAD_L - l, TH); q.fillRect(ROAD_R, 0, right - ROAD_R, TH);
      q.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 1; i < LANES; i++) for (let y = 0; y < TH; y += 96) q.fillRect(ROAD_L + i * LANE - 1, y + 18, 2, 40);
      q.fillStyle = 'rgba(255,255,255,.7)'; for (const x of [ROAD_L, ROAD_R]) q.fillRect(x - 1, 0, 2, TH);
    },
    ground(kit, s, id, reel, dist) {
      if (kit.warming || !now) return; const t = road(id), k = `road ${id}`;
      const m = kit.g.getTransform(), d = kit.dpr, o = ((dist % kit.TH) + kit.TH) % kit.TH; now.road = [k, m.a / d, m.b / d, m.c / d, m.d / d, round(m.e / d), round(m.f / d), -kit.ox - 22, t.w, kit.TH, o];
    },
    warm(kit, reel, list) { const id = Object.keys(REELS).find((n) => REELS[n] === reel); list.push(() => { road(id); }); },
    back(kit) { if (kit.burn > 0) { const [x, y] = at(W / 2, kit.H / 2); under(glow(ORANGE), x, y + kit.H * 0.3, kit.vw * 2.2, kit.H * 1.5, kit.burn * 0.42); } },
    word(kit, t, x, y, make) { const k = `word ${t} ${kit.id}`; if (!sent.has(k)) picture(k, make()); const c = make(), [px, py] = at(x, y); under(k, px, py, c.ww, c.hh, kit.burn > 0.3 ? 0.4 : 1); },
    roadWords(kit, t) { const { g } = kit; g.fillStyle = 'rgba(255,255,255,.34)'; g.fillText(t, 0, 0); },
    under(kit, s, c, d) { // its headlights on the wet road ahead of it: brighter as it loses its nerve
      if (kit.warming || d.asleep || d.down || c.state === 'wreck') return; const p = spot(), z = size(c.kind), k = LAMP[c.kind], hot = c.state === 'bail' ? 1 : d.f, x = p.x / kit.sc, y = p.y / kit.sc;
      under(glow(k), x, y + z.h / 2 + 34, z.w * (1.5 + hot * 0.5), 120 + hot * 70, 0.3 + hot * 0.55);
    },
    car(kit, s, c, d) {
      const id = d.chasing ? -10 - c.id : d.home ? -4 : c.id, col = c.kind === 'pod' ? kit.reel.dyes[c.seed % 4] : TINT[c.kind], state = d.wrecked ? 3 : d.down ? 4 : d.asleep ? 2 : STATE[c.state] || 0;
      if (c.kind === 'cop' && !d.wrecked && !kit.warming) { const p = spot(); under(glow(Math.floor(kit.clock * 5 + c.x * 0.02) % 2 ? RED : BLUE), p.x / kit.sc, p.y / kit.sc, 120, 120, 0.75); }
      if (c.kind === 'enforcer' && !d.wrecked && !kit.warming) { const p = spot(), z = 120 + Math.sin(kit.clock * 9) * 12; under(glow(RED), p.x / kit.sc, p.y / kit.sc, z, z, 0.7); }
      car(id, c.kind, col, state, d.asleep ? 0 : 0.35 + d.f * 0.65 + (c.state === 'bail' ? 0.4 : 0));
    },
    hazards(kit, c) { if (kit.warming || !kit.calm && Math.floor(kit.clock * 3 + c.id) % 2) return; const { g } = kit, z = size(c.kind); for (const sx of [-1, 1]) for (const sy of [-1, 1]) { g.save(); g.translate(sx * z.w * 0.44, sy * z.h * 0.46); const p = spot(); g.restore(); under(glow(RED), p.x / kit.sc, p.y / kit.sc, 74, 74, 0.95); } }, // a lorry on its side is still a lorry: its lamps blink red through the glass
    nerve(kit, x, y, f) { if (kit.ui?.bare) return; const { g } = kit, R = 68 - 30 * f; g.lineCap = 'round'; for (const [col, w] of [['rgba(0,0,0,.28)', 8], [f > 0.6 ? RED : WHITE, 5]]) { g.strokeStyle = col; g.lineWidth = w * 0.55; g.beginPath(); g.arc(x, y, R, -1.57, -1.57 + TAU * Math.max(0.04, f)); g.stroke(); } g.lineCap = 'butt'; },
    wheel(kit, x, y, part) { const { g } = kit, a = part < 0 ? kit.clock * 8 : -1.57; g.lineCap = 'round'; g.lineWidth = 3.4; g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x, y - 8, 9, 0, TAU); g.stroke(); g.strokeStyle = WHITE; g.beginPath(); g.arc(x, y - 8, 9, a, a + (part < 0 ? 1.7 : TAU * part)); g.stroke(); g.lineCap = 'butt'; },
    you(kit, s, what, d) {
      const { g } = kit, id = what.split(':')[1]; if (d.alive && !d.him && !kit.warming) { const p = spot(), x = p.x / kit.sc, y = p.y / kit.sc; under(glow('#ffffff'), x, y - 120 - d.chain * 40, 100, 260 + d.chain * 90, 0.5); if (d.chain > 0.04) under(glow(kit.burn > 0.3 ? ORANGE : BLUE), x, y + 40, 60, 90 + d.chain * 130, 0.9); if (s.me.inv > 0 && s.burn <= 0) { g.strokeStyle = WHITE; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 45, 0, TAU); g.stroke(); } }
      g.save(); g.rotate(d.a); car(d.him ? -2 : -1, `me:${id}`, s.paint || (id === 'sign' ? RED : BLUE), d.dead ? 3 : 0, 0);
      const w = !d.dead && wrapOf(kit.wear); if (w) { const z = size(what); kit.put(kit.stamp(`film|${what}|${w}`, z.w + 4, z.h + 4, (q) => pattern(q, what, 0.72)), 0, 0); } g.restore();
    },
    rival(kit, r) { car(-3, `me:${r.car || 'hatch'}`, ORANGE, 0, 0); },
    bits(kit, bits) { if (kit.ui?.bare) return; const { g } = kit; for (const b of bits) { const k = 1 - b.t / b.life, y = kit.youY - b.z; g.globalAlpha = Math.min(1, k * 3) * 0.9; g.fillStyle = b.col; g.beginPath(); g.arc(b.x, y, b.r * (0.5 + k * 0.6), 0, TAU); g.fill(); } },
    ring(kit, x, y, r, k, col) { const { g } = kit; g.globalAlpha = Math.min(1, k * 1.5); g.beginPath(); g.arc(x, y, r, 0, TAU); g.strokeStyle = col; g.lineWidth = 4 * k + 0.6; g.stroke(); },
    boom(kit, t) { if (kit.warming) return; const p = spot(), z = Math.min(1, t * 5) * 420, a = 1 - Math.max(0, t - 0.5) * 2; under(glow(ORANGE), p.x / kit.sc, p.y / kit.sc, z, z, a); under(glow('#ffffff'), p.x / kit.sc, p.y / kit.sc, z * 0.5, z * 0.5, a); }, // light under the glass, not over it
    text(kit, t, x, y, z, role) { const { g } = kit; g.fillStyle = { ink: WHITE, gold: GOLD, blue: '#a9c4ff', orange: ORANGE }[role]; g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = z * 0.25; g.fillText(t, x, y); g.shadowBlur = 0; g.shadowColor = 'transparent'; },
    police(kit, near, beat) { for (const e of [0, 1]) under(glow((beat + e) % 2 ? RED : BLUE), e ? W + kit.ox * 2 : 0, kit.H * (1 - near * 0.5), 320, kit.H * (0.5 + near), 0.5 + near * 0.5); },
    homeEnd(kit, hit, k) { const { g } = kit; if (k < 0.3) return; g.font = kit.font(hit ? 46 : 76); g.textAlign = 'center'; S.text(kit, hit ? 'ALMOST HOME' : 'HOME', W / 2, kit.H * 0.4, hit ? 46 : 76, 'ink'); },
  };
  const kit = makeKit(top, S); K = kit.K;

  // ---- glass behind the menus: wherever the page has a button, a ticket or a list, the phone puts a piece there ----
  const GLASS = '.go, .btn, .ticket, #hold, .list, .tabs, .slots, #ask-box, .quiet'; let els = [], due = 0;
  function measure() {
    if (dead) return; const asking = !document.getElementById('ask').hidden, out = []; els = [];
    for (const e of document.querySelectorAll(GLASS)) {
      if (e.parentElement.closest('.list, #ask-box, .ticket') || asking && e.id !== 'ask-box') continue; const b = e.getBoundingClientRect(); if (b.width < 8 || b.height < 8) continue;
      const pad = e.id === 'ask-box' || e.classList.contains('list') ? 14 : 0, r = e.classList.contains('ticket') || pad ? 28 : Math.min(b.height / 2, 33);
      els.push(e); out.push([round(b.x - pad), round(b.y - (pad ? 8 : 0)), round(b.width + pad * 2), round(b.height + (pad ? 16 : 0)), r, e.classList.contains('go') ? num('#f4f1ea') : -1]);
    }
    const key = JSON.stringify(out); if (key !== items) { items = key; post({ t: 'menu', items: out }); }
  }
  const look = () => { if (!due) due = requestAnimationFrame(() => { due = 0; measure(); }); };
  const seen = new MutationObserver(look); seen.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  let held = -1; const press = (e) => { const i = els.findIndex((x) => x.matches('.go, .btn, #hold') && x.contains(e.target)); if (i >= 0) post({ t: 'press', i: held = i, on: true }); }, lift = () => { if (held >= 0) post({ t: 'press', i: held, on: false }); held = -1; };
  addEventListener('pointerdown', press, true); addEventListener('pointerup', lift, true); addEventListener('pointercancel', lift, true); document.fonts?.ready?.then(look);

  const kinds = () => { const o = {}, k = K.sc, add = (n, z, [a, b], more) => { o[n] = { w: z.w * k, h: z.h * k, top: a * k, end: b * k, ...more }; }; for (const n in ROUND) add(n, size(n), ROUND[n], { eyes: 1, lamp: num(LAMP[n]), big: n === 'lorry' || n === 'tanker' || n === 'enforcer' ? 1 : 0 }); for (const c of CARS) add(`me:${c.id}`, size(`me:${c.id}`), MINE[c.id], { eyes: 0, lamp: -1, big: 0 }); return o; };
  return Object.create(kit, {
    id: { value: 'liquid', writable: true },
    resize: { value() { sent.clear(); kit.resize(); canvas.width = canvas.height = 1; post({ t: 'on', kinds: kinds() }); items = ''; look(); } },
    frame: { value(s, dt, ui = {}) {
      now = { t: 'f', road: null, under: [], cars: [], hud: null }; kit.frame(s, dt, ui);
      if (!ui.bare && !s.home) { const y = ((ui.safeTop || 0) / K.sc + 18), w = Math.max(K.width(`$${Math.round(s.pay).toLocaleString('en-US')}`, 30), s.chain > 1 ? 134 : 0); now.hud = [6 * K.sc, (y - 14) * K.sc, (w + 24) * K.sc, (s.chain > 1 ? 84 : 54) * K.sc].map(round); }
      post(now); now = null;
    } },
    release: { value() { dead = true; seen.disconnect(); cancelAnimationFrame(due); removeEventListener('pointerdown', press, true); removeEventListener('pointerup', lift, true); removeEventListener('pointercancel', lift, true); kit.release(); top.remove(); document.body.classList.remove('liquid'); post({ t: 'off' }); } },
  });
}
export const liquidTheme = { '--bg': '#000000', '--ink': '#ffffff', '--dim': 'rgba(255,255,255,.66)', '--blue': '#0a4dff', '--red': '#ff2d20', '--gold': '#e8c986', '--paper': 'transparent', '--type': '#ffffff' };
