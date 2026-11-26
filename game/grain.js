// The safe grain (idea/safe-grain). Paul: "What if there's very subtle signs in there. Like there's a specific grain
// I can just follow and will make sure I stay alive if I do so, but obviously the road can tell I'm doing that".
//
// Rules side (pure: reads the run, writes s.grain and s.grainLog, never touches traffic, so replays and races are
// unaffected). A few times a second it plans the next 2.4 s: where the cars on screen will be (they drive straight,
// so their lines are known), which lanes stay clear, and the line through them a thumb can actually steer. The
// planner starts from where the grain already is, not from you, so the line is a path on the road you can join.
// The look draws that line as a trail of film grain, a little brighter and steadier than the rest.
//
// The road can tell: following the grain closely for a while (FOLLOW below) makes the road notice. The grain goes
// out for a spell and the road gets angrier, as if it caught you reading its mind.
//
// Logged (anonymous, in the run summary): how much of the run you spent on the grain, and how often the road caught
// you, so we can tell when someone has found it.

export const GRAIN = {
  STEP: 0.1, // seconds between planned points
  AHEAD: 24, // points planned (2.4 s)
  EVERY: 0.05, // replan this often (seconds)
  ON: 0.32, // you're "on" the grain within this many lanes of it
  FOLLOW: 6, // seconds on it (out of the last 8) before the road notices
  DARK: 7, // seconds the grain goes out when the road notices
  ANGER: 0.25, // how much angrier it gets
};

const span = (c) => [c.x, c.x + c.w];

export function grainTick(s, dt) {
  if (s.race) return;
  const g = (s.grain ??= { pts: [], x: s.me.x, next: 0, on: [], dark: 0, caught: 0, onT: 0 });
  g.dark = Math.max(0, g.dark - dt);
  if (s.t >= g.next) { g.next = s.t + GRAIN.EVERY; plan(s, g); }
  // the grain's own position now: it slides along its plan at the speed a thumb can steer
  const want = g.pts.length ? g.pts[Math.min(1, g.pts.length - 1)].x : s.me.x, max = (s.r.w / s.cross) * dt;
  g.x += Math.max(-max, Math.min(max, want - g.x));
  // are you on it?
  const on = !s.dead && Math.abs(s.me.x - g.x) < s.r.lane * GRAIN.ON;
  if (on && g.dark <= 0) g.onT += dt;
  g.on.push(on && g.dark <= 0 ? 1 : 0); if (g.on.length > 8 / dt) g.on.shift();
  const held = g.on.reduce((a, b) => a + b, 0) * dt;
  if (held > GRAIN.FOLLOW && g.dark <= 0) { // caught
    g.dark = GRAIN.DARK; g.caught++; g.on.length = 0;
    if (s.rage && s.rage.phase === 'calm') s.rage.anger += GRAIN.ANGER;
    s.events.push({ type: 'grainCaught', n: g.caught });
  }
}

// Plan: lanes x time. A cell is clear if no car's body (with your half-width either side) covers that lane's centre
// while it passes your line during that step. You can shift one lane per step at most (less on a slow thumb).
function plan(s, g) {
  const { r } = s, me = s.me, L = r.lanes, D = GRAIN.STEP, K = GRAIN.AHEAD;
  const reach = Math.max(1, Math.floor((r.w / s.cross) * D / r.lane)); // a thumb at full speed (rages need it)
  const top = me.y - me.h / 2, bot = me.y + me.h / 2, laneX = (i) => r.x + r.lane * (i + 0.5);
  const cars = s.cars.filter((c) => !c.flung);
  const clear = [];
  for (let k = 0; k <= K; k++) {
    const row = [];
    for (let i = 0; i < L; i++) {
      const x = laneX(i), lo = x - me.w * 0.62, hi = x + me.w * 0.62;
      let ok = i >= (s.closed || 0) && i < L - (s.closed || 0);
      for (const c of cars) {
        if (!ok) break;
        const [cl, cr] = span(c), tl = c.targetX ?? c.x, sl = Math.min(cl, tl), sr = Math.max(cr, tl + c.w); // a car changing lane counts on both
        if (sr < lo || sl > hi) continue;
        const vy = s.speed + c.own, y0 = c.y + vy * k * D, y1 = c.y + vy * (k + 1) * D; // its top, at the start and end of the step
        const a = Math.min(y0, y1) - 6, b = Math.max(y0, y1) + c.h + 6; // a few pixels of air
        if (b > top && a < bot) ok = false;
      }
      row.push(ok);
    }
    clear.push(row);
  }
  // backwards: how many steps you can survive from each cell
  const live = clear.map((row) => row.map(() => 0)), nxt = clear.map((row) => row.map(() => -1));
  for (let i = 0; i < L; i++) live[K][i] = clear[K][i] ? 1 : 0;
  for (let k = K - 1; k >= 0; k--) for (let i = 0; i < L; i++) {
    if (!clear[k][i]) continue;
    let best = -1, bj = -1;
    for (let j = Math.max(0, i - reach); j <= Math.min(L - 1, i + reach); j++) {
      let path = true; // every lane you cross, and the one you land in, clear now and next step
      for (let m = Math.min(i, j); m <= Math.max(i, j); m++) if (!clear[k][m] || !clear[k + 1][m]) path = false;
      if (!path) continue;
      const v = live[k + 1][j] * 4 - (j !== i ? 1 : 0) - Math.abs(j - (L - 1) / 2) * 0.05; // survive longest, move least, lean central
      if (live[k + 1][j] && v > best) { best = v; bj = j; }
    }
    live[k][i] = bj < 0 ? 1 : live[k + 1][bj] + 1; nxt[k][i] = bj;
  }
  // start from the lane the grain is in (or the best one it can reach this step)
  const gi = Math.max(0, Math.min(L - 1, Math.round((g.x - r.x) / r.lane - 0.5)));
  let i = gi, bestV = -1;
  for (let j = Math.max(0, gi - reach); j <= Math.min(L - 1, gi + reach); j++) { let ok = true; for (let m = Math.min(gi, j); m <= Math.max(gi, j); m++) if (!clear[0][m]) ok = false; const v = ok ? live[0][j] * 4 - (j !== gi ? 1 : 0) : -1; if (v > bestV) { bestV = v; i = j; } }
  const pts = [];
  for (let k = 0; k <= K && i >= 0; k++) { pts.push({ x: laneX(i), t: s.t + k * D, k }); i = nxt[k] ? nxt[k][i] : -1; }
  g.pts = pts;
}

// Would car c, moved sideways to x, sit on the grain's line when it reaches you? (The sim asks before any car changes
// lane, so the line the grain shows stays true: the road keeps its own promise, it just never says so.)
export function inGrain(s, c, x) {
  const g = s.grain; if (!g || !g.pts.length || g.dark > 0 || c.flung) return false;
  const me = s.me, vy = s.speed + c.own; if (vy <= 0) return false;
  const k = Math.round((me.y - me.h / 2 - (c.y + c.h)) / vy / GRAIN.STEP); // the step it reaches your line
  if (k < 0 || k >= g.pts.length) return false;
  const gx = g.pts[k].x, half = me.w * 0.62;
  const was = c.x < gx + half && c.x + c.w > gx - half; if (was) return false; // already there: it was in the plan
  return x < gx + half && x + c.w > gx - half;
}

// for the run log
export function grainSummary(s) {
  const g = s.grain; if (!g) return null;
  return { onShare: s.t ? Math.round(g.onT / s.t * 100) / 100 : 0, caught: g.caught };
}
