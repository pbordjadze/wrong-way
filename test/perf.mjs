// How smooth each look is, on the heaviest minute of play. The processor is slowed down (4x by default, roughly an
// iPhone 8), and what counts is the worst frames, not the average. Prints, per look: the script time of a frame
// (middle, 99th, worst), drawing calls and pictures made mid-drive (each a hitch).
//   node tools/build.mjs && node test/perf.mjs [look,look] [slowdown]
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : null, SLOW = +process.argv[3] || 4, BUDGET = { p99: 8, worst: 16 }; // ms of a 16.7 ms frame, the rest is the phone's own
const b = await chromium.launch(), fails = [];
async function one(id) {
  const p = await (await b.newContext({ viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true })).newPage(); p.on('pageerror', (e) => fails.push(`${id}: ${e}`));
  await p.addInitScript(() => localStorage.setItem('wrongway.v2', JSON.stringify({ lesson: false, wall: false, place: 4, settings: { sound: false } })));
  await p.goto(`file://${resolve('dist/index.html')}?stage&look=${id}`); await p.waitForFunction(() => window.__ww); await p.waitForFunction(() => window.__ww.look.prepared, null, { timeout: 40000 }); // the pictures are made behind the menu
  const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOW });
  const r = await p.evaluate(async () => {
    const w = window.__ww, C = CanvasRenderingContext2D.prototype, ms = [], calls = []; let n = 0, made = 0, where = [];
    const mk = document.createElement.bind(document); document.createElement = (t) => { if (t === 'canvas') made++; return mk(t); };
    for (const k of ['fill', 'stroke', 'fillRect', 'drawImage', 'strokeRect', 'fillText', 'strokeText']) { const f = C[k]; C[k] = function (...a) { n++; return f.apply(this, a); }; }
    w.hold(true);
    // The same drive twice, frame for frame, keeping each frame's better time: a shared computer stalls at random, a slow
    // frame of ours is slow both times. Pictures made mid-drive count from both.
    for (let pass = 0; pass < 2; pass++) for (let place = 0, f = 0; place < 5; place++) {
      let q = place * 977 + 13; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, t = window.__wwbot.thumb({ react: 0.05, jit: 1, rnd, kick: 60 });
      w.from(place); w.play('drive', 700 + place * 17); w.hold(true); const s = w.s; s.updAt = 4; if (place < 4) s.placeStart = -(400);
      for (let i = 0; i < 60 * 5; i++) {
        for (let k = 0; k < 2; k++) { t(s); if (s.over) { s.over = false; s.me.dead = false; s.me.inv = 2; s.cause = null; } window.__wwbot.step(s, 1 / 120); for (const e of s.events) w.look.event(s, e); s.events = []; } if (s.home) break;
        n = 0; const m0 = made, t0 = performance.now(); w.look.frame(s, 1 / 60, {}); const d = performance.now() - t0; if (pass) ms[f] = Math.min(ms[f] ?? d, d); else { ms[f] = d; calls.push(n); } f++; if (made > m0) where.push([Math.round(s.t * 10) / 10, place, made - m0, Math.round(d)]);
        await new Promise(requestAnimationFrame); // let the picture reach the screen, or its cost lands on a later frame
      }
    }
    const at = (a, k) => a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * k)];
    return { mid: at(ms, 0.5), p99: at(ms, 0.99), worst: at(ms, 1), over: ms.filter((x) => x > 12).length, n: ms.length, calls: at(calls, 0.5), most: at(calls, 1), where };
  });
  const f = (x) => x.toFixed(1), bad = r.p99 > BUDGET.p99 || r.worst > BUDGET.worst || r.where.length > 0; if (bad) fails.push(id);
  console.log(`${bad ? 'FAIL' : 'ok  '} ${id.padEnd(6)} script ${f(r.mid)} / ${f(r.p99)} / ${f(r.worst)} ms, ${r.over} of ${r.n} frames over 12 ms, ${r.calls} calls (${r.most} at most), ${r.where.reduce((a, x) => a + x[2], 0)} pictures made mid-drive ${JSON.stringify(r.where.sort((a, x) => x[3] - a[3]).slice(0, 4))}`);
}
const ids = only || ['tour', 'film', 'paper', 'beam', 'glass', 'pixel', 'wash', 'plot', 'oil']; for (const id of ids) await one(id);
await b.close(); console.log(fails.length ? `FAIL ${fails.join(', ')}` : 'ok   every look inside the budget'); process.exit(fails.length ? 1 : 0);
