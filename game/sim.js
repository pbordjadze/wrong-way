// The rules of the road. No DOM and no clock of its own: main.js (and the bot harness in test/) call
// step() with a fixed dt. Traffic draws only from seeded generators, so two phones given the same seed
// see the same road; nothing a player does feeds back into those generators.
import { T, KINDS, POWERUP_POOL } from './config.js';
import { MOODS } from './road-language.js';
import { grainTick, grainSummary, inGrain } from './grain.js';


export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRoad(W) {
  const w = Math.min(W - 16, 1100);
  const lanes = Math.max(6, Math.round(w / T.LANE_PX));
  return { x: (W - w) / 2, w, lanes, lane: w / lanes };
}

function racer(id, s, x) {
  const w = s.r.lane * T.PLAYER_W, h = w * 1.8;
  return { id, x, y: 0, w, h, lost: 0, stall: 0, inv: 0, shield: false, dozer: 0, rockets: 0, fireT: 0,
    oilN: 0, oilT: 0, chain: 0, lastHit: -99, calm: false, streak: 0, lastNm: -99, hits: 0, tilt: 0, spin: 0,
    finished: null, prevProg: 0 };
}

// mode: 'endless' | 'cpu' | 'online'. dial and rageWon come from the player's profile (Endless only).
export function newRun({ mode, W, seed, road = null, startSpeed = null, sectionSeed = null, dial = 1, cross = T.CROSS, rageWon = 0, best = 0, skill = 'good', side = 0, known = null }) {
  const race = mode !== 'endless';
  const r = makeRoad(W);
  const s = {
    mode, race, W, H: T.H, r, cross, rageWon, best,
    dial: race ? 1 : clamp(dial, T.DIAL.min, T.DIAL.max),
    rng: seeded(seed), t: 0, dist: 0, speed: T.START_SPEED, rowAcc: T.ROW_GAP * 0.6, rowN: 0, nextOpen: null,
    cars: [], pickups: [], shells: [], missiles: [], slicks: [], events: [],
    met: new Set(['slate']), intro: null, pickupDue: false,
    nextPickupT: T.PICKUP_FIRST_S[race ? 'race' : 'endless'], nextBossM: null,
    bonus: 0, closeN: 0, bestStreak: 0, passedBest: false, dead: false, cause: null, over: false, winner: null,
    mood: 0, heat: 0, calm: 0, style: 0.3, mySide: null, // style (idea/temper): 0 driving defensively .. 1 driving aggressively
    read: { prevX: null, vel: 0, revRate: 0, tension: 0, panic: 0, tensionSum: 0, n: 0, lastDir: 0 },
    rage: race ? null : { anger: 0, phase: 'calm', lastEnd: 0, n: 0, attacks: 0, kind: null, fx: 0 },
    me: null, rivals: [], ghost: null, sectionSeed, secK: -1,
    known: known ? new Set(known) : null, // the moves this phone has met (null: no lessons, as in tests and races)
  };
  // two-way road (idea/temper): a yellow line down the middle; your side is left or right, nothing says which
  // Paul: "I think I had more fun without the yellow line": one road again, every lane oncoming. The gamble that was the
  // wrong side is now the hot lanes: two lanes marked with red chevrons, moving every 300 m; close calls there pay double.
  if (!race) s.hot = { k: -1, lo: 0 };
  // the road's words this run (idea/road-speaks, game/road-language.js); {} in races and on main
  s.words = race || !road ? {} : road;
  s.closed = Math.min(Math.floor((r.lanes - 3) / 2), Math.round((s.words.squeeze || 0) * 2)); // coned-off lanes each side
  if (!race && startSpeed) s.speed = clamp(startSpeed, T.START_SPEED, 700);
  s.me = racer('me', s, r.x + r.w * (race ? (side ? 0.65 : 0.35) : 0.5));
  if (mode === 'cpu') {
    const v = racer('cpu', s, r.x + r.w * 0.65);
    v.bot = { skill, aim: v.x, next: 0 };
    s.rivals.push(v);
  }
  placeRacers(s);
  for (const v of [s.me, ...s.rivals]) if (race) v.y = v.yTarget;
  return s;
}

const emit = (s, type, data = {}) => s.events.push({ type, ...data });
const prog = (s, v) => s.dist - v.lost;
export const progressOf = prog;

function placeRacers(s) {
  // Paul: "I sometimes wonder if I missed details because my thumb": your car sits above the thumb now, the bottom quarter left to it
  if (!s.race) { s.me.y = s.H * 0.74; return; }
  const all = [s.me, ...s.rivals];
  const ghostLost = s.ghost ? s.dist - s.ghost.prog : Infinity;
  const min = Math.min(...all.map((v) => v.lost), ghostLost);
  for (const v of all) v.yTarget = raceY(s, v.lost, min);
  if (s.ghost) s.ghost.yTarget = raceY(s, ghostLost, min);
}
function raceY(s, lost, min) { return s.H * 0.76 + Math.min(s.H * 0.13, (lost - min) * 1.6); }

// ---- Traffic ----
function unlockAt(s, kind) {
  const at = (s.race ? T.RACE_AT : T.ENDLESS_AT)[kind];
  return at === undefined ? Infinity : s.race ? at : at / s.dial / (1 + (s.words?.threats || 0) * 3); // an angry road brings its worst sooner
}
function grow(s, kind) { return clamp((s.dist - unlockAt(s, kind)) / T.GROW_M[s.race ? 'race' : 'endless'], 0, 1); }

function makeCar(s, kind, lane) {
  const { r } = s, tank = kind === 'tank';
  const w = tank ? r.lane * 1.7 : r.lane * T.CAR_W, h = tank ? w * 1.25 : w * T.CAR_LEN;
  const cx = r.x + r.lane * (lane + (tank ? 1 : 0.5));
  const cr = seeded(Math.floor(s.rng() * 2 ** 32));
  const c = { id: s.carN = (s.carN || 0) + 1, kind, lane, w, h, x: cx - w / 2, baseX: cx - w / 2, y: -h - cr() * 30, own: T.ONCOMING * (0.8 + cr() * 0.4),
    tOff: (cr() - 0.5) * 0.5, temper: s.style, honk: 0,
    g: kind === 'rage' ? 0 : grow(s, kind), phase: cr() * Math.PI * 2, r: cr, blink: 0, moves: 0, targetX: null, near: {} };
  // body language (Paul: "tinier, much simpler, car personality... car body language, both IRL and in rocket league"):
  // a few drivers per road; how they sit and wobble tells you what they'll do (PERSONAS in road-language.js)
  // just-fun: no personas, a car does what it looks like
  if (false && ['slate', 'white', 'amber'].includes(kind) && !s.race) { const x = cr(); c.persona = x < 0.45 ? 'calm' : x < 0.65 ? 'timid' : x < 0.85 ? 'bold' : 'jumpy'; }
  if (c.persona === 'bold') c.own *= 1.15;
  if (kind === 'white') { c.own = T.ONCOMING * (2.4 + c.g * 1.2); c.y -= 260; }
  if (kind === 'tank') { c.own = -s.speed * 0.45; c.fireT = 1; }
  if (kind === 'amber') {
    c.cruise = 0.5 + cr() * 0.15; c.own = -s.speed * c.cruise; c.y = -h - 10;
    const roll = s.race ? cr() : (cr(), 1); // just-fun: slow ones just cruise, no brake-checks or drifts
    if (roll < 0.45) c.plan = { what: 'brake', atY: s.H * (0.2 + cr() * 0.2) };
    else if (roll < 0.8) c.plan = { what: 'drift', atY: s.H * (0.18 + cr() * 0.22), dir: lane === 0 ? 1 : lane === r.lanes - 1 ? -1 : cr() < 0.5 ? -1 : 1 };
  }
  return c;
}

function pickKind(s) {
  const open = Object.keys(s.race ? T.RACE_AT : T.ENDLESS_AT)
    .filter((k) => s.met.has(k) && !['tank', 'amber', 'black'].includes(k));
  const w = open.map((k, i) => (k === 'slate' ? 2.5 : 1.5 + (i === open.length - 1 ? 0.5 : 0)));
  let x = s.rng() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < open.length; i++) { x -= w[i]; if (x <= 0) return open[i]; }
  return open[0];
}

function spawnRow(s) {
  const { r } = s, L = r.lanes;
  s.rowN++;
  if (s.sleep) return sleepRow(s);
  if (s.rage && s.rage.phase !== 'calm') return; // the attack lays its own rows
  // a kind that has just unlocked arrives alone, so you meet it before it's mixed in
  for (const k of Object.keys(s.race ? T.RACE_AT : T.ENDLESS_AT)) {
    if (!s.met.has(k) && s.dist >= unlockAt(s, k)) { s.met.add(k); s.intro = k; break; }
  }
  if (s.intro) {
    const k = s.intro; s.intro = null;
    let ln = Math.floor(s.rng() * (k === 'tank' ? L - 1 : L));
    if (k === 'amber' && s.mySide) { const h = Math.floor(L / 2); ln = s.mySide === 'left' ? ln % h : h + (ln % (L - h)); } // cars going your way stay on your side
    const c = makeCar(s, k, ln);
    if (k === 'tank') { c.boss = true; s.nextBossM = s.dist + T.BOSS_EVERY_M[0] + s.rng() * (T.BOSS_EVERY_M[1] - T.BOSS_EVERY_M[0]); }
    s.cars.push(c);
    emit(s, 'newKind', { kind: k });
    return;
  }
  if (!s.race && s.nextBossM && s.dist >= s.nextBossM && !s.cars.some((c) => c.kind === 'tank')) {
    s.nextBossM = s.dist + T.BOSS_EVERY_M[0] + s.rng() * (T.BOSS_EVERY_M[1] - T.BOSS_EVERY_M[0]);
    const c = makeCar(s, 'tank', Math.floor(s.rng() * (L - 1))); c.boss = true; s.cars.push(c);
    emit(s, 'boss');
    return;
  }
  // Designed moment (idea/moments): every ~16 rows past 250 m, three full rows whose one gap swaps sides twice
  const swap = s.words.swap || 0; // the road's word for it (game/road-language.js)
  if (!s.race && !s.moment && s.forceSwap) { // only when the director asks now: rows are the minority
    s.forceSwap = false;
    const cl = s.closed || 0, a = s.rng() < 0.5 ? cl : L - 1 - cl, b = L - 1 - a;
    s.moment = { i: 0, gaps: [a, b, a] };
    emit(s, 'moment');
  }
  if (s.moment) {
    const g = s.moment.gaps[s.moment.i++];
    for (let i = s.closed || 0; i < L - (s.closed || 0); i++) if (i !== g) s.cars.push(makeCar(s, 'slate', i));
    if (s.moment.i >= s.moment.gaps.length) { s.moment = null; s.nextOpen = Math.floor(s.rng() * L); }
    return;
  }
  if (directorRow(s)) return;
  if (s.lesson && s.t < s.lesson.until && !s.trail) return; // a new tell's first time: the road around it stays empty
  if (s.nextOpen === null) s.nextOpen = Math.floor(s.rng() * L);
  let open = clamp(Math.min(L - 1, s.nextOpen), s.closed || 0, L - 1 - (s.closed || 0));
  s.nextOpen = Math.floor(s.rng() * L);
  if (s.trail) open = trailRow(s, open);
  const fill = Math.min((T.FILL_MIN + ((s.speed - T.START_SPEED) / (T.MAX_SPEED - T.START_SPEED)) * (T.FILL_MAX - T.FILL_MIN)) * s.dial, T.FILL_CAP);
  const easeIn = s.race ? 1 : Math.min(1, 0.35 + s.t / 4); // safe-grain branch: the first seconds of a run aren't a wall (bots and Paul died in the first 1-2 s)
  const skip = new Set([open]);
  for (let i = 0; i < (s.closed || 0); i++) { skip.add(i); skip.add(L - 1 - i); }
  if (s.narrow) for (let i = 0; i < s.narrow.max; i++) skip.add(s.narrow.side < 0 ? i : L - 1 - i); // the road is narrowing: nothing spawns behind the cones
  if (s.words.breathing && s.rng() < s.words.breathing) { const n = open + (open > L / 2 ? -1 : 1); if (n >= 0 && n < L) skip.add(n); } // room to breathe
  const busy = s.race ? 1 : 0.75 + 0.6 * s.style; // races: never from a player's driving, or two phones see different roads // aggressive driving: crazy traffic; defensive: a quiet road
  // Endless: now and then a slow amber car going your way, never more than two at once
  if (!s.race && !s.trail && s.met.has('amber') && s.rng() < 0.13 && s.cars.filter((c) => c.kind === 'amber' && c.y < s.me.y).length < 2) {
    const h = Math.floor(L / 2), side = (i) => !s.mySide || (s.mySide === 'left' ? i < h : i >= h); // only on your side: an amber among oncoming cars boxed Paul in
    const cand = [...Array(L).keys()].filter((i) => i !== open && side(i) && i >= (s.closed || 0) && i < L - (s.closed || 0));
    const i = cand[Math.floor(s.rng() * cand.length)];
    if (i !== undefined) { s.cars.push(makeCar(s, 'amber', i)); skip.add(i); }
  }
  const blackOK = !s.race && s.met.has('black');
  let placed = 0;
  const mine = (i) => s.mySide && (s.mySide === 'left' ? i < Math.floor(L / 2) : i >= Math.floor(L / 2));
  for (let i = 0; i < L; i++) {
    if (skip.has(i)) continue;
    if (mine(i) && s.trail) continue; // the gold path keeps your side clear
    if (mine(i)) { // your side: traffic going your way, slow, that you overtake; it lingers, so fewer of them
      if (s.rng() < Math.min(T.FILL_CAP, fill * busy) * (0.35 + 0.25 * Math.min(1, s.dist / 2000)) && !s.cars.some((c) => c.lane === i && c.y < c.h * 3)) {
        const c = makeCar(s, 'amber', i); c.cruise = 0.3 + c.r() * 0.45; // some crawl, some nearly keep up
        if (c.plan && c.plan.what === 'drift') { const h = Math.floor(L / 2), to = c.lane + c.plan.dir; if (to < 0 || to >= L || (to < h) !== (c.lane < h)) c.plan.dir = -c.plan.dir; }
        s.cars.push(c); placed++;
      }
      continue;
    }
    if (s.rng() < Math.min(T.FILL_CAP, fill * busy) * easeIn || (placed === 0 && i === L - 1)) {
      const k = blackOK && s.rng() < 0.12 ? 'black' : !s.race && s.met.has('amber') && s.rng() < 0.22 && !s.cars.some((c) => c.lane === i && c.kind === 'amber' && c.y < c.h * 4) ? 'amber' : pickKind(s); // both ways, mixed
      s.cars.push(makeCar(s, k, i)); placed++;
    }
  }
  if (s.pickupDue) {
    s.pickupDue = false;
    const pool = POWERUP_POOL[s.race ? 'race' : 'endless'];
    s.pickups.push({ kind: pool[Math.floor(s.rng() * pool.length)], x: r.x + r.lane * (open + 0.5), y: -r.lane, rad: r.lane * 0.3 });
  }
}

function behave(s, c, dt) {
  if (c.special) return special(s, c, dt);
  const { r } = s, me = s.me, ahead = c.y + c.h < me.y - me.h / 2 - 40;
  if (c.kind === 'amber') {
    if (c.parked && !c.pulled && c.y > s.H * 0.22) { // it waited at the kerb; now it pulls out into your lane
      c.signalT ??= s.t; const mine = clamp(Math.floor((me.x - r.x) / r.lane), 0, r.lanes - 1);
      c.signal = Math.sign(mine - c.lane) || 1;
      if (s.t - c.signalT > 0.8) { c.pulled = true; c.lane = mine; c.targetX = r.x + r.lane * (mine + 0.5) - c.w / 2; c.cruise = 0.2; }
    }
    if (c.cruiseTo !== undefined) { c.cruise += (c.cruiseTo - c.cruise) * Math.min(1, dt * 4); if (Math.abs(c.cruise - c.cruiseTo) < 0.01) c.cruiseTo = undefined; }
    c.own = -s.speed * c.cruise;
    const p = c.plan;
    if (p && !p.done) {
      const rel = s.speed * (1 - c.cruise);
      if (!p.tell && c.y >= p.atY - rel * 1.1 && c.y > -c.h / 2) { p.tell = true; c.tellT = s.t; } // ~1.1 s of tell first
      if (c.y >= p.atY) {
        p.done = true;
        // fair (Paul died to ambers 3 runs in 4): a brake eases in over half a second and is softer when you're right behind;
        // a drift never cuts into your lane just ahead of you
        const behind = Math.abs(me.x - (c.x + c.w / 2)) < r.lane * 0.8 && me.y - c.y < c.h * 4;
        if (p.what === 'brake') { c.cruiseTo = behind ? 0.32 : 0.15; c.braking = true; emit(s, 'brake', { x: c.x + c.w / 2 }); }
        else {
          const to = clamp(c.lane + p.dir, 0, r.lanes - 1), tx = r.x + r.lane * (to + 0.5) - c.w / 2;
          const cuts = Math.abs(me.x - (tx + c.w / 2)) < r.lane * 0.9 && me.y - c.y < c.h * 4;
          if (!cuts && !blocked(s, c, tx, 2.5)) { c.lane = to; c.targetX = tx; }
        }
      }
    }
    slide(c, r.lane * 1.8 * dt);
  } else if (c.kind === 'teal') {
    const nx = c.baseX + Math.sin(c.phase + s.t * (1.6 + c.g * 1.6)) * r.lane * (0.25 + c.g * 0.9);
    if (!blocked(s, c, nx)) c.x = nx; // it sways, but not into a neighbour
  } else if (c.kind === 'yellow') {
    const maxMoves = c.feint ? 9 : c.g > 0.6 ? 2 : 1;
    if (c.targetX === null && c.moves < maxMoves && ahead && c.y > s.H * (0.05 + c.moves * 0.22)) {
      if (c.blink === 0) {
        const step = c.g > 0.4 && c.r() < 0.5 ? 2 : 1;
        let dir = c.r() < 0.5 ? -1 : 1;
        if (c.feint) dir = Math.sign(me.x - (c.x + c.w / 2)) || 1; // the feint blinks toward you
        if (c.lane + dir * step < 0 || c.lane + dir * step >= r.lanes) dir = -dir;
        c.dir = dir; c.step = step; c.blink = 1e-4;
      }
      c.blink += dt;
      if (c.blink > 0.7 - c.g * 0.3 && blocked(s, c, r.x + r.lane * (c.lane + c.dir * c.step + 0.5) - c.w / 2, 2.5)) { c.blink = 0; c.moves++; } // lane taken: it stays
      else if (c.blink > 0.7 - c.g * 0.3 && c.feint) { // ...and then doesn't
        if (c.feint === 'away' && c.lane - c.dir >= 0 && c.lane - c.dir < r.lanes && !blocked(s, c, r.x + r.lane * (c.lane - c.dir + 0.5) - c.w / 2, 2.5)) { c.lane -= c.dir; c.targetX = r.x + r.lane * (c.lane + 0.5) - c.w / 2; }
        c.blink = 0; c.moves = 9; emit(s, 'feinted');
      }
      else if (c.blink > 0.7 - c.g * 0.3) { c.lane += c.dir * c.step; c.targetX = r.x + r.lane * (c.lane + 0.5) - c.w / 2; c.blink = 0; c.moves++; }
    }
    slide(c, r.lane * 2.6 * dt);
  } else if (c.kind === 'hunter') {
    if (ahead && c.y > -c.h) {
      // Endless: it steers at you. Races: at a lane it picks from the shared seed, so both phones agree.
      let tx = me.x;
      if (s.race) {
        if (!(c.huntT > 0)) { c.hunt = r.x + r.lane * (Math.floor(c.r() * r.lanes) + 0.5); c.huntT = 0.8; }
        c.huntT -= dt; tx = c.hunt;
      }
      const v = r.lane * (0.6 + c.g * 1.6) * dt;
      const hx = c.x + clamp(tx - c.w / 2 - c.x, -v, v);
      if (!blocked(s, c, hx)) c.x = hx;
    }
  } else if (c.kind === 'lorry') { // the set piece: a jack-knifed trailer skidding across the road
    if (!c.skid && c.y > s.H * 0.03) { c.skid = true; c.targetX = c.skidTo; emit(s, 'skid', { x: c.x + c.w / 2, dir: c.skidDir }); }
    if (c.skid) slide(c, r.lane * 2.4 * dt);
    c.spin = (c.spin || 0) * Math.exp(-dt * 2.5);
    c.own = T.ONCOMING * 0.3;
  } else if (c.kind === 'tank') {
    c.own = -s.speed * 0.45;
    c.fireT -= dt;
    if (c.fireT <= 0 && c.y > 0 && ahead) {
      c.fireT = 1.1 - c.g * 0.5;
      const ox = c.x + c.w / 2, oy = c.y + c.h * 0.55, shots = c.g > 0.7 ? 3 : 1, base = Math.atan2(me.y - oy, me.x - ox);
      for (let k = 0; k < shots; k++) {
        const a = base + (k - (shots - 1) / 2) * 0.22, sp = 300 + c.g * 120;
        s.shells.push({ x: ox + Math.cos(a) * c.w * 0.5, y: oy + Math.sin(a) * c.w * 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp });
      }
      emit(s, 'fire', { x: ox });
    }
  }
  if (c.persona === 'timid' && ahead && c.y > s.H * 0.25) { // a timid driver shies away from you as you close in
    const d = c.x + c.w / 2 - me.x;
    if (Math.abs(d) < r.lane * 1.4) { const nx = c.x + Math.sign(d || 1) * r.lane * 0.45 * dt; if (!blocked(s, c, nx)) c.x = nx; }
  }
  if (c.persona === 'jumpy' && ahead && c.y > s.H * 0.12) { // a jumpy one jukes: a quick hop to one side and back, then maybe a real move
    c.jukeT = (c.jukeT ?? 0.6 + c.r() * 1.2) - dt;
    if (c.jukeT <= 0) { c.jukeT = 1.2 + c.r() * 1.5; c.juke = { t: 0, d: c.r() < 0.5 ? -1 : 1 }; }
    if (c.juke) { c.juke.t += dt; const k = Math.sin(Math.min(1, c.juke.t / 0.35) * Math.PI) * r.lane * 0.22, nx = c.baseJ ??= c.x; const tx = nx + c.juke.d * k; if (!blocked(s, c, tx)) c.x = tx; if (c.juke.t >= 0.35) { c.juke = null; c.x = c.baseJ; c.baseJ = undefined; } }
  }
  // temper: an angry car leans toward you as it comes; a calm one eases away and gives you room
  if (!s.race && !c.rage && c.persona !== 'bold' && !c.juke && ['slate', 'teal', 'white'].includes(c.kind) && ahead && c.y > 0) {
    const toward = Math.sign(me.x - (c.x + c.w / 2)), lean = (c.temper - 0.5) * 2;
    if (Math.abs(lean) > 0.3) c.x += toward * lean * r.lane * 0.35 * dt;
  }
  c.honk = Math.max(0, c.honk - dt);
  c.tOff = Math.max(-0.5, c.tOff - dt * 0.05); // a honk's grudge fades
  c.temper = s.race ? 0.5 : clamp(s.style + c.tOff + ((s.words.frown || 0) - (s.words.smile || 0)) * 0.6 + (s.feelTemper || 0), 0, 1);
  if (!s.hush && s.words.honk && ahead && c.y > s.H * 0.15 && c.honk <= 0 && c.r() < s.words.honk * dt * 0.6) { c.honk = 0.7; emit(s, 'npcHonk', { x: c.x + c.w / 2 }); }
  c.x = clamp(c.x, r.x + 2, r.x + r.w - c.w - 2);
}
// Solid traffic: cars never run into each other (Paul, playing Temper: "NPC cars just shouldn't ever collide").
// When one is about to catch another, the car going your way moves over a lane if there's room (staying on its side
// of the line), else the catching car moves over, else it brakes in behind and leans on the horn.
// Would car c at x touch another car (within `ylen` of its length, above or below)?
function blocked(s, c, x, ylen = 1.15) {
  if (s.race) return false; // races: as on main, cars pass through each other (which cars are flung differs per phone)
  if (inGrain(s, c, x)) return true; // idea/safe-grain: the road keeps its promise, no car steps into the grain's line
  return s.cars.some((k) => k !== c && !k.flung && k.x < x + c.w && k.x + k.w > x && closeIn(c, k, (c.h + k.h) / 2 * ylen));
}
// Are c and k (side by side in x) within `near` of each other now or in the next second and a half? Their own speeds
// differ (a car going your way against one coming at you closes fast), so a lane that's clear now may not stay clear.
function closeIn(c, k, near, T = 1.5) {
  const gap = (k.y + k.h / 2) - (c.y + c.h / 2), dv = k.own - c.own;
  if (Math.abs(gap) < near) return true;
  const t = -gap / (dv || 1e-9); // when they'd meet
  return t > 0 && t < T;
}
function laneFree(s, c, lane, ylen = 2.4) {
  const L = s.r.lanes, half = Math.floor(L / 2);
  if (lane < 0 || lane >= L) return false;
  if (s.mySide && (lane < half) !== (c.lane < half)) return false; // nobody crosses the yellow line
  if (!s.race && inGrain(s, c, s.r.x + s.r.lane * (lane + 0.5) - c.w / 2)) return false; // idea/safe-grain: not into the grain's line
  return !s.cars.some((k) => k !== c && !k.flung && Math.abs(k.x + k.w / 2 - (s.r.x + s.r.lane * (lane + 0.5))) < s.r.lane * 0.8 && closeIn(c, k, c.h * ylen));
}
function moveOver(s, c, squeeze = false) {
  for (const d of c.r() < 0.5 ? [-1, 1] : [1, -1]) {
    if (!laneFree(s, c, c.lane + d, squeeze ? 1.3 : 2.4)) continue;
    c.lane += d; c.targetX = s.r.x + s.r.lane * (c.lane + 0.5) - c.w / 2; c.baseX = c.targetX; c.signal = d; c.signalT = s.t;
    emit(s, 'dodge', { x: c.x + c.w / 2 });
    return true;
  }
  return false;
}
function solidTick(s, dt) {
  const cars = s.cars.filter((c) => !c.flung && c.kind !== 'tank' && !c.rage && !c.special);
  const lorry = cars.find((c) => c.kind === 'lorry');
  for (const a of cars) for (const b of cars) {
    if (a === b || a.y >= b.y) continue; // a is above b
    if (a.x + a.w * 0.95 < b.x || a.x + a.w * 0.05 > b.x + b.w) continue;
    const gap = b.y - (a.y + a.h), close = a.own - b.own; // > 0: a is catching b
    // a car facing you meeting one going your way is head-on: since release 8 the oncoming one can't brake below the
    // lane lines, so braking in behind can't save it; it's settled earlier, and again whenever the pair changes
    const headOn = SAME_WAY.has(a.kind) !== SAME_WAY.has(b.kind);
    if (close <= 0 || gap / close > (headOn ? 2.6 : 1.3)) continue;
    if (a.solved !== b || (headOn && a.targetX === null && b.targetX === null)) {
      a.solved = b;
      const first = b.kind === 'amber' ? b : a.kind === 'amber' ? a : b, second = first === a ? b : a;
      if ((first.targetX === null && moveOver(s, first)) || (second.targetX === null && moveOver(s, second))) continue;
      if (headOn && ((first.targetX === null && moveOver(s, first, true)) || (second.targetX === null && moveOver(s, second, true)))) continue; // squeeze over: room enough beside, just not much
    }
    if (headOn && gap < a.h * 1.2) { // nowhere to go, head-on: both stop dead nose to nose (moving with the lane lines, never back)
      for (const c of [a, b]) { c.standoff = true; if (c.kind === 'amber') { c.cruise = 0; c.cruiseTo = undefined; if (c.plan) c.plan.done = true; } else c.own = 0; }
      if (!a.honked) { a.honked = true; a.honk = 0.9; emit(s, 'npcHonk', { x: a.x + a.w / 2 }); }
    } else if (gap < a.h * 0.5) { // nowhere to go: a brakes in behind b
      if (a.kind === 'amber') a.cruise = b.kind === 'amber' ? b.cruise : 0; else { a.own = b.own; if (b.standoff) a.standoff = true; } // queued behind a standoff: stopped too
      if (!a.honked) { a.honked = true; a.honk = 0.7; a.tOff = Math.min(0.6, (a.tOff || 0) + 0.3); emit(s, 'npcHonk', { x: a.x + a.w / 2 }); }
    }
  }
  if (s.partAt !== undefined && s.t - s.partAt < 4) for (const c of cars) { // the friendly road parts the traffic ahead of you
    if (c.kind === 'amber' || c.parted || c.targetX !== null || c.y > s.me.y - s.me.h * 2 || c.y < -c.h) continue;
    const d = Math.sign(c.x + c.w / 2 - s.me.x) || 1;
    if (Math.abs(c.x + c.w / 2 - s.me.x) < s.r.lane * 1.6 && laneFree(s, c, c.lane + d)) { c.parted = true; c.lane += d; c.targetX = s.r.x + s.r.lane * (c.lane + 0.5) - c.w / 2; c.baseX = c.targetX; c.signal = d; c.signalT = s.t; c.tOff = -0.5; }
  }
  if (lorry) for (const c of cars) if (c !== lorry && c.y < lorry.y && c.y > lorry.y - c.h * 4 && c.x < lorry.x + lorry.w && c.x + c.w > lorry.x) c.own = Math.min(c.own, lorry.own); // nobody rear-ends the lorry
  for (const c of cars) if (c.targetX !== null && !['amber', 'yellow', 'lorry'].includes(c.kind)) slide(c, s.r.lane * 2.2 * dt); // others slide here
}
const SAME_WAY = new Set(['amber', 'tank']); // cars driving your way (drawn from behind)
function slide(c, v) {
  if (c.targetX === null) return;
  const d = c.targetX - c.x;
  if (Math.abs(d) <= v) { c.x = c.targetX; c.targetX = null; } else c.x += Math.sign(d) * v;
}

function fling(s, c, fromX, power) {
  const dir = c.x + c.w / 2 >= fromX ? 1 : -1;
  c.flung = { vx: dir * (240 + Math.random() * 260) * power, vy: -(380 + Math.random() * 300) * power, vr: dir * (6 + Math.random() * 8) };
  c.rot = 0;
  emit(s, 'fling', { x: c.x + c.w / 2, y: c.y + c.h / 2, color: KINDS[c.kind].color });
}

// ---- Racers ----
function box(v) {
  const ix = v.w * 0.14, iy = v.h * 0.1;
  return { L: v.x - v.w / 2 + ix, R: v.x + v.w / 2 - ix, T: v.y - v.h / 2 + iy, B: v.y + v.h / 2 - iy };
}

function drive(s, v, targetX, dt) {
  const { r } = s, max = (r.w / s.cross) * dt, ox = v.x;
  v.x += clamp(targetX - v.x, -max, max);
  const cl = (s.closed || 0) * r.lane;
  v.x = clamp(v.x, r.x + cl + v.w / 2 + 2, r.x + r.w - cl - v.w / 2 - 2);
  v.tilt += (clamp(((v.x - ox) / dt) * 0.0007, -0.5, 0.5) - v.tilt) * (1 - Math.exp(-14 * dt));
  if (s.race && v.yTarget !== undefined) v.y += (v.yTarget - v.y) * (1 - Math.exp(-4 * dt));
  if (!s.race) placeRacers(s);
  for (const k of ['dozer', 'rockets', 'inv']) v[k] = Math.max(0, v[k] - dt);

  const b = box(v);
  // pickups it drives over
  for (const p of s.pickups) {
    if (p.taken || p.x + p.rad < b.L || p.x - p.rad > b.R || p.y + p.rad < b.T || p.y - p.rad > b.B) continue;
    p.taken = true;
    if (p.kind === 'coin') { coin(s, v, p); continue; }
    if (p.kind === 'shield') v.shield = true;
    if (p.kind === 'dozer') v.dozer = T.DOZER_S;
    if (p.kind === 'rockets') { v.rockets = T.ROCKETS_S; v.fireT = 0.2; }
    if (p.kind === 'oil') { v.oilN = T.OIL_SLICKS; v.oilT = 0; }
    emit(s, 'pickup', { kind: p.kind, who: v.id });
  }
  if (v.rockets > 0 && (v.fireT -= dt) <= 0) { v.fireT = 0.32; s.missiles.push({ x: v.x, y: v.y - v.h / 2, owner: v.id }); emit(s, 'launch', { who: v.id }); }
  if (v.oilN > 0 && (v.oilT -= dt) <= 0) {
    v.oilT = 0.3; v.oilN--;
    const sl = { x: v.x, P: prog(s, v) - 1, owner: v.id };
    s.slicks.push(sl);
    emit(s, 'oil', { who: v.id, slick: sl });
  }

  // close calls and crashes
  let hit = null;
  for (const c of s.cars) {
    if (c.flung) continue;
    const cx = c.inset ?? c.w * 0.12, cy = c.h * 0.08, top = c.y + cy, bot = c.y + c.h - cy;
    if (b.L < c.x + c.w - cx && b.R > c.x + cx && b.T < bot && b.B > top) {
      if (v.dozer > 0 && c.kind !== 'tank') { fling(s, c, v.x, 1); emit(s, 'plow', { who: v.id }); continue; }
      hit = c; break;
    }
    const n = c.near;
    if (n[v.id] === true) continue;
    if (bot > b.T && top < b.B) {
      const gap = Math.max(c.x + cx - b.R, b.L - (c.x + c.w - cx));
      if (gap > 0) n[v.id] = Math.min(n[v.id] ?? Infinity, gap);
    } else if (top >= b.B && typeof n[v.id] === 'number') {
      const gap = n[v.id]; n[v.id] = true;
      if (gap < v.w * T.CLOSE_GAP && !(v.dozer > 0)) closeCall(s, v, c);
    }
  }
  for (const sh of s.shells) {
    if (sh.x > b.L - 3 && sh.x < b.R + 3 && sh.y > b.T - 3 && sh.y < b.B + 3) { sh.dead = true; if (v.dozer > 0) continue; hit = hit || { kind: 'shell', x: sh.x - 2, w: 4 }; }
  }
  if (hit && v.inv <= 0 && !(v.stall > 0)) crash(s, v, hit);
}

function closeCall(s, v, c) {
  v.streak = s.t - v.lastNm < T.CLOSE_STREAK_S ? v.streak + 1 : 1;
  v.lastNm = s.t;
  const wrong = v.id === 'me' && hotAt(s, v.x);
  const pay = Math.round(Math.min(8, 2 + v.streak) * (1 + s.heat) * (wrong ? 2 : 1)); // baited: up to double; the wrong side doubles it again
  if (v.id === 'me') {
    s.closeN++; s.bestStreak = Math.max(s.bestStreak, v.streak);
    if (!s.race) s.boost = Math.min(320, (s.boost || 0) + 8 + Math.min(10, v.streak) * 2); // just-fun: every shave kicks you faster; the chain is the throttle
    if (s.rage && s.rage.phase === 'calm') s.rage.anger += T.RAGE.close * s.dial;
  }
  if (v.id === 'me' && !s.race) { s.style = Math.min(1, s.style + 0.12); c.honk = 0.7; c.tOff = Math.min(0.6, c.tOff + 0.4); } // never in races: each phone's 'me' is a different driver
  if (s.race) v.lost -= pay; else s.bonus += pay;
  emit(s, 'close', { who: v.id, wrong: !!wrong, streak: v.streak, x: c.x + c.w / 2, side: c.x + c.w / 2 > v.x ? 1 : -1 });
}

function crash(s, v, hit) {
  if (hit.kind !== 'shell' && hit.kind !== 'tank' && hit.flung === undefined && hit.y !== undefined) fling(s, hit, v.x, 0.8);
  if (v.shield) { v.shield = false; v.inv = T.SHIELD_INV; emit(s, 'shieldPop', { who: v.id }); return; }
  if (s.sleep) { // nothing bad happens while you fall asleep: the car is nudged aside, and you drift on
    if (hit.y !== undefined && !hit.flung) { hit.flung = { vx: (hit.x + (hit.w || 0) / 2 > v.x ? 1 : -1) * 90, vy: -40, vr: 0.6 }; hit.rot = 0; }
    v.inv = 1.2; emit(s, 'sleepBump', { x: v.x, y: v.y }); return;
  }
  if (!s.race) {
    s.dead = true; s.over = true; s.cause = hit.kind;
    emit(s, 'crash', { who: v.id, kind: hit.kind, x: v.x, y: v.y });
    return;
  }
  v.chain = s.t - v.lastHit < T.CHAIN_S ? v.chain + 1 : 1;
  v.lastHit = s.t; v.calm = true; v.hits++;
  v.stall = Math.min(T.STALL_MAX, T.STALL + T.STALL_CHAIN * (v.chain - 1));
  v.inv = v.stall + 0.45; v.dozer = v.rockets = 0;
  if (v.id === 'me') s.cause = hit.kind;
  emit(s, 'crash', { who: v.id, kind: hit.kind, x: v.x, y: v.y, chain: v.chain });
}

function raceBook(s, v, dt) {
  if (v.stall > 0) {
    v.stall -= dt; v.lost += (s.speed * dt) / T.PX_PER_M;
    v.spin = v.stall > 0 ? Math.sin(s.t * 32) * 0.22 : 0;
  } else if (v.calm && s.t - v.lastHit > T.CLEAN_S) {
    v.calm = false; v.lost -= T.CLEAN_BACK + 3 * Math.min(3, v.chain - 1);
    emit(s, 'clean', { who: v.id });
  }
  // oil slicks dropped by someone else
  const p0 = v.prevProg, p1 = prog(s, v);
  for (const sl of s.slicks) {
    if (sl.owner === v.id || sl.hit?.[v.id]) continue;
    if (p0 < sl.P && p1 >= sl.P && Math.abs(v.x - sl.x) < s.r.lane * 0.8 && !(v.stall > 0)) {
      (sl.hit ||= {})[v.id] = true;
      v.stall = T.OIL_STALL; v.inv = v.stall + 0.3; v.lastHit = s.t; v.calm = true;
      emit(s, 'oilHit', { who: v.id, x: v.x, y: v.y });
    }
  }
  v.prevProg = p1;
  if (v.finished === null && p1 >= T.RACE_M) { v.finished = s.t; emit(s, 'finish', { who: v.id }); }
}

// ---- Reading the thumb (on the device only) ----
function readThumb(s, x, dt) {
  const R = s.read, w = s.r.w;
  if (R.prevX === null) { R.prevX = x; return; }
  const vel = (x - R.prevX) / dt / w; // road widths per second
  R.prevX = x;
  R.vel += (vel - R.vel) * (1 - Math.exp(-20 * dt));
  const dir = Math.abs(R.vel) > 0.25 ? Math.sign(R.vel) : 0;
  if (dir && R.lastDir && dir !== R.lastDir) R.revRate += 1;
  if (dir) R.lastDir = dir;
  R.revRate *= Math.exp(-dt / 2); // reversals in roughly the last 2 s
  // a panic swerve: a hard, fast move with a car about to arrive
  if (Math.abs(R.vel) > 2.6 && s.t - (R.lastPanic || -9) > 0.6 && soonest(s, s.me, s.me.x) < 0.5) { R.panic++; R.lastPanic = s.t; }
  const t = clamp(0.55 * Math.min(1, R.revRate / 5) + 0.45 * Math.min(1, Math.abs(R.vel) / 3), 0, 1);
  R.tension += (t - R.tension) * (1 - Math.exp(-dt / 1.5));
  R.tensionSum += R.tension * dt; R.n += dt;
  // style drifts toward how you're steering: fast, twitchy thumbs read aggressive; smooth ones defensive
  const wrong = hotAt(s, x);
  if (wrong) s.wrongT = (s.wrongT || 0) + dt;
  s.styleSum = (s.styleSum || 0) + s.style * dt;
  const want = clamp(0.1 + Math.abs(R.vel) * 0.35 + R.revRate * 0.08 + (wrong ? 0.3 : 0), 0, 1); // the wrong side reads as aggressive
  s.style += (want - s.style) * (1 - Math.exp(-dt / 3));
}

// ---- Mood: one value from calm (-1) to bait (+1), from how well you're doing ----
function moodTick(s, dt) {
  const me = s.me, clean = s.t - Math.max(me.lastHit, 0);
  let m = Math.min(0.5, clean / 40) + Math.min(0.45, (me.streak && s.t - me.lastNm < 3 ? me.streak : 0) * 0.12) - s.read.tension * 0.9;
  if (!s.race && s.best > 200) m += clamp((s.dist - s.best * 0.75) / (s.best * 0.25), 0, 1) * 0.5;
  if (s.race) {
    const other = s.rivals[0] ? prog(s, s.rivals[0]) : s.ghost ? s.ghost.prog : prog(s, me);
    m += clamp((prog(s, me) - other) / 40, -0.6, 0.6);
    if (me.stall > 0) m -= 0.6;
  }
  if (s.t < 6) m = Math.min(m, 0);
  if (s.rage && s.rage.phase !== 'calm') m = 1;
  s.mood += (clamp(m, -1, 1) - s.mood) * (1 - Math.exp(-dt / 2.5));
  s.heat = Math.max(0, s.mood); s.calm = Math.max(0, -s.mood);
}

// ---- Rage (Endless): do well and the road gets angry ----
const rageLevel = (s) => s.rage.n + Math.floor(s.rageWon / 3);
function rageTick(s, dt) {
  const R = s.rage, G = T.RAGE, me = s.me, { r } = s;
  R.fx += ((R.phase === 'calm' ? 0 : 1) - R.fx) * (1 - Math.exp(-(R.phase === 'calm' ? 1.2 : 3) * dt));
  if (R.phase === 'calm') {
    R.anger += (s.words.temper ?? 1) * s.dial * (G.tick + G.heat * s.heat) * (s.t - Math.max(0, me.lastHit) > 12 ? G.cleanBoost : 1) * dt;
    if (R.anger >= 1 && s.t - R.lastEnd > G.firstS && s.t > G.firstS && s.dist > G.firstM && !(me.dozer > 0)) {
      R.phase = 'windup'; R.at = s.t; R.anger = 0; R.attacks++;
      for (const c of s.cars) if (c.kind === 'amber') { c.cruise = 3; c.cruiseTo = undefined; c.plan = null; } // the slow ones get out of the way, fast
      const kinds = ['zigzag', 'pack', 'hunt', 'bluff', 'squeeze']; // Paul: "it just tries to kill me with a row of obstacles over and over"
      R.off ??= Math.floor(s.rng() * kinds.length);
      R.kind = kinds[(R.off + R.attacks - 1) % kinds.length];
      if (rageLevel(s) >= 3 && s.rng() < 0.4) R.kind = kinds[Math.floor(s.rng() * kinds.length)];
      emit(s, 'rageWindup', { kind: R.kind });
    }
  } else if (R.phase === 'windup') {
    if (s.t - R.at > G.windup) {
      const lvl = rageLevel(s);
      R.phase = 'attack'; R.i = 0; R.next = s.t;
      R.rows = (R.kind === 'squeeze' ? G.squeezeRows : G.rows) + Math.min(G.maxExtra, lvl);
      R.gap = clamp(Math.floor((me.x - r.x) / r.lane), 0, r.lanes - 1);
      R.margin = Math.max(G.marginMin, G.margin - lvl * G.marginStep);
      emit(s, 'rageAttack', { kind: R.kind, level: lvl });
    }
  } else if (R.phase === 'attack') {
    if (R.kind === 'bluff' && R.i === 0) { // the windup was a bluff: nothing comes, and it laughs at your flinch
      R.i = R.rows; R.bluffed = true; emit(s, 'bluff');
    }
    if (R.kind === 'pack' && R.i === 0) { // a pack: three hunters, staggered, each steering at you
      const L = r.lanes;
      for (let k = 0; k < 3; k++) {
        const c = makeCar(s, 'hunter', Math.floor((k + 0.5) * L / 3)); c.rage = true; c.g = 0.55 + 0.15 * Math.min(3, rageLevel(s)); c.own = T.ONCOMING; c.y = -c.h - k * 230; s.cars.push(c);
      }
      R.i = R.rows;
    }
    if (R.i < R.rows && s.t >= R.next) {
      const L = r.lanes, prev = R.gap;
      let g;
      if (R.kind === 'zigzag') g = prev < L / 2 ? L - 1 : 0;
      else if (R.kind === 'hunt') {
        const far = [...Array(L).keys()].filter((i) => Math.abs(i - prev) >= Math.ceil(L / 2) - 1);
        g = far[Math.floor(s.rng() * far.length)];
      } else {
        const d = R.i % 3 === 2 ? -(R.dir || 1) : R.dir || 1;
        g = prev + d; if (g < 0 || g >= L) g = prev - d;
        R.dir = g - prev;
      }
      R.gap = g;
      const ch = r.lane * T.CAR_W * T.CAR_LEN, rel = s.speed + T.ONCOMING;
      for (let i = 0; i < L; i++) if (i !== g) {
        const c = makeCar(s, 'rage', i); c.own = T.ONCOMING; c.y = -ch - 4; c.rage = true; s.cars.push(c);
      }
      // next row: steer across to its gap at full speed, clear this row, plus a margin that shrinks with level
      const span = R.i + 1 < R.rows ? (R.kind === 'squeeze' ? 1 : L - 1) : 0;
      R.next = s.t + (s.cross * span) / L + (ch + me.h) / rel + R.margin;
      R.i++;
    }
    if (R.i >= R.rows && !s.cars.some((c) => c.rage && !c.flung && c.y < me.y + me.h)) {
      const lvl = rageLevel(s), bonus = G.bonusBase + G.bonusStep * lvl;
      R.phase = 'calm'; R.lastEnd = s.t;
      if (R.bluffed) { R.bluffed = false; } else { R.n++; s.bonus += bonus; emit(s, 'rageSurvived', { level: lvl, bonus }); }
    }
  }
}

// ---- Race the road: the road's car shows off when it's ahead and goes all out when it's behind ----
// Tricks are for show: during a flip or a spin it can't be hit. The log keeps each moment and how you drove in the
// AFTER_S seconds after it (tension, crashes, panic swerves), so we can see whether showing off gets to people.
const TRICKS = ['flip', 'spin', 'slalom', 'cut'];
function roadRacer(s, me, v, d, dt) {
  const C = T.ROAD_RACE, V = (s.vlog ||= { shows: 0, tries: 0, kinds: {}, lead: 0, leadChanges: 0, open: [], show: { n: 0, ten: 0, hits: 0, panic: 0 }, try: { n: 0, ten: 0, hits: 0, panic: 0 } });
  const R = s.read, mark = (type, kind) => { V.open.push({ t: s.t, type, ten: R.tension, hits: me.hits, panic: R.panic }); emit(s, type === 'show' ? 'roadShow' : 'roadTry', { kind, x: v.x, y: v.y }); };
  const lead = d > 2 ? 1 : d < -2 ? -1 : V.lead; // who's ahead, with a little give
  if (V.lead && lead !== V.lead) V.leadChanges++;
  V.lead = lead;
  const was = v.state;
  v.state = d > C.SHOW_FROM ? 'show' : d < -C.TRY_FROM ? 'try' : 'race';
  v.bot.skill = v.state === 'show' ? 'casual' : v.state === 'try' ? 'oracle' : (v.bot.base ||= v.bot.skill === 'oracle' || v.bot.skill === 'casual' ? 'good' : v.bot.skill);
  if (v.state === 'try') {
    if (was !== 'try') { V.tries++; mark('try', 'allOut'); }
    v.lost -= Math.min(C.TRY_CAP, (-d - C.TRY_FROM) * C.TRY_PUSH) * dt; // it floors it
  }
  if (v.state === 'show' && !(v.stall > 0)) {
    v.trickNext ??= s.t + 1;
    if (!v.trick && s.t >= v.trickNext) {
      const kind = TRICKS[Math.floor(s.rng() * TRICKS.length)];
      v.trick = { kind, t: 0, dur: kind === 'slalom' ? 2.4 : kind === 'cut' ? 1.6 : kind === 'spin' ? 0.8 : 0.7, x0: v.x };
      V.shows++; V.kinds[kind] = (V.kinds[kind] || 0) + 1; mark('show', kind);
    }
  } else if (v.state !== 'show' && v.trick && (v.trick.kind === 'slalom' || v.trick.kind === 'cut')) v.trick = null;
  if (v.trick) {
    const k = v.trick; k.t += dt;
    const p = Math.min(1, k.t / k.dur);
    if (k.kind === 'flip') { v.flip = p; v.inv = Math.max(v.inv, 0.1); }
    if (k.kind === 'spin') { v.spin = p * Math.PI * 2; v.inv = Math.max(v.inv, 0.1); }
    if (k.kind === 'slalom') v.bot.aim = clamp(k.x0 + Math.sin(k.t * 7) * s.r.lane * 1.1, s.r.x + v.w, s.r.x + s.r.w - v.w); // weaving for fun
    if (k.kind === 'cut') v.bot.aim = me.x; // swings over right in front of you
    if (p >= 1) { v.trick = null; v.flip = 0; if (k.kind === 'spin') v.spin = 0; v.trickNext = s.t + C.SHOW_EVERY[0] + s.rng() * (C.SHOW_EVERY[1] - C.SHOW_EVERY[0]); }
  }
  v.allOut = v.state === 'try';
  for (const o of V.open) if (!o.done && s.t - o.t >= C.AFTER_S) { // how you drove after it
    o.done = true; const a = V[o.type]; a.n++; a.ten += R.tension - o.ten; a.hits += me.hits - o.hits; a.panic += R.panic - o.panic;
  }
  V.open = V.open.filter((o) => !o.done);
}
function roadSummary(s) {
  const V = s.vlog; if (!V) return null;
  const avg = (a) => ({ n: a.n, tension: a.n ? Math.round(a.ten / a.n * 100) / 100 : 0, crashes: a.hits, panic: a.panic });
  return { shows: V.shows, tries: V.tries, leadChanges: V.leadChanges, afterShow: avg(V.show), afterTry: avg(V.try), kinds: V.kinds };
}

// ---- Bots: same steering cap as you. The oracle plays perfectly; the others are human-like. ----
// Seconds until a car occupies the band around x at v's height (Infinity if none soon).
// A weaving car is treated as filling the whole width it sways across.
function span(s, c) {
  if (c.kind !== 'teal') return [c.x, c.x + c.w];
  const amp = s.r.lane * (0.25 + c.g * 0.9);
  return [c.baseX - amp, c.baseX + c.w + amp];
}
function soonest(s, v, x) {
  let best = Infinity;
  const L = x - v.w / 2, R = x + v.w / 2, top = v.y - v.h / 2, bot = v.y + v.h / 2;
  for (const c of s.cars) {
    const [cl, cr] = span(s, c);
    if (c.flung || cr - c.w * 0.1 < L || cl + c.w * 0.1 > R) continue;
    const rel = s.speed + c.own;
    if (rel <= 0 || c.y > bot) continue;
    const tIn = Math.max(0, (top - (c.y + c.h)) / rel);
    if (tIn < best) best = tIn;
  }
  return best;
}
function blockedPath(s, v, from, to, travel) {
  const lo = Math.min(from, to) - v.w / 2, hi = Math.max(from, to) + v.w / 2, top = v.y - v.h / 2, bot = v.y + v.h / 2;
  for (const c of s.cars) {
    const [cl, cr] = span(s, c);
    if (c.flung || cr < lo || cl > hi) continue;
    const rel = s.speed + c.own;
    if (rel <= 0 || c.y > bot) continue;
    const tIn = Math.max(0, (top - (c.y + c.h)) / rel), tOut = (bot - c.y) / rel;
    if (tIn < travel && tOut > 0) return true;
  }
  return false;
}

export const SKILLS = {
  oracle:  { react: 0, noise: 0 },
  cracked: { react: 0.12, noise: 0.08 },
  good:    { react: 0.2, noise: 0.18 },
  casual:  { react: 0.32, noise: 0.3 },
};

export const SECTION_M = 200;
export function aim(s, v, bias = null) {
  const { r } = s, speed = r.w / s.cross;
  let best = v.x, bestScore = -Infinity;
  const cands = [v.x];
  for (let i = 0; i < r.lanes; i++) cands.push(r.x + r.lane * (i + 0.5));
  for (const x of cands) {
    const travel = Math.abs(x - v.x) / speed;
    let score = Math.min(soonest(s, v, x), 2.5) - travel * 0.35 + (bias ? bias(x) : 0);
    if (blockedPath(s, v, v.x, x, travel)) score -= 4;
    for (const p of s.pickups) if (!p.taken && Math.abs(p.x - x) < r.lane * 0.5 && p.y < v.y) score += 0.3;
    if (score > bestScore) { bestScore = score; best = x; }
  }
  return best;
}

function botTarget(s, v, dt) {
  const b = v.bot, k = SKILLS[b.skill] || SKILLS.good;
  b.next -= dt;
  if (v.trick && (v.trick.kind === 'slalom' || v.trick.kind === 'cut')) return b.aim; // showing off: the trick steers
  if (b.next <= 0) {
    b.next = k.react;
    b.aim = aim(s, v) + (Math.random() - 0.5) * 2 * k.noise * s.r.lane;
  }
  return b.aim;
}

// ---- One fixed step ----
// input: { x } the finger's x in world units (the thumb's target), or { bot: 'oracle'|... } to let a bot drive you.
export function step(s, dt, input) {
  if (s.over) return;
  const { r } = s;
  s.t += dt;
  if (s.race) s.speed = Math.min(T.MAX_SPEED, s.speed + T.RACE_RAMP * dt);
  else { // just-fun: the road's own pace ramps slowly; your chain rides on top of it and drains when the chain breaks
    s.base = s.base ?? s.speed; s.boost = s.boost || 0;
    s.base = Math.min(T.MAX_SPEED, s.base + T.ENDLESS_RAMP * s.dial * Math.max(0.3, 1 - (s.base - T.START_SPEED) / 700) * dt);
    if (s.t - s.me.lastNm > T.CLOSE_STREAK_S) s.boost = Math.max(0, s.boost - 160 * dt);
    s.speed = Math.min(T.MAX_SPEED, s.base + s.boost);
    if (s.sleep) sleepTick(s, dt);
  }
  if (s.over) return;
  s.dist += (s.speed * dt) / T.PX_PER_M;
  // idea/best-ghost: the road comes in sections, each from its own seed, so one section can repeat while another varies
  if (s.sectionSeed) {
    const k = Math.floor(s.dist / SECTION_M);
    if (k !== s.secK) { s.secK = k; s.rng = seeded(s.sectionSeed(k)); emit(s, 'section', { k }); }
  }

  if (s.t >= s.nextPickupT) {
    const [a, b] = T.PICKUP_S[s.race ? 'race' : 'endless'], gifts = s.words.gifts ?? 1;
    s.nextPickupT = s.t + (a + s.rng() * (b - a)) / Math.max(0.05, gifts);
    s.pickupDue = gifts > 0;
  }
  s.rowAcc += s.speed * dt;
  while (s.rowAcc >= T.ROW_GAP) { s.rowAcc -= T.ROW_GAP; spawnRow(s); }

  for (const c of s.cars) {
    if (c.flung) {
      c.x += c.flung.vx * dt; c.y += c.flung.vy * dt + s.speed * dt; c.flung.vy += 900 * dt; c.rot += c.flung.vr * dt;
      continue;
    }
    behave(s, c, dt);
    // Paul: "if cars ever start going slower than the lane lines that means they're going backwards". The lane lines
    // move at your speed. A car facing you (oncoming) always comes faster than the lines; only cars going your way
    // (amber, seen from behind; the tank; the threats that ride with you) move slower than them, because you're passing them.
    if (!c.special && !SAME_WAY.has(c.kind)) c.own = c.standoff ? 0 : Math.max(c.own, T.ONCOMING * 0.25); // a head-on standoff: stopped, not reversing
    c.y += (s.speed + c.own * (s.hush && !c.special ? 0.35 : 1)) * dt; // a hush: everything slows to watch you
  }
  if (!s.race) solidTick(s, dt); // races keep main's pass-through traffic: each phone flings different cars, so avoidance would split the roads
  s.cars = s.cars.filter((c) => c.y < s.H + 200 && c.y > -2000 && c.x > -300 && c.x < s.W + 300);
  for (const p of s.pickups) {
    p.y += (s.speed + (p.own || 0)) * dt;
    if (p.kind === 'coin' && s.cars.some((c) => !c.flung && p.x > c.x - p.rad && p.x < c.x + c.w + p.rad && p.y > c.y - p.rad && p.y < c.y + c.h + p.rad)) { p.taken = true; p.trail.of--; } // a car ran over it
  }
  s.pickups = s.pickups.filter((p) => !p.taken && p.y < s.H + 50);
  for (const sh of s.shells) { sh.x += sh.vx * dt; sh.y += (sh.vy + s.speed * 0.3) * dt; }
  s.shells = s.shells.filter((sh) => !sh.dead && sh.y < s.H + 20 && sh.y > -40 && sh.x > -20 && sh.x < s.W + 20);
  for (const m of s.missiles) {
    m.y -= 950 * dt;
    for (const c of s.cars) {
      if (!c.flung && c.kind !== 'tank' && m.x > c.x && m.x < c.x + c.w && m.y > c.y && m.y < c.y + c.h) { fling(s, c, m.x, 1); m.dead = true; break; }
    }
  }
  s.missiles = s.missiles.filter((m) => !m.dead && m.y > -40);
  if (s.slicks.length > 12) s.slicks.splice(0, s.slicks.length - 12);

  // you
  const me = s.me;
  let tx = input && typeof input.x === 'number' ? input.x : me.x;
  if (input && input.bot === 'grain') tx = s.grain ? s.grain.x : me.x; // a test bot that only follows the grain
  else if (input && input.bot) { me.bot ||= { skill: input.bot, aim: me.x, next: 0 }; tx = botTarget(s, me, dt); }
  readThumb(s, tx, dt);
  if (!s.race) grainTick(s, dt); // idea/safe-grain: the line in the film grain (before you move, so its swerves land in time)
  drive(s, me, tx, dt);
  if (s.race) raceBook(s, me, dt);
  // the CPU
  for (const v of s.rivals) {
    drive(s, v, v.stall > 0 ? v.x : botTarget(s, v, dt), dt);
    raceBook(s, v, dt);
    if (s.mode === 'cpu' && v.finished === null && me.finished === null) {
      const d = me.lost - v.lost; // > 0: the CPU is ahead
      if (d > T.RUBBER_FROM) v.lost += Math.min((s.speed / T.PX_PER_M) * 0.9, (d - T.RUBBER_FROM) * T.RUBBER_EASE) * dt;
      else if (d < -T.RUBBER_FROM) v.lost -= Math.min(14, (-d - T.RUBBER_FROM) * T.RUBBER_PUSH) * dt;
      roadRacer(s, me, v, d, dt);
    }
  }
  if (s.ghost) s.ghost.y += ((s.ghost.yTarget ?? s.ghost.y) - s.ghost.y) * (1 - Math.exp(-4 * dt));
  if (s.race) {
    placeRacers(s);
    if (s.mode === 'cpu' && !s.winner) {
      const v = s.rivals[0];
      if (me.finished !== null || v.finished !== null) { s.winner = me.finished !== null && (v.finished === null || me.finished <= v.finished) ? 'me' : 'cpu'; s.over = true; emit(s, 'raceOver', { winner: s.winner }); }
    }
  }
  if (!s.race && !s.passedBest && s.best > 50 && s.dist + s.bonus > s.best) {
    s.passedBest = true;
    if (s.rage) s.rage.anger += T.RAGE.passBest;
    emit(s, 'passBest');
  }
  moodTick(s, dt);
  if (s.rage && !s.sleep) rageTick(s, dt);
  if (!s.race && !s.sleep) { directorTick(s, dt); } // just-fun: no moods (the road flashed its beams at every close call) // the hot lanes are off (hotTick): Paul read the red chevrons as noise
}

// ---- The director (one road, after Paul got bored): no dead air between rages ----
// Paul's logs: driving kindly gave him an empty road for 15-40 s at a time. Now when nothing has asked anything of you
// for 7-11 s, the road makes a move, picked by how it feels about you: a gold path through the traffic (kindness pays),
// traffic parting, a parked car pulling out, the swapping gap. Once a run, between 450 and 800 m, the big moment:
// a jack-knifed lorry skids across the road (away from you if it likes you, toward you if it doesn't).
const BEATS = new Set(['close', 'act', 'moment', 'rageSurvived', 'newKind', 'boss', 'setpiece', 'coin']);
function directorTick(s, dt) {
  for (const e of s.events) if (BEATS.has(e.type) && (e.who === undefined || e.who === 'me')) s.lastBeat = s.t;
  if (s.bigAt === undefined) s.bigAt = 450 + s.rng() * 350;
  const lorry = s.cars.find((c) => c.kind === 'lorry' && !c.passed);
  if (lorry && !lorry.flung && lorry.y > s.me.y + s.me.h) { lorry.passed = true; s.bonus += 30; emit(s, 'setpieceSurvived', { bonus: 30 }); }
  if (s.rage && s.rage.phase !== 'calm') { s.lastBeat = s.t; s.trail = null; s.move = null; return; }
  if (s.quietMax === undefined) s.quietMax = 7 + s.rng() * 4;
  // the lorry gets a setup so it reads as THE moment: everything puts its hazards on, skid marks streak down the road,
  // the picture tilts, and 1.6 s later it comes in sideways with a pileup behind it
  if (!s.bigWarn && !s.bigDone && s.dist > s.bigAt && !s.threat && !(s.rage && s.rage.anger > 0.85)) { s.bigWarn = s.t; s.boost = 0; emit(s, 'lorryWarn'); } // just-fun: the lorry slams your speed back to the road's, so it's fair
  if (s.bigWarn && !s.bigDone && !s.move && s.t - s.bigWarn > 1.6) s.move = 'lorry';
  threatTick(s, dt);
  if (!s.move && s.t > 5 && s.t - (s.lastBeat ?? 0) > s.quietMax && !s.threat) {
    s.move = pickMove(s);
    const tier = tierOf(s);
    s.quietMax = (7 - tier * 1.2) + s.rng() * (4 - tier); // it escalates: moves come quicker the further you get
    s.lastBeat = s.t; // don't pile moves up while this one arrives
  }
}
// ---- Threats (Paul, after One road: "I wonder if the road should try to intimidate you more? It just tries to kill
// me with a row of obstacles over and over, feels like there needs to be more stuff that can happen") ----
// Each has its own shape and its own tell, and they unlock as the run goes on (tierOf): rows are now the minority.
const tierOf = (s) => (s.dist > 1300 ? 2 : s.dist > 450 ? 1 : 0);
const MOVES_ALL = [ // [move, tier it unlocks at, weight when the road is cold, weight when warm]
  ['trail', 0, 1, 5], ['parting', 0, 0, 2], ['swap', 0, 1, 0.5], ['pullout', 0, 2, 0.5], ['feint', 0, 2, 1],
  ['tailgater', 1, 3, 1], ['narrowing', 1, 2, 0.5], ['hush', 1, 2, 1], ['highbeams', 1, 2, 1],
  ['convoy', 2, 3, 1], ['truck', 2, 3, 1],
];
const MOVES = [['trail', 0, 1, 1]]; // just-fun: one road move only, the gold path (the lorry and the rages stay)

function pickMove(s) {
  const f = friendliness(s), warm = f > 0.25, tier = tierOf(s);
  const fresh = (m) => s.known && !s.known.has(m) && s.lesson && s.t - s.lesson.until < 25; // new moves at least 25 s apart, so each one sinks in
  let opts = MOVES.filter(([m, t]) => t <= tier && m !== s.lastMove && !fresh(m)).map(([m, , cold, w]) => [m, (warm ? w : cold) * (m === 'trail' && f < -0.25 ? 0.4 : 1)]);
  if (!opts.length) opts = MOVES.filter(([m, t]) => t <= tier && !fresh(m)).map(([m, , cold, w]) => [m, warm ? w : cold]); // only one known move yet: it may repeat
  let x = s.rng() * opts.reduce((a, [, w]) => a + w, 0);
  for (const [m, w] of opts) { x -= w; if (x <= 0) return (s.lastMove = m); }
  return (s.lastMove = opts[0][0]);
}
const laneOf = (s, x) => clamp(Math.floor((x - s.r.x) / s.r.lane), 0, s.r.lanes - 1);
const laneX = (s, i, w) => s.r.x + s.r.lane * (i + 0.5) - w / 2;
function mySideLanes(s) { const L = s.r.lanes, cl = s.closed || 0; return [cl, L - 1 - cl]; } // the whole road is yours now
// the hot lanes: where the road dares you to be
export function hotAt(s, x) { if (!s.hot || s.hot.k < 0) return false; const i = Math.floor((x - s.r.x) / s.r.lane); return i >= s.hot.lo && i < s.hot.lo + 2; }
function hotTick(s) {
  const k = Math.floor(s.dist / 300);
  if (k === s.hot.k || s.dist < 150) return;
  const cl = s.closed || 0, L = s.r.lanes;
  s.hot.k = k; s.hot.lo = cl + Math.floor(s.rng() * (L - 2 * cl - 1)); emit(s, 'hotMove', { lo: s.hot.lo });
}
function special(s, c, dt) { // the threats drive themselves: own is set so they move at vy on screen
  const me = s.me, { r } = s, age = s.t - c.born;
  let vy = 0;
  if (c.special === 'tail') { // behind you, too close, flashing; then it passes, cuts in and brake-checks you
    if (c.phase === 'chase') {
      const lunge = Math.max(0, Math.sin(age * 5)) * 10, ty = me.y + me.h / 2 + 16 - lunge;
      vy = clamp((ty - c.y) * 4, -260, 260);
      c.x += (me.x - c.w / 2 - c.x) * Math.min(1, dt * 2.5);
      if (age > 4.5) { const d = laneOf(s, me.x) <= 0 ? 1 : laneOf(s, me.x) >= r.lanes - 1 ? -1 : (s.rng() < 0.5 ? -1 : 1); c.phase = 'signal'; c.signal = d; c.signalT = s.t; }
    } else if (c.phase === 'signal') {
      vy = clamp((me.y + me.h / 2 + 16 - c.y) * 4, -260, 260);
      if (s.t - c.signalT > 0.7) { c.phase = 'pass'; c.targetX = laneX(s, clamp(laneOf(s, me.x) + c.signal, 0, r.lanes - 1), c.w); }
    } else if (c.phase === 'pass') {
      slide(c, r.lane * 3 * dt); vy = c.targetX === null ? -170 : clamp((me.y + me.h / 2 + 16 - c.y) * 4, -260, 260); // pull out first, then pass
      if (c.y + c.h < me.y - me.h / 2 - 70) { c.phase = 'cut'; c.signal = -c.signal; c.signalT = s.t; c.targetX = clamp(me.x - c.w / 2, r.x + 2, r.x + r.w - c.w - 2); }
    } else if (c.phase === 'cut') {
      vy = -60; slide(c, r.lane * 2.2 * dt);
      if (c.targetX === null) { c.phase = 'check'; c.checkT = s.t; }
    } else if (c.phase === 'check') { // brake lights flicker for half a second, then it stands on them
      c.braking = s.t - c.checkT > 0.5;
      vy = c.braking ? 110 : -20;
      if (s.t - c.checkT > 1.4) { c.phase = 'gone'; c.braking = false; }
    } else vy = -420;
  } else if (c.special === 'box') { // a car either side of you, rising from behind, keeping pace for a while
    const ty = me.y - c.h / 2;
    if (c.phase === 'rise') { vy = -65; if (c.y <= ty) c.phase = 'hold'; }
    else if (c.phase === 'hold') { vy = 0; c.holdT ??= s.t; if (s.t - c.holdT > 2.2) c.phase = 'gone'; }
    else vy = -330;
  } else if (c.special === 'truck') { // overtakes slowly in the next lane; blinks, then drifts into yours
    if (c.phase === 'rise') { vy = -70; if (c.y < me.y - me.h * 1.2) { c.phase = 'signal'; c.signalT = s.t; c.signal = Math.sign(me.x - (c.x + c.w / 2)) || 1; } }
    else if (c.phase === 'signal') { vy = -70; if (s.t - c.signalT > 0.9) { c.phase = 'merge'; c.targetX = laneX(s, clamp(laneOf(s, c.x + c.w / 2) + c.signal, 0, r.lanes - 1), c.w); } }
    else { vy = c.phase === 'merge' ? -70 : -200; slide(c, r.lane * 0.9 * dt); if (c.targetX === null) c.phase = 'gone'; }
  } else if (c.special === 'cone') vy = s.speed; // cones sit on the road, so they come at you at road speed
  c.own = vy - s.speed;
  c.x = clamp(c.x, r.x + 2, r.x + r.w - c.w - 2);
}
function threatTick(s, dt) {
  const n = s.narrow;
  if (n) { // lay the cones: a taper in, a stretch, a taper out
    n.acc += s.speed * dt;
    while (n.acc >= 60) {
      n.acc -= 60; n.step++;
      const k = n.step < 6 ? Math.ceil(n.step / 6 * n.max) : n.step < 20 ? n.max : n.max - Math.floor((n.step - 20) / 5 * n.max);
      if (k <= 0 || n.step > 26) { s.narrow = null; break; }
      const w = s.r.lane * 0.34, x = n.side < 0 ? s.r.x + s.r.lane * k - w : s.r.x + s.r.w - s.r.lane * k;
      s.cars.push({ id: ++s.carN, kind: 'cone', special: 'cone', w, h: w, x, baseX: x, y: -w - 10, own: -s.speed, born: s.t, lane: 0, near: {}, targetX: null, g: 0, temper: 0, honk: 0, tOff: 0, r: s.rng, phase: 0, edge: n.side });
    }
  }
  if (s.hush && s.t > s.hush.until) { // it lets the breath out: everybody leans on the horn at once
    s.hush = null;
    for (const c of s.cars) if (!c.special && c.y > -c.h && c.y < s.me.y) { c.honk = 0.7; emit(s, 'npcHonk', { x: c.x + c.w / 2 }); }
    emit(s, 'hushEnd');
  }
  s.threat = s.cars.some((c) => c.special && c.special !== 'cone' && c.phase !== 'gone') || !!s.narrow || !!s.hush;
  if (s.threat) s.lastBeat = s.t;
}
function threat(s, mv) { // lay a threat; returns true if it was one
  const { r } = s, me = s.me, L = r.lanes, ml = laneOf(s, me.x), [lo, hi] = mySideLanes(s);
  const add = (kind, special, lane, y, extra = {}) => { const c = makeCar(s, kind, lane); Object.assign(c, { special, y, born: s.t, phase: extra.phase || 'chase', plan: null, targetX: null }, extra); s.cars.push(c); return c; };
  if (mv === 'tailgater') { const c = add('hunter', 'tail', ml, s.H + 30); c.x = me.x - c.w / 2; emit(s, 'threat', { what: 'tailgater' }); return true; }
  if (mv === 'convoy') {
    const sides = [ml - 1, ml + 1].map((i) => clamp(i, 0, L - 1)).filter((i) => i !== ml);
    for (const i of sides) add('amber', 'box', i, s.H + 20 + s.rng() * 40, { phase: 'rise' });
    const a = makeCar(s, 'amber', ml); a.plan = null; a.cruise = 0.22; s.cars.push(a); // and a slow one ahead, in your lane
    emit(s, 'threat', { what: 'convoy' }); return true;
  }
  if (mv === 'truck') {
    const d = ml + 1 <= hi ? 1 : -1, i = clamp(ml + d, 0, L - 1);
    const c = add('amber', 'truck', i, s.H + 30, { phase: 'rise' }); c.h = c.h * 3.2; c.w = r.lane * 0.7; c.x = laneX(s, i, c.w); c.kind = 'truck';
    emit(s, 'threat', { what: 'truck' }); return true;
  }
  if (mv === 'narrowing') { s.narrow = { side: me.x < r.x + r.w / 2 ? -1 : 1, max: Math.max(2, Math.floor(L / 2) - (s.closed || 0)), step: 0, acc: 60 }; emit(s, 'threat', { what: 'narrowing' }); return true; } // it closes the side you're on
  if (mv === 'hush') { s.hush = { at: s.t, until: s.t + 2.8 }; emit(s, 'threat', { what: 'hush' }); return true; }
  return false;
}
// how the road feels about you right now: its beat, plus the moment's mood
function friendliness(s) {
  let f = (s.words.smile || 0) - (s.words.frown || 0);
  const n = s.feel && s.feel.name;
  if (n === 'warming') f += 0.5; else if (n === 'irritated' || n === 'smug' || n === 'gloating') f -= 0.4;
  return f;
}
// Called from spawnRow: lays the pending move's row. Returns true when the row is taken.
function directorRow(s) {
  const mv = s.move, { r } = s, L = r.lanes;
  if (!mv || s.race) return false;
  s.move = null;
  const cl = s.closed || 0, mineLo = cl, mineHi = L - 1 - cl;
  if (s.known && !s.known.has(mv) && mv !== 'lorry') { // the first time you meet a move it comes alone, on a quiet road, so you can learn its tell
    s.known.add(mv); s.learned = (s.learned || 0) + 1; s.lesson = { mv, until: s.t + 4.5 }; s.quietMax += 3; emit(s, 'learn', { what: mv });
  }
  if (threat(s, mv)) return false;
  if (mv === 'highbeams') { // a car with its high beams on, glaring; a car with no lights at all hides in the glare
    const i = clamp(laneOf(s, s.me.x) + (s.rng() < 0.5 ? -1 : 1), 0, L - 1), c = makeCar(s, 'slate', i); c.blind = true; s.cars.push(c);
    const j = clamp(i + (i > laneOf(s, s.me.x) ? -1 : 1), 0, L - 1); if (j !== i) { const b = makeCar(s, 'black', j); b.y = c.y - c.h * 1.6; s.cars.push(b); }
    emit(s, 'threat', { what: 'highbeams' }); return true;
  }
  if (mv === 'feint') { // a van blinks toward you, then goes the other way (or nowhere)
    const i = clamp(laneOf(s, s.me.x) + (s.rng() < 0.5 ? -1 : 1), 0, L - 1), c = makeCar(s, 'yellow', i); c.feint = s.rng() < 0.6 ? 'away' : 'stay'; s.cars.push(c);
    emit(s, 'threat', { what: 'feint' }); return true;
  }
  if (mv === 'trail') { s.trail = { rows: 4, n: 0, of: 0, got: 0 }; emit(s, 'act', { what: 'trail' }); s.nextOpen = mineLo + Math.floor(s.rng() * (mineHi - mineLo + 1)); return false; }
  if (mv === 'parting') { s.partAt = s.t; emit(s, 'act', { what: 'parting' }); return false; }
  if (mv === 'swap') { if ((s.words.swap ?? 0) >= 0) s.forceSwap = true; return false; }
  if (mv === 'pullout') {
    const lane = s.me.x < r.x + r.w / 2 ? mineLo : mineHi; // the kerb on your side of the road
    const c = makeCar(s, 'amber', lane); c.plan = null; c.cruise = 0; c.parked = true; s.cars.push(c);
    emit(s, 'act', { what: 'pullout' });
    return false;
  }
  if (mv === 'lorry') {
    s.bigDone = true;
    const lanes = L - 2 * cl - 2, w = r.lane * lanes, h = r.lane * 0.95;
    const mid = r.x + r.w / 2 - w / 2, f = friendliness(s), meLeft = s.me.x < r.x + r.w / 2;
    const towardMe = f < -0.2 ? true : f > 0.2 ? false : s.rng() < 0.5;
    let dir = (meLeft === towardMe) ? -1 : 1; // -1: it skids left
    if (!s.race && s.grain && s.grain.lorrySide) dir = -s.grain.lorrySide; // the safe grain: the gap opens on the line's side
    const c = makeCar(s, 'slate', 0);
    Object.assign(c, { kind: 'lorry', w, h, x: mid, baseX: mid, y: -h - 40, own: T.ONCOMING * 0.3, inset: 4, skidDir: dir, skidTo: mid + dir * r.lane, targetX: null, g: 0 });
    c.spin = 0.45 * -dir; // it comes in still turning
    for (const k of s.cars) if (!k.special && !k.flung && k.y < s.H * 0.25 && k.y > -300) fling(s, k, k.x + k.w / 2 + (s.rng() - 0.5) * 20, 0.6); // the pileup it left behind
    s.cars.push(c);
    s.bigWarn = null;
    emit(s, 'setpiece', { what: 'lorry', dir });
    s.rowAcc -= T.ROW_GAP * 0.6; // a little room after it
    return true;
  }
  return false;
}
// the gold path: coins down the gap of the next rows, joined by a line between them, moving with the traffic
function trailRow(s, open) {
  const t = s.trail, { r } = s, L = r.lanes, half = Math.floor(L / 2), cl = s.closed || 0;
  const lo = cl, hi = L - 1 - cl;
  if (open < lo || open > hi) open = clamp(t.lastLane ?? lo, lo, hi);
  const step = s.rng() < 0.5 ? -1 : 1, next = clamp(open + step, lo, hi);
  s.nextOpen = next === open ? clamp(open - step, lo, hi) : next; // it weaves a lane at a time
  const x = r.x + r.lane * (open + 0.5), y = -r.lane * 1.2, rad = r.lane * 0.2;
  const add = (cx, cy) => { s.pickups.push({ kind: 'coin', x: cx, y: cy, rad, own: T.ONCOMING, trail: t }); t.of++; };
  add(x, y);
  if (t.n + 1 < t.rows) { // two more coins lead up to the next row's gap (still off screen), so it reads as a path
    const nx = r.x + r.lane * (s.nextOpen + 0.5), D = T.ROW_GAP * (s.speed + T.ONCOMING) / s.speed;
    for (let k = 1; k <= 2; k++) add(x + (nx - x) * k / 3, y - D * k / 3);
  }
  t.lastLane = open;
  if (++t.n >= t.rows) { t.done = true; s.trailEnd = s.t; s.trail = null; }
  return open;
}
function coin(s, v, p) {
  if (v.id !== 'me') return;
  s.coinN = (s.coinN || 0) + 1; s.bonus += 2;
  const t = p.trail; t.got++;
  emit(s, 'coin', { x: p.x, y: p.y, n: t.got, of: t.of });
  if (t.done && t.got === t.of) { s.bonus += 12; emit(s, 'trailAll', { n: t.of }); }
}

// ---- The road's mood inside a run (one road): quick, visible reactions to what you just did ----
function feel(s, name, dur) {
  const f = s.feel;
  if (f && f.name === 'surprised' && s.t - f.t0 < 0.6 && name !== 'surprised') { s.feelNext = [name, dur]; return; }
  s.feel = { name, t0: s.t, dur };
  emit(s, 'feel', { mood: name });
}
function feelTick(s, dt) {
  const me = s.me, wrong = hotAt(s, me.x);
  const angry = (s.words.frown || 0) > 0, friendly = (s.words.smile || 0) > 0;
  for (const e of s.events) {
    if (e.type === 'close' && e.who === 'me') {
      if (e.streak >= 3) feel(s, 'surprised', 1.2);
      else if (e.wrong || !friendly) feel(s, 'irritated', 1.8);
      else feel(s, 'surprised', 0.9);
    }
    if (e.type === 'shieldPop' && e.who === 'me') feel(s, 'gloating', 2.5);
    if (e.type === 'rageSurvived') { feel(s, 'surprised', 1.2); s.feelNext = ['sulking', 4]; }
    if (e.type === 'passBest') feel(s, 'surprised', 1.5);
    if (e.type === 'act') { if (e.what === 'parting') feel(s, 'warming', 3); else if (e.what === 'pullout') s.smugAt = s.t; }
    if (e.type === 'trailAll') feel(s, 'warming', 3);
    if (e.type === 'bluff' || e.type === 'feinted') feel(s, 'smug', 2.5);
    if (e.type === 'hushEnd') feel(s, 'gloating', 2);
    if (e.type === 'setpieceSurvived') feel(s, 'surprised', 1.4);
  }
  if (s.read.panic > (s.panicSeen || 0)) { s.panicSeen = s.read.panic; if (angry || s.t - (s.smugAt ?? -99) < 6) feel(s, 'smug', 2.5); }
  if (wrong && !s.wasWrong && s.t > 2) feel(s, 'irritated', 2);
  s.wasWrong = wrong;
  // kindness: on your own side, smooth hands, no shaving
  const kind = !wrong && Math.abs(s.read.vel) < 0.7 && s.t - Math.max(me.lastNm, 0) > 3;
  s.kindT = kind ? (s.kindT || 0) + dt : 0;
  if (s.kindT > 6) { s.kindT = 0; feel(s, angry && !s.sulked ? 'sulking' : 'warming', 3); if (angry) s.sulked = true; }
  const f = s.feel;
  if (f && s.t - f.t0 > f.dur) { s.feel = null; if (s.feelNext) { const [n, d] = s.feelNext; s.feelNext = null; feel(s, n, d); } }
  s.feelTemper = s.feel ? (MOODS[s.feel.name].temper || 0) * Math.min(1, (s.t - s.feel.t0) * 4) : 0;
}

// A summary of a run: what the profile, the dial and the (opt-in, anonymous) run log keep.
export function summary(s) {
  const R = s.read;
  return {
    mode: s.mode, seconds: Math.round(s.t), metres: Math.round(s.race ? prog(s, s.me) : s.dist + s.bonus),
    cause: s.cause, closeCalls: s.closeN, bestStreak: s.bestStreak, crashes: s.me.hits,
    tension: Math.round((R.n ? R.tensionSum / R.n : 0) * 100) / 100, panic: R.panic,
    dial: Math.round(s.dial * 100) / 100,
    rage: s.rage ? { attacks: s.rage.attacks, survived: s.rage.n, kind: s.rage.kind } : null,
    grain: grainSummary(s), road: roadSummary(s), margin: s.mode === 'cpu' && s.rivals[0] ? Math.round(prog(s, s.me) - prog(s, s.rivals[0])) : undefined,
    sleep: s.sleep ? (s.cause === 'sleep' ? 'done' : s.cause ? 'crash' : 'quit') : undefined, // idea/safe-grain: share of the run spent on the grain, and how often the road caught you
    winner: s.winner, styleAvg: s.t ? Math.round((s.styleSum || 0) / s.t * 100) / 100 : 0, wrongShare: s.t ? Math.round((s.wrongT || 0) / s.t * 100) / 100 : 0,
  };
}

// ---- Sleep (idea/sleep): the road winds you down instead of hooking you ----
// p goes 0 -> 1 over T.SLEEP.S seconds: the road slows to a crawl, the chain and its boost are gone, rows come one car
// at a time and then not at all, the oncoming cars ease off, nothing can kill you. At p = 1 the run is over.
export function startSleep(s) {
  if (s.race || s.sleep) return;
  s.sleep = { from: s.t, v0: s.speed };
  s.rage = null; s.trail = null; s.move = null; s.threat = null; s.pickupDue = false; s.nextPickupT = Infinity;
  emit(s, 'sleepStart');
}
export function sleepP(s) { return s.sleep ? clamp((s.t - s.sleep.from) / T.SLEEP.S, 0, 1) : 0; }
const ease = (p) => 1 - (1 - p) * (1 - p); // most of the slowing early, a long gentle tail
function sleepTick(s, dt) {
  const p = sleepP(s), S = s.sleep;
  s.boost = 0; s.me.streak = 0;
  s.speed = S.v0 + (T.SLEEP.MIN - S.v0) * ease(p); s.base = s.speed;
  for (const c of s.cars) if (!c.special && c.kind !== 'amber' && c.own > 0) c.own = Math.min(c.own, T.ONCOMING * (1 - 0.7 * p));
  if (p >= 1) { s.over = true; s.cause = 'sleep'; emit(s, 'asleep'); }
}
function sleepRow(s) {
  const p = sleepP(s), L = s.r.lanes;
  if (p > 0.85) return; // the last stretch: an empty road
  const n = s.rng() < 1 - p * 1.1 ? (p < 0.3 && s.rng() < 0.4 ? 2 : 1) : 0;
  const used = new Set();
  for (let k = 0; k < n; k++) {
    let ln = Math.floor(s.rng() * L);
    if (used.has(ln)) continue; used.add(ln);
    const c = makeCar(s, 'slate', ln); c.own *= 1 - 0.7 * p; s.cars.push(c);
  }
}
