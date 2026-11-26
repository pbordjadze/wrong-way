// Replays a lab run's input trace in the rules (node test/replay.mjs [run.json]). With no file it checks that a
// recorded run replays to the same end: same metres, same cause.
import { readFileSync } from 'node:fs';
import { newRun, step, summary } from '../game/sim.js';

export function replay(trace) {
  const s = newRun({ mode: trace.mode || "endless", W: trace.W, seed: trace.seed, startSpeed: trace.startSpeed, dial: trace.dial, cross: trace.cross, rageWon: trace.rageWon, best: trace.best });
  const input = trace.input ? trace.input.split(',').map((p) => p.split(':').map((v) => parseInt(v, 36))) : [];
  let i = 0, next = input.length ? input[0][0] : Infinity, x = s.me.x;
  for (let n = 0; n < trace.steps && !s.over; n++) {
    while (n >= next) { x = input[i][1] / 2; i++; next = i < input.length ? next + input[i][0] : Infinity; }
    step(s, trace.dt || 1 / 120, { x }); s.events.length = 0;
  }
  return s;
}

const file = process.argv[2];
if (file) {
  const run = JSON.parse(readFileSync(file, 'utf8'));
  const s = replay(run.trace);
  console.log('logged', run.metres, run.cause, '| replayed', summary(s).metres, s.cause);
} else {
  // record a bot-driven run the way the page does, then replay it
  const trace = { seed: 12345, W: 430, mode: 'endless', cross: 0.4, dial: 1, rageWon: 0, best: 0, dt: 1 / 120 };
  const s = newRun({ ...trace });
  const input = []; let n = 0, lastN = 0, lastX = null;
  while (!s.over && s.t < 120) {
    const target = s.me.x + Math.sin(n / 37) * 90;
    const xq = Math.round(target * 2);
    step(s, trace.dt, { x: xq / 2 }); s.events.length = 0;
    if (xq !== lastX) { input.push((n - lastN).toString(36) + ':' + xq.toString(36)); lastN = n; lastX = xq; }
    n++;
  }
  const a = summary(s), b = summary(replay({ ...trace, steps: n, input: input.join(',') }));
  console.log('recorded', a.metres, a.cause, '| replayed', b.metres, b.cause, a.metres === b.metres && a.cause === b.cause ? 'SAME' : 'DIFFERENT');
}
