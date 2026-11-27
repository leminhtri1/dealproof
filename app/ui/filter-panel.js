// The filter panel beside the deal list: category, discount, verdict and store, each choice with the number of
// deals it would show given the other filters.
import { escapeHtml } from '../lib/format.js';
import { DISCOUNT_STEPS } from '../lib/filters.js';
import { VERDICTS, VERDICT_ORDER } from '../lib/verdicts.js';
import { storeHue } from './deal-card.js';

function option({ group, value, label, count, checked, type = 'checkbox', swatch = '' }) {
  return `<label class="opt${checked ? ' on' : ''}${count ? '' : ' empty'}">
    <input type="${type}" name="${group}" value="${escapeHtml(value)}"${checked ? ' checked' : ''}>
    ${swatch}<span class="opt-label">${escapeHtml(label)}</span><span class="count">${count}</span></label>`;
}

export function filterPanel(filters, counts, categories, stores) {
  const total = [...counts.cat.values()].reduce((a, b) => a + b, 0);
  const cats = [option({ group: 'cat', value: '', label: 'All categories', count: total, checked: !filters.cat, type: 'radio' })]
    .concat(categories.map(c => option({ group: 'cat', value: c, label: c, count: counts.cat.get(c) || 0, checked: filters.cat === c, type: 'radio' })));
  const offs = [option({ group: 'off', value: '0', label: 'Any discount', count: total, checked: !filters.off, type: 'radio' })]
    .concat(DISCOUNT_STEPS.map(s => option({ group: 'off', value: String(s), label: `${s}% off or more`, count: counts.off[s], checked: filters.off === s, type: 'radio' })));
  const verdicts = VERDICT_ORDER.map(v => option({ group: 'verdict', value: v, label: VERDICTS[v].label, count: counts.verdicts.get(v) || 0, checked: filters.verdicts.includes(v), swatch: `<i class="dot v-${v}"></i>` }));
  const storeOpts = stores.map(s => option({ group: 'store', value: s, label: s, count: counts.stores.get(s) || 0, checked: filters.stores.includes(s), swatch: `<i class="dot" style="--hue:${storeHue(s)}"></i>` }));
  return `<form class="filters" id="filters">
  <div class="filters-head"><h2>Filters</h2><a href="#/" class="reset">Clear all</a><button type="button" class="close-filters" aria-label="Close filters">×</button></div>
  <fieldset><legend>Category</legend>${cats.join('')}</fieldset>
  <fieldset><legend>Discount</legend>${offs.join('')}</fieldset>
  <fieldset><legend>Is it really a deal?</legend>${verdicts.join('')}</fieldset>
  <fieldset class="stores"><legend>Store</legend>${storeOpts.join('')}</fieldset>
</form>`;
}

// Reads the panel back into filters when any choice changes.
export function readFilterPanel(form, current) {
  const data = new FormData(form);
  return {
    ...current,
    cat: data.get('cat') || '',
    off: Number(data.get('off')) || 0,
    verdicts: data.getAll('verdict'),
    stores: data.getAll('store'),
  };
}
