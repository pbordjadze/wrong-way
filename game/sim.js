// The rules, with no DOM and no clock: main.js and the bots in test/ call step(s, dt) with a fixed dt.
// z is distance ahead of you; everything oncoming moves toward z = 0. The road is laid from its own seeded
// generator, so the same seed gives everyone the same formations however they drive.
import { T, KINDS, PAY, PLACES, TWISTS, FORMS, CARS, ROAD_L, ROAD_R, LANES, LANE, laneX, W, PX_PER_M } from './tune.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * clamp(k, 0, 1);
export function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// mode: 'drive' (five places, then home), 'forever' (no home, once you've been), 'daily' (the same road for everyone that day), 'duel' (75 seconds).
export function newRun({ mode = 'drive', seed = 1, car = 'hatch', place = 0, lesson = false, best = 0, twist = null, paint = null, extras = null } = {}) {
  const k = CARS.find((c) => c.id === car) || CARS[0];
  const s = {
    mode, seed, car: k, rng: seeded(seed), phys: seeded(seed ^ 0x5bd1e995), t: 0, dist: 0, startPlace: place,
    v: T.BASE[0], cars: [], events: [], nextId: 1,
    me: { x: W / 2, tx: W / 2, w: (k.w || 30) - 2, h: (k.h || 56) - 6, vx: 0, lives: k.lives || 0, inv: 0, dead: false, spin: 0 },
    place, placeStart: 0, loop: 0, placeT: 0, leg: 'road', wallN: 0, gapPx: 520, forms: 0, last: [], signs: 0, nextSign: 260,
    lead: 1, chain: 0, chainT: 0, bestChain: 0, burn: 0, burnAt: T.BURN_AT, burns: 0,
    pay: 0, wrecks: 0, flinches: 0, shaves: 0, kicks: 0, kickHits: 0, bestPile: 0, piles: new Map(), pileN: 0, byKind: {}, longest: 0, closest: 9, boomN: 0, wallsDown: 0,
    lesson: lesson ? 0 : null, finished: false, over: false, cause: null, overT: 0, stall: 0, home: null, crashes: 0, placesDone: 0,
    best, beat: false, paint, extras: extras || {}, revived: 0, upd: null, updAt: T.UPDATE.first, vipIn: T.VIP_EVERY[0], rowN: 0, updates: 0, twist: TWISTS.find((w) => w.id === twist) || null,
  };
  if (mode === 'duel') { s.place = 1; s.gapPx = 520; }
  if (s.twist?.updates) s.updAt *= s.twist.updates;
  s.dist0 = PLACES.slice(0, place).reduce((a, p) => a + p.m, 0); // a later place starts at its own speed
  return s;
}
export const emit = (s, type, d = {}) => { s.events.push({ type, ...d }); };
export const metres = (s) => s.dist / PX_PER_M;
export const mult = (s) => Math.min(T.X_MAX, 1 + Math.floor(s.chain / T.CHAIN_PER_X)) * (s.burn > 0 ? 2 : 1);
const hard = (s) => metres(s) + s.dist0;

// ---- laying the road ----
function add(s, kind, x, z, extra = {}) {
  const K = KINDS[kind];
  const c = { id: s.nextId++, kind, x, z, w: K.w, h: K.h, vx: 0, own: T.ONCOMING, a: 0, va: 0, state: 'drive', fear: 0, age: 0,
    looseT: 0, pile: 0, seed: Math.floor(s.phys() * 1e6), ...extra };
  if (kind === 'lorry' || kind === 'tanker') c.own = T.ONCOMING * 0.85;
  if (kind === 'enforcer') c.own = T.ONCOMING * 1.25;
  s.cars.push(c);
  return c;
}
const LETTER = { p: 'pod', j: 'jumpy', L: 'lorry', T: 'tanker', e: 'enforcer', c: 'cop' };
function layRows(s, rows, flip, z0, rowGap, extra) {
  let z = z0; const sw = extra ? null : s.twist?.swap, vip = !extra && --s.vipIn <= 0 && s.lesson === null;
  for (let r = rows.length - 1; r >= 0; r--) {
    const row = flip ? [...rows[r]].reverse().join('') : rows[r];
    let tall = 60; const id = ++s.rowN;
    for (let i = 0; i < LANES; i++) {
      let ch = row[i]; if (sw && ch === sw[0] && s.rng() < sw[1 + 1]) ch = sw[1];
      let k = LETTER[ch];
      if (!k) continue;
      if (vip && s.vipIn <= 0 && k === 'pod' && s.rng() < 0.5) { k = 'vip'; s.vipIn = Math.round((T.VIP_EVERY[0] + s.rng() * (T.VIP_EVERY[1] - T.VIP_EVERY[0])) * (s.twist?.vip || 1)); emit(s, 'vip'); }
      tall = Math.max(tall, KINDS[k].h);
      const jig = k === 'cop' ? 0 : (s.rng() - 0.5) * 22;
      add(s, k, laneX(i), z + KINDS[k].h / 2 + jig, { row: id, ...extra });
    }
    const able = s.cars.filter((c) => c.row === id && KINDS[c.kind].yields); // the one that never gets the update
    if (able.length) able[Math.floor(s.rng() * able.length)].old = true;
    z += tall + rowGap;
  }
  return z - rowGap - z0;
}
function layRoad(s) {
  const P = PLACES[s.place], m = metres(s) - s.placeStart;
  // the first drive ever: three set pieces that teach the one rule by letting it happen to you
  if (s.lesson !== null && s.lesson < 4) {
    const L = [['..pp..'], ['pppppp'], ['.p.pp.', 'pp..pp'], ['pLppLp']][s.lesson++];
    const len = layRows(s, L, false, T.SPAWN_Z, 90);
    s.gapPx = len + 470;
    return;
  }
  if (s.mode !== 'duel' && m >= P.m) { s.leg = 'clear'; s.gapPx = 620; return; }
  const k = clamp(m / P.m, 0, 1);
  // a kind that belongs to this place arrives gently: the first form of the new tier early on, then more of them
  let [lo, hi] = P.tiers;
  if (m < 170) hi = lo; // each place starts with what you already know
  if (s.mode === 'duel') { lo = 0; hi = 1 + Math.floor((s.t / T.DUEL_S) * 4); }
  if (s.loop) { lo = 3; hi = 5; }
  const tier = s.rng() < 0.15 + 0.35 * k ? hi : lo + Math.floor(s.rng() * (hi - lo + 1));
  const pool = FORMS.map((f, i) => [f, i]).filter(([f, i]) => f.tier === tier && !s.last.includes(i));
  const [f, i] = pool[Math.floor(s.rng() * pool.length)];
  s.last = [i, ...s.last].slice(0, 5);
  const rowGap = lerp(125, 140, hard(s) / 6000); // further apart as you get faster, so the time between them shrinks slowly
  const len = layRows(s, f.rows, s.rng() < 0.5, T.SPAWN_Z, rowGap);
  s.forms++;
  const breath = s.forms % 5 === 0 ? 170 : 0; // every fifth, a breath
  s.gapPx = len + lerp(280, 235, hard(s) / 6000) + breath;
}
function layWall(s) {
  const P = PLACES[s.place], walls = P.walls;
  if (s.wallN < walls.length) {
    if (s.wallN === 0) emit(s, 'wall', { n: walls.length });
    layRows(s, [walls[s.wallN]], false, T.SPAWN_Z + (s.wallN === 0 ? 240 : 0), 0, { own: 0, wall: s.pileN + 1000 + s.wallN });
    s.wallN++;
    s.gapPx = s.wallN < walls.length ? s.v * 1.5 : s.v * 0.6 + T.SPAWN_Z + 240;
    return;
  }
  // through
  s.placesDone++;
  emit(s, 'through', { place: s.place });
  s.placeStart = metres(s); s.placeT = 0; s.wallN = 0; s.leg = 'road'; s.lead = 1; s.nextSign = metres(s) + 260;
  if (!s.loop && s.place === PLACES.length - 1) {
    if (s.mode === 'drive') { startHome(s); return; }
    s.loop = 1; s.place = 0;
  } else if (s.loop) { s.loop++; s.place = Math.floor(s.rng() * PLACES.length); } else s.place++;
  s.gapPx = 160;
}

// ---- one step ----
export function step(s, dt) {
  s.t += dt; s.placeT += dt;
  if (s.home) return stepHome(s, dt);
  const me = s.me;
  if (s.over || me.dead) {
    s.overT += dt;
    s.v *= Math.exp(-dt * 2.2);
    me.spin += dt * 7 * Math.exp(-s.overT * 1.6); me.x = clamp(me.x + me.vx * dt, ROAD_L + 14, ROAD_R - 14); me.vx *= Math.exp(-dt * 3);
  } else {
    // you
    const want = clamp(me.tx, ROAD_L + me.w / 2, ROAD_R - me.w / 2), px = me.x;
    me.x += clamp(want - me.x, -T.STEER * dt, T.STEER * dt);
    me.vx = (me.x - px) / dt;
    me.inv = Math.max(0, me.inv - dt); s.stall = Math.max(0, s.stall - dt);
    const goal = ((lerp(T.BASE[0], T.BASE[1], hard(s) / T.RAMP_M) + s.loop * 14) * (s.twist?.speed || 1) + Math.min(T.CHAIN_V_MAX, s.chain * T.CHAIN_V)) * (s.car.speed || 1) * (s.stall > 0 ? 0.35 : 1) * (s.burn > 0 ? 1.12 : 1);
    s.v += (goal - s.v) * Math.min(1, dt * (goal > s.v ? 1.6 : 2.6));
    update(s, dt);
    // the chain, the burn, the police
    if (s.burn > 0) { s.burn -= dt; s.chainT = Math.max(s.chainT, 0.9); if (s.burn <= 0) { s.burn = 0; me.inv = 0.5; emit(s, 'burnEnd'); } }
    if (s.chain > 0) { s.chainT -= dt; if (s.chainT <= 0) { if (s.chain >= 5) emit(s, 'chainLost', { n: s.chain }); s.chain = 0; s.burnAt = T.BURN_AT + s.burns * T.BURN_STEP; } }
    if (s.mode !== 'duel' && s.leg === 'road' && s.burn <= 0 && s.upd?.phase !== 'on' && s.t > T.COPS_FROM_S && !(s.lesson !== null && s.lesson < 4)) {
      const was = s.lead;
      s.lead -= dt * lerp(T.DRAIN[0], T.DRAIN[1], hard(s) / T.DRAIN_M);
      if (was > 0.38 && s.lead <= 0.38) emit(s, 'cops');
      if (s.lead <= 0) { s.lead = 0; die(s, 'busted'); }
    }
  }
  const moved = s.v * dt;
  s.dist += moved;
  s.gapPx -= moved + T.ONCOMING * dt * 0.6;
  if (s.gapPx <= 0 && !me.dead && !s.over) {
    if (s.leg === 'road') layRoad(s); else layWall(s);
    if (s.leg === 'clear') s.leg = 'wall';
  }
  if (s.mode === 'duel' && !s.over && s.t >= T.DUEL_S) { s.over = true; s.cause = 'time'; emit(s, 'over'); }
  if (!me.dead && !s.home && metres(s) > s.nextSign && s.leg === 'road') { s.nextSign += 300; emit(s, 'sign', { n: s.signs++, place: s.place }); }

  // everyone else
  for (const c of s.cars) drive(s, c, dt);
  collide(s, dt);
  if (!me.dead && !s.over) meet(s);
  else if (me.dead) for (const c of s.cars) { // nobody can stop in time: the last pileup is on you
    if (c.state === 'wreck' || Math.abs(c.x - me.x) > (c.w + me.w) / 2 || Math.abs(c.z) > (c.h + me.h) / 2) continue;
    c.own = -s.v; c.vx = (Math.sign(c.x - me.x) || 1) * 120 / KINDS[c.kind].mass; c.va = Math.sign(c.vx) * 3; c.pile = c.pile || s.lastPile; wreck(s, c, c);
  }
  s.cars = s.cars.filter((c) => c.z > -330 && c.z < 2200);
}

// Would it break if you pointed at it? (Not lorries, nor anyone installing an update.)
export const yields = (s, c) => s.burn > 0 || (KINDS[c.kind].yields && !(s.upd?.phase === 'on' && !c.old && c.wall === undefined));
function update(s, dt) {
  const U = T.UPDATE, u = s.upd;
  if (!u) {
    if (s.t < s.updAt || s.leg !== 'road' || s.burn > 0 || s.mode === 'duel' || (s.place === 0 && s.mode === 'drive' && !s.loop) || (s.lesson !== null)) return;
    s.upd = { phase: 'warn', t: U.warn, len: U.warn }; emit(s, 'update', { phase: 'warn' }); return;
  }
  u.t -= dt;
  if (u.t > 0) return;
  const next = { warn: 'on', on: 'after', after: null }[u.phase];
  if (next) { s.upd = { phase: next, t: U[next], len: U[next] }; if (next === 'after') s.updates++; } else { s.upd = null; s.updAt = s.t + (U.every[0] + s.phys() * (U.every[1] - U.every[0])) * (s.twist?.updates || 1); }
  emit(s, 'update', { phase: next });
}

function drive(s, c, dt) {
  c.age += dt; c.looseT += dt;
  const me = s.me, K = KINDS[c.kind], rel = Math.max(60, s.v + c.own), ttc = (c.z - (c.h + me.h) / 2) / rel;
  if (c.state === 'drive') {
    // follow the one in front, and stop for wrecks
    let own = c.own0 ??= c.own;
    if (!me.dead) for (const o of s.cars) {
      if (o === c || o.z >= c.z || Math.abs(o.x - c.x) > (o.w + c.w) / 2) continue;
      const gap = c.z - o.z - (c.h + o.h) / 2;
      if (gap < 46) own = Math.min(own, Math.max(0, o.own));
    }
    c.own += (own - c.own) * Math.min(1, dt * 5);
    const live = !me.dead && !s.over, burning = s.burn > 0, after = s.upd?.phase === 'after';
    if (s.upd?.phase === 'on' && !c.old && K.yields && c.wall === undefined) { c.own *= Math.exp(-dt * 6); c.fear = 0; }
    else if (live && (K.yields || burning) && c.z > 0) {
      const wall = c.wall !== undefined;
      const aimed = Math.abs(c.x - me.x) < ((c.w + me.w) / 2) * T.AIM;
      const see = T.SEE * (c.kind === 'jumpy' ? 1.3 : wall ? 1.25 : 1) * (burning ? 1.4 : 1);
      if (aimed && ttc < see) {
        const hold = T.HOLD * (s.car.hold || 1) * (wall ? 2.4 : c.kind === 'jumpy' ? 0.6 : c.kind === 'vip' ? 1.9 : 1) * (burning || after ? 0.5 : 1);
        c.fear += dt / hold;
        if (c.fear >= 1) bail(s, c, ttc);
      } else c.fear = Math.max(0, c.fear - dt * 2.2);
    }
    if (c.kind === 'enforcer' && live && c.z > 0 && !burning) { // homes in, then can't correct in the last moment
      if (ttc > 0.42 && c.z < 620) { const want = clamp(me.x - c.x, -1, 1); c.vx += (want * 112 - c.vx) * Math.min(1, dt * 6); } else c.vx *= Math.exp(-dt * 5);
    }
  } else { // bail and wreck both slide
    const rolls = c.roll > 0, grip = rolls ? T.KICK.grip : c.state === 'bail' ? (c.kind === 'jumpy' ? 1.1 : 2.4) : 2.6;
    if (rolls) c.roll -= dt;
    c.vx *= Math.exp(-dt * grip); c.own *= Math.exp(-dt * (rolls ? T.KICK.grip : c.state === 'bail' ? 0.8 : 2.4)); c.va *= Math.exp(-dt * 2.2);
    if (c.state === 'bail' && c.looseT > 0.75) { c.state = 'drive'; c.own0 = T.ONCOMING; c.a *= 0.2; c.va = 0; c.vx = 0; c.fear = 0; c.spared = true; } // it got away with it
  }
  c.x += c.vx * dt; c.a += c.va * dt;
  c.z -= (s.v + c.own) * dt;
  // the barrier
  const hw = half(c)[0], l = ROAD_L + hw, r = ROAD_R - hw;
  if (c.x < l || c.x > r) {
    const hard = Math.abs(c.vx) > 90;
    c.x = clamp(c.x, l, r);
    if (hard && c.state !== 'drive') { if (c.state === 'bail') wreck(s, c, c, 0.6); if (!(s.t - c.scrapedAt < 0.25)) { c.scrapedAt = s.t; emit(s, 'scrape', { x: c.x < W / 2 ? ROAD_L : ROAD_R, z: c.z }); } } // one you're pinning to the rail scrapes now and then, not every step
    c.vx *= -0.45;
  }
}
// a body's half extents, allowing for how far it has turned
export function half(c) {
  const k = Math.abs(Math.sin(c.a || 0));
  return [(c.w * (1 - k) + c.h * k * 0.86) / 2, (c.h * (1 - k) + c.w * k * 1.1) / 2];
}

// a chain is made of what you do: flinches and shaves. What your wrecks go on to do is paid by the size of the pile
function link(s) {
  s.chain++; s.chainT = T.CHAIN_S * (s.car.chainS || 1); s.bestChain = Math.max(s.bestChain, s.chain);
  if (s.burn <= 0 && s.chain >= s.burnAt && !s.me.dead) { s.burn = T.BURN_S; s.burns++; s.burnAt = s.chain + T.BURN_AT + s.burns * T.BURN_STEP; s.chainT = T.BURN_S; s.lead = 1; emit(s, 'burn'); }
}
function earn(s, amount, c, what) {
  if (s.booked || (s.over && !s.me.dead)) return; // the bill is closed
  const got = Math.round((amount * mult(s) * (s.car.pay || 1)) / 50) * 50;
  s.pay += got;
  if (s.best > 0 && !s.beat && s.pay > s.best) { s.beat = true; emit(s, 'beat'); }
  emit(s, 'pay', { x: c.x, z: c.z, got, what });
}

function bail(s, c, ttc) {
  const me = s.me, off = c.x - me.x;
  let dir = Math.abs(off) > 2 ? Math.sign(off) : (c.seed % 2 ? 1 : -1);
  if (c.x < ROAD_L + LANE * 0.7) dir = Math.abs(off) > 12 ? dir : 1;
  if (c.x > ROAD_R - LANE * 0.7) dir = Math.abs(off) > 12 ? dir : -1;
  const late = clamp((0.72 - ttc) / 0.5, 0, 1); // 0: broke early; 1: broke on your bumper
  s.flinches++; s.closest = Math.min(s.closest, Math.max(0, ttc));
  link(s); s.lead = Math.min(1, s.lead + T.GAIN.flinch);
  const pile = c.pile = ++s.pileN;
  emit(s, 'flinch', { x: c.x, z: c.z, dir, late, id: c.id });
  earn(s, PAY.flinch * (1 + late * 3), c, late > 0.75 ? 'late' : 'flinch');
  if (c.wall !== undefined) { breakWall(s, c, me.x, dir, pile); return; }
  c.state = 'bail'; c.looseT = 0; c.dir = dir;
  const wide = c.kind === 'jumpy' || s.upd?.phase === 'after' ? 1.35 : 1;
  // it has to clear your line however late it broke
  const need = ((c.w + me.w) / 2 + 8 - Math.abs(off)) / Math.max(0.1, ttc);
  c.vx = dir * Math.max(T.BAIL_V * wide * (0.8 + 0.4 * late), need * 1.25);
  c.va = dir * (1.1 + late * 1.6);
  if (s.burn > 0) c.vx *= 1.25;
}

// the wall breaks as one: everything left of x goes left, everything right of it goes right
function breakWall(s, c, x, dir, pile) {
  s.wallsDown++;
  emit(s, 'strike', { x, z: c.z });
  for (const o of s.cars) {
    if (o.wall !== c.wall || o.state !== 'drive') continue;
    const d = o.x - x, side = Math.abs(d) < 2 ? dir : Math.sign(d), near = 1 - Math.min(1, Math.abs(d) / 260);
    o.pile = pile; o.vx = side * (250 + 420 * near) / Math.sqrt(KINDS[o.kind].mass);
    wreck(s, o, c, 1, true); o.va = side * (3 + 8 * near) / KINDS[o.kind].mass; o.own = -s.v * 0.12 * near;
  }
}

// c is knocked loose for good. `by` is what did it; its pile grows.
function wreck(s, c, by, force = 1, quiet = false) {
  if (c.state === 'wreck') return;
  c.state = 'wreck'; c.looseT = 0; c.fear = 0;
  c.pile = c.pile || by.pile || ++s.pileN;
  const n = (s.piles.get(c.pile) || 0) + 1;
  s.piles.set(c.pile, n);
  s.wrecks++; s.byKind[c.kind] = (s.byKind[c.kind] || 0) + 1;
  s.bestPile = Math.max(s.bestPile, n);
  if (!s.me.dead) s.lead = Math.min(1, s.lead + T.GAIN.wreck);
  earn(s, KINDS[c.kind].pay * (1 + 0.25 * (n - 1)), c, 'wreck');
  emit(s, 'wreck', { x: c.x, z: c.z, kind: c.kind, n, pile: c.pile, quiet, force });
  if (c.kind === 'tanker') c.fuse = 0.16;
}
function boom(s, c) {
  s.boomN++;
  emit(s, 'boom', { x: c.x, z: c.z });
  for (const o of s.cars) {
    if (o === c) continue;
    const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz);
    if (d > 215) continue;
    const f = (1 - d / 260) * 620 / Math.sqrt(KINDS[o.kind].mass);
    o.pile = o.pile || c.pile;
    wreck(s, o, c);
    o.vx += (dx / (d || 1)) * f; o.own -= (dz / (d || 1)) * f * 0.55; o.va += (dx > 0 ? 1 : -1) * f * 0.018; o.looseT = 0;
  }
  c.gone = true;
}

function collide(s, dt) {
  const A = s.cars;
  for (const c of A) if (c.fuse !== undefined) { c.fuse -= dt; if (c.fuse <= 0) { c.fuse = undefined; boom(s, c); } }
  if (A.some((c) => c.gone)) s.cars = A.filter((c) => !c.gone);
  const L = s.cars;
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j];
    if (Math.abs(a.z - b.z) > 135 || Math.abs(a.x - b.x) > 135) continue;
    if (a.wall !== undefined && a.wall === b.wall && a.state === 'drive' && b.state === 'drive') continue;
    const [aw, ah] = half(a), [bw, bh] = half(b);
    const ox = aw + bw - Math.abs(a.x - b.x), oz = ah + bh - Math.abs(a.z - b.z);
    if (ox <= 1 || oz <= 1) continue;
    const ma = KINDS[a.kind].mass * (a.roll > 0 ? T.KICK.heft : 1), mb = KINDS[b.kind].mass * (b.roll > 0 ? T.KICK.heft : 1), sum = ma + mb;
    if (a.state === 'drive' && b.state === 'drive' && a.kind !== 'enforcer' && b.kind !== 'enforcer' && !s.me.dead) { // a queue closing up, not a crash
      const f = a.z > b.z ? a : b; f.z += oz; f.own = Math.min(f.own, (f === a ? b : a).own); continue;
    }
    const sx = Math.sign(b.x - a.x) || 1, sz = Math.sign(b.z - a.z) || 1, fresh = a.state !== 'wreck' || b.state !== 'wreck';
    const speed = Math.abs(a.vx - b.vx) + Math.abs(a.own - b.own) * 0.5;
    if (a.pile || b.pile) { a.pile = a.pile || b.pile; b.pile = b.pile || a.pile; }
    if (ox < oz) { // side on
      const u = (ma * a.vx + mb * b.vx) / sum, e = ma > 3 || mb > 3 ? 0.08 : 0.3, d = a.vx - b.vx;
      a.x -= sx * ox * (mb / sum); b.x += sx * ox * (ma / sum);
      if (d * sx > 0) { a.vx = u - e * d * (mb / sum); b.vx = u + e * d * (ma / sum); }
      const tw = (s.phys() - 0.35) * 5 * Math.min(1, speed / 300);
      a.va += (-sx * tw) / ma; b.va += (sx * (tw + 1.6)) / mb;
    } else { // nose to tail
      const u = (ma * a.own + mb * b.own) / sum;
      a.z -= sz * oz * (mb / sum); b.z += sz * oz * (ma / sum);
      a.own = b.own = u;
      const k = (s.phys() - 0.5) * 260; a.vx += k / ma; b.vx -= k / mb; a.va += (k / 60) / ma; b.va -= (k / 60) / mb;
    }
    if (a.roll > 0 && b.state !== 'wreck') kicked(s, a, b); else if (b.roll > 0 && a.state !== 'wreck') kicked(s, b, a);
    if (fresh) { emit(s, 'hit', { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, speed }); wreck(s, a, b); wreck(s, b, a); }
  }
}

// c, which you kicked, has found o, which was still driving. The first one each kick finds is a link, like a flinch
function kicked(s, c, o) {
  if (s.me.dead || s.over) return;
  s.kickHits++; if (o.state === 'bail') o.pile = c.pile; // swerving already, and now part of this
  if (!c.scored) { c.scored = true; link(s); s.lead = Math.min(1, s.lead + T.KICK.gain); emit(s, 'kickHit', { x: o.x, z: o.z }); }
  if (o.wall !== undefined && o.state === 'drive') breakWall(s, o, s.me.x, c.seed % 2 ? 1 : -1, c.pile); // parts around you, or its lorries land in your lane
}

// you and them
function meet(s) {
  const me = s.me;
  for (const c of s.cars) {
    if (c.gone) continue;
    const [fw, ch] = half(c), cw = c.state === 'wreck' ? Math.min(fw, c.w * 0.62) : fw, ox = cw + me.w / 2 - Math.abs(c.x - me.x), oz = ch + me.h / 2 - Math.abs(c.z);
    if (ox > 2 && oz > 2) {
      const side = Math.sign(c.x - me.x) || 1;
      if (s.burn > 0) { // on burning film you go through them
        if (!c.rammed) { c.rammed = true; c.pile = c.pile || ++s.pileN; wreck(s, c, c); c.vx = side * 620 / Math.sqrt(KINDS[c.kind].mass); c.own = -s.v * 0.7; c.va = side * 9; c.looseT = 0; emit(s, 'ram', { x: c.x, z: c.z }); }
        continue;
      }
      if (me.inv > 0 || c.rammed) continue;
      // The whole rule: a wrecked car can't hurt you, you shove it aside. Anything still driving can, and so can a lorry in
      // any state, unless you only caught its corner. The last pixels of a tail going by are a corner too.
      const M = KINDS[c.kind].mass, K = T.KICK;
      if (c.state === 'wreck' && M < 3 && c.z > 0 && oz < ox) { // square into a wreck: it goes up the road ahead of you, off to the side you didn't hit
        const off = clamp((c.x - me.x) / (cw + me.w / 2), -1, 1);
        c.z += oz; c.own = -(s.v + K.v * (1 - 0.3 * Math.abs(off))); c.vx = off * K.side + me.vx * K.steer; c.va = (off * 7 + (c.seed % 2 ? 1.5 : -1.5)) / M;
        c.roll = K.roll; c.scored = false; c.looseT = Math.max(c.looseT, 0.13); s.kicks++; s.v *= 0.98;
        emit(s, 'kick', { x: c.x, z: c.z, side, id: c.id });
        continue;
      }
      const soft = M > 3 ? (c.state === 'drive' ? T.CLIP_BIG : c.looseT < T.MERCY ? 99 : T.CLIP_BIG) : c.state === 'wreck' ? 99 : T.CLIP_LIVE;
      if (ox < soft || (oz < 5 && c.z < 0)) {
        if (M > 3) { me.x -= side * Math.min(ox, 5); me.tx = clamp(me.tx, 0, W); } else c.x += side * ox;
        c.vx = side * Math.max(260, Math.abs(c.vx)) / Math.sqrt(M);
        if (!c.glanced) {
          c.glanced = true; s.v *= 0.94; emit(s, 'glance', { x: (c.x + me.x) / 2, z: 0, side });
          if (c.state === 'drive' && M < 3) { c.pile = ++s.pileN; c.va = side * 5; wreck(s, c, c); }
        }
        continue;
      }
      crash(s, c, side); return;
    }
    if (!c.passed && c.z < -(ch * 0.3)) {
      c.passed = true;
      const gap = Math.abs(c.x - me.x) - cw - me.w / 2;
      if (gap < T.SHAVE && gap > -6) {
        s.shaves++; link(s); s.lead = Math.min(1, s.lead + T.GAIN.shave);
        emit(s, 'shave', { x: me.x + Math.sign(c.x - me.x) * me.w / 2, side: Math.sign(c.x - me.x), gap, kind: c.kind });
        earn(s, PAY.shave * (c.kind === 'enforcer' ? 3 : c.kind === 'lorry' || c.kind === 'tanker' ? 2 : 1), { x: c.x, z: 30 }, 'shave');
      }
    }
  }
}
function crash(s, c, side) {
  const me = s.me;
  s.crashes++;
  c.pile = c.pile || ++s.pileN;
  if (s.mode === 'duel' || me.lives > 0) {
    if (s.mode !== 'duel') me.lives--;
    s.chain = 0; s.chainT = 0; me.inv = s.mode === 'duel' ? T.DUEL_STALL + 0.4 : 1.4; if (s.mode === 'duel') s.stall = T.DUEL_STALL;
    emit(s, 'bounce', { x: me.x, z: 0 });
    c.vx = side * 420 / KINDS[c.kind].mass; c.va = side * 6; c.own = -s.v * 0.5; wreck(s, c, c); c.rammed = true;
    return;
  }
  c.vx += side * 160 / KINDS[c.kind].mass; c.va += side * 3; c.own = Math.min(c.own, 0);
  c.passed = true;
  die(s, c.kind);
  s.lastPile = c.pile; me.vx = -side * 190; wreck(s, c, c);
}
// Back on the road where you stopped, with room to breathe. main.js decides when it's on offer.
export function revive(s) {
  const me = s.me;
  s.over = false; me.dead = false; s.cause = null; s.overT = 0; me.spin = 0; me.vx = 0; me.inv = 0.8; s.burn = 3; me.tx = me.x; s.lead = 1; s.chain = 0; s.v = 240; s.revived++;
  s.cars = s.cars.filter((c) => c.z > 420 || c.wall !== undefined && c.z > 260); if (s.upd) s.upd = null;
  emit(s, 'revive');
}
function die(s, cause) {
  const me = s.me;
  if (me.dead) return;
  me.dead = true; s.over = true; s.cause = cause; s.overT = 0; s.burn = 0;
  emit(s, 'die', { cause, x: me.x });
}

// ---- the end of the road: you've been one of them all along ----
// The film turns over. Now you drive up the screen, the right way, in an ordinary car, and someone comes at you.
function startHome(s) {
  s.finished = true; s.cars = []; s.chain = 0; s.burn = 0;
  s.home = { t: 0, phase: 'turn', me: { x: W / 2 }, him: { x: W - s.me.x, z: 520, v: 0, n: 0 }, v: 230, hit: false, d: 0 };
  s.me.tx = W / 2;
  emit(s, 'home');
}
export const HOME = { turn: 3.2, passes: 4, end: 4.5 };
function stepHome(s, dt) {
  const h = s.home, him = h.him;
  h.t += dt;
  if (h.phase === 'turn') { s.v += (150 - s.v) * dt * 2; h.d += s.v * dt; if (h.t > HOME.turn) { h.phase = 'drive'; h.t = 0; him.z = 1100; } return; }
  h.d += h.v * dt;
  const want = clamp(s.me.tx, ROAD_L + 20, ROAD_R - 20);
  h.me.x += clamp(want - h.me.x, -520 * dt, 520 * dt); // an ordinary car, it turns like one
  if (h.phase === 'drive') {
    const v = h.v + 330 + him.n * 70;
    him.z -= v * dt;
    if (him.z > 210) him.x += clamp(h.me.x - him.x, -(120 + him.n * 34) * dt, (120 + him.n * 34) * dt);
    if (Math.abs(him.z) < 52 && Math.abs(him.x - h.me.x) < 31) { h.hit = true; h.phase = 'end'; h.t = 0; emit(s, 'homeHit'); return; }
    if (him.z < -260) { him.n++; if (him.n >= HOME.passes) { h.phase = 'end'; h.t = 0; emit(s, 'homeSafe'); } else { him.z = 1000; him.x = 60 + s.phys() * 310; } }
    if (!him.whoosh && him.z < 60) { him.whoosh = true; emit(s, 'pass', { x: him.x }); } if (him.z > 300) him.whoosh = false;
  } else if (h.phase === 'end') {
    h.v *= Math.exp(-dt * (h.hit ? 5 : 0.9));
    if (h.t > HOME.end && !s.over) { s.over = true; s.cause = h.hit ? 'almost' : 'home'; emit(s, 'over'); }
  }
}
