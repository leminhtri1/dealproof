// The shortlist: the deals a visitor saved, as one basket. Totals (what you pay, the regular prices, what you
// save), a store-by-store breakdown so each store's cart can be filled in one visit, and any saved deal that
// another store sells for less. A shared link (#/shortlist?ids=...) shows someone else's list, ready to keep.
import { escapeHtml, money, plural } from '../lib/format.js';
import { dealHash } from '../lib/route.js';
import { savedIds, replaceSaved, shortlistHash, saveButton } from '../lib/shortlist.js';
import { verdictBadge } from '../lib/verdicts.js';
import { storeChip, dealCard } from '../ui/deal-card.js';

const sum = (list, key) => Math.round(list.reduce((s, d) => s + d[key], 0) * 100) / 100;

function itemRow(d) {
  return `<li class="sl-item">
  <a href="${dealHash(d.id)}">${escapeHtml(d.title)}</a>${verdictBadge(d.verdict, 'small')}
  <span class="num">${money(d.price)} <s>${money(d.was)}</s></span><span class="sl-off">−${d.off}%</span>
  ${saveButton(d.id)}<a class="go" href="${escapeHtml(d.url)}" target="_blank" rel="noopener nofollow" aria-label="Go to ${escapeHtml(d.store)}">Store →</a>
</li>`;
}

function storeBlock([store, items]) {
  return `<section class="sl-store">
  <header>${storeChip(store)}<span>${plural(items.length, 'item')}</span><b class="num">${money(sum(items, 'price'))}</b></header>
  <ul>${items.map(itemRow).join('')}</ul>
</section>`;
}

function cheaperElsewhere(items) {
  const moves = items.map(d => ({ d, alt: (d.alsoAt || []).find(a => a.price < d.price) })).filter(m => m.alt);
  if (!moves.length) return '';
  const total = Math.round(moves.reduce((s, m) => s + m.d.price - m.alt.price, 0) * 100) / 100;
  return `<aside class="sl-tip"><h2>Save ${money(total)} more by switching stores</h2><ul>${moves.map(({ d, alt }) =>
    `<li><a href="${dealHash(d.id)}">${escapeHtml(d.title)}</a>: ${money(alt.price)} at ${escapeHtml(alt.store)} instead of ${money(d.price)} at ${escapeHtml(d.store)}</li>`).join('')}</ul></aside>`;
}

export function renderShortlistView(root, data, sharedIds = []) {
  const mine = savedIds();
  const shared = sharedIds.length > 0 && sharedIds.join() !== mine.join();
  const ids = shared ? sharedIds : mine;
  const items = ids.map(id => data.byId[id]).filter(Boolean);
  if (!items.length) {
    const picks = data.deals.filter(d => d.verdict === 'lowest').slice(0, 4);
    root.innerHTML = `<section class="page-head"><h1>Your shortlist</h1>
  <p>Nothing saved yet. Tap <b>☆</b> on any deal to keep it here: the list totals what you pay and save, splits it by store, and points out anything sold cheaper elsewhere. It stays in this browser, and you can share it as a link.</p></section>
<h2 class="watch-h">Start with a lowest-price-yet deal</h2><div class="grid">${picks.map(d => dealCard(d, data.sources)).join('')}</div>`;
    return;
  }
  const byStore = new Map();
  for (const d of items) { if (!byStore.has(d.store)) byStore.set(d.store, []); byStore.get(d.store).push(d); }
  const pay = sum(items, 'price'), regular = sum(items, 'was');
  const link = location.href.split('#')[0] + shortlistHash(items.map(d => d.id));
  root.innerHTML = `<section class="page-head"><h1>${shared ? 'A shared shortlist' : 'Your shortlist'}</h1>
  <p>${plural(items.length, 'deal')} at ${plural(byStore.size, 'store')}. ${shared ? 'Someone sent you this list; keep it to add to and change it.' : 'Saved in this browser; share the link to send it to someone.'}</p></section>
<div class="sl-totals">
  <p><small>You pay</small><b class="num">${money(pay)}</b></p>
  <p><small>Regular prices</small><b class="num"><s>${money(regular)}</s></b></p>
  <p class="save-total"><small>You save</small><b class="num">${money(Math.round((regular - pay) * 100) / 100)}</b><em>${Math.round((1 - pay / regular) * 100)}%</em></p>
  <div class="sl-actions">${shared ? '<button type="button" class="more" id="keep">Keep this list</button>' : ''}
    <button type="button" class="more" id="copy" data-link="${escapeHtml(link)}">Copy link</button>
    ${shared ? '' : '<button type="button" class="more ghost" id="clear">Clear</button>'}</div>
</div>
${cheaperElsewhere(items)}
<div class="sl-stores">${[...byStore].sort((a, b) => sum(b[1], 'price') - sum(a[1], 'price')).map(storeBlock).join('')}</div>`;

  const copy = root.querySelector('#copy');
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(copy.dataset.link); copy.textContent = 'Link copied'; }
    catch { prompt('Copy this link:', copy.dataset.link); }
  });
  root.querySelector('#keep')?.addEventListener('click', () => { replaceSaved(items.map(d => d.id)); location.hash = '#/shortlist'; });
  root.querySelector('#clear')?.addEventListener('click', () => { replaceSaved([]); });
}
