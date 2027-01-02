// Writes products.json (what App Store Connect should sell) from the shop itself, and the two pictures App Review sees.
//   node tools/build.mjs && node store/connect/products.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PRODUCTS, PACKS, lookProduct } from '../../game/shop.js';
import { readFileSync } from 'node:fs';
// the looks' list pulls in every look, which wants a page; its shop rows are all that's needed here
const LOOKS = [...readFileSync('game/looks.js', 'utf8').matchAll(/id: '(\w+)', name: '([^']+)'.*?shop: '([^']+)'(?:, usd: ([\d.]+))?/g)].map(([, id, name, shop, usd]) => ({ id, name, shop, usd: +usd || 0, line: '' }));
const WORDS = { early: 'No ads, every look, double coins.', immunity: 'No ads, every look, double coins.', noads: 'No ads between drives.' }, NC = 'NON_CONSUMABLE';
const all = [
  ...PRODUCTS.map((p) => ({ sku: p.sku, type: NC, usd: p.usd, name: p.name, reference: p.id === 'early' ? `${p.name}, early price` : p.name, description: WORDS[p.id], picture: 'review-shop.png',
    note: p.id === 'early' ? 'The same thing as Diplomatic immunity at a lower price, offered once for 48 hours. To reach it: finish eight drives, the eighth with anything new on its ticket; it is then shown on the ticket and in Shop.' : 'Home > Shop. Restore purchases is at the bottom of the same screen.' })),
  ...LOOKS.map((l) => { const p = lookProduct(l); return { sku: p.sku, type: NC, usd: p.usd, name: l.name, reference: `Look: ${l.name}`, description: 'An art style for the whole game.', picture: 'review-looks.png', note: `Home > Garage > Looks > ${l.name}. ${l.id === 'liquid' ? 'Shown only on iOS 26 or later, because it is made of the system\'s Liquid Glass. ' : ''}It only changes how the game is drawn. It can also be bought with coins.` }; }),
  ...PACKS.map((p) => ({ sku: p.sku, type: 'CONSUMABLE', usd: p.usd, name: `${p.coins.toLocaleString('en-US')} coins`, reference: `${p.coins} coins`, description: 'For extras and looks in the garage.', picture: 'review-shop.png', note: 'Home > Shop > Coins. Coins are also earned by playing, buy only cosmetic things, and never expire.' })),
];
for (const p of all) if (p.name.length > 30 || p.description.length > 45 || p.reference.length > 64) throw new Error(`too long: ${p.sku}`);
writeFileSync('store/connect/products.json', `${JSON.stringify(all, null, 1)}\n`); console.log(all.length, 'products');
const { chromium } = createRequire(import.meta.url)('playwright'), b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage();
await p.addInitScript(() => localStorage.setItem('wrongway.v2', JSON.stringify({ lesson: false, wall: false, runs: 9, wrecks: 900, settings: { sound: false } })));
await p.goto(`file://${resolve('dist/index.html')}?stage`); await p.click('#open-shop'); await p.waitForTimeout(500); await p.addStyleTag({ content: '#shop-note{display:none}' }); await p.screenshot({ path: 'store/connect/review-shop.png' });
await p.click('#shop [data-back]'); await p.click('#open-garage'); await p.click('[data-tab=looks]'); await p.evaluate(() => { document.getElementById('cars').scrollTop = 560; }); await p.waitForTimeout(500); await p.screenshot({ path: 'store/connect/review-looks.png' }); await b.close();
