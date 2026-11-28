// Checks the entry before it is handed in: main.ts writes the same bytes twice, the screenshots fit the gate,
// app/ loads nothing from the network and every import resolves, every module parses, the vendored library is
// the kit's, every deal carries its proof, and the site really searches and filters in a browser.
//
// usage: node tools/validate.mjs [--kit <kit dir>]
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { serveApp, launchBrowser, connect, waitFor } from './shoot.mjs';

const kitFlag = process.argv.indexOf('--kit');
const KIT = kitFlag === -1 ? 'D:/claude/makefun/kit-new/bf/black-friday-deal-finder-01-kit' : process.argv[kitFlag + 1];
const failures = [];
const check = (ok, message) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${message}`); if (!ok) failures.push(message); };

function walk(dir) {
  return readdirSync(dir).flatMap(name => { const p = join(dir, name); return statSync(p).isDirectory() ? walk(p) : [p]; });
}

// 1. Two runs of main.ts write identical bytes.
function runMain() {
  const out = mkdtempSync(join(tmpdir(), 'dealproof-out-'));
  execFileSync(process.execPath, ['main.ts'], { env: { ...process.env, MAKEFUN_OUTPUT_DIR: out } });
  return Object.fromEntries(walk(out).map(f => [f.slice(out.length), readFileSync(f).toString('base64')]));
}
const a = runMain(), b = runMain();
check(JSON.stringify(a) === JSON.stringify(b), `main.ts is deterministic (${Object.keys(a).length} files)`);
const dossierBytes = Buffer.from(a[Object.keys(a).find(k => k.endsWith('dossier.json'))], 'base64').length;
check(dossierBytes <= 1.5 * 1024 * 1024, `dossier.json is ${(dossierBytes / 1024).toFixed(0)} KiB (cap 1536)`);

// 2. Screenshots.
const shots = readdirSync('screenshots').filter(f => !f.startsWith('.'));
check(shots.length >= 3 && shots.length <= 4, `${shots.length} screenshots`);
for (const f of shots) {
  const buf = readFileSync(join('screenshots', f));
  let w = 0, h = 0;
  for (let i = 2; i < buf.length;) { const m = buf[i + 1]; if (m >= 0xc0 && m <= 0xc3) { h = buf.readUInt16BE(i + 5); w = buf.readUInt16BE(i + 7); break; } i += 2 + buf.readUInt16BE(i + 2); }
  check(buf.length <= 262144 && Math.max(w, h) <= 1280 && Math.min(w, h) >= 360, `${f}: ${w}x${h}, ${(buf.length / 1024).toFixed(0)} KiB`);
}

// 3. No network references; every import names a file in app/.
const appFiles = walk('app');
for (const file of appFiles.filter(f => /\.(html|css|js)$/.test(f))) {
  const text = readFileSync(file, 'utf8');
  const loads = [...text.matchAll(/(?:src|href)\s*=\s*"([^"]+)"/g)].filter(m => !/<a\s[^>]*$/.test(text.slice(Math.max(0, m.index - 300), m.index))).map(m => m[1]);
  // import('x'), import 'x' and ... from 'x' only: a string like 'Remove from' is not an import.
  const imports = [...text.matchAll(/(?:\bimport\s*\(\s*|\bimport\s+|\bfrom\s+)['"]([^'"]+)['"]/g)].map(m => m[1]);
  const cssUrls = [...text.matchAll(/url\(\s*['"]?([^'")]+)/g)].map(m => m[1]);
  for (const ref of [...loads, ...imports, ...cssUrls]) {
    if (ref.startsWith('data:') || ref.startsWith('#') || ref.includes('${')) continue;
    if (/^(https?:)?\/\//.test(ref)) { check(false, `${file} loads ${ref}`); continue; }
    const target = ref.startsWith('/') ? join('app', ref) : join(dirname(file), ref);
    if (!existsSync(target)) check(false, `${file} names missing ${ref}`);
  }
}
check(true, `${appFiles.length} app files scanned for network loads and missing files`);

// 4. Every module parses.
for (const file of appFiles.filter(f => extname(f) === '.js')) {
  try { execFileSync(process.execPath, ['--check', '--input-type=module'], { input: readFileSync(file) }); }
  catch (e) { check(false, `${file} does not parse: ${e.stderr}`); }
}

// 5. Vendored library is the kit's copy.
check(readFileSync('vendor/makefun-frontend.ts').equals(readFileSync(join(KIT, 'starter/vendor/makefun-frontend.ts'))), 'vendor/makefun-frontend.ts matches the kit');

// 6. Every deal carries its proof.
const { deals, sources } = await import(pathToFileURL(resolve('app/data/deals.js')).href);
const ids = new Set();
let bad = 0;
for (const d of deals) {
  const problems = [];
  if (ids.has(d.id)) problems.push('duplicate id'); ids.add(d.id);
  for (const k of ['title', 'store', 'category', 'url', 'checked', 'verdict', 'evidence']) if (!d[k]) problems.push('no ' + k);
  if (!(d.price > 0 && d.price < d.was)) problems.push('price not below regular price');
  if (d.off !== Math.round((1 - d.price / d.was) * 100)) problems.push('discount does not match the prices');
  if (!/^https:\/\//.test(d.url)) problems.push('store link not https');
  if (!sources[d.src]) problems.push('no source');
  if (!(d.checked >= '2026-11-27T00:42:00Z' && d.checked <= new Date().toISOString())) problems.push('check time outside the contest');
  if (problems.length) { bad++; console.log(`     ${d.id}: ${problems.join(', ')}`); }
}
check(bad === 0, `${deals.length} deals carry store, prices, discount, link, check time and source`);

// 7. The site works in a browser: search and a filter change the results, and nothing throws.
const server = await serveApp();
const { proc, page } = await launchBrowser();
const cdp = await connect(page.webSocketDebuggerUrl);
const errors = [];
cdp.on(m => { if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.text); });
await cdp.send('Runtime.enable');
const base = `http://127.0.0.1:${server.address().port}/index.html`;
const count = () => waitFor(cdp, `document.querySelector('.toolbar .count b') && document.querySelector('.toolbar .count b').textContent`);
try {
  await cdp.send('Page.navigate', { url: base + '#/' });
  await waitFor(cdp, 'document.documentElement.dataset.ready === "true"');
  const all = await count();
  await cdp.send('Runtime.evaluate', { expression: `const q = document.getElementById('q'); q.value = 'airpods'; q.dispatchEvent(new Event('input'))` });
  await waitFor(cdp, `location.hash.includes('q=airpods')`);
  const searched = await count();
  check(searched !== all && /^\d/.test(searched), `search "airpods": ${all} -> ${searched}`);
  await cdp.send('Runtime.evaluate', { expression: `document.querySelector('.toolbar .each').click()` });
  await waitFor(cdp, `location.hash.includes('each=1')`);
  const every = await count();
  check(every !== searched && /^\d+ deals$/.test(every), `every store's offer: ${searched} -> ${every}`);
  await cdp.send('Runtime.evaluate', { expression: `document.querySelector('input[name=off][value="40"]').click()` });
  await waitFor(cdp, `location.hash.includes('off=40')`);
  check(true, `discount filter applied: ${await count()}`);
  await cdp.send('Runtime.evaluate', { expression: `location.hash = '#/'; ` });
  await cdp.send('Runtime.evaluate', { expression: `document.querySelector('.card-title').click()` });
  await waitFor(cdp, `!!document.querySelector('.detail')`);
  check(true, 'deal page opens from a card');
  for (const hash of ['#/compare', '#/method']) {
    await cdp.send('Runtime.evaluate', { expression: `location.hash = '${hash}'` });
    await waitFor(cdp, `!!document.querySelector('${hash === '#/compare' ? '.cmp' : '.method'}')`);
    check(true, `${hash} renders`);
  }
  await cdp.send('Runtime.evaluate', { expression: `location.hash = '#/watch'` });
  const fakes = await waitFor(cdp, `document.querySelectorAll('.fake').length`);
  check(fakes > 0, `#/watch renders ${fakes} padded-price receipts`);
  // Save two deals from the list, then the shortlist totals them, and its link brings the same list back.
  await cdp.send('Runtime.evaluate', { expression: `localStorage.clear(); location.hash = '#/'` });
  await waitFor(cdp, `!!document.querySelector('.card [data-save]') && location.hash === '#/'`);
  await cdp.send('Runtime.evaluate', { expression: `document.querySelectorAll('.card [data-save]')[0].click(); document.querySelectorAll('.card [data-save]')[1].click()` });
  check(await waitFor(cdp, `document.getElementById('shortlist-count').textContent`) === '2', 'saving two deals sets the shortlist count to 2');
  await cdp.send('Runtime.evaluate', { expression: `location.hash = '#/shortlist'` });
  const items = await waitFor(cdp, `document.querySelectorAll('.sl-item').length`);
  const link = await waitFor(cdp, `document.getElementById('copy') && document.getElementById('copy').dataset.link`);
  check(items === 2 && /#\/shortlist\?ids=.+,.+/.test(link), `#/shortlist lists ${items} saved deals with a share link`);
  await cdp.send('Runtime.evaluate', { expression: `localStorage.clear(); location.hash = '${link.split('#')[1]}'.replace(/^/, '#')` });
  check(await waitFor(cdp, `document.querySelectorAll('.sl-item').length && document.getElementById('keep') ? document.querySelectorAll('.sl-item').length : 0`) === 2, 'the share link shows the same two deals, ready to keep');
  check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join('; ') : ''}`);
} finally {
  cdp.close(); proc.kill(); server.close();
}

console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nall checks passed');
process.exitCode = failures.length ? 1 : 0;
