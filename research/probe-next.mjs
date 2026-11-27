// Prints the paths inside a page's __NEXT_DATA__ JSON whose objects look like product offers.
import { readFileSync } from 'node:fs';
const html = readFileSync(process.argv[2], 'utf8');
const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
const data = JSON.parse(m[1]);
const seen = new Map();
(function walk(v, path) {
  if (Array.isArray(v)) return v.forEach((x, i) => walk(x, path + '[]'));
  if (v && typeof v === 'object') {
    const keys = Object.keys(v);
    if (keys.some(k => /price/i.test(k))) { const sig = path + ' :: ' + keys.join(','); seen.set(sig, (seen.get(sig) || 0) + 1); if (seen.get(sig) === 1) console.log(sig, '\n   ', JSON.stringify(v).slice(0, 600)); }
    for (const k of keys) walk(v[k], path + '.' + k);
  }
})(data, '$');
