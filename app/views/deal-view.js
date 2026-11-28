// One deal in full: the price breakdown, the verdict and its evidence, every store's price for the same
// product, and exactly where and when each price was read.
import { escapeHtml, money, savings, checkTime, hostOf } from '../lib/format.js';
import { VERDICTS, verdictBadge } from '../lib/verdicts.js';
import { dealHash } from '../lib/route.js';
import { storeChip, recheckNote } from '../ui/deal-card.js';
import { categoryGlyph } from '../ui/glyphs.js';
import { saveButton } from '../lib/shortlist.js';

function scoreMeter(score) {
  return `<div class="meter" role="img" aria-label="Deal score ${score} out of 100">
  <div class="meter-bar"><span style="width:${score}%"></span></div><b>${score}</b><small>/100 deal score</small></div>`;
}

function storeTable(deal, byId) {
  const rows = [deal, ...(deal.alsoAt || []).map(a => Object.values(byId).find(d => d.store === a.store && d.group === deal.group) || { ...a, was: null })]
    .sort((a, b) => a.price - b.price);
  const best = rows[0].price;
  return `<table class="stores-table">
  <thead><tr><th>Store</th><th>Price</th><th>Regular</th><th>Checked</th><th></th></tr></thead>
  <tbody>${rows.map(r => `<tr class="${r.price === best ? 'best' : ''}${r.id === deal.id ? ' this' : ''}">
    <td>${storeChip(r.store)}</td><td class="num">${money(r.price)}${r.price === best ? ' <em>lowest</em>' : ''}</td>
    <td class="num">${r.was ? `<s>${money(r.was)}</s>` : '—'}</td><td>${r.checked ? checkTime(r.checked) : '—'}</td>
    <td>${r.id && r.id !== deal.id ? `<a href="${dealHash(r.id)}">Details</a> · ` : ''}<a href="${escapeHtml(r.url)}" target="_blank" rel="noopener nofollow">Open store</a></td></tr>`).join('')}</tbody>
</table>`;
}

export function renderDealView(root, data, id) {
  const deal = data.byId[id];
  if (!deal) {
    root.innerHTML = `<div class="none"><h2>That deal is no longer listed.</h2><p><a href="#/">Back to all deals</a></p></div>`;
    return;
  }
  const source = data.sources[deal.src];
  const verdict = VERDICTS[deal.verdict];
  const seen = new Set([deal.group || deal.id]);
  const similar = data.deals.filter(d => d.category === deal.category && !seen.has(d.group || d.id) && seen.add(d.group || d.id)).slice(0, 4);
  root.innerHTML = `<nav class="crumbs"><a href="#/">All deals</a> › <a href="#/?cat=${encodeURIComponent(deal.category)}">${escapeHtml(deal.category)}</a></nav>
<article class="detail">
  <section class="detail-main">
    <div class="detail-head">${categoryGlyph(deal.category, 'glyph big')}<div><p class="detail-store">${storeChip(deal.store)}${deal.brand ? `<span class="brand-label">${escapeHtml(deal.brand)}</span>` : ''}</p>
    <h1>${escapeHtml(deal.title)}</h1></div></div>
    <div class="breakdown">
      <div><small>Sale price</small><b class="now">${money(deal.price)}</b></div>
      <div><small>Regular price</small><b><s>${money(deal.was)}</s></b></div>
      <div><small>You save</small><b>${savings(deal)}</b></div>
      <div><small>Discount</small><b class="off">${deal.off}%</b></div>
    </div>
    <p class="math">${money(deal.was)} − ${money(deal.price)} = ${savings(deal)}, which is ${deal.off}% of the regular price.</p>
    <a class="go big" href="${escapeHtml(deal.url)}" target="_blank" rel="noopener nofollow">Go to ${escapeHtml(deal.store)} <span aria-hidden="true">→</span><small>${escapeHtml(hostOf(deal.url))}</small></a>
    ${saveButton(deal.id, true)}
    ${deal.code ? `<p class="code">Use code <kbd>${escapeHtml(deal.code)}</kbd> at checkout.</p>` : ''}
    ${deal.alsoAt ? `<h2>Same product, other stores</h2>${storeTable(deal, data.byId)}` : ''}
  </section>
  <aside class="detail-side">
    <section class="verdict-box v-${deal.verdict}">
      <h2>Is it really a deal?</h2>
      ${verdictBadge(deal.verdict)}
      <p>${escapeHtml(deal.evidence)}</p>
      ${scoreMeter(deal.score)}
      <p class="fine">${escapeHtml(verdict.meaning)} <a href="#/method">How verdicts work</a></p>
    </section>
    <section class="provenance">
      <h2>Where this price came from</h2>
      <dl>
        <dt>Price checked</dt><dd>${checkTime(deal.checked)}</dd>
        <dt>Read on</dt><dd><a href="${escapeHtml(source.url)}" target="_blank" rel="noopener">${escapeHtml(source.title)}</a></dd>
        <dt>Source updated</dt><dd>${checkTime(source.updated)}</dd>
        <dt>Store link</dt><dd>${escapeHtml(hostOf(deal.url))}</dd>
        <dt>Store page</dt><dd>${deal.recheck ? recheckNote(deal) : 'Not read: this store blocks automated page reads, so check the price in your cart.'}</dd>
      </dl>
    </section>
  </aside>
</article>
${similar.length ? `<section class="similar"><h2>More in ${escapeHtml(deal.category)}</h2><ul>${similar.map(d => `<li><a href="${dealHash(d.id)}"><span>${escapeHtml(d.title)}</span><b>${money(d.price)}</b><em>−${d.off}%</em><small>${escapeHtml(d.store)}</small></a></li>`).join('')}</ul></section>` : ''}`;
}
