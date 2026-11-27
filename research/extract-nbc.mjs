// Pulls every product offer (name, store, sale and list price, store URL) out of an NBC Select / TODAY
// article page's embedded __NEXT_DATA__ and prints one JSON object per offer.
import { readFileSync } from 'node:fs';
const [file, sourceName, sourceUrl] = process.argv.slice(2);
const html = readFileSync(file, 'utf8');
const data = JSON.parse(html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)[1]);
const article = data.props.initialState.article.content[0];
const meta = { modified: article.dateModified, published: article.datePublished, headline: article.headline?.primary };
console.error(JSON.stringify(meta));
const seen = new Set();
let currentSection = '';
// Prices come as text, with a thousands comma from $1,000 up ("2,599.99"): strip it, or Number() gives NaN.
function priceOf(offer, type) {
  const p = (offer.prices || []).find(x => x.type === type);
  const n = p ? Number(String(p.price).replace(/[,$\s]/g, '')) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}
(function walk(v) {
  if (Array.isArray(v)) return v.forEach(walk);
  if (!v || typeof v !== 'object') return;
  if (v.type === 'markup' && /^h[23]$/.test(v.element)) currentSection = String(v.html || '').replace(/<[^>]+>/g, '');
  if (v.product && Array.isArray(v.product.offers)) {
    const p = v.product;
    for (const o of p.offers) {
      const sale = priceOf(o, 'SALE'), list = priceOf(o, 'LIST');
      const key = p.name + '|' + o.seller?.name;
      if (seen.has(key)) continue; seen.add(key);
      console.log(JSON.stringify({ name: p.name, store: o.seller?.name, sale, list, url: o.unencodedExternalUrl, flag: p.taxonomy?.flag?.name || null, brand: p.brand || null, promo: p.promoCode || null, section: currentSection, state: o.state, source: sourceName, sourceUrl }));
    }
  }
  for (const k of Object.keys(v)) walk(v[k]);
})(article);
