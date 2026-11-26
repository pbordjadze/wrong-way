// The player's profile lives on this device only (localStorage): best, the hidden difficulty dial, days
// played, the car that gets them most, rage attacks survived, settings and which voice lines were said when.
import { T } from './config.js';

const KEY = 'wrongway.v1';
const fresh = () => ({
  best: 0, dial: T.DIAL.start, runs: 0, rageWon: 0, killers: {}, days: [], lastPlayed: 0, pendingQuit: false,
  said: {}, settings: { sound: true, voice: true, cross: T.CROSS, share: true },
});

export function load() {
  let p = fresh();
  try { p = { ...p, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; p.settings = { ...fresh().settings, ...p.settings }; } catch {}
  // Release 9: run stats are on by default, for phones that already had the game too (Paul: "Make it on by default").
  if (!p.shareV) { p.settings.share = true; p.shareV = 9; }
  // Left after a short run last time (and didn't come back within a few minutes): the road was too much.
  if (p.pendingQuit && Date.now() - p.lastPlayed > 5 * 60e3) { p.dial = clampDial(p.dial + T.DIAL.quit); p.pendingQuit = false; }
  return p;
}
export function save(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {} }

const clampDial = (d) => Math.max(T.DIAL.min, Math.min(T.DIAL.max, d));
const today = () => new Date().toISOString().slice(0, 10);

export function daysAway(p) { return p.lastPlayed ? (Date.now() - p.lastPlayed) / 864e5 : null; }
export function nemesis(p) {
  const e = Object.entries(p.killers).sort((a, b) => b[1] - a[1])[0];
  return e && e[1] >= 3 ? e[0] : null;
}

// After a run (never for bot-driven runs).
export function record(p, sum) {
  p.runs++;
  p.lastPlayed = Date.now();
  if (!p.days.includes(today())) p.days = p.days.concat(today()).slice(-60);
  if (sum.cause) p.killers[sum.cause] = (p.killers[sum.cause] || 0) + 1;
  if (sum.mode !== 'endless') return;
  if (sum.rage) p.rageWon += sum.rage.survived;
  const D = T.DIAL, wasBest = p.best;
  let d = 0;
  if (sum.seconds < D.shortS && sum.tension > D.tense) d -= 0.05 + 0.04 * Math.min(1, (sum.tension - D.tense) / (1 - D.tense));
  if (sum.seconds > D.longS && sum.tension < D.tense) d += 0.05;
  if (wasBest > 0 && sum.metres > wasBest * 0.9) d += 0.01;
  p.dial = clampDial(p.dial + d);
  p.best = Math.max(p.best, sum.metres);
  p.pendingQuit = sum.seconds < D.shortS;
}
export function startedRun(p) { p.pendingQuit = false; }
