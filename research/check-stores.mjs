// Second check, on the store's own page: for every deal at a store whose product page states its price in a
// form a plain request can read (schema.org Offer data, or Walmart's page data), fetch the page once and
// record the price it shows and when. Stores that block plain requests (Best Buy, Ulta, Kohl's), render the
// price in the browser (Target), or price by the visitor's country (Amazon) are skipped, never guessed at.
//
// usage: node research/check-stores.mjs app/data/deals.js research/store-checks.json
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [dealsFile, outFile] = process.argv.slice(2);
const SKIP_STORES = /^(Amazon|Target|Best Buy|Ulta|Kohl's|Sephora|Nordstrom|Macy's|Sony Electronics|TCL|Home Depot|Lowe's)$/;
const { deals } = await import(pathToFileURL(resolve(dealsFile)).href);
const earlier = existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')) : {};

// The price the page states for the product it is about: Walmart's current price, else the first schema.org
// Offer (or AggregateOffer low price) in US dollars.
function pagePrice(html, host) {
  if (/walmart\.com$/.test(host)) {
    const m = html.match(/"priceInfo":\{[^]*?"currentPrice":\{"price":([\d.]+)/);
    if (m) return Number(m[1]);
  }
  for (const block of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    let data;
    try { data = JSON.parse(block[1].trim()); } catch { continue; }
    const offers = [];
    (function walk(v) {
      if (Array.isArray(v)) return v.forEach(walk);
      if (!v || typeof v !== 'object') return;
      if (/Offer$/.test(String(v['@type'])) && (v.price ?? v.lowPrice) != null) offers.push(v);
      for (const k of Object.keys(v)) walk(v[k]);
    })(data);
    const usd = offers.find(o => !o.priceCurrency || o.priceCurrency === 'USD');
    if (usd) { const n = Number(String(usd.price ?? usd.lowPrice).replace(/[,$]/g, '')); if (n > 0) return n; }
  }
  return null;
}

async function check(deal) {
  const host = new URL(deal.url).hostname.replace(/^www\./, '');
  try {
    const res = await fetch(deal.url, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
    const at = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    if (!res.ok) return { id: deal.id, at, status: 'unreadable', why: 'HTTP ' + res.status };
    const price = pagePrice(await res.text(), host);
    if (price == null) return { id: deal.id, at, status: 'unreadable', why: 'no price on the page' };
    const status = Math.abs(price - deal.price) < 0.01 ? 'match' : price < deal.price ? 'lower' : 'higher';
    return { id: deal.id, at, status, storePrice: price };
  } catch (e) {
    return { id: deal.id, at: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), status: 'unreadable', why: e.name };
  }
}

const todo = deals.filter(d => !SKIP_STORES.test(d.store));
const results = { ...earlier };
let next = 0;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (next < todo.length) {
    const d = todo[next++];
    const r = await check(d);
    // A page that cannot be read now does not erase what it showed at an earlier read: that reading keeps its time.
    if (r.status === 'unreadable' && results[d.id] && results[d.id].status !== 'unreadable') { console.log('kept      ', d.store.padEnd(16), 'earlier reading of', results[d.id].at); continue; }
    results[d.id] = { at: r.at, status: r.status, ...(r.storePrice != null ? { storePrice: r.storePrice } : {}), ...(r.why ? { why: r.why } : {}) };
    console.log(r.status.padEnd(10), d.store.padEnd(16), String(d.price).padEnd(8), r.storePrice ?? r.why ?? '', d.title.slice(0, 50));
  }
}));
const sorted = Object.fromEntries(Object.keys(results).sort().map(k => [k, results[k]]));
// One deal per line, so the file reads (and diffs) as a list.
writeFileSync(outFile, '{\n' + Object.entries(sorted).map(([k, v]) => ' ' + JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n}\n');
const tally = Object.values(sorted).reduce((m, r) => (m[r.status] = (m[r.status] || 0) + 1, m), {});
console.log(todo.length, 'deals at checkable stores:', tally);
