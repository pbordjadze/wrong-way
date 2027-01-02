// Bots drive the rules in Node. Prints how long each lives, what ends it, and what it earns; exits 1 if the promises
// the design makes don't hold (README, Testing). node test/bots.mjs [runs]
import { newRun, step, metres } from '../game/sim.js';
import { thumb } from '../game/driver.js';
import { W } from '../game/tune.js';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
const N = +process.argv[2] || 40, DT = 1 / 120;

const BOTS = {
  still: () => {},
  weave: (s) => { s.me.tx = W / 2 + Math.sin(s.t * 2.2) * 165; }, // a thumb that isn't reading anything
};
const bots = { still: BOTS.still, weave: BOTS.weave, timid: { react: 0.2, jit: 5, nerve: false }, casual: { react: 0.3, jit: 13 }, good: { react: 0.18, jit: 7 }, cracked: { react: 0.07, jit: 2 },
  kicker: { react: 0.18, jit: 7, kick: 60 }, // a good thumb that also lines wrecks up with the next row
  bridge: { react: 0.18, jit: 7, place: 3 },
  lastleg: { react: 0.18, jit: 7, place: 4 } } // a good thumb starting from the last place, as anyone who has reached it can
;
const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
function trial(name) {
  const rs = [];
  for (let i = 0; i < N; i++) {
    const s = newRun({ seed: 1000 + i * 77, place: bots[name].place || 0 }); let q = i * 9301 + 7, burning = 0;
    const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647;
    const bot = typeof bots[name] === 'function' ? bots[name] : thumb({ ...bots[name], rnd });
    while (!s.over && s.t < 500 && !s.home) { bot(s); step(s, DT); s.events.length = 0; if (s.burn > 0) burning += DT; }
    rs.push({ t: s.t, m: metres(s), pay: s.pay, chain: s.bestChain, pile: s.bestPile, kicks: s.kicks, kh: s.kickHits, share: burning / s.t, walls: s.wallsDown, cause: s.finished ? 'finished' : s.cause || 'time' });
  }
  const causes = {};
  for (const r of rs) causes[r.cause] = (causes[r.cause] || 0) + 1;
  const m = (k) => med(rs.map((r) => r[k]));
  const o = { t: m('t'), m: m('m'), pay: m('pay'), kh: m('kh'), fin: (causes.finished || 0) / N };
  o.text = `${name.padEnd(8)} ${o.t.toFixed(0)}s ${o.m.toFixed(0)}m $${o.pay} (max $${Math.max(...rs.map((r) => r.pay))}) chain ${m('chain')} pile ${m('pile')} burning ${Math.round(m('share') * 100)}% walls ${m('walls')} kicks ${m('kicks')} into ${m('kh')} finished ${Math.round(o.fin * 100)}% ${JSON.stringify(causes)}`;
  return o;
}
if (!isMainThread) parentPort.postMessage(trial(workerData));
else { // one thread per bot
  const one = (name) => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: name, argv: process.argv.slice(2) });
    w.on('message', (o) => ok([name, o])); w.on('error', no);
  });
  const res = Object.fromEntries(await Promise.all(Object.keys(bots).map(one)));
  for (const o of Object.values(res)) console.log(o.text);
  const fails = [];
  const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) fails.push(what); };
  check(res.still.t < 40 && res.weave.t < 12, 'not reading the road ends a run quickly');
  check(res.casual.t > 18 && res.casual.t < 80, 'a casual thumb gets a run worth having');
  check(res.good.t > res.casual.t && res.cracked.t > res.good.t, 'better thumbs last longer');
  check(res.cracked.pay / res.cracked.t > 1.5 * res.timid.pay / res.timid.t, 'going at them well pays much better than staying out of the way');
  check(res.kicker.kh > 4 * res.good.kh && res.kicker.pay > 1.2 * res.good.pay, 'kicking wrecks into cars on purpose pays');
  check(res.lastleg.fin >= 0.05 && res.lastleg.fin <= 0.6, `a good thumb gets home from the last place now and then (${Math.round(res.lastleg.fin * 100)}%)`);
  process.exit(fails.length ? 1 : 0);
}
