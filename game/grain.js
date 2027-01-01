
export const GRAIN = {
  STEP: 0.1, AHEAD: 24, // the plan: 2.4 s ahead in tenths
  EVERY: 0.1, // replan this often (seconds)
  MOVE_S: 0.45, // seconds the line takes to cross one lane (gentle)
  WEAVE_S: 0.25,
  NEED: 12, // tenths of clear road the line wants ahead in its lane before it weaves
  HOLD: 1.2, // it stays in a lane at least this long
  PROBE_AFTER: 3.5, // seconds without a step, while you're on it, before an attention check
  ON: 0.5, // you're on the line within this many lanes of it
  LAT: 2.2, // seconds you have to follow a step (a slow thumb, late)
  STAY: 1, // or sat on it this long in the last 3 s and still near it (a slow thumb catching up after a step)
  SING: 0.5, // the bell sings the line's next lane this long before the line moves there (the ear's head start)
  OPEN: 8, // the first seconds: anyone near the line gets the benefit of the doubt (nobody's been tested yet)
  LOST_S: 3, // seconds off the line before the trust goes
  DODGE: 99, // lanes a second, the fastest a car changes lane for you (capping it at 4-7 reads less like a teleport but halves followers' survival)
  WARN: 0.8, // a car this many seconds from hitting a trusted player changes lane (or brakes) as a last resort
  CH2_M: 2000, CH2_LOOK: 1.2, // seconds past the swerve the new lane must stay clear
  RAGE_V: 0.9,
  passive: false, // tests: watch and log, but change nothing in the run (to replay logged runs exactly)
};

export function grainTick(s, dt) {
  if (s.race || s.sleep) return; // asleep, nothing to follow
  const r = s.r, me = s.me, laneX = (i) => r.x + r.lane * (i + 0.5);
  const g = (s.grain ??= { lane: Math.round((me.x - r.x) / r.lane - 0.5), x: me.x, next: 0, since: 0, pts: [], hold: GRAIN.HOLD, tests: [], log: { tests: 0, passes: 0, probes: 0, onT: 0, trustT: 0, saves: 0 }, trusted: false, offT: 0, fails: 0, onFor: 0 });
  // the lorry: for someone on the line, the line heads for the edge where the lorry will leave its gap
  if (s.bigWarn && !s.bigDone && g.lorrySide === undefined) g.lorrySide = !GRAIN.passive && (g.trusted || g.trying) ? (g.x < r.x + r.w / 2 ? -1 : 1) : 0;
  if (s.bigDone && !s.cars.some((c) => c.kind === 'lorry' && !c.passed)) g.lorrySide = undefined;
  if (g.pend && s.t >= g.pend.at) { const { to, weave } = g.pend; g.pend = null; if (pathClear(s, g.lane, to, weave)) step(s, g, to, weave); else g.next = s.t; } // the bell sang it first (idea/lazy-line: unless the road changed since; then think again)
  const rage = rageGap(s);
  if (rage !== null) { if (g.lane !== rage) { g.pend = null; step(s, g, rage, 'rage'); } } // idea/lazy-line: in a rage the line dashes for the next wall's gap
  else if (s.t >= g.next && !g.pend) { g.next = s.t + GRAIN.EVERY; if (g.lorrySide) toEdge(s, g); else choose(s, g); }
  // the line moves gently toward its lane (in a rage, as fast as a thumb can follow)
  const tx = laneX(g.lane), v = (g.weave === 'rage' ? (r.w / s.cross) * GRAIN.RAGE_V : r.lane / (g.weave === 'fast' ? GRAIN.WEAVE_S : GRAIN.MOVE_S)) * dt;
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
  const done = g.tests.filter((t) => t.done && !t.void).slice(-3);
  if (!g.trusted && done.length >= 3 && done.every((t) => t.pass)) {
    g.trusted = true; s.events.push({ type: 'grainTrust', on: true });
  }
  if (g.trusted && (g.fails >= 2 || g.offT > GRAIN.LOST_S)) { g.trusted = false; s.events.push({ type: 'grainTrust', on: false }); }
  g.tests = g.tests.filter((t) => !t.done || s.t - t.at < 30);
  if (g.trusted) g.log.trustT += dt;
  // even just trying: sat on the line a moment ago and still near it, or one step followed in the last few seconds, earns the swerves too
  if (on && g.onFor > GRAIN.STAY) g.stayAt = s.t;
  const trying = !g.trusted && !s.dead && ((s.t < GRAIN.OPEN && d < 2) || (d < 1.5 && s.t - (g.stayAt ?? -9) < 3) || (on && done.length > 0 && done[done.length - 1].pass && s.t - done[done.length - 1].at < 6));
  g.trying = trying;
  if ((g.trusted || trying) && !GRAIN.passive) protect(s, g, dt);
}

// is every lane from `from` to `to` still clear long enough for the line (and a thumb following it) to cross?
function pathClear(s, from, to, weave) {
  if (from === to) return true;
  const live = clearAhead(s), per = (weave ? GRAIN.WEAVE_S : GRAIN.MOVE_S) / GRAIN.STEP, n = Math.abs(to - from), d = Math.sign(to - from);
  for (let m = 1; m <= n; m++) if (live[from + d * m] < Math.ceil(m * per) + 3) return false;
  return true;
}

// in a rage attack: the gap of the nearest wall that hasn't reached your front bumper yet, or null
function rageGap(s) {
  if (GRAIN.passive || !s.rage || s.rage.phase !== 'attack') return null;
  const top = s.me.y - s.me.h / 2, bot = s.me.y + s.me.h / 2; let best = null, by = -1e9;
  for (const c of s.cars) {
    if (!c.rage || c.gap === undefined || c.flung) continue;
    if (c.y < bot + 4 && c.y + c.h > top - 4) return s.grain.lane; // a wall is beside you: hold the gap you're in
    if (c.y + c.h < top && c.y + c.h > by) { by = c.y + c.h; best = c.gap; }
  }
  return best;
}

// where the line goes: every second or two it steps to a neighbouring lane that's clear for a while, picked by its
// own whim, not by where good driving would go (so a strong player who isn't watching it rarely matches it). Every
// step while you're on the line is a little attention check.
function choose(s, g) {
  const { r } = s, L = r.lanes, cur = g.lane, since = s.t - g.since;
  const live = clearAhead(s), lo = s.closed || 0, hi = L - 1 - lo;
  if (since > 0.25) { const to = escape(s, g, live, lo, hi); if (to !== null) return; } // a car is coming down the line: it weaves into a real gap
  if (since < g.hold) return;
  const opts = [];
  for (const d of [-1, 1, -2, 2]) { const j = cur + d; if (j >= lo && j <= hi && live[j] >= 9 && (Math.abs(d) < 2 || live[cur + Math.sign(d)] >= 6)) opts.push(j); } // a two-lane step never cuts across a car beside you
  if (!opts.length) { g.hold = since + 0.3; return; }
  const h = hash(s.t * 7.3 + cur), near = opts.filter((j) => Math.abs(j - cur) === 1);
  const to = near.length && h < 0.8 ? near[Math.floor(hash(h * 91) * near.length)] : opts[Math.floor(h * opts.length)];
  g.pend = { to, at: s.t + GRAIN.SING }; // the bell announces it a beat before the line moves
}
// the line weaves: to the lane, near enough to reach in time, that stays clear longest (each lane crossed on the way
// must be clear while it passes). No test: good driving would go there too. The bell still sings it first, for as
// long as there's time to.
function escape(s, g, live, lo, hi) {
  if (live[g.lane] >= GRAIN.NEED) return null;
  const cur = g.lane; let best = null, bv = live[cur] + 2;
  for (let j = lo; j <= hi; j++) {
    if (j === cur) continue;
    const n = Math.abs(j - cur); let ok = true;
    for (let m = 1; m <= n; m++) if (live[cur + Math.sign(j - cur) * m] < Math.ceil(m * GRAIN.WEAVE_S / GRAIN.STEP) + 3) ok = false;
    const v = live[j] - n * 2;
    if (ok && v > bv) { bv = v; best = j; }
  }
  if (best === null) return null;
  g.pend = { to: best, at: s.t + Math.min(GRAIN.SING, Math.max(0, (live[cur] - 8) * GRAIN.STEP)), weave: 'fast' };
  return best;
}
function step(s, g, to, weave = false) {
  if (g.weave = weave) { for (const q of g.tests) if (!q.done) { q.done = true; q.void = true; } g.lane = to; g.since = s.t; g.hold = GRAIN.HOLD; return; } // a weave voids the check in flight
  if (g.onFor > 0.4) { g.tests.push({ at: s.t, to, probe: true, held: 0, done: false }); g.log.probes++; }
  g.lane = to; g.since = s.t; g.hold = GRAIN.HOLD + hash(s.t * 3.1) * 1.3;
}
// lorry coming: one lane at a time toward the edge lane on its side (no tests: you're busy)
function toEdge(s, g) {
  const L = s.r.lanes, lo = s.closed || 0, hi = L - 1 - lo, goal = g.lorrySide < 0 ? lo : hi;
  if (g.lane === goal || s.t - g.since < 0.5) return;
  if (!pathClear(s, g.lane, g.lane + Math.sign(goal - g.lane), 'fast')) return; // idea/lazy-line: not across a car beside you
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

// a trusted player (or one trying), as a last resort when the line couldn't weave clear: a car about to hit you
// signals and changes lane into real free space (never onto another car), or, with nowhere to go, eases off. It should
// read as ordinary traffic, so the thumb gets the credit.
function protect(s, g, dt) {
  const { r } = s, me = s.me, top = me.y - me.h / 2, bot = me.y + me.h / 2;
  const vx = g.px === undefined ? 0 : Math.abs(me.x - g.px) / dt; g.px = me.x;
  const margin = me.w * 0.25 + Math.min(r.lane, vx * 0.12); // more room if you're moving sideways
  const strict = s.dist + s.bonus > GRAIN.CH2_M; // chapter 2: only real gaps save you
  for (const c of s.cars) {
    if (c.flung || c.kind === 'lorry' || c.special) continue; // the lorry leaves its gap on the line's side instead
    const vy = s.speed + c.own, ins = c.inset ?? c.w * 0.12, cx = c.targetX ?? c.x;
    const hits = (x) => x + c.w - ins > me.x - me.w / 2 - margin && x + ins < me.x + me.w / 2 + margin;
    if (!hits(cx) && !hits(c.x)) continue;
    const gapY = top - (c.y + c.h);
    if (c.y > bot || gapY > Math.max(60, vy) * GRAIN.WARN) continue;
    const tLeft = Math.max(0.05, gapY / Math.max(60, vy));
    if (c.targetX !== null && c.targetX !== undefined && !hits(c.targetX) && c.dodgeV) { c.dodgeV = Math.min(r.lane * GRAIN.DODGE, Math.max(c.dodgeV, Math.abs(c.targetX - c.x) / tLeft * 1.2)); continue; } // already on its way clear
    // a lane it can take that clears you and sits on no other car
    let goal = null;
    for (const d of [1, -1, 2, -2]) {
      const lane = Math.round((c.x + c.w / 2 - r.x) / r.lane - 0.5) + d, x = r.x + r.lane * (lane + 0.5) - c.w / 2;
      const lineTo = g.pend ? g.pend.to : g.lane;
      if (lane < (s.closed || 0) || lane > r.lanes - 1 - (s.closed || 0) || hits(x) || lane === lineTo || lane === g.lane) continue; // never into where the line (and your thumb) is going
      const free = !s.cars.some((k) => k !== c && !k.flung && Math.min(k.x, k.targetX ?? k.x) < Math.max(x, c.x) + c.w + 4 && Math.max(k.x, k.targetX ?? k.x) + k.w > Math.min(x, c.x) - 4 && meets(s, c, k, tLeft + GRAIN.CH2_LOOK));
      if (free && (goal === null || Math.abs(x - c.x) < Math.abs(goal - c.x))) goal = x;
    }
    if (goal !== null && Math.abs(goal - c.x) / tLeft > r.lane * GRAIN.DODGE) goal = null;
    if (strict && goal === null) { if (!c.denied) { c.denied = true; g.log.denied = (g.log.denied || 0) + 1; } continue; } // chapter 2: boxed in, it can't help you
    if (!c.saved) { c.saved = true; g.log.saves++; s.events.push({ type: 'grainSave', x: c.x + c.w / 2 }); }
    if (goal !== null) { c.targetX = goal; c.baseX = goal; c.lane = Math.round((goal + c.w / 2 - r.x) / r.lane - 0.5); c.signal = Math.sign(goal - c.x); c.signalT = s.t; c.swerve = c.signal; c.dodgeV = Math.min(r.lane * GRAIN.DODGE, Math.max(r.lane * 2.5, Math.abs(goal - c.x) / tLeft * 1.2)); }
    else if (!['amber', 'tank'].includes(c.kind)) c.own = Math.min(c.own, 35); // nowhere to go: it eases off, though never below the lines' speed (that would read as reversing; sim clamps it too)
  }
  for (const c of s.cars) if (c.dodgeV && c.targetX !== null && !c.flung) { const d = c.targetX - c.x, v = c.dodgeV * dt; if (Math.abs(d) <= v) { c.x = c.targetX; c.targetX = null; c.dodgeV = 0; } else c.x += Math.sign(d) * v; c.baseX = c.targetX ?? c.x; }
}

function meets(s, c, k, T) {
  const dv = k.own - c.own, gap = (k.y + k.h / 2) - (c.y + c.h / 2), near = (c.h + k.h) / 2 * 1.15;
  for (let t = 0; t <= T; t += 0.1) if (Math.abs(gap + dv * t) < near) return true; // both scroll at the road's speed; only their own speeds differ
  return false;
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
  return { onShare: Math.round(L.onT / t * 100) / 100, tests: L.tests, passes: L.passes, probes: L.probes, trustShare: Math.round(L.trustT / t * 100) / 100, saves: L.saves, denied: L.denied || 0 };
}
