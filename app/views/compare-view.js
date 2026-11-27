// Compare stores: every product we found at more than one store, each store's price side by side, cheapest first.
import { escapeHtml, money, checkTime, plural } from '../lib/format.js';
import { storeGroups, spread } from '../lib/filters.js';
import { dealHash } from '../lib/route.js';
import { verdictBadge } from '../lib/verdicts.js';
import { storeChip } from '../ui/deal-card.js';
import { categoryGlyph } from '../ui/glyphs.js';

function groupRow(group) {
  const best = group.offers[0].price;
  const gap = spread(group);
  return `<article class="cmp">
  <header>${categoryGlyph(group.category)}<h2><a href="${dealHash(group.offers[0].id)}">${escapeHtml(group.title)}</a></h2>
    <p>${gap > 0 ? `Shopping around saves <b>${money(gap)}</b>` : `<b>Same price</b> at ${plural(group.offers.length, 'store')}`}</p></header>
  <ol>${group.offers.map(d => `<li class="${d.price === best ? 'best' : ''}">
    ${storeChip(d.store)}<span class="cmp-price">${money(d.price)} <s>${money(d.was)}</s></span>
    ${verdictBadge(d.verdict, 'small')}<small>Checked ${checkTime(d.checked)}</small>
    <a class="go" href="${escapeHtml(d.url)}" target="_blank" rel="noopener nofollow">Go to store →</a></li>`).join('')}</ol>
</article>`;
}

export function renderCompareView(root, data, filters) {
  const groups = storeGroups(data.deals, filters.q);
  root.innerHTML = `<section class="page-head">
  <h1>Compare stores</h1>
  <p>${plural(groups.length, 'product')} we found on sale at more than one store, with each store's price side by side. The cheapest is marked; a padded regular price is called out.</p>
</section>
<div class="cmp-list">${groups.map(groupRow).join('') || '<div class="none"><h2>No product matching that is sold at several stores.</h2></div>'}</div>`;
}
