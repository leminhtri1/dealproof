// One deal as a price tag: store, product, sale and regular price, discount, verdict with its evidence,
// when and where the price was checked, other stores' prices and the link to buy.
import { escapeHtml, money, checkTime, plural } from '../lib/format.js';
import { verdictBadge } from '../lib/verdicts.js';
import { dealHash } from '../lib/route.js';
import { categoryGlyph } from './glyphs.js';
import { saveButton } from '../lib/shortlist.js';

// A colour per store from its name, so stores are easy to tell apart without using anyone's logo.
export function storeHue(store) {
  let h = 0;
  for (const ch of store) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

export function storeChip(store) {
  return `<span class="store" style="--hue:${storeHue(store)}"><b aria-hidden="true">${escapeHtml(store[0])}</b>${escapeHtml(store)}</span>`;
}

function otherStores(deal) {
  if (!deal.alsoAt) return '';
  const cheaper = deal.alsoAt.filter(a => a.price < deal.price);
  if (cheaper.length) {
    const best = cheaper[0];
    return `<p class="also warn">Cheaper at ${escapeHtml(best.store)}: <b>${money(best.price)}</b></p>`;
  }
  return deal.alsoAt.some(a => a.price === deal.price) ? '' : `<p class="also good">Lowest of ${plural(deal.alsoAt.length + 1, 'store')} we checked</p>`;
}

// What the store's own page showed when it was read after the roundup (only for stores whose pages could be read).
export function recheckNote(deal) {
  const r = deal.recheck;
  if (!r) return '';
  if (r.status === 'match') return `<p class="recheck good">✓ Same price on the store page, ${checkTime(r.at)}</p>`;
  if (r.status === 'lower') return `<p class="recheck good">Store page showed ${money(r.price)}, even lower, ${checkTime(r.at)}</p>`;
  return `<p class="recheck warn">Store page showed ${money(r.price)} at ${checkTime(r.at)}: the sale may have ended or apply only in the cart</p>`;
}

// What backs the deal, as ticks: every listed deal has the roundup plus at least one more (see How we check).
function proofRow(deal, source) {
  const ticks = [[`Roundup`, `Read on ${source.title}, ${checkTime(deal.checked)}`]];
  if (deal.recheck) ticks.push(['Store page', `The store's own page showed ${money(deal.recheck.price)}, ${checkTime(deal.recheck.at)}`]);
  if (deal.alsoAt) ticks.push([`${deal.alsoAt.length + 1} stores`, `Compared with ${deal.alsoAt.map(a => `${a.store} ${money(a.price)}`).join(', ')}`]);
  if (deal.verdict === 'lowest') ticks.push(['Lowest tracked', `${source.title.split(',')[0]} flags this as the lowest price it has tracked`]);
  return `<ul class="proof" aria-label="What backs this deal">${ticks.map(([label, why]) => `<li title="${escapeHtml(why)}"><span aria-hidden="true">✓</span>${escapeHtml(label)}</li>`).join('')}</ul>`;
}

export function dealCard(deal, sources) {
  const source = sources[deal.src];
  return `<article class="card" data-id="${escapeHtml(deal.id)}">
  <header class="card-top">${storeChip(deal.store)}${verdictBadge(deal.verdict, 'small')}</header>
  <a class="card-title" href="${dealHash(deal.id)}">${categoryGlyph(deal.category)}<span>${escapeHtml(deal.title)}</span></a>
  <div class="prices${deal.was >= 1000 ? ' long' : ''}">
    <span class="now">${money(deal.price)}</span>
    <span class="was"><s>${money(deal.was)}</s></span>
    <span class="off">−${deal.off}%</span>
  </div>
  <p class="evidence">${escapeHtml(deal.evidence)}</p>
  ${proofRow(deal, source)}
  ${otherStores(deal)}
  ${deal.code ? `<p class="code">Code <kbd>${escapeHtml(deal.code)}</kbd></p>` : ''}
  <footer class="card-foot">
    <span class="checked"><i aria-hidden="true"></i>Checked ${checkTime(deal.checked)}</span>
    <span class="via" title="Price read on ${escapeHtml(source.title)}">via ${escapeHtml(source.title.split(',')[0])}</span>
    ${saveButton(deal.id)}<a class="go" href="${escapeHtml(deal.url)}" target="_blank" rel="noopener nofollow" aria-label="Go to ${escapeHtml(deal.store)}">Go to store <span aria-hidden="true">→</span></a>
  </footer>
</article>`;
}
