import { direction, look, stands, wanderers, type Turn } from './almanac';

/// The sky over the reader: where they are, as near as their time zone tells, when it is dark there next, and which way
/// to look for the best of it.
export interface Tonight {
  /** The city their time zone is named after, or nothing when it names none. */
  place: string;
  lat: number;
  lon: number;
  when: Date;
  /** Whether it is dark there this very minute. */
  now: boolean;
  az: number;
  alt: number;
}

export type Zones = Record<string, Record<string, [number, number]>>;

const DARK = -13;
const STEP = 10 * 60000;

/// The place a time zone is named after. A zone the table does not know gives a place on its meridian.
export function placed(
  zones: Zones,
  zone: string,
  offset: number
): Pick<Tonight, 'place' | 'lat' | 'lon'> {
  const cut = zone.indexOf('/');
  const at = zones[zone.slice(0, cut)]?.[zone.slice(cut + 1)];
  if (!at) return { place: '', lat: 40, lon: -offset / 4 };
  const last = zone.slice(zone.lastIndexOf('/') + 1).replace(/_/g, ' ');
  return { place: last, lat: at[0], lon: at[1] };
}

const sunAt = (when: Date, lat: number, lon: number) =>
  stands(when, lat, lon, wanderers(when).sun.to).alt;

/// The next moment it is dark over a place, or the darkest of the coming day where it never is.
export function darkness(now: Date, lat: number, lon: number): { when: Date; now: boolean } {
  if (sunAt(now, lat, lon) < DARK) return { when: now, now: true };
  let best = { when: now, alt: 90 };
  for (let i = 1; i <= 144; i++) {
    const when = new Date(Math.ceil(now.getTime() / STEP + i) * STEP);
    const alt = sunAt(when, lat, lon);
    if (alt < DARK) return { when, now: false };
    if (alt < best.alt) best = { when, alt };
  }
  return { when: best.when, now: false };
}

export interface Bright {
  to: [number, number, number];
  shine: number;
}

/// The brightest stars out of `stars.bin`, which begins with them.
export function brightest(bytes: ArrayBuffer, down = 3.3): Bright[] {
  const view = new DataView(bytes);
  const found: Bright[] = [];
  for (let i = 0; i + 6 <= bytes.byteLength; i += 6) {
    const shine = view.getUint8(i + 4) / 28 - 1.5;
    if (shine > down) break;
    const ra = (view.getUint16(i, true) / 65535) * 2 * Math.PI;
    const dec = (view.getUint16(i + 2, true) / 65535 - 0.5) * Math.PI;
    found.push({
      to: [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)],
      shine,
    });
  }
  return found;
}

/// Where a direction among the stars stands in the window, in its own heights from the middle, or nothing behind the eye.
export function shownAt(
  turn: Turn,
  focal: number,
  to: readonly number[]
): [number, number] | undefined {
  const [x, y, z] = [0, 3, 6].map(
    (row) => turn[row] * to[0] + turn[row + 1] * to[1] + turn[row + 2] * to[2]
  );
  if (z < -0.5) return undefined;
  return [(2 * focal * x) / (1 + z), (2 * focal * y) / (1 + z)];
}

/// The figures most people know, by their three letters, and how much each is worth looking at.
export const KNOWN: Record<string, number> = {
  Ori: 3.2,
  UMa: 1.8,
  Sco: 2.4,
  Cru: 2,
  Cyg: 1.6,
  Cas: 1.4,
  Leo: 1.4,
  Tau: 1.3,
  Gem: 1.2,
  Sgr: 1.4,
  Cen: 1,
  Aql: 0.8,
  Lyr: 0.8,
  Peg: 0.8,
  CMa: 1.2,
  Per: 0.8,
};

/// Which way to look so that the best of the sky stands behind the phone, at `pane` in the window.
export function best(
  { lat, lon, when }: Pick<Tonight, 'lat' | 'lon' | 'when'>,
  stars: Bright[],
  figures: { id: string; at: [number, number] }[],
  alt: number,
  focal: number,
  pane: [number, number]
): number {
  const lights = [
    ...[...stars, ...wanderers(when).planets].map(({ to, shine }) => ({
      to,
      worth: 10 ** (-0.2 * Math.max(shine, -0.6)),
    })),
    ...figures
      .filter(({ id }) => KNOWN[id])
      .map(({ id, at }) => ({ to: direction(...at), worth: KNOWN[id] })),
  ].filter(({ to }) => stands(when, lat, lon, to).alt > 8);
  let found = { az: 180, sum: -1 };
  for (let az = 0; az < 360; az += 4) {
    const turn = look(when, lat, lon, az, alt);
    let sum = 0;
    for (const { to, worth } of lights) {
      const at = shownAt(turn, focal, to);
      if (!at) continue;
      const far = Math.hypot(at[0] - pane[0], (at[1] - pane[1]) * 0.7);
      sum += worth * (Math.exp(-((far / 0.22) ** 2)) + 0.12 * Math.exp(-((far / 0.8) ** 2)));
    }
    if (sum > found.sum) found = { az, sum };
  }
  return found.az;
}
