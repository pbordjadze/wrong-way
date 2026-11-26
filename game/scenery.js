// Spectacle (one road, from the design spec's "Spectacle" rule): places you pass through, speed you can feel, the
// near-miss payoff, the gold path, the lorry and the rage show. Drawing only, like draw.js: it reads the run and
// the effects, never changes the run. Every colour comes from palette.js (C.place for the places), so a new art
// direction swaps palette.js and this file without touching the rules.
import { T } from './config.js';
import { C } from './palette.js';

let ctx, s, fx;
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const raging = () => s.rage && s.rage.phase !== 'calm';

// ---- Places: the road changes where you are every 400 m, under a gantry, so it feels like arriving ----
export const PLACE_M = 400;
const ORDER = ['city', 'tunnel', 'city', 'bridge', 'desert'];
export const placeAt = (m) => ORDER[Math.floor(m / PLACE_M) % ORDER.length];

export function places(context, state, effects) {
  ctx = context; s = state; fx = effects;
  if (s.race) return; // races keep the plain road (both phones must agree on what matters; this doesn't, but keep it calm)
  const k = Math.floor(s.dist / PLACE_M), next = (k + 1) * PLACE_M;
  const gy = s.me.y - (next - s.dist) * T.PX_PER_M; // the gantry where the next place starts
  band(placeAt(s.dist), Math.max(-40, gy), s.H + 40);
  if (gy > -40) band(placeAt(next), -40, gy);
}
export function gantry(context, state) {
  ctx = context; s = state;
  if (s.race) return;
  const { r } = s, next = (Math.floor(s.dist / PLACE_M) + 1) * PLACE_M, y = s.me.y - (next - s.dist) * T.PX_PER_M;
  if (y < -60 || y > s.H + 40) return;
  ctx.fillStyle = C.place.steel; ctx.fillRect(0, y - 4, s.W, 7); // the beam across the road, posts at the edges
  ctx.fillRect(r.x - 10, y - 10, 8, 18); ctx.fillRect(r.x + r.w + 2, y - 10, 8, 18);
  const pw = Math.min(r.w * 0.34, 120), px = s.W / 2 - pw / 2; // a blank sign panel: no words, it's a place, not a caption
  ctx.fillStyle = C.place.sign; ctx.fillRect(px, y - 14, pw, 22);
  ctx.strokeStyle = C.reflector; ctx.globalAlpha = 0.6; ctx.lineWidth = 1.5; ctx.strokeRect(px + 3, y - 11, pw - 6, 16); ctx.globalAlpha = 1;
  ctx.fillStyle = C.reflector; ctx.beginPath(); ctx.moveTo(s.W / 2, y - 9); ctx.lineTo(s.W / 2 - 6, y + 1); ctx.lineTo(s.W / 2 + 6, y + 1); ctx.fill(); // an arrow: straight on
}

function band(place, y0, y1) {
  if (y1 <= y0) return;
  ctx.save(); ctx.beginPath(); ctx.rect(-40, y0, s.W + 80, y1 - y0); ctx.clip();
  ({ city, tunnel, bridge, desert })[place]();
  ctx.restore();
}
const scroll = (period) => (s.dist * T.PX_PER_M) % period;
const lampC = () => (raging() ? C.danger : C.place.lamp);

function city() {
  const { r } = s, sc = scroll(200), stretch = 1 + gearOf() * 0.35;
  side((x, w) => { // storefronts in the strip beside the road, where there's room
    for (let y = -200 + scroll(90); y < s.H + 90; y += 90) {
      const i = Math.floor((y - scroll(90)) / 90 + s.dist * T.PX_PER_M / 90);
      ctx.fillStyle = C.place.block; ctx.fillRect(x, y, w, 70);
      ctx.fillStyle = hash(i) < 0.5 ? C.place.window : C.place.windowCool; ctx.globalAlpha = 0.5;
      ctx.fillRect(x + 2, y + 10, Math.max(2, w - 4), 8); ctx.fillRect(x + 2, y + 34, Math.max(2, w - 4), 8); ctx.globalAlpha = 1;
    }
  });
  for (let y = -200 + sc; y < s.H + 200; y += 200) for (const x of [r.x, r.x + r.w]) { // streetlights: a lamp at the kerb and its pool of light
    const g = ctx.createRadialGradient(x, y, 2, x, y, r.lane * 1.6);
    g.addColorStop(0, hexA(lampC(), 0.16)); g.addColorStop(1, hexA(lampC(), 0));
    ctx.fillStyle = g; ctx.save(); ctx.translate(x, y); ctx.scale(1, stretch); ctx.beginPath(); ctx.arc(0, 0, r.lane * 1.6, 0, 7); ctx.fill(); ctx.restore();
    ctx.fillStyle = lampC(); ctx.fillRect(x - 3, y - 2, 6, 4);
  }
  const oy = -300 + scroll(1300); // now and then an overpass shadow sweeps across
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(r.x - 10, oy, r.w + 20, 70);
}
function tunnel() {
  const { r } = s;
  ctx.fillStyle = hexA(raging() ? C.danger : C.place.sodium, 0.035); ctx.fillRect(r.x, -40, r.w, s.H + 80); // everything sodium-lit
  side((x, w) => { ctx.fillStyle = C.place.wall; ctx.fillRect(x, -40, w, s.H + 80); });
  for (let y = -120 + scroll(120); y < s.H + 120; y += 120) { // light bands sweep down the walls and across the road
    ctx.fillStyle = hexA(raging() ? C.danger : C.place.sodium, 0.05); ctx.fillRect(r.x, y, r.w, 16 * (1 + gearOf() * 0.4));
    ctx.fillStyle = raging() ? C.danger : C.place.sodium; ctx.fillRect(r.x - 6, y, 4, 12); ctx.fillRect(r.x + r.w + 2, y, 4, 12);
  }
}
function bridge() {
  const { r } = s;
  side((x, w) => { // dark water far below, a shimmer of city lights on it
    ctx.fillStyle = C.place.water; ctx.fillRect(x, -40, w, s.H + 80);
    for (let i = 0; i < 14; i++) { const y = (hash(i) * s.H + scroll(s.H)) % s.H; ctx.fillStyle = hexA(i % 3 ? C.place.lamp : C.place.windowCool, 0.35 + 0.3 * Math.sin(s.t * 3 + i)); ctx.fillRect(x + hash(i + 9) * Math.max(1, w - 3), y, 3, 1.5); }
  });
  for (let y = -40 + scroll(30); y < s.H + 30; y += 30) { ctx.fillStyle = C.place.rail; ctx.fillRect(r.x - 3, y, 3, 10); ctx.fillRect(r.x + r.w, y, 3, 10); } // railing posts
  for (let y = -300 + scroll(300); y < s.H + 300; y += 300) { // the suspension cables' shadows
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.moveTo(r.x, y); ctx.lineTo(r.x + r.w * 0.5, y + 60); ctx.lineTo(r.x + r.w, y); ctx.lineTo(r.x + r.w, y + 10); ctx.lineTo(r.x + r.w * 0.5, y + 70); ctx.lineTo(r.x, y + 10); ctx.fill();
  }
}
function desert() {
  const { r } = s;
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(r.x, -40, r.w, s.H + 80); // no lamps out here: just your lights
  side((x, w) => { for (let i = 0; i < 30; i++) { const y = (hash(i + 40) * s.H * 1.3 + scroll(s.H * 1.3)) % (s.H * 1.3) - 60; ctx.fillStyle = hexA(C.reflector, 0.15 + 0.25 * hash(i)); ctx.fillRect(x + hash(i + 3) * Math.max(1, w - 2), y, 1.5, 1.5); } });
}
function side(fn) { // the strips beside the road (narrow on a phone, wide on a tablet)
  const { r } = s, w = r.x - 6;
  if (w < 3) return;
  fn(0, w); fn(r.x + r.w + 6, w);
}

// ---- Speed you can feel, in four gears ----
export const GEARS = [380, 520, 680];
export function gearOf(sp = s.speed) { return GEARS.filter((g) => sp >= g).length; } // 0..3 (gear 1..4)
export function speedFX(context, state, effects) {
  ctx = context; s = state; fx = effects;
  const g = gearOf();
  if (fx.gear === undefined) fx.gear = g;
  if (g > fx.gear) fx.gearT = 0.6; // a gear change: a band of light sweeps down the road
  fx.gear = g;
  if (fx.gearT > 0) {
    const k = 1 - fx.gearT / 0.6, y = -40 + k * (s.H + 80);
    const gr = ctx.createLinearGradient(0, y - 60, 0, y + 10);
    gr.addColorStop(0, hexA(C.reflector, 0)); gr.addColorStop(1, hexA(C.reflector, 0.16 * (1 - k)));
    ctx.fillStyle = gr; ctx.fillRect(0, y - 60, s.W, 70);
    fx.gearT -= fx.dt;
  }
  if (g >= 1) { // gear 2+: speed lines at the edges of the screen
    const n = 4 + g * 3, { r } = s;
    for (let i = 0; i < n; i++) {
      const left = i % 2 === 0, x = left ? hash(i) * (r.x + 22) : r.x + r.w - 22 + hash(i) * (s.W - r.x - r.w + 22);
      const len = 40 + hash(i + 7) * 90 * g, y = ((hash(i + 3) * s.H + s.t * s.speed * (1.2 + hash(i))) % (s.H + len)) - len;
      ctx.fillStyle = hexA(C.reflector, 0.08 + 0.05 * g); ctx.fillRect(x, y, 1.5, len);
    }
  }
  if (g >= 3) { // gear 4: chromatic streaks at the screen's edges
    for (const [x, c] of [[1, C.danger], [4, C.you], [s.W - 2, C.you], [s.W - 5, C.danger]]) { ctx.fillStyle = hexA(c, 0.18 + 0.1 * Math.sin(s.t * 30 + x)); ctx.fillRect(x, 0, 1.5, s.H); }
  }
}
export const tremble = (st) => (gearOf(st.speed) >= 3 ? 0.7 : 0); // the camera trembles very slightly at top speed

// ---- The near-miss payoff: air lines off your bumper on the side you threaded ----
export function payoff(context, state, effects) {
  ctx = context; s = state; fx = effects;
  const me = s.me;
  for (const w of fx.whoosh || []) {
    const k = w.t / 0.45; if (k >= 1) continue;
    ctx.strokeStyle = hexA(w.streak >= 3 ? C.reflector : C.youHot, 0.8 * (1 - k)); ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const x = me.x + w.side * (me.w * 0.6 + i * 5), y = me.y - me.h * 0.3 + i * 8 + k * 90;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + w.side * 8, y + 25, x + w.side * 4, y + 50 + k * 30); ctx.stroke();
    }
  }
}
// ---- The rage show: survived, the red drains out from the centre like a shockwave ----
export function shock(context, state, effects) {
  ctx = context; s = state; fx = effects;
  if (!(fx.shockT > 0)) return;
  const k = 1 - fx.shockT / 0.9, R = k * Math.max(s.W, s.H) * 1.1;
  ctx.strokeStyle = hexA(C.gift, 0.7 * (1 - k)); ctx.lineWidth = 18 * (1 - k) + 2;
  ctx.beginPath(); ctx.arc(s.W / 2, s.H / 2, R, 0, 7); ctx.stroke();
  const g = ctx.createRadialGradient(s.W / 2, s.H / 2, R, s.W / 2, s.H / 2, R + 200); // what's left of the red, pushed out past the ring
  g.addColorStop(0, hexA(C.danger, 0)); g.addColorStop(0.2, hexA(C.danger, 0.3 * (1 - k))); g.addColorStop(1, hexA(C.danger, 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, s.W, s.H);
  fx.shockT -= fx.dt;
}

// ---- The gold path: coins down the gaps, joined by a faint line so you can read it as a path ----
export function coins(context, state) {
  ctx = context; s = state;
  const cs = s.pickups.filter((p) => p.kind === 'coin');
  ctx.strokeStyle = hexA(C.gift, 0.22); ctx.lineWidth = 3; ctx.beginPath();
  cs.forEach((p, i) => { if (i && cs[i - 1].trail === p.trail) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }); ctx.stroke();
  for (const p of cs) {
    const R = p.rad * (1 + 0.12 * Math.sin(s.t * 9 + p.x));
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R * 3);
    g.addColorStop(0, hexA(C.gift, 0.45)); g.addColorStop(1, hexA(C.gift, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, R * 3, 0, 7); ctx.fill();
    ctx.fillStyle = C.gift; ctx.beginPath(); ctx.moveTo(p.x, p.y - R * 1.3); ctx.lineTo(p.x + R, p.y); ctx.lineTo(p.x, p.y + R * 1.3); ctx.lineTo(p.x - R, p.y); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = C.reflector; ctx.lineWidth = 1.2; ctx.stroke();
  }
}

// ---- The big moment: a jack-knifed lorry, hazards blinking, skidding across the road ----
export function lorry(context, state, c) {
  ctx = context; s = state;
  const cab = c.w * 0.18, cabLeft = c.skidDir > 0; // the cab sits on the side it's skidding away from
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(c.x + 4, c.y + 6, c.w, c.h); // its shadow
  const tx = cabLeft ? c.x + cab : c.x, tw = c.w - cab;
  ctx.fillStyle = C.place.trailer; ctx.fillRect(tx, c.y, tw, c.h);
  ctx.fillStyle = 'rgba(0,0,0,.2)'; for (let x = tx + 8; x < tx + tw - 4; x += 14) ctx.fillRect(x, c.y + 3, 2, c.h - 6); // ribs
  ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1.5; ctx.strokeRect(tx, c.y, tw, c.h);
  const cx = cabLeft ? c.x : c.x + c.w - cab;
  ctx.fillStyle = C.place.cab; ctx.fillRect(cx + 2, c.y - 4, cab - 4, c.h + 8);
  ctx.fillStyle = 'rgba(10,14,22,.85)'; ctx.fillRect(cx + 5, c.y + c.h * 0.55, cab - 10, c.h * 0.3);
  ctx.fillStyle = C.reflector; ctx.fillRect(cx + 4, c.y + c.h + 1, 5, 3); ctx.fillRect(cx + cab - 9, c.y + c.h + 1, 5, 3);
  if (Math.floor(s.t * 5) % 2 === 0) { ctx.fillStyle = C.signal; for (const x of [c.x - 3, c.x + c.w - 3]) { ctx.fillRect(x, c.y + 2, 6, 6); ctx.fillRect(x, c.y + c.h - 8, 6, 6); } } // hazards
  if (c.skid && c.targetX !== null) { // tyre smoke on the side it's sliding toward
    const sx = c.skidDir > 0 ? c.x + c.w : c.x;
    for (let i = 0; i < 5; i++) { ctx.fillStyle = hexA(C.reflector, 0.18 - i * 0.03); ctx.beginPath(); ctx.arc(sx + c.skidDir * (4 + i * 6), c.y + c.h * (0.2 + hash(i + Math.floor(s.t * 20)) * 0.6), 6 + i * 3, 0, 7); ctx.fill(); }
  }
}

function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.max(0, a).toFixed(3)})`; }
