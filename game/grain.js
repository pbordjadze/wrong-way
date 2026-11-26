// The safe grain (idea/safe-grain). Paul: "What if there's very subtle signs in there. Like there's a specific grain
// I can just follow and will make sure I stay alive if I do so". Then, after trying it: "It's too easy to see, and it
// doesn't keep you safe enough--more effort to find, but more protection if you can see it--like even just trying to
// follow it should mean cars swerve out of your way at the last second." And: "It's a riddle! Hard to spot but super
// fun once you have it. I picture a little kid, or an elderly person who isn't as good at games smugly just way better
// at this than a true bona fide gamer".
//
// So it takes noticing, not reflexes:
//  - THE LINE drifts gently down the most open stretch of road and changes lane rarely and slowly (a slow thumb keeps
//    up). Now and then, when you seem to be on it, it makes a small unnecessary step sideways: the attention check.
//  - DETECTION: each time the line steps while you're on it, did you step with it within a generous second and a half?
//    Three running, and you're trusted (a good driver who isn't watching it matches about one step in three).
//  - PROTECTION: while you're trusted, a car about to hit you swerves out of the way at the last second, and no car
//    changes lane into the line. Lose the line for a few seconds, or miss two steps running, and the trust goes.
//  - THE SONG (audio.js, the bell): Paul, later: "maybe the music like guides you completely so the grandma can also
//    win by noticing something in the music". The same line, a second door: a quiet bell in the arrangement rings the
//    chord's root while you're on the line, a higher note when the line is to your right, a lower one when it's to
//    your left, and the music opens up a little while you're on it. Phones are mono, so pitch, not panning.
//  - THE LOOK (scenery.js grainTrail) is a few specks of ordinary-looking dust; what gives them away is that they stay
//    put on the road while the rest of the dust boils.
// Logged anonymously in the run summary: share of the run on the line, steps tested and passed, share trusted, saves.

export const GRAIN = {
  STEP: 0.1, AHEAD: 24, // the plan: 2.4 s ahead in tenths
  EVERY: 0.1, // replan this often (seconds)
  MOVE_S: 0.45, // seconds the line takes to cross one lane (gentle)
  HOLD: 1.2, // it stays in a lane at least this long
  PROBE_AFTER: 3.5, // seconds without a step, while you're on it, before an attention check
  ON: 0.5, // you're on the line within this many lanes of it
  LAT: 2.2, // seconds you have to follow a step (a slow thumb, late)
  STAY: 1, // or sat on it this long in the last 3 s and still near it (a slow thumb catching up after a step)
  SING: 0.5, // the bell sings the line's next lane this long before the line moves there (the ear's head start)
  OPEN: 8, // the first seconds: anyone near the line gets the benefit of the doubt (nobody's been tested yet)
  LOST_S: 3, // seconds off the line before the trust goes
  WARN: 0.38, // a car this many seconds from hitting a trusted player swerves
  passive: false, // tests: watch and log, but change nothing in the run (to replay logged runs exactly)
};

export function grainTick(s, dt) {
  if (s.race || s.sleep) return; // asleep, nothing to follow
  const r = s.r, me = s.me, laneX = (i) => r.x + r.lane * (i + 0.5);
  const g = (s.grain ??= { lane: Math.round((me.x - r.x) / r.lane - 0.5), x: me.x, next: 0, since: 0, pts: [], hold: GRAIN.HOLD, tests: [], log: { tests: 0, passes: 0, probes: 0, onT: 0, trustT: 0, saves: 0 }, trusted: false, offT: 0, fails: 0, onFor: 0 });
  // the lorry: for someone on the line, the line heads for the edge where the lorry will leave its gap
  if (s.bigWarn && !s.bigDone && g.lorrySide === undefined) g.lorrySide = !GRAIN.passive && (g.trusted || g.trying) ? (g.x < r.x + r.w / 2 ? -1 : 1) : 0;
  if (s.bigDone && !s.cars.some((c) => c.kind === 'lorry' && !c.passed)) g.lorrySide = undefined;
  if (g.pend && s.t >= g.pend.at) { const to = g.pend.to; g.pend = null; step(s, g, to); } // the bell sang it first
  if (s.t >= g.next && !g.pend) { g.next = s.t + GRAIN.EVERY; if (g.lorrySide) toEdge(s, g); else choose(s, g); }
  // the line moves gently toward its lane
  const tx = laneX(g.lane), v = (r.lane / GRAIN.MOVE_S) * dt;
  g.x += Math.max(-v, Math.min(v, tx - g.x));
  g.pts = trail(s, g);
  // are you on it?
  const d = Math.abs(me.x - g.x) / r.lane, on = !s.dead && d < GRAIN.ON;
  g.onFor = on ? g.onFor + dt : 0;
  if (on) g.log.onT += dt;
  g.offT = d > 1 ? g.offT + dt : 0;
  // the steps it made while you were on it: did you follow?
  for (const t of g.tests) {
    if (t.done) continue;
    const near = Math.abs(me.x - laneX(t.to)) / r.lane < GRAIN.ON;
    t.held = near ? t.held + dt : 0;
    if (t.held >= 0.25) { t.done = true; t.pass = true; }
    else if (s.t - t.at > GRAIN.LAT) { t.done = true; t.pass = false; }
    if (t.done) { g.log.tests++; if (t.pass) { g.log.passes++; g.fails = 0; } else g.fails++; }
  }
  const done = g.tests.filter((t) => t.done).slice(-3);
  if (!g.trusted && done.length >= 3 && done.every((t) => t.pass)) {
    g.trusted = true; s.events.push({ type: 'grainTrust', on: true });
  }
  if (g.trusted && (g.fails >= 2 || g.offT > GRAIN.LOST_S)) { g.trusted = false; s.events.push({ type: 'grainTrust', on: false }); }
  g.tests = g.tests.filter((t) => !t.done || s.t - t.at < 30);
  if (g.trusted) g.log.trustT += dt;
  // even just trying: sat on the line a moment ago and still near it, or one step followed in the last few seconds, earns the swerves too
  if (on && g.onFor > GRAIN.STAY) g.stayAt = s.t;
  const trying = !g.trusted && !s.dead && ((s.t < GRAIN.OPEN && d < 1) || (d < 1.5 && s.t - (g.stayAt ?? -9) < 3) || (on && done.length > 0 && done[done.length - 1].pass && s.t - done[done.length - 1].at < 6));
  g.trying = trying;
  if ((g.trusted || trying) && !GRAIN.passive) protect(s, g, dt);
}

// where the line goes: every second or two it steps to a neighbouring lane that's clear for a while, picked by its
// own whim, not by where good driving would go (so a strong player who isn't watching it rarely matches it). Every
// step while you're on the line is a little attention check.
function choose(s, g) {
  const { r } = s, L = r.lanes, cur = g.lane, since = s.t - g.since;
  const live = clearAhead(s), lo = s.closed || 0, hi = L - 1 - lo;
  if (since < g.hold) return;
  const opts = [];
  for (const d of [-1, 1, -2, 2]) { const j = cur + d; if (j >= lo && j <= hi && live[j] >= 9) opts.push(j); }
  if (!opts.length) { g.hold = since + 0.3; return; }
  const h = hash(s.t * 7.3 + cur), near = opts.filter((j) => Math.abs(j - cur) === 1);
  const to = near.length && h < 0.8 ? near[Math.floor(hash(h * 91) * near.length)] : opts[Math.floor(h * opts.length)];
  g.pend = { to, at: s.t + GRAIN.SING }; // the bell announces it a beat before the line moves
}
function step(s, g, to) {
  if (g.onFor > 0.4) { g.tests.push({ at: s.t, to, probe: true, held: 0, done: false }); g.log.probes++; }
  g.lane = to; g.since = s.t; g.hold = GRAIN.HOLD + hash(s.t * 3.1) * 1.3;
}
// lorry coming: one lane at a time toward the edge lane on its side (no tests: you're busy)
function toEdge(s, g) {
  const L = s.r.lanes, lo = s.closed || 0, hi = L - 1 - lo, goal = g.lorrySide < 0 ? lo : hi;
  if (g.lane === goal || s.t - g.since < 0.5) return;
  g.lane += Math.sign(goal - g.lane); g.since = s.t; g.hold = GRAIN.HOLD;
}
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// for each lane: how many tenths from now until a car (going straight) covers your line there
function clearAhead(s) {
  const { r } = s, me = s.me, L = r.lanes, top = me.y - me.h / 2, bot = me.y + me.h / 2;
  const out = [];
  for (let i = 0; i < L; i++) {
    const x = r.x + r.lane * (i + 0.5), lo = x - me.w * 0.7, hi = x + me.w * 0.7;
    let k = GRAIN.AHEAD;
    if (i < (s.closed || 0) || i >= L - (s.closed || 0)) k = 0;
    for (const c of s.cars) {
      if (c.flung) continue;
      const tl = c.targetX ?? c.x; if (Math.max(c.x, tl) + c.w < lo || Math.min(c.x, tl) > hi) continue;
      const vy = s.speed + c.own;
      if (c.y > bot) continue;
      if (c.y + c.h > top) { k = 0; break; }
      if (vy <= 0) continue;
      k = Math.min(k, Math.floor((top - (c.y + c.h)) / vy / GRAIN.STEP));
    }
    out.push(k);
  }
  return out;
}

// the trail ahead, for the look: where the line will be at each tenth
function trail(s, g) {
  const { r } = s, tx = r.x + r.lane * (g.lane + 0.5), v = r.lane / GRAIN.MOVE_S * GRAIN.STEP, pts = [];
  let x = g.x;
  for (let k = 0; k <= GRAIN.AHEAD; k++) { pts.push({ x, t: s.t + k * GRAIN.STEP }); x += Math.max(-v, Math.min(v, tx - x)); }
  return pts;
}

// a trusted player (or one trying): any car about to hit you darts aside at the last second, to whichever side of you
// it can fully clear, fast enough to make it; the lorry slides past instead of into you
function protect(s, g, dt) {
  const { r } = s, me = s.me, top = me.y - me.h / 2, bot = me.y + me.h / 2;
  const vx = g.px === undefined ? 0 : Math.abs(me.x - g.px) / dt; g.px = me.x;
  const margin = me.w * 0.3 + Math.min(r.lane, vx * 0.12); // more room if you're moving sideways
  for (const c of s.cars) {
    if (c.flung || c.kind === 'lorry') continue; // the lorry leaves its gap on the line's side instead
    const vy = s.speed + c.own, ins = c.inset ?? c.w * 0.12;
    const overlapX = c.x + c.w - ins > me.x - me.w / 2 - margin && c.x + ins < me.x + me.w / 2 + margin;
    if (!overlapX) continue;
    const gapY = top - (c.y + c.h); // pixels until its front reaches you
    if (c.y > bot || gapY > vy * GRAIN.WARN) continue;
    const toL = me.x - me.w / 2 - margin - c.w + ins, toR = me.x + me.w / 2 + margin - ins; // its x if it ends fully left / right of you
    const okL = toL >= r.x, okR = toR + c.w <= r.x + r.w;
    const goal = okL && okR ? (Math.abs(toL - c.x) < Math.abs(toR - c.x) ? toL : toR) : okL ? toL : toR;
    if (!c.swerve) { c.swerve = Math.sign(goal - c.x) || 1; c.targetX = null; c.honk = 0.7; g.log.saves++; s.events.push({ type: 'grainSave', x: c.x + c.w / 2 }); }
    const tLeft = Math.max(0.04, gapY / Math.max(60, vy)), need = Math.abs(goal - c.x) / tLeft;
    const v = Math.max(r.lane * 9, need * 1.15) * dt;
    c.x += Math.max(-v, Math.min(v, goal - c.x)); c.baseX = c.x;
    if (c.kind === 'lorry') { c.skidTo = c.x; c.targetX = null; c.skid = true; }
  }
}

// Would car c, moved sideways to x, sit on the line when it reaches you? (Asked before any car changes lane; only
// for a trusted player, so the road's kindness is part of the reward.)
export function inGrain(s, c, x) {
  const g = s.grain; if (GRAIN.passive || !g || !g.trusted || c.flung) return false;
  const me = s.me, half = me.w * 0.7;
  const was = c.x < g.x + half && c.x + c.w > g.x - half; if (was) return false;
  const tx = s.r.x + s.r.lane * (g.lane + 0.5);
  return (x < g.x + half && x + c.w > g.x - half) || (x < tx + half && x + c.w > tx - half);
}

// what the bell sings: how many lanes the line is from you (where it's going next, half a second before it
// moves, so the ear gets a head start), and whether you're on it
export function grainGuide(s) {
  const g = s && s.grain; if (!g || s.race || s.dead || s.sleep) return null;
  const r = s.r, d = (r.x + r.lane * ((g.pend ? g.pend.to : g.lane) + 0.5) - s.me.x) / r.lane;
  return { d: Math.max(-2, Math.min(2, Math.round(d))), on: Math.abs(s.me.x - g.x) / r.lane < GRAIN.ON };
}

export function grainSummary(s) {
  const g = s.grain; if (!g) return null; const L = g.log, t = Math.max(1, s.t);
  return { onShare: Math.round(L.onT / t * 100) / 100, tests: L.tests, passes: L.passes, probes: L.probes, trustShare: Math.round(L.trustT / t * 100) / 100, saves: L.saves };
}
