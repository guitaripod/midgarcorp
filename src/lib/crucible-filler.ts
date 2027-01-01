import guides from '@data/crucible-guides.json';

export type Kind = 'canon' | 'mixed' | 'anime-only' | 'unknown';

export interface Episode {
  n: number;
  title: string;
  aired: string;
  kind: Kind;
}

export interface Show {
  slug: string;
  title: string;
  retold: { from: number; to: number; retells: string[] }[];
  episodes: Episode[];
}

export const shows = guides.shows as Show[];
export const generated = guides.generated;

export const KIND_LABELS: Record<Kind, string> = {
  canon: 'From the manga',
  mixed: 'Partly from the manga',
  'anime-only': 'Anime only',
  unknown: 'Sources disagree',
};

/// Numbers as a reader writes them down: 30-33, 79, 81-83.
export function runs(numbers: number[]): string {
  const joined: [number, number][] = [];
  for (const n of [...numbers].sort((a, b) => a - b)) {
    const last = joined[joined.length - 1];
    if (last && n === last[1] + 1) last[1] = n;
    else joined.push([n, n]);
  }
  return joined.map(([from, to]) => (from === to ? `${from}` : `${from}-${to}`)).join(', ');
}

const isRetold = (show: Show, n: number) =>
  show.retold.some(({ from, to }) => n >= from && n <= to);

/// The anime-only episodes to leave out. One inside a stretch that retells a film belongs to that stretch: it goes only with all of it,
/// for a viewer who has seen the film.
export function toSkip(show: Show): number[] {
  return show.episodes
    .filter((episode) => episode.kind === 'anime-only' && !isRetold(show, episode.n))
    .map((episode) => episode.n);
}

/// How many episodes stay, and how many once the films a show retells have been seen.
export function left(show: Show): { episodes: number; filmsSeen?: number } {
  const skipped = toSkip(show).length;
  const retold = show.episodes.filter((episode) => isRetold(show, episode.n)).length;
  const episodes = show.episodes.length - skipped;
  return retold ? { episodes, filmsSeen: episodes - retold } : { episodes };
}
