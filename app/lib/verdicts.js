// The "is it really a deal?" verdicts: what each means, and the order the filter panel lists them in.
// A deal's verdict and its evidence line come from the deal data (research/build-deals.mjs explains the rules).

export const VERDICTS = {
  lowest: { label: 'Lowest price yet', short: 'Lowest yet', meaning: 'The source that reported it flags this as the lowest price it has tracked.' },
  strong: { label: 'Strong deal', short: 'Strong', meaning: '40% or more off a regular price that other stores agree with.' },
  fair: { label: 'Fair sale', short: 'Fair', meaning: '20–39% off: a real markdown of the size this item sees in most big sales.' },
  routine: { label: 'Routine sale', short: 'Routine', meaning: 'Under 20% off: close to an everyday promotion.' },
  steep: { label: 'Check the was-price', short: 'Was-price?', meaning: '70%+ off a list price the item rarely sells at: judge it by its sale price alone.' },
  padded: { label: 'Padded was-price', short: 'Padded', meaning: 'Another store lists the same item lower, so the real discount is smaller than shown.' },
};

export const VERDICT_ORDER = ['lowest', 'strong', 'fair', 'routine', 'steep', 'padded'];

export function verdictBadge(verdict, size = '') {
  const v = VERDICTS[verdict];
  return `<span class="verdict v-${verdict} ${size}" title="${v.meaning}"><i aria-hidden="true"></i>${size === 'small' ? v.short : v.label}</span>`;
}
