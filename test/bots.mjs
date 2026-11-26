// Bot playtests for the rules in game/sim.js, run in Node (no browser): node wrong-way/test/bots.mjs
// Prints how far each skill gets in Endless, what kills it, and whether the oracle survives every rage pattern.
import { newRun, step, summary, progressOf } from '../game/sim.js';
import { T } from '../game/config.js';

const DT = 1 / 120;
const W = Number(process.env.W || 430);

function endless(skill, { seconds = 150, seed, dial = 1, startM = 0 } = {}) {
  const s = newRun({ mode: 'endless', W, seed: seed ?? Math.floor(Math.random() * 2 ** 31), dial });
  if (startM) { s.dist = startM; s.speed = Math.min(T.MAX_SPEED, T.START_SPEED + startM * 0.25); }
  const rage = { attacks: 0, survived: 0, kinds: {} };
  let captions = 0;
  while (!s.over && s.t < seconds) {
    step(s, DT, { bot: skill });
    for (const e of s.events) {
      if (e.type === 'rageAttack') { rage.attacks++; rage.kinds[e.kind] = (rage.kinds[e.kind] || 0) + 1; }
      if (e.type === 'rageSurvived') rage.survived++;
    }
    s.events.length = 0;
  }
  return { ...summary(s), alive: !s.over, rage, inRage: s.rage.phase !== 'calm' };
}

function cpuRace(skill, seed) {
  const s = newRun({ mode: 'cpu', W: T.RACE_W, seed, skill: 'good' });
  while (!s.over && s.t < 400) { step(s, DT, { bot: skill }); s.events.length = 0; }
  return { winner: s.winner, margin: Math.round(progressOf(s, s.me) - progressOf(s, s.rivals[0])), seconds: Math.round(s.t) };
}

const N = Number(process.env.N || 6);
for (const skill of ['casual', 'good', 'cracked', 'oracle']) {
  const runs = [...Array(N)].map((_, i) => endless(skill, { seed: 1000 + i }));
  const causes = {};
  for (const r of runs) causes[r.cause || 'alive'] = (causes[r.cause || 'alive'] || 0) + 1;
  console.log(skill.padEnd(8), 'metres', runs.map((r) => r.metres).join(' '), '| causes', JSON.stringify(causes),
    '| rage', runs.reduce((a, r) => a + r.rage.survived, 0) + '/' + runs.reduce((a, r) => a + r.rage.attacks, 0),
    '| died in rage', runs.filter((r) => r.inRage && !r.alive).length);
}
// Oracle against forced rage at every level
let fails = 0, total = 0;
for (let lvl = 0; lvl <= 6; lvl++) for (let k = 0; k < 3; k++) {
  const s = newRun({ mode: 'endless', W, seed: 77 + lvl * 3 + k, rageWon: lvl * 3 });
  s.dist = 600; s.t = 30; s.rage.n = k; s.rageWon = lvl * 3;
  s.rage.anger = 1; s.cars = [];
  let done = false;
  while (!s.over && s.t < 60 && !done) {
    step(s, DT, { bot: 'oracle' });
    for (const e of s.events) if (e.type === 'rageSurvived') done = true;
    s.events.length = 0;
  }
  total++; if (!done) { fails++; console.log('oracle failed rage', s.rage.kind, 'level', lvl, 'cause', s.cause); }
}
console.log(`oracle rage: ${total - fails}/${total} survived`);
const races = [...Array(N)].map((_, i) => cpuRace('good', 500 + i));
console.log('cpu race (good vs good):', races.map((r) => `${r.winner} ${r.margin}m ${r.seconds}s`).join(', '));

// Online determinism: two phones, same seed, different thumbs, see the same traffic
{
  const a = newRun({ mode: 'online', W: T.RACE_W, seed: 4242 }), b = newRun({ mode: 'online', W: T.RACE_W, seed: 4242, side: 1 });
  let same = true;
  for (let i = 0; i < 120 * 90 && same; i++) {
    step(a, DT, { bot: 'casual' }); step(b, DT, { bot: 'cracked' }); a.events.length = b.events.length = 0;
    const ca = new Map(a.cars.filter((c) => !c.flung).map((c) => [c.id, c])), cb = b.cars.filter((c) => !c.flung);
    for (const c of cb) { const o = ca.get(c.id); if (o && (o.kind !== c.kind || Math.abs(o.x - c.x) > 1e-6 || Math.abs(o.y - c.y) > 1e-6)) same = false; }
    if (a.carN !== b.carN) same = false;
  }
  console.log(`online determinism: ${same ? 'same road on both phones' : 'DIFFERENT ROADS'} (${a.carN} cars over 90 s)`);
}
