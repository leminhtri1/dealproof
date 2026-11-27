// Search, filters, sorting and the facet counts the filter panel shows next to each choice.

export const DISCOUNT_STEPS = [20, 40, 60];

export const SORTS = [
  ['score', 'Best deal score'],
  ['off', 'Biggest % off'],
  ['save', 'Most $ saved'],
  ['price', 'Lowest price'],
  ['checked', 'Most recently checked'],
];

// Lower-case words of a deal that a search matches against.
function haystack(deal) {
  if (!deal._text) deal._text = `${deal.title} ${deal.brand} ${deal.store} ${deal.category}`.toLowerCase();
  return deal._text;
}

export function matchesSearch(deal, q) {
  if (!q) return true;
  const text = haystack(deal);
  return q.toLowerCase().split(/\s+/).filter(Boolean).every(word => text.includes(word));
}

// Every filter but the one named in `skip`, so a facet can count what choosing it would show.
function passes(deal, f, skip) {
  if (!matchesSearch(deal, f.q)) return false;
  if (skip !== 'cat' && f.cat && deal.category !== f.cat) return false;
  if (skip !== 'stores' && f.stores.length && !f.stores.includes(deal.store)) return false;
  if (skip !== 'off' && f.off && deal.off < f.off) return false;
  if (skip !== 'verdicts' && f.verdicts.length && !f.verdicts.includes(deal.verdict)) return false;
  return true;
}

const COMPARE = {
  score: (a, b) => b.score - a.score,
  off: (a, b) => b.off - a.off,
  save: (a, b) => (b.was - b.price) - (a.was - a.price),
  price: (a, b) => a.price - b.price,
  checked: (a, b) => b.checked.localeCompare(a.checked),
};

export function applyFilters(deals, f) {
  const order = COMPARE[f.sort] || COMPARE.score;
  return deals.filter(d => passes(d, f)).sort((a, b) => order(a, b) || b.score - a.score || a.title.localeCompare(b.title));
}

function countBy(list, key) {
  const counts = new Map();
  for (const d of list) counts.set(d[key], (counts.get(d[key]) || 0) + 1);
  return counts;
}

export function facetCounts(deals, f) {
  return {
    cat: countBy(deals.filter(d => passes(d, f, 'cat')), 'category'),
    stores: countBy(deals.filter(d => passes(d, f, 'stores')), 'store'),
    verdicts: countBy(deals.filter(d => passes(d, f, 'verdicts')), 'verdict'),
    off: Object.fromEntries(DISCOUNT_STEPS.map(step => [step, deals.filter(d => passes(d, f, 'off') && d.off >= step).length])),
  };
}

// The same product at several stores, cheapest first: what the compare view lists.
export function storeGroups(deals, q) {
  const groups = new Map();
  for (const d of deals) {
    if (!d.group) continue;
    if (!groups.has(d.group)) groups.set(d.group, { title: d.title, category: d.category, offers: [] });
    groups.get(d.group).offers.push(d);
  }
  return [...groups.values()]
    .filter(g => g.offers.length > 1 && (!q || g.offers.some(d => matchesSearch(d, q))))
    .map(g => ({ ...g, offers: g.offers.sort((a, b) => a.price - b.price) }))
    .sort((a, b) => b.offers.length - a.offers.length || spread(b) - spread(a));
}

export function spread(group) {
  const prices = group.offers.map(d => d.price);
  return Math.max(...prices) - Math.min(...prices);
}
