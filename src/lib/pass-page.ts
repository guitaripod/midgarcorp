/// What the page behind a friend's pass or gift knows and says. The giver's name travels after the
/// `#` of the link, which a browser never sends anywhere, so only this page and the app read it.

export type LetterKind = 'pass' | 'gift';

export interface PassWords {
  named: string;
  someone: string;
  open: string;
  /// Only a pass has them: whoever gives a gift gets nothing for it.
  gets?: string;
  friendGets?: string;
  store: string;
  start: string;
  used: string;
  gone: string;
  first: string;
  phone: string;
}

export interface PassLink {
  kind: LetterKind;
  app: string;
  token: string;
  giver: string | null;
}

export type PassState = 'open' | 'used' | 'gone';

export interface PassAnswer {
  app: string;
  /// How long a pass lasts. A gift has none.
  days?: number;
  state: PassState;
}

const LONGEST_NAME = 40;
const TOKEN = /^[\w-]{22}$/;

/// A name as it may stand on the page: one line, not too long, or null when nothing is left of it.
export function cleanName(text: string): string | null {
  const line = text.replace(/[\s\p{Cc}]+/gu, ' ').trim();
  return line ? [...line].slice(0, LONGEST_NAME).join('') : null;
}

function decoded(fragment: string): string {
  try {
    return decodeURIComponent(fragment);
  } catch {
    return '';
  }
}

/// Reads `/pass/<app>/<token>#<giver>` and its `/gift/` twin, or null when the address holds neither.
export function readPassLink(url: Pick<URL, 'pathname' | 'hash'>): PassLink | null {
  const [kind, app, token, ...rest] = url.pathname.split('/').filter(Boolean);
  if (
    (kind !== 'pass' && kind !== 'gift') ||
    !app ||
    !token ||
    rest.length > 0 ||
    !TOKEN.test(token)
  )
    return null;
  return { kind, app, token, giver: cleanName(decoded(url.hash.slice(1))) };
}

/// The address that opens the app itself with the same link.
export function appAddress(scheme: string, link: PassLink): string {
  const giver = link.giver ? `#${encodeURIComponent(link.giver)}` : '';
  return `${scheme}://${link.kind}/${link.token}${giver}`;
}

/// The page of a link that belongs to another app than the address says.
export function pageOf(app: string, link: PassLink): string {
  const giver = link.giver ? `#${encodeURIComponent(link.giver)}` : '';
  return `/${link.kind}/${app}/${link.token}${giver}`;
}

/// The names a browser gives a language that differ from the ones the words are kept under.
function candidates(tag: string): string[] {
  const [language, ...parts] = tag.toLowerCase().split('-');
  if (language === 'zh') {
    const isTraditional = parts.some((part) => ['hant', 'tw', 'hk', 'mo'].includes(part));
    return [isTraditional ? 'zh-Hant' : 'zh-Hans'];
  }
  if (language === 'pt') return [parts.length === 0 || parts.includes('br') ? 'pt-BR' : 'pt-PT'];
  if (language === 'no' || language === 'nn') return ['nb'];
  if (language === 'in') return ['id'];
  return [language];
}

/// The first language the reader asks for that the page has words in, or English.
export function languageFor(preferred: readonly string[], known: readonly string[]): string {
  return preferred.flatMap(candidates).find((language) => known.includes(language)) ?? 'en';
}

/// Puts the values where the app's own catalogue has `%@`, `%1$@` and `%2$@`.
export function fill(text: string, ...values: string[]): string {
  let next = 0;
  return text.replace(/%(?:(\d)\$)?@/g, (_, place?: string) => {
    const index = place ? Number(place) - 1 : next++;
    return values[index] ?? '';
  });
}

export function daysIn(language: string, days: number): string {
  return new Intl.NumberFormat(language, {
    style: 'unit',
    unit: 'day',
    unitDisplay: 'long',
  }).format(days);
}

export function headline(words: PassWords, app: string, giver: string | null): string {
  return giver ? fill(words.named, giver, app) : fill(words.someone, app);
}

export function whatTheGiverGets(words: PassWords, giver: string | null): string {
  return (giver ? words.gets && fill(words.gets, giver) : words.friendGets) ?? '';
}

/// Whether the app can be opened from where the page is read. An iPad calls itself a Mac and
/// gives itself away by its touch screen.
export function isPhoneOrPad(agent: string, touchPoints: number): boolean {
  return /iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && touchPoints > 1);
}

/// Whether this is a Mac, where the Mac app opens a link as the phone does. The screen of an iPad is told apart by `isPhoneOrPad`.
export function isMac(agent: string): boolean {
  return agent.includes('Macintosh');
}

/// What the service said about a pass or a gift, or null when it said nothing the page can use.
export function readAnswer(status: number, body: unknown): PassAnswer | null {
  if (status === 404) return { app: '', state: 'gone' };
  const said = body as Partial<PassAnswer> | null;
  const isWhole =
    status === 200 &&
    typeof said?.app === 'string' &&
    (said.days === undefined || Number.isInteger(said.days)) &&
    ['open', 'used', 'gone'].includes(said.state ?? '');
  return isWhole ? (said as PassAnswer) : null;
}
