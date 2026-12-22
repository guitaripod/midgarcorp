import { SITE } from '../utils/site-url';
import { DAY_MS } from './work';

const HEADLINE_MAX = 110;
const BULLET = /^(?:[•·*–—-]\s*|\d+[.)]\s+)/;
const TERMINATOR =
  /(?<!\b(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|vs|e\.g|i\.e|U\.S|U\.K|[A-Z]))[.!?]["'”’)]*(?=\s+[\p{Lu}\p{N}"“'‘(]|\s*$)/u;

/// A line that only introduces what follows, such as "New:" or "WHAT'S NEW", says nothing
/// about the release itself.
function isHeading(line: string): boolean {
  return /:$/.test(line) || (line === line.toUpperCase() && /[A-Z]/.test(line));
}

/// Cuts a long line at the last word that fits, so a headline never ends mid-word; only a
/// single word longer than the whole limit is cut through.
function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[,;:\s]+$/, '')}…`;
}

/// The first sentence of an App Store "What's New" text: headings, bullet marks and list
/// numbers are skipped, and "3 a.m.", "Last.fm" or "Dr. Who" never end the sentence early.
export function releaseHeadline(notes: string | null | undefined): string | null {
  if (!notes) return null;
  const line = notes
    .split(/\n+/)
    .map((raw) => raw.trim().replace(BULLET, '').trim())
    .find((candidate) => candidate.length > 0 && !isHeading(candidate));
  if (!line) return null;
  const end = line.match(TERMINATOR);
  const sentence = end?.index !== undefined ? line.slice(0, end.index + end[0].length) : line;
  return clip(sentence, HEADLINE_MAX);
}

/// As many whole sentences from the start of a text as fit in `max` characters, or nothing when
/// even the first is longer.
export function leadingSentences(text: string, max: number): string {
  let end = 0;
  for (;;) {
    const next = text.slice(end).match(TERMINATOR);
    const reached = next?.index === undefined ? 0 : end + next.index + next[0].length;
    if (reached === 0 || reached > max) return text.slice(0, end).trim();
    end = reached;
  }
}

const versionParts = (version: string): number[] =>
  version.split('.').map((part) => Number.parseInt(part, 10) || 0);

/// Whether a dotted version is at or past another, comparing each number in turn; a missing
/// version is never past anything.
export function versionAtLeast(version: string | undefined, first: string): boolean {
  if (!version) return false;
  const have = versionParts(version);
  const need = versionParts(first);
  for (let index = 0; index < Math.max(have.length, need.length); index += 1) {
    const difference = (have[index] ?? 0) - (need[index] ?? 0);
    if (difference !== 0) return difference > 0;
  }
  return true;
}

/// "New in 7.0" while the App Store serves 7.0 or one of its fixes, and nothing before or after,
/// so a page never calls a feature new once the app has moved on.
export function newIn(release: string, live: string | undefined): string | null {
  if (!live) return null;
  const [major = 0, minor = 0] = versionParts(live);
  const [releaseMajor = 0, releaseMinor = 0] = versionParts(release);
  return major === releaseMajor && minor === releaseMinor ? `New in ${release}` : null;
}

/// Whether a release landed within the last `days` days of `now`.
export function shippedWithin(iso: string | null | undefined, days: number, now: Date): boolean {
  if (!iso) return false;
  const age = now.getTime() - new Date(iso).getTime();
  return age >= 0 && age <= days * DAY_MS;
}

/// Folds items that share a key into one group at the position of the first, once at least
/// `atLeast` of them share it; every other item stays a group of one. Five apps that all
/// shipped "A maintenance update." the same day read as one line, not five.
export function foldShared<T>(items: T[], keyOf: (item: T) => string | null, atLeast = 3): T[][] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = keyOf(item);
    if (key !== null) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const groups: T[][] = [];
  const open = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    if (key === null || (counts.get(key) ?? 0) < atLeast) {
      groups.push([item]);
      continue;
    }
    const group = open.get(key);
    if (group) {
      group.push(item);
    } else {
      const fresh = [item];
      open.set(key, fresh);
      groups.push(fresh);
    }
  }
  return groups;
}

export type StoreBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; items: string[] };

/// An App Store text, a description or its "What's New", as blocks a page can render: heading
/// lines ("New:", "WHAT'S NEW") lose their colon, bullet or numbered lines gather into one list,
/// and every other line is a paragraph.
export function storeTextBlocks(text: string | null | undefined): StoreBlock[] {
  const blocks: StoreBlock[] = [];
  for (const raw of (text ?? '').split(/\n+/)) {
    const line = raw.trim();
    if (!line) continue;
    if (BULLET.test(line)) {
      const item = line.replace(BULLET, '').trim();
      const last = blocks.at(-1);
      if (last?.kind === 'list') last.items.push(item);
      else blocks.push({ kind: 'list', items: [item] });
    } else if (isHeading(line)) {
      blocks.push({ kind: 'heading', text: line.replace(/:$/, '') });
    } else {
      blocks.push({ kind: 'paragraph', text: line });
    }
  }
  return blocks;
}

export interface TextRun {
  text: string;
  href?: string;
}

const NAMED_ADDRESS = /(?:(\p{Lu}[^:·]*): )?(https?:\/\/\S*[^\s.,;:)])/gu;

/// The address a page links to: one on this site as its own path, with the slash every page here
/// ends in, and any other as it is.
function addressOf(url: string): string {
  if (!url.startsWith(`${SITE}/`)) return url;
  const { pathname, hash } = new URL(url);
  return `${/\/$|\.\w+$/.test(pathname) ? pathname : `${pathname}/`}${hash}`;
}

/// A line of store text cut at its web addresses, which the App Store prints bare. "Privacy
/// Policy: https://…" becomes a link that reads "Privacy Policy"; an address nothing introduces
/// is named by itself, without the scheme.
export function linkedText(line: string): TextRun[] {
  const runs: TextRun[] = [];
  let end = 0;
  for (const match of line.matchAll(NAMED_ADDRESS)) {
    if (match.index > end) runs.push({ text: line.slice(end, match.index) });
    runs.push({
      text: match[1] ?? match[2].replace(/^https?:\/\//, ''),
      href: addressOf(match[2]),
    });
    end = match.index + match[0].length;
  }
  if (end < line.length) runs.push({ text: line.slice(end) });
  return runs;
}
