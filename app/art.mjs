// Every icon and launch picture both phones want, drawn from icons/sign.svg. node app/art.mjs (from the repo's root)
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const here = new URL('.', import.meta.url).pathname, svg = readFileSync(`${here}../icons/sign.svg`, 'utf8'), INK = '#07080c';
const face = '<circle cx="50" cy="50" r="44" fill="#e8242f" stroke="#f2efe6" stroke-width="2.5"/><path d="M27 50 H58 Q68 50 72 40" fill="none" stroke="#f2efe6" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>';
const b = await chromium.launch(), p = await b.newPage();
async function draw(path, w, h, html, clear = false) { await p.setViewportSize({ width: w, height: h }); await p.setContent(`<style>*{margin:0}body{width:${w}px;height:${h}px;display:grid;place-items:center;overflow:hidden;background:${clear ? 'transparent' : INK}}</style>${html}`); await p.screenshot({ path, omitBackground: clear }); }
const whole = (n) => svg.replace('<svg ', `<svg width="${n}" height="${n}" style="display:block" `), sign = (n) => `<svg width="${n}" height="${n}" viewBox="0 0 100 100">${face}</svg>`;
const ios = `${here}ios/App/App/Assets.xcassets/`, res = `${here}android/app/src/main/res/`;
await draw(`${ios}AppIcon.appiconset/AppIcon-512@2x.png`, 1024, 1024, whole(1024));
for (const s of ['', '-1', '-2']) await draw(`${ios}Splash.imageset/splash-2732x2732${s}.png`, 2732, 2732, sign(420));
for (const [d, n] of [['mdpi', 48], ['hdpi', 72], ['xhdpi', 96], ['xxhdpi', 144], ['xxxhdpi', 192]]) {
  await draw(`${res}mipmap-${d}/ic_launcher.png`, n, n, whole(n)); await draw(`${res}mipmap-${d}/ic_launcher_round.png`, n, n, `<div style="border-radius:50%;overflow:hidden">${whole(n)}</div>`, true);
  const f = Math.round(n * 2.25); await draw(`${res}mipmap-${d}/ic_launcher_foreground.png`, f, f, sign(Math.round(f * 0.6)), true); // the middle two thirds is all a launcher promises to show
}
for (const d of readdirSync(res).filter((d) => d.startsWith('drawable'))) for (const f of readdirSync(`${res}${d}`).filter((f) => f === 'splash.png')) { const q = readFileSync(`${res}${d}/${f}`), w = q.readUInt32BE(16), h = q.readUInt32BE(20); await draw(`${res}${d}/${f}`, w, h, sign(Math.round(Math.min(w, h) * 0.34))); }
await b.close();
