// The app's web folder: the game as one page, with the phone's side (native.js) in front of it. npm run web
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { build } from 'esbuild';
const here = new URL('.', import.meta.url).pathname;
execFileSync(process.execPath, ['tools/build.mjs', 'app/www/index.html'], { cwd: `${here}..`, stdio: 'inherit' });
const { outputFiles: [js] } = await build({ entryPoints: [`${here}native.js`], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false });
const file = `${here}www/index.html`, html = readFileSync(file, 'utf8'), mark = '<script type="module">';
if (html.split(mark).length !== 2) throw new Error('expected one module script in the game');
mkdirSync(`${here}www`, { recursive: true });
writeFileSync(file, html.replace(mark, () => `<script>${js.text.replace(/<\/script/g, '<\\/script')}</script>\n${mark}`));
console.log(`www/index.html: ${Math.round(readFileSync(file).length / 1024)} KB with the phone's side`);

// the ad app ids and the version live in two native files each; keep them in step with ids.json and tune.js
const IDS = JSON.parse(readFileSync(`${here}ids.json`, 'utf8')), release = /RELEASE = (\d+)/.exec(readFileSync(`${here}../game/tune.js`, 'utf8'))[1];
function put(path, pairs) { const p = here + path; let t = readFileSync(p, 'utf8'); for (const [re, to] of pairs) { if (!re.test(t)) throw new Error(`${path}: ${re} isn't there`); t = t.replace(re, to); } writeFileSync(p, t); }
put('ios/App/App/Info.plist', [[/(<key>GADApplicationIdentifier<\/key>\s*<string>)[^<]*/, `$1${IDS.ios.app}`]]);
put('android/app/src/main/AndroidManifest.xml', [[/(ads\.APPLICATION_ID" android:value=")[^"]*/, `$1${IDS.android.app}`]]);
put('ios/App/App.xcodeproj/project.pbxproj', [[/CURRENT_PROJECT_VERSION = \d+/g, `CURRENT_PROJECT_VERSION = ${release}`]]);
put('android/app/build.gradle', [[/versionCode \d+/, `versionCode ${release}`]]);
