// The App Store's pictures, taken from the real game: store/icon-1024.png and 6.9-inch screenshots (1320 x 2868).
//   node tools/build.mjs && node tools/store.mjs
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
mkdirSync('store', { recursive: true });
const browser = await chromium.launch();
const icon = async () => { const p = await browser.newPage({ viewport: { width: 1024, height: 1024 } }); await p.setContent(`<body style="margin:0">${readFileSync('icons/sign.svg', 'utf8').replace('<svg ', '<svg width="1024" height="1024" style="display:block" ')}`); await p.screenshot({ path: 'store/icon-1024.png' }); };
const SHOTS = [ // file, look, place, the moment
  ['1-pileup', 'paper', 1, "s.t > 6 && s.pay > 9e4 && s.burn <= 0 && s.bestPile >= 4 && s.cars.filter((c) => c.state === 'wreck' && c.z > 90 && c.z < 520).length >= 3"],
  ['2-wall', 'film', 0, "s.cars.some((c) => c.kind === 'cop' && c.fear > 0.35 && c.z < 460)"],
  ['3-negative', 'film', 4, 's.burn > 1.5 && s.burn < 4 && s.cars.filter((c) => c.z > 80 && c.z < 560).length >= 5'],
  ['4-tanker', 'beam', 2, "s.t > 5 && s.burn <= 0 && s.cars.some((c) => c.fuse !== undefined && c.z > 120 && c.z < 480)"],
  ['5-hunter', 'glass', 3, "s.t > 6 && s.burn <= 0 && s.cars.some((c) => c.kind === 'enforcer' && c.state === 'drive' && c.z > 160 && c.z < 430)"],
  ['6-pixels', 'pixel', 1, "s.t > 6 && s.burn <= 0 && s.bestPile >= 4 && s.cars.filter((c) => c.state === 'wreck' && c.z > 90 && c.z < 520).length >= 3"],
  ['7-oil', 'oil', 0, 's.burn > 1.5 && s.burn < 4 && s.cars.filter((c) => c.z > 80 && c.z < 560).length >= 5'],
];
async function shot([name, look, place, until]) {
  const ctx = await browser.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }), page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('wrongway.v2', JSON.stringify({ lesson: false, wall: true, place: 4, settings: { sound: false } })));
  await page.goto(`file://${resolve('dist/index.html')}?stage&look=${look}`);
  // steps the rules by hand, quickly and without drawing, then lets the page draw the moment
  const ok = await page.evaluate(async ([pl, u]) => {
    const w = window.__ww, f = new Function('s', `return ${u}`);
    for (let k = 0; k < 60; k++) {
      // once to find the moment, then the same run again with its last seconds drawn, so what's on screen is what was there
      let at = 0;
      for (const draw of [false, true]) {
        let q = k * 977 + 13; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, t = window.__wwbot.thumb({ react: 0.05, jit: 1, rnd });
        w.from(pl); w.play('drive', 400 + k * 17); w.hold(true); w.look.title(''); const s = w.s;
        for (let n = 1; !s.over && !s.home && s.t < 90; n++) {
          t(s); window.__wwbot.step(s, 1 / 120); const show = draw && n > at - 330;
          if (show) for (const e of s.events) w.look.event(s, e);
          s.events = []; if (show && n % 2 === 0) w.look.frame(s, 1 / 60, {});
          if (draw ? n === at : f(s)) { if (draw) return true; at = n; break; }
        }
        if (!at) break;
      }
    }
    return false;
  }, [place, until]);
  if (!ok) throw new Error(`${name}: never happened`);
  await page.screenshot({ path: `store/${name}.png` });
}
await Promise.all([icon(), ...SHOTS.map((s) => shot(s))]);
await browser.close(); console.log('store/: icon and', SHOTS.length, 'screenshots');
