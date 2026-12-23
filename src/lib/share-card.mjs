/// The ratings an app needs before a card shows its star average, the same number its page asks for.
export const MIN_RATINGS = 5;

const NAME_BREAK = /\s*[:—–]\s*/;

/// The line under the app's name: what its store name says before or after the brand, the whole store name when the
/// brand is not in it, or the category when the two are the same.
export function tagline(app) {
  const parts = app.name.split(NAME_BREAK);
  const beside = parts.filter((part) => part !== app.shortName);
  if (beside.length < parts.length) return beside.join(': ') || app.category || '';
  if (!app.name.startsWith(app.shortName)) return app.name;
  return app.name.slice(app.shortName.length).trim() || app.category || '';
}

/// What the card says between the price and the platforms.
export function standing(app, isNew) {
  if (app.openSource) return app.license || 'Open source';
  if (app.status === 'review') return 'Coming soon';
  if (app.ratingCount >= MIN_RATINGS) return `★ ${app.rating.toFixed(1)}`;
  return isNew ? 'New' : '';
}

/// Every way to say less of a sentence and still end where a clause does, longest first and the whole sentence ahead
/// of them. A cut never falls inside brackets, which would leave one open.
export function clauses(text) {
  const cuts = [];
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    if (depth === 0 && /[,:;(]/.test(text[i])) cuts.push(text.slice(0, i).trim());
    if (text[i] === '(') depth++;
    if (text[i] === ')') depth--;
  }
  return [text, ...cuts.reverse()].filter(Boolean);
}
