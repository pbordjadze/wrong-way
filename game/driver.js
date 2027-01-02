// Something that can drive: the bots in test/ and the demo behind the home screen.
import { T, KINDS, W, ROAD_L, ROAD_R } from './tune.js';
import { half, clamp, yields } from './sim.js';

// What happens to someone who goes to x and stays: the first thing that isn't going to break, and when.
export function hits(s, x, hold, kick = 0) {
  const me = s.me, dir = Math.sign(x - me.x), need = Math.abs(x - me.x) / T.STEER; let worst = 9;
  for (const c of s.cars) {
    const [fw, h] = half(c), w = c.state === 'wreck' ? Math.min(fw, c.w * 0.62) : fw, rel = s.v + c.own;
    if (c.z < -h - me.h / 2 || (kick && c.state === 'wreck' && KINDS[c.kind].mass < 3)) continue; // it's for kicking, not for avoiding
    const t0 = Math.max(0, (c.z - h - me.h / 2) / rel), t1 = (c.z + h + me.h / 2) / rel;
    if (t0 > 1.9) continue;
    const at = c.x + c.vx * Math.min(t0, 0.5) * 0.6, reach = w + me.w / 2 - 3;
    if (Math.abs(at - x) < reach) { // it's where you'd sit
      const breaks = c.state === 'drive' && yields(s, c) && t0 - need > hold * (c.wall !== undefined ? 2.4 : c.kind === 'vip' ? 1.9 : 1) * (1 - c.fear) + 0.1;
      if (!breaks) worst = Math.min(worst, t0);
    } else if (dir && t0 < need && (at - me.x) * dir > 0 && (x - at) * dir > 0) { // it's in the way across
      const tc = (Math.abs(at - me.x) - reach) / T.STEER, tc2 = (Math.abs(at - me.x) + reach) / T.STEER;
      if (tc2 > t0 && tc < t1) worst = Math.min(worst, t0);
    }
  }
  return worst;
}
// Where to point. nerve: go for the car with the most company; without it, stay out of everyone's way.
export function pick(s, nerve, kick = 0) {
  let best = -1e9, bx = s.me.x;
  for (let x = ROAD_L + 16; x <= ROAD_R - 16; x += 9) {
    const d = hits(s, x, nerve ? T.HOLD : 9, kick);
    let v = -Math.abs(x - s.me.x) * 0.12; if (d < 9) v -= 300 / (0.12 + d);
    if (nerve) for (const c of s.cars) if (c.state === 'drive' && yields(s, c) && c.z > 60) {
      const t = c.z / (s.v + c.own), o = Math.abs(c.x - x); if (t < 0.45 || t > 1.3 || o > c.w * 0.7) continue;
      const dir = Math.sign(c.x - x) || 1;
      v += 30 + 25 * s.cars.filter((k) => k !== c && Math.abs(k.z - c.z) < 90 && (k.x - c.x) * dir > 0).length;
    }
    if (kick) for (const c of s.cars) if (c.state === 'wreck' && KINDS[c.kind].mass < 3 && c.z > 20 && c.z < 300) { // kick: behind a wreck, on the side that sends it at someone
      const reach = (c.w * 0.62 + s.me.w / 2), off = (c.x - x) / reach; if (Math.abs(off) > 0.9) continue;
      for (const o of s.cars) if (o.state === 'drive' && KINDS[o.kind].mass < 3 && o.z > c.z + 60 && o.z < c.z + 420) { const t = (o.z - c.z) / (s.v + T.KICK.v + o.own); if (Math.abs(c.x + off * T.KICK.side * t - o.x) < 34) { v += kick; break; } }
    }
    if (v > best) { best = v; bx = x; }
  }
  return bx;
}
// a thumb: thinks every `react` seconds, `jit` px off
export function thumb({ react = 0.1, jit = 3, nerve = true, kick = 0, rnd = Math.random } = {}) {
  let next = 0;
  return (s) => { if (s.t < next) return; next = s.t + react; s.me.tx = clamp(pick(s, nerve, kick) + (rnd() - 0.5) * 2 * jit, 0, W); };
}
