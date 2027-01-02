// Screens, input and the loop. The rules are in sim.js, the picture in look.js.
import { T, CARS, PLACES, TWISTS, RELEASE, W } from './tune.js';
import { newRun, step, metres, revive } from './sim.js';
import { money } from './look.js';
import { LOOKS, lookOf } from './looks.js';
import { sound } from './sound.js';
import { save, keep, wipe, book, today, unlocked } from './save.js';
import { settle, again, wanted, atLarge, rushHour, soClose } from './rewards.js';
import { mk, shop, makeMenus, lookNow, paintNow, extrasNow, closePanel, panel } from './menus.js';
import { statement } from './courteous.js';
import { thumb } from './driver.js';
import { joinRoom, logRun } from './net.js';
import { makeSmooth, even } from './smooth.js';
import { pack, unpack, linkTo } from './dare.js';
import { buzz, share, native, remind } from './phone.js';
import { WEB } from './web.js';

const $ = (id) => document.getElementById(id), DT = 1 / 120;
const canvas = $('game'); let look;
// a look owns everything drawn, so changing it is making another and handing it the run in progress
function wear(id) {
  const L = lookOf(id), root = document.documentElement.style; look?.release?.(); look = L.make(canvas); look.id = L.id; look.resize(); look.calm = save.settings.calm; look.quality = smooth.quality;
  for (const k of new Set(LOOKS.flatMap((l) => Object.keys(l.theme)))) L.theme[k] ? root.setProperty(k, L.theme[k]) : root.removeProperty(k);
}
// a phone that needed fewer dots keeps them for the day, then gets another try one step up
const smooth = makeSmooth({ at: save.dots?.day === today() ? save.dots.i : Math.max(0, (save.dots?.i || 0) - 1), set: (q) => { if (look) look.quality = q; }, saved: (i) => { save.dots = { i, day: today() }; keep(); } });
const BUILD = document.querySelector('meta[name=ww-version]')?.content || '', ONLINE = !!BUILD; // no server: no duel, no log, no version check
let screen = 'home', s = null, bot = null, acc = 0, last = 0, slow = 1, slowT = 0, stop = 0, endT = 0, from = save.from, paused = false, count3 = 0, result = null;
let duel = null; // { room, peers, seed, rival: {x,z,pay,car,over}, sendT, waiting }
const safeTop = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--st')) || 0;
document.documentElement.style.setProperty('--st', 'env(safe-area-inset-top, 0px)');
const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top,0px);width:0'; document.body.append(probe);

const menus = makeMenus({ look: () => look, wear, show });
const SCREENS = ['home', 'pause', 'lobby', 'more', 'end', 'garage', 'sheet', 'shop', 'settings', 'privacy'];
function show(name) {
  screen = name; for (const n of SCREENS) $(n).hidden = n !== name;
  $('bar').hidden = name !== 'play';
  if (name === 'home') { attract(); fillHome(); checkVersion(); }
  if (name === 'garage') menus.garage(); if (name === 'sheet') menus.sheet(); if (name === 'shop') { menus.store(); shop.refresh().then(() => { if (screen === 'shop') menus.store(); }); } if (name === 'settings') fillSettings();
  keepAwake(name === 'play');
}

// ---- runs ----
function attract() { // the demo behind the menu
  dare = null;
  if (duel) { duel.room.close(); duel = null; }
  s = newRun({ seed: Math.floor(Math.random() * 1e9), place: Math.floor(Math.random() * (Math.min(4, save.place) + 1)) }); bot = thumb({ react: 0.08, jit: 2 }); look.reset(); paused = false; slow = 1; stop = 0;
}
const bestOf = (mode) => mode === 'daily' ? (save.daily.day === today() ? save.daily.best : 0) : mode === 'forever' ? save.forever : save.best;
const hash = (str) => { let a = 2166136261; for (const ch of str) a = Math.imul(a ^ ch.charCodeAt(0), 16777619); return a >>> 0; };
const twistOf = (day) => TWISTS[hash(`twist ${day}`) % TWISTS.length];
const carNow = () => (!WEB && unlocked(CARS.find((c) => c.id === save.car)) ? save.car : 'hatch');
// Your own car and everything on it is drawn once behind the menus, so nothing is drawn for the first time mid-drive
let own = null, ownAt = 0, warm = 0; const WARM_S = 1.2;
const dressed = () => { if (!own || ++ownAt % 20 === 0) own = newRun({ car: carNow(), paint: paintNow(), extras: extrasNow() }); return own; };
let dare = null; // someone else's drive, from a link: { mode, place, seed, day, pay, code }
function play(mode, seed) {
  if (dare) { mode = dare.mode === 'daily' && dare.day !== today() ? 'drive' : dare.mode; seed = dare.day ? hash(`wrong-way ${dare.day}`) : dare.seed; }
  else if (mode === 'drive' && from === PLACES.length) mode = 'forever'; // no home at the end of it
  const place = dare ? dare.place : mode === 'drive' ? from : 0, lesson = !dare && mode === 'drive' && save.lesson && place === 0;
  const twist = dare?.day ? twistOf(dare.day) : mode === 'daily' ? twistOf(today()) : null;
  s = newRun({ mode, place, lesson, twist: twist?.id, best: dare ? dare.pay : bestOf(mode), paint: paintNow(), extras: extrasNow(), car: carNow(), seed: mode === 'daily' ? hash(`wrong-way ${today()}`) : seed ?? Math.floor(Math.random() * 2 ** 31) });
  s.dare = dare; s.day = dare?.day || (mode === 'daily' ? today() : '');
  bot = null; warm = look.prepare && s.mode !== 'duel' && !look.prepared ? WARM_S : 0; look.reset(); paused = false; slow = 1; slowT = 0; stop = 0; endT = 0; result = null; acc = 0;
  if (lesson || dare && save.lesson) look.paint('DRIVE AT THEM', 470); else if (mode !== 'duel' && !WEB) look.title((twist?.name || (mode === 'forever' ? 'No way home' : PLACES[place].name)).toUpperCase());
  sound.start(); goFullscreen(); show('play');
}
function heard(e) { // the sim's events, on their way to the picture and the speakers
  if (e.type === 'sign' && s.burn > 0) return; // one thing at a time
  look.event(s, e); if (!bot) sound.event(s, e);
  if (bot) return;
  const timed = s.mode !== 'duel';
  if (e.type === 'flinch' && e.late > 0.7 && timed) stop = 0.05;
  if (e.type === 'wreck' && e.n >= 4 && timed) stop = Math.max(stop, 0.045);
  if (e.type === 'boom' && timed) { stop = 0.07; slow = 0.4; slowT = 0.35; }
  if (e.type === 'strike' && timed) { stop = 0.1; slow = 0.28; slowT = 0.75; }
  if (e.type === 'die') { stop = 0.12; slow = 0.32; slowT = 0.9; }
  if (e.type === 'burn') { stop = 0.08; }
  if (e.type === 'wall' && save.wall) { look.paint('HOLD YOUR NERVE', 640); save.wall = false; keep(); }
  if (!WEB && e.type === 'through' && !s.home && s.mode !== 'duel') look.title(PLACES[s.place].name.toUpperCase());
  if (save.settings.buzz) buzz(e.type);
}
let lessonSeen = -1, held = false;
function lessonPaint() { // the first drive: words on the road, just ahead of the thing they're about
  if (s.lesson === null || s.lesson === lessonSeen) return; lessonSeen = s.lesson;
  if (s.lesson === 2 && !WEB) look.paint('THEY BLINK FIRST', 700); if (s.lesson === 4) look.paint('NOT THE LORRIES', 640);
}

let fps = null, fpsN = 0; const COVERED = new Set(['garage', 'shop', 'sheet', 'settings', 'privacy']);
function frame(now) {
  requestAnimationFrame(frame); if (held) return;
  const gap = now - last, real = even(Math.min(0.05, gap / 1000 || 0), DT); last = now; smooth.frame(gap, screen === 'play' && !paused && !s?.over);
  if (fps && ++fpsN % 30 === 0) fps.textContent = smooth.read();
  if (screen !== 'play' && look.prepare) look.prepare(dressed(), COVERED.has(screen) ? 6 : 4);
  if (COVERED.has(screen)) return; // the road is behind a full page: let the phone rest
  let dt = 0;
  if (s && !paused) {
    if (warm > 0) { warm -= real; if (!look.prepare(s, 12)) warm = 0; } // straight into a drive before it's all drawn: a moment at the start line instead of hitches later
    else if (count3 > 0) { const was = Math.ceil(count3); count3 -= real; if (count3 > 0 && Math.ceil(count3) !== was) look.title(String(Math.ceil(count3))); if (count3 <= 0) look.title('GO'); }
    else if (stop > 0) stop -= real;
    else {
      if (slowT > 0) { slowT -= real; if (slowT <= 0) slow = 1; }
      dt = real * slow; acc += dt;
      while (acc >= DT - 1e-6) { acc -= DT; if (bot) bot(s); if (!bot && s.mode === 'drive') lessonPaint(); step(s, DT); if (s.events.length) { const ev = s.events; s.events = []; ev.forEach(heard); } }
    }
    if (bot && (s.over || s.home) && s.overT > 1.2 || bot && s.home) attract();
  }
  const playing = screen === 'play';
  if (s) look.frame(s, paused ? 0 : dt || (stop > 0 ? 0 : real * 0.0001), { bare: !!bot || screen === 'end', safeTop: probe.offsetHeight, ...(duel && s.mode === 'duel' ? { rival: duel.rival, rivalPay: duel.rival.pay || 0 } : {}) });
  sound.frame({ running: playing && !paused && !s.home, place: PLACES[s.place].id, v: s.v, chain: s.chain, burn: s.burn, lead: s.mode === 'duel' ? 1 : s.lead, dead: s.me.dead, quiet: !playing });
  if (duel) duelTick(real);
  if (playing && s.over && !paused) { endT += real; if (endT > (s.home ? 0.2 : s.mode === 'duel' ? 0.8 : 1.5)) over(); }
  if (screen === 'more' && $('ask').hidden && !asking) { moreT -= real; $('more-left').style.transform = `scaleX(${clamp(1 - moreT / MORE_S, 0, 1)})`; if (moreT <= 0) finish(); }
}

// ---- keep driving? once a run, five seconds to decide, and never on a road everyone is measured on ----
const MORE_S = 6, clamp = (v, a, b) => Math.max(a, Math.min(b, v)); let moreT = 0, asking = false;
function over() {
  if (screen !== 'play') return; if (WEB || s.dare || !shop.canContinue(s, save.runs)) return finish();
  moreT = MORE_S; const best = bestOf(s.mode), short = best - s.pay; $('more-how').textContent = shop.adFree() ? '' : 'watch an ad'; $('more-line').textContent = best && short > 0 && s.pay > best * 0.6 ? `${money(short)} short of your worst` : 'Not done yet?'; show('more');
}
async function keepOn() {
  if (asking) return; asking = true; const ok = await shop.continueRun(); asking = false;
  if (!ok) return finish();
  revive(s); endT = 0; stop = 0; slow = 1; slowT = 0; acc = 0; show('play'); count3 = 3; look.title('3');
}
let settled = null, coined = 0, tryOver = null, leaving = false, runDone = null;
function finish() {
  if (result) return;
  if (s.mode === 'drive' && s.lesson !== null && (s.lesson >= 4 || s.flinches >= 6)) save.lesson = false;
  s.booked = true; result = book(s); result.tally = { flinches: s.flinches, wrecks: s.wrecks, bestPile: s.bestPile, bestChain: s.bestChain }; settled = settle(save.rewards, s, today()); coined = shop.earn({ wrecks: s.wrecks, warrants: settled.warrants.length }); tryOver = shop.tried(); keep(); result.close = soClose(s, save); result.says = statement(s); if (s.finished) from = PLACES.length, save.from = from, keep(); // you've been home. now there's a road that never gets there
  if (s.mode === 'duel' && duel) { duel.room.send({ t: 'end', pay: s.pay }); duel.done = true; }
  if (ONLINE && save.settings.share) logRun({ mode: s.mode, seconds: Math.round(s.t), metres: Math.round(metres(s)), cause: s.cause || '', closeCalls: s.shaves, bestStreak: s.bestChain, crashes: s.crashes, runNo: save.runs, pay: s.pay, flinches: s.flinches, wrecks: s.wrecks, pile: s.bestPile, burns: s.burns, place: s.startPlace + s.placesDone, from: s.startPlace, car: s.car.id });
  if (settled.atLarge) laid(); details = false; $('details').textContent = 'Details'; $('share').hidden = s.mode === 'duel' || s.pay < 1; ticket(); fillDouble(); show('end'); if (runDone !== null && save.runs >= 2) native?.ads.warm(); runDone = s;
}
function laid() { const a = atLarge(save.rewards, today()); remind(save.settings.remind, { droveToday: a.alive === 'today', days: a.days }); }
function fillDouble() { if (WEB) return; // offered only when it would really take you up a level
  const to = settled.to, on = s.mode !== 'duel' && !settled.doubled && to.next && s.pay * (rushHour(today()) ? 2 : 1) >= to.left && shop.canDouble(save.runs); $('double').hidden = !on; if (on) $('double').textContent = `${shop.adFree() ? 'Count it twice and become' : 'Watch an ad to become'} ${to.next.name}`; }
async function twice() { if (settled.doubled || !(await shop.double())) return fillDouble(); const more = again(save.rewards, s, today()); keep(); settled = { ...more, from: settled.to, warrants: settled.warrants, levels: [...settled.levels, ...more.levels], paints: [...settled.paints, ...more.paints], doubled: true }; details = false; ticket(); fillDouble(); }
// leaving a ticket: perhaps an ad, perhaps one offer, then on
async function leave(next) {
  if (WEB) return next(); if (leaving) return; leaving = true;
  try { const good = !!(result?.best || result?.cars.length || settled?.paints.length), glad = good || !!(result?.charges.length || settled?.warrants.length || settled?.levels.length), tried = tryOver; tryOver = null; // a try that just ended gets its question instead of an ad
    const afterAd = s.mode !== 'duel' && await shop.between(save.runs, { good: good || !!tried }), o = (s.mode !== 'duel' || tried) && shop.offer(save.runs, { glad, afterAd, tried }); if (o) await menus.offer(o); else if (native && save.settings.remind === null && settled?.atLarge >= 2 && !afterAd) { const yes = await menus.nudge(); save.settings.remind = yes && await native.notes.allow().catch(() => false); keep(); laid(); } } finally { leaving = false; }
  if (look.id !== lookNow()) wear(lookNow()); next();
}
const STAMP = { busted: 'BUSTED', home: 'GOT AWAY', almost: 'GOT AWAY', time: 'TIME' };
// One number, one joke, one reason to go again. Everything else is behind Details.
let details = false, rolled = null;
function ticket() {
  const el = $('ticket'), put = (tag, text, cls, to = el) => mk(tag, text, cls, to); el.textContent = '';
  if (WEB && s.mode !== 'duel') { // the number, and the one it's measured against
    const best = bestOf(s.mode); put('div', money(s.pay), `total${s.pay >= 1e7 ? ' long' : ''}`);
    if (s.dare || best) put('p', s.dare ? `${money(s.dare.pay)} to beat` : best > s.pay ? `Best ${money(best)}` : 'New best', `one${(s.dare ? s.pay >= s.dare.pay : best <= s.pay) ? ' gold' : ''}`); return;
  }
  const them = s.dare ? s.dare.pay : s.mode === 'duel' && duel ? duel.rival.final ?? duel.rival.pay ?? 0 : null, h = put('h3', 'Traffic citation');
  const fresh = rolled !== result; rolled = result; const calm = save.settings.calm;
  put('div', them === null ? STAMP[s.cause] || 'WRECKED' : s.pay >= them ? 'YOU WIN' : 'YOU LOSE', `stamp${fresh && !calm ? ' slam' : ''}`, h);
  if (details) {
    const n = result.tally, dl = put('dl'), line = (x, y) => { put('dt', x, '', dl); put('dd', y, '', dl); };
    line('Damages', money(s.pay)); if (bestOf(s.mode)) line('Your worst', money(bestOf(s.mode))); line('Made to flinch', n.flinches); line('Vehicles wrecked', n.wrecks); line('Coins', `+${coined.toLocaleString('en-US')}`); line('Biggest pileup', n.bestPile); line('Longest chain', n.bestChain); if (s.closest < 1) line('Closest call', `${s.closest.toFixed(2)} s`);
    if (settled) line('Wanted', settled.to.name); for (const c of result.charges.slice(0, 3)) line('New charge', c.name);
    return;
  }
  const tot = put('div', money(s.pay), `total${s.pay >= 1e7 ? ' long' : ''}`);
  if (fresh && !calm) { const t0 = performance.now(), roll = (now) => { const k = clamp((now - t0) / 550, 0, 1); tot.textContent = money(Math.round((s.pay * (1 - (1 - k) ** 3)) / 50) * 50); if (k < 1 && tot.isConnected) requestAnimationFrame(roll); else { tot.textContent = money(s.pay); if (save.settings.buzz) buzz('boom'); } }; roll(t0); }
  if (them !== null) { put('p', s.dare ? s.pay >= them ? 'Send it back to them.' : `${money(them)} to beat.` : `${money(them)} for them.`, 'one'); return; }
  put('p', result.says, 'says');
  const { cars, charges } = result, up = settled.to.n > settled.from.n, day = settled.atLarge;
  const one = result.best ? (s.mode === 'daily' ? "Today's best." : 'Your worst yet.') : cars.length ? `New in the garage: ${cars[0].name}` : settled.paints.length ? `New paint: ${settled.paints[0].name}` : up ? `Now wanted as: ${settled.to.name}` : day ? `${day} day${day === 1 ? '' : 's'} at large` : settled.warrants.length ? `Warrant served: ${settled.warrants[0]}` : result.close || menus.canGet(coined) || (charges.length ? `New charge: ${charges[0].name}` : '');
  if (one) put('p', one, 'one');
}

// ---- duel: 75 seconds of the same road, most damage wins ----
function openLobby() {
  s && (s.over = false); show('lobby'); const name = /room=([a-z0-9-]{1,24})/.exec(location.hash)?.[1] || 'main';
  if (duel) duel.room.close();
  duel = { rival: { x: W / 2, z: 0, pay: 0, car: 'hatch' }, peers: 0, sendT: 0 };
  duel.room = joinRoom(name, (m) => {
    if (!duel) return;
    if (m.peers !== undefined) duel.peers = m.peers;
    if (m.t === 'go') startDuel(m.seed);
    if (m.t === 'p') { duel.rival.tx = +m.x || 0; duel.rival.d = +m.d || 0; duel.rival.pay = +m.pay || 0; if (CARS.some((c) => c.id === m.car)) duel.rival.car = m.car; }
    if (m.t === 'end') { duel.rival.final = +m.pay || 0; if (screen === 'end' && s.mode === 'duel') ticket(); }
    fillLobby();
  }, (st) => { if (duel) { duel.state = st; fillLobby(); } });
  fillLobby();
}
function fillLobby() { if (!duel) return; const ok = duel.state === 'open' && duel.peers > 0; $('lobby-go').disabled = !ok; $('lobby-go').style.opacity = ok ? 1 : 0.35; $('lobby-status').textContent = duel.state !== 'open' ? 'Connecting.' : ok ? 'They\'re here. 75 seconds, same road, most damage wins.' : 'Waiting for your friend to open Duel too.'; }
function startDuel(seed) { if (!duel) return; duel.rival = { ...duel.rival, pay: 0, final: undefined, d: 0 }; duel.done = false; play('duel', seed); count3 = 3; look.title('3'); }
function duelTick(dt) {
  const r = duel.rival; if (r.tx !== undefined) r.x += (r.tx - r.x) * Math.min(1, dt * 14);
  if (s.mode !== 'duel' || screen !== 'play') return;
  r.z = (r.d || 0) - s.dist; duel.sendT -= dt; if (duel.sendT <= 0) { duel.sendT = 0.09; duel.room.send({ t: 'p', x: Math.round(s.me.x), d: Math.round(s.dist), pay: s.pay, car: s.car.id }); }
}

// ---- screens ----
function fillHome() {
  const d = save.daily.day === today() ? save.daily.best : 0;
  $('daily-line').textContent = d ? money(d) : twistOf(today()).name; const w = wanted(save.rewards.total), at = atLarge(save.rewards, today());
  $('strip-name').textContent = `Wanted: ${w.name}`; $('strip-bar').style.width = `${Math.max(1, w.k * 100)}%`;
  if (at.days) $('daily-line').textContent += ` · day ${at.days + (at.alive === 'yes' ? 1 : 0)}`;
  $('duel').hidden = !ONLINE; $('daily').style.gridColumn = ONLINE ? '' : '1 / -1';
  $('from').hidden = save.place < 1; $('from').innerHTML = ''; $('from').append('from ', Object.assign(document.createElement('b'), { textContent: PLACES[from]?.name || 'No way home' }), ' ›');
}
function fillSettings() { const on = (id, v) => { $(id).textContent = v ? 'On' : 'Off'; $(id).setAttribute('aria-pressed', !!v); }; on('set-sound', save.settings.sound); on('set-calm', save.settings.calm); on('set-buzz', save.settings.buzz); on('set-remind', save.settings.remind); $('row-remind').hidden = !native?.notes; on('set-share', save.settings.share); $('row-share').hidden = !ONLINE; $('row-ads').hidden = !native?.ads.hasPrivacyForm(); $('set-wipe').textContent = 'Clear'; }
const apply = () => { sound.on = save.settings.sound; look.calm = save.settings.calm; keep(); };
const tap = (id, f) => $(id).addEventListener('click', () => { sound.start(); sound.click(); f(); });
tap('drive', () => play('drive')); tap('daily', () => play('daily')); tap('duel', openLobby); tap('open-garage', () => show('garage')); tap('open-shop', () => show('shop')); tap('more-yes', keepOn); tap('more-no', finish); tap('double', twice); tap('details', () => { details = !details; $('details').textContent = details ? 'Back' : 'Details'; ticket(); }); tap('set-ads', () => native?.ads.privacyForm().catch(() => {})); tap('open-privacy', () => show('privacy'));
tap('open-sheet', () => show('sheet')); tap('open-settings', () => show('settings'));
tap('from', () => { from = (from + 1) % (Math.min(4, save.place) + 1 + (save.finished ? 1 : 0)); save.from = from; keep(); fillHome(); });
tap('lobby-go', () => { const seed = Math.floor(Math.random() * 2 ** 31); duel.room.send({ t: 'go', seed }); startDuel(seed); }); tap('lobby-back', () => show('home'));
tap('again', () => leave(() => { if (s.mode === 'duel') { if (duel && duel.peers > 0) { const seed = Math.floor(Math.random() * 2 ** 31); duel.room.send({ t: 'go', seed }); startDuel(seed); } else openLobby(); } else play(s.mode); })); tap('to-home', () => leave(() => show('home')));
tap('share', async () => { // a dare: the link carries this road and this damage
  const url = linkTo(pack({ mode: s.day ? 'daily' : s.mode, day: s.day, place: s.startPlace, seed: s.seed, pay: s.pay })), text = s.dare && s.pay >= s.dare.pay ? `${money(s.pay)}. Same road as you, more damage. Your turn.` : `I did ${money(s.pay)} of damage on this road. Same road, same cars. Do worse.`;
  try { if (await share(text, url)) { $('share').textContent = 'Copied'; setTimeout(() => { $('share').textContent = 'Dare a friend'; }, 1500); } } catch {}
});
async function dared(code) { // a link was opened
  const d = unpack(code); if (!d) return; if (screen === 'play') pause();
  const yes = await panel((b, done) => { mk('h2', money(d.pay), '', b); mk('p', WEB ? 'to beat, on the same road' : 'That much damage, on one road. Same road, same cars. Do worse.', '', b); mk('button', 'Drive it', 'go', b, { onclick: () => { sound.start(); sound.click(); done(true); } }); mk('button', 'Not now', 'btn', b, { onclick: () => done(false) }); });
  if (!yes) return; if (duel) { duel.room.close(); duel = null; } dare = d; play('drive');
}
addEventListener('wwdare', (e) => { globalThis.wwDare = null; dared(e.detail); }); // the app was opened by a link, from app/native.js
function hereByLink() { // the web: the page a dare opens on leaves it here, and it survives signing in
  let code = /#dare=([0-9a-z-]+)/.exec(location.hash)?.[1]; if (code) history.replaceState(null, '', location.pathname + location.search);
  try { const x = JSON.parse(localStorage.getItem('wrongway.dare') || 'null'); localStorage.removeItem('wrongway.dare'); if (!code && x && Date.now() - x.at < 36e5) code = x.code; } catch {}
  if (globalThis.wwDare) { code = globalThis.wwDare; globalThis.wwDare = null; } if (code) dared(code);
}
let taps = 0; $('version').addEventListener('click', () => { if (++taps < 5) return; taps = 0; if (fps) { fps.remove(); fps = null; } else { fps = mk('div', '', 'fps', document.body); } }); // five taps on the version: how smooth it really is on this phone
tap('hold', () => pause()); tap('resume', resume); tap('quit', () => { paused = false; show('home'); });
tap('set-sound', () => { save.settings.sound = !save.settings.sound; apply(); fillSettings(); }); tap('set-calm', () => { save.settings.calm = !save.settings.calm; apply(); fillSettings(); }); tap('set-remind', async () => { save.settings.remind = !save.settings.remind && await native.notes.allow().catch(() => false); keep(); laid(); fillSettings(); }); tap('set-buzz', () => { save.settings.buzz = !save.settings.buzz; apply(); fillSettings(); if (save.settings.buzz) buzz('wreck'); }); tap('set-share', () => { save.settings.share = !save.settings.share; apply(); fillSettings(); });
let sure = false; tap('set-wipe', () => { if (!sure) { sure = true; $('set-wipe').textContent = 'Sure?'; setTimeout(() => { sure = false; fillSettings(); }, 2500); return; } wipe(); location.reload(); });
for (const b of document.querySelectorAll('[data-back]')) b.addEventListener('click', () => { sound.click(); show('home'); });
function pause() { if (screen !== 'play' || s.mode === 'duel' || s.over) return; paused = true; show('pause'); }
function resume() { paused = false; show('play'); }

// ---- the thumb: your car is where your finger is ----
const steer = (e) => { if (screen === 'play' && s) s.me.tx = look.toWorld(e.clientX); };
addEventListener('pointermove', steer); canvas.addEventListener('pointerdown', (e) => { sound.start(); steer(e); if (screen === 'play' && s.me.dead && endT > 0.55) finish(); });
const keys = new Set();
addEventListener('keydown', (e) => { if (!$('ask').hidden) { if (e.key === 'Escape') closePanel(); return; } if (e.key === 'Escape') { if (screen === 'more') finish(); else if (screen === 'play') pause(); else if (screen === 'pause') resume(); else if (screen !== 'home') show('home'); }
  if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && document.activeElement?.tagName !== 'BUTTON') { if (screen === 'end') $('again').click(); else if (screen === 'home') $('drive').click(); else if (screen === 'pause') resume(); }
  const d = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 }[e.key]; if (d) keys.add(d); });
addEventListener('keyup', (e) => { const d = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 }[e.key]; if (d) keys.delete(d); });
setInterval(() => { if (keys.size && screen === 'play') s.me.tx = Math.max(29, Math.min(401, s.me.tx + [...keys].reduce((a, b) => a + b, 0) * 7)); }, 1000 / 60);
addEventListener('wwback', (e) => { if (closePanel()) return e.preventDefault(); if (screen === 'more') { e.preventDefault(); return finish(); } if (screen === 'end') { e.preventDefault(); return $('to-home').click(); } if (screen !== 'home') { e.preventDefault(); if (screen === 'play') s.mode === 'duel' ? show('home') : pause(); else { paused = false; show('home'); } } }); // Android's back button, from app/native.js
addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else checkVersion(); });
addEventListener('resize', () => look.resize());

// ---- feeling like an app ----
const standalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true;
function goFullscreen() { const el = document.documentElement; if (ONLINE && !standalone && !document.fullscreenElement && el.requestFullscreen && matchMedia('(pointer: coarse)').matches) el.requestFullscreen({ navigationUI: 'hide' }).then(() => window.screen.orientation?.lock?.('portrait')).catch(() => {}); }
let wake = null;
async function keepAwake(on) { try { if (on && !wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } else if (!on && wake) { await wake.release(); wake = null; } } catch { wake = null; } }
$('version').textContent = `version ${RELEASE}${BUILD ? ` · ${BUILD}` : ''}`;
async function checkVersion() { // a new deploy reaches phones between runs, never during one
  if (!ONLINE || document.hidden || !['home', 'end', 'settings'].includes(screen) || (screen === 'end' && s.mode === 'duel')) return;
  try { const v = (await (await fetch('version', { cache: 'no-store' })).text()).trim(); if (!/^[0-9a-f]{8}$/.test(v) || v === BUILD || screen === 'play') return; try { if (sessionStorage.getItem('ww-reloaded-for') === v) return; sessionStorage.setItem('ww-reloaded-for', v); } catch {} location.reload(); } catch {}
}
setInterval(checkVersion, 60e3);

// for tests and screenshots: ?stage lets a script hold and step the game
if (/[?&]stage/.test(location.search) || globalThis.wwStage) window.__wwbot = { thumb, step }, window.__ww = { get s() { return s; }, set s(v) { s = v; bot = null; }, get screen() { return screen; }, play, get look() { return look; }, wear, finish, hold(v) { held = v; }, setBot(o) { bot = null; const t = thumb(o); setInterval(() => { if (screen === 'play' && !s.over) t(s); }, 16); }, from(v) { from = v; } };

shop.refresh().then(() => { if (screen === 'home' && !asked && look.id !== lookNow()) wear(lookNow()); });
const asked = /[?&]look=([a-z]+)/.exec(location.search)?.[1] || globalThis.wwLook; wear(asked || lookNow()); apply(); show('home'); if (native) laid(); requestAnimationFrame(frame); hereByLink();
