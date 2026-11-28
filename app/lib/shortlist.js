// The shortlist: deals a visitor saves while browsing, kept in this browser (localStorage) and shareable as a
// link that carries the deal ids. Every change is announced with a "shortlist" event so the nav count and an
// open shortlist page can redraw.
const KEY = 'dealproof.shortlist';

export function savedIds() {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function keep(ids) {
  try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* private mode: the list lasts this visit */ }
  document.dispatchEvent(new CustomEvent('shortlist', { detail: ids }));
}

// Adds the deal if it is not saved, removes it if it is; answers whether it is saved now.
export function toggleSaved(id) {
  const ids = savedIds();
  const at = ids.indexOf(id);
  if (at === -1) ids.push(id); else ids.splice(at, 1);
  keep(ids);
  return at === -1;
}

export function replaceSaved(ids) {
  keep([...new Set(ids)]);
}

export function shortlistHash(ids) {
  return '#/shortlist' + (ids.length ? '?ids=' + ids.map(encodeURIComponent).join(',') : '');
}

// The save toggle a card or deal page shows; main.js handles every click on [data-save] in one place.
export function saveButton(id, big = false) {
  const on = savedIds().includes(id);
  return `<button type="button" class="save${big ? ' big' : ''}" data-save="${id.replace(/[^a-z0-9-]/gi, '')}" aria-pressed="${on}" title="${on ? 'Remove from' : 'Save to'} your shortlist">${saveLabel(on, big)}</button>`;
}

export function saveLabel(on, big) {
  return `<span aria-hidden="true">${on ? '★' : '☆'}</span>${big ? (on ? ' Saved to shortlist' : ' Save to shortlist') : `<span class="sr">${on ? 'Saved' : 'Save'}</span>`}`;
}
