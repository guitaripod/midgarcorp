export interface WebbVisit {
  visit: string;
  start: string;
  seconds: number;
  instrument: string;
  target: string;
  category: string;
  keywords: string;
}

export interface WebbStatus {
  launchIso: string;
  orbit: string;
  phase: string;
  distanceKm: number;
  mirrorDiameterM: number;
  mirrorSegments: number;
  warmSideC: number;
  coolSideC: number;
  source: string;
}

export interface WebbLiveData {
  fetchedAt?: string;
  schedule?: {
    reportUrl: string;
    sourceUrl: string;
    coversFrom: string;
    coversTo: string;
    observations: WebbVisit[];
  };
  status?: WebbStatus;
}

/// The moment a scheduled visit ends, in epoch milliseconds.
export function visitEnd(visit: WebbVisit): number {
  return Date.parse(visit.start) + visit.seconds * 1000;
}

/// The visits a reader could still be inside of: STScI's report covers a whole week and the
/// site rebuilds daily, so finished visits are dropped and the list is capped.
export function upcomingVisits(data: WebbLiveData, now: number, limit = 8): WebbVisit[] {
  return (data.schedule?.observations ?? []).filter((v) => visitEnd(v) > now).slice(0, limit);
}

/// Catalogues whose names people say as they are written, once the numbers stand apart from them.
const CATALOGUES =
  /^(NGC|IC|HD|HIP|HR|GJ|GL|LHS|LP|LTT|TOI|K2|KEPLER|WASP|HAT-P|HATS|KELT|NGTS|TRAPPIST|QATAR|ABELL|MESSIER|M|ARP|UGC|SN|AT|GRB)[-_ ]*(\d[\w+.]*)/i;
const SAID: Record<string, string> = {
  ABELL: 'Abell',
  ARP: 'Arp',
  AT: 'AT',
  KEPLER: 'Kepler',
  M: 'Messier',
  MESSIER: 'Messier',
  QATAR: 'Qatar',
};

/// Catalogues of what is made of many stars, in which a visit to a star is a visit to one of them.
const CROWDS = ['ABELL', 'ARP', 'IC', 'M', 'MESSIER', 'NGC', 'UGC'];
const BURSTS: Record<string, string> = {
  AT: 'a light that flared up',
  SN: 'a star that blew up',
};

/// What kind of thing a visit looks at, out of the plan's own category.
const KINDS: [RegExp, string][] = [
  [/exoplanet|extrasolar/i, 'a planet of another star'],
  [/clusters? of galaxies/i, 'a cluster of galaxies'],
  [/stellar cluster/i, 'a cluster of stars'],
  [/galax/i, 'a galaxy'],
  [/star|stellar/i, 'a star'],
  [/ism|nebula|interstellar/i, 'a cloud between the stars'],
];

/// The name of a world of our own solar system, "64_Angelina" and "Ganymede" among them, or nothing for a bare number.
const world = (target: string) =>
  /^(\d+[-_ ])?[A-Za-z]{3,}$/.test(target)
    ? target
        .replace(/[-_]/g, ' ')
        .toLowerCase()
        .replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
    : 'a small world of our own solar system';

/// What a visit looks at in words a reader knows, or nothing where the plan names only a proposal's shorthand.
export function sight({ target, category }: WebbVisit): string | undefined {
  if (/solar system/i.test(category)) return world(target);
  const kind = KINDS.find(([says]) => says.test(category))?.[1];
  const [, catalogue = '', number = ''] = CATALOGUES.exec(target) ?? [];
  if (!catalogue) return kind;
  const of = catalogue.toUpperCase();
  if (BURSTS[of]) return `${of} ${number.toLowerCase()}, ${BURSTS[of]}`;
  const name = `${SAID[of] ?? of} ${number}`;
  if (kind === 'a star' && CROWDS.includes(of)) return `a star in ${name}`;
  return kind ? `${name}, ${kind}` : name;
}

/// What Webb looks at right now, in a sentence, or nothing between two visits of the plan. A target whose name is only
/// a proposal's shorthand is told by its kind.
export function watching(visits: WebbVisit[], now: number): string | undefined {
  const visit = visits.find((each) => Date.parse(each.start) <= now && visitEnd(each) > now);
  if (!visit) return undefined;
  if (/calibration/i.test(visit.category)) return 'Right now it is testing its own instruments.';
  const seen = sight(visit);
  return seen && `Right now it is looking at ${seen}.`;
}

/// Whole days since launch, the figure "Where Is Webb" calls days in space.
export function daysInSpace(launchIso: string, now: number): number {
  return Math.floor((now - Date.parse(launchIso)) / 86400000);
}

/// A temperature with its sign, "+50" or "−236": a true minus, which never breaks from its number.
const signedDegrees = (celsius: number): string =>
  `${celsius < 0 ? '\u2212' : '+'}${Math.abs(Math.round(celsius))}`;

/// The sunshield's two sides as one figure that stays on one line, "+50/−236 °C".
export function sunshieldRange(status: Pick<WebbStatus, 'warmSideC' | 'coolSideC'>): string {
  return `${signedDegrees(status.warmSideC)}/${signedDegrees(status.coolSideC)}\u00a0°C`;
}

/// A visit's length as "13h 51m", "4h" or "23m".
export function visitLength(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  return h ? `${h}h ${m ? `${m}m` : ''}`.trim() : `${m}m`;
}

/// A UTC timestamp as "Mon 7 Sep, 05:20", the way the schedule reads.
export function utcStamp(iso: string): string {
  return new Date(iso).toLocaleString('en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}
