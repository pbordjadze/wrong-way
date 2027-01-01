// The small pictures of each look in the shop and the garage: a real moment of a real drive, drawn by the look itself.
// Baked, because drawing five looks at once is slow on a phone. Run it again when a look changes, and look at the result:
// node tools/build.mjs && node tools/scenes.mjs [sheet.png]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const AT = { paper: 0, film: 1, beam: 2, glass: 3, pixel: 1, wash: 4, plot: 3, oil: 0 }, TOUR = ['paper', 'film', 'beam', 'glass'], W = 560, H = 280; // which place shows each look off; 2 to 1
const browser = await chromium.launch(), p = await (await browser.newContext({ viewport: { width: 430, height: 844 }, deviceScaleFactor: 2 })).newPage(), out = {};
for (const [id, place] of Object.entries(AT)) {
  await p.goto(`file://${resolve('dist/index.html')}?stage&look=${id}`); await p.waitForFunction(() => window.__ww);
  out[id] = await p.evaluate(async ([place, W, H]) => {
    const { step, thumb } = window.__wwbot, w = window.__ww, DT = 1 / 120; w.hold(true); w.from(place);
    const rnd = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; }, drive = (seed) => { w.play('drive', seed); return thumb({ react: 0.08, jit: 2, rnd: rnd(seed + 9) }); };
    // the busiest moment close in front of a car that's near the middle and still driving
    const worth = (s) => { if (s.over || s.me.dead || Math.abs(s.me.x - 215) > 80 || s.leg !== 'road' || s.burn > 0) return 0; const near = s.cars.filter((c) => c.z > 78 && c.z < 160 && c.x > 40 && c.x < 390); return Math.min(4, near.filter((c) => c.state === 'wreck').length) * 1.5 + Math.min(2, near.filter((c) => c.state === 'bail').length) * 3 + Math.min(2, near.length) + (s.cars.some((c) => c.z > -40 && c.z <= 75 && Math.abs(c.x - s.me.x) < 45) ? -3 : 0); };
    let best = { v: 0 };
    for (let seed = 1; seed <= 60; seed++) { const bot = drive(seed), s = w.s; while (!s.over && s.t < 22) { bot(s); step(s, DT); s.events = []; const v = s.t > 5 ? worth(s) : 0; if (v > best.v) best = { v, seed, t: s.t }; } }
    const bot = drive(best.seed), s = w.s, L = w.look; let n = 0; L.reset();
    while (s.t < best.t) { bot(s); step(s, DT); const ev = s.events; s.events = []; for (const e of ev) if (e.type !== 'wall') L.event(s, e); if (++n % 4 === 0 && best.t - s.t < 3) L.frame(s, DT * 4, { bare: true, safeTop: 0 }); }
    L.frame(s, 0, { bare: true, safeTop: 0 });
    const g = document.getElementById('game'), k = g.width / (L.toWorld(innerWidth) - L.toWorld(0)), c = document.createElement('canvas'), ww = 410, hh = ww * H / W; c.width = W; c.height = H;
    c.getContext('2d').drawImage(g, (10 - L.toWorld(0)) * k, (L.youY + 40 - hh) * k, ww * k, hh * k, 0, 0, W, H); const near = s.cars.filter((e) => e.z > 78 && e.z < 160); return { url: c.toDataURL('image/png'), best, mid: (near.reduce((a, e) => a + e.x, 0) / (near.length || 1) - 10) / ww * W };
  }, [place, W, H]); console.log(id, JSON.stringify(out[id].best)); 
}
// The Grand Tour, and everything at once: a slice of each
const webp = await p.evaluate(async ([out, W, H, TOUR]) => {
  const im = {}; for (const k in out) { im[k] = new Image(); im[k].src = out[k].url; await im[k].decode(); }
  const c = document.createElement('canvas'), q = c.getContext('2d'), r = {}; c.width = W; c.height = H; const say = () => c.toDataURL('image/webp', 0.72);
  for (const k in im) { q.drawImage(im[k], 0, 0); r[k] = say(); }
  const all = TOUR, w = W / all.length, lean = 18;
  all.forEach((k, i) => { const x = i * w; q.save(); q.beginPath(); q.moveTo(i ? x + lean : 0, 0); q.lineTo(W, 0); q.lineTo(W, H); q.lineTo(i ? x - lean : 0, H); q.clip(); q.drawImage(im[k], Math.max(x + w + lean - W, Math.min(x - (i ? lean : 0), x + w / 2 - out[k].mid)), 0); // its busiest part, wherever that was
    q.restore(); }); r.tour = say(); return r;
}, [out, W, H, TOUR]);
const liquid = /^ {2}liquid: '(.+)',$/m.exec(readFileSync('game/scenes.js', 'utf8'))?.[1]; if (liquid) webp.liquid = liquid; // Apple's glass can't be drawn here: that one is cut from app/try-ios.sh's film, and kept
writeFileSync('game/scenes.js', `// Made by tools/scenes.mjs. A small picture of each look at work.\nexport const SCENES = {\n${Object.entries(webp).map(([k, v]) => `  ${k}: '${v}',`).join('\n')}\n};\n`);
if (process.argv[2]) { await p.setContent(`<body style="margin:0;background:#444;display:grid;gap:10px">${Object.values(webp).map((v) => `<img src="${v}" width=430>`).join('')}`); await p.screenshot({ path: process.argv[2], fullPage: true }); }
console.log(`game/scenes.js: ${Math.round(Object.values(webp).join('').length / 1024)} KB`); await browser.close();
