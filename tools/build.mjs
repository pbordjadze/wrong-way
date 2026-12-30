// One self-contained HTML file with the whole game: no server, no network, nothing to download. It's what an app
// wrapper (Capacitor and the like) loads, and it opens from a file. node tools/build.mjs [out.html]
// Modules are inlined as blob-free script text: each becomes a function scope, in dependency order.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8'), out = process.argv[2] || 'dist/index.html';
const done = new Map(), parts = [];
function add(file) {
  if (done.has(file)) return done.get(file);
  const id = `m_${file.replace(/\W/g, '_')}`; done.set(file, id);
  const names = [];
  let code = read(`game/${file}`).replace(/^import\s*\{([^}]*)\}\s*from\s*'\.\/([^']+)';?/gm, (_, what, dep) => `const {${what.replace(/\s+as\s+/g, ': ')}} = ${add(dep)};`);
  code = code.replace(/^export\s+(async\s+function|function|class)\s+(\w+)/gm, (_, k, n) => { names.push(n); return `${k} ${n}`; })
    .replace(/^export\s+const\s+(\w+(?:\s*=[^,;]*,\s*\w+)*)/gm, (m) => { const line = m.replace(/^export\s+/, ''); return line; });
  for (const m of read(`game/${file}`).matchAll(/^export\s+const\s+(.*)$/gm)) { names.push(m[1].match(/^\w+/)[0]); for (const x of m[1].matchAll(/,\s*([A-Z][A-Z_]*)\s*=\s*['\d]/g)) names.push(x[1]); }
  if (/^export\s/m.test(code) || /^import\s/m.test(code)) throw new Error(`${file}: a form of import or export this build doesn't know`);
  parts.push(`const ${id} = (() => {\n${code}\nreturn { ${[...new Set(names)].join(', ')} };\n})();`);
  return id;
}
add('main.js');
let html = read('index.html').replace(/<!--links-->[\s\S]*?<!--\/links-->\n?/, '').replace('<!--version-->\n', '').replace('    <!--lab-link-->\n', '')
  .replace('<title>Wrong Way</title>', '<title>Wrong Way</title>\n<meta name="claude:search" content="A one-thumb arcade driving game. You drive the wrong way up a motorway; point at a self-driving car and hold your nerve, and it swerves into its neighbours. Cause pileups, outrun the police, break through the wall of police cars at the end of each of five places. Looks like scratched black film with bright dye.">')
  .replace('<link rel="stylesheet" href="game/fonts.css">', () => `<style>\n${read('game/fonts.css')}</style>`)
  .replace('<script type="module" src="game/main.js"></script>', () => `<script type="module">\n${parts.join('\n').replace(/<\/script/g, '<\\/script')}\n</script>`);
mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, html); console.log(`${out}: ${Math.round(html.length / 1024)} KB`);
