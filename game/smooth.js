// Keeps the picture smooth on a phone that can't draw it all. It watches how far apart frames really land while you
// drive, and when they keep coming late it draws the same picture with fewer dots. The rules never change, only sharpness.
const STEPS = [1, 0.8, 0.65, 0.5], WINDOW = 60, LATE = 1.45, TOO_MANY = 0.12;
export function makeSmooth({ at = 0, set, saved = () => {} }) {
  let i = Math.min(at, STEPS.length - 1), n = 0, late = 0, sum = 0, beat = 1000 / 60, rest = 90, was = null, stuck = false; const seen = new Float32Array(240); let k = 0;
  const go = (j) => { i = j; set(STEPS[i]); saved(i); n = late = sum = 0; rest = 45; };
  return {
    get step() { return i; }, get quality() { return STEPS[i]; }, get stuck() { return stuck; },
    frame(ms, driving) { // the time since the last frame
      seen[k++ % 240] = ms; if (!driving || ms > 250) { n = late = sum = 0; rest = Math.max(rest, 30); return; }
      if (rest > 0) { rest--; return; }
      n++; sum += ms; if (ms > beat * LATE) late++;
      if (n < WINDOW) return; const share = late / n, mean = sum / n; n = late = sum = 0;
      if (share <= TOO_MANY) { was = null; return; } if (stuck) return;
      // A screen shows a frame on time or a whole beat late, so one step down can look like no help at all: try two before judging.
      if (was && i >= was.i + 2 && mean > was.mean * 0.93) { stuck = true; const back = was.i; was = null; return go(back); } // a phone saving its battery draws 30 a second whatever we do, so give the dots back
      if (i >= STEPS.length - 1) return; const from = was || { mean, i }; go(i + 1); was = from;
    },
    read() { const a = [...seen.slice(0, Math.min(k, 240))].sort((x, y) => x - y), q = (p) => a[Math.floor((a.length - 1) * p)] || 0; return `${Math.round(1000 / (q(0.5) || 17))} fps · 99% ${q(0.99).toFixed(0)} ms · worst ${q(1).toFixed(0)} ms · dots ${Math.round(STEPS[i] * 100)}%`; },
  };
}
// Screens show a frame every 16.7 ms but report it as 16 or 17, which would move the road two steps one frame and
// three the next. Close to a whole number of steps counts as a whole number.
export function even(real, dt) { const n = Math.round(real / dt); return n > 0 && Math.abs(real - n * dt) < 0.0013 ? n * dt : real; }
