// Small line drawings, one per category, drawn as inline SVG so the site loads no images.

const PATHS = {
  'TV & streaming': '<rect x="3" y="5" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 17v3"/>',
  'Headphones & audio': '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
  'Phones, tablets & wearables': '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  'Gaming & toys': '<path d="M6 9h12a4 4 0 0 1 3.9 4.8l-.6 3a2.5 2.5 0 0 1-4.3 1.2L15 16H9l-2 2a2.5 2.5 0 0 1-4.3-1.2l-.6-3A4 4 0 0 1 6 9z"/><path d="M7 12v3M5.5 13.5h3"/><circle cx="16" cy="12.5" r=".8"/><circle cx="18" cy="14.5" r=".8"/>',
  'Computers & accessories': '<rect x="5" y="5" width="14" height="10" rx="1.2"/><path d="M2.5 18.5h19l-1.5-3.5H4z"/>',
  'Smart home':'<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M9.5 15a3.5 3.5 0 0 1 5 0M11 17.2a1.4 1.4 0 0 1 2 0"/>',
  'Vacuums & cleaning': '<path d="M14 3v12"/><path d="M8 15h10a2 2 0 0 1 2 2v1H6v-1a2 2 0 0 1 2-2z"/><circle cx="8" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/>',
  Kitchen: '<path d="M4 10h16v3a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6v-3z"/><path d="M2 10h20M9 6c0-1 1-1 1-2M13 6c0-1 1-1 1-2"/>',
  'Tools & outdoor': '<path d="M14.5 5.5a4 4 0 0 0 5 5L11 19a2 2 0 0 1-3-3l8.5-8.5a4 4 0 0 0-2-2z"/>',
  'Beauty & personal care': '<rect x="8" y="9" width="8" height="12" rx="2"/><path d="M10 9V6h4v3M11 3h2v3h-2z"/>',
  'Fitness & wellness': '<path d="M3 12h3M18 12h3M6 8v8M18 8v8M8 9v6M16 9v6M8 12h8"/>',
  'Bedding & home decor': '<path d="M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 15h18M3 18v2M21 18v2"/><rect x="6" y="7" width="5" height="3" rx="1"/>',
  'Clothing & shoes': '<path d="M8 3 4 6l2 4 2-1v12h8V9l2 1 2-4-4-3a4 4 0 0 1-8 0z"/>',
  'Food & pantry': '<path d="M7 3h10l-1 4H8L7 3zM8 7h8v13a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V7z"/><path d="M8 12h8"/>',
};

export function categoryGlyph(category, cls = 'glyph') {
  const body = PATHS[category] || PATHS['Bedding & home decor'];
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
}
