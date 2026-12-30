// Why you come back: a wanted level that every run moves, three warrants a day, and days at large. No DOM, no clock:
// settle(r, s, day) takes what's remembered (r), a finished run and today's date. Nothing here can be bought, spent,
// lost, or makes you drive better. MONEY.md has the reasoning.
import { CARS } from './tune.js';
import { CHARGES } from './charges.js';

// ---- wanted level: lifetime damages ----
const M = 1e6;
export const WANTED = [ // damages to get there (millions), what you're wanted as, and the paint it brings
  [0, 'Person of interest'], [0.5, 'Known to police', 'mint'], [2, 'Suspect'], [5, 'Prime suspect', 'violet'], [12, 'Menace'], [24, 'Local menace', 'lime'],
  [42, 'Regional menace'], [70, 'At large', 'pine'], [110, 'Still at large'], [165, 'Armed with a hatchback', 'pink'], [235, 'Do not approach'], [320, 'Public enemy', 'teal'],
  [425, 'Public enemy No. 9'], [550, 'Public enemy No. 5', 'bone'], [700, 'Public enemy No. 4'], [880, 'Public enemy No. 3', 'slate'], [1090, 'Public enemy No. 2'], [1340, 'Public enemy No. 1', 'plum'],
  [1640, 'Subject of a documentary'], [2000, 'Subject of a sequel', 'ice'], [2450, 'Subject of a musical'], [3000, 'A software update', 'blank'],
].map(([at, name, paint], i) => ({ n: i + 1, at: at * 1.4 * M, name, paint }));
export function wanted(total) {
  let i = 0; while (i + 1 < WANTED.length && total >= WANTED[i + 1].at) i++;
  const a = WANTED[i], b = WANTED[i + 1];
  return { n: a.n, name: a.name, k: b ? (total - a.at) / (b.at - a.at) : 1, span: b ? b.at - a.at : 0, left: b ? b.at - total : 0, next: b || null, paint: WANTED.slice(i + 1).find((l) => l.paint) || null };
}

// ---- paint: s.paint takes the hex. No reds (the hunters), golds (the chief executive) or oranges (a rival) ----
export const PAINTS = [
  ['plain', 'As it came', null], ['mint', 'Mint', '#35d6a0'], ['violet', 'Violet', '#9a6bff'], ['lime', 'Lime', '#b6f03c'], ['pine', 'Pine', '#1f9d55'], ['pink', 'Bubblegum', '#ff7ac8'], ['teal', 'Deep end', '#0fa3a3'],
  ['bone', 'Bone', '#d9cfb4'], ['slate', 'Unmarked', '#7d8fb0'], ['plum', 'Plum', '#8f3fa8'], ['ice', 'Ice', '#8fe9ff'], ['blank', 'Undriven', '#ffffff'],
  ['day3', 'Lilac', '#c9b3ff'], ['day7', 'A whole week', '#00e5ff'], ['day14', 'Fortnight', '#4b5bf0'], ['day30', 'The whole month', '#7dffb2'],
].map(([id, name, hex]) => ({ id, name, hex }));

// ---- three warrants a day, the same for everyone. sum: over the day; one: in a single run ----
const n = (x) => x.toLocaleString('en-US'), usd = (x) => `$${n(x)}`;
const POOL = [
  [ // a few minutes of playing gets these
    ['wreck150', 'Wreck 150 cars today', 'sum', 150, (s) => s.wrecks], ['flinch80', 'Make 80 cars flinch today', 'sum', 80, (s) => s.flinches],
    ['shave25', 'Shave past 25 cars today', 'sum', 25, (s) => s.shaves], ['drive5', 'Drive 5 times today', 'sum', 5, () => 1],
    ['lorry20', 'Wreck 20 lorries today', 'sum', 20, (s) => s.byKind.lorry || 0], ['burn3', 'Turn the film negative 3 times today', 'sum', 3, (s) => s.burns],
    ['d8m', `Do ${usd(8e6)} of damage today`, 'sum', 8e6, (s) => s.pay],
  ], [ // one decent run
    ['chain40', 'Reach a chain of 40', 'one', 40, (s) => s.bestChain], ['pile6', 'Cause a 6 car pileup', 'one', 6, (s) => s.bestPile],
    ['one150', 'Wreck 150 cars in one run', 'one', 150, (s) => s.wrecks], ['one4m', `Do ${usd(4e6)} of damage in one run`, 'one', 4e6, (s) => s.pay],
    ['neg2', 'Turn the film negative twice in one run', 'one', 2, (s) => s.burns], ['wall1', 'Break a police wall', 'one', 1, (s) => s.wallsDown], ['vip1', 'Wreck the chief executive', 'one', 1, (s) => s.byKind.vip || 0], ['last50', 'Stay out for 50 seconds', 'one', 50, (s) => Math.floor(s.t)],
  ], [ // a run to talk about
    ['chain100', 'Reach a chain of 100', 'one', 100, (s) => s.bestChain], ['pile8', 'Cause an 8 car pileup', 'one', 8, (s) => s.bestPile], ['one600', 'Wreck 600 cars in one run', 'one', 600, (s) => s.wrecks],
    ['one18m', `Do ${usd(18e6)} of damage in one run`, 'one', 18e6, (s) => s.pay], ['shave80', 'Shave past 80 cars in one run', 'one', 80, (s) => s.shaves], ['walls4', 'Break 4 police walls in one run', 'one', 4, (s) => s.wallsDown],
    ['neg4', 'Turn the film negative 4 times in one run', 'one', 4, (s) => s.burns], ['updates3', 'Survive 3 updates in one run', 'one', 3, (s) => s.updates || 0], ['last150', 'Stay out for 150 seconds', 'one', 150, (s) => Math.floor(s.t)],
  ],
].map((tier) => tier.map(([id, text, how, need, get]) => ({ id, text, how, need, get })));
const dayNo = (day) => { const [y, m, d] = day.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
// each tier walks its own list in a fixed shuffled order, so nothing repeats until the list is used up
const ORDER = POOL.map((t, i) => t.map((_, j) => j).sort((a, b) => ((a * 5 + 3 + i) % t.length) - ((b * 5 + 3 + i) % t.length)));
export const warrantsFor = (day) => POOL.map((t, i) => t[ORDER[i][(dayNo(day) + i * 2) % t.length]]);
export const WARRANT_K = [0.08, 0.1, 0.12], ALL_K = 0.1; // of the level you're on: all three are worth 40% of a level

// ---- rush hour: Saturday and Sunday, damages count twice towards the wanted level. Real dates, everyone's the same ----
export const rushHour = (day) => [0, 6].includes(new Date(`${day}T12:00:00Z`).getUTCDay());

// ---- days at large: a run on today's road, day after day ----
export const DAYS = [[3, 'day3'], [7, 'day7'], [14, 'day14'], [30, 'day30']];
const PARDON_EVERY = 7; // one missed day is forgiven, on its own, if the last one was at least this long ago

export const FRESH = { total: 0, day: '', got: [0, 0, 0], done: [false, false, false], days: 0, bestDays: 0, lastDay: '', pardoned: '', paints: ['plain'], paint: 'plain' };
export const seedFrom = (pay) => ({ ...structuredClone(FRESH), total: pay || 0, paints: ['plain', ...WANTED.filter((l) => l.paint && (pay || 0) >= l.at).map((l) => l.paint)] });
function roll(r, day) { if (r.day !== day) { r.day = day; r.got = [0, 0, 0]; r.done = [false, false, false]; } }
export function warrants(r, day) { // for the home screen: how far along each is
  const same = r.day === day;
  return warrantsFor(day).map((w, i) => ({ id: w.id, text: w.text, need: w.need, have: Math.min(w.need, same ? r.got[i] : 0), done: same && r.done[i] }));
}
// days at large as they stand today: alive 'today' (done), 'yes' (drive today's road to keep it) or 'no'
export function atLarge(r, day) {
  if (!r.lastDay) return { days: 0, alive: 'no', next: DAYS[0] };
  const gap = dayNo(day) - dayNo(r.lastDay), ok = gap <= 1 || (gap === 2 && canPardon(r, day)), days = ok ? r.days : 0;
  return { days, alive: gap <= 0 ? 'today' : ok ? 'yes' : 'no', next: DAYS.find(([d]) => d > days) || null };
}
const canPardon = (r, day) => !r.pardoned || dayNo(day) - dayNo(r.pardoned) >= PARDON_EVERY;

function raise(r, by, out) { // move the bar, collect what it passes
  const from = wanted(r.total).n; r.total += Math.round(by); const to = wanted(r.total).n;
  for (const l of WANTED.slice(from, to)) { out.levels.push(l); if (l.paint) give(r, l.paint, out); }
}
function give(r, id, out) { if (!r.paints.includes(id)) { r.paints.push(id); out.paints.push(PAINTS.find((p) => p.id === id)); } }

// Books a finished run, once. Returns { from, to (wanted() before and after), gained, levels, paints, warrants, allWarrants,
// atLarge (the count, if today's road moved it), pardoned }
export function settle(r, s, day) {
  roll(r, day);
  const out = { from: wanted(r.total), gained: 0, levels: [], paints: [], warrants: [], atLarge: null }, start = r.total;
  raise(r, s.pay * (rushHour(day) ? 2 : 1), out);
  warrantsFor(day).forEach((w, i) => {
    const v = w.get(s) || 0; r.got[i] = w.how === 'sum' ? r.got[i] + v : Math.max(r.got[i], v);
    if (!r.done[i] && r.got[i] >= w.need) { r.done[i] = true; out.warrants.push(w.text); raise(r, WARRANT_K[i] * wanted(r.total).span, out); if (r.done.every(Boolean)) { out.allWarrants = true; raise(r, ALL_K * wanted(r.total).span, out); } }
  });
  if (s.mode === 'daily' && r.lastDay !== day) {
    const was = atLarge(r, day), gap = r.lastDay ? dayNo(day) - dayNo(r.lastDay) : 0;
    if (gap >= 0) { // a phone whose clock went backwards keeps what it has
      if (gap === 2 && was.alive === 'yes') { r.pardoned = day; out.pardoned = true; }
      r.days = was.alive === 'yes' ? r.days + 1 : 1; r.bestDays = Math.max(r.bestDays, r.days); r.lastDay = day;
      for (const [d, p] of DAYS) if (r.days >= d) give(r, p, out);
      out.atLarge = r.days;
    }
  }
  out.gained = r.total - start; out.to = wanted(r.total);
  return out;
}
// the watched double: this run's damages count once more towards the wanted level
export function again(r, s, day) { const by = s.pay * (rushHour(day) ? 2 : 1), out = { from: wanted(r.total), levels: [], paints: [] }; raise(r, by, out); out.gained = by; out.to = wanted(r.total); return out; }

// The one line that asks for another go: whatever was truly closest. Only ever a true number.
// s: the run, already booked. save: the game's save, with r in save.rewards.
export function soClose(s, save) {
  const c = [], r = save.rewards, best = save.best || 0, held = CHARGES.filter((x) => save.charges?.[x.id]).length, car = CARS.find((k) => k.need > held);
  if (s.mode === 'drive' && s.pay < best && s.pay >= best * 0.8) c.push([s.pay / best, `${usd(best - s.pay)} short of your worst`]);
  if (car && car.need - held === 1) c.push([0.9, `One more charge: ${car.name}`]);
  if (r) {
    warrants(r, r.day).forEach((w) => { if (!w.done && w.need > 1 && w.have / w.need >= 0.75) c.push([w.have / w.need, `${w.need < 1e5 ? n(w.need - w.have) : usd(w.need - w.have)} off a warrant: ${w.text}`]); });
    const l = wanted(r.total); if (l.next && l.k >= 0.8) c.push([l.k, `${usd(l.left)} from ${l.next.name}`]);
  }
  return c.length ? c.sort((a, b) => b[0] - a[0])[0][1] : null;
}
