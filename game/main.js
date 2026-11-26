// The page: screens, input, the fixed-step loop, sound and the voice, and the race room.
import { T, RELEASE } from './config.js';
import { newRun, step, summary, progressOf, clamp, aim, startSleep, sleepP } from './sim.js';
import { draw } from './draw.js';
import { placeAt } from './scenery.js';
import { grainGuide } from './grain.js';
import { audio } from './audio.js';
import { makeVoice, voiceTick, END, RACE_END } from './voice.js';
import * as profile from './profile.js';
import { joinRoom, logRun } from './net.js';
import { TO_WICKED, TO_PAUL } from './trash-talk.js';
import { beatFor, nudge, MOODS } from './road-language.js';

const DT = 1 / 120;
// A lab build (an idea/ branch's preview) logs every run in detail to its own log, on by default (README › The lab).
const LAB = document.querySelector('meta[name=ww-lab]')?.content || null;
const QUIET = new Set(['fling', 'launch', 'fire', 'oil', 'brake', 'plow']);
let book = null; // this run's events and samples, for the lab log
const r2 = (v) => Math.round(v * 100) / 100;
function bookEvent(s, e) {
  if (!book || QUIET.has(e.type) || book.events.length >= 400) return;
  const o = { t: Math.round(s.t * 10) / 10, type: e.type, m: Math.round(s.dist) };
  for (const [k, v] of Object.entries(e)) if (k !== 'type' && (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') && Object.keys(o).length < 8) o[k] = typeof v === 'number' ? r2(v) : v;
  book.events.push(o);
}
let engNext = 0;
function bookSample(s) {
  if (s.mode !== 'endless' || s.t < engNext) return;
  engNext = s.t + 2;
  const e = engSample(s);
  if (!book || book.samples.length >= 600) return;
  // [t, metres, speed, mood, x, tension, style, dial, steering activity, seconds since a close call, intensity]
  book.samples.push([Math.round(s.t), Math.round(s.dist), Math.round(s.speed), r2(s.mood), r2((s.me.x - s.r.x) / s.r.w), r2(s.read.tension), r2(s.style ?? -1), r2(s.dial), r2(e.v), Math.round(e.since), r2(e.score)]);
}
const $ = (id) => document.getElementById(id);
const cv = $('game'), ctx = cv.getContext('2d');
const P = profile.load();
audio.on = P.settings.sound;

// ---- View: the world is T.H tall; its width follows the screen (races use a fixed width so phones match) ----
const view = { W: 430, scale: 1, ox: 0, oy: 0, dpr: 1 };
const soloW = () => clamp(Math.round((T.H * innerWidth) / innerHeight), 380, 1100);
function fit(W = view.W) {
  view.W = W; view.dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(innerWidth * view.dpr); cv.height = Math.round(innerHeight * view.dpr);
  view.scale = Math.min(innerWidth / W, innerHeight / T.H);
  view.ox = (innerWidth - W * view.scale) / 2; view.oy = (innerHeight - T.H * view.scale) / 2;
}
addEventListener('resize', () => fit(run && run.race ? T.RACE_W : demo ? demo.W : soloW()));
const toWorld = (clientX) => (clientX - view.ox) / view.scale;

// ---- State ----
let screen = 'home', mode = 'endless', run = null, demo = null, voice = null, countdown = 0, endAt = 0, lastDeath = 0;
let target = null, keys = 0, paused = false;
const fx = { parts: [], rings: [], shake: 0, flash: 0, kick: 0, dash: 0, beat: 0, dt: 0, slow: 0, hitstop: 0, shudder: 0, edgeBlue: 0, whoosh: [], shockT: 0 };
const cap = { until: 0 };

function show(id) {
  if (id === 'home' && sleepLocked()) { id = 'sleep'; if (screen !== 'sleep') lockTry(); } // it's bedtime: the game won't open until morning
  screen = id;
  for (const k of ['home', 'settings', 'lobby', 'pick', 'end', 'sleep']) $(k).hidden = k !== id;
  if (id === 'sleep') sleepScreen();
  $('quit').hidden = id !== 'play'; $('meter').hidden = true;
  keepAwake(id === 'play');
  if (id === 'home' || id === 'end') setTimeout(checkVersion, 1500);
  if (id === 'home') { signFace('home-sign', (P.road || { rel: 0 }).rel); $('home-best').textContent = P.best > 0 ? `best ${P.best} m` : ''; showTop(); startDemo(); }
}

function startDemo() {
  fit(soloW());
  demo = newRun({ mode: 'endless', W: view.W, seed: (Math.random() * 2 ** 31) | 0 });
  demo.me.bot = { skill: 'cracked', aim: demo.me.x, next: 0 };
  run = null;
}

// ---- Engagement (idea/temper): strong feelings good, frustration included; boredom is the only failure ----
// Every 2 s of Endless scores how intense the moment was: hard, fast steering, close calls, crashes you come straight
// back from score high; a still thumb with nothing near you scores low. A run you quit (not one you crashed out of)
// and leaving the app mark the last moments as boredom. A new run starts at the speed where you've been most intense.
const eng = { vel: 0, n: 0, endedAt: 0, ended: null, flat: 0 };
function engSample(s) {
  const v = eng.n ? eng.vel / eng.n : 0, since = s.t - Math.max(s.me.lastNm, 0);
  eng.vel = eng.n = 0;
  const score = Math.min(1, v * 1.4 + (since < 3 ? 0.5 : since < 8 ? 0.2 : 0) + (s.read.panic > (eng.panic || 0) ? 0.3 : 0));
  eng.panic = s.read.panic;
  (P.engage ||= []).push([Math.round(s.speed), Math.round(score * 100) / 100]);
  if (P.engage.length > 240) P.engage.splice(0, P.engage.length - 240);
  // a flat spell is boredom too (Paul got bored and every run still ended in a crash, so quitting never fired):
  // 12 s of low intensity marks those moments bored and logs it
  eng.flat = score < 0.15 ? (eng.flat || 0) + 1 : 0;
  if (eng.flat >= 6) { markBored(6); eng.flat = 0; if (book) bookEvent(s, { type: 'flat' }); }
  return { v, since, score };
}
function markBored(n) { const e = P.engage || []; for (let i = Math.max(0, e.length - n); i < e.length; i++) e[i][1] = 0; }
function engagingSpeed() {
  const e = P.engage || [], buckets = {};
  e.forEach(([sp, sc], i) => { const b = Math.floor(sp / 60) * 60, w = 0.5 + i / e.length; (buckets[b] ||= [0, 0]); buckets[b][0] += sc * w; buckets[b][1] += w; });
  let best = null, bestScore = -1;
  for (const [b, [sum, w]] of Object.entries(buckets)) if (w >= 2 && sum / w + b / 6000 > bestScore) { bestScore = sum / w + b / 6000; best = +b; } // ties lean faster
  return best === null ? null : Math.max(T.START_SPEED, Math.min(T.START_SPEED + 120, best - 90)); // Paul, release 6: "Needs to be a little slower when you restart endless mode again"
}

// The home screen's top three Endless distances anyone has logged (no names), so a new player sees the bar.
const fmtM = (m) => Number(m).toLocaleString('en-US');
function fetchTop() { return fetch('/wrong-way/top', { credentials: 'same-origin' }).then((r) => r.json()).then((t) => (Array.isArray(t) ? t.filter(Number.isFinite) : [])).catch(() => []); }
function showTop() { fetchTop().then((top) => { $('home-top').textContent = top.length ? `top ${top.map(fmtM).join(' · ')} m` : ''; }); }
// The end screen (Paul: "show the global leaderboard so my little brother sees that he's not close"): the top three
// with this run placed against them. This run counts even before the server has it.
function showEndTop(metres) {
  $('end-top').textContent = '';
  fetchTop().then((top) => {
    if (!top.length || $('end').hidden) return;
    const all = top.concat(metres).sort((a, b) => b - a).slice(0, 3), rank = all.indexOf(metres);
    $('end-top').textContent = `world top ${all.map(fmtM).join(' · ')} m\n` + (rank >= 0 ? `you're #${rank + 1}` : `${fmtM(all[0] - metres)} m off the top`);
  });
}

// ---- A ghost that learns you (idea/best-ghost) ----
// The Endless road comes in 200 m sections, each from its own seed. A section you've driven fewer than three times
// keeps its seed, and the ghost replays your last line through it. After that its seed varies every run and the
// ghost drives it as a model of you there: where on the road you sit, how twitchy you steer, how close you shave.
const GKEY = 'wrongway.ghost2';
let G = null, runSec = null, cur = null;
function loadG() { try { return JSON.parse(localStorage.getItem(GKEY) || 'null') || { secs: {} }; } catch { return { secs: {} }; } }
function saveG() { try { localStorage.setItem(GKEY, JSON.stringify(G)); } catch {} }
const newSeed = () => (Math.random() * 2 ** 31) | 0;
function sectionSeed(k) {
  const sec = G.secs[k], fixed = !!sec && sec.plays < 3;
  runSec[k] = { seed: fixed ? sec.seed : newSeed(), fixed };
  return runSec[k].seed;
}
function finishSection(complete) {
  if (!cur || !run) return;
  const used = runSec[cur.k], sec = (G.secs[cur.k] ||= { seed: used.seed, plays: 0 });
  if (complete) {
    if (used.fixed || sec.plays === 0) { sec.line = cur.line; sec.seed = used.seed; }
    sec.plays++;
  }
  if (cur.n > 2) { // the model: an average that leans toward recent runs
    const max = Math.max(...cur.hist) || 1, hist = cur.hist.map((v) => v / max), m = sec.model;
    const now = { hist, twitch: cur.vel / cur.n, close: run.closeN - cur.close0 };
    sec.model = m ? { hist: m.hist.map((v, i) => v * 0.6 + hist[i] * 0.4), twitch: m.twitch * 0.6 + now.twitch * 0.4, close: m.close * 0.6 + now.close * 0.4 } : now;
  }
  bookEvent(run, { type: 'ghostSection', k: cur.k, complete, plays: sec.plays, mode: run.ghost.mode, ghostDied: !!cur.ghostDied });
  cur = null;
}
function ghostTick(real) {
  const s = run, g = s.ghost, r = s.r, k = Math.floor(s.dist / 200), m = s.dist - k * 200;
  if (!cur || cur.k !== k) {
    finishSection(true);
    cur = { k, line: [], hist: Array(8).fill(0), vel: 0, n: 0, close0: s.closeN };
    const sec = G.secs[k];
    g.mode = sec && sec.line && runSec[k]?.fixed ? 'replay' : sec && sec.model ? 'model' : null;
    if (g.dead || g.x === null) { g.x = s.me.x; g.dead = false; }
    g.bot = { aim: g.x, next: 0 };
  }
  const xn = (s.me.x - r.x) / r.w;
  while (cur.line.length <= Math.floor(m)) cur.line.push(Math.round(xn * 1000) / 1000);
  cur.hist[Math.min(7, Math.max(0, Math.floor(xn * 8)))] += real; cur.vel += Math.abs(s.read.vel) * real; cur.n += real;
  if (!g.mode || g.dead) { g.x = null; return; }
  const sec = G.secs[k];
  if (g.mode === 'replay') { // your old line, eased between the metres it was recorded at
    const L = sec.line, i = Math.min(L.length - 1, Math.floor(m)), f = m - Math.floor(m);
    const tx = r.x + (L[i] + ((L[i + 1] ?? L[i]) - L[i]) * f) * r.w;
    g.x += (tx - g.x) * Math.min(1, real * 10);
  } else { // you, as a model: your lanes, your twitchiness, your appetite for close calls
    const M = sec.model, b = g.bot;
    b.next -= real;
    if (b.next <= 0) {
      b.next = Math.max(0.1, Math.min(0.32, 0.32 - M.twitch * 0.08));
      const v = { x: g.x, y: g.y, w: g.w, h: g.h };
      b.aim = aim(s, v, (x) => 0.8 * M.hist[Math.min(7, Math.max(0, Math.floor(((x - r.x) / r.w) * 8)))])
        + (Math.random() - 0.5) * 2 * (0.1 + Math.min(0.25, M.close * 0.04)) * r.lane;
    }
    const cap = (r.w / s.cross) * real;
    g.x += clamp(b.aim - g.x, -cap, cap);
  }
  g.tilt += (clamp((g.x - (g.px ?? g.x)) / Math.max(real, 1e-3) * 0.0007, -0.5, 0.5) - g.tilt) * Math.min(1, real * 14); g.px = g.x;
  // the ghost can crash too; it comes back at the next section
  for (const c of s.cars) {
    if (c.flung) continue;
    if (g.x + g.w * 0.36 > c.x + c.w * 0.12 && g.x - g.w * 0.36 < c.x + c.w * 0.88 && g.y - g.h * 0.4 < c.y + c.h * 0.92 && g.y + g.h * 0.4 > c.y + c.h * 0.08) {
      g.dead = true; cur.ghostDied = true; sparks(g.x, g.y, '#3d8bff', 18, 240);
      bookEvent(s, { type: 'ghostCrash', k, mode: g.mode, kind: c.kind });
      break;
    }
  }
}

// ---- The relationship with the road (idea/road-speaks): one number, -1 hates you .. +1 loves you ----
function relNow() {
  const o = LAB && /rel=(-?[\d.]+)/.exec(location.hash); // lab only: #rel=-0.8 tries a beat
  return o ? Math.max(-1, Math.min(1, +o[1])) : ((P.road ||= { rel: 0 }).rel);
}
function roadBeat() { return beatFor(relNow()); }

function startRun(m, seed = (Math.random() * 2 ** 31) | 0, side = 0) {
  mode = m;
  const retry = eng.endedAt ? (Date.now() - eng.endedAt) / 1000 : null, how = eng.ended;
  if (retry !== null && how === 'crash' && retry < 5 && P.engage?.length) P.engage[P.engage.length - 1][1] = 1; // straight back: it got to you
  eng.endedAt = 0; engNext = 0; eng.flat = 0;
  G = m === 'endless' ? loadG() : null; runSec = {}; cur = null;
  const race = m !== 'endless';
  fit(race ? T.RACE_W : soloW());
  run = newRun({ mode: m, W: view.W, seed, road: null, // just-fun: no relationship beats (they closed lanes and changed rules under you)
     startSpeed: m === 'endless' ? engagingSpeed() : null, sectionSeed: G ? sectionSeed : null, side, dial: P.dial, cross: P.settings.cross, rageWon: P.rageWon, best: P.best, known: m === 'endless' ? (P.known || []) : null });
  run.retryS = retry === null ? null : Math.round(retry); // seconds since the last run ended: how fast you came back
  if (G) run.ghost = { x: null, y: run.me.y, w: run.me.w, h: run.me.h, prog: 0, stall: 0, tilt: 0, mode: null };
  if (m === 'online') run.ghost = { x: null, y: run.me.y + run.me.h, w: run.me.w, h: run.me.h, prog: 0, stall: 0, tilt: 0 };
  demo = null; target = run.me.x; fx.parts.length = fx.rings.length = 0;
  voice = makeVoice(P, m, Date.now() - lastDeath < 10e3);
  profile.startedRun(P);
  countdown = race ? 3 : 0; trash.last = -99; trash.lead = 0; trash.behindAt = -99;
  cap.until = 0; $('say').classList.remove('on');
  // the input trace: the run's seed and settings, then every change of the thumb's target as it reached the rules
  // (steps since the last change and x in half pixels, base 36), enough to replay the run in the same rules
  book = LAB ? { events: [], samples: [], nextT: 0, n: 0, lastN: 0, lastX: null, input: [],
    trace: { seed, W: view.W, mode: m, cross: P.settings.cross, dial: P.dial, rageWon: P.rageWon, best: P.best, dt: DT } } : null;
  if (book) { book.trace.startSpeed = Math.round(run.speed); book.events.push({ t: 0, type: 'start', speed: Math.round(run.speed), retryS: retry === null ? -1 : Math.round(retry), after: how || 'none' }); }
  show('play');
}

// ---- Captions: one at a time, never cut off ----
function say(text) {
  if (mode === 'endless') return false; // one road: runs are silent; the road says its piece on the end screen
  if (!text || performance.now() < cap.until) return false;
  const el = $('say'); el.textContent = text; el.classList.add('on');
  cap.until = performance.now() + (1.8 + text.length * 0.05) * 1000;
  clearTimeout(say.t); say.t = setTimeout(() => el.classList.remove('on'), cap.until - performance.now());
  return true;
}

// ---- Trash talk (Race a friend only; lines are in trash-talk.js) ----
const trash = { last: -99, lead: 0, behindAt: -99 };
function trashLine(moment) {
  const who = P.settings.who, lines = (who === 'wicked' ? TO_WICKED : who === 'paul' ? TO_PAUL : null)?.[moment];
  return lines && lines.length ? lines[Math.floor(Math.random() * lines.length)] : null;
}
function talk(moment) {
  if (!run || run.t - trash.last < 8) return;
  if (say(trashLine(moment))) trash.last = run.t;
}

// ---- Input: only the finger's x matters, and it can rest anywhere ----
addEventListener('pointerdown', (e) => { audio.start(); if (screen === 'play') target = toWorld(e.clientX); }, true);
addEventListener('pointermove', (e) => { if (screen === 'play' && (e.pointerType === 'mouse' || e.buttons || e.pressure > 0)) target = toWorld(e.clientX); });
cv.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
cv.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
addEventListener('keydown', (e) => {
  audio.start();
  if (e.key === 'ArrowLeft') keys = -1; else if (e.key === 'ArrowRight') keys = 1;
  else if ((e.key === ' ' || e.key === 'Enter') && screen === 'end' && performance.now() - endAt > 500) again();
});
addEventListener('keyup', (e) => { if ((e.key === 'ArrowLeft' && keys < 0) || (e.key === 'ArrowRight' && keys > 0)) keys = 0; });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { paused = true; if (run && !run.over && screen === 'play') { markBored(2); if (book) bookEvent(run, { type: 'background' }); } }
  else if (paused) { paused = false; if (run && !run.over && mode !== 'online') countdown = Math.max(countdown, 1.5); }
});

// ---- Events from the rules: sparks, sound, shake ----
const panX = (x) => run ? (x - run.W / 2) / (run.W / 2) : 0;
function sparks(x, y, color, n = 12, sp = 220) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * sp;
    fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.25 + Math.random() * 0.4, color, size: 2 + Math.random() * 2.5 });
  }
}
function handle(s) {
  for (const e of s.events) {
    bookEvent(s, e);
    const mine = e.who === 'me' || e.who === undefined;
    switch (e.type) {
      case 'sleepBump': fx.rings.push({ x: e.x, y: e.y, color: '#ffaa5a', size: 0.8, t: 0 }); break; // a soft nudge, nothing more
      case 'close':
        if (s.sleep) break; // no fireworks while you wind down
        if (e.who === 'me' && e.wrong) { fx.rings.push({ x: s.me.x, y: s.me.y, color: '#ffc83c', size: 1.4, t: 0 }); sparks(s.me.x, s.me.y, '#ffc83c', 10); }
        if (e.who !== 'me') break;
        fx.rings.push({ x: s.me.x, y: s.me.y, color: e.streak > 2 ? '#fff' : '#7fc4ff', size: 0.6 + Math.min(1, e.streak * 0.2), t: 0 });
        sparks(s.me.x + e.side * s.me.w * 0.5, s.me.y, '#7fc4ff', 6 + e.streak * 2);
        fx.kick = Math.max(fx.kick, 0.6);
        // the payoff (design spec): time catches for 120 ms, your car shudders, air lines whip off the side you threaded;
        // a third in a row turns the road's edges your colour, a fifth lands a full beat of slow motion
        fx.slow = Math.max(fx.slow, e.streak >= 5 ? 0.7 : e.streak >= 2 ? 0.2 : 0.12); fx.shudder = 0.15;
        fx.whoosh.push({ side: e.side, streak: e.streak, t: 0 });
        if (e.streak >= 3) fx.edgeBlue = 1;
        if (e.streak >= 5) { fx.flash = Math.max(fx.flash, 0.15); fx.rings.push({ x: s.me.x, y: s.me.y, color: '#fff', size: 3, t: 0 }); }
        if (e.streak % 10 === 0) { fx.shockT = 0.9; fx.flash = Math.max(fx.flash, 0.3); sparks(s.me.x, s.me.y, '#ffc83c', 40, 320); audio.sfx('survived'); } // every tenth link: a gold shockwave
        audio.sfx('close', panX(e.x) * 0.5, e.streak);
        break;
      case 'crash':
        sparks(e.x, e.y, mine ? '#4aa8ff' : '#ff8a2a', 26, 300); sparks(e.x, e.y, '#ffe27a', 10, 300);
        fx.shake = Math.max(fx.shake, mine ? (s.race ? 8 : 14) : 4);
        audio.sfx(s.race ? 'bump' : mine ? 'crash' : 'crunch', panX(e.x));
        if (mine && !s.race) fx.broke = 1.6; // the film snapped: the music stops while the reel flaps out
        if (mine) { fx.flash = s.race ? 0.2 : 0.5; if (!s.race) fx.hitstop = 0.075; if (navigator.vibrate) navigator.vibrate(s.race ? 60 : 160); }
        if (mine && mode === 'online') talk('crash');
        break;
      case 'fling': sparks(e.x, e.y, e.color, 10); audio.sfx('bump', panX(e.x)); fx.shake = Math.max(fx.shake, 3); break;
      case 'pickup': if (mine) { audio.sfx('pickup'); fx.rings.push({ x: s.me.x, y: s.me.y, color: '#fff', size: 1, t: 0 }); } break;
      case 'shieldPop': if (mine) { audio.sfx('shield'); fx.rings.push({ x: s.me.x, y: s.me.y, color: '#c8ecff', size: 1.5, t: 0 }); } break;
      case 'launch': if (mine) audio.sfx('launch'); break;
      case 'roadShow': sparks(e.x, e.y + 20, '#ff8a2a', 10, 160); break; // Race the road: a trick, for show
      case 'roadTry': sparks(e.x, e.y + 24, '#ff8a2a', 26, 300); fx.shake = Math.max(fx.shake, 3); break; // it floors it
      case 'fire': audio.sfx('boom', panX(e.x)); break;
      case 'pileup': sparks(e.x, e.y, '#ffe27a', 24, 280); sparks(e.x, e.y, '#b7a07c', 14, 200); fx.shake = Math.max(fx.shake, 6); audio.sfx('crunch', panX(e.x)); break;
      case 'moment': audio.sfx('swap'); fx.shake = Math.max(fx.shake, 2); fx.flash = Math.max(fx.flash, 0.12); break;
      case 'feel': { audio.sfx('mood:' + e.mood); const c = MOODS[e.mood]?.tint || '#ffffff'; fx.rings.push({ x: s.me.x, y: s.me.y, color: c, size: 2.2, t: 0 }); break; }
      case 'brake': audio.sfx('horn', panX(e.x)); break;
      case 'oil': if (mine && mode === 'online') room?.send({ oil: { x: (e.slick.x - s.r.x) / s.r.w, P: e.slick.P } }); break;
      case 'oilHit': sparks(e.x, e.y, '#9dff5a', 14); audio.sfx('bump', panX(e.x)); break;
      case 'rageWindup': audio.sfx('windup'); fx.shake = Math.max(fx.shake, 3); break;
      case 'coin': sparks(e.x, e.y, '#ffc83c', 8, 160); fx.rings.push({ x: e.x, y: e.y, color: '#ffc83c', size: 0.4, t: 0 }); audio.sfx('coin', panX(e.x) * 0.5, Math.min(6, e.n)); break;
      case 'trailAll': fx.rings.push({ x: s.me.x, y: s.me.y, color: '#ffc83c', size: 3, t: 0 }); sparks(s.me.x, s.me.y, '#ffc83c', 30, 300); fx.flash = Math.max(fx.flash, 0.12); audio.sfx('pickup'); break;
      case 'lorryWarn': audio.sfx('lorryWarn'); fx.shake = Math.max(fx.shake, 5); break;
      case 'setpiece': audio.sfx('crunch'); fx.shake = Math.max(fx.shake, 10); fx.slow = 0.5; fx.flash = Math.max(fx.flash, 0.2); break;
      case 'threat': audio.sfx(e.what, e.what === 'tailgater' ? 0 : panX(s.me.x) * 0.3); break; // each threat has its own stinger (feint: its blinker clicks instead)
      case 'act': audio.sfx(e.what); break;
      case 'feinted': audio.sfx('feinted'); break;
      case 'npcHonk': { const n = performance.now(); if (n - (fx.honkAt || 0) > 120) { fx.honkAt = n; audio.sfx('npcHonk', panX(e.x)); } break; }
      case 'grainSave': audio.sfx('npcHonk', panX(e.x)); break; // idea/safe-grain: a car darts aside for someone on the line (it honks, like any near miss)
      case 'learn': P.known = [...new Set([...(P.known || []), e.what])]; profile.save(P); break; // met once, on a quiet road
      case 'hushEnd': fx.shake = Math.max(fx.shake, 5); fx.honkAt = performance.now(); audio.sfx('hushEnd'); break;
      case 'bluff': fx.rings.push({ x: s.me.x, y: s.me.y, color: '#a46bff', size: 2.5, t: 0 }); break;
      case 'skid': audio.sfx('crunch', panX(e.x)); fx.shake = Math.max(fx.shake, 4); break;
      case 'setpieceSurvived': fx.rings.push({ x: s.me.x, y: s.me.y, color: '#ffc83c', size: 2.5, t: 0 }); sparks(s.me.x, s.me.y, '#ffc83c', 24, 260); break;
      case 'rageSurvived': fx.shockT = 0.9; fx.flash = 0.5; sparks(s.me.x, s.me.y, '#ffd23a', 50, 320); audio.sfx('survived'); break;
      case 'passBest': fx.rings.push({ x: s.me.x, y: s.me.y, color: '#ffc83c', size: 3, t: 0 }); break;
      case 'finish': if (mine && mode === 'online') finishOnline(); break;
    }
  }
  const line = voiceTick(voice, s, performance.now() < cap.until);
  if (line) say(line);
  s.events.length = 0;
}

function labLog(sum, how = 'ended') {
  const extra = { how, build: LAB };
  for (const [k, v] of Object.entries(sum)) if (!['mode', 'seconds', 'metres', 'cause', 'closeCalls', 'bestStreak', 'crashes', 'tension', 'panic', 'dial', 'winner', 'rage'].includes(k) && v != null)
    extra[k] = Array.isArray(v) ? v.join('>') : typeof v === 'object' ? JSON.stringify(v).slice(0, 200) : v;
  logRun({ ...sum, extra, events: book?.events || [], samples: book?.samples || [], trace: book ? { ...book.trace, steps: book.n, input: book.input.join(',') } : null });
  book = null;
}

// ---- Run over ----
let roadLine = '', relBefore = 0;
// The end screen's next goals, drawn, not written: how far you got against your best, and where you and the road stand
function meters() {
  const sum = summary(run), best = Math.max(P.best, 1), k = Math.min(1, sum.metres / best);
  const bar = (inner) => `<div style="position:relative;width:min(70vw,280px);height:10px;margin:14px auto;border-radius:5px;background:rgba(255,255,255,.12);overflow:hidden">${inner}</div>`;
  const dist = bar(`<div style="width:${(k * 100).toFixed(1)}%;height:100%;background:${k >= 1 ? '#ffc83c' : '#3d8bff'}"></div>`);
  const pos = (v) => ((v + 1) / 2 * 100).toFixed(1);
  const rel = (P.road || { rel: 0 }).rel;
  const road = bar(`<div style="position:absolute;inset:0;background:linear-gradient(90deg,#c8263c,#3a3f4a 45%,#3a3f4a 55%,#ffc83c)"></div>`
    + `<div style="position:absolute;top:0;bottom:0;left:${pos(relBefore)}%;width:2px;background:rgba(255,255,255,.35)"></div>`
    + `<div style="position:absolute;top:-2px;bottom:-2px;left:calc(${pos(rel)}% - 3px);width:6px;border-radius:3px;background:#fff"></div>`);
  return dist + road;
}
// the road's tone when it isn't moving the story along: the roast, in its voice (from idea/roast), no numbers
function roastLine(sum) {
  const out = [];
  if (sum.seconds < 12) out.push('that was quick.', 'barely met you.');
  if (sum.panic >= 4) out.push('i felt every one of those swerves.');
  if (sum.tension > 0.6) out.push('you grip too hard.');
  if (sum.tension < 0.2 && sum.seconds > 30) out.push('so calm. suspicious.');
  if (sum.closeCalls >= 8) out.push('you kept scraping my cars.');
  if (sum.wrongShare > 0.3) out.push('you live in the red lanes.');
  if (sum.rage && sum.rage.attacks > sum.rage.survived) out.push('you made me do that.');
  return out.length ? out[Math.floor(Math.random() * out.length)] : null;
}

// The Sign's face follows the relationship: snarl, frown, smirk (a stranger), smile, grin
const FACES = [[-0.65, 'M27 60 Q42 44 52 50 Q62 44 73 56'], [-0.15, 'M27 57 Q50 43 73 57'], [0.15, 'M27 50 H58 Q68 50 72 40'], [0.65, 'M27 46 Q50 60 73 46'], [9, 'M25 42 Q50 68 75 42']];
function signFace(id, rel) { const el = document.querySelector('#' + id + ' .bar'); if (el) el.setAttribute('d', FACES.find(([at]) => rel < at)[1]); }
// What the run log keeps beyond the summary (release 13: what each mode is going for, Paul, Nov 26): your run count,
// how fast you came back, races' margin and lead changes, whether you tried to open the game while Sleep had it locked.
function logged(sum) {
  const x = { ...sum, runNo: P.runs, retryS: run?.retryS ?? undefined };
  if (mode === 'online') { x.margin = Math.round(progressOf(run, run.me) - online.oppProg); x.leadChanges = online.leadChanges || 0; }
  if (P.lockTries || P.woke) { x.lockTries = P.lockTries || 0; x.woke = P.woke ? 1 : 0; P.lockTries = 0; P.woke = false; profile.save(P); }
  return x;
}
function share(sum, how) { if (LAB) labLog(sum, how); else if (P.settings.share) logRun(logged(sum)); }
function endRun() {
  if (run.cause === 'sleep') { // you made it to the end of the road: no score, no again, just bed
    const sum = summary(run); share(sum, 'asleep');
    lockSleep(); show('sleep'); return;
  }
  if (mode === 'endless') {
    const sm = summary(run), before = (P.road ||= { rel: 0 }).rel, beatBefore = roadBeat();
    relBefore = before;
    P.road.rel = nudge(before, { style: sm.styleAvg, closeCalls: sm.closeCalls, seconds: sm.seconds, wrongShare: sm.wrongShare });
    const beatAfter = roadBeat();
    roadLine = beatAfter !== beatBefore || Math.random() < 0.5 ? beatAfter.says : (roastLine(sm) || beatAfter.says);
    if (P.settings.who === 'wicked') roadLine = trashLine('endless') || roadLine; // the road has opinions about Wicked
    if (book) book.events.push({ t: Math.round(run.t), type: 'relationship', before: Math.round(before * 100) / 100, after: Math.round(P.road.rel * 100) / 100, beat: roadBeat().at });
  }
  eng.endedAt = Date.now(); eng.ended = run.cause ? 'crash' : 'quit';
  const s = run, sum = summary(s);
  lastDeath = Date.now();
  if (mode !== 'online') profile.record(P, sum);
  if (G) { finishSection(false); saveG(); }
  profile.save(P);
  share(sum);
  let big, line, note = '';
  if (mode === 'endless') {
    big = `${sum.metres}<small> m</small>`; line = (P.settings.who === 'wicked' && trashLine('endless')) || END[s.cause] || ''; // Wicked gets roasted
    note = sum.metres >= P.best && sum.metres > 0 ? 'new best' : `best ${P.best} m`;
  } else {
    const won = s.winner === 'me', margin = Math.abs(Math.round(progressOf(s, s.me) - (s.rivals[0] ? progressOf(s, s.rivals[0]) : online.oppProg)));
    big = won ? 'FIRST' : 'SECOND';
    line = mode === 'cpu' ? RACE_END[won ? 'cpuLose' : 'cpuWin'] : trashLine(won ? 'win' : 'lose') || RACE_END[won ? 'win' : 'lose'];
    note = `by ${margin} m`;
  }
  if (mode === 'endless') { // just-fun: two goals, your distance and your longest chain of shaves
    const ch = s.bestStreak || 0, newChain = ch > (P.bestChain || 0); P.bestChain = Math.max(P.bestChain || 0, ch); profile.save(P);
    const chainLine = ch >= 2 ? `longest chain ${ch}${newChain ? ', a new best' : ''}` : 'shave them to chain';
    const roast = P.settings.who === 'wicked' && trashLine('endless'); // Wicked still gets roasted; his chain goes under it
    line = roast || chainLine;
    note = `${roast ? chainLine + ' · ' : ''}${sum.metres >= P.best && sum.metres > 0 ? 'new best distance' : `best ${P.best} m`} · best chain ${P.bestChain}`;
  }
  $('end-big').innerHTML = big; $('end-line').textContent = line; $('end-note').textContent = note; // one road: the road's one line, end screen only
  $('end-again').textContent = mode === 'online' ? 'Back to the room' : 'Again';
  endAt = performance.now();
  signFace('end-sign', mode === 'endless' ? roadBeat().at : 0);
  show('end');
  if (mode === 'endless') showEndTop(sum.metres); else $('end-top').textContent = '';
}
function again() { if (sleepLocked()) { show('sleep'); return; } if (mode === 'online') { show('lobby'); lobbyUI(); } else startRun(mode); }

// ---- Race a friend: one room for the two of you (add #room=name to the link for a private one) ----
let room = null;
const online = { peers: 0, opp: null, go: null, oppProg: 0, oppFin: null, myFin: null, sentAt: 0 };
function roomName() { const m = location.hash.match(/room=([a-z0-9-]{1,24})/i); return m ? m[1].toLowerCase() : 'main'; }
function enterLobby() {
  if (!P.settings.who) { show('pick'); return; }
  show('lobby');
  if (!room) room = joinRoom(roomName(), onRoom, (st) => { online.state = st; lobbyUI(); });
  room.send({ hi: 1 });
  lobbyUI();
}
function lobbyUI() {
  const st = online.state;
  $('lobby-status').textContent = st !== 'open' ? 'connecting...' : online.peers > 0 ? 'your friend is here.' : 'waiting for your friend to open Race a friend.';
  $('lobby-go').disabled = !(st === 'open' && online.peers > 0);
}
function onRoom(m) {
  if (typeof m.peers === 'number') { online.peers = m.peers; lobbyUI(); return; }
  if (m.hi && screen === 'lobby') room.send({ here: 1 });
  if (m.go && typeof m.go.seed === 'number' && (screen === 'lobby' || screen === 'end')) beginOnline(m.go.seed, 1);
  if (!run || run.mode !== 'online') return;
  const g = run.ghost, r = run.r;
  if (m.p) {
    const p = m.p;
    if (typeof p.x === 'number') { const x = r.x + clamp(p.x, 0, 1) * r.w; g.x = g.x === null ? x : g.x; g.tx = x; }
    if (typeof p.prog === 'number') {
      g.prog = p.prog; online.oppProg = p.prog;
      const d = progressOf(run, run.me) - p.prog, lead = d > 2 ? 1 : d < -2 ? -1 : online.lead; // who's ahead, with a little give
      if (online.lead && lead !== online.lead) online.leadChanges++;
      online.lead = lead;
    }
    g.stall = p.stall ? 1 : 0; g.spin = p.stall ? Math.sin(run.t * 32) * 0.22 : 0;
    g.shield = !!p.shield; g.dozer = p.dozer ? 1 : 0; g.rockets = p.rockets ? 1 : 0; g.tilt = clamp(+p.tilt || 0, -0.5, 0.5);
  }
  if (m.oil && typeof m.oil.x === 'number' && typeof m.oil.P === 'number') run.slicks.push({ x: r.x + clamp(m.oil.x, 0, 1) * r.w, P: m.oil.P, owner: 'them' });
  if (typeof m.fin === 'number') { online.oppFin = m.fin; settleOnline(); }
}
function beginOnline(seed, side = 0) {
  online.oppFin = online.myFin = null; online.oppProg = 0; online.lead = 0; online.leadChanges = 0;
  startRun('online', seed, side); // whoever pressed Start begins on the left, the friend on the right
}
function finishOnline() { online.myFin = run.t; room?.send({ fin: run.t }); settleOnline(); }
function settleOnline() {
  if (!run || run.over || online.myFin === null) return;
  run.winner = online.oppFin !== null && online.oppFin < online.myFin ? 'them' : 'me';
  run.over = true;
}
function sendPresence() {
  const s = run, r = s.r, me = s.me;
  room?.send({ p: { x: Math.round(((me.x - r.x) / r.w) * 1000) / 1000, prog: Math.round(progressOf(s, me) * 10) / 10,
    stall: me.stall > 0, shield: me.shield, dozer: me.dozer > 0, rockets: me.rockets > 0, tilt: Math.round(me.tilt * 100) / 100 } });
}
function onlineTick() {
  const s = run, g = s.ghost;
  if (g.tx !== undefined) g.x += (g.tx - g.x) * Math.min(1, fx.dt * 20);
  if (performance.now() - online.sentAt > 66) { online.sentAt = performance.now(); sendPresence(); }
  const d = progressOf(s, s.me) - g.prog;
  if (trash.lead > 0 && d < -2) talk('passed');
  trash.lead = d > 2 ? 1 : d < -2 ? -1 : trash.lead;
  if (d < -40 && s.t - trash.behindAt > 20) { trash.behindAt = s.t; talk('behind'); }
  if (s.t > 1 && s.t < 1.1) talk('start');
}

// ---- Buttons ----
for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click', () => {
  audio.start();
  if (b.dataset.mode === 'online') enterLobby();
  else if (b.dataset.mode === 'sleep') { startRun('endless'); startSleep(run); }
  else startRun(b.dataset.mode);
});
$('open-settings').onclick = () => { show('settings'); settingsUI(); };
$('close-settings').onclick = () => { profile.save(P); show('home'); };
$('set-sound').onclick = () => { P.settings.sound = audio.on = !P.settings.sound; settingsUI(); };
$('set-voice').onclick = () => { P.settings.voice = !P.settings.voice; settingsUI(); };
$('set-share').onclick = () => { P.settings.share = !P.settings.share; settingsUI(); };
$('set-who').onclick = () => { P.settings.who = { null: 'paul', paul: 'wicked', wicked: null }[P.settings.who ?? null]; settingsUI(); };
$('set-cross').oninput = (e) => { P.settings.cross = +e.target.value; settingsUI(); };
function settingsUI() {
  $('set-sound').textContent = P.settings.sound ? 'on' : 'off';
  $('set-voice').textContent = P.settings.voice ? 'on' : 'off';
  $('set-share').textContent = P.settings.share ? 'on' : 'off';
  $('set-who').textContent = P.settings.who || 'not set';
  $('set-cross').value = P.settings.cross;
  $('cross-label').textContent = `${P.settings.cross.toFixed(2)} s to cross the road`;
}
for (const b of document.querySelectorAll('[data-who]')) b.addEventListener('click', () => { P.settings.who = b.dataset.who; profile.save(P); enterLobby(); });
$('lobby-go').onclick = () => { const seed = (Math.random() * 2 ** 31) | 0; room.send({ go: { seed } }); beginOnline(seed); };
$('lobby-back').onclick = () => show('home');
$('end-again').onclick = again;
$('end').addEventListener('pointerdown', (e) => { if (mode === 'endless' && !e.target.closest('button') && performance.now() - endAt > 350) again(); }); // tap anywhere: one more
$('end-home').onclick = () => show('home');
$('quit').onclick = () => { if (run && !run.over && mode === 'endless') { markBored(3); run.over = true; run.cause = null; const qs = summary(run); profile.record(P, qs); profile.save(P); if (!LAB && P.settings.share) logRun(logged({ ...qs, cause: 'quit' })); }
  if (G && run) { finishSection(false); saveG(); }
  if (LAB && run && book) labLog(summary(run), 'quit'); show('home'); };

// ---- The loop ----
let last = performance.now(), acc = 0;
function frame(now) {
  const real = Math.min(0.1, (now - last) / 1000); last = now; fx.dt = real;
  const s = run || demo;
  if (s && !paused) {
    if (run && screen === 'play' && countdown > 0) {
      const before = Math.ceil(countdown); countdown -= real;
      if (Math.ceil(countdown) !== before) audio.sfx(countdown <= 0 ? 'go' : 'beep');
    } else if (!(run && screen !== 'play')) {
      if (keys && run) target = clamp((target ?? run.me.x) + keys * (run.r.w / run.cross) * real, 0, run.W);
      if (fx.hitstop > 0) fx.hitstop -= real; else acc += fx.slow > 0 ? real * 0.35 : real; // a crash freezes the frame for a beat
      fx.slow = Math.max(0, fx.slow - real);
      while (acc >= DT && !s.over) {
        if (book && target != null) target = Math.round(target * 2) / 2; // half pixels, so the trace replays exactly
        step(s, DT, run ? { x: target } : { bot: 'cracked' });
        if (run && book) {
          const xq = Math.round((target ?? run.me.x) * 2);
          if (xq !== book.lastX && book.input.length < 40000) { book.input.push((book.n - book.lastN).toString(36) + ':' + xq.toString(36)); book.lastN = book.n; book.lastX = xq; }
          book.n++;
        }
        if (run && mode === 'endless') { eng.vel += Math.abs(s.read.vel) * DT; eng.n += DT; }
        if (run) { bookSample(s); handle(s); } else s.events.length = 0;
        acc -= DT;
      }
      acc = Math.min(acc, DT);
      if (run && mode === 'online' && !run.over) onlineTick();
      if (run && G && !run.over && mode === 'endless') ghostTick(real);
      if (run && !run.over && mode === 'endless' && !run.sleep && lateNight() && run.t > T.SLEEP.NIGHT_AFTER_S) startSleep(run); // it's late: the road decides for you
      if (run && run.over && screen === 'play') { if (!run.overAt) run.overAt = now; if (now - run.overAt > (mode === 'endless' ? 450 : 400)) endRun(); }
      if (!run && demo && demo.over) startDemo();
    }
  }
  // effects
  for (const p of fx.parts) { p.x += p.vx * real; p.y += p.vy * real; p.vx *= 0.96; p.vy *= 0.96; p.life -= real; }
  fx.parts = fx.parts.filter((p) => p.life > 0);
  for (const g of fx.rings) g.t += real;
  fx.rings = fx.rings.filter((g) => g.t < 0.5);
  fx.shake = Math.max(0, fx.shake - real * 30); fx.flash = Math.max(0, fx.flash - real * 2); fx.kick = Math.max(0, fx.kick - real * 2);
  fx.shudder = Math.max(0, fx.shudder - real); fx.edgeBlue = Math.max(0, fx.edgeBlue - real);
  for (const w of fx.whoosh) w.t += real; fx.whoosh = fx.whoosh.filter((w) => w.t < 0.45);
  if (s) fx.beat = 0.5 + 0.5 * Math.sin(s.t * Math.PI * 2 * (1.1 + s.heat * 0.9));
  // sound
  const live = !!run && screen === 'play' && !run.over && countdown <= 0 && !paused;
  if (s) {
    audio.engine(s.speed, live, s.calm);
    fx.broke = Math.max(0, (fx.broke || 0) - real);
    const tw = /^(red|gold)-([\d.]+)$/.exec((s.words && s.words.tint) || ''), warm = (tw ? (tw[1] === 'gold' ? 1 : -1) * +tw[2] : 0) + (s.feel && s.feel.name === 'warming' ? 0.5 : 0);
    audio.music({ heat: s.heat, calm: s.calm, running: live && !(s.words && s.words.silence && s.t < s.words.silence), rage: s.rage && s.rage.phase !== 'calm' ? s.rage.phase : null,
      place: s.race ? 'city' : placeAt(s.dist), warm, hush: live && !!s.hush, lesson: live && !!(s.lesson && s.t < s.lesson.until), broke: fx.broke > 0, guide: grainGuide(s) });
    if (live) audio.tick(s, panX);
    if (live) for (const c of s.cars) if (!c.whooshed && !c.flung && c.y > s.me.y) { c.whooshed = true; audio.sfx('whoosh', panX(c.x + c.w / 2)); }
  }
  // sleep: breathing and the drone
  const sp = run && run.sleep ? sleepP(run) : 0, sleeping = !!(run && run.sleep && (screen === 'play'));
  if (sleeping && !paused) breathTick(real, sp);
  if (screen === 'sleep') { const k = Math.max(0, 1 - (performance.now() - sleepAt) / 90e3); breathTick(real, 1); audio.sleep({ level: k, p: 1, breath: breath.v, pan: breath.sw }); }
  else audio.sleep({ level: sleeping ? Math.min(1, (run.t - run.sleep.from) / 5) : 0, p: sleeping ? sp : 0, breath: breath.v, pan: breath.sw });
  // draw
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.fillStyle = '#07080c'; ctx.fillRect(0, 0, innerWidth, innerHeight);
  if (s) {
    ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.dpr * view.ox, view.dpr * view.oy);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, s.W, s.H); ctx.clip();
    const swang = run && run.sleep && s === run ? sleepP(s) : 0;
    if (swang) { // swangin': the whole picture leans slow and wide, side to side, like a slab easing through traffic
      const k = Math.min(1, (s.t - s.sleep.from) / 8) * breath.sw; // in time with the light and the sound
      ctx.translate(s.W / 2, s.H * 0.7); ctx.rotate(0.018 * k); ctx.translate(-s.W / 2 + 5 * k, -s.H * 0.7);
    }
    draw(ctx, s, fx);
    if (swang) sleepVeil(ctx, s, swang);
    if (run && countdown > 0 && screen === 'play') {
      ctx.fillStyle = '#f2efe6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 120px Overpass, system-ui, sans-serif'; ctx.fillText(String(Math.ceil(countdown)), s.W / 2, s.H * 0.42);
    }
    ctx.restore();
  }
  // your distance, live, top left (Paul: "it should probably show your score live as you run, no?")
  const showM = run && mode === 'endless' && screen === 'play' && !run.over;
  if (showM) { const t = `${Math.round(run.dist + run.bonus).toLocaleString('en-US')} m`; if ($('meter').textContent !== t) $('meter').textContent = t; }
  if ($('meter').hidden === !!showM) $('meter').hidden = !showM;
  requestAnimationFrame(frame);
}
// ---- Sleep (idea/sleep): a mode that winds you down instead of hooking you ----
// Paul, 2026-11-26 ET, 2 AM: "surely playing my intentionally addictive game doesn't help. Musing, sleep mode,
// incredibly invasive to put you to sleep." The Sleep button starts it; after 11 PM Endless slides into it on its
// own after 90 s. Over five minutes the road slows to a crawl and empties, nothing can kill you, the picture goes warm
// and dark, a halo round your car swells and shrinks for you to breathe with (8 s a breath, slowing to 13 s), and in
// your ears the game's own sound sinks under a screwed wash (game/audio.js › sleep, sources in looks/sleep.md), a light
// and a bowl tone swing slowly left and right together, and surf swells with each breath in. Then the screen goes
// black and says one thing, and the game won't open again for six hours (unless you hold a button for 4 s).
const breath = { ph: 0, v: 0, swPh: 0, sw: 0 };
function breathTick(dt, p) {
  // the swing: left, right and back, once every 7 s, slowing to 11 s (bilateral: "not too fast"); eased at each end
  breath.swPh = (breath.swPh + dt / (7 + 4 * p)) % 1; breath.sw = Math.sin(breath.swPh * Math.PI * 2);
  const period = 8 + 5 * p, inF = 0.4 - 0.08 * p; // breathe in for 40% of it, out for longer as you settle
  breath.ph = (breath.ph + dt / period) % 1;
  const x = breath.ph;
  breath.v = x < inF ? 0.5 - 0.5 * Math.cos(Math.PI * x / inF) : 0.5 + 0.5 * Math.cos(Math.PI * (x - inF) / (1 - inF));
}
function lateNight() {
  if (LAB && /night/.test(location.hash)) return true; // lab: #night pretends it's late
  const h = new Date().getHours();
  return h >= T.SLEEP.NIGHT_FROM || h < T.SLEEP.NIGHT_TO;
}
function sleepVeil(c, s, p) {
  const b = breath.v;
  c.save();
  // warm: multiply toward amber, then dark
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = `rgb(255,${Math.round(255 - 110 * Math.min(1, p * 2))},${Math.round(255 - 200 * Math.min(1, p * 2))})`;
  c.fillRect(0, 0, s.W, s.H);
  c.globalCompositeOperation = 'source-over';
  const dark = Math.min(0.97, 0.1 + 0.72 * p + (p > 0.85 ? (p - 0.85) * 1.0 : 0)) - 0.06 * b * (1 - p);
  c.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; c.fillRect(0, 0, s.W, s.H);
  // the breathing halo, round your car: swells as you breathe in, shrinks as you breathe out
  const me = s.me, R = s.W * (0.12 + 0.22 * b), a = (0.35 + 0.25 * b) * (1 - 0.6 * Math.max(0, p - 0.7) / 0.3);
  const g = c.createRadialGradient(me.x, me.y, R * 0.15, me.x, me.y, R);
  g.addColorStop(0, `rgba(255,170,90,${(a * 0.7).toFixed(3)})`); g.addColorStop(0.6, `rgba(255,140,60,${(a * 0.25).toFixed(3)})`); g.addColorStop(1, 'rgba(255,120,40,0)');
  c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(me.x - R, me.y - R, R * 2, R * 2);
  // the light to follow with your eyes: a soft warm lamp gliding left and right across the road, the bowl tone
  // sounding on its side as it reaches each end
  const ox = s.W / 2 + breath.sw * s.W * 0.38, oy = s.H * 0.36, la = 0.5 * (1 - Math.max(0, p - 0.8) / 0.2), OR = s.W * 0.09;
  const og = c.createRadialGradient(ox, oy, 0, ox, oy, OR);
  og.addColorStop(0, `rgba(255,214,160,${la.toFixed(3)})`); og.addColorStop(0.35, `rgba(255,170,100,${(la * 0.4).toFixed(3)})`); og.addColorStop(1, 'rgba(255,140,60,0)');
  c.fillStyle = og; c.fillRect(ox - OR, oy - OR, OR * 2, OR * 2);
  // candy paint: a slow sheen of purple into teal sliding over your car
  const sh = (s.t * 0.25) % 1, cg = c.createLinearGradient(me.x - me.w, me.y - me.h, me.x + me.w, me.y + me.h);
  cg.addColorStop(0, 'rgba(150,60,255,0)'); cg.addColorStop(Math.max(0, sh - 0.15), 'rgba(150,60,255,0)'); cg.addColorStop(sh, `rgba(170,90,255,${(0.55 * (1 - p * 0.5)).toFixed(3)})`);
  cg.addColorStop(Math.min(1, sh + 0.12), `rgba(60,220,220,${(0.22 * (1 - p)).toFixed(3)})`); cg.addColorStop(1, 'rgba(60,220,220,0)');
  c.fillStyle = cg; c.beginPath(); c.roundRect ? c.roundRect(me.x - me.w * 0.42, me.y - me.h * 0.45, me.w * 0.84, me.h * 0.9, me.w * 0.3) : c.rect(me.x - me.w * 0.42, me.y - me.h * 0.45, me.w * 0.84, me.h * 0.9); c.fill();
  c.restore();
}
const SLEEP_KEY = 'ww-sleep-until';
let sleepAt = 0, wakeHold = null;
function sleepLocked() { try { return +(localStorage.getItem(SLEEP_KEY) || 0) > Date.now(); } catch { return false; } }
function lockTry() { P.lockTries = (P.lockTries || 0) + 1; profile.save(P); } // the run log's sign that Sleep didn't stick
function lockSleep() { try { localStorage.setItem(SLEEP_KEY, String(Date.now() + T.SLEEP.LOCK_H * 3600e3)); } catch {} }
function sleepScreen() {
  sleepAt = performance.now(); run = null; demo = null;
  let until = 0; try { until = +(localStorage.getItem(SLEEP_KEY) || 0); } catch {}
  $('sleep-note').textContent = until ? `the road opens again at ${new Date(until).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : '';
  const w = $('sleep-wake'); w.hidden = true; clearTimeout(sleepScreen.t);
  sleepScreen.t = setTimeout(() => { if (screen === 'sleep') w.hidden = false; }, 20e3); // not straight away
}
{ // hold for 4 s to get back in, so a half-asleep thumb can't do it by accident
  const w = $('sleep-wake'), bar = document.createElement('i'); w.prepend(bar);
  const stop = () => { clearInterval(wakeHold); wakeHold = null; bar.style.width = '0'; };
  w.addEventListener('pointerdown', () => {
    const t0 = performance.now(); stop();
    wakeHold = setInterval(() => {
      const k = (performance.now() - t0) / 4000; bar.style.width = Math.min(100, k * 100) + '%';
      if (k >= 1) { stop(); try { localStorage.removeItem(SLEEP_KEY); } catch {} P.woke = true; profile.save(P); show('home'); }
    }, 50);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) w.addEventListener(ev, stop);
}

// ---- Feeling like an app: full screen, portrait, screen kept awake, and new versions without fuss ----
const standalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
function goFullscreen() {
  const el = document.documentElement;
  if (!standalone && !document.fullscreenElement && el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).then(() => window.screen.orientation?.lock?.('portrait')).catch(() => {});
}
for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click', goFullscreen);
let wake = null;
async function keepAwake(on) {
  try {
    if (on && !wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); }
    else if (!on && wake) { await wake.release(); wake = null; }
  } catch { wake = null; }
}
const BUILD = document.querySelector('meta[name=ww-version]')?.content || 'dev';
$('version').textContent = `version ${RELEASE} · ${BUILD}`;
// Between runs (home, settings, end screen, never mid-race), check for a new deploy and quietly reload into it.
async function checkVersion() {
  if (BUILD === 'dev' || document.hidden || ['play', 'lobby', 'pick'].includes(screen) || (screen === 'end' && mode === 'online')) return;
  try {
    const v = (await (await fetch('version', { cache: 'no-store' })).text()).trim();
    if (!/^[0-9a-f]{8}$/.test(v) || v === BUILD || screen === 'play') return;
    try { if (sessionStorage.getItem('ww-reloaded-for') === v) return; sessionStorage.setItem('ww-reloaded-for', v); } catch {} // once per version, never a loop
    location.reload();
  } catch {}
}
setInterval(checkVersion, 60e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); keepAwake(!document.hidden && screen === 'play'); });

show('home');
requestAnimationFrame(frame);
