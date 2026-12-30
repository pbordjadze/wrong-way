// Looks through seeded runs for ones worth filming. Prints when things happened in each.
//   import { scan } from './find.mjs'
import { createRequire } from 'node:module';
import { build, open } from './record.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
export async function scan(shots, secs, jobs = 4, stopAt = null, tail = 0) { // [{seed, from, car, bot, rseed}] -> the same, each with its events [[t, type, ...]] and per-second state
  build(); const browser = await chromium.launch(), out = [], todo = shots.map((s, i) => i);
  await Promise.all(Array.from({ length: jobs }, async () => { const page = await open(browser, { car: shots[0].car || 'hatch' });
    while (todo.length) { const idx = todo.splice(0, 8);
      const r = await page.evaluate(([list, secs, stopAt, tail]) => { const stopF = stopAt && new Function('s', `return (${stopAt})(s)`); AD.blind = true; const l = window.__ww.look, fr = l.frame, ev = l.event; l.frame = () => {}; l.event = () => {}; const res = list.map((sh) => { AD.begin(sh); const E = [], S = []; let stop = null; for (let f = 0; f < secs * 60; f++) { AD.step(1); const s = window.__ww.s; for (const e of AD.events) E.push([+(f / 60).toFixed(2), e.type, e.n ?? (e.late !== undefined ? +e.late.toFixed(2) : e.cause ?? e.kind ?? e.what ?? ''), e.got ?? e.pile ?? '', Math.round(e.x || 0), Math.round(e.z || 0)]); if (f % 30 === 0) S.push([f / 60, s.chain, +s.lead.toFixed(2), s.pay, s.bestPile, +s.burn.toFixed(1), s.wrecks]); if (stopF) { const row = stopF(s); if (row) { stop = { t: (f + 1) / 60, row: row.map((c) => [c.kind, c.x, c.z]) }; break; } } if (s.over || s.home || (tail && f / 60 > sh.aimFrom + tail)) break; } return { E, S, stop, t: AD.fi / 60, cause: window.__ww.s.over ? window.__ww.s.cause : null }; }); l.frame = fr; l.event = ev; return res; }, [idx.map((i) => ({ ...shots[i], hand: shots[i].hand?.toString() })), secs, stopAt?.toString(), tail]);
      idx.forEach((i, k) => { out[i] = { ...shots[i], ...r[k] }; }); } }));
  await browser.close(); return out;
}
