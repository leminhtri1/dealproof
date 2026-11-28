// Sets each source's "updated" time in sources.json from the page just downloaded: extract-nbc.mjs writes the
// page's own last-modified time to <name>.meta beside the offers, and this copies it across, one source per line.
//
// usage: node research/refresh-sources.mjs <pages dir> research/sources.json
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [pagesDir, file] = process.argv.slice(2);
const list = JSON.parse(readFileSync(file, 'utf8'));
for (const s of list) {
  const meta = JSON.parse(readFileSync(join(pagesDir, s.file.replace(/\.jsonl$/, '.meta')), 'utf8'));
  s.updated = new Date(meta.modified).toISOString().replace(/\.\d+Z$/, 'Z');
}
writeFileSync(file, '[\n' + list.map(s => '  ' + JSON.stringify({ file: s.file, html: s.html, title: s.title, url: s.url, updated: s.updated })).join(',\n') + '\n]\n');
console.log(list.map(s => `${s.updated}  ${s.title}`).join('\n'));
