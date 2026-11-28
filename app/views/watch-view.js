// Fake-sale watch: the discounts that do not hold up, each with its receipts. Padded was-prices (a store's
// "regular" price well above what another store lists for the same item, so the real discount is smaller), the
// one-off cuts too deep to trust, and the prices that had already gone back up on the store's own page.
import { escapeHtml, money, checkTime, plural } from '../lib/format.js';
import { dealHash } from '../lib/route.js';
import { storeChip } from '../ui/deal-card.js';
import { categoryGlyph } from '../ui/glyphs.js';

// A discount as a bar. A "real" discount can be zero or below: the sale price matches, or is above, what another
// store charges as its regular price, so that bar is empty and says how much more it costs.
function bar(label, pct, cls) {
  const text = pct > 0 ? `−${pct}%` : pct === 0 ? '0%' : `+${-pct}%`;
  return `<div class="bar ${cls}${pct <= 0 ? ' no-cut' : ''}"><span class="bar-label">${label}</span><span class="bar-track"><span style="width:${Math.max(0, pct)}%"></span></span><b>${text}</b></div>`;
}

function paddedRow(d) {
  return `<article class="fake">
  <header>${categoryGlyph(d.category)}<div><a class="fake-title" href="${dealHash(d.id)}">${escapeHtml(d.title)}</a>
    <p>${storeChip(d.store)} <span class="fake-price">${money(d.price)}</span></p></div></header>
  ${bar(`${escapeHtml(d.store)} says`, d.off, 'claimed')}
  ${bar('Really', d.fair.realOff, 'real')}
  <p class="receipt">${escapeHtml(d.store)}’s regular price <s>${money(d.was)}</s> · ${escapeHtml(d.fair.store)}’s regular price for the same item <b>${money(d.fair.was)}</b> · both read ${checkTime(d.checked)}</p>
</article>`;
}

function steepRow(d) {
  return `<li><a href="${dealHash(d.id)}">${escapeHtml(d.title)}</a> ${storeChip(d.store)} <span class="fake-price">${money(d.price)}</span>
  <s>${money(d.was)}</s> <b class="steep-off">−${d.off}%</b></li>`;
}

function wentUpRow(w, sources) {
  const rise = Math.round((w.recheck.price / w.price - 1) * 100);
  return `<tr>
  <td><span class="wu-title">${escapeHtml(w.title)}</span>${storeChip(w.store)}</td>
  <td class="num">${money(w.price)}<small>${escapeHtml(sources[w.src].title.split(',')[0])}, ${checkTime(w.checked)}</small></td>
  <td class="num up">${money(w.recheck.price)}<small>store page, ${checkTime(w.recheck.at)}</small></td>
  <td class="num rise">+${rise}%</td>
  <td><a href="${escapeHtml(w.url)}" target="_blank" rel="noopener nofollow">Open store</a></td></tr>`;
}

export function renderWatchView(root, data) {
  const padded = data.deals.filter(d => d.verdict === 'padded' && d.fair)
    .sort((a, b) => (b.off - b.fair.realOff) - (a.off - a.fair.realOff));
  const steep = data.deals.filter(d => d.verdict === 'steep');
  const wentUp = data.wentUp || [];
  const avg = list => Math.round(list.reduce((s, x) => s + x, 0) / Math.max(1, list.length));
  root.innerHTML = `<section class="page-head">
  <h1>Fake-sale watch</h1>
  <p>Big percentages that do not hold up, with the receipts: what each store claimed, what the same item really lists for, and the prices that had already gone back up.</p>
</section>
<div class="watch-stats">
  <p><b>${padded.length}</b> padded regular prices<small>claimed ${avg(padded.map(d => d.off))}% off on average, really ${avg(padded.map(d => d.fair.realOff))}%</small></p>
  <p><b>${wentUp.length}</b> back up on the store page<small>higher there than in the roundup, so not listed as deals</small></p>
  <p><b>${steep.length}</b> ${steep.length === 1 ? 'cut' : 'cuts'} too deep to trust<small>70%+ off a price the item rarely sells at</small></p>
</div>
<h2 class="watch-h">Padded regular prices <small>biggest gap between claimed and real discount first</small></h2>
<div class="fake-list">${padded.map(paddedRow).join('') || '<p class="none">None in this round of checks.</p>'}</div>
${wentUp.length ? `<h2 class="watch-h">Back up since the roundup <small>${plural(wentUp.length, 'price')} the store's own page showed higher; some brand stores show the sale only in the cart</small></h2>
<table class="wentup"><thead><tr><th>Product</th><th>Roundup said</th><th>Store page said</th><th>Change</th><th></th></tr></thead>
<tbody>${wentUp.map(w => wentUpRow(w, data.sources)).join('')}</tbody></table>` : ''}
${steep.length ? `<h2 class="watch-h">Too deep to trust</h2><ul class="steep-list">${steep.map(steepRow).join('')}</ul>` : ''}`;
}
