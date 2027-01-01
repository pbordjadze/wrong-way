// The lab, over plain HTTP: the real site's /wrong-way/lab, and a copy pretending to be an idea/ branch's preview.
//   npx wrangler dev --port 8787
//   npx wrangler dev --port 8788 --inspector-port 9230 --var WW_TEST_HOST:idea-ghost-run-wrong-way.paul-bordjadze.workers.dev
//   node test/lab.mjs
// A third address, a preview of some other branch, should serve no game: --var WW_TEST_HOST:fix-x-wrong-way.paul-bordjadze.workers.dev
import { readFileSync } from 'node:fs';

const MAIN = 'http://127.0.0.1:8787/wrong-way/', LAB = 'http://127.0.0.1:8788/wrong-way/';
const PASSWORD = process.env.WW_PASSWORD || readFileSync('.dev.vars', 'utf8').match(/^WW_PASSWORD=(.*)$/m)[1].trim();
let failed = 0;
const check = (ok, what) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };
const signIn = async (base) => {
  const r = await fetch(base + 'login', { method: 'POST', body: new URLSearchParams({ password: PASSWORD }), redirect: 'manual' });
  return (r.headers.get('set-cookie') || '').match(/ww=([0-9a-f]+)/)?.[1];
};

const tok = await signIn(MAIN);
check(!!tok, 'signs in on the real site');
const lab = await fetch(MAIN + 'lab', { headers: { cookie: `ww=${tok}` } });
const html = await lab.text();
check(lab.status === 200 && html.includes('The lab') && html.includes('Wrong Way'), '/wrong-way/lab draws the tree');
check(html.includes('WW_CF_TOKEN'), 'says why it can\'t list branches without the token');
const home = await (await fetch(MAIN, { headers: { cookie: `ww=${tok}` } })).text();
check(home.includes('href="lab"'), 'the real game\'s home screen links to the lab');
check((await fetch(MAIN + 'lab')).status === 401, '/wrong-way/lab needs the password');

const login = await (await fetch(LAB)).text();
check(login.includes('LAB · idea/ghost-run') && login.includes('<title>idea/ghost-run'), 'a preview\'s sign-in page names its branch');
const hand = await fetch(LAB + '?k=' + tok, { redirect: 'manual' });
const labTok = (hand.headers.get('set-cookie') || '').match(/ww=([0-9a-f]+)/)?.[1];
check(hand.status === 303 && labTok === tok, 'a lab link signs the preview in');
check(!(await fetch(LAB + '?k=' + '0'.repeat(64), { redirect: 'manual' })).headers.get('set-cookie'), 'a wrong link signs nobody in');
const game = await (await fetch(LAB, { headers: { cookie: `ww=${tok}` } })).text();
check(game.includes('LAB · idea/ghost-run') && game.includes('ww-version'), 'the preview\'s game names its branch');
check(!game.includes('href="lab"'), 'and has no lab link of its own');
check((await fetch(LAB + 'lab', { headers: { cookie: `ww=${tok}` } })).status === 404, 'the lab page lives only on the real site');

const run = { mode: 'endless', seconds: 12, metres: 345, cause: 'lab-test' };
await fetch(LAB + 'runs', { method: 'POST', headers: { origin: new URL(LAB).origin, cookie: `ww=${tok}` }, body: JSON.stringify(run) });
const labRuns = await (await fetch(LAB + 'runs', { headers: { cookie: `ww=${tok}` } })).json();
const mainRuns = await (await fetch(MAIN + 'runs', { headers: { cookie: `ww=${tok}` } })).json();
check(labRuns.some((r) => r.cause === 'lab-test'), 'the preview logs its runs');
check(!mainRuns.some((r) => r.cause === 'lab-test'), 'and they stay out of the real site\'s log');

process.exit(failed ? 1 : 0);
