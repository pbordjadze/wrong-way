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
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, y + 6, s.W, 30); // its shadow
  ctx.fillStyle = C.place.steel; ctx.fillRect(0, y - 6, s.W, 12); // the beam across the road, posts at the edges
  ctx.fillRect(r.x - 10, y - 10, 8, 18); ctx.fillRect(r.x + r.w + 2, y - 10, 8, 18);
  const pw = Math.min(r.w * 0.5, 180), px = s.W / 2 - pw / 2; // a blank sign panel: no words, it's a place, not a caption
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

// Paul didn't notice the places changing, so each one now owns the whole road surface, its light and its colour.
function city() { // wet black asphalt, sodium-white streetlight pools, storefronts, an overpass now and then
  const { r } = s, sc = scroll(160), stretch = 1 + gearOf() * 0.35;
  side((x, w) => {
    for (let y = -200 + scroll(90); y < s.H + 90; y += 90) {
      const i = Math.floor((y - scroll(90)) / 90 + s.dist * T.PX_PER_M / 90);
      ctx.fillStyle = C.place.block; ctx.fillRect(x, y, w, 70);
      ctx.fillStyle = hash(i) < 0.5 ? C.place.window : C.place.windowCool; ctx.globalAlpha = 0.6;
      ctx.fillRect(x + 2, y + 10, Math.max(2, w - 4), 8); ctx.fillRect(x + 2, y + 34, Math.max(2, w - 4), 8); ctx.globalAlpha = 1;
    }
  });
  for (let y = -160 + sc; y < s.H + 160; y += 160) for (const x of [r.x, r.x + r.w]) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r.lane * 2.4);
    g.addColorStop(0, hexA(lampC(), 0.32)); g.addColorStop(1, hexA(lampC(), 0));
    ctx.fillStyle = g; ctx.save(); ctx.translate(x, y); ctx.scale(1, stretch); ctx.beginPath(); ctx.arc(0, 0, r.lane * 2.4, 0, 7); ctx.fill(); ctx.restore();
    ctx.fillStyle = lampC(); ctx.fillRect(x - 4, y - 3, 8, 6);
  }
  const oy = -300 + scroll(900); // an overpass: a wide band of shadow with its lit edge
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(r.x - 10, oy, r.w + 20, 110);
  ctx.fillStyle = hexA(C.place.lamp, 0.5); ctx.fillRect(r.x - 10, oy + 108, r.w + 20, 3);
}
function tunnel() { // closed in: concrete walls eat the edges, everything orange, light bars racing down
  const { r } = s, lc = raging() ? C.danger : C.place.sodium;
  ctx.fillStyle = hexA(lc, 0.16); ctx.fillRect(r.x, -40, r.w, s.H + 80);
  ctx.fillStyle = C.place.wall; ctx.fillRect(0, -40, r.x + 6, s.H + 80); ctx.fillRect(r.x + r.w - 6, -40, s.W, s.H + 80);
  for (let y = -90 + scroll(90); y < s.H + 90; y += 90) {
    ctx.fillStyle = hexA(lc, 0.16); ctx.fillRect(r.x, y, r.w, 18 * (1 + gearOf() * 0.5));
    ctx.fillStyle = lc; ctx.fillRect(r.x - 1, y, 6, 22); ctx.fillRect(r.x + r.w - 5, y, 6, 22);
  }
  const v = ctx.createLinearGradient(r.x, 0, r.x + r.w, 0); // the walls' shadow on the lanes
  v.addColorStop(0, 'rgba(0,0,0,.45)'); v.addColorStop(0.18, 'rgba(0,0,0,0)'); v.addColorStop(0.82, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.45)');
  ctx.fillStyle = v; ctx.fillRect(r.x, -40, r.w, s.H + 80);
}
function bridge() { // a steel deck over black water: blue moonlight, grating, cable shadows sweeping across
  const { r } = s;
  side((x, w) => {
    ctx.fillStyle = C.place.water; ctx.fillRect(x, -40, w, s.H + 80);
    for (let i = 0; i < 14; i++) { const y = (hash(i) * s.H + scroll(s.H)) % s.H; ctx.fillStyle = hexA(i % 3 ? C.place.lamp : C.place.windowCool, 0.35 + 0.3 * Math.sin(s.t * 3 + i)); ctx.fillRect(x + hash(i + 9) * Math.max(1, w - 3), y, 3, 1.5); }
  });
  ctx.fillStyle = hexA(C.place.windowCool, 0.1); ctx.fillRect(r.x, -40, r.w, s.H + 80);
  ctx.fillStyle = 'rgba(255,255,255,.045)'; for (let y = -12 + scroll(12); y < s.H + 12; y += 12) ctx.fillRect(r.x, y, r.w, 2); // the grating
  for (let y = -40 + scroll(26); y < s.H + 26; y += 26) { ctx.fillStyle = C.place.rail; ctx.fillRect(r.x - 4, y, 5, 12); ctx.fillRect(r.x + r.w - 1, y, 5, 12); }
  for (let y = -320 + scroll(320); y < s.H + 320; y += 320) {
    ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.moveTo(r.x, y); ctx.lineTo(r.x + r.w * 0.5, y + 80); ctx.lineTo(r.x + r.w, y); ctx.lineTo(r.x + r.w, y + 16); ctx.lineTo(r.x + r.w * 0.5, y + 96); ctx.lineTo(r.x, y + 16); ctx.fill();
  }
}
function desert() { // dust on the road, sand drifting over the edges, nothing lit but you
  const { r } = s;
  ctx.fillStyle = hexA(C.place.sand, 0.16); ctx.fillRect(r.x, -40, r.w, s.H + 80);
  for (let i = 0; i < 16; i++) { // drifts of sand blown across the lanes
    const y = (hash(i + 70) * s.H * 1.5 + scroll(s.H * 1.5)) % (s.H * 1.5) - 100, left = hash(i) < 0.5, w = r.lane * (0.6 + hash(i + 5) * 1.6);
    ctx.fillStyle = hexA(C.place.sand, 0.28); ctx.beginPath(); ctx.ellipse(left ? r.x : r.x + r.w, y, w, 26, 0, 0, 7); ctx.fill();
  }
  const g = ctx.createRadialGradient(s.me.x, s.me.y - 200, 60, s.me.x, s.me.y - 200, s.H * 0.8); // only your headlights out here
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.55)');
  ctx.fillStyle = g; ctx.fillRect(r.x, -40, r.w, s.H + 80);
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

// ---- The hot lanes: red chevrons on the asphalt; close calls there pay double ----
export function hotLanes(context, state) {
  ctx = context; s = state;
  if (!s.hot || s.hot.k < 0) return;
  const { r } = s, x0 = r.x + r.lane * s.hot.lo, w = r.lane * 2;
  ctx.fillStyle = hexA(C.danger, 0.06); ctx.fillRect(x0, -40, w, s.H + 80);
  ctx.strokeStyle = hexA(C.danger, 0.32); ctx.lineWidth = 4;
  for (let y = -80 + scroll(80); y < s.H + 80; y += 80) { ctx.beginPath(); ctx.moveTo(x0 + w * 0.2, y + 18); ctx.lineTo(x0 + w / 2, y); ctx.lineTo(x0 + w * 0.8, y + 18); ctx.stroke(); }
  ctx.fillStyle = hexA(C.danger, 0.5); ctx.fillRect(x0, -40, 2, s.H + 80); ctx.fillRect(x0 + w - 2, -40, 2, s.H + 80);
}

// ---- The ghost (Paul: "Ghost is a little distracting"): hidden in Endless, except as you close on your best ----
export function ghostAlpha(state) {
  if (state.race) return 0.85;
  const left = (state.best || 0) - state.dist;
  return left > 0 && left < 150 ? 0.3 * Math.min(1, (150 - left) / 40) : 0; // the last 150 m to your best: race yourself
}

// ---- Body language: how a car sits tells you what it's about to do (both looks use it) ----
export function lean(state, c) {
  s = state;
  if (c.kind === 'yellow' && c.blink > 0) return Math.sin(s.t * 34) * 0.07 + (c.dir || 0) * 0.05; // fidgets toward where it's going (a feint fidgets the same)
  if (c.persona === 'timid') return Math.sin(s.t * 5 + c.phase) * 0.05; // a nervous wobble
  if (c.juke) return c.juke.d * 0.12; // the hop
  if (c.kind === 'hunter' && !c.special) return Math.max(-0.15, Math.min(0.15, (s.me.x - (c.x + c.w / 2)) / 400)); // nose pointed at you
  return 0;
}

// ---- Threats' bodies ----
function brakeGlow(x, y, w) { const g = ctx.createRadialGradient(x, y, 2, x, y, w); g.addColorStop(0, 'rgba(255,60,40,.5)'); g.addColorStop(1, 'rgba(255,60,40,0)'); ctx.fillStyle = g; ctx.fillRect(x - w, y - w, w * 2, w * 2); }
function blinker(c) { if (c.signal && s.t - c.signalT < 1.2 && Math.floor(s.t * 8) % 2 === 0) { const sx = c.signal < 0 ? c.x - 4 : c.x + c.w - 3; ctx.fillStyle = C.signal; ctx.fillRect(sx, c.y + 2, 7, 7); ctx.fillRect(sx, c.y + c.h - 9, 7, 7); } }
export function special(context, state, c) {
  ctx = context; s = state;
  if (c.special === 'cone') { // a cone, and the closed lane behind it shaded to the edge
    const { r } = s;
    ctx.fillStyle = 'rgba(0,0,0,.4)'; if (c.edge < 0) ctx.fillRect(r.x, c.y - 30, c.x - r.x, 60); else ctx.fillRect(c.x + c.w, c.y - 30, r.x + r.w - c.x - c.w, 60);
    ctx.fillStyle = C.danger; ctx.beginPath(); ctx.moveTo(c.x + c.w / 2, c.y - 4); ctx.lineTo(c.x, c.y + c.h); ctx.lineTo(c.x + c.w, c.y + c.h); ctx.fill();
    ctx.fillStyle = C.reflector; ctx.fillRect(c.x + c.w * 0.25, c.y + c.h * 0.45, c.w * 0.5, 2.5);
    return true;
  }
  if (c.special === 'tail') { // it drives your way, nose up at your bumper, high beams in your mirror
    const cx = c.x + c.w / 2, lunge = c.phase === 'chase' ? Math.max(0, Math.sin((s.t - c.born) * 5)) : 0;
    if (c.phase === 'chase' || c.phase === 'signal') { // high beams up at you
      const g = ctx.createRadialGradient(cx, c.y, 2, cx, c.y - c.h, c.h * 2.2);
      g.addColorStop(0, `rgba(255,250,225,${(0.35 + 0.35 * lunge).toFixed(2)})`); g.addColorStop(1, 'rgba(255,250,225,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, c.y - c.h, c.h * 2.2, 0, 7); ctx.fill();
    }
    ctx.save(); ctx.translate(cx, c.y + c.h / 2); ctx.rotate((c.targetX !== null ? Math.sign(c.targetX - c.x) * 0.12 : 0)); ctx.translate(-cx, -(c.y + c.h / 2));
    ctx.fillStyle = '#0b0c10'; ctx.fillRect(c.x - 2, c.y + c.h * 0.12, c.w + 4, c.h * 0.2); ctx.fillRect(c.x - 2, c.y + c.h * 0.68, c.w + 4, c.h * 0.2);
    ctx.fillStyle = C.place.steel; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(c.x, c.y, c.w, c.h, c.w * 0.18) : ctx.rect(c.x, c.y, c.w, c.h); ctx.fill();
    ctx.strokeStyle = C.danger; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = 'rgba(10,14,22,.85)'; ctx.fillRect(c.x + c.w * 0.14, c.y + c.h * 0.2, c.w * 0.72, c.h * 0.18); // windscreen at the front (the top)
    ctx.fillStyle = '#fff6d8'; ctx.fillRect(c.x + c.w * 0.06, c.y + 1, c.w * 0.26, 4); ctx.fillRect(c.x + c.w * 0.68, c.y + 1, c.w * 0.26, 4);
    ctx.fillStyle = c.braking ? '#ff3020' : 'rgba(255,90,60,.7)'; ctx.fillRect(c.x + c.w * 0.06, c.y + c.h - 4, c.w * 0.26, 3); ctx.fillRect(c.x + c.w * 0.68, c.y + c.h - 4, c.w * 0.26, 3);
    if (c.phase === 'check' && !c.braking && Math.floor(s.t * 14) % 2 === 0) { ctx.fillStyle = '#ff3020'; ctx.fillRect(c.x + c.w * 0.06, c.y + c.h - 4, c.w * 0.88, 3); } // the flicker before the brake-check
    if (c.braking) brakeGlow(cx, c.y + c.h, c.w * 1.1);
    ctx.restore(); blinker(c);
    return true;
  }
  if (c.special === 'truck') { // a long trailer going your way
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(c.x + 4, c.y + 6, c.w, c.h);
    ctx.fillStyle = C.place.trailer; ctx.fillRect(c.x, c.y + c.h * 0.18, c.w, c.h * 0.82);
    ctx.fillStyle = 'rgba(0,0,0,.18)'; for (let y = c.y + c.h * 0.22; y < c.y + c.h - 4; y += 12) ctx.fillRect(c.x + 3, y, c.w - 6, 2);
    ctx.fillStyle = C.place.cab; ctx.fillRect(c.x + 2, c.y, c.w - 4, c.h * 0.16);
    ctx.fillStyle = '#fff6d8'; ctx.fillRect(c.x + 3, c.y - 2, 6, 3); ctx.fillRect(c.x + c.w - 9, c.y - 2, 6, 3);
    ctx.fillStyle = 'rgba(255,90,60,.8)'; ctx.fillRect(c.x + 2, c.y + c.h - 4, 7, 4); ctx.fillRect(c.x + c.w - 9, c.y + c.h - 4, 7, 4);
    blinker(c);
    return true;
  }
  return false;
}
// a car with its high beams on: the glare hides what's near it, then it passes and you see what was there
export function glare(context, state) {
  ctx = context; s = state;
  for (const c of s.cars) {
    if (!c.blind || c.flung || c.y > s.H * 0.62 || c.y < -c.h * 2) continue;
    const k = Math.min(1, (c.y + c.h * 2) / (s.H * 0.25)) * Math.min(1, (s.H * 0.62 - c.y) / (s.H * 0.12));
    const cx = c.x + c.w / 2, cy = c.y + c.h;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy + 40, s.W * 0.75);
    g.addColorStop(0, `rgba(255,252,235,${(0.92 * k).toFixed(3)})`); g.addColorStop(0.35, `rgba(255,250,225,${(0.55 * k).toFixed(3)})`); g.addColorStop(1, 'rgba(255,250,225,0)');
    ctx.fillStyle = g; ctx.fillRect(0, -40, s.W, s.H + 80);
  }
}
// the lorry's warning: long black skid marks streaking down the road toward you
export function skidMarks(context, state) {
  ctx = context; s = state;
  if (!s.bigWarn) return;
  const k = Math.min(1, (s.t - s.bigWarn) / 1.6), { r } = s;
  ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 6;
  for (let i = 0; i < 4; i++) {
    const x = r.x + r.w * (0.25 + i * 0.17); ctx.beginPath(); ctx.moveTo(x, -40);
    ctx.bezierCurveTo(x + 30 * Math.sin(i), s.H * 0.3 * k, x - 40, s.H * 0.5 * k, x + 20 * (i - 1.5), s.H * 0.75 * k); ctx.stroke();
  }
}

// ---- just-fun: your chain, worn on the car. A blue tick round your nose for each shave (ten to a ring), a gold
// bead for each full ring; the arc fades as the chain's three seconds run out, and it falls away when it breaks.
export function chain(context, state) {
  ctx = context; s = state;
  const me = s.me, n = me.streak || 0, left = 1 - (s.t - me.lastNm) / T.CLOSE_STREAK_S;
  if (s.race || n < 1 || left <= 0 || s.dead) return;
  const ticks = n % 10 || 10, rings = Math.floor((n - 1) / 10), R = me.w * 1.45, cy = me.y + me.h * 0.05;
  ctx.save(); ctx.lineCap = 'round';
  ctx.globalAlpha = 0.35 + 0.65 * Math.min(1, left * 1.6);
  ctx.strokeStyle = left < 0.3 && Math.floor(s.t * 10) % 2 ? C.reflector : C.you; ctx.lineWidth = 4.5;
  for (let i = 0; i < ticks; i++) { // from the left of the nose round to the right, over the top
    const a = Math.PI + (i + 0.5) / 10 * Math.PI, x = me.x + Math.cos(a) * R, y = cy + Math.sin(a) * R * 1.1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(me.x + Math.cos(a) * (R + 11), cy + Math.sin(a) * (R + 11) * 1.1); ctx.stroke();
  }
  ctx.strokeStyle = C.you; ctx.lineWidth = 1.5; ctx.globalAlpha *= 0.6; // the time left: a thin arc that shrinks
  ctx.beginPath(); ctx.ellipse(me.x, cy, R - 4, (R - 4) * 1.1, 0, Math.PI * 1.5 - left * Math.PI * 0.5, Math.PI * 1.5 + left * Math.PI * 0.5); ctx.stroke();
  ctx.globalAlpha = 1; ctx.fillStyle = C.gift;
  for (let i = 0; i < Math.min(rings, 8); i++) { const x = me.x + (i - (Math.min(rings, 8) - 1) / 2) * 9; ctx.beginPath(); ctx.arc(x, cy - R * 1.1 - 20, 4, 0, 7); ctx.fill(); }
  ctx.restore();
}

// ---- idea/safe-grain: the line through the grain. For now plainly visible (a trail of bright specks up the road);
// hiding it comes later. Specks sit on the road where you'd be at each moment of the plan, and boil at 12 fps like
// the rest of the grain. ----
// the safe grain's look: a few specks of the film's ordinary dust, the same size and colour, flickering at the same
// rate. The tell: the rest of the dust boils all over the frame, these ride the road down, one every 70 px of road,
// along the line. Nothing else marks them.
export function grainTrail(context, state, a = 1) {
  ctx = context; s = state;
  const g = s.grain; if (s.race || s.sleep || !g || g.dark > 0 || g.pts.length < 2) return;
  const me = s.me, ff = Math.floor(performance.now() / 1000 * 12), road = s.dist * T.PX_PER_M, GAP = 70;
  const xAt = (y) => { // the line's x where it'll be when the road at y reaches you
    const k = (me.y - y) / Math.max(1, s.speed) / 0.1, i = Math.floor(k), p = g.pts;
    if (i >= p.length - 1) return p[p.length - 1].x; if (i < 0) return g.x;
    return p[i].x + (p[i + 1].x - p[i].x) * (k - i);
  };
  ctx.save(); ctx.fillStyle = '#f2efe6';
  for (let n = Math.floor((road + 40) / GAP); ; n++) {
    const y = me.y - (n * GAP - road) + (hash(n * 3.7) - 0.5) * GAP * 0.8; if (y < -40) break; if (y > me.y - 30 || y < -10) continue; // unevenly spaced, like dust
    const h = hash(n * 13.7 + ff * 7.1); if (h > 0.5) continue; // on about half the film frames, like any speck
    const w = hash(n * 5.3); // each speck keeps its own size and shade
    ctx.globalAlpha = a * (0.25 + w * 0.4);
    ctx.beginPath(); ctx.arc(xAt(y) + (hash(n * 2.9) - 0.5) * 4, y, 0.6 + hash(n * 8.1) * 1.6, 0, 7); ctx.fill();
  }
  ctx.restore();
}
