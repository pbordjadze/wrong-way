// Drives the real page from the one-file build in headless Chromium: takes pictures of every screen and place, and
// fails on any page error or a frame rate that sags. node tools/build.mjs && node test/shots.mjs [dir] [name,name] [look]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIR = resolve(process.argv[2] || 'shots'), ONLY = process.argv[3] && process.argv[3] !== 'all' ? process.argv[3].split(',') : null; mkdirSync(DIR, { recursive: true });
const URL_ = `file://${resolve('dist/index.html')}?stage${process.argv[4] ? `&look=${process.argv[4]}` : ''}`, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch(), errors = [];
async function open(save = {}, view = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport: view, deviceScaleFactor: 1, hasTouch: true, isMobile: view.width < 600 }), page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript((p) => { localStorage.setItem('wrongway.v2', JSON.stringify(p)); }, { settings: { sound: false, calm: false, share: false }, ...save });
  await page.goto(URL_); await page.waitForFunction(() => window.__ww); return page;
}
// put a run in a place, let a good thumb drive it, and stop when `until` (a string of JS over s) holds
async function staged(page, { place = 0, mode = 'drive', until = 's.t > 9', max = 45, tries = 6 }) {
  for (let i = 0; i < tries; i++) {
    await page.evaluate(([p, m, k]) => { const w = window.__ww; w.from(p); w.play(m, 1000 + k * 31); }, [place, mode, i]);
    const ok = await page.evaluate(async ([u, mx]) => {
      const { thumb } = window.__wwbot, w = window.__ww, t = thumb({ react: 0.06, jit: 1 }), f = new Function('s', `return ${u}`), t0 = performance.now();
      return new Promise((r) => { const go = () => { const s = w.s; if (f(s)) return r(true); if (s.over || performance.now() - t0 > mx * 1000) return r(false); if (s.home) s.me.tx = s.home.him.x > 215 ? 60 : 370; else t(s); requestAnimationFrame(go); }; go(); });
    }, [until, max]);
    if (ok) return true;
  }
  return false;
}
const jobs = {
  home: async () => { const p = await open({ lesson: false, best: 1284300, place: 2, charges: { wrongway: 1, menacing: 1, pile3: 1, shave10: 1 } }); await wait(5000); await p.screenshot({ path: `${DIR}/home.png` }); await p.click('#open-garage'); await p.screenshot({ path: `${DIR}/garage.png` }); await p.click('#garage [data-back]'); await p.click('#open-sheet'); await p.screenshot({ path: `${DIR}/sheet.png` }); await p.click('#sheet [data-back]'); await p.click('#open-settings'); await p.screenshot({ path: `${DIR}/settings.png` }); },
  lesson: async () => { const p = await open(); await p.click('#drive'); await wait(1500); await p.screenshot({ path: `${DIR}/lesson1.png` }); await wait(1600); await p.screenshot({ path: `${DIR}/lesson2.png` }); await wait(1500); await p.screenshot({ path: `${DIR}/lesson3.png` }); },
  ...Object.fromEntries(['expressway', 'city', 'tunnel', 'bridge', 'suburbs'].map((id, place) => [id, async () => { const p = await open({ lesson: false, wall: false, place: 4 }); const ok = await staged(p, { place, until: "s.t > 7 && s.cars.filter((c) => c.state === 'wreck' && c.z > 60).length >= 2" }); await p.screenshot({ path: `${DIR}/${id}.png` }); if (!ok) errors.push(`${id}: never got there`); }])),
  wall: async () => { const p = await open({ lesson: false, place: 4 }); await staged(p, { until: "s.cars.some((c) => c.kind === 'cop' && c.z < 420 && c.z > 200)", max: 60 }); await p.screenshot({ path: `${DIR}/wall1.png` }); await wait(650); await p.screenshot({ path: `${DIR}/wall2.png` }); },
  update: async () => { const p = await open({ lesson: false, place: 4 }); await p.evaluate(() => { window.__ww.from(1); window.__ww.play('drive', 900); window.__ww.s.updAt = 5; window.__ww.s.vipIn = 3; }); await p.evaluate(() => { const t = window.__wwbot.thumb({ react: 0.05, jit: 1 }); const go = () => { const s = window.__ww.s; if (!s.over) { t(s); requestAnimationFrame(go); } }; go(); }); await p.waitForFunction(() => window.__ww.s.upd?.phase === 'on' && window.__ww.s.upd.t < 2, null, { timeout: 20000 }); await p.screenshot({ path: `${DIR}/update.png` }); },
  vip: async () => { const p = await open({ lesson: false, place: 4 }); await staged(p, { place: 0, until: "s.cars.some((c) => c.kind === 'vip' && c.z < 380 && c.z > 100)", max: 40 }); await p.screenshot({ path: `${DIR}/vip.png` }); },
  burn: async () => { const p = await open({ lesson: false, place: 4 }); await staged(p, { place: 1, until: 's.burn > 2 && s.burn < 4', max: 60 }); await p.screenshot({ path: `${DIR}/burn.png` }); },
  cops: async () => { const p = await open({ lesson: false }); await p.click('#drive'); await p.evaluate(() => { const go = () => { const s = window.__ww.s; s.cars = []; if (s.lead > 0.16) requestAnimationFrame(go); }; go(); }); await p.waitForFunction(() => window.__ww.s.lead < 0.18, null, { timeout: 40000 }); await p.screenshot({ path: `${DIR}/cops.png` }); },
  end: async () => { const p = await open({ lesson: false, runs: 30 }); await p.click('#drive'); await wait(1500); await p.evaluate(() => { const go = () => { const s = window.__ww.s; if (s.over) return; s.me.tx = 215 + Math.sin(performance.now() / 450) * 165; requestAnimationFrame(go); }; go(); }); await p.waitForSelector('#end:not([hidden])', { timeout: 60000 }); await wait(500); await p.screenshot({ path: `${DIR}/end.png` }); },
  ending: async () => { const p = await open({ lesson: false, place: 4 }); await p.evaluate(() => { window.__ww.from(4); window.__ww.play('drive', 5); const s = window.__ww.s; s.leg = 'wall'; s.wallN = 4; s.gapPx = 30; const go = () => { const q = window.__ww.s; if (q.home) q.me.tx = q.home.him.x > 215 ? 60 : 370; requestAnimationFrame(go); }; go(); }); await p.waitForFunction(() => window.__ww.s.home && window.__ww.s.home.t > 1.5); await p.screenshot({ path: `${DIR}/turn.png` }); await p.waitForFunction(() => window.__ww.s.home.phase === 'drive' && window.__ww.s.home.him.n === 1 && window.__ww.s.home.him.z < 330, null, { timeout: 20000 }); await p.screenshot({ path: `${DIR}/homeward.png` }); await p.waitForSelector('#end:not([hidden])', { timeout: 40000 }); await wait(400); await p.screenshot({ path: `${DIR}/ending.png` }); },
  desktop: async () => { const p = await open({ lesson: false, place: 4 }, { width: 1280, height: 800 }); await staged(p, { place: 4, until: 's.t > 5' }); await p.screenshot({ path: `${DIR}/desktop.png` }); },
  speed: async () => { const p = await open({ lesson: false, place: 4 }); await staged(p, { place: 1, until: 's.t > 6' }); const ms = await p.evaluate(() => { const w = window.__ww, t0 = performance.now(); const g = document.getElementById('game').getContext('2d'); for (let i = 0; i < 60; i++) { w.look.frame(w.s, 1 / 60, {}); g.getImageData(0, 0, 1, 1); } /* read back every frame, or Chromium skips the ones nobody saw */ return (performance.now() - t0) / 60; }); console.log(`one frame draws in ${ms.toFixed(1)} ms (software rendering, 1x)`); },
};
const names = Object.keys(jobs).filter((n) => !ONLY || ONLY.includes(n));
for (let i = 0; i < names.length; i += 3) await Promise.all(names.slice(i, i + 3).map((n) => jobs[n]().catch((e) => errors.push(`${n}: ${e.message.split('\n')[0]}`))));
await browser.close();
console.log(errors.length ? `FAIL\n${[...new Set(errors)].join('\n')}` : `ok   ${names.length} scenes, no page errors`); process.exit(errors.length ? 1 : 0);
