// The address bar holds the whole view: "#/deal/<id>", "#/compare", "#/method", "#/watch", "#/shortlist?ids=a,b", or the deal list with its
// filters as a query, e.g. "#/?cat=Kitchen&off=40&sort=score" ("each=1" lists every store's offer, not one per product). Links can be shared and the back button works.

export const DEFAULT_FILTERS = { q: '', cat: '', stores: [], off: 0, verdicts: [], sort: 'score', each: false };

export function parseRoute(hash = location.hash) {
  const raw = hash.replace(/^#/, '') || '/';
  const [path, query = ''] = raw.split('?');
  const params = new URLSearchParams(query);
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 'deal' && parts[1]) return { view: 'deal', id: decodeURIComponent(parts[1]) };
  if (parts[0] === 'compare') return { view: 'compare', filters: { ...DEFAULT_FILTERS, q: params.get('q') || '' } };
  if (parts[0] === 'method') return { view: 'method' };
  if (parts[0] === 'watch') return { view: 'watch' };
  if (parts[0] === 'shortlist') return { view: 'shortlist', ids: (params.get('ids') || '').split(',').filter(Boolean) };
  return {
    view: 'list',
    filters: {
      q: params.get('q') || '',
      cat: params.get('cat') || '',
      stores: params.getAll('store'),
      off: Number(params.get('off')) || 0,
      verdicts: params.getAll('verdict'),
      sort: params.get('sort') || 'score',
      each: params.get('each') === '1',
    },
  };
}

export function listHash(filters) {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.cat) params.set('cat', filters.cat);
  for (const s of filters.stores) params.append('store', s);
  if (filters.off) params.set('off', String(filters.off));
  for (const v of filters.verdicts) params.append('verdict', v);
  if (filters.sort && filters.sort !== 'score') params.set('sort', filters.sort);
  if (filters.each) params.set('each', '1');
  const query = params.toString();
  return '#/' + (query ? '?' + query : '');
}

export function dealHash(id) {
  return '#/deal/' + encodeURIComponent(id);
}
