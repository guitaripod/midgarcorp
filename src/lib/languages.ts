/// One language a piece of work is written in, as a card shows it.
export interface LanguageRow {
  label: string;
}

export interface LanguageTally {
  label: string;
  count: number;
  fraction: number;
}

/// How much of the estate each language appears in: an app counts once per language it is written in,
/// whether that language leads its card or is one of the others, so Swift is not split into
/// "the apps that are mostly Swift" and "the apps that also have Swift". Fractions are over all
/// mentions, so a bar of every tally fills exactly.
export function tallyLanguages(mixes: LanguageRow[][]): LanguageTally[] {
  const counts = new Map<string, number>();
  for (const mix of mixes) {
    for (const label of new Set(mix.map((language) => language.label))) {
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
  }
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count, fraction: total ? count / total : 0 }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

/// The tallies a bar and its legend show: the first `limit` languages, then the rest rolled into one
/// row so the bar still fills and the legend stays short.
export function tallyWithRest(tallies: LanguageTally[], limit: number): LanguageTally[] {
  if (tallies.length <= limit) return tallies;
  const rest = tallies.slice(limit);
  return [
    ...tallies.slice(0, limit),
    {
      label: 'more',
      count: rest.length,
      fraction: rest.reduce((sum, tally) => sum + tally.fraction, 0),
    },
  ];
}
