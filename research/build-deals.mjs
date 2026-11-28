// Builds app/data/deals.js and research/deals-log.md from the offers extracted out of the deals roundups.
// Each input line is one offer that a roundup page showed when it was downloaded: product, store, sale price,
// list price, store link and the roundup's own "lowest price ever" flag. Nothing here invents a price: offers
// without both prices, or whose sale price is not below the list price, are dropped.
//
// A deal whose store page was read afterwards (research/check-stores.mjs) also carries what that page showed.
//
// usage: node research/build-deals.mjs <pages dir> <sources.json> [store-checks.json] [--all]
import { readFileSync, writeFileSync, statSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

// --all lists every offer, uncut: research/check-stores.mjs reads that list, so a deal can earn its place by its store page.
const listAll = process.argv.includes("--all");
const [pagesDir, sourcesFile, checksFile] = process.argv.slice(2).filter(a => a !== "--all");
const sources = JSON.parse(readFileSync(sourcesFile, 'utf8'));
const storeChecks = checksFile && existsSync(checksFile) ? JSON.parse(readFileSync(checksFile, 'utf8')) : {};

const SKIP_NAME = /audible|membership|subscription|gift card|cookbook|today loves food/i;

// Category by keywords in the product name, then by the roundup section it sat under.
const CATEGORY_RULES = [
  ['TV & streaming', /\b(tv|television|roku|fire tv|streaming stick|projector|xgimi)\b/i],
  ['Headphones & audio', /airpods|headphone|earbud|buds|beats|speaker|soundbar|surround sound|subwoofer|soundcore|jbl|wonderboom|sonos|airfly|bose/i],
  ['Phones, tablets & wearables', /apple watch|oura|kindle|airtag|tile bluetooth|ipad|galaxy|pixel|fitbit|garmin/i],
  ['Gaming & toys', /nintendo|switch|playstation|xbox|lego|toy|magna-tiles|magnetic tiles|play-doh|plush|spirograph|crayola|3doodler|melissa & doug|dino|hatching|toniebox|playground|fisher-price|blind box|water pets|poker set|light board/i],
  ['Smart home', /\bring\b|echo |echo$|alexa|nest |blink|doorbell|kasa|smart plug|wifi|wi-fi|extender|skylight|picture frame|hatch|owlet|pura|ember|\bcamera\b|baby monitor|energy monitoring/i],
  ['Computers & accessories', /laptop|macbook|chromebook|notebook pc|monitor|keyboard|mouse|ssd|hard drive|flash drive|memory card|microsd|charger|charging|power bank|usb|hub|router|mesh|printer|webcam|surface pro/i],
  ['Vacuums & cleaning', /vacuum|roomba|roborock|mop|broom|cleaner|detergent|dishwasher pods|trash bags|drano|paper towels|humdinger|steamery|shoe cleaner/i],
  ['Kitchen', /air fryer|blender|espresso|coffee|keurig|mixer|instant pot|slow cooker|pressure cooker|crock-pot|food processor|toaster|skillet|dutch oven|knife|flatware|oven mitt|pot holder|food storage|ice maker|slushi|sauce fountain|grinder|cutting|mk board|corkscrew|juice glass|food warmer|vitamix|cuisinart|kitchenaid/i],
  ['Tools & outdoor', /drill|driver|screwdriver|ryobi|milwaukee|tape measure|dewalt/i],
  ['Beauty & personal care', /serum|mascara|lipstick|parfum|perfume|razor|body wash|scrubber|cream|moisturizer|sunscreen|toner|whitestrips|toothbrush|flosser|hair|depuffi|glossi|flexstyle|primer|highlighter|setting spray|mask|gua sha|trimmer|hand wash|lotion|advent calendar|body butter|spray/i],
  ['Fitness & wellness', /theragun|massage|heating pad|chillpill|tumbler|quencher|stanley|bottle/i],
  ['Bedding & home decor', /comforter|quilt|sheet|pillow|mattress|topper|blanket|throw|rug|bath mat|candle|christmas tree|spruce|olive tree|napkin|ornament|jewelry box|desk pad|standing mat|fan|humidifier|purifier|lamp|luggage|tote|rolling/i],
  ['Clothing & shoes', /jean|pant|legging|jogger|sweater|cardigan|shirt|tee|top|jacket|vest|hoodie|pullover|boot|slipper|clog|shoe|sock|tights|pajama|pj set|wrap|tunic|blouse|gloves|wallet|hoka|ugg|insole|set$/i],
  ['Food & pantry', /protein bar|olive oil|chili crisp|mac & cheese|coffee pods|pasta|batteries/i],
];
function categorize(name, section) {
  for (const [cat, re] of CATEGORY_RULES) if (re.test(name)) return cat;
  const s = section.toLowerCase();
  if (s.includes('beauty')) return 'Beauty & personal care';
  if (s.includes('fashion') || s.includes('clothes')) return 'Clothing & shoes';
  if (s.includes('kitchen') || s.includes('food')) return 'Kitchen';
  if (s.includes('toy') || s.includes('kid') || s.includes('hobby')) return 'Gaming & toys';
  if (s.includes('tech')) return 'Computers & accessories';
  return 'Bedding & home decor';
}

// Store names as one spelling each.
const STORE_ALIASES = { 'Williams-Sonoma': 'Williams Sonoma', 'Hatch.co': 'Hatch', 'Hatch Co.': 'Hatch', Bloomingdales: "Bloomingdale's", 'Caraway Home': 'Caraway' };
const storeName = s => STORE_ALIASES[s] || s;

// The product's name as a key that matches the same product across stores and roundups.
function productKey(name) {
  return name.toLowerCase().replace(/[™®©]/g, '').replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, ' ')
    .replace(/\b(the|with|and|set|of|pack|count|newest model|inch|in|class|series|smart|tv|wireless|earbuds|headphones)\b/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

// The store's own item number in a link (Amazon ASIN, Target A-number, Walmart item id, Best Buy SKU): two
// roundups that name one product differently still link to the same item.
function storeItemId(url) {
  const m = url.match(/amazon\.com\/(?:.*\/)?(?:dp|gp\/product)\/([A-Z0-9]{10})/) || url.match(/target\.com\/.*\/A-(\d+)/)
    || url.match(/walmart\.com\/ip\/(?:[^/?]+\/)?(\d{5,})/) || url.match(/bestbuy\.com\/(?:site|product)\/.*\/([A-Z0-9]{7,10})(?:\.p)?(?:[/?]|$)/);
  return m ? new URL(url).hostname.replace(/^www\./, '') + ':' + m[1] : null;
}
const slug = s => s.toLowerCase().replace(/[™®©’']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

// Store links without affiliate or tracking parameters.
function cleanUrl(raw) {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'https:') u.protocol = 'https:';
    for (const k of [...u.searchParams.keys()]) if (/^(tag|utm_|ref|subid|gclid|gbraid|gclsrc|gad_|loc|extstoreid|clickid|irgwc|psc)/i.test(k)) u.searchParams.delete(k);
    return u.toString();
  } catch { return null; }
}

// Read every offer, keeping the newest roundup's reading of each product-at-store.
const offers = new Map();
for (const src of sources) {
  const file = join(pagesDir, src.file);
  const readAt = statSync(join(pagesDir, src.html)).mtime.toISOString().replace(/\.\d+Z$/, 'Z');
  for (const line of readFileSync(file, 'utf8').trim().split('\n')) {
    const o = JSON.parse(line);
    const name = o.name.replace(/\s+/g, ' ').replace(/^"|"$/g, '').trim();
    if (o.state !== 'AVAILABLE' || !o.sale || !o.list || !(o.sale < o.list) || SKIP_NAME.test(name)) continue;
    const url = o.url && cleanUrl(o.url);
    if (!url) continue;
    const store = storeName(o.store);
    const id = slug(name) + '--' + slug(store);
    const prev = offers.get(id);
    if (prev && prev.sourceUpdated >= src.updated) continue;
    offers.set(id, {
      id, title: name, brand: o.brand || '', store, category: categorize(name, o.section || ''),
      price: o.sale, was: o.list, url, checked: readAt, source: src.title, sourceUrl: src.url,
      sourceUpdated: src.updated, sourceFlag: o.flag || '', code: o.promo?.code || o.promo || '', key: productKey(name),
    });
  }
}

// Group the same product across stores, then judge each offer on what the roundups showed.
// Names that clean to the same key, or links to the same store item, are one product (union-find over both).
const parent = new Map();
const find = k => { while (parent.get(k) !== k) k = parent.get(k); return k; };
const join2 = (a, b) => { for (const k of [a, b]) if (!parent.has(k)) parent.set(k, k); const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra < rb ? rb : ra, ra < rb ? ra : rb); };
for (const d of offers.values()) { join2('name:' + d.key, 'name:' + d.key); const item = storeItemId(d.url); if (item) join2('name:' + d.key, 'item:' + item); }
// Each product keeps the first of its cleaned names (in sort order) as its key, never a store item number.
const nameOf = new Map();
for (const d of offers.values()) { const r = find('name:' + d.key); if (!nameOf.has(r) || d.key < nameOf.get(r)) nameOf.set(r, d.key); }
for (const d of offers.values()) d.key = nameOf.get(find('name:' + d.key));
// One offer per product and store: where two roundups list it, the more recently updated one stands.
for (const [id, d] of [...offers]) {
  const twin = [...offers.values()].find(o => o !== d && o.key === d.key && o.store === d.store);
  if (twin && (twin.sourceUpdated > d.sourceUpdated || (twin.sourceUpdated === d.sourceUpdated && twin.id < d.id))) offers.delete(id);
}
const groups = new Map();
for (const d of offers.values()) { if (!groups.has(d.key)) groups.set(d.key, []); groups.get(d.key).push(d); }
const money = n => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
const deals = [];
for (const d of offers.values()) {
  const group = groups.get(d.key);
  const off = Math.round((1 - d.price / d.was) * 100);
  const cheapest = Math.min(...group.map(g => g.price));
  const lowestList = Math.min(...group.map(g => g.was));
  let verdict, evidence, fairRef = null;
  if (d.was > lowestList * 1.12) {
    const realOff = Math.round((1 - d.price / lowestList) * 100);
    verdict = 'padded';
    // The real discount, measured from the lowest regular price any store shows: the fake-sale page draws both.
    fairRef = { realOff, was: lowestList, store: group.find(g => g.was === lowestList).store };
    evidence = `${d.store} lists it at ${money(d.was)}, but ${group.find(g => g.was === lowestList).store} lists the same item at ${money(lowestList)}: ${realOff > 0 ? `measured from that, it is ${realOff}% off, not ${off}%.`
      : realOff === 0 ? `so the "${off}% off" price is just that store's regular price.`
      : `so the "${off}% off" price is ${-realOff}% more than that store's regular price.`}`;
  } else if (off >= 70 && !(/lowest price ever/i.test(d.sourceFlag) && d.price <= cheapest + 0.01)) {
    verdict = 'steep';
    evidence = `${off}% off a ${money(d.was)} regular price: cuts this deep usually mean the item rarely sells at that list price, so judge it by the ${money(d.price)} price itself.`;
  } else if (/lowest price ever/i.test(d.sourceFlag) && d.price <= cheapest + 0.01) {
    verdict = 'lowest';
    evidence = `${d.source.split(',')[0]} flags ${money(d.price)} as the lowest price it has tracked for this item.`;
  } else if (off >= 40) {
    verdict = 'strong';
    evidence = `${off}% below the ${money(d.was)} regular price ${d.store} shows — a deep cut even for Black Friday.`;
  } else if (off >= 20) {
    verdict = 'fair';
    evidence = `${off}% off ${money(d.was)}: a real markdown, but the kind this item sees in most big sales.`;
  } else {
    verdict = 'routine';
    evidence = `Only ${off}% off — close to an everyday promotion; no urgency to buy today.`;
  }
  let score = off + { lowest: 22, strong: 8, fair: 0, routine: -10, padded: -25, steep: -30 }[verdict];
  const others = group.filter(g => g !== d).map(g => ({ store: g.store, price: g.price, url: g.url }));
  if (others.length) score += d.price === cheapest ? 6 : -8;
  // What the store's own page showed later: the same or a lower price backs the deal; a higher one means the
  // sale may have ended, so the deal sinks in the ranking (its card says why).
  const sc = storeChecks[d.id];
  // Judged against the price the roundup shows now: a store page read earlier may predate a roundup update.
  const recheck = sc && sc.status !== 'unreadable' && sc.storePrice > 0 ? { at: sc.at, price: sc.storePrice,
    status: Math.abs(sc.storePrice - d.price) < 0.01 ? 'match' : sc.storePrice < d.price ? 'lower' : 'higher' } : null;
  if (recheck) score += recheck.status === 'higher' ? -20 : 5;
  deals.push({
    id: d.id, title: d.title, brand: d.brand, store: d.store, category: d.category,
    price: d.price, was: d.was, off, url: d.url, checked: d.checked, src: sources.findIndex(s => s.title === d.source), verdict, evidence, score: Math.max(1, Math.min(99, Math.round(score))),
    ...(d.code ? { code: String(d.code) } : {}), ...(recheck ? { recheck } : {}), ...(fairRef ? { fair: fairRef } : {}), ...(others.length ? { group: slug(d.key), alsoAt: others.sort((a, b) => a.price - b.price) } : {}),
  });
}
deals.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));

// Only deals backed twice are listed. Dropped first: routine sales (under 20% off) and offers whose store page
// later showed a higher price (the sale may have ended). Of the rest, a deal stays when, besides the roundup,
// the store's own page showed the same or a lower price, another store's price for the same product was
// compared (and the comparison survived the first cut), or the roundup flagged it as the lowest price it tracked.
const firstCut = deals.filter(d => d.verdict !== 'routine' && !(d.recheck && d.recheck.status === 'higher'));
const standing = new Set(firstCut.map(d => d.group + '|' + d.store));
for (const d of firstCut) if (d.alsoAt) { d.alsoAt = d.alsoAt.filter(a => standing.has(d.group + '|' + a.store)); if (!d.alsoAt.length) { delete d.alsoAt; delete d.group; } }
const backed = firstCut.filter(d => d.recheck || d.alsoAt || d.verdict === 'lowest');
const pageChecks = deals.filter(d => d.recheck).map(d => d.recheck);
const screened = { read: deals.length, cutFirst: deals.length - firstCut.length, roundupOnly: firstCut.length - backed.length,
  pagesRead: pageChecks.length, pagesHigher: pageChecks.filter(c => c.status === 'higher').length };
console.log(`listed ${backed.length} of ${deals.length}: ${deals.length - firstCut.length} routine or gone up on the store page, ${firstCut.length - backed.length} with only the roundup behind them`);
// The offers whose store page showed more than the roundup are not listed as deals, but the fake-sale page shows
// them as receipts: what the roundup said, what the store page said, and when.
const wentUp = deals.filter(d => d.recheck && d.recheck.status === 'higher')
  .map(d => ({ id: d.id, title: d.title, store: d.store, category: d.category, price: d.price, was: d.was, url: d.url, checked: d.checked, src: d.src, recheck: d.recheck }))
  .sort((a, b) => (b.recheck.price - b.price) / b.price - (a.recheck.price - a.price) / a.price);
if (!listAll) deals.splice(0, deals.length, ...backed);

mkdirSync('app/data', { recursive: true });
const header = `// Every deal on Dealproof: ${deals.length} Black Friday offers at ${new Set(deals.map(d => d.store)).size} stores.\n` +
  `// Each price was read from its source page (sources[deal.src]) at the deal's "checked" time (UTC); a source's\n// "updated" is when that page was last updated. Generated by research/build-deals.mjs; see research/deals-log.md.\n`;
const sourceList = sources.map(s => ({ title: s.title, url: s.url, updated: s.updated }));
writeFileSync('app/data/deals.js', header + 'export const sources = ' + JSON.stringify(sourceList, null, 1) + ';\n\n' +
  'export const screened = ' + JSON.stringify(screened) + ';\n\n' +
  'export const wentUp = ' + JSON.stringify(wentUp, null, 0).replace(/\},\{"id"/g, '},\n{"id"') + ';\n\n' +
  'export const deals = ' + JSON.stringify(deals, null, 0).replace(/\},\{/g, '},\n{') + ';\n');

const log = ['# Deals log', '', 'One line per deal: what was read, where, and when (UTC). Sources:', '',
  ...sources.map(s => `- ${s.title} — ${s.url} (page updated ${s.updated})`), '',
  '| Deal | Store | Sale | Regular | Read at | Source | Verdict |', '|---|---|---|---|---|---|---|',
  ...deals.map(d => `| ${d.title.replace(/\|/g, '/')} | ${d.store} | ${money(d.price)} | ${money(d.was)} | ${d.checked} | ${sources[d.src].title} | ${d.verdict} |`)];
writeFileSync('research/deals-log.md', log.join('\n') + '\n');
const count = (k) => Object.entries(deals.reduce((m, d) => (m[d[k]] = (m[d[k]] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]);
console.log(deals.length, 'deals'); console.log(count('category')); console.log(count('verdict')); console.log(count('store').slice(0, 12));
console.log('multi-store groups', [...groups.values()].filter(g => g.length > 1).length);
