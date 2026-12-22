export function cleanAppStoreDescription(description: string): string {
  if (!description) return '';

  const segments = description
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length <= 1) return segments[0] ?? '';

  const prose = segments.filter((segment) => {
    if (/^[•·–—\-*]\s/.test(segment)) return false;
    if (segment.length < 80 && !/[.!?]$/.test(segment)) return false;
    return true;
  });

  return (prose.length ? prose : segments).join(' ');
}

const TRIAL_ASIDE = /\s*\([^()]*\bfree[- ]trial\b[^()]*\)/gi;
/// A sentence that names a free trial; a stop inside a number, as in "$9.99", does not end it.
const TRIAL_SENTENCE =
  /(?:(?<=[.!?] )|^)(?:[^.!?\n]|[.!?](?=\S))*\bfree[- ]trial\b(?:[^.!?\n]|[.!?](?=\S))*[.!?]?(?: |$)/gim;

/// The store's description without its free-trial offers. No subscription here sells with a trial,
/// and a listing can go on naming one until the app's next version replaces the text.
export function withoutTrialOffers(description: string): string {
  return description.replace(TRIAL_ASIDE, '').replace(TRIAL_SENTENCE, '').trim();
}
