// Scratched film: the whole run drawn as if scratched into black film leader and dyed by hand, after Len Lye's
// Free Radicals and Norman McLaren's direct animation (sources and what we invented: looks/scratched-film.md).
// A swappable look: draw.js hands every frame here unless the address says #look=classic. Reads the run's state,
// never changes it (except fx.dash, the dash scroll, which draw.js also advances).
//
// The rules it keeps from the design language: the leader is black in every mood; only four things are dyed in
// light (you blue, rival orange, danger red, gifts gold); traffic is scratched white with matte dye; each car keeps
// its outline inside its hitbox; every tell (blinker, brake, lean, windup) is still there, bigger than 6 points.
import * as SC from './scenery.js'; // one road's rules for places, gears and body language (its drawing is the classic look's)
import { T } from './config.js';
import { progressOf } from './sim.js';
import { MOODS } from './road-language.js';

const INK = '#f2efe6', YOU = '#3d8bff', RIVAL = '#ff8a2a', DANGER = '#e8242f', GIFT = '#ffc83c', SIGNAL = '#ffb000';
const DYE = { slate: '#7d8796', amber: '#b7a07c', teal: '#2aa58c', yellow: '#9a72ff', white: '#dfe4ea', hunter: null, black: null, rage: DANGER, tank: '#6b7a3c' };
const FPS = 12; // the scratches are redrawn on twos: twelve new drawings a second, whatever the screen's rate
const Q = 2; // sprite resolution, world px to sprite px
const CALM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

let ctx, s, fx, ff = 0, seed = 1;
const rnd = (i) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };
const R = () => rnd(seed++);
const seedFor = (id) => { seed = (id * 7919 + ff * 104729) % 1e7; };
const idOf = (c) => Math.floor((c.phase || 0) * 1000) + (c.kind ? c.kind.length * 17 : 0);

function mood() {
  const f = s.feel; if (!f) return null;
  const age = s.t - f.t0, k = Math.min(1, age * 5) * Math.min(1, (f.dur - age) * 2);
  return k > 0 ? { ...MOODS[f.name], name: f.name, k, age } : null;
}

// ---- the scratch: a few passes of a needle, each a little off the line ----
function scr(g, x1, y1, x2, y2, w = 1.4, n = 2, col = INK, a = 1) {
  g.strokeStyle = col; g.lineCap = 'round';
  const len = Math.hypot(x2 - x1, y2 - y1), steps = Math.max(1, Math.min(6, len / 18 | 0));
  for (let i = 0; i < n; i++) {
    g.lineWidth = w * (0.55 + R() * 0.8); g.globalAlpha = a * (0.55 + R() * 0.45);
    const j = () => (R() - 0.5) * 1.4;
    g.beginPath(); g.moveTo(x1 + j(), y1 + j());
    for (let k = 1; k <= steps; k++) { const t = k / steps; g.lineTo(x1 + (x2 - x1) * t + j(), y1 + (y2 - y1) * t + j()); }
    g.stroke();
  }
  g.globalAlpha = 1;
}
function scrBox(g, x, y, w, h, lw, col = INK, a = 1, n = 2) {
  const c = Math.min(w, h) * 0.18;
  scr(g, x + c, y, x + w - c, y, lw, n, col, a); scr(g, x + w, y + c, x + w, y + h - c, lw, n, col, a);
  scr(g, x + w - c, y + h, x + c, y + h, lw, n, col, a); scr(g, x, y + h - c, x, y + c, lw, n, col, a);
  scr(g, x + w - c, y, x + w, y + c, lw, 1, col, a); scr(g, x + w, y + h - c, x + w - c, y + h, lw, 1, col, a);
  scr(g, x + c, y + h, x, y + h - c, lw, 1, col, a); scr(g, x, y + c, x + c, y, lw, 1, col, a);
}
function scrRing(g, x, y, rad, lw, col = INK, a = 1) {
  g.strokeStyle = col; g.lineWidth = lw; g.globalAlpha = a; g.beginPath();
  for (let i = 0; i <= 18; i++) { const t = (i / 18) * Math.PI * 2, rr = rad * (0.94 + R() * 0.12); i ? g.lineTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr) : g.moveTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr); }
  g.stroke(); g.globalAlpha = 1;
}
// dye brushed onto the film: a soft blot, a little out of register, with the rings dust leaves in wet dye
function dye(g, x, y, w, h, col, a = 0.8, dust = 2) {
  g.save(); g.globalAlpha = a; g.fillStyle = col;
  g.beginPath(); g.ellipse(x + w / 2 + (R() - 0.5) * 3, y + h / 2 + (R() - 0.5) * 3, w * (0.5 + R() * 0.08), h * (0.48 + R() * 0.06), (R() - 0.5) * 0.15, 0, 7); g.fill();
  g.globalCompositeOperation = 'destination-out';
  const holes = [];
  for (let i = 0; i < dust; i++) { const hx = x + w * (0.15 + R() * 0.7), hy = y + h * (0.1 + R() * 0.3), hr = 0.6 + R() * Math.min(w, h) * 0.05; holes.push([hx, hy, hr]); g.beginPath(); g.arc(hx, hy, hr, 0, 7); g.fill(); }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = a * 0.9; g.strokeStyle = col; g.lineWidth = 0.8;
  for (const [hx, hy, hr] of holes) { g.beginPath(); g.arc(hx, hy, hr + 0.8, 0, 7); g.stroke(); }
  g.restore();
}

// ---- sprites: each car scratched three times; the run cycles them on twos, so a car boils without costing much ----
const sprites = new Map();
function sprite(kind, w, h, v, col) {
  const key = `${kind}|${Math.round(w)}|${Math.round(h)}|${v}|${col || ''}`;
  let sp = sprites.get(key); if (sp) return sp;
  const pad = 8, cv = document.createElement('canvas');
  cv.width = Math.ceil((w + pad * 2) * Q); cv.height = Math.ceil((h + pad * 2) * Q);
  const g = cv.getContext('2d'); g.scale(Q, Q); g.translate(pad, pad);
  const keep = seed; seed = 1 + v * 997 + kind.length * 31 + Math.round(w) * 7;
  const racer = kind === 'racer', body = col || DYE[kind];
  if (body) dye(g, 1, 1, w - 2, h - 2, body, racer ? 0.95 : kind === 'rage' ? 0.9 : 0.72, 1);
  const lw = racer ? 1.8 : 1.4;
  if (kind === 'hunter') { scrBox(g, 0, 0, w, h, 2, DANGER, 1, 3); scrBox(g, 1.5, 1.5, w - 3, h - 3, 1, INK, 0.5, 1); }
  else if (kind === 'black') scrBox(g, 0, 0, w, h, 1.1, INK, 0.55, 1);
  else scrBox(g, 0, 0, w, h, lw, INK, 1, 2);
  // windscreens: toward you for traffic (its front faces you), up for racers
  const wy = racer ? h * 0.24 : h * 0.68;
  if (kind === 'teal') scrRing(g, w / 2, wy, w * 0.26, 1.2);
  else if (kind === 'yellow') { scr(g, w * 0.16, h * 0.78, w * 0.84, h * 0.78, 1.4, 2); for (const k of [0.22, 0.38, 0.54]) scr(g, w * 0.18, h * k, w * 0.82, h * k, 0.9, 1, INK, 0.6); }
  else if (kind === 'amber') { scr(g, w * 0.18, h * 0.2, w * 0.82, h * 0.2, 1.3, 2); scr(g, w * 0.2, h * 0.62, w * 0.8, h * 0.62, 1, 1, INK, 0.7); } // seen from behind
  else if (kind !== 'black') { scr(g, w * 0.18, wy, w * 0.82, wy, 1.3, 2); scr(g, w * 0.22, racer ? h * 0.72 : h * 0.22, w * 0.78, racer ? h * 0.72 : h * 0.22, 1, 1, INK, 0.6); }
  if (kind === 'white') scr(g, w / 2, 3, w / 2, h - 3, 1, 1, INK, 0.5); // the fast car's stripe
  if (kind === 'rage') for (let k = 0; k < 4; k++) scr(g, w * 0.1, h * (0.42 + k * 0.035), w * 0.9, h * (0.42 + k * 0.035), 2, 1); // a moving no-entry sign
  if (kind === 'hunter') { // The Sign on its roof
    const x = w / 2, y = h * 0.42, r = w * 0.3;
    g.fillStyle = DANGER; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    scr(g, x - r * 0.62, y, x + r * 0.3, y, 2.2, 2); scr(g, x + r * 0.3, y, x + r * 0.72, y - r * 0.5, 2, 1);
  }
  if (kind === 'tank') { scrBox(g, -w * 0.04, 0, w * 0.24, h, 1.2); scrBox(g, w * 0.8, 0, w * 0.24, h, 1.2); }
  seed = keep;
  sp = { cv, pad }; sprites.set(key, sp); return sp;
}
function blit(sp, x, y, w, h, a = 1) {
  if (a < 1) ctx.globalAlpha = a;
  ctx.drawImage(sp.cv, x - sp.pad, y - sp.pad, w + sp.pad * 2, h + sp.pad * 2);
  if (a < 1) ctx.globalAlpha = 1;
}

// ---- the grain: three tiles of emulsion, a different one (and offset) every film frame ----
let grain = null;
function grainTiles() {
  grain = [0, 1, 2].map((v) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 160; const g = cv.getContext('2d');
    const img = g.createImageData(160, 160);
    for (let i = 0; i < img.data.length; i += 4) { const n = rnd(i * 0.37 + v * 131.7); img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = n > 0.86 ? (n - 0.86) * 260 : 0; }
    g.putImageData(img, 0, 0); return g.createPattern(cv, 'repeat');
  });
}

export function drawScratch(context, state, effects) {
  ctx = context; s = state; fx = effects;
  const { r } = s, me = s.me;
  ff = Math.floor(performance.now() / 1000 * FPS);
  if (!grain) grainTiles();
  const M = mood();
  ctx.save();
  // gate weave: the frame sits a little differently in the gate each time
  seedFor(1);
  const wx = CALM ? 0 : (R() - 0.5) * 1.2, wy = CALM ? 0 : (R() - 0.5) * 1.2;
  ctx.translate(wx, wy);
  const sh = fx.shake + (s.race ? 0 : SC.tremble(s));
  if (sh > 0) ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
  const big = s.cars.find((c) => c.kind === 'lorry' && c.y < s.H); // something big is coming: the frame slips in the gate
  const tiltTo = s.bigWarn ? 0.045 * Math.min(1, (s.t - s.bigWarn) / 0.8) : big && big.y < me.y ? 0.03 : 0;
  fx.tilt = (fx.tilt || 0) + (tiltTo - (fx.tilt || 0)) * Math.min(1, fx.dt * 4);
  if (Math.abs(fx.tilt) > 0.001) { ctx.translate(s.W / 2, s.H / 2); ctx.rotate(fx.tilt); ctx.scale(1.06, 1.06); ctx.translate(-s.W / 2, -s.H / 2); }
  // the leader: black everywhere, the road a breath lighter so its width reads; places tone it (filmPlaces)
  ctx.fillStyle = '#030303'; ctx.fillRect(-40, -40, s.W + 80, s.H + 80);
  ctx.fillStyle = '#0b0b0b'; ctx.fillRect(r.x, -40, r.w, s.H + 80);
  filmPlaces();

  // the road's mood: dye down the edges (red angry, gold friendly), the leader stays black
  const tw = /^(red|gold|ash)-([\d.]+)$/.exec((s.words && s.words.tint) || '');
  let md = tw ? (tw[1] === 'red' ? -1 : tw[1] === 'gold' ? 1 : 0) * Math.min(1, +tw[2]) : 0;
  md += ((s.calm || 0) - (s.heat || 0)) * 0.5;
  const rage = s.rage ? s.rage.fx : 0, heat = Math.max(s.heat || 0, rage), beat = fx.beat || 0;
  const angry = Math.max(rage, (heat - 0.35) / 0.65, -md), warm = Math.max(0, md);
  let edgeDye = angry > 0.08 ? DANGER : warm > 0.08 ? GIFT : null, edgeA = angry > 0.08 ? 0.3 + 0.5 * Math.min(1, angry) * (0.55 + 0.45 * beat) : 0.25 + 0.45 * warm;
  if (fx.edgeBlue > 0 && !rage) { edgeDye = YOU; edgeA = Math.max(edgeA, 0.8 * Math.min(1, fx.edgeBlue * 2)); } // a streak of close calls: the edges take your dye

  if (s.closed) { // the squeeze: coned-off lanes, scratched cones dyed red
    const cw = s.closed * r.lane;
    for (const x0 of [r.x, r.x + r.w - cw]) {
      ctx.fillStyle = '#030303'; ctx.fillRect(x0, -40, cw, s.H + 80);
      const cx = x0 === r.x ? x0 + cw - 7 : x0 + 7;
      for (let y = -60 + (fx.dash * 2) % 60, i = 0; y < s.H; y += 60, i++) {
        seedFor(500 + i + (x0 === r.x ? 0 : 50));
        ctx.fillStyle = DANGER; ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx - 6, y + 14); ctx.lineTo(cx + 6, y + 14); ctx.fill();
        scr(ctx, cx - 3, y + 7, cx + 3, y + 7, 1.6, 1);
      }
    }
  }
  // lane dashes: short scratches that run with the road
  fx.dash = (fx.dash + s.speed * fx.dt) % 60;
  const mid = s.mySide ? Math.floor(r.lanes / 2) : -1, fast = Math.min(1, Math.max(0, (s.speed - 300) / 500));
  const dl = 24 + fast * 18; // at speed the dashes stretch into streaks
  for (let i = 1; i < r.lanes; i++) if (i !== mid) for (let y = -60 + fx.dash, j = 0; y < s.H; y += 60, j++) {
    seedFor(100 + i * 40 + j); scr(ctx, r.x + i * r.lane, y, r.x + i * r.lane + (R() - 0.5), y + dl, 1, 1, INK, 0.38);
  }
  if (mid > 0) { seedFor(90); const mx = r.x + mid * r.lane; scr(ctx, mx - 3, -40, mx - 3, s.H + 40, 1.4, 2, '#c9a227', 0.8); scr(ctx, mx + 3, -40, mx + 3, s.H + 40, 1.4, 2, '#c9a227', 0.8); }
  // the edges: scratched through to clear film, with the mood's dye beside them
  for (const [x, side] of [[r.x, 1], [r.x + r.w, -1]]) {
    if (edgeDye) { ctx.globalAlpha = edgeA; ctx.fillStyle = edgeDye; ctx.fillRect(side > 0 ? x : x - 7, -40, 7, s.H + 80); ctx.globalAlpha = 1; }
    seedFor(side > 0 ? 70 : 80); scr(ctx, x, -40, x, s.H + 40, 2.2, 4, INK, 0.9);
  }

  const myProg = s.race ? progressOf(s, me) : s.dist + s.bonus;
  const atProg = (P) => me.y - (P - myProg) * T.PX_PER_M;
  if (!s.race && s.best > 0) { // your best: a gold dye band with a scratch through it
    const y = atProg(s.best);
    if (y > -10 && y < s.H + 10) { seedFor(60); ctx.globalAlpha = 0.5; ctx.fillStyle = GIFT; ctx.fillRect(r.x, y - 6, r.w, 12); ctx.globalAlpha = 1; scr(ctx, r.x, y, r.x + r.w, y, 2.2, 3, GIFT); }
  }
  if (s.race) {
    const y = atProg(T.RACE_M);
    if (y > -20 && y < s.H + 20) { // the finish: squares scraped clear
      const sq = r.lane / 3; seedFor(61);
      for (let i = 0; i * sq < r.w; i++) for (let j = 0; j < 2; j++) if ((i + j) % 2) { ctx.fillStyle = INK; ctx.globalAlpha = 0.8 + R() * 0.2; ctx.fillRect(r.x + i * sq + R(), y - sq + j * sq + R(), sq - 1, sq - 1); }
      ctx.globalAlpha = 1;
    }
    for (const sl of s.slicks) { const y = atProg(sl.P); if (y < -30 || y > s.H + 30) continue; seedFor(Math.round(sl.x)); dye(ctx, sl.x - r.lane * 0.55, y - r.lane * 0.3, r.lane * 1.1, r.lane * 0.6, sl.owner === 'me' ? YOU : RIVAL, 0.45, 3); }
  }
  if (M && M.tint) { // the road answers: a band of the mood's dye rolling up from your car
    const a = M.k * M.pulse * (0.6 + 0.4 * Math.sin(s.t * 7)), ry = me.y - M.age * 1400;
    ctx.globalAlpha = a * 0.35; ctx.fillStyle = M.tint; ctx.fillRect(r.x, -40, r.w, s.H + 80);
    if (M.age < 0.8) { ctx.globalAlpha = Math.min(0.55, a * 2); ctx.fillRect(r.x, ry - 24, r.w, 48); }
    ctx.globalAlpha = 1;
  }

  filmHotLanes(); filmSkids();
  if (s.hush) { ctx.fillStyle = `rgba(0,0,0,${(0.45 * Math.min(1, (s.t - s.hush.at) * 3)).toFixed(3)})`; ctx.fillRect(r.x, -40, r.w, s.H + 80); } // the road holds its breath
  filmCoins();
  SC.grainTrail(ctx, s); // idea/safe-grain
  for (const p of s.pickups) if (p.kind !== 'coin') drawPickup(p);
  for (const c of s.cars) {
    if (c.kind === 'lorry') { ctx.save(); ctx.translate(c.x + c.w / 2, c.y + c.h / 2); ctx.rotate(c.spin || 0); ctx.translate(-(c.x + c.w / 2), -(c.y + c.h / 2)); filmLorry(c); ctx.restore(); }
    else if (!(c.special && !c.flung && filmSpecial(c))) drawCar(c, M);
  }
  SC.glare(ctx, s); // high beams overexpose the frame, which film does too
  filmGantry(); filmPayoff();
  for (const sh of s.shells) { seedFor(Math.round(sh.x * 3)); ctx.fillStyle = DANGER; ctx.beginPath(); ctx.arc(sh.x, sh.y, 5, 0, 7); ctx.fill(); scrRing(ctx, sh.x, sh.y, 6, 1.4); }
  for (const m of s.missiles) { seedFor(Math.round(m.x * 3)); scr(ctx, m.x, m.y - 9, m.x, m.y + 5, 3, 1, YOU); scr(ctx, m.x, m.y - 8, m.x, m.y + 4, 1.2, 1); }

  for (const v of s.rivals) drawRacer(v, RIVAL);
  if (s.ghost && s.ghost.x !== null && SC.ghostAlpha(s) > 0) { ctx.save(); ctx.globalAlpha = SC.ghostAlpha(s); drawRacer(s.ghost, s.race ? RIVAL : YOU); ctx.restore(); }
  if (fx.shudder > 0) { ctx.save(); ctx.translate((Math.random() - 0.5) * 4, 0); }
  drawRacer(me, s.dead ? '#24344f' : YOU, true);
  if (fx.shudder > 0) ctx.restore();
  SC.chain(ctx, s);

  // sparks: scratches flicked off in their colour
  for (const p of fx.parts) {
    const a = Math.max(0, Math.min(1, p.life * 3)), sp = Math.hypot(p.vx, p.vy) || 1, L = p.size * 1.6;
    ctx.globalAlpha = a; ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1, p.size * 0.5);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx / sp * L, p.y - p.vy / sp * L); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const g of fx.rings) { seedFor(Math.round(g.x + g.y)); scrRing(ctx, g.x, g.y, 10 + g.t * 160 * g.size, 2.4, g.color, Math.max(0, 1 - g.t / 0.5)); }
  if (!s.race) filmSpeed();
  filmShock();
  ctx.restore();

  // over everything: danger at the rim, the windup strobing the frame's edges, a crash overexposes the frame
  if (heat > 0.02) {
    const g = ctx.createRadialGradient(s.W / 2, s.H / 2, Math.min(s.W, s.H) * 0.55, s.W / 2, s.H / 2, Math.max(s.W, s.H) * 0.75);
    g.addColorStop(0, 'rgba(232,36,47,0)'); g.addColorStop(1, `rgba(232,36,47,${(heat * (0.16 + 0.14 * beat) + rage * 0.2).toFixed(3)})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, s.W, s.H);
  }
  if (s.rage && s.rage.phase === 'windup') { const k = Math.floor(s.t * 6) % 2; ctx.fillStyle = `rgba(232,36,47,${k ? 0.85 : 0.35})`; ctx.fillRect(0, 0, s.W, 12); ctx.fillRect(0, s.H - 12, s.W, 12); }
  filmWear();
  if (fx.flash > 0) { ctx.fillStyle = `rgba(255,252,240,${(fx.flash * 0.7).toFixed(3)})`; ctx.fillRect(0, 0, s.W, s.H); }
}

// the leader's wear: grain, dust, a hair now and then, long scratches that drift, the projector's flicker
function filmWear() {
  seedFor(2);
  ctx.save(); ctx.globalAlpha = 0.12; ctx.fillStyle = grain[ff % 3]; ctx.translate(-(R() * 160 | 0), -(R() * 160 | 0)); ctx.fillRect(0, 0, s.W + 160, s.H + 160); ctx.restore();
  for (let i = 0, n = 4 + (R() * 8 | 0); i < n; i++) { ctx.fillStyle = `rgba(242,239,230,${(0.25 + R() * 0.5).toFixed(2)})`; ctx.beginPath(); ctx.arc(R() * s.W, R() * s.H, 0.6 + R() * 1.6, 0, 7); ctx.fill(); }
  const era = Math.floor(performance.now() / 2600); // two long scratches that run for a few seconds, then move
  for (let i = 0; i < 2; i++) { seed = era * 31 + i * 7; const x = R() * s.W; seedFor(3 + i); scr(ctx, x, -10, x + (R() - 0.5) * 3, s.H + 10, 0.8, 1, INK, 0.16); }
  seed = Math.floor(performance.now() / 1700) * 13;
  if (R() < 0.35) { const x = R() * s.W, y = R() * s.H; ctx.strokeStyle = 'rgba(242,239,230,.35)'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + 20, y - 15, x - 10, y + 25, x + 18, y + 40); ctx.stroke(); }
  if (!CALM) { seedFor(4); ctx.fillStyle = `rgba(255,250,235,${(R() * 0.03).toFixed(3)})`; ctx.fillRect(0, 0, s.W, s.H); }
}

function drawCar(c, M) {
  const ln = c.flung ? 0 : SC.lean(s, c); // body language: how a car sits tells you what it's about to do
  if (ln) { ctx.save(); ctx.translate(c.x + c.w / 2, c.y + c.h / 2); ctx.rotate(ln); ctx.translate(-(c.x + c.w / 2), -(c.y + c.h / 2)); drawCarM(c, M); ctx.restore(); return; }
  drawCarM(c, M);
}
function drawCarM(c, M) {
  if (M && M.wiggle && !c.flung) { ctx.save(); ctx.translate(0, Math.sin(s.t * 22 + c.phase) * 3 * M.k); drawCar0(c, M); ctx.restore(); return; }
  drawCar0(c, M);
}
function drawCar0(c, M) {
  const v = ff % 3, id = idOf(c);
  if (c.flung) {
    ctx.save(); ctx.translate(c.x + c.w / 2, c.y + c.h / 2); ctx.rotate(c.rot); ctx.translate(-(c.x + c.w / 2), -(c.y + c.h / 2));
    blit(sprite(c.rage ? 'rage' : c.kind, c.w, c.h, v), c.x, c.y, c.w, c.h); ctx.restore(); return;
  }
  if (c.kind === 'tank') return drawTank(c, v);
  if (c.kind === 'amber') return drawAmber(c, v);
  if (c.kind === 'black') { // lights off: barely there until it's close, or caught in your headlights
    const near = Math.max(0, Math.min(1, (c.y + c.h - s.H * 0.3) / (s.H * 0.35)));
    const lit = Math.abs(c.x + c.w / 2 - s.me.x) < s.r.lane * 0.9 && c.y < s.me.y ? 0.5 : 0;
    blit(sprite('black', c.w, c.h, v), c.x, c.y, c.w, c.h, Math.max(0.1, near, lit)); return;
  }
  if (c.kind === 'hunter' && s.heat > 0.05) { // it glows red when the road is baiting you
    const g = ctx.createRadialGradient(c.x + c.w / 2, c.y + c.h / 2, 2, c.x + c.w / 2, c.y + c.h / 2, c.h * (0.9 + s.heat));
    g.addColorStop(0, `rgba(232,36,47,${(s.heat * (0.3 + 0.3 * fx.beat)).toFixed(3)})`); g.addColorStop(1, 'rgba(232,36,47,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x + c.w / 2, c.y + c.h / 2, c.h * (0.9 + s.heat), 0, 7); ctx.fill();
  }
  beam(c, id, M);
  blit(sprite(c.rage ? 'rage' : c.kind, c.w, c.h, v), c.x, c.y, c.w, c.h);
  face(c, id, M);
  if (c.kind === 'yellow' && c.blink > 0 && Math.floor(c.blink * 8) % 2 === 0) blinker(c, c.dir);
}
// headlights: a burst of fine scratches down the road toward you; the fast car's reaches twice as far
function beam(c, id, M) {
  const t = c.temper ?? 0.5, ang = Math.max(0, (t - 0.5) * 2);
  const L = c.h * (c.kind === 'white' ? 2.3 : 1.25) * (M && M.dim ? 1 - 0.6 * M.dim * M.k : 1);
  const hot = c.rage || c.kind === 'hunter' ? DANGER : ang > 0.4 ? '#ffb59a' : INK;
  const flash = (M && M.beams && Math.floor(s.t * 10 + c.phase) % 3 === 0) || (c.honk > 0 && Math.floor(c.honk * 14) % 2 === 0);
  seedFor(id + 3); const cx = c.x + c.w / 2, y0 = c.y + c.h + 2;
  for (let k = 0, n = flash ? 9 : 6; k < n; k++) { const a = (R() - 0.5) * (flash ? 1 : 0.75), l = L * (0.5 + R() * 0.6) * (flash ? 1.5 : 1); scr(ctx, cx + (R() - 0.5) * c.w * 0.6, y0, cx + Math.sin(a) * l, y0 + Math.cos(a) * l, 0.8, 1, hot, flash ? 0.6 : 0.32); }
}
// the face: headlights as two short scratches; angry ones slant into a frown and run hot, calm ones are dots
function face(c, id, M) {
  if (s.bigWarn && Math.floor(s.t * 6) % 2 === 0) hazards(c); // a warning: every car's hazards at once
  if (s.hush) { // a hush: every car stares at you, two scratched eyes with pupils that follow you
    const y = c.y + c.h - 6, dx = Math.max(-2.5, Math.min(2.5, (s.me.x - (c.x + c.w / 2)) / 40)); seedFor(id + 8);
    for (const sx of [-0.25, 0.25]) { const ex = c.x + c.w / 2 + sx * c.w; ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(ex, y, 4.4, 0, 7); ctx.fill(); scrRing(ctx, ex, y, 5, 1); ctx.fillStyle = '#030303'; ctx.beginPath(); ctx.arc(ex + dx, y + 1.5, 2.1, 0, 7); ctx.fill(); }
    return;
  }
  const hz = (s.words && s.words.greeting && s.t < 3 && Math.floor(s.t * 3) % 2 === 0) || (M && M.hazards && Math.floor(s.t * (M.hazards === 'fast' ? 9 : 2.5) + (M.hazards === 'fast' ? c.phase : 0)) % 2 === 0);
  if (hz && !c.rage) hazards(c);
  const t = c.temper ?? 0.5, ang = Math.max(0, (t - 0.5) * 2), calm = Math.max(0, (0.5 - t) * 2);
  const y = c.y + c.h - 4, lw = c.w * 0.3, cx = c.x + c.w / 2;
  seedFor(id + 7);
  if (M && M.pop && M.age < 0.5) { for (let k = 0; k < 10; k++) { const a = R() * Math.PI, l = c.h * (1 + R()); scr(ctx, cx, y, cx + Math.cos(a) * l, y + Math.sin(a) * l, 1, 1, INK, 0.8 * (1 - M.age * 2)); } }
  const col = c.rage || c.kind === 'hunter' ? '#ff6a6a' : ang > 0.3 ? '#ffc0a0' : '#fff6d8';
  if (M && M.lidded) { for (const sd of [-1, 1]) scr(ctx, cx + sd * c.w * 0.42, y, cx + sd * (c.w * 0.42 - lw), y, 1, 1, col); return; }
  ctx.save(); if (M && M.dim) ctx.globalAlpha = 1 - M.dim * M.k;
  for (const sd of [-1, 1]) {
    const x0 = cx + sd * c.w * 0.42, x1 = cx + sd * (c.w * 0.42 - lw);
    if (calm > 0.3) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc((x0 + x1) / 2, y, 3, 0, 7); ctx.fill(); continue; }
    const slant = ang * 6; scr(ctx, x0, y - slant * 0.3, x1, y + slant, 3.2 - ang, 2, col);
  }
  ctx.restore();
  // (calm cars no longer blink hazards: hazards mean one thing now, something big is coming)
  if (c.honk > 0) { // honk: lines thrown off the bumper
    const k = 1 - c.honk / 0.7;
    for (const a of [-0.9, -0.3, 0.3, 0.9]) { const r0 = c.w * (0.35 + k * 0.7), r1 = r0 + 10; scr(ctx, cx + Math.sin(a) * r0, y + Math.cos(a) * r0, cx + Math.sin(a) * r1, y + Math.cos(a) * r1, 2.4, 1, INK, c.honk / 0.7); }
  }
}
function hazards(c) { ctx.fillStyle = SIGNAL; for (const [x, y] of [[c.x - 3, c.y + 2], [c.x + c.w - 3, c.y + 2], [c.x - 3, c.y + c.h - 8], [c.x + c.w - 3, c.y + c.h - 8]]) ctx.fillRect(x, y, 6, 6); }
function blinker(c, dir) { const sx = dir < 0 ? c.x - 5 : c.x + c.w - 2; ctx.fillStyle = SIGNAL; ctx.fillRect(sx, c.y + 2, 7, 7); ctx.fillRect(sx, c.y + c.h - 9, 7, 7); }

function drawAmber(c, v) {
  const p = c.plan, tell = p && p.tell && !p.done;
  ctx.save();
  const lean = tell && p.what === 'drift' ? Math.min(1, (s.t - c.tellT) / 0.5) * p.dir : 0;
  if (lean) { ctx.translate(c.x + c.w / 2, c.y + c.h / 2); ctx.rotate(-lean * 0.13); ctx.translate(-(c.x + c.w / 2), -(c.y + c.h / 2)); }
  blit(sprite('amber', c.w, c.h, v), c.x, c.y, c.w, c.h);
  if (lean) { seedFor(idOf(c) + 11); for (const sx of [-1, 1]) { const x = c.x + c.w / 2 + sx * c.w * 0.5, y = c.y + c.h * 0.22; scr(ctx, x - Math.sin(lean * 0.5) * 7, y - 7, x + Math.sin(lean * 0.5) * 7, y + 7, 3, 1); } } // its front wheels turn
  // tail lights face you: dim, flickering just before it brakes, flaring when it does
  const flick = tell && p.what === 'brake' && Math.floor(s.t * 12) % 2 === 0, hot = c.braking || flick;
  ctx.fillStyle = DANGER; ctx.globalAlpha = hot ? 1 : 0.5;
  ctx.fillRect(c.x + c.w * 0.08, c.y + c.h - 6, c.w * 0.24, 5); ctx.fillRect(c.x + c.w * 0.68, c.y + c.h - 6, c.w * 0.24, 5); ctx.globalAlpha = 1;
  if (c.braking) { seedFor(idOf(c) + 12); dye(ctx, c.x - c.w * 0.2, c.y + c.h - c.w * 0.4, c.w * 1.4, c.w, DANGER, 0.35, 1); }
  if (c.signal && s.t - c.signalT < 1 && Math.floor(s.t * 8) % 2 === 0) blinker(c, c.signal);
  ctx.restore();
}
function drawTank(c, v) {
  const cx = c.x + c.w / 2, oy = c.y + c.h * 0.55;
  blit(sprite('tank', c.w, c.h, v), c.x, c.y, c.w, c.h);
  seedFor(idOf(c) + 13);
  for (let y = c.y + ((s.t * 120) % 10); y < c.y + c.h; y += 10) { scr(ctx, c.x - c.w * 0.04, y, c.x + c.w * 0.2, y, 1, 1, INK, 0.5); scr(ctx, c.x + c.w * 0.8, y, c.x + c.w * 1.04, y, 1, 1, INK, 0.5); }
  const a = Math.atan2(s.me.y - oy, s.me.x - cx); // the turret tracks you
  scr(ctx, cx, oy, cx + Math.cos(a) * c.w * 0.62, oy + Math.sin(a) * c.w * 0.62, 3, 2);
  scrRing(ctx, cx, oy, c.w * 0.24, 1.6);
  if (c.fireT < 0.35 && c.y > 0) { ctx.fillStyle = DANGER; ctx.beginPath(); ctx.arc(cx, oy, c.w * 0.1, 0, 7); ctx.fill(); }
}
function drawPickup(p) {
  const R0 = p.rad * (1 + Math.sin(s.t * 7) * 0.06);
  seedFor(Math.round(p.x * 7));
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(s.t * 3) * 0.15);
  dye(ctx, -R0 * 1.4, -R0 * 1.4, R0 * 2.8, R0 * 2.8, GIFT, 0.85, 2);
  scrBox(ctx, -R0, -R0, R0 * 2, R0 * 2, 1.6);
  ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `900 ${Math.round(R0 * 1.6)}px system-ui, sans-serif`; ctx.fillText('?', 0, R0 * 0.08);
  ctx.restore();
}
function drawRacer(v, color, mine) {
  const w = v.w ?? s.me.w, h = v.h ?? s.me.h, t = -h / 2, l = -w / 2;
  ctx.save(); ctx.translate(v.x, v.y); ctx.rotate((v.spin || 0) + (v.tilt || 0));
  if (v.flip) ctx.scale(Math.cos(v.flip * Math.PI * 2) * 0.95 + (Math.cos(v.flip * Math.PI * 2) >= 0 ? 0.05 : -0.05), 1 + 0.18 * Math.sin(v.flip * Math.PI)); // Race the road: a barrel roll, for show
  if (v.allOut) ctx.scale(0.94, 1.1); // all out: stretched long and low
  if (v.inv > 0 && !(v.stall > 0) && !v.trick && Math.floor(v.inv * 12) % 2) ctx.globalAlpha *= 0.45;
  seedFor(mine ? 9 : 19);
  const timed = v.dozer > 0 ? [INK, v.dozer / T.DOZER_S] : v.rockets > 0 ? [color, v.rockets / T.ROCKETS_S] : null;
  if (timed) { // a timed power-up: a wedge of dye up the road, its length the time left
    const [col, frac] = timed, len = 30 + frac * s.H * 0.5, spread = w * (0.9 + frac * 1.4);
    ctx.save(); ctx.globalAlpha *= 0.3; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-w * 0.4, t); ctx.lineTo(-spread, t - len); ctx.lineTo(spread, t - len); ctx.lineTo(w * 0.4, t); ctx.fill(); ctx.restore();
  } else if (!s.dead || !mine) for (let k = 0; k < 7; k++) { const a = (R() - 0.5) * 0.8, L = h * (0.7 + R() * 0.8); scr(ctx, l + w * (0.25 + R() * 0.5), t, Math.sin(a) * L, t - Math.cos(a) * L, 0.8, 1, '#fff2c8', 0.3); }
  if (!(mine && s.dead) && !(v.stall > 0)) { // the flame: scratches down from the tail, longer the faster you go
    const power = Math.min(1.6, 0.5 + (mine ? fx.kick : 0) + Math.max(0, s.speed - 300) / 600);
    for (let k = 0; k < 8; k++) { const x = l + w * (0.22 + R() * 0.56), L = h * (0.35 + power * 0.7) * (0.6 + R() * 0.6); scr(ctx, x, t + h, x + (R() - 0.5) * 3, t + h + L, k < 3 ? 1.6 : 1.1, 1, k < 3 ? INK : color, 0.9); }
  }
  ctx.drawImage(sprite('racer', w, h, ff % 3, color).cv, l - 8, t - 8, w + 16, h + 16);
  if (v.dozer > 0) scr(ctx, -w * 0.8, t - 6, w * 0.8, t - 6, 5, 2);
  if (v.rockets > 0) { scr(ctx, -w * 0.62, -h * 0.25, -w * 0.62, h * 0.25, 4, 1, color); scr(ctx, w * 0.62, -h * 0.25, w * 0.62, h * 0.25, 4, 1, color); }
  if (v.shield) { ctx.save(); ctx.scale(1, (h * 0.72) / (w * 0.95)); scrRing(ctx, 0, 0, w * 0.95, 1.8); ctx.restore(); }
  if (v.stall > 0) dye(ctx, -w * 0.35, t + h * 0.1, w * 0.7, w * 0.7, '#ff8c28', 0.5 + Math.random() * 0.4, 1);
  ctx.restore();
}

// ======== One road in film: the places, the threats and the payoffs, scratched instead of painted ========
// Places borrow silent cinema's toning: the leader's black itself takes the place's colour (amber in the tunnel,
// blue for the bridge at night, sepia out in the desert) while scratches stay white and the four dyes stay true.
const TONE = { city: ['#050505', '#0d0d0d'], tunnel: ['#1f0d02', '#2c1404'], bridge: ['#020a1c', '#061433'], desert: ['#1a1206', '#271b0a'] };
const P = { lamp: '#ffd9a0', sodium: '#ff9a3c', cool: '#9fc4ff', sand: '#c79a5a', trailer: '#c9c4b8', cab: '#8a9099', steel: '#4a515c' };
const wpx = () => s.dist * T.PX_PER_M; // the road's travel in pixels, so motifs stay put on the road while they boil
const roll = (period) => wpx() % period;

function filmPlaces() {
  if (s.race) return;
  const k = Math.floor(s.dist / SC.PLACE_M), next = (k + 1) * SC.PLACE_M;
  const gy = s.me.y - (next - s.dist) * T.PX_PER_M;
  placeBand(SC.placeAt(s.dist), Math.max(-40, gy), s.H + 40);
  if (gy > -40) placeBand(SC.placeAt(next), -40, gy);
}
function placeBand(place, y0, y1) {
  if (y1 <= y0) return;
  const { r } = s, [lead, road] = TONE[place];
  ctx.save(); ctx.beginPath(); ctx.rect(-40, y0, s.W + 80, y1 - y0); ctx.clip();
  ctx.fillStyle = lead; ctx.fillRect(-40, -40, s.W + 80, s.H + 80);
  ctx.fillStyle = road; ctx.fillRect(r.x, -40, r.w, s.H + 80);
  ({ city: fCity, tunnel: fTunnel, bridge: fBridge, desert: fDesert })[place]();
  ctx.restore();
}
function margins(fn) { const { r } = s, w = r.x - 6; if (w >= 3) { fn(0, w, 0); fn(r.x + r.w + 6, w, 1); } }
function fCity() { // storefronts scratched into the margins, lamp pools brushed in sodium dye, an overpass of hatching
  const { r } = s, gear = SC.gearOf(s.speed);
  margins((x, w, sd) => { for (let y = -180 + roll(90), i = 0; y < s.H + 90; y += 90, i++) {
    const n = Math.floor((wpx() - roll(90)) / 90) - i; seedFor(800 + n * 3 + sd);
    scrBox(ctx, x + 1, y, w - 2, 70, 1, INK, 0.35, 1);
    if (rnd(n * 5 + sd) < 0.7) dye(ctx, x + 2, y + 8, w - 4, 12, rnd(n + sd) < 0.5 ? P.lamp : P.cool, 0.45, 1);
  } });
  for (let y = -160 + roll(160), i = 0; y < s.H + 160; y += 160, i++) for (const [x, sd] of [[r.x, 0], [r.x + r.w, 1]]) {
    seedFor(860 + i * 2 + sd);
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 1 + gear * 0.35); dye(ctx, -r.lane * 1.6, -r.lane * 1.1, r.lane * 3.2, r.lane * 2.2, P.lamp, 0.05, 0); ctx.restore();
    ctx.fillStyle = s.rage && s.rage.phase !== 'calm' ? DANGER : P.lamp; ctx.fillRect(x - 4, y - 3, 8, 6);
  }
  const oy = -300 + roll(900); // the overpass: a band of cross-hatching with its lit edge scratched hard
  if (oy > -120 && oy < s.H + 10) {
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(r.x - 10, oy, r.w + 20, 110);
    seedFor(880); for (let x = r.x - 10; x < r.x + r.w + 10; x += 9) scr(ctx, x, oy, x + 22, oy + 110, 0.8, 1, INK, 0.12);
    scr(ctx, r.x - 10, oy + 109, r.x + r.w + 10, oy + 109, 2.4, 3, P.lamp, 0.8);
  }
}
function fTunnel() { // walls of dense vertical hatching closing in, sodium bars racing down both sides
  const { r } = s, lc = s.rage && s.rage.phase !== 'calm' ? DANGER : P.sodium, gear = SC.gearOf(s.speed);
  for (const [x0, x1, sd] of [[-40, r.x + 6, 0], [r.x + r.w - 6, s.W + 40, 1]]) {
    ctx.fillStyle = '#120700'; ctx.fillRect(x0, -40, x1 - x0, s.H + 80);
    seedFor(900 + sd); for (let x = x0 + 3; x < x1; x += 5) scr(ctx, x, -40, x + (R() - 0.5) * 2, s.H + 40, 0.7, 1, P.sodium, 0.13);
  }
  for (let y = -90 + roll(90), i = 0; y < s.H + 90; y += 90, i++) {
    seedFor(920 + i); const h = 14 * (1 + gear * 0.5);
    ctx.globalAlpha = 0.12; ctx.fillStyle = lc; ctx.fillRect(r.x, y, r.w, h); ctx.globalAlpha = 1;
    dye(ctx, r.x - 3, y, 9, 24, lc, 0.95, 0); dye(ctx, r.x + r.w - 6, y, 9, 24, lc, 0.95, 0);
    scr(ctx, r.x + 6, y + h / 2, r.x + r.w - 6, y + h / 2, 0.8, 1, lc, 0.25);
  }
  const v = ctx.createLinearGradient(r.x, 0, r.x + r.w, 0);
  v.addColorStop(0, 'rgba(0,0,0,.5)'); v.addColorStop(0.2, 'rgba(0,0,0,0)'); v.addColorStop(0.8, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.5)');
  ctx.fillStyle = v; ctx.fillRect(r.x, -40, r.w, s.H + 80);
}
function fBridge() { // black water scratched with ripples, a grating of fine lines, rail posts, cables sweeping over
  const { r } = s;
  margins((x, w, sd) => { for (let i = 0; i < 16; i++) {
    const y = (rnd(i + sd * 40) * s.H + roll(s.H)) % s.H; seedFor(940 + i + sd * 20);
    scr(ctx, x + rnd(i + 9) * Math.max(1, w - 14), y, x + rnd(i + 9) * Math.max(1, w - 14) + 12, y + (R() - 0.5) * 2, 1, 1, i % 3 ? P.lamp : P.cool, 0.3 + 0.35 * Math.sin(s.t * 3 + i));
  } });
  seedFor(960); for (let y = -12 + roll(12); y < s.H + 12; y += 12) scr(ctx, r.x, y, r.x + r.w, y, 0.6, 1, P.cool, 0.09);
  for (let y = -40 + roll(26), i = 0; y < s.H + 26; y += 26, i++) { seedFor(970 + i); scr(ctx, r.x - 2, y, r.x - 2, y + 12, 2.4, 1, INK, 0.6); scr(ctx, r.x + r.w + 2, y, r.x + r.w + 2, y + 12, 2.4, 1, INK, 0.6); }
  for (let y = -320 + roll(320), i = 0; y < s.H + 320; y += 320, i++) {
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.moveTo(r.x, y); ctx.lineTo(r.x + r.w * 0.5, y + 80); ctx.lineTo(r.x + r.w, y); ctx.lineTo(r.x + r.w, y + 16); ctx.lineTo(r.x + r.w * 0.5, y + 96); ctx.lineTo(r.x, y + 16); ctx.fill();
    seedFor(990 + i); scr(ctx, r.x, y, r.x + r.w * 0.5, y + 80, 1, 1, P.cool, 0.35); scr(ctx, r.x + r.w * 0.5, y + 80, r.x + r.w, y, 1, 1, P.cool, 0.35);
  }
}
function fDesert() { // sand dye blown over the edges, dust, and the old iris closing round your headlights
  const { r } = s;
  for (let i = 0; i < 14; i++) {
    const y = (rnd(i + 70) * s.H * 1.5 + roll(s.H * 1.5)) % (s.H * 1.5) - 100, left = rnd(i) < 0.5, w = r.lane * (0.6 + rnd(i + 5) * 1.6);
    seedFor(1000 + i); dye(ctx, (left ? r.x : r.x + r.w) - w, y - 22, w * 2, 44, P.sand, 0.32, 1);
  }
  margins((x, w, sd) => { for (let i = 0; i < 26; i++) { const y = (rnd(i + 40 + sd) * s.H * 1.3 + roll(s.H * 1.3)) % (s.H * 1.3) - 60; ctx.fillStyle = P.sand; ctx.globalAlpha = 0.2 + 0.35 * rnd(i); ctx.fillRect(x + rnd(i + 3) * Math.max(1, w - 2), y, 1.5, 1.5); } ctx.globalAlpha = 1; });
  const g = ctx.createRadialGradient(s.me.x, s.me.y - 200, 70, s.me.x, s.me.y - 200, s.H * 0.7);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.75, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,.85)');
  ctx.fillStyle = g; ctx.fillRect(-40, -40, s.W + 80, s.H + 80);
}
function filmGantry() { // the arrival: a beam scratched across the frame, a blank sign brushed in green dye
  if (s.race) return;
  const { r } = s, next = (Math.floor(s.dist / SC.PLACE_M) + 1) * SC.PLACE_M, y = s.me.y - (next - s.dist) * T.PX_PER_M;
  if (y < -60 || y > s.H + 40) return;
  seedFor(1100);
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, y + 6, s.W, 26);
  scr(ctx, 0, y - 4, s.W, y - 4, 2.6, 3); scr(ctx, 0, y + 4, s.W, y + 4, 2.6, 3);
  scr(ctx, r.x - 6, y - 10, r.x - 6, y + 10, 3, 2); scr(ctx, r.x + r.w + 6, y - 10, r.x + r.w + 6, y + 10, 3, 2);
  const pw = Math.min(r.w * 0.5, 180), px = s.W / 2 - pw / 2;
  dye(ctx, px, y - 15, pw, 24, '#1f7a4d', 0.9, 2); scrBox(ctx, px + 3, y - 12, pw - 6, 18, 1.2, INK, 0.7, 1);
  scr(ctx, s.W / 2, y + 2, s.W / 2, y - 9, 2, 2); scr(ctx, s.W / 2 - 5, y - 4, s.W / 2, y - 9, 2, 1); scr(ctx, s.W / 2 + 5, y - 4, s.W / 2, y - 9, 2, 1);
}

function filmHotLanes() { // the red lanes: dye down two lanes, chevrons scratched through it
  if (!s.hot || s.hot.k < 0) return;
  const { r } = s, x0 = r.x + r.lane * s.hot.lo, w = r.lane * 2;
  ctx.globalAlpha = 0.1; ctx.fillStyle = DANGER; ctx.fillRect(x0, -40, w, s.H + 80); ctx.globalAlpha = 1;
  for (let y = -80 + roll(80), i = 0; y < s.H + 80; y += 80, i++) { seedFor(1200 + i); scr(ctx, x0 + w * 0.2, y + 18, x0 + w / 2, y, 3, 2, DANGER, 0.7); scr(ctx, x0 + w / 2, y, x0 + w * 0.8, y + 18, 3, 2, DANGER, 0.7); }
  seedFor(1250); scr(ctx, x0, -40, x0, s.H + 40, 1.6, 2, DANGER, 0.6); scr(ctx, x0 + w, -40, x0 + w, s.H + 40, 1.6, 2, DANGER, 0.6);
}
function filmSkids() { // the lorry's warning: something gouges the film down toward you
  if (!s.bigWarn) return;
  const k = Math.min(1, (s.t - s.bigWarn) / 1.6), { r } = s;
  for (let i = 0; i < 4; i++) {
    const x = r.x + r.w * (0.25 + i * 0.17); seedFor(1300 + i);
    let px = x, py = -40;
    for (let j = 1; j <= 8; j++) { const t = j / 8, nx = x + Math.sin(i + t * 3) * 34 * t, ny = -40 + s.H * 0.8 * k * t; scr(ctx, px, py, nx, ny, 5, 3, INK, 0.55); px = nx; py = ny; }
  }
}
function filmCoins() { // the gold path: a dotted scratch joining diamonds of gold dye
  const cs = s.pickups.filter((p) => p.kind === 'coin');
  cs.forEach((p, i) => { if (i && cs[i - 1].trail === p.trail) { seedFor(1400 + i); scr(ctx, cs[i - 1].x, cs[i - 1].y, p.x, p.y, 1.4, 1, GIFT, 0.4); } });
  for (const p of cs) {
    const Rr = p.rad * (1 + 0.12 * Math.sin(s.t * 9 + p.x)); seedFor(Math.round(p.x * 3 + p.y));
    dye(ctx, p.x - Rr * 2, p.y - Rr * 2, Rr * 4, Rr * 4, GIFT, 0.3, 0);
    ctx.fillStyle = GIFT; ctx.beginPath(); ctx.moveTo(p.x, p.y - Rr * 1.3); ctx.lineTo(p.x + Rr, p.y); ctx.lineTo(p.x, p.y + Rr * 1.3); ctx.lineTo(p.x - Rr, p.y); ctx.closePath(); ctx.fill();
    scr(ctx, p.x, p.y - Rr * 1.4, p.x + Rr * 1.1, p.y, 1.2, 1); scr(ctx, p.x + Rr * 1.1, p.y, p.x, p.y + Rr * 1.4, 1.2, 1); scr(ctx, p.x, p.y + Rr * 1.4, p.x - Rr * 1.1, p.y, 1.2, 1); scr(ctx, p.x - Rr * 1.1, p.y, p.x, p.y - Rr * 1.4, 1.2, 1);
  }
}
function filmLorry(c) { // a jack-knifed lorry: a long slab of pale dye, ribs scratched across, hazards going
  const cab = c.w * 0.18, cabLeft = c.skidDir > 0, tx = cabLeft ? c.x + cab : c.x, tw = c.w - cab, cx = cabLeft ? c.x : c.x + c.w - cab;
  seedFor(1500 + ff % 3);
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(c.x + 4, c.y + 6, c.w, c.h);
  dye(ctx, tx, c.y, tw, c.h, P.trailer, 0.55, 3); scrBox(ctx, tx, c.y, tw, c.h, 2, INK, 1, 3);
  for (let x = tx + 10; x < tx + tw - 6; x += 14) scr(ctx, x, c.y + 4, x, c.y + c.h - 4, 1, 1, INK, 0.45);
  dye(ctx, cx + 2, c.y - 4, cab - 4, c.h + 8, P.cab, 0.8, 1); scrBox(ctx, cx + 2, c.y - 4, cab - 4, c.h + 8, 1.8);
  scr(ctx, cx + 5, c.y + c.h * 0.6, cx + cab - 5, c.y + c.h * 0.6, 2, 2);
  if (Math.floor(s.t * 5) % 2 === 0) { ctx.fillStyle = SIGNAL; for (const x of [c.x - 4, c.x + c.w - 3]) { ctx.fillRect(x, c.y + 2, 7, 7); ctx.fillRect(x, c.y + c.h - 9, 7, 7); } }
  if (c.skid && c.targetX !== null) { const sx = c.skidDir > 0 ? c.x + c.w : c.x; for (let i = 0; i < 5; i++) scrRing(ctx, sx + c.skidDir * (4 + i * 7), c.y + c.h * (0.2 + rnd(i + ff) * 0.6), 6 + i * 3, 1.2, INK, 0.5 - i * 0.08); }
}
function filmSpecial(c) { // the threats with bodies of their own
  const id = idOf(c), v = ff % 3;
  if (c.special === 'cone') {
    const { r } = s; seedFor(id + v);
    ctx.fillStyle = 'rgba(0,0,0,.55)'; if (c.edge < 0) ctx.fillRect(r.x, c.y - 30, c.x - r.x, 60); else ctx.fillRect(c.x + c.w, c.y - 30, r.x + r.w - c.x - c.w, 60);
    const x0 = c.edge < 0 ? r.x : c.x + c.w, x1 = c.edge < 0 ? c.x : r.x + r.w; for (let x = x0; x < x1 - 6; x += 10) scr(ctx, x, c.y - 28, x + 12, c.y + 28, 0.8, 1, DANGER, 0.3);
    ctx.fillStyle = DANGER; ctx.beginPath(); ctx.moveTo(c.x + c.w / 2, c.y - 5); ctx.lineTo(c.x - 1, c.y + c.h); ctx.lineTo(c.x + c.w + 1, c.y + c.h); ctx.fill();
    scr(ctx, c.x + c.w * 0.25, c.y + c.h * 0.48, c.x + c.w * 0.75, c.y + c.h * 0.48, 2, 2);
    return true;
  }
  if (c.special === 'tail') { // nose up at your bumper: its high beams scratched up at you, a red outline that means it
    const cx = c.x + c.w / 2, lunge = c.phase === 'chase' ? Math.max(0, Math.sin((s.t - c.born) * 5)) : 0;
    seedFor(id + v);
    if (c.phase === 'chase' || c.phase === 'signal') for (let k = 0; k < 10; k++) { const a = (R() - 0.5) * 0.9, l = c.h * (1 + R() * 1.2) * (1 + lunge * 0.6); scr(ctx, cx + (R() - 0.5) * c.w * 0.6, c.y, cx + Math.sin(a) * l, c.y - Math.cos(a) * l, 1, 1, INK, 0.35 + 0.35 * lunge); }
    ctx.save(); ctx.translate(cx, c.y + c.h / 2); ctx.rotate(c.targetX !== null ? Math.sign(c.targetX - c.x) * 0.12 : 0); ctx.translate(-cx, -(c.y + c.h / 2));
    dye(ctx, c.x, c.y, c.w, c.h, P.steel, 0.8, 1); scrBox(ctx, c.x, c.y, c.w, c.h, 2.2, DANGER, 1, 3);
    scr(ctx, c.x + c.w * 0.16, c.y + c.h * 0.28, c.x + c.w * 0.84, c.y + c.h * 0.28, 1.6, 2);
    ctx.fillStyle = '#fff6d8'; ctx.fillRect(c.x + c.w * 0.06, c.y + 1, c.w * 0.26, 4); ctx.fillRect(c.x + c.w * 0.68, c.y + 1, c.w * 0.26, 4);
    const hot = c.braking || (c.phase === 'check' && Math.floor(s.t * 14) % 2 === 0);
    ctx.fillStyle = DANGER; ctx.globalAlpha = hot ? 1 : 0.55; ctx.fillRect(c.x + c.w * 0.06, c.y + c.h - 5, c.w * (hot && !c.braking ? 0.88 : 0.26), 4); ctx.fillRect(c.x + c.w * 0.68, c.y + c.h - 5, c.w * 0.26, 4); ctx.globalAlpha = 1;
    if (c.braking) dye(ctx, c.x - c.w * 0.3, c.y + c.h - c.w * 0.3, c.w * 1.6, c.w * 1.1, DANGER, 0.4, 1);
    ctx.restore();
    if (c.signal && s.t - c.signalT < 1.2 && Math.floor(s.t * 8) % 2 === 0) blinker(c, c.signal);
    return true;
  }
  if (c.special === 'truck') { // a long trailer going your way
    seedFor(id + v);
    ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(c.x + 4, c.y + 6, c.w, c.h);
    dye(ctx, c.x, c.y + c.h * 0.18, c.w, c.h * 0.82, P.trailer, 0.5, 2); scrBox(ctx, c.x, c.y + c.h * 0.18, c.w, c.h * 0.82, 1.8);
    for (let y = c.y + c.h * 0.24; y < c.y + c.h - 6; y += 12) scr(ctx, c.x + 4, y, c.x + c.w - 4, y, 0.9, 1, INK, 0.4);
    dye(ctx, c.x + 2, c.y, c.w - 4, c.h * 0.16, P.cab, 0.8, 0); scrBox(ctx, c.x + 2, c.y, c.w - 4, c.h * 0.16, 1.4);
    ctx.fillStyle = DANGER; ctx.globalAlpha = 0.8; ctx.fillRect(c.x + 2, c.y + c.h - 5, 7, 4); ctx.fillRect(c.x + c.w - 9, c.y + c.h - 5, 7, 4); ctx.globalAlpha = 1;
    if (c.signal && s.t - c.signalT < 1.2 && Math.floor(s.t * 8) % 2 === 0) blinker(c, c.signal);
    return true;
  }
  return false;
}
function filmPayoff() { // the near miss: air lines scratched off your bumper in your blue
  const me = s.me;
  for (const w of fx.whoosh || []) {
    const k = w.t / 0.45; if (k >= 1) continue;
    seedFor(1600 + Math.round(w.t * 24));
    for (let i = 0; i < 3; i++) { const x = me.x + w.side * (me.w * 0.6 + i * 5), y = me.y - me.h * 0.3 + i * 8 + k * 90; scr(ctx, x, y, x + w.side * 7, y + 50 + k * 30, 2, 2, w.streak >= 3 ? INK : YOU, 0.9 * (1 - k)); }
  }
}
function filmSpeed() { // gears: scratches racing down the margins, more of them each gear; a gear change flashes a frame line
  const g = SC.gearOf(s.speed), { r } = s;
  if (fx.filmGear === undefined) fx.filmGear = g;
  if (g > fx.filmGear) fx.filmGearT = 0.5;
  fx.filmGear = g;
  if (fx.filmGearT > 0) { const k = 1 - fx.filmGearT / 0.5, y = -40 + k * (s.H + 80); seedFor(1700); scr(ctx, 0, y, s.W, y, 3, 3, INK, 0.6 * (1 - k)); fx.filmGearT -= fx.dt; }
  if (g < 1) return;
  for (let i = 0, n = 4 + g * 3; i < n; i++) {
    const left = i % 2 === 0, x = left ? rnd(i) * (r.x + 22) : r.x + r.w - 22 + rnd(i) * (s.W - r.x - r.w + 22);
    const len = 40 + rnd(i + 7) * 90 * g, y = ((rnd(i + 3) * s.H + s.t * s.speed * (1.2 + rnd(i))) % (s.H + len)) - len;
    seedFor(1720 + i); scr(ctx, x, y, x, y + len, 1, 1, INK, 0.12 + 0.06 * g);
  }
}
function filmShock() { // a rage survived: a gold ring scratched outward, the red pushed off the frame
  if (!(fx.shockT > 0)) return;
  const k = 1 - fx.shockT / 0.9, rad = k * Math.max(s.W, s.H) * 1.1;
  seedFor(1800); scrRing(ctx, s.W / 2, s.H / 2, rad, 16 * (1 - k) + 2, GIFT, 0.8 * (1 - k)); scrRing(ctx, s.W / 2, s.H / 2, rad * 0.94, 2, INK, 0.6 * (1 - k));
  fx.shockT -= fx.dt;
}
