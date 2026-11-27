// The deal list: summary strip, filter panel, active-filter chips, sort, and the grid of deal cards.
import { escapeHtml, plural, checkTime } from '../lib/format.js';
import { applyFilters, facetCounts, SORTS } from '../lib/filters.js';
import { listHash } from '../lib/route.js';
import { VERDICTS } from '../lib/verdicts.js';
import { dealCard } from '../ui/deal-card.js';
import { filterPanel, readFilterPanel } from '../ui/filter-panel.js';

const PAGE = 48;

// One card per product: the same TV at four stores shows once, as its best offer under the current sort and
// filters; the card names the other stores. "Every store's offer" lists them all.
function onePerProduct(deals) {
  const seen = new Set();
  return deals.filter(d => !d.group || (!seen.has(d.group) && seen.add(d.group)));
}

function activeChips(f) {
  const chips = [];
  const without = patch => listHash({ ...f, ...patch });
  if (f.q) chips.push([`“${f.q}”`, without({ q: '' })]);
  if (f.cat) chips.push([f.cat, without({ cat: '' })]);
  if (f.off) chips.push([`${f.off}%+ off`, without({ off: 0 })]);
  for (const v of f.verdicts) chips.push([VERDICTS[v].label, without({ verdicts: f.verdicts.filter(x => x !== v) })]);
  for (const s of f.stores) chips.push([s, without({ stores: f.stores.filter(x => x !== s) })]);
  return chips.map(([label, href]) => `<a class="chip" href="${href}">${escapeHtml(label)}<span aria-label="remove">×</span></a>`).join('');
}

function summary(deals) {
  const stores = new Set(deals.map(d => d.store)).size;
  const lowest = deals.filter(d => d.verdict === 'lowest').length;
  const latest = deals.reduce((m, d) => (d.checked > m ? d.checked : m), '');
  return `<section class="summary">
  <h1>Black Friday deals, <em>checked</em>.</h1>
  <p class="stats"><span><b>${deals.length}</b> deals</span><span><b>${stores}</b> stores</span><span><b>${lowest}</b> at their lowest price yet</span><span><b>${deals.filter(d => d.recheck && d.recheck.status !== 'higher').length}</b> confirmed on the store's own page</span><span>Last checked <b>${checkTime(latest)}</b></span></p>
</section>`;
}

export function renderListView(root, data, filters) {
  const { deals, sources, categories, stores } = data;
  const offers = applyFilters(deals, filters);
  const results = filters.each ? offers : onePerProduct(offers);
  const counts = facetCounts(deals, filters);
  let shown = Math.min(PAGE, results.length);
  const sortOptions = SORTS.map(([v, label]) => `<option value="${v}"${filters.sort === v ? ' selected' : ''}>${label}</option>`).join('');
  root.innerHTML = `${summary(deals)}
<div class="browse">
  <aside class="side">${filterPanel(filters, counts, categories, stores)}</aside>
  <section class="results">
    <div class="toolbar">
      <button type="button" class="open-filters">Filters${filters.cat || filters.off || filters.stores.length || filters.verdicts.length ? ' •' : ''}</button>
      <p class="count"><b>${plural(results.length, filters.each ? 'deal' : 'product')}</b>${filters.each ? (results.length !== deals.length ? ` of ${deals.length}` : '') : ` · ${plural(offers.length, 'store offer')}`}</p>
      <div class="chips">${activeChips(filters)}</div>
      <a class="each" href="${listHash({ ...filters, each: !filters.each })}">${filters.each ? 'One card per product' : 'Every store’s offer'}</a>
      <label class="sort">Sort <select id="sort">${sortOptions}</select></label>
    </div>
    ${results.length ? `<div class="grid" id="grid">${results.slice(0, shown).map(d => dealCard(d, sources)).join('')}</div>` :
      `<div class="none"><h2>No deals match all of that.</h2><p>Try fewer filters, or <a href="#/">see every deal</a>.</p></div>`}
    ${results.length > shown ? `<button type="button" class="more" id="more">Show more deals (${results.length - shown} left)</button>` : ''}
  </section>
</div>`;

  const go = next => { location.hash = listHash(next); };
  root.querySelector('#filters').addEventListener('change', e => go(readFilterPanel(e.currentTarget, filters)));
  root.querySelector('#sort').addEventListener('change', e => go({ ...filters, sort: e.target.value }));
  const side = root.querySelector('.side');
  root.querySelector('.open-filters').addEventListener('click', () => side.classList.add('open'));
  root.querySelector('.close-filters').addEventListener('click', () => side.classList.remove('open'));
  const more = root.querySelector('#more');
  if (more) more.addEventListener('click', () => {
    const next = results.slice(shown, shown + PAGE);
    root.querySelector('#grid').insertAdjacentHTML('beforeend', next.map(d => dealCard(d, sources)).join(''));
    shown += next.length;
    if (shown >= results.length) more.remove(); else more.textContent = `Show more deals (${results.length - shown} left)`;
  });
}
