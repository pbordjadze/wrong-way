// What this phone remembers. localStorage only.
import { CARS } from './tune.js';
import { CHARGES } from './charges.js';
import { LOOKS } from './looks.js';
const KEY = 'wrongway.v2';
const FRESH = { runs: 0, best: 0, bestChain: 0, bestPile: 0, wrecks: 0, pay: 0, place: 0, from: 0, finished: 0, forever: 0, charges: {}, car: 'hatch', look: LOOKS[0].id, lesson: true, wall: true, daily: { day: '', best: 0, runs: 0 },
  duels: { won: 0, lost: 0 }, settings: { sound: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, share: true, buzz: true, remind: null } };
function load() {
  try { const p = JSON.parse(localStorage.getItem(KEY)) || {}; return { ...FRESH, ...p, daily: { ...FRESH.daily, ...p.daily }, duels: { ...FRESH.duels, ...p.duels }, settings: { ...FRESH.settings, ...p.settings }, charges: { ...p.charges } }; }
  catch { return structuredClone(FRESH); }
}
export const save = load();
export function keep() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {} }
export function wipe() { const { shop, testShop } = save; try { localStorage.setItem(KEY, JSON.stringify({ shop, testShop })); } catch {} } // what was bought stays bought
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const count = () => CHARGES.filter((c) => save.charges[c.id]).length;
export const unlocked = (car) => count() >= car.need;

// Books a finished run. Returns what's new: { best, charges, cars }.
export function book(s) {
  const before = CARS.filter(unlocked).length, had = save.best;
  save.runs++; save.wrecks += s.wrecks; save.pay += s.pay;
  save.bestChain = Math.max(save.bestChain, s.bestChain); save.bestPile = Math.max(save.bestPile, s.bestPile);
  if (s.startPlace <= save.place) save.place = Math.max(save.place, Math.min(4, s.startPlace + s.placesDone)); // a dare can start further than you've been, which doesn't count
  if (s.finished) save.finished++;
  let best = false;
  if (s.mode === 'drive' && !s.day) { best = s.pay > had && had > 0; save.best = Math.max(had, s.pay); }
  if (s.mode === 'forever') { best = s.pay > save.forever && save.forever > 0; save.forever = Math.max(save.forever, s.pay); }
  if (s.mode === 'daily') { const d = today(); if (save.daily.day !== d) save.daily = { day: d, best: 0, runs: 0 }; save.daily.runs++; best = s.pay > save.daily.best && save.daily.best > 0; save.daily.best = Math.max(save.daily.best, s.pay); }
  const charges = CHARGES.filter((c) => !save.charges[c.id] && c.test(s, save));
  for (const c of charges) save.charges[c.id] = today();
  keep();
  return { best, charges, cars: CARS.filter(unlocked).slice(before) };
}
