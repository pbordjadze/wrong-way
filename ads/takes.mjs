// Which runs to film. A change to the rules moves every run, so takes are found, not written down:
//   node ads/takes.mjs     looks through a few thousand seeded runs and saves the best of each kind in ads/takes.json
// Each take: how to look (list of runs, seconds) and score(r), which returns null or { score, start, ... }. `start` is
// where the camera comes in, in seconds from the beginning of the run. r.E: [time, event, detail, pile or pay, x, z].
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { scan } from './find.mjs';

const runs = (n, o) => Array.from({ length: n }, (_, i) => ({ seed: 100 + i * 13, rseed: 3 + i, bot: { react: 0.12, jit: 4 }, ...o }));
const first = (r, type, f = () => true) => r.E.find((e) => e[1] === type && f(e));
const all = (r, type, a = 0, b = 1e9) => r.E.filter((e) => e[1] === type && e[0] >= a && e[0] <= b);
const lived = (r, t) => r.cause === null || r.t > t;
const hot = (r, a, b) => r.S.some((x) => x[5] > 0 && x[0] > a - 0.5 && x[0] < b + 0.5); // while the film is a negative: saved for the one shot that's about it
const pile = (r, a, b) => Math.max(0, ...all(r, 'wreck', a, b).map((e) => e[2]));
// hands: where the thumb goes when it isn't the bot's choice
export const HANDS = {
  lorry: (s, t, AD) => { if (t < 9.5) return; const l = s.cars.filter((c) => c.kind === 'lorry' && c.state === 'drive' && c.z > 230 && c.z < 900).sort((a, b) => a.z - b.z)[0]; if (l) AD.mem.l = l; if (AD.mem.l) return AD.mem.l.x; },
  late: (s, t) => (t < 3.55 ? 45 : undefined), // out of the way until the calm is over
};
const clip = (from, car, type, f, before, after, more = () => 0, n = 500, secs = 24) => ({ list: runs(n, { from, car }), secs, score: (r) => { // the best moment of a kind
  let best = null; for (const e of r.E) if (e[1] === type && e[0] > before + 1.6 && f(e, r) && lived(r, e[0] + after + 0.3) && (type === 'burn' || !hot(r, e[0] - before, e[0] + after))) { const q = { score: pile(r, e[0] - before, e[0] + after) + all(r, 'flinch', e[0] - before, e[0] + after).length * 0.5 + more(e, r), start: e[0] - before, at: before }; if (!best || q.score > best.score) best = q; } return best; } });

// from the moment a wall is in sight, keep pointing at one place in it: slow motion then can't change what happens
HANDS.steady = (s, t, AD) => { const w = s.cars.find((c) => c.wall !== undefined && c.state === 'drive' && c.z < 1000 && c.z > 100); if (w && !s.cars.some((c) => c.state === 'drive' && c.wall === undefined && c.z > -40 && c.z < w.z)) { if (AD.mem.wall !== w.wall) { AD.mem.wall = w.wall; const near = s.cars.filter((c) => c.wall === w.wall && c.kind === 'cop').sort((a, b) => Math.abs(a.x - 215) - Math.abs(b.x - 215))[0]; AD.mem.wx = near ? near.x + 6 : s.me.x; } return AD.mem.wx; } };
export const TAKES = {
  // cars that agree with everything, and one that can't
  agree: { list: [0, 1].flatMap((from) => runs(1500, { from, bot: { react: 0.14, jit: 5 }, hand: 'lorry' })), secs: 18, score: (r) => {
    if (r.cause !== 'lorry' || r.t < 11 || r.t > 16.8) return null; const d = first(r, 'die')[0], w = d - 11.2, F = all(r, 'flinch', w).map((e) => e[0]), g = F.slice(1).map((x, i) => x - F[i]), last = d - F.at(-1);
    if (F.length < 8 || F[0] - w > 1 || last < 1 || last > 2.2 || all(r, 'burn', w).length || first(r, 'die')[4] < 120 || first(r, 'die')[4] > 310) return null;
    return { score: pile(r, w, d) * 0.7 - g.filter((x) => x < 0.6).length * 0.8 - Math.max(...g) * 1.5, start: F[0] - 0.35, die: d - F[0] + 0.35 }; } },
  // three seconds of peace, then you
  courteous: { list: runs(2500, { from: 0, hand: 'late' }), secs: 20, score: (r) => { const w = first(r, 'wreck'); if (!w || w[0] < 4.5 || w[0] > 5.2 || !lived(r, 18) || r.E.some((e) => ['flinch', 'glance'].includes(e[1]) && e[0] < 3.2)) return null; return { score: r.S.find((s) => s[0] >= 16)[6] + pile(r, 4, 15) * 1.5 - all(r, 'burn', 0, 11).length * 25, start: 1, crash: w[0] - 1 }; } },
  // a wall with no gap in it
  wall: { list: runs(1000, { from: 0, hand: 'steady', bot: { react: 0.07, jit: 2 } }), secs: 62, score: (r) => { const k = first(r, 'strike'); if (!k || !lived(r, k[0] + 3)) return null; const calm = all(r, 'flinch', k[0] - 4.2, k[0] - 0.4).length, x = Math.abs(k[4] - 215); return { score: -calm * 2 - x / 60 - all(r, 'burn', k[0] - 7, k[0]).length * 9, start: k[0] - 3.2, at: 3.2 }; } },
  // the cars install an update, then swerve with more confidence (updAt: the game's own update, brought forward)
  update: { list: [1, 3].flatMap((from) => runs(700, { from, updAt: 3.2, bot: { react: 0.12, jit: 4 } })), secs: 16, score: (r) => { if (!lived(r, 13.2) || r.E.some((e) => e[1] === 'burn') || r.E.some((e) => e[1] === 'glance' && e[0] > 4 && e[0] < 8)) return null; const w = all(r, 'wreck', 7.8, 11.5); if (!w.length || w[0][0] > 9.6) return null; return { score: pile(r, 7.8, 11.5) + w.length * 0.4 - Math.abs(all(r, 'shave', 4.4, 7.8).length - 3), start: 1.9 }; } },
  // a criminal record in twelve seconds
  charges: { list: [3, 4].flatMap((from) => runs(1500, { from, bot: { react: 0.15, jit: 6 }, car: 'hatch' })), secs: 22, score: (r) => {
    if (!r.cause || r.cause === 'busted' || r.t < 11) return null; const d = first(r, 'die')[0], w = Math.max(1.6, d - 12.5), seen = new Map(); let n = 0, fl = 0;
    for (const e of r.E) { if (e[0] < w) continue; const c = e[1] === 'flinch' ? (++fl === 1 ? 'menacing' : fl === 10 ? 'ten' : 0) : e[1] === 'wreck' && e[2] === 3 ? 'pile3' : e[1] === 'wreck' && e[2] === 6 ? 'pile6' : e[1] === 'boom' ? 'boom' : e[1] === 'burn' ? 'burn' : 0; if (c && !seen.has(c)) seen.set(c, e[0]); }
    const T = [...seen.values()].sort((a, b) => a - b), tight = T.slice(1).filter((x, i) => x - T[i] < 0.7).length; if (d - (T.at(-1) || 0) > 4.5) return null;
    return { score: seen.size * 2 - tight * 1.2 + Math.min(3, r.S.at(-1)[3] / 4e5) + pile(r, w, d) * 0.2, start: w, die: d - w }; } },
  pileup: clip(1, 'icecream', 'wreck', (e) => e[2] >= 5, 0.9, 0.8),
  tanker: clip(2, 'racer', 'boom', (e) => e[5] > 170 && e[5] < 430, 0.75, 1),
  hunter: clip(3, 'dodgem', 'shave', (e) => e[2] === 'enforcer', 0.9, 0.7, (e, r) => 0),
  cops: { list: [1, 3].flatMap((from) => runs(900, { from, bot: { react: 0.2, jit: 5, nerve: false } })), secs: 26, score: (r) => { let b = null; for (const q of r.S) if (q[2] < 0.16 && q[0] > 4 && lived(r, q[0] + 1.3) && (!b || q[2] < b.lead)) b = { lead: q[2], start: q[0] - 0.5, score: -q[2] * 10 }; return b; } },
  street: clip(4, 'hearse', 'wreck', (e) => e[2] >= 7, 1, 0.7),
  burn: clip(4, 'hatch', 'burn', () => true, 0.6, 2, () => 0, 700, 30),
  strike: { list: [1, 4].flatMap((from) => runs(300, { from, car: 'hatch', hand: 'steady' })), secs: 75, score: (r) => { const k = first(r, 'strike'); if (!k || !lived(r, k[0] + 2)) return null; return { score: -Math.abs(k[4] - 215) / 50 - all(r, 'burn', k[0] - 6, k[0]).length * 9 + all(r, 'flinch', k[0] - 1.6, k[0] - 0.2).length * 0.2, start: k[0] - 0.9, at: 0.9 }; } },
};

// The quiz: stop just before a row, try pointing at each car in it, and keep a row whose three answers differ most.
const ROW = (s) => { const L = s.cars.filter((c) => c.state === 'drive' && c.z > 200 && c.z < 560).sort((a, b) => a.z - b.z); if (L.length < 5 || s.t < 4 || s.cars.some((c) => c.fear > 0 || (c.state !== 'drive' && c.z > -330)) || s.burn > 0 || s.chain > 9 || L[0].z < 235 || L[0].z > 310 || s.lead < 0.5 || s.cars.some((c) => c.z > -60 && c.z < 200 && c.state === 'drive')) return null; return L; };
async function quiz() {
  const list = [1, 2, 3].flatMap((from) => runs(1800, { from })), A = await scan(list, 14, 4, ROW), asks = [];
  for (const r of A) if (r.stop) { const row = r.stop.row.filter((c) => c[2] < r.stop.row[0][2] + 90); if (row.length < 4 || !row.some((c) => c[0] === 'lorry' || c[0] === 'tanker')) continue; row.forEach((c, i) => asks.push({ key: `${r.seed}/${r.from}`, seed: r.seed, rseed: r.rseed, bot: r.bot, from: r.from, stop: r.stop.t, aim: c[1], kind: c[0], z: c[2], i })); }
  console.log(`quiz: ${asks.length / 5 | 0} rows to try`);
  const R = await scan(asks.map((a) => ({ ...a, aimAt: a.aim, aimFrom: a.stop })), 18, 4, null, 2.6), by = new Map();
  R.forEach((r, i) => { const a = asks[i], w = r.E.filter((e) => e[0] > a.stop && e[1] === 'wreck').length, died = r.E.some((e) => e[1] === 'die' && e[0] < a.stop + 2.4), boom = r.E.some((e) => e[1] === 'boom' && e[0] > a.stop); (by.get(a.key) || by.set(a.key, []).get(a.key)).push({ ...a, w, died, boom }); });
  const out = []; for (const [, C] of by) { const alive = C.filter((c) => !c.died).sort((a, b) => a.w - b.w), dead = C.find((c) => c.died); if (alive.length < 2 || !dead) continue; const lo = alive[0], hi = alive.at(-1); if (lo.w < 1) continue; out.push({ score: hi.w - lo.w * 1.5 + (hi.boom ? 3 : 0), ...lo, pick: [lo, dead, hi].sort((a, b) => a.aim - b.aim).map(({ aim, z, w, died, boom, kind }) => ({ aim, z, w, died, boom, kind })) }); }
  return out.sort((a, b) => b.score - a.score).slice(0, 5);
}
export const load = () => JSON.parse(readFileSync(new URL('takes.json', import.meta.url), 'utf8'));
if (process.argv[1]?.endsWith('takes.mjs')) {
  const only = process.argv[2]?.split(','), file = new URL('takes.json', import.meta.url), out = existsSync(file) ? load() : {};
  for (const [name, T] of Object.entries(TAKES)) { if (only && !only.includes(name)) continue;
    const R = (await scan(T.list.map((x) => ({ ...x, hand: x.hand && HANDS[x.hand] })), T.secs)).map((r, i) => ({ r, q: T.score(r), i })).filter((x) => x.q).sort((a, b) => b.q.score - a.q.score);
    if (!R.length) { console.log(`${name}: nothing found`); process.exitCode = 1; continue; }
    const best = R.slice(0, 5).map(({ q, i }) => ({ ...T.list[i], ...q })); out[name] = best; console.log(`${name}: ${R.length} found.`, best.map((b) => `${b.seed}/${b.from} ${b.score.toFixed(1)}`).join('  ')); }
  if (!only || only.includes('quiz')) { out.quiz = await quiz(); console.log('quiz:', JSON.stringify(out.quiz[0]?.pick)); }
  writeFileSync(file, `${JSON.stringify(out, null, 1).replace(/\n\s{3,}/g, ' ').replace(/\n\s{2}\}/g, ' }')}\n`);
}
