import { audio } from './audio.js';
import { logRun } from './net.js';

const CELL = 900; // one block plus its roads, in world units (the car is 22 wide)
const roadW = (n) => (((n % 4) + 4) % 4 === 0 ? 230 : 130); // every fourth road is a wide freeway
const RES = 0.55; // pixels per world unit in the cached block pictures
const hash = (i, j, k = 0) => {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mod = (a, n) => ((a % n) + n) % n;

// ---- The world: each cell (block) is generated from its coordinates, so it's the same every time you come back ----
const cells = new Map();
function cellAt(i, j) {
  const key = i + ',' + j;
  let c = cells.get(key);
  if (c) { cells.delete(key); cells.set(key, c); return c; }
  c = makeCell(i, j);
  cells.set(key, c);
  if (cells.size > 30) cells.delete(cells.keys().next().value);
  return c;
}
function makeCell(i, j) {
  const r = hash(i, j), x0 = i * CELL, y0 = j * CELL;
  const left = x0 + roadW(i) / 2 + 14, right = x0 + CELL - roadW(i + 1) / 2 - 14, top = y0 + roadW(j) / 2 + 14, bottom = y0 + CELL - roadW(j + 1) / 2 - 14;
  const type = i === 0 && j === 0 ? 'field' : r < 0.36 ? 'city' : r < 0.62 ? 'field' : r < 0.76 ? 'lot' : r < 0.88 ? 'water' : 'prairie';
  const cv = document.createElement('canvas'), n = Math.ceil(CELL * RES);
  cv.width = cv.height = n;
  const g = cv.getContext('2d');
  g.scale(RES, RES); g.translate(-x0, -y0);
  const rnd = (() => { let k = 0; return () => hash(i, j, ++k); })();
  const c = { i, j, type, cv, rects: [], blinks: [], pond: null, area: { left, right, top, bottom } };
  // ground
  g.fillStyle = type === 'city' ? '#0e1016' : type === 'lot' ? '#121318' : '#0a0d0c';
  g.fillRect(x0, y0, CELL, CELL);
  // curbs: a faint edge where the block meets the road
  g.strokeStyle = 'rgba(242,239,230,.07)'; g.lineWidth = 3; g.strokeRect(left - 8, top - 8, right - left + 16, bottom - top + 16);
  if (type === 'field' || type === 'prairie' || type === 'water') { // grass: specks
    for (let k = 0; k < 420; k++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(110,150,95,.28)' : 'rgba(190,175,130,.18)';
      g.fillRect(left + rnd() * (right - left), top + rnd() * (bottom - top), 3, 3);
    }
  }
  if (type === 'city') { // buildings in a 3x3 of lots, windows lit here and there
    const cw = (right - left) / 3, ch = (bottom - top) / 3;
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
      if (rnd() < 0.2) continue;
      const pad = 14 + rnd() * 26, w = cw - pad * 2, h = ch - pad * 2;
      const bx = left + a * cw + pad, by = top + b * ch + pad;
      const tall = rnd();
      g.fillStyle = `rgb(${18 + tall * 10},${20 + tall * 10},${30 + tall * 14})`; g.fillRect(bx, by, w, h);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(bx + 8, by + h, w, 10 + tall * 20); // its shadow
      g.strokeStyle = 'rgba(242,239,230,.08)'; g.lineWidth = 2; g.strokeRect(bx, by, w, h);
      const warm = rnd() < 0.7;
      for (let wy = by + 10; wy < by + h - 8; wy += 14) for (let wx = bx + 10; wx < bx + w - 8; wx += 14) {
        if (rnd() < 0.18) { g.fillStyle = warm ? `rgba(255,${190 + rnd() * 40},120,${0.25 + rnd() * 0.45})` : `rgba(150,180,255,${0.2 + rnd() * 0.3})`; g.fillRect(wx, wy, 5, 5); }
      }
      c.rects.push({ x: bx, y: by, w, h });
      if (tall > 0.85) c.blinks.push({ x: bx + w / 2, y: by + h / 2, ph: rnd() * 6 });
    }
  } else if (type === 'lot') { // a parking lot: stripes, a few parked cars, lamps
    g.strokeStyle = 'rgba(242,239,230,.12)'; g.lineWidth = 2;
    for (let y = top + 40; y < bottom - 40; y += 120) for (let x = left + 20; x < right - 20; x += 34) {
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 50); g.stroke();
      if (rnd() < 0.3) { g.fillStyle = ['#2a2f3a', '#3a2a2a', '#2a3a33', '#383838'][Math.floor(rnd() * 4)]; g.fillRect(x + 6, y + 4, 22, 42); }
    }
    for (let k = 0; k < 4; k++) c.blinks.push({ x: left + 60 + rnd() * (right - left - 120), y: top + 60 + rnd() * (bottom - top - 120), lamp: true });
  } else if (type === 'water') { // a retention pond (Houston has one every few blocks)
    const cx = (left + right) / 2, cy = (top + bottom) / 2, rx = (right - left) * (0.3 + rnd() * 0.12), ry = (bottom - top) * (0.28 + rnd() * 0.12);
    g.fillStyle = '#0a1220'; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(120,150,200,.18)'; g.lineWidth = 4; g.stroke();
    c.pond = { x: cx, y: cy, rx, ry };
  } else if (type === 'prairie') { // empty land and a radio tower blinking red
    c.blinks.push({ x: (left + right) / 2 + (rnd() - 0.5) * 200, y: (top + bottom) / 2 + (rnd() - 0.5) * 200, tower: true, ph: rnd() * 6 });
  }
  if (type === 'field' || type === 'prairie') { // trees
    const nT = type === 'field' ? 14 : 4;
    for (let k = 0; k < nT; k++) {
      const tx = left + 30 + rnd() * (right - left - 60), ty = top + 30 + rnd() * (bottom - top - 60), tr = 14 + rnd() * 18;
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(tx + 6, ty + 8, tr, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#14241a'; g.beginPath(); g.arc(tx, ty, tr, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(150,190,130,.28)'; g.lineWidth = 2; g.stroke();
    }
  }
  return c;
}
function onRoad(x, y) {
  const i = Math.round(x / CELL), j = Math.round(y / CELL);
  return Math.abs(x - i * CELL) < roadW(i) / 2 || Math.abs(y - j * CELL) < roadW(j) / 2;
}

// ---- Sprites: soft light pools, drawn additively ----
function glow(color, size) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return cv;
}
function cone(size) { // headlights: a fan ahead of the car
  const cv = document.createElement('canvas'); cv.width = size; cv.height = size;
  const g = cv.getContext('2d'), gr = g.createRadialGradient(size / 2, size, 0, size / 2, size, size);
  gr.addColorStop(0, 'rgba(255,240,210,.55)'); gr.addColorStop(0.5, 'rgba(255,230,190,.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(size / 2, size); g.lineTo(size * 0.12, 0); g.lineTo(size * 0.88, 0); g.closePath(); g.fill();
  return cv;
}
let SPR = null;
function sprites() {
  if (SPR) return SPR;
  const noise = [0, 1, 2].map(() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 192;
    const g = cv.getContext('2d'), im = g.createImageData(192, 192);
    for (let k = 0; k < im.data.length; k += 4) { const v = Math.random() * 255; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255; }
    g.putImageData(im, 0, 0); return cv;
  });
  SPR = { sodium: glow('rgba(255,160,70,.5)', 256), white: glow('rgba(255,225,180,.45)', 256), red: glow('rgba(255,40,40,.9)', 64), blue: glow('rgba(61,139,255,.6)', 128),
    tail: glow('rgba(255,40,50,.7)', 48), lamp: glow('rgba(255,190,110,.35)', 256), cone: cone(256), noise };
  return SPR;
}

// ---- State ----
const S = { active: false };
let cv, ctx, P, LAB, save, onExit, $say;
let miles = 0, me, cars, trail, t, log, steer, pointer, keys, cam, lastFrame, raf, scratches, awayT;

export const drive = {
  get active() { return S.active; },
  start(o) {
    ({ cv, ctx, P, LAB, save, onExit } = o);
    $say = document.getElementById('say');
    sprites();
    S.active = true;
    me = { axis: 'h', n: 0, dir: 1, s: 140, lat: 60, want: 60, v: 120, a: 0, x: 0, y: 0, arc: null, commit: null }; place(); // on the freeway at y = 0, heading east
    miles = 0; cars = []; trail = []; t = 0; steer = 0; pointer = null; keys = 0; scratches = [];
    cam = { a: me.a, x: me.x, y: me.y };
    P.runs = (P.runs || 0) + 1; save();
    newLog();
    lastFrame = performance.now();
    raf = requestAnimationFrame(frame);
  },
  stop(how = 'quit') {
    if (!S.active) return;
    sendLog(how);
    S.active = false; cancelAnimationFrame(raf);
    audio.sleep({ level: 0 });
    $say.classList.remove('on'); document.getElementById('meter').hidden = true;
  },
};

function newLog() {
  log = { t0: t, m: 0, freeway: 0, street: 0, weaving: 0, passed: 0, ways: [0, 0, 0], bumps: 0, top: 0, kinds: {}, seen: new Set(), events: [], samples: [], nextS: 0, still: 0 };
}
function sendLog(how) {
  const secs = t - log.t0;
  if (secs < 3) return;
  const sum = { mode: 'drive', seconds: Math.round(secs), metres: Math.round(log.m / 10), cause: how, crashes: log.bumps, runNo: P.runs };
  if (LAB) {
    const extra = { how, build: LAB, version: 'roads', freewayS: Math.round(log.freeway), streetS: Math.round(log.street), weavingS: Math.round(log.weaving),
      passed: log.passed, lefts: log.ways[0], straights: log.ways[1], rights: log.ways[2], topSpeed: Math.round(log.top), blocks: log.seen.size, stillS: Math.round(log.still) };
    for (const [k, v] of Object.entries(log.kinds)) extra[k + 'S'] = Math.round(v);
    logRun({ ...sum, extra, events: log.events, samples: log.samples });
  } else if (P.settings.share) logRun(sum);
}
const ev = (type, o = {}) => { if (log.events.length < 400) log.events.push({ t: Math.round((t - log.t0) * 10) / 10, type, ...o }); };

// ---- Input: like the main game, your thumb's place across the screen is your place across your side of the road ----
addEventListener('pointerdown', (e) => { if (!S.active || e.target.closest?.('button')) return; pointer = { id: e.pointerId, x: e.clientX }; });
addEventListener('pointermove', (e) => { if (S.active && pointer && e.pointerId === pointer.id) pointer.x = e.clientX; });
const lift = (e) => { if (pointer && e.pointerId === pointer.id) pointer = null; };
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
addEventListener('keydown', (e) => { if (!S.active) return; if (e.key === 'ArrowLeft') keys = -1; if (e.key === 'ArrowRight') keys = 1; });
addEventListener('keyup', (e) => { if ((e.key === 'ArrowLeft' && keys < 0) || (e.key === 'ArrowRight' && keys > 0)) keys = 0; });
document.addEventListener('visibilitychange', () => {
  if (!S.active) return;
  if (document.hidden) { sendLog('away'); miles += log.m / 10 / 1609; awayT = true; } // leaving the app ends this stretch of the log; coming back starts the next
  else if (awayT) { awayT = false; newLog(); lastFrame = performance.now(); }
});

const heading = (axis, dir) => (axis === 'h' ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2);
const latRange = (n) => { const w = roadW(n), lanes = w > 200 ? 3 : 2, lw = w / 2 / lanes; return [lw * 0.5, w / 2 - lw * 0.5]; };
const fwd = (a) => [Math.cos(a), Math.sin(a)], right = (a) => [-Math.sin(a), Math.cos(a)];
function place() { // world position from where you are on your road
  if (me.arc) return;
  const a = heading(me.axis, me.dir), [nx, ny] = right(a), c = me.n * CELL;
  me.a = a;
  if (me.axis === 'h') { me.x = me.s + nx * me.lat; me.y = c + ny * me.lat; } else { me.x = c + nx * me.lat; me.y = me.s + ny * me.lat; }
}
const choiceOf = (lat, n) => { const [lo, hi] = latRange(n), f = (lat - lo) / (hi - lo || 1); return f < 0.3 ? -1 : f > 0.7 ? 1 : 0; };
function nextJunction() { // the next crossing road's index along your way
  const k = me.s / CELL;
  return me.dir > 0 ? Math.floor(k + 1e-6) + 1 : Math.ceil(k - 1e-6) - 1;
}
function update(dt) {
  t += dt;
  const [lo, hi] = latRange(me.n);
  // where you want to be across your side: thumb position (full screen width = your whole side), or the arrow keys
  if (pointer) me.want = lo + clamp((pointer.x - innerWidth * 0.12) / (innerWidth * 0.76), 0, 1) * (hi - lo);
  else if (keys) me.want = clamp((me.want ?? me.lat) + keys * (hi - lo) * dt * 1.6, lo, hi);
  const fast = roadW(me.n) > 200, cruise = fast ? 330 : 250;
  const px = me.x, py = me.y, wasLat = me.lat;
  if (!me.arc) {
    if (!me.commit) me.lat += clamp((me.want ?? me.lat) - me.lat, -(hi - lo) * 2.2 * dt, (hi - lo) * 2.2 * dt);
    steer = clamp((me.lat - wasLat) / dt / 80, -1, 1);
    // stuck behind a car in your lane? you ease to its pace
    let limit = cruise;
    const [fx, fy] = fwd(me.a);
    for (const c of cars) {
      const rx = c.x - me.x, ry = c.y - me.y, along = rx * fx + ry * fy, side = Math.abs(rx * -fy + ry * fx);
      if (Math.abs(c.a - me.a) < 0.01 && side < 22 && along > 0 && along < 62) {
        limit = Math.min(limit, c.v * (along < 46 ? 0.85 : 1));
        if (!c.touched && along < 48) { c.touched = true; log.bumps++; ev('bump', { lane: Math.round(me.lat) }); }
      }
    }
    me.v += (limit - me.v) * Math.min(1, dt * (me.v < limit ? 0.7 : 5));
    me.s += me.v * me.dir * dt;
    // the junction ahead: commit to your lane's way as you reach it
    const jn = nextJunction(), J = jn * CELL, toJ = (J - me.s) * me.dir;
    if (!me.commit && toJ < roadW(jn) / 2 + 200) {
      me.commit = { jn, way: choiceOf(me.lat, me.n) };
      ev('junction', { way: me.commit.way, freeway: roadW(jn) > 200 ? 1 : 0 });
      log.ways[me.commit.way + 1]++;
    }
    place();
    if (me.commit && me.commit.way) { // start the turn once the arc's start is reached
      const way = me.commit.way, a0 = me.a, a1 = a0 + way * Math.PI / 2, [n0x, n0y] = right(a0), [n1x, n1y] = right(a1), [d0x, d0y] = fwd(a0);
      const [blo, bhi] = latRange(me.commit.jn), lb = clamp(me.lat, blo, bhi);
      const jx = me.axis === 'h' ? J : me.n * CELL, jy = me.axis === 'h' ? me.n * CELL : J;
      const cx = jx + n0x * me.lat + n1x * lb, cy = jy + n0y * me.lat + n1y * lb; // the corner of your line now and your line after
      const r = way > 0 ? 70 : 110, dist = (cx - me.x) * d0x + (cy - me.y) * d0y;
      if (dist <= r) {
        const sx = cx - d0x * r, sy = cy - d0y * r;
        me.arc = { a0, way, r, th: 0, ox: sx + way * n0x * r, oy: sy + way * n0y * r, lb, jn: me.commit.jn };
      }
    } else if (me.commit && (me.commit.jn * CELL - me.s) * me.dir < -roadW(me.commit.jn) / 2) me.commit = null; // straight through
  }
  if (me.arc) {
    const A = me.arc;
    me.v += ((roadW(A.jn) > 200 ? 330 : 250) * 0.8 - me.v) * Math.min(1, dt);
    A.th = Math.min(Math.PI / 2, A.th + (me.v / A.r) * dt);
    me.a = A.a0 + A.way * A.th;
    const [nx, ny] = right(me.a);
    me.x = A.ox - A.way * nx * A.r; me.y = A.oy - A.way * ny * A.r;
    steer = A.way * 0.8;
    if (A.th >= Math.PI / 2) { // you're on the new road now
      const axis = me.axis === 'h' ? 'v' : 'h', [fx, fy] = fwd(me.a);
      me.dir = Math.round(axis === 'h' ? fx : fy); me.axis = axis; me.n = A.jn;
      me.s = axis === 'h' ? me.x : me.y; me.lat = A.lb; me.want = A.lb;
      me.arc = null; me.commit = null; place();
    }
  }
  const moved = Math.hypot(me.x - px, me.y - py);
  log.m += moved; log.top = Math.max(log.top, me.v);
  if (fast) log.freeway += dt; else log.street += dt;
  if (Math.abs(me.lat - wasLat) > 0.3) log.weaving += dt;
  if (!pointer && !keys) log.still += dt;
  const cell = cellAt(Math.floor(me.x / CELL), Math.floor(me.y / CELL)), ck = cell.i + ',' + cell.j;
  log.kinds[cell.type] = (log.kinds[cell.type] || 0) + dt;
  if (!log.seen.has(ck)) { log.seen.add(ck); if (log.seen.size > 1) ev('block', { kind: cell.type, n: log.seen.size }); }
  if (t - log.t0 >= log.nextS && log.samples.length < 600) { // [t, metres, speed, x, y, heading, lane 0..1, freeway]
    log.nextS += 2;
    const [a, b] = latRange(me.n);
    log.samples.push([Math.round(t - log.t0), Math.round(log.m / 10), Math.round(me.v), Math.round(me.x), Math.round(me.y), Math.round(mod(me.a, Math.PI * 2) * 100) / 100, Math.round(((me.lat - a) / (b - a)) * 100) / 100, fast ? 1 : 0]);
  }
  traffic(dt);
}

// Self-driving traffic: straight along the roads in their lanes. The ones going your way are slower than you.
function traffic(dt) {
  for (let k = cars.length - 1; k >= 0; k--) {
    const c = cars[k], dx = c.x - me.x, dy = c.y - me.y;
    if (dx * dx + dy * dy > 1900 * 1900) { cars.splice(k, 1); continue; }
    const fx = Math.cos(c.a), fy = Math.sin(c.a);
    let want = c.cruise;
    const ahead = (ox, oy, gap) => { const rx = ox - c.x, ry = oy - c.y, along = rx * fx + ry * fy, side = Math.abs(rx * -fy + ry * fx); return along > 0 && along < gap && side < 24; };
    if (ahead(me.x, me.y, 70)) want = 0; // you're in front of it, in its lane: it waits
    for (const o of cars) if (o !== c && o.a === c.a && ahead(o.x, o.y, 90)) want = Math.min(want, o.v * 0.9);
    c.v += (want - c.v) * Math.min(1, dt * (want < c.v ? 4 : 0.8));
    c.x += fx * c.v * dt; c.y += fy * c.v * dt;
    if (!c.passed && Math.abs(c.a - me.a) < 0.01 && (c.x - me.x) * Math.cos(me.a) + (c.y - me.y) * Math.sin(me.a) < -30 && Math.hypot(c.x - me.x, c.y - me.y) < 120) { c.passed = true; log.passed++; }
  }
  const mine = cars.filter((c) => Math.abs(c.a - me.a) < 0.01 && Math.hypot(c.x - me.x, c.y - me.y) < 1300).length;
  if (cars.length < 22) {
    let c;
    if (mine < 7 && !me.arc && Math.random() < 0.7) { // on your road, ahead of you, slower: someone to weave past
      const [lo, hi] = latRange(me.n), lanes = roadW(me.n) > 200 ? 3 : 2, lane = Math.floor(Math.random() * lanes);
      const lat = lo + ((hi - lo) * lane) / Math.max(1, lanes - 1), s = me.s + me.dir * (650 + Math.random() * 600), a = heading(me.axis, me.dir), [nx, ny] = right(a);
      c = me.axis === 'h' ? { x: s + nx * lat, y: me.n * CELL + ny * lat, a } : { x: me.n * CELL + nx * lat, y: s + ny * lat, a };
      c.cruise = roadW(me.n) > 200 ? 190 + Math.random() * 70 : 130 + Math.random() * 60;
    } else { // anywhere around: oncoming, crossing
      const ang = me.a + (Math.random() - 0.5) * 2.4, dist = 900 + Math.random() * 700;
      const tx = me.x + Math.cos(ang) * dist, ty = me.y + Math.sin(ang) * dist;
      const horiz = Math.random() < 0.5, n = Math.round((horiz ? ty : tx) / CELL), dir = Math.random() < 0.5 ? 1 : -1;
      const [lo, hi] = latRange(n), lanes = roadW(n) > 200 ? 3 : 2, lat = lo + ((hi - lo) * Math.floor(Math.random() * lanes)) / Math.max(1, lanes - 1);
      const a = heading(horiz ? 'h' : 'v', dir), [nx, ny] = right(a);
      c = horiz ? { x: tx, y: n * CELL + ny * lat, a } : { x: n * CELL + nx * lat, y: ty, a };
      c.cruise = (roadW(n) > 200 ? 230 : 160) + Math.random() * 50;
    }
    c.v = c.cruise;
    c.color = ['#c8ccd6', '#9aa3b5', '#6f7b8f', '#b9a58a', '#8a96a8'][Math.floor(Math.random() * 5)];
    if (!cars.some((o) => Math.hypot(o.x - c.x, o.y - c.y) < 110) && Math.hypot(c.x - me.x, c.y - me.y) > 600) cars.push(c);
  }
}
// The arrows before each junction: inside lane left, middle straight, outside right. Yours lights up.
function arrows(i0, i1, j0, j1) {
  const draw = (x, y, a, way, lit) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2);
    ctx.strokeStyle = lit ? 'rgba(255,230,170,.95)' : 'rgba(242,239,230,.22)'; ctx.lineWidth = lit ? 4 : 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0, 22);
    if (!way) { ctx.lineTo(0, -16); ctx.moveTo(-8, -6); ctx.lineTo(0, -16); ctx.lineTo(8, -6); }
    else { ctx.lineTo(0, -2); ctx.quadraticCurveTo(0, -12, way * 12, -12); ctx.moveTo(way * 4, -20); ctx.lineTo(way * 13, -12); ctx.lineTo(way * 4, -4); }
    ctx.stroke(); ctx.restore();
  };
  const mineJ = me.arc ? null : nextJunction(), myWay = me.commit ? me.commit.way : choiceOf(me.lat, me.n);
  const each = (axis, n, jn, dir) => {
    const a = heading(axis, dir), [nx, ny] = right(a), [lo, hi] = latRange(n), s = jn * CELL - dir * (roadW(jn) / 2 + 250);
    const yours = axis === me.axis && n === me.n && dir === me.dir && jn === mineJ;
    for (const way of [-1, 0, 1]) {
      const lat = lo + ((way + 1) / 2) * (hi - lo);
      const x = axis === 'h' ? s + nx * lat : n * CELL + nx * lat, y = axis === 'h' ? n * CELL + ny * lat : s + ny * lat;
      draw(x, y, a, way, yours && way === myWay);
    }
  };
  for (let j = j0; j <= j1 + 1; j++) for (let i = i0; i <= i1 + 1; i++) { each('h', j, i, 1); each('h', j, i, -1); }
  for (let i = i0; i <= i1 + 1; i++) for (let j = j0; j <= j1 + 1; j++) { each('v', i, j, 1); each('v', i, j, -1); }
}

// ---- Picture ----
function frame(now) {
  if (!S.active) return;
  const real = Math.min(0.05, (now - lastFrame) / 1000); lastFrame = now;
  if (!document.hidden) update(real);
  // the camera trails the car's heading a little, so turning swings the whole city around you
  let da = mod(me.a - cam.a + Math.PI, Math.PI * 2) - Math.PI;
  cam.a += da * Math.min(1, real * 2.6);
  { // look ahead, centred on your side of the road so your thumb's place on screen matches your place on the road
    const [lo, hi] = latRange(me.n), off = me.arc ? 0 : (lo + hi) / 2 - me.lat, [nx, ny] = right(me.a);
    const tx = me.x + Math.cos(me.a) * 90 + nx * off, ty = me.y + Math.sin(me.a) * 90 + ny * off, k = Math.min(1, real * 6);
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
  }
  const breath = 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / 10), swing = Math.sin((t * Math.PI * 2) / 14);
  audio.engine(0, false, 1);
  audio.sleep({ level: 0.9, p: 0.15, breath, pan: clamp(swing * 0.7 + steer * 0.4, -1, 1) });
  render(swing);
  raf = requestAnimationFrame(frame);
}

function render(swing) {
  const W = innerWidth, H = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const scale = clamp(W / 400, 0.6, 1.8) * (1.06 - (me.v / 300) * 0.12); // zooms out a touch as you speed up
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.fillStyle = '#08090d'; ctx.fillRect(0, 0, W, H);
  // world
  ctx.save();
  ctx.translate(W / 2, H * 0.6); ctx.rotate(swing * 0.012); ctx.scale(scale, scale); ctx.rotate(-cam.a - Math.PI / 2); ctx.translate(-cam.x, -cam.y);
  const R = Math.hypot(W, H) / scale * 0.75;
  const i0 = Math.floor((cam.x - R) / CELL), i1 = Math.floor((cam.x + R) / CELL), j0 = Math.floor((cam.y - R) / CELL), j1 = Math.floor((cam.y + R) / CELL);
  const vis = [];
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const c = cellAt(i, j); vis.push(c); ctx.drawImage(c.cv, i * CELL, j * CELL, CELL, CELL); }
  const X0 = i0 * CELL, X1 = (i1 + 1) * CELL, Y0 = j0 * CELL, Y1 = (j1 + 1) * CELL;
  // roads
  ctx.fillStyle = '#15171e';
  for (let i = i0; i <= i1 + 1; i++) ctx.fillRect(i * CELL - roadW(i) / 2, Y0, roadW(i), Y1 - Y0);
  for (let j = j0; j <= j1 + 1; j++) ctx.fillRect(X0, j * CELL - roadW(j) / 2, X1 - X0, roadW(j));
  ctx.lineWidth = 3; ctx.setLineDash([26, 34]);
  const lines = (n, v) => { // lane marks: a solid warm centre line, dashed lanes either side
    const w = roadW(n), lanes = w > 200 ? 3 : 2, offs = [];
    for (let k = 1; k < lanes; k++) offs.push((w / 2 / lanes) * k, -(w / 2 / lanes) * k);
    ctx.strokeStyle = 'rgba(242,239,230,.18)';
    ctx.beginPath();
    for (const o of offs) { if (v) { ctx.moveTo(n * CELL + o, Y0); ctx.lineTo(n * CELL + o, Y1); } else { ctx.moveTo(X0, n * CELL + o); ctx.lineTo(X1, n * CELL + o); } }
    ctx.stroke();
  };
  for (let i = i0; i <= i1 + 1; i++) lines(i, true);
  for (let j = j0; j <= j1 + 1; j++) lines(j, false);
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,190,90,.28)'; ctx.lineWidth = 2.5; ctx.beginPath();
  for (let i = i0; i <= i1 + 1; i++) { ctx.moveTo(i * CELL - 3, Y0); ctx.lineTo(i * CELL - 3, Y1); ctx.moveTo(i * CELL + 3, Y0); ctx.lineTo(i * CELL + 3, Y1); }
  for (let j = j0; j <= j1 + 1; j++) { ctx.moveTo(X0, j * CELL - 3); ctx.lineTo(X1, j * CELL - 3); ctx.moveTo(X0, j * CELL + 3); ctx.lineTo(X1, j * CELL + 3); }
  ctx.stroke();
  ctx.fillStyle = '#15171e'; // intersections: clear of marks
  for (let i = i0; i <= i1 + 1; i++) for (let j = j0; j <= j1 + 1; j++) ctx.fillRect(i * CELL - roadW(i) / 2, j * CELL - roadW(j) / 2, roadW(i), roadW(j));
  arrows(i0, i1, j0, j1);
  // tire marks in the dirt
  ctx.strokeStyle = 'rgba(200,180,140,.10)'; ctx.lineWidth = 3;
  for (const side of [-8, 8]) {
    ctx.beginPath(); let prev = null;
    for (const p of trail) {
      const x = p.x + Math.cos(p.a + Math.PI / 2) * side, y = p.y + Math.sin(p.a + Math.PI / 2) * side;
      if (prev && Math.hypot(p.x - prev.x, p.y - prev.y) < 30) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      prev = p;
    }
    ctx.stroke();
  }
  // traffic bodies
  for (const c of cars) car(c.x, c.y, c.a, c.color, false);
  car(me.x, me.y, me.a, '#3d8bff', true);
  // light: everything that glows, added on top
  ctx.globalCompositeOperation = 'lighter';
  const sp = SPR;
  const lamps = (n, v) => {
    const w = roadW(n), big = w > 200, step = big ? 150 : 200, a = v ? Y0 : X0, b = v ? Y1 : X1, sz = big ? 300 : 230;
    for (let p = Math.ceil(a / step) * step; p < b; p += step) for (const s of big ? [-1, 1] : [((p / step) & 1) ? 1 : -1]) {
      const x = v ? n * CELL + s * (w / 2 + 6) : p, y = v ? p : n * CELL + s * (w / 2 + 6);
      if (Math.abs(x - cam.x) > R || Math.abs(y - cam.y) > R) continue;
      ctx.drawImage(big ? sp.white : sp.sodium, x - sz / 2, y - sz / 2, sz, sz);
    }
  };
  for (let i = i0; i <= i1 + 1; i++) lamps(i, true);
  for (let j = j0; j <= j1 + 1; j++) lamps(j, false);
  for (const c of vis) {
    for (const b of c.blinks) {
      if (b.lamp) ctx.drawImage(sp.lamp, b.x - 110, b.y - 110, 220, 220);
      else { const on = Math.sin(t * 2.2 + b.ph) > 0.4; if (on) ctx.drawImage(sp.red, b.x - (b.tower ? 40 : 18), b.y - (b.tower ? 40 : 18), b.tower ? 80 : 36, b.tower ? 80 : 36); }
    }
    if (c.pond) { // the moon on the water, shivering
      ctx.globalAlpha = 0.5;
      for (let k = 0; k < 7; k++) { const yy = c.pond.y - 30 + k * 10, ww = 30 + 18 * Math.sin(t * 1.3 + k * 1.7); ctx.fillStyle = 'rgba(180,200,255,.25)'; ctx.fillRect(c.pond.x - ww / 2 + Math.sin(t + k) * 6, yy, ww, 2); }
      ctx.globalAlpha = 1;
    }
  }
  for (const c of cars) { headlights(c.x, c.y, c.a, 0.6); tails(c.x, c.y, c.a, c.v < c.cruise * 0.6 || c.hazard > 0 ? 1 : 0.55); }
  headlights(me.x, me.y, me.a, 1); tails(me.x, me.y, me.a, 0.5);
  ctx.drawImage(sp.blue, me.x - 50, me.y - 50, 100, 100);
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
  film(W, H);
}
function car(x, y, a, color, mine) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(-19, -9, 42, 24);
  ctx.fillStyle = color; roundRect(-21, -11, 42, 22, 5); ctx.fill();
  ctx.fillStyle = mine ? 'rgba(10,20,40,.55)' : 'rgba(10,12,18,.6)'; roundRect(-4, -8, 13, 16, 3); ctx.fill(); // windscreen and roof
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(-16, -10, 30, 2);
  ctx.restore();
}
function roundRect(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function headlights(x, y, a, k) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.PI / 2); ctx.globalAlpha = k;
  ctx.drawImage(SPR.cone, -110, -20 - 230, 220, 230);
  ctx.restore(); ctx.globalAlpha = 1;
}
function tails(x, y, a, k) {
  ctx.globalAlpha = k;
  for (const s of [-7, 7]) { const tx = x - Math.cos(a) * 21 + Math.cos(a + Math.PI / 2) * s, ty = y - Math.sin(a) * 21 + Math.sin(a + Math.PI / 2) * s; ctx.drawImage(SPR.tail, tx - 14, ty - 14, 28, 28); }
  ctx.globalAlpha = 1;
}
// scratched film, softened for a slow night: grain, a warm-purple wash, the odd scratch, a dark edge
let vig = null;
function film(W, H) {
  ctx.globalCompositeOperation = 'source-over';
  const g1 = ctx.createLinearGradient(0, 0, 0, H);
  g1.addColorStop(0, 'rgba(120,50,170,.20)'); g1.addColorStop(0.45, 'rgba(60,20,90,.05)'); g1.addColorStop(1, 'rgba(255,140,60,.07)');
  ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H);
  if (!vig || vig.width !== W || vig.height !== H) {
    vig = document.createElement('canvas'); vig.width = W; vig.height = H;
    const g = vig.getContext('2d'), gr = g.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.3, W / 2, H * 0.55, Math.hypot(W, H) * 0.62);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.72)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }
  ctx.drawImage(vig, 0, 0);
  const n = SPR.noise[(t * 24 | 0) % 3], pat = ctx.createPattern(n, 'repeat');
  ctx.globalAlpha = 0.055; ctx.fillStyle = pat;
  ctx.save(); ctx.translate((Math.random() * 192) | 0, (Math.random() * 192) | 0); ctx.fillRect(-192, -192, W + 384, H + 384); ctx.restore();
  ctx.globalAlpha = 1;
  if (Math.random() < 0.04) scratches.push({ x: Math.random() * W, life: 0.15 + Math.random() * 0.5, w: Math.random() < 0.3 ? 2 : 1 });
  for (const s of scratches) { s.life -= 1 / 60; s.x += (Math.random() - 0.5) * 2; ctx.fillStyle = 'rgba(242,239,230,.12)'; ctx.fillRect(s.x, 0, s.w, H); }
  scratches = scratches.filter((s) => s.life > 0);
  if (Math.random() < 0.03) { ctx.fillStyle = 'rgba(242,239,230,.25)'; ctx.beginPath(); ctx.arc(Math.random() * W, Math.random() * H, 1 + Math.random() * 2, 0, 7); ctx.fill(); } // a speck of dust
  // distance, quietly, top left
  const m = document.getElementById('meter'), txt = `${(miles + log.m / 10 / 1609).toFixed(1)} mi`;
  if (m.hidden) m.hidden = false;
  if (m.textContent !== txt) m.textContent = txt;
}
