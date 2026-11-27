// How we check: where the prices come from, what each verdict means and how the deal score is worked out.
import { escapeHtml, checkTime } from '../lib/format.js';
import { VERDICTS, VERDICT_ORDER, verdictBadge } from '../lib/verdicts.js';

export function renderMethodView(root, data) {
  root.innerHTML = `<article class="method">
  <h1>How we check</h1>
  <p class="lede">Every deal here was read, product by product, from a published Black Friday deals page that names the store, the sale price and the regular price, and links to the product at the store. Each card shows the time that page was read and which page it was. Nothing is estimated: a deal without both prices was left out.</p>
  <h2>Only deals backed twice</h2>
  <p>The roundups held ${data.screened.read} offers with both prices. We dropped ${data.screened.cutFirst} that were routine sales (under 20% off) or whose store page later showed a higher price, then ${data.screened.roundupOnly} more that had only the roundup behind them. The ${data.deals.length} left each have a second piece of evidence: the store's own page showed the same or a lower price, another store's price for the same product was compared, or the roundup flagged it as the lowest price it has tracked.</p>
  <h2>Sources read</h2>
  <ul class="sources">${data.sources.map(s => `<li><a href="${escapeHtml(s.url)}" target="_blank" rel="noopener">${escapeHtml(s.title)}</a> <small>updated ${checkTime(s.updated)} · ${data.deals.filter(d => data.sources[d.src] === s).length} deals</small></li>`).join('')}</ul>
  <h2>Second check: the store's own page</h2>
  <p>After the roundups were read, we opened the product page itself for every deal at a store whose page states its price in a form a plain request can read (Walmart, Samsung and most brand stores). ${data.screened.pagesRead} product pages gave a readable price; ${data.screened.pagesHigher} showed more than the roundup, so the sale may have ended (some brand stores only show the sale price in the cart) and those deals are not listed. Of the deals listed, ${data.deals.filter(d => d.recheck && d.recheck.status === 'match').length} showed the same price and ${data.deals.filter(d => d.recheck && d.recheck.status === 'lower').length} an even lower one. Amazon, Target, Best Buy and a few others block or localize such reads, so their deals rest on the roundup alone.</p>
  <h2>Is it really a deal?</h2>
  <p>A big percentage can hide a padded regular price, so each deal gets one verdict, with the evidence on its card:</p>
  <dl class="verdict-list">${VERDICT_ORDER.map(v => `<dt>${verdictBadge(v)}</dt><dd>${escapeHtml(VERDICTS[v].meaning)}</dd>`).join('')}</dl>
  <p>When the same product is listed at several stores we compare their regular prices: if one store's regular price is more than 12% above another's, that discount is marked as padded and measured against the lower price instead.</p>
  <h2>The deal score</h2>
  <p>The score starts from the real discount, then adds 22 points for a source-confirmed lowest price and 8 for a strong deal; it takes off 10 for a routine sale, 25 for a padded regular price and 30 for a was-price that looks too high to trust. Being the cheapest of several stores adds 6, and being beaten elsewhere takes off 8. A price the store page confirms adds 5. It is capped between 1 and 100.</p>
  <h2>Before you buy</h2>
  <p>Prices move by the hour on Black Friday weekend. The store's own page is final: open it from the deal's “Go to store” button and check the price in your cart.</p>
</article>`;
}
