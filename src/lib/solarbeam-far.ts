/// The sums behind the count at the foot of Solar Beam's page: how far away the picture is, from the reader's own feet
/// to the first galaxies, said the way each distance is said.

const LIGHT_YEAR = 9.4607304725808e12;
const MILE = 1.609344;
const FOOT = 0.3048;

/// A step, which is as near as anything on the way: a count that begins at nothing begins here.
const STEP = 0.0008;

/// Where a distance in space is told in miles.
const IN_MILES = ['US', 'GB', 'LR', 'MM'];

export function countsInMiles(language: string): boolean {
  try {
    return IN_MILES.includes(new Intl.Locale(language).maximize().region ?? '');
  } catch {
    return false;
  }
}

/// How far away the picture is, in kilometres, `part` of the way from one place to the next. Every step of the way is
/// so many times the last, so it is counted in powers, or the whole way out would be over in the first blink.
export function between(from: number, to: number, part: number): number {
  if (part <= 0) return from;
  if (part >= 1) return to;
  const [a, b] = [Math.max(from, STEP), Math.max(to, STEP)];
  return a * (b / a) ** part;
}

export interface Said {
  count: string;
  unit: string;
}

const LARGE = [
  { from: 1e9, name: 'billion' },
  { from: 1e6, name: 'million' },
];

const whole = (value: number, digits: number) =>
  value.toLocaleString('en-US', { maximumSignificantDigits: digits });

/// A number that needs no large word: whole from ten on, and rounded to its first four figures in the thousands.
const plain = (value: number) =>
  value < 10 ? whole(value, 2) : value < 1000 ? String(Math.round(value)) : whole(value, 4);

/// A number with its large word, "1.5 million". While it `runs` it keeps its two decimals, so that it does not jump
/// from side to side.
function large(value: number, runs: boolean): [string, string] {
  const word = LARGE.find(({ from }) => value >= from);
  if (!word) return [plain(value), ''];
  const held = value / word.from;
  const most = held < 10 ? 2 : held < 100 ? 1 : 0;
  return [
    held.toLocaleString('en-US', {
      minimumFractionDigits: runs ? most : 0,
      maximumFractionDigits: most,
    }),
    `${word.name} `,
  ];
}

/// A distance as it is said: metres in a room, kilometres to the planets, light-years beyond them.
export function said(km: number, { miles = false, runs = false } = {}): Said {
  if (km >= LIGHT_YEAR / 10) {
    const years = km / LIGHT_YEAR;
    if (years < 100) return { count: years.toFixed(1), unit: 'light-years' };
    const [count, word] = large(years, runs);
    return { count, unit: `${word}light-years` };
  }
  const far = miles ? km / MILE : km;
  if (km > 0 && far < 1) {
    const small = miles ? (km * 1000) / FOOT : km * 1000;
    return { count: whole(small, small < 10 ? 1 : 3), unit: miles ? 'feet' : 'm' };
  }
  const [count, word] = large(far, runs);
  return { count, unit: `${word}${miles ? 'miles' : 'km'}` };
}

/// An asteroid on its way past the Earth, as JPL lists it: its name, when it is closest, how far away it is then in
/// kilometres and how fast it goes in kilometres a second.
export interface Pass {
  name: string;
  at: string;
  km: number;
  speed: number;
}

/// The next to pass between two distances, or nothing when none is on the list.
export function nextPass(
  passes: Pass[],
  now: number,
  { from, to }: { from: number; to: number }
): Pass | undefined {
  return passes
    .filter(({ at, km }) => Date.parse(at) > now && km >= from && km <= to)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))[0];
}

/// When something happens, as one would say it: "today", "tomorrow" or the day of the week, in the reader's own time.
export function dayOf(at: number, now: number): string {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const days = Math.ceil((at - midnight.getTime()) / 864e5);
  if (days <= 0) return 'today';
  if (days === 1) return 'tomorrow';
  const day = new Date(at);
  return days < 7
    ? `on ${day.toLocaleDateString('en-US', { weekday: 'long' })}`
    : `on ${day.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`;
}
