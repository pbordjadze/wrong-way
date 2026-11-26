// The rules of the road. No DOM and no clock of its own: main.js (and the bot harness in test/) call
// step() with a fixed dt. Traffic draws only from seeded generators, so two phones given the same seed
// see the same road; nothing a player does feeds back into those generators.
import { T, KINDS, POWERUP_POOL } from './config.js';
import { MOODS } from './road-language.js';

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
export function newRun({ mode, W, seed, road = null, startSpeed = null, sectionSeed = null, dial = 1, cross = T.CROSS, rageWon = 0, best = 0, skill = 'good', side = 0 }) {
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
  };
  // two-way road (idea/temper): a yellow line down the middle; your side is left or right, nothing says which
  if (!race) s.mySide = s.rng() < 0.5 ? 'left' : 'right';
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
  if (!s.race) { s.me.y = s.H - s.me.h / 2 - Math.max(26, s.H * 0.06); return; }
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
  if (kind === 'white') { c.own = T.ONCOMING * (2.4 + c.g * 1.2); c.y -= 260; }
  if (kind === 'tank') { c.own = -s.speed * 0.45; c.fireT = 1; }
  if (kind === 'amber') {
    c.cruise = 0.5 + cr() * 0.15; c.own = -s.speed * c.cruise; c.y = -h - 10;
    const roll = cr();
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
  if (!s.race && !s.moment && ((swap > 0 && s.dist > 160 && s.rowN % Math.round(26 - 14 * swap) === 0) || s.forceSwap)) {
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
  if (s.nextOpen === null) s.nextOpen = Math.floor(s.rng() * L);
  let open = clamp(Math.min(L - 1, s.nextOpen), s.closed || 0, L - 1 - (s.closed || 0));
  s.nextOpen = Math.floor(s.rng() * L);
  if (s.trail) open = trailRow(s, open);
  const fill = Math.min((T.FILL_MIN + ((s.speed - T.START_SPEED) / (T.MAX_SPEED - T.START_SPEED)) * (T.FILL_MAX - T.FILL_MIN)) * s.dial, T.FILL_CAP);
  const skip = new Set([open]);
  for (let i = 0; i < (s.closed || 0); i++) { skip.add(i); skip.add(L - 1 - i); }
  if (s.words.breathing && s.rng() < s.words.breathing) { const n = open + (open > L / 2 ? -1 : 1); if (n >= 0 && n < L) skip.add(n); } // room to breathe
  const busy = 0.75 + 0.6 * s.style; // aggressive driving: crazy traffic; defensive: a quiet road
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
    if (s.rng() < Math.min(T.FILL_CAP, fill * busy) || (placed === 0 && i === L - 1)) {
      const k = blackOK && s.rng() < 0.12 ? 'black' : pickKind(s);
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
  const { r } = s, me = s.me, ahead = c.y + c.h < me.y - me.h / 2 - 40;
  if (c.kind === 'amber') {
    if (c.parked && !c.pulled && c.y > s.H * 0.22) { // it waited at the kerb; now it pulls out into your lane
      c.signalT ??= s.t; const h = Math.floor(r.lanes / 2), mine = clamp(Math.floor((me.x - r.x) / r.lane), s.mySide === 'left' ? 0 : h, s.mySide === 'left' ? h - 1 : r.lanes - 1);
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
    const maxMoves = c.g > 0.6 ? 2 : 1;
    if (c.targetX === null && c.moves < maxMoves && ahead && c.y > s.H * (0.05 + c.moves * 0.22)) {
      if (c.blink === 0) {
        const step = c.g > 0.4 && c.r() < 0.5 ? 2 : 1;
        let dir = c.r() < 0.5 ? -1 : 1;
        if (c.lane + dir * step < 0 || c.lane + dir * step >= r.lanes) dir = -dir;
        c.dir = dir; c.step = step; c.blink = 1e-4;
      }
      c.blink += dt;
      if (c.blink > 0.7 - c.g * 0.3 && blocked(s, c, r.x + r.lane * (c.lane + c.dir * c.step + 0.5) - c.w / 2, 2.5)) { c.blink = 0; c.moves++; } // lane taken: it stays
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
  // temper: an angry car leans toward you as it comes; a calm one eases away and gives you room
  if (!s.race && !c.rage && ['slate', 'teal', 'white'].includes(c.kind) && ahead && c.y > 0) {
    const toward = Math.sign(me.x - (c.x + c.w / 2)), lean = (c.temper - 0.5) * 2;
    if (Math.abs(lean) > 0.3) c.x += toward * lean * r.lane * 0.35 * dt;
  }
  c.honk = Math.max(0, c.honk - dt);
  c.tOff = Math.max(-0.5, c.tOff - dt * 0.05); // a honk's grudge fades
  c.temper = clamp(s.style + c.tOff + ((s.words.frown || 0) - (s.words.smile || 0)) * 0.6 + (s.feelTemper || 0), 0, 1);
  if (s.words.honk && ahead && c.y > s.H * 0.15 && c.honk <= 0 && c.r() < s.words.honk * dt * 0.6) { c.honk = 0.7; emit(s, 'npcHonk', { x: c.x + c.w / 2 }); }
  c.x = clamp(c.x, r.x + 2, r.x + r.w - c.w - 2);
}
// Solid traffic: cars never run into each other (Paul, playing Temper: "NPC cars just shouldn't ever collide").
// When one is about to catch another, the car going your way moves over a lane if there's room (staying on its side
// of the line), else the catching car moves over, else it brakes in behind and leans on the horn.
// Would car c at x touch another car (within `ylen` of its length, above or below)?
function blocked(s, c, x, ylen = 1.15) {
  return s.cars.some((k) => k !== c && !k.flung && k.x < x + c.w && k.x + k.w > x && Math.abs((k.y + k.h / 2) - (c.y + c.h / 2)) < (c.h + k.h) / 2 * ylen);
}
function laneFree(s, c, lane) {
  const L = s.r.lanes, half = Math.floor(L / 2);
  if (lane < 0 || lane >= L) return false;
  if (s.mySide && (lane < half) !== (c.lane < half)) return false; // nobody crosses the yellow line
  return !s.cars.some((k) => k !== c && !k.flung && Math.abs(k.x + k.w / 2 - (s.r.x + s.r.lane * (lane + 0.5))) < s.r.lane * 0.8 && Math.abs(k.y - c.y) < c.h * 2.4);
}
function moveOver(s, c) {
  for (const d of c.r() < 0.5 ? [-1, 1] : [1, -1]) {
    if (!laneFree(s, c, c.lane + d)) continue;
    c.lane += d; c.targetX = s.r.x + s.r.lane * (c.lane + 0.5) - c.w / 2; c.baseX = c.targetX; c.signal = d; c.signalT = s.t;
    emit(s, 'dodge', { x: c.x + c.w / 2 });
    return true;
  }
  return false;
}
function solidTick(s, dt) {
  const cars = s.cars.filter((c) => !c.flung && c.kind !== 'tank' && !c.rage);
  const lorry = cars.find((c) => c.kind === 'lorry');
  for (const a of cars) for (const b of cars) {
    if (a === b || a.y >= b.y) continue; // a is above b
    if (a.x + a.w * 0.95 < b.x || a.x + a.w * 0.05 > b.x + b.w) continue;
    const gap = b.y - (a.y + a.h), close = a.own - b.own; // > 0: a is catching b
    if (close <= 0 || gap / close > 1.3) continue;
    if (!a.solved) {
      a.solved = true;
      const first = b.kind === 'amber' ? b : a.kind === 'amber' ? a : b, second = first === a ? b : a;
      if ((first.targetX === null && moveOver(s, first)) || (second.targetX === null && moveOver(s, second))) continue;
    }
    if (gap < a.h * 0.5) { // nowhere to go: a brakes in behind b
      if (a.kind === 'amber') a.cruise = b.kind === 'amber' ? b.cruise : 0; else a.own = b.own;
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
  const half = s.r.x + Math.floor(s.r.lanes / 2) * s.r.lane, wrong = v.id === 'me' && s.mySide && ((s.mySide === 'left') !== (v.x < half));
  const pay = Math.round(Math.min(8, 2 + v.streak) * (1 + s.heat) * (wrong ? 2 : 1)); // baited: up to double; the wrong side doubles it again
  if (v.id === 'me') {
    s.closeN++; s.bestStreak = Math.max(s.bestStreak, v.streak);
    if (s.rage && s.rage.phase === 'calm') s.rage.anger += T.RAGE.close * s.dial;
  }
  if (v.id === 'me') { s.style = Math.min(1, s.style + 0.12); c.honk = 0.7; c.tOff = Math.min(0.6, c.tOff + 0.4); }
  if (s.race) v.lost -= pay; else s.bonus += pay;
  emit(s, 'close', { who: v.id, wrong: !!wrong, streak: v.streak, x: c.x + c.w / 2, side: c.x + c.w / 2 > v.x ? 1 : -1 });
}

function crash(s, v, hit) {
  if (hit.kind !== 'shell' && hit.kind !== 'tank' && hit.flung === undefined && hit.y !== undefined) fling(s, hit, v.x, 0.8);
  if (v.shield) { v.shield = false; v.inv = T.SHIELD_INV; emit(s, 'shieldPop', { who: v.id }); return; }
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
  const half = s.r.x + Math.floor(s.r.lanes / 2) * s.r.lane, wrong = s.mySide && ((s.mySide === 'left') !== (x < half));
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
      const kinds = ['zigzag', 'hunt', 'squeeze'];
      R.kind = kinds[(R.n + s.rageWon) % 3];
      if (rageLevel(s) >= 3 && s.rng() < 0.4) R.kind = kinds[Math.floor(s.rng() * 3)];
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
      R.phase = 'calm'; R.lastEnd = s.t; R.n++;
      s.bonus += bonus;
      emit(s, 'rageSurvived', { level: lvl, bonus });
    }
  }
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
  else s.speed = Math.min(T.MAX_SPEED, s.speed + T.ENDLESS_RAMP * s.dial * Math.max(0.3, 1 - (s.speed - T.START_SPEED) / 700) * dt);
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
    c.y += (s.speed + c.own) * dt;
  }
  solidTick(s, dt);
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
  if (input && input.bot) { me.bot ||= { skill: input.bot, aim: me.x, next: 0 }; tx = botTarget(s, me, dt); }
  readThumb(s, tx, dt);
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
  if (s.rage) rageTick(s, dt);
  if (!s.race && s.mySide) { directorTick(s, dt); feelTick(s, dt); }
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
  if (!s.move && !s.bigDone && s.dist > s.bigAt && !(s.rage && s.rage.anger > 0.85)) s.move = 'lorry';
  if (!s.move && s.t > 5 && s.t - (s.lastBeat ?? 0) > s.quietMax) {
    const f = friendliness(s), x = s.rng();
    s.move = f > 0.25 ? (x < 0.55 ? 'trail' : x < 0.8 ? 'parting' : 'swap')
      : f < -0.25 ? (x < 0.4 ? 'pullout' : x < 0.8 ? 'swap' : 'trail')
      : (x < 0.4 ? 'trail' : x < 0.7 ? 'swap' : 'pullout');
    s.quietMax = 7 + s.rng() * 4;
    s.lastBeat = s.t; // don't pile moves up while this one arrives
  }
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
  if (!mv || s.race || !s.mySide) return false;
  s.move = null;
  const half = Math.floor(L / 2), cl = s.closed || 0, mineLo = s.mySide === 'left' ? cl : half, mineHi = s.mySide === 'left' ? half - 1 : L - 1 - cl;
  if (mv === 'trail') { s.trail = { rows: 4, n: 0, of: 0, got: 0 }; emit(s, 'act', { what: 'trail' }); s.nextOpen = mineLo + Math.floor(s.rng() * (mineHi - mineLo + 1)); return false; }
  if (mv === 'parting') { s.partAt = s.t; emit(s, 'act', { what: 'parting' }); return false; }
  if (mv === 'swap') { if ((s.words.swap ?? 0) >= 0) s.forceSwap = true; return false; }
  if (mv === 'pullout') {
    const lane = s.mySide === 'left' ? mineLo : mineHi;
    const c = makeCar(s, 'amber', lane); c.plan = null; c.cruise = 0; c.parked = true; s.cars.push(c);
    emit(s, 'act', { what: 'pullout' });
    return false;
  }
  if (mv === 'lorry') {
    s.bigDone = true;
    const lanes = L - 2 * cl - 2, w = r.lane * lanes, h = r.lane * 0.95;
    const mid = r.x + r.w / 2 - w / 2, f = friendliness(s), meLeft = s.me.x < r.x + r.w / 2;
    const towardMe = f < -0.2 ? true : f > 0.2 ? false : s.rng() < 0.5;
    const dir = (meLeft === towardMe) ? -1 : 1; // -1: it skids left
    const c = makeCar(s, 'slate', 0);
    Object.assign(c, { kind: 'lorry', w, h, x: mid, baseX: mid, y: -h - 40, own: T.ONCOMING * 0.3, inset: 4, skidDir: dir, skidTo: mid + dir * r.lane, targetX: null, g: 0 });
    s.cars.push(c);
    emit(s, 'setpiece', { what: 'lorry', dir });
    s.rowAcc -= T.ROW_GAP * 0.6; // a little room after it
    return true;
  }
  return false;
}
// the gold path: coins down the gap of the next rows, joined by a line between them, moving with the traffic
function trailRow(s, open) {
  const t = s.trail, { r } = s, L = r.lanes, half = Math.floor(L / 2), cl = s.closed || 0;
  const lo = s.mySide === 'left' ? cl : half, hi = s.mySide === 'left' ? half - 1 : L - 1 - cl;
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
  const me = s.me, half = s.r.x + Math.floor(s.r.lanes / 2) * s.r.lane, wrong = (s.mySide === 'left') !== (me.x < half);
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
    winner: s.winner, styleAvg: s.t ? Math.round((s.styleSum || 0) / s.t * 100) / 100 : 0, wrongShare: s.t ? Math.round((s.wrongT || 0) / s.t * 100) / 100 : 0,
  };
}
