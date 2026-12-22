export type SearchKind = 'app' | 'post' | 'tool' | 'page';

export const SEARCH_KINDS: readonly SearchKind[] = ['app', 'post', 'tool', 'page'];

const TOOL_PATHS = new Set(['/imago', '/yoink', '/unrager', '/recview', '/linux', '/blackwall']);

const SMALL_PRINT = /^\/legal(\/|$)|\/(privacy|terms|support)\/?$/;

/** Buckets a pathname into the kind of result the search palette groups and filters by: an app is its own page, and the policies and guides under it are pages. */
export function searchKind(pathname: string, appSlugs: readonly string[]): SearchKind {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path.startsWith('/blog/')) return 'post';
  if (TOOL_PATHS.has(path)) return 'tool';
  if (appSlugs.some((slug) => path === `/${slug}`)) return 'app';
  return 'page';
}

/**
 * How much a page's words count. An app's or a tool's own page comes before the pages that only
 * mention it, and the small print comes last: a short policy repeats its app's words more densely
 * than the page about the app does.
 */
export function searchWeight(pathname: string, kind: SearchKind): number {
  if (SMALL_PRINT.test(pathname)) return 0.2;
  return kind === 'app' || kind === 'tool' ? 2 : 1;
}

/** Trims the site suffix from a document title, and an app's or a tool's tagline, so results show the bare name. */
export function searchTitle(title: string, kind: SearchKind = 'page'): string {
  const separator = kind === 'app' || kind === 'tool' ? /\s+[|—–]\s+|:\s+/ : /\s+[|—–]\s+/;
  const head = title.split(separator)[0]?.trim();
  return head || title.trim();
}

export function isSearchKind(value: unknown): value is SearchKind {
  return typeof value === 'string' && (SEARCH_KINDS as readonly string[]).includes(value);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Pagefind escapes the angle brackets of a page's text and nothing else in it. */
const unescapeBrackets = (text: string): string => text.replace(/&lt;/g, '<').replace(/&gt;/g, '>');

/** Escapes a Pagefind excerpt for innerHTML while keeping only its own `<mark>` highlights. */
export function safeExcerpt(excerpt: string): string {
  return excerpt
    .split(/(<\/?mark>)/)
    .map((part, index) => (index % 2 ? part : escapeHtml(unescapeBrackets(part))))
    .join('');
}

/** A word as its letters and digits, the part of it a reader would call the same word. */
const bareWord = (word: string): string => word.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** The words Pagefind highlighted in an excerpt. */
const highlighted = (excerpt: string): string[] =>
  [...excerpt.matchAll(/<mark>(.*?)<\/mark>/gs)].map((match) => bareWord(match[1]));

/** The part of a page whose excerpt shows the most matches; the earlier of two that show as many. */
export function bestSection<Section extends { excerpt: string }>(
  sections: readonly Section[]
): Section | undefined {
  const counts = sections.map((section) => highlighted(section.excerpt).length);
  return sections[counts.indexOf(Math.max(...counts))];
}

const SHARED_START = 3;

/** Whether two words begin alike for three letters, or for the whole of a shorter one asked for. */
const beginsAlike = (word: string, asked: string): boolean =>
  word.startsWith(asked.slice(0, SHARED_START)) && asked !== '';

/**
 * Whether an excerpt shows what was asked for. Pagefind shortens a word it does not know until
 * something matches, so "kubernetes" finds every page with a lone "k" in it. A highlight counts
 * when it begins like a word of the query or holds one whole, as a path does.
 */
export function showsMatch(query: string, excerpt: string): boolean {
  const asked = query.split(/\s+/).map(bareWord).filter(Boolean);
  const words = highlighted(excerpt);
  return (
    words.length === 0 ||
    words.some((word) => asked.some((term) => word.includes(term) || beginsAlike(word, term)))
  );
}

/** Whether a page is called what was asked for: every word of the query begins a word of its title. */
export function namedIn(query: string, title: string): boolean {
  const words = title.split(/\s+/).map(bareWord);
  const asked = query.split(/\s+/).map(bareWord).filter(Boolean);
  return asked.length > 0 && asked.every((term) => words.some((word) => word.startsWith(term)));
}

/** Moves a list selection by `delta`, wrapping at both ends; -1 means nothing is selected. */
export function moveSelection(current: number, delta: number, length: number): number {
  if (length <= 0) return -1;
  if (current < 0) return delta > 0 ? 0 : length - 1;
  return (current + delta + length) % length;
}
