// Starts Dealproof: loads the deal data, then draws the view the address names and redraws on every change.
import { parseRoute, listHash } from './lib/route.js';
import { renderListView } from './views/list-view.js';
import { savedIds, toggleSaved, saveLabel } from './lib/shortlist.js';

// The deal list draws first; the other views load the first time someone opens them.
const LATER_VIEWS = {
  deal: () => import('./views/deal-view.js').then(m => m.renderDealView),
  compare: () => import('./views/compare-view.js').then(m => m.renderCompareView),
  method: () => import('./views/method-view.js').then(m => m.renderMethodView),
  watch: () => import('./views/watch-view.js').then(m => m.renderWatchView),
  shortlist: () => import('./views/shortlist-view.js').then(m => m.renderShortlistView),
};

const root = document.getElementById('app');
const searchForm = document.getElementById('search');
const searchBox = document.getElementById('q');
const shortlistCount = document.getElementById('shortlist-count');

function prepare({ deals, sources, screened, wentUp }) {
  const byId = Object.fromEntries(deals.map(d => [d.id, d]));
  const count = key => Object.entries(deals.reduce((m, d) => (m[d[key]] = (m[d[key]] || 0) + 1, m), {}))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name]) => name);
  return { deals, sources, screened, wentUp, byId, categories: count('category'), stores: count('store') };
}

async function render(data) {
  const route = parseRoute();
  document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('here', a.dataset.nav === route.view));
  if (route.view === 'list') renderListView(root, data, route.filters);
  else {
    const draw = await LATER_VIEWS[route.view]();
    if (parseRoute().view !== route.view) return;
    draw(root, data, route.view === 'deal' ? route.id : route.view === 'shortlist' ? route.ids : route.filters);
  }
  if (route.filters && document.activeElement !== searchBox) searchBox.value = route.filters.q;
}

async function start() {
  const data = prepare(await import('./data/deals.js'));
  let lastView = '';
  window.addEventListener('hashchange', () => {
    const view = parseRoute().view;
    render(data);
    if (view !== 'list' || lastView !== 'list') window.scrollTo(0, 0);
    lastView = view;
  });
  let timer;
  searchBox.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const route = parseRoute();
      const base = route.view === 'list' ? route.filters : parseRoute('#/').filters;
      location.hash = route.view === 'compare' ? '#/compare?q=' + encodeURIComponent(searchBox.value) : listHash({ ...base, q: searchBox.value.trim() });
    }, 180);
  });
  searchForm.addEventListener('submit', e => e.preventDefault());
  // Every save toggle on every view, in one place; the nav count and an open shortlist follow the change.
  root.addEventListener('click', e => {
    const button = e.target.closest('[data-save]');
    if (!button) return;
    const on = toggleSaved(button.dataset.save);
    button.setAttribute('aria-pressed', String(on));
    button.title = (on ? 'Remove from' : 'Save to') + ' your shortlist';
    button.innerHTML = saveLabel(on, button.classList.contains('big'));
  });
  const countShortlist = () => { shortlistCount.textContent = savedIds().length || ''; };
  document.addEventListener('shortlist', () => {
    countShortlist();
    const route = parseRoute();
    if (route.view === 'shortlist' && !route.ids.length) render(data);
  });
  countShortlist();
  lastView = parseRoute().view;
  await render(data);
  document.documentElement.dataset.ready = 'true';
}

start().catch(err => {
  root.innerHTML = `<p class="loading">The deals could not be loaded (${String(err.message || err)}).</p>`;
});
