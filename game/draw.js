// Drawing only: reads the run's state, never changes it. A night highway; mood lives in colour and light.
import { T, KINDS, POWERUPS } from './config.js';
import { progressOf } from './sim.js';
import { C } from './palette.js';
import * as SC from './scenery.js';
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const rgb = (a, al = 1) => `rgba(${a.join(',')},${al.toFixed(3)})`;
const hex3 = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
function moodOf() { // -1 the road at its angriest .. +1 at its friendliest
  const tw = /^(red|gold|ash)-([\d.]+)$/.exec((s.words && s.words.tint) || '');
  let m = tw ? (tw[1] === 'red' ? -1 : tw[1] === 'gold' ? 1 : 0) * Math.min(1, +tw[2]) : 0;
  m += ((s.calm || 0) - (s.heat || 0)) * 0.5 - Math.max(0, (s.style ?? 0.3) - 0.35) * 0.6;
  return Math.max(-1, Math.min(1, m));
}
import { MOODS } from './road-language.js';
import { drawScratch } from './look-scratch.js';

// The look (idea/scratched-film): scratched film unless the address says #look=classic.
const LOOK = /look=classic/.test(globalThis.location?.hash || '') ? 'classic' : 'scratch';

// the road's mood right now (one road): its look, and how strongly (fades in fast, out over the last half second)
function mood() {
  const f = s.feel; if (!f) return null;
  const age = s.t - f.t0, k = Math.min(1, age * 5) * Math.min(1, (f.dur - age) * 2);
  return k > 0 ? { ...MOODS[f.name], name: f.name, k, age } : null;
}

let ctx, s, fx;

export function draw(context, state, effects) {
  if (LOOK === 'scratch') return drawScratch(context, state, effects);
  ctx = context; s = state; fx = effects;
  const { r } = s, me = s.me;
  ctx.save();
  const sh = fx.shake + (s.race ? 0 : SC.tremble(s));
  if (sh > 0) ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
  const lorry = s.cars.find((c) => c.kind === 'lorry' && c.y < s.H);
  const tiltTo = s.bigWarn ? 0.045 * Math.min(1, (s.t - s.bigWarn) / 0.8) : lorry && lorry.y < s.me.y ? 0.03 : 0; // the picture tilts: something big is coming
  fx.tilt = (fx.tilt || 0) + (tiltTo - (fx.tilt || 0)) * Math.min(1, fx.dt * 4);
  if (Math.abs(fx.tilt) > 0.001) { ctx.translate(s.W / 2, s.H / 2); ctx.rotate(fx.tilt); ctx.scale(1.06, 1.06); ctx.translate(-s.W / 2, -s.H / 2); }
  ctx.fillStyle = '#07080c'; ctx.fillRect(-40, -40, s.W + 80, s.H + 80);
  // the ground stays dark in every mood: mood lives at the edges and in the light
  const rm = moodOf(), road = mix(C.asphalt, rm < 0 ? C.angry : C.friendly, Math.abs(rm));
  ctx.fillStyle = rgb(road); ctx.fillRect(r.x, -40, r.w, s.H + 80);
  SC.places(ctx, s, fx); // where you are: city, tunnel, bridge, desert
  SC.hotLanes(ctx, s);
  SC.skidMarks(ctx, s);
  if (s.hush) { ctx.fillStyle = `rgba(0,0,0,${(0.4 * Math.min(1, (s.t - s.hush.at) * 3)).toFixed(3)})`; ctx.fillRect(r.x, -40, r.w, s.H + 80); } // the road holds its breath
  if (s.closed) { // the squeeze: coned-off lanes at both edges
    const cw = s.closed * r.lane;
    for (const x0 of [r.x, r.x + r.w - cw]) {
      ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x0, -40, cw, s.H + 80);
      const cx = x0 === r.x ? x0 + cw - 7 : x0 + 7;
      for (let y = -60 + (fx.dash * 2) % 60; y < s.H; y += 60) { // sign-red cones with a reflector band
        ctx.fillStyle = C.danger; ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(cx - 5, y + 12); ctx.lineTo(cx + 5, y + 12); ctx.fill();
        ctx.fillStyle = C.reflector; ctx.fillRect(cx - 2.6, y + 5, 5.2, 2.2); }
    }
  }

  // lane dashes scroll with the road
  fx.dash = (fx.dash + s.speed * fx.dt) % 60;
  const dashC = rm < 0 ? mix([242, 239, 230], hex3(C.danger), -rm * 0.7) : mix([242, 239, 230], hex3(C.gift), rm * 0.7);
  ctx.fillStyle = rgb(dashC, 0.11 + Math.abs(rm) * 0.07);
  const mid = s.mySide ? Math.floor(r.lanes / 2) : -1, dashLen = Math.min(52, 26 + Math.max(0, s.speed - 520) * 0.12); // gear 3+: dashes stretch into streaks
  for (let i = 1; i < r.lanes; i++) if (i !== mid) for (let y = -60 + fx.dash; y < s.H; y += 60) ctx.fillRect(r.x + i * r.lane - 1, y, 2, dashLen);
  if (mid > 0) { ctx.fillStyle = C.paint.yellow; ctx.fillRect(r.x + mid * r.lane - 4, -40, 3, s.H + 80); ctx.fillRect(r.x + mid * r.lane + 1, -40, 3, s.H + 80); } // the double yellow line

  // edge walls: blue when it's easing off, red pulse when it's baiting you, flooded red in a rage
  const rage = s.rage ? s.rage.fx : 0, beat = fx.beat;
  const heat = Math.max(s.heat, rage);
  // edges: reflector white for a stranger, sign red when it's angry (pulsing with the beat), gift gold when it's friendly
  const ang = Math.max(rage, (heat - 0.35) / 0.65, -rm), fr = Math.max(0, rm); // the edge turns red when the road is angry or close to a rage
  let edgeC = ang > 0.08 ? hex3(C.danger) : fr > 0.08 ? hex3(C.gift) : [242, 239, 230];
  let edgeA = ang > 0.08 ? 0.45 + 0.5 * ang * (0.55 + 0.45 * beat) : fr > 0.08 ? 0.5 + 0.45 * fr : 0.28;
  if (fx.edgeBlue > 0 && !rage) { edgeC = mix(edgeC, hex3(C.you), Math.min(1, fx.edgeBlue * 2)); edgeA = Math.max(edgeA, 0.8 * Math.min(1, fx.edgeBlue * 2)); } // a streak of close calls: the road's edges turn your colour
  for (const x of [r.x - 4, r.x + r.w]) { ctx.fillStyle = rgb(edgeC, edgeA); ctx.fillRect(x, -40, 4, s.H + 80); }
  if (!s.hush) for (let y = -60 + fx.dash; y < s.H; y += 60) for (const x of [r.x + 3, r.x + r.w - 7]) { // cat's eyes
    ctx.fillStyle = rgb(edgeC, Math.min(1, edgeA + 0.3)); ctx.fillRect(x, y, 4, 7); }

  const myProg = s.race ? progressOf(s, me) : s.dist + s.bonus;
  const atProg = (P) => me.y - (P - myProg) * T.PX_PER_M;
  // your best, painted on the road
  if (!s.race && s.best > 0) {
    const y = atProg(s.best);
    if (y > -10 && y < s.H + 10) {
      ctx.fillStyle = 'rgba(255,200,60,.18)'; ctx.fillRect(r.x, y - 8, r.w, 16);
      ctx.fillStyle = '#ffc83c'; ctx.fillRect(r.x, y - 2, r.w, 4);
    }
  }
  if (s.race) {
    const y = atProg(T.RACE_M);
    if (y > -20 && y < s.H + 20) {
      const sq = r.lane / 3;
      for (let i = 0; i * sq < r.w; i++) for (let j = 0; j < 2; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#f2efe6' : '#07080c'; ctx.fillRect(r.x + i * sq, y - sq + j * sq, sq, sq);
      }
    }
    for (const sl of s.slicks) drawSlick(sl.x, atProg(sl.P), sl.owner);
  }

  const M = mood();
  if (M && M.tint) { // the asphalt answers: a wash of the mood's colour, pulsing, rolling up the road from your car
    const a = M.k * M.pulse * (0.65 + 0.35 * Math.sin(s.t * 7)), ry = me.y - (M.age * 1400);
    ctx.fillStyle = M.tint; ctx.globalAlpha = a; ctx.fillRect(r.x, -40, r.w, s.H + 80);
    if (M.age < 0.8) { ctx.globalAlpha = Math.min(0.6, a * 2.2); ctx.fillRect(r.x, ry - 30, r.w, 60); }
    ctx.globalAlpha = 1;
  }
  SC.coins(ctx, s);
  for (const p of s.pickups) if (p.kind !== 'coin') drawPickup(p);
  for (const c of s.cars) drawCar(c);
  for (const sh of s.shells) { ctx.fillStyle = C.danger; ctx.beginPath(); ctx.arc(sh.x, sh.y, 5, 0, 7); ctx.fill(); ctx.strokeStyle = C.reflector; ctx.lineWidth = 1.5; ctx.stroke(); }
  for (const m of s.missiles) { ctx.fillStyle = C.you; ctx.fillRect(m.x - 2, m.y - 8, 4, 12); }

  for (const v of s.rivals) drawRacer(v, C.rival);
  if (s.ghost && s.ghost.x !== null) { ctx.save(); ctx.globalAlpha = s.race ? 0.85 : 0.32; drawRacer(s.ghost, s.race ? C.rival : C.you); ctx.restore(); }
  SC.glare(ctx, s);
  SC.gantry(ctx, s);
  SC.payoff(ctx, s, fx);
  drawRacer(me, s.dead ? '#24344f' : C.you, true);

  for (const p of fx.parts) { ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 3)); ctx.fillStyle = p.color; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
  ctx.globalAlpha = 1;
  for (const g of fx.rings) {
    ctx.strokeStyle = g.color; ctx.globalAlpha = Math.max(0, 1 - g.t / 0.5); ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(g.x, g.y, 10 + g.t * 160 * g.size, 0, 7); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (!s.race) SC.speedFX(ctx, s, fx);
  ctx.restore();
  SC.shock(ctx, s, fx);

  // mood over everything: a cold wash when it's easing off, a red pulse at the edges when it's baiting you
  if (heat > 0.02) {
    const g = ctx.createRadialGradient(s.W / 2, s.H / 2, Math.min(s.W, s.H) * 0.55, s.W / 2, s.H / 2, Math.max(s.W, s.H) * 0.75); // danger stays at the rim, never over the lanes
    g.addColorStop(0, 'rgba(232,36,47,0)'); g.addColorStop(1, `rgba(232,36,47,${(heat * (0.18 + 0.14 * beat) + rage * 0.22).toFixed(3)})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, s.W, s.H);
  }
  if (s.rage && s.rage.phase === 'windup') { const k = 0.5 + 0.5 * Math.sin(s.t * 20); ctx.fillStyle = `rgba(232,36,47,${(0.35 + 0.5 * k).toFixed(3)})`; ctx.fillRect(0, 0, s.W, 10); ctx.fillRect(0, s.H - 10, s.W, 10); } // the windup strobes the frame, not the road
  if (fx.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${(fx.flash * 0.6).toFixed(3)})`; ctx.fillRect(0, 0, s.W, s.H); }
}

function rr(x, y, w, h, rad) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, rad); else ctx.rect(x, y, w, h); }
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a.toFixed(3)})`; }
function wheels(l, t, w, h) {
  ctx.fillStyle = '#0b0c10';
  const ww = w * 0.16, wh = h * 0.2;
  for (const y of [t + h * 0.1, t + h * 0.7]) { rr(l - ww * 0.45, y, ww, wh, 2); ctx.fill(); rr(l + w - ww * 0.55, y, ww, wh, 2); ctx.fill(); }
}
function sheen(l, t, w, h) {
  const g = ctx.createLinearGradient(l, 0, l + w, 0);
  g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(0.35, 'rgba(255,255,255,.26)'); g.addColorStop(0.5, 'rgba(255,255,255,.05)'); g.addColorStop(1, 'rgba(0,0,0,.32)');
  ctx.fillStyle = g; rr(l, t, w, h, w * 0.24); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1.5; rr(l, t, w, h, w * 0.24); ctx.stroke();
}

function drawCar(c) {
  // body language: how a car sits tells you what it's about to do
  const lean = bodyLean(c);
  if (lean && !c.flung) { ctx.save(); ctx.translate(c.x + c.w / 2, c.y + c.h / 2); ctx.rotate(lean); ctx.translate(-(c.x + c.w / 2), -(c.y + c.h / 2)); drawCar1(c); ctx.restore(); return; }
  drawCar1(c);
}
function bodyLean(c) {
  if (c.kind === 'yellow' && c.blink > 0) return Math.sin(s.t * 34) * 0.07 + (c.dir || 0) * 0.05; // fidgets toward where it's going (a feint fidgets the same)
  if (c.persona === 'timid') return Math.sin(s.t * 5 + c.phase) * 0.05; // a nervous wobble
  if (c.juke) return c.juke.d * 0.12; // the hop
  if (c.kind === 'hunter' && !c.special) return Math.max(-0.15, Math.min(0.15, (s.me.x - (c.x + c.w / 2)) / 400)); // nose pointed at you
  return 0;
}
function drawCar1(c) {
  const M = mood();
  if (M && M.wiggle && !c.flung) { // laughing: the cars bob
    ctx.save(); ctx.translate(0, Math.sin(s.t * 22 + c.phase) * 3 * M.k); drawCar0(c); ctx.restore(); return;
  }
  drawCar0(c);
}
function drawCar0(c) {
  if (c.flung) {
    ctx.save(); ctx.translate(c.x + c.w / 2, c.y + c.h / 2); ctx.rotate(c.rot); ctx.translate(-(c.x + c.w / 2), -(c.y + c.h / 2));
    body(c); ctx.restore(); return;
  }
  if (c.special && SC.special(ctx, s, c)) return;
  if (c.kind === 'tank') return drawTank(c);
  if (c.kind === 'lorry') { ctx.save(); ctx.translate(c.x + c.w / 2, c.y + c.h / 2); ctx.rotate(c.spin || 0); ctx.translate(-(c.x + c.w / 2), -(c.y + c.h / 2)); SC.lorry(ctx, s, c); ctx.restore(); return; }
  if (c.kind === 'amber') return drawAmber(c);
  if (c.kind === 'black') {
    // lights off: barely there until it's close, or caught in your headlights
    const near = Math.max(0, Math.min(1, (c.y + c.h - s.H * 0.3) / (s.H * 0.35)));
    const lit = Math.abs(c.x + c.w / 2 - s.me.x) < s.r.lane * 0.9 && c.y < s.me.y ? 0.5 : 0;
    ctx.save(); ctx.globalAlpha = Math.max(0.07, near, lit); body(c);
    ctx.strokeStyle = 'rgba(160,170,190,.5)'; ctx.lineWidth = 1.5; rr(c.x, c.y, c.w, c.h, c.w * 0.22); ctx.stroke();
    ctx.restore(); return;
  }
  if (c.kind === 'hunter' && s.heat > 0.05) { // it glows when the road is baiting you
    const g = ctx.createRadialGradient(c.x + c.w / 2, c.y + c.h / 2, 2, c.x + c.w / 2, c.y + c.h / 2, c.h * (0.9 + s.heat));
    g.addColorStop(0, `rgba(232,36,47,${(s.heat * (0.3 + 0.3 * fx.beat)).toFixed(3)})`); g.addColorStop(1, 'rgba(232,36,47,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x + c.w / 2, c.y + c.h / 2, c.h * (0.9 + s.heat), 0, 7); ctx.fill();
  }
  // headlights down the road toward you; the fast car throws a longer beam (its speed, shown ahead of it)
  const L = c.kind === 'white' ? 1.9 : 1;
  const g = ctx.createRadialGradient(c.x + c.w / 2, c.y + c.h, 2, c.x + c.w / 2, c.y + c.h * (1 + 0.6 * L), c.h * 1.1 * L);
  g.addColorStop(0, c.rage ? 'rgba(255,80,80,.45)' : 'rgba(255,244,200,.38)'); g.addColorStop(1, 'rgba(255,244,200,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x + c.w / 2, c.y + c.h * (1 + 0.6 * L), c.h * 1.1 * L, 0, 7); ctx.fill();
  body(c);
  if (c.kind === 'white') { ctx.fillStyle = 'rgba(10,14,22,.4)'; ctx.fillRect(c.x + c.w * 0.44, c.y + 2, c.w * 0.12, c.h - 4); }
  if (c.kind === 'hunter') roofSign(c.x + c.w / 2, c.y + c.h * 0.42, c.w * 0.3);
  face(c);
  if (c.kind === 'yellow' && c.blink > 0 && Math.floor(c.blink * 8) % 2 === 0) { // its blinker, on the side it's about to move to
    const sx = c.dir < 0 ? c.x - 3 : c.x + c.w - 4;
    ctx.fillStyle = '#ffb000'; ctx.fillRect(sx, c.y + 2, 7, 6); ctx.fillRect(sx, c.y + c.h - 8, 7, 6);
  }
}
// Temper (idea/temper): headlights are the car's face. Angry: slanted, narrowed, hot, flashing high beams and
// honk lines. Calm: round soft lights and slow hazards, the polite kind of driver.
function face(c) {
  if (s.hush || s.bigWarn) { // a hush: every car stares at you; a warning: every car's hazards at once
    const y = c.y + c.h - 6, dx = Math.max(-2.5, Math.min(2.5, (s.me.x - (c.x + c.w / 2)) / 40));
    if (s.bigWarn && Math.floor(s.t * 6) % 2 === 0) { ctx.fillStyle = 'rgba(255,176,0,.95)'; ctx.fillRect(c.x - 2, c.y + 2, 5, 5); ctx.fillRect(c.x + c.w - 3, c.y + 2, 5, 5); ctx.fillRect(c.x - 2, c.y + c.h - 8, 5, 5); ctx.fillRect(c.x + c.w - 3, c.y + c.h - 8, 5, 5); }
    if (s.hush) { for (const sx of [-0.25, 0.25]) { const ex = c.x + c.w / 2 + sx * c.w; ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(ex, y, 4.2, 0, 7); ctx.fill(); ctx.fillStyle = '#07080c'; ctx.beginPath(); ctx.arc(ex + dx, y + 1.5, 2, 0, 7); ctx.fill(); } return; }
  }
  if (s.words && s.words.greeting && s.t < 3 && Math.floor(s.t * 3) % 2 === 0) { // a wave hello: every car's hazards at once
    ctx.fillStyle = 'rgba(255,176,0,.95)'; ctx.fillRect(c.x - 2, c.y + 2, 5, 5); ctx.fillRect(c.x + c.w - 3, c.y + 2, 5, 5); ctx.fillRect(c.x - 2, c.y + c.h - 8, 5, 5); ctx.fillRect(c.x + c.w - 3, c.y + c.h - 8, 5, 5);
  }
  const M = mood();
  if (M && M.hazards && Math.floor(s.t * (M.hazards === 'fast' ? 9 : 2.5) + (M.hazards === 'fast' ? c.phase : 0)) % 2 === 0) {
    ctx.fillStyle = 'rgba(255,176,0,.95)'; ctx.fillRect(c.x - 2, c.y + 2, 5, 5); ctx.fillRect(c.x + c.w - 3, c.y + 2, 5, 5); ctx.fillRect(c.x - 2, c.y + c.h - 8, 5, 5); ctx.fillRect(c.x + c.w - 3, c.y + c.h - 8, 5, 5);
  }
  const t = c.temper ?? 0.5, ang = Math.max(0, (t - 0.5) * 2), calm = Math.max(0, (0.5 - t) * 2);
  const y = c.y + c.h - 5, lw = c.w * 0.32, cx = c.x + c.w / 2;
  if (M && M.pop && M.age < 0.5) { // a gasp: every headlight flares white
    const g = ctx.createRadialGradient(cx, y, 2, cx, y + c.h, c.h * 2.2);
    g.addColorStop(0, `rgba(255,255,255,${(0.9 * (1 - M.age * 2)).toFixed(2)})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, y + c.h, c.h * 2.2, 0, 7); ctx.fill();
  }
  if (M && M.lidded) { // smug: lights narrowed to slits
    ctx.fillStyle = '#fff6d8'; ctx.fillRect(cx - c.w * 0.42, y - 1, lw, 1.6 + 2 * (1 - M.k)); ctx.fillRect(cx + c.w * 0.42 - lw, y - 1, lw, 1.6 + 2 * (1 - M.k));
    return;
  }
  ctx.save(); if (M && M.dim) ctx.globalAlpha = 1 - M.dim * M.k;
  faceLights(c, t, ang, calm, y, lw, cx, M);
  ctx.restore();
}
function faceLights(c, t, ang, calm, y, lw, cx, M) {
  const flash = M && M.beams && Math.floor(s.t * 10 + c.phase) % 3 === 0; // irritated: everyone flashes you
  if (ang > 0.15 || c.honk > 0 || flash) { // high beams flicker when it's mad or honking
    const on = flash || (c.honk > 0 ? Math.floor(c.honk * 14) % 2 === 0 : Math.sin(s.t * 9 + c.phase) > 1 - ang * 0.5);
    if (on) {
      const g = ctx.createRadialGradient(cx, y, 2, cx, y + c.h * 1.2, c.h * 1.6);
      g.addColorStop(0, 'rgba(255,250,225,.55)'); g.addColorStop(1, 'rgba(255,250,225,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, y + c.h * 1.2, c.h * 1.6, 0, 7); ctx.fill();
    }
  }
  ctx.fillStyle = ang > 0.3 ? `rgb(255,${Math.round(246 - 120 * ang)},${Math.round(216 - 170 * ang)})` : '#fff6d8';
  for (const side of [-1, 1]) {
    const x0 = cx + side * c.w * 0.42, x1 = cx + side * (c.w * 0.42 - lw);
    if (calm > 0.3) { ctx.beginPath(); ctx.arc((x0 + x1) / 2, y, 3.2, 0, 7); ctx.fill(); continue; }
    // the inner end dips: a frown; more anger, more slant and a narrower eye
    const slant = 1 + ang * 6, hgt = 5 - ang * 2;
    ctx.beginPath(); ctx.moveTo(x0, y - hgt / 2 - slant * 0.3); ctx.lineTo(x1, y - hgt / 2 + slant); ctx.lineTo(x1, y + hgt / 2 + slant); ctx.lineTo(x0, y + hgt / 2); ctx.closePath(); ctx.fill();
  }
  if (calm > 0.3 && Math.floor(s.t * 1.6 + c.phase) % 2 === 0) { // hazards
    ctx.fillStyle = 'rgba(255,176,0,.85)';
    ctx.fillRect(c.x - 1, c.y + 3, 4, 4); ctx.fillRect(c.x + c.w - 3, c.y + 3, 4, 4);
  }
  if (c.honk > 0) { // honk: little lines thrown off the bumper
    ctx.strokeStyle = `rgba(255,240,200,${(c.honk / 0.7).toFixed(2)})`; ctx.lineWidth = 3;
    const k = 1 - c.honk / 0.7;
    for (const a of [-0.9, -0.3, 0.3, 0.9]) {
      const r0 = c.w * (0.35 + k * 0.7), r1 = r0 + 10;
      ctx.beginPath(); ctx.moveTo(cx + Math.sin(a) * r0, y + Math.cos(a) * r0); ctx.lineTo(cx + Math.sin(a) * r1, y + Math.cos(a) * r1); ctx.stroke();
    }
  }
}
// Silhouettes: each behaviour has its own outline, always inside its hitbox (the box is the truth).
const SHAPE = { slate: 0.22, white: 0.5, teal: 0.5, yellow: 0.06, hunter: 0.12, amber: 0.22, black: 0.22, rage: 0.1 };
function roofSign(x, y, R) { // The Sign, small: the road's own cars wear it
  ctx.fillStyle = C.danger; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
  ctx.strokeStyle = C.reflector; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = C.reflector; ctx.beginPath(); ctx.moveTo(x - R * 0.62, y - R * 0.16); ctx.lineTo(x + R * 0.35, y - R * 0.16);
  ctx.quadraticCurveTo(x + R * 0.6, y - R * 0.2, x + R * 0.7, y - R * 0.55); ctx.lineTo(x + R * 0.78, y - R * 0.1); ctx.quadraticCurveTo(x + R * 0.6, y + R * 0.2, x + R * 0.35, y + R * 0.2); ctx.lineTo(x - R * 0.62, y + R * 0.2); ctx.closePath(); ctx.fill();
}
function body(c) {
  wheels(c.x, c.y, c.w, c.h);
  let col = KINDS[c.kind].color;
  if (c.rage) col = Math.floor(s.t * 8) % 2 ? C.danger : C.dangerDeep;
  const rad = c.w * (c.rage ? SHAPE.rage : SHAPE[c.kind] ?? 0.22);
  ctx.fillStyle = col; rr(c.x, c.y, c.w, c.h, rad); ctx.fill(); sheen2(c.x, c.y, c.w, c.h, rad);
  if (c.kind === 'hunter' && !c.rage) { ctx.strokeStyle = C.danger; ctx.lineWidth = 2; rr(c.x, c.y, c.w, c.h, rad); ctx.stroke(); } // the road's agent: a red rim
  if (c.rage) { ctx.fillStyle = C.reflector; rr(c.x + c.w * 0.1, c.y + c.h * 0.4, c.w * 0.8, c.h * 0.18, 2); ctx.fill(); return; } // a moving no-entry sign
  if (c.kind === 'yellow') { // a van: one long roof, ribs
    ctx.fillStyle = 'rgba(10,14,22,.85)'; rr(c.x + c.w * 0.12, c.y + c.h * 0.72, c.w * 0.76, c.h * 0.14, 3); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.18)'; for (const k of [0.2, 0.36, 0.52]) ctx.fillRect(c.x + c.w * 0.15, c.y + c.h * k, c.w * 0.7, 2); return;
  }
  if (c.kind === 'teal') { // a bubble: one big round windscreen
    ctx.fillStyle = 'rgba(10,14,22,.85)'; ctx.beginPath(); ctx.ellipse(c.x + c.w / 2, c.y + c.h * 0.64, c.w * 0.34, c.h * 0.14, 0, 0, 7); ctx.fill(); return;
  }
  ctx.fillStyle = 'rgba(10,14,22,.85)'; rr(c.x + c.w * 0.14, c.y + c.h * 0.6, c.w * 0.72, c.h * 0.2, 4); ctx.fill();
  ctx.fillStyle = 'rgba(10,14,22,.6)'; rr(c.x + c.w * 0.18, c.y + c.h * 0.14, c.w * 0.64, c.h * 0.14, 4); ctx.fill();
}
function sheen2(l, t, w, h, rad) {
  const g = ctx.createLinearGradient(l, 0, l + w, 0);
  g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(0.35, 'rgba(255,255,255,.22)'); g.addColorStop(0.5, 'rgba(255,255,255,.05)'); g.addColorStop(1, 'rgba(0,0,0,.32)');
  ctx.fillStyle = g; rr(l, t, w, h, rad); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1.5; rr(l, t, w, h, rad); ctx.stroke();
}
function drawAmber(c) {
  const p = c.plan, tell = p && p.tell && !p.done;
  ctx.save();
  if (tell && p.what === 'brake') { const k = Math.min(1, (s.t - c.tellT) / 0.3); ctx.translate(0, c.y + c.h); ctx.scale(1, 1 - 0.08 * k); ctx.translate(0, -(c.y + c.h)); } // the nose dips before it brakes
  if (tell && p.what === 'drift') { // it leans and its front wheels turn the way it's about to go
    const k = Math.min(1, (s.t - c.tellT) / 0.5) * p.dir;
    ctx.translate(c.x + c.w / 2, c.y + c.h / 2); ctx.rotate(-k * 0.13); ctx.translate(-(c.x + c.w / 2), -(c.y + c.h / 2));
  }
  wheels(c.x, c.y, c.w, c.h);
  ctx.fillStyle = KINDS.amber.color; rr(c.x, c.y, c.w, c.h, c.w * 0.22); ctx.fill(); sheen(c.x, c.y, c.w, c.h);
  ctx.fillStyle = 'rgba(10,14,22,.8)'; rr(c.x + c.w * 0.14, c.y + c.h * 0.62, c.w * 0.72, c.h * 0.16, 4); ctx.fill();
  if (tell && p.what === 'drift') {
    const k = Math.min(1, (s.t - c.tellT) / 0.5) * p.dir;
    ctx.fillStyle = '#0b0c10';
    for (const sx of [-1, 1]) { ctx.save(); ctx.translate(c.x + c.w / 2 + sx * c.w * 0.5, c.y + c.h * 0.22); ctx.rotate(k * 0.5); ctx.fillRect(-3, -7, 6, 14); ctx.restore(); }
  }
  // tail lights face you: dim, flickering just before it brakes, flaring when it does
  const flick = tell && p.what === 'brake' && Math.floor(s.t * 12) % 2 === 0, hot = c.braking || flick;
  ctx.fillStyle = `rgba(255,${hot ? 70 : 160},50,${hot ? 1 : 0.5})`;
  ctx.fillRect(c.x + c.w * 0.08, c.y + c.h - 5, c.w * 0.22, 4); ctx.fillRect(c.x + c.w * 0.7, c.y + c.h - 5, c.w * 0.22, 4);
  if (c.signal && s.t - c.signalT < 1 && Math.floor(s.t * 8) % 2 === 0) { // its blinker as it gets out of the way
    const sx = c.signal < 0 ? c.x - 3 : c.x + c.w - 4;
    ctx.fillStyle = '#ffb000'; ctx.fillRect(sx, c.y + 2, 7, 6); ctx.fillRect(sx, c.y + c.h - 8, 7, 6);
  }
  if (c.braking) {
    const g = ctx.createRadialGradient(c.x + c.w / 2, c.y + c.h, 2, c.x + c.w / 2, c.y + c.h, c.w);
    g.addColorStop(0, 'rgba(255,70,50,.35)'); g.addColorStop(1, 'rgba(255,70,50,0)');
    ctx.fillStyle = g; ctx.fillRect(c.x - c.w / 2, c.y + c.h - c.w, c.w * 2, c.w * 2);
  }
  ctx.restore();
}
function drawTank(c) {
  const cx = c.x + c.w / 2, oy = c.y + c.h * 0.55;
  ctx.fillStyle = '#2a2e22';
  rr(c.x - c.w * 0.04, c.y, c.w * 0.24, c.h, 4); ctx.fill(); rr(c.x + c.w * 0.8, c.y, c.w * 0.24, c.h, 4); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  for (let y = c.y + ((s.t * 120) % 10); y < c.y + c.h; y += 10) { ctx.fillRect(c.x - c.w * 0.04, y, c.w * 0.24, 3); ctx.fillRect(c.x + c.w * 0.8, y, c.w * 0.24, 3); }
  ctx.fillStyle = KINDS.tank.color; rr(c.x + c.w * 0.14, c.y + c.h * 0.06, c.w * 0.72, c.h * 0.88, 6); ctx.fill();
  ctx.save(); ctx.translate(cx, oy); ctx.rotate(Math.atan2(s.me.y - oy, s.me.x - cx));
  ctx.fillStyle = '#3e4722'; ctx.fillRect(0, -c.w * 0.06, c.w * 0.62, c.w * 0.12); ctx.restore();
  ctx.fillStyle = '#56632f'; ctx.beginPath(); ctx.arc(cx, oy, c.w * 0.24, 0, 7); ctx.fill();
  if (c.fireT < 0.35 && c.y > 0) { ctx.fillStyle = 'rgba(255,90,60,.9)'; ctx.beginPath(); ctx.arc(cx, oy, c.w * 0.08, 0, 7); ctx.fill(); }
}
function drawPickup(p) {
  const R = p.rad * (1 + Math.sin(s.t * 7) * 0.06);
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R * 2.6);
  g.addColorStop(0, 'rgba(255,200,60,.5)'); g.addColorStop(1, 'rgba(255,200,60,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, R * 2.6, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(Math.sin(s.t * 3) * 0.15);
  ctx.fillStyle = C.gift; rr(-R, -R, R * 2, R * 2, R * 0.3); ctx.fill();
  ctx.strokeStyle = C.reflector; ctx.lineWidth = 2; rr(-R, -R, R * 2, R * 2, R * 0.3); ctx.stroke();
  ctx.fillStyle = '#15171c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(R * 1.6)}px Overpass, system-ui, sans-serif`; ctx.fillText('?', 0, R * 0.08);
  ctx.restore();
}
function drawSlick(x, y, owner) {
  if (y < -30 || y > s.H + 30) return;
  ctx.fillStyle = owner === 'me' ? 'rgba(61,139,255,.3)' : 'rgba(255,138,42,.3)';
  ctx.beginPath(); ctx.ellipse(x, y, s.r.lane * 0.55, s.r.lane * 0.3, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = owner === 'me' ? C.you : C.rival; ctx.lineWidth = 1.5; ctx.stroke();
}
function boost(x, y, w, h, power, tint) {
  const tl = h * (1.2 + power * 1.6), tg = ctx.createLinearGradient(0, y, 0, y + tl);
  tg.addColorStop(0, hexA(tint, 0.35)); tg.addColorStop(1, hexA(tint, 0));
  ctx.fillStyle = tg; ctx.fillRect(x - w * 0.36, y, w * 0.72, tl);
  for (const sx of [-0.22, 0.22]) {
    const fx0 = x + sx * w, L = h * (0.35 + power * 0.55) * (0.8 + Math.random() * 0.4), fw = w * 0.17;
    const g = ctx.createLinearGradient(0, y, 0, y + L);
    g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.3, hexA(tint, 0.9)); g.addColorStop(1, hexA(tint, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(fx0 - fw, y); ctx.lineTo(fx0, y + L); ctx.lineTo(fx0 + fw, y); ctx.closePath(); ctx.fill();
  }
}
function drawRacer(v, color, mine) {
  const w = v.w ?? s.me.w, h = v.h ?? s.me.h, t = -h / 2, l = -w / 2;
  ctx.save(); ctx.translate(v.x + (mine && fx.shudder > 0 ? (Math.random() - 0.5) * 4 : 0), v.y); ctx.rotate((v.spin || 0) + (v.tilt || 0));
  if (v.inv > 0 && !(v.stall > 0) && Math.floor(v.inv * 12) % 2) ctx.globalAlpha = 0.45;
  const timed = v.dozer > 0 ? ['dozer', v.dozer / T.DOZER_S] : v.rockets > 0 ? ['rockets', v.rockets / T.ROCKETS_S] : null;
  if (timed) { // a timed power-up colours your beam, and the beam's length is the time left
    const [k, frac] = timed, len = 30 + frac * s.H * 0.5, spread = w * (0.9 + frac * 1.4);
    const lg = ctx.createLinearGradient(0, t, 0, t - len);
    lg.addColorStop(0, hexA(POWERUPS[k].color, 0.55)); lg.addColorStop(1, hexA(POWERUPS[k].color, 0));
    ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(-w * 0.4, t); ctx.lineTo(-spread, t - len); ctx.lineTo(spread, t - len); ctx.lineTo(w * 0.4, t); ctx.closePath(); ctx.fill();
  } else if (!s.dead || !mine) {
    const g = ctx.createRadialGradient(0, t, 2, 0, t - h * 0.8, h * 1.3);
    g.addColorStop(0, 'rgba(255,214,120,.32)'); g.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, t - h * 0.8, h * 1.3, 0, 7); ctx.fill();
  }
  if (!(mine && s.dead) && !(v.stall > 0)) boost(0, t + h, w, h, Math.min(1.6, 0.5 + (mine ? fx.kick : 0) + Math.max(0, s.speed - 300) / 600), mine ? '#4aa8ff' : color);
  wheels(l, t, w, h);
  ctx.fillStyle = color; rr(l, t, w, h, w * 0.24); ctx.fill(); sheen(l, t, w, h);
  ctx.fillStyle = '#0b0c10'; ctx.fillRect(l - w * 0.06, t + h - 3, w * 1.12, 3);
  ctx.fillStyle = 'rgba(10,14,22,.85)'; rr(l + w * 0.14, t + h * 0.2, w * 0.72, h * 0.2, 4); ctx.fill();
  ctx.fillStyle = 'rgba(10,14,22,.6)'; rr(l + w * 0.18, t + h * 0.7, w * 0.64, h * 0.12, 4); ctx.fill();
  ctx.fillStyle = '#fff6d8'; ctx.fillRect(l + w * 0.08, t + 2, w * 0.22, 4); ctx.fillRect(l + w * 0.7, t + 2, w * 0.22, 4);
  if (v.dozer > 0) { ctx.fillStyle = POWERUPS.dozer.color; rr(-w * 0.8, t - 9, w * 1.6, 7, 2); ctx.fill(); }
  if (v.rockets > 0) { ctx.fillStyle = color; ctx.fillRect(-w * 0.7, -h * 0.25, w * 0.2, h * 0.5); ctx.fillRect(w * 0.5, -h * 0.25, w * 0.2, h * 0.5); }
  if (v.shield) { ctx.strokeStyle = 'rgba(200,236,255,.85)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, w * 0.95, h * 0.72, 0, 0, 7); ctx.stroke(); }
  if (v.stall > 0) { ctx.fillStyle = `rgba(255,140,40,${(0.5 + Math.random() * 0.4).toFixed(2)})`; ctx.beginPath(); ctx.arc(0, t + h * 0.3, w * 0.35, 0, 7); ctx.fill(); }
  ctx.restore();
}
