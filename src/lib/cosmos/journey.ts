import type { Ball } from './ball';
import type { Cliffs } from './cliffs';
import type { Earth } from './earth';
import type { Eclipse } from './eclipse';
import type { Field } from './field';
import { held, smooth } from './gl';
import type { Rock } from './rock';
import type { Rocket } from './rocket';
import type { Room } from './room';
import { opened, sunlit, type Saturn } from './saturn';
import type { Webb } from './webb';

/// The way from the reader's own ground to the edge of what can be seen, and home again: what stands where in the
/// window at every point of it. `at` counts pages, so 2.5 is halfway from the third to the fourth.
///
/// Everything here is worked out from where the reader is and how long they have been there, never from what was drawn
/// before, so the way back is the same as the way out and any moment of it can be drawn by itself.

export const STOPS = [
  'sky',
  'launches',
  'eclipses',
  'asteroids',
  'webb',
  'time',
  'tour',
  'archive',
  'home',
] as const;
export type Stop = (typeof STOPS)[number];

export interface Shape {
  /** The window's width in its heights. */
  ratio: number;
  /** Whether it stands upright, as a phone does. */
  tall: boolean;
}

export interface Moment {
  sky: {
    way: number;
    stars: number;
    lines: number;
    air: number;
    veil: number;
    rush: number;
    turned: number;
    rise: number;
    focal: number;
  };
  lens: number;
  land?: { fall: number };
  earth?: Omit<Earth, 'clock' | 'focal'>;
  rocket?: Omit<Rocket, 'from' | 'clock'>;
  eclipse?: Omit<Eclipse, 'clock'>;
  moon?: Ball;
  rocks?: Rock[];
  rings?: { at: [number, number]; round: number; bright: number };
  webb?: Omit<Webb, 'clock'>;
  saturn?: Omit<Saturn, 'clock'>;
  cliffs?: Omit<Cliffs, 'clock'>;
  field?: Field;
  room?: Room;
  light: number;
}

/// A turn from one page straight to another, which the picture goes by itself once it was told of it.
export interface Way {
  from: number;
  to: number;
  /** When it began, in milliseconds since 1970, which the page and the picture's own thread both count by. */
  began: number;
  lasts: number;
  /** How much of it is gone each time that what happens in the picture begins anew, and how many seconds into it. */
  tells: number[];
  told: number;
}

/// Where a turn stands once so much of it is gone. To the next page it goes all the way. To one further off it sets out
/// as if to the next and arrives as if from the last one before it, past none of those between.
export function crossing({ from, to }: Pick<Way, 'from' | 'to'>, gone: number): number {
  const way = Math.sign(to - from);
  return gone < 0.5 ? from + way * gone : to - way * (1 - gone);
}

/// How much of its light the picture has at that moment: none halfway to a page further off, where one place takes the
/// other's.
export function lightOn({ from, to }: Pick<Way, 'from' | 'to'>, gone: number): number {
  if (Math.abs(to - from) < 2) return 1;
  return 1 - smooth(0.26, 0.47, gone) * (1 - smooth(0.53, 0.74, gone));
}

type Keys = readonly (readonly [number, ...number[]])[];

/// A value between keys, each a place on the way and what holds there, moving gently from one to the next.
function along(at: number, keys: Keys): number[] {
  if (at <= keys[0][0]) return keys[0].slice(1);
  for (let i = 1; i < keys.length; i++) {
    const [[from, ...a], [to, ...b]] = [keys[i - 1], keys[i]];
    if (at <= to) {
      const k = smooth(from, to, at);
      return a.map((v, n) => v + (b[n] - v) * k);
    }
  }
  return keys[keys.length - 1].slice(1);
}
const one = (at: number, keys: Keys) => along(at, keys)[0];

/// The same for a size that grows many times over, so that it grows as evenly to the eye as a thing coming closer.
const grown = (at: number, keys: Keys) =>
  Math.exp(
    one(
      at,
      keys.map(([x, v]) => [x, Math.log(v)] as const)
    )
  );

const pair = (at: number, keys: Keys) => along(at, keys) as [number, number];

/// How far the year has run on the page of Saturn, from the last century to the next.
export function yearAt(told: number): number {
  const run = (told * 9) % 300;
  return 1900 + run;
}

/// The rocket's climb on its page: up in nine seconds, its plume left to fade, and again.
export const CLIMB = { wait: 0.7, up: 9, all: 17 };

export function climb(told: number): { now: number; fade: number; power: number } {
  const t = Math.max(told - CLIMB.wait, 0) % CLIMB.all;
  const k = t / CLIMB.up;
  return {
    now: 1.12 * k ** 1.25 * (k < 1 ? 1 : 1),
    fade: 1 - smooth(CLIMB.up * 1.0, CLIMB.up * 1.5, t),
    power: 1 - smooth(0.98, 1.06, k),
  };
}

export function moment(
  at: number,
  told: number,
  clock: number,
  { ratio, tall }: Shape,
  year = yearAt(told)
): Moment {
  const pick = <T>(wide: T, upright: T) => (tall ? upright : wide);
  const x = at;
  const edge = ratio / 2;
  const sun: [number, number, number] = [-0.8, 0.36, 0.48];
  const made: Moment = {
    sky: {
      way: one(x, [
        [0, 1],
        [0.6, 0.95],
        [1.5, 0.8],
        [2, 0.42],
        [2.5, 0.8],
        [6, 0.8],
        [6.4, 0],
      ]),
      stars: one(x, [
        [0, 1],
        [1.6, 1],
        [2, 0.7],
        [2.5, 1],
        [5.5, 1],
        [6.0, 0],
      ]),
      lines: 0,
      air: 1 - smooth(0.25, 0.8, x),
      veil: 0.9 * (1 - smooth(0.04, 0.42, x)),
      rush: [1.55, 2.62, 3.5, 4.5, 5.45].reduce(
        (sum, m) => sum + Math.exp(-(((x - m) / 0.17) ** 2)),
        0
      ),
      turned: 9 * x + 16 * smooth(1, 6, x) * (x - 1),
      rise: one(x, [
        [0, 0],
        [0.55, 24],
        [1, 10],
        [2, 14],
        [6, 30],
      ]),
      focal: pick(0.736, 0.55),
    },
    lens: 1 - smooth(0.02, 0.3, x),
    light: 1,
  };

  if (x < 0.95) made.land = { fall: 1.25 * smooth(0.06, 0.95, x) };

  if (x > 0.3 && x < 3.75) {
    const out = one(x, [
      [0.3, Math.log(0.022)],
      [1, Math.log(0.06)],
      [1.25, Math.log(0.075)],
      [2, Math.log(34)],
      [2.55, Math.log(42)],
      [3, Math.log(pick(13, 17))],
      [3.75, Math.log(60)],
    ]);
    const [nadir, roll] = along(x, [
      [0.3, 128, 0],
      [1, pick(75.5, 76), 0],
      [1.2, 76, -2],
      [2, pick(33, 40), pick(-38, -8)],
      [2.5, 40, -46],
      [3, pick(26, 25), pick(-58, -30)],
      [3.75, 62, -76],
    ]);
    const [slat, slon] = along(x, [
      [1, -23, -172],
      [1.3, -23, -166],
      [2, -12, -20],
      [2.6, 5, -160],
      [3, 12, -128],
    ]);
    made.earth = {
      far: 1 + Math.exp(out),
      lat: one(x, [
        [1, 25.6],
        [3, 14],
      ]),
      lon:
        one(x, [
          [1, -73.5],
          [3, -70],
        ]) +
        clock * 0.02 +
        6 * smooth(1.2, 3, x),
      heading: one(x, [
        [1, pick(301, 304)],
        [3, 350],
      ]),
      nadir,
      roll,
      sun: [slat, slon],
      glow: 1 - smooth(1.3, 1.8, x),
      lamps: 1,
      fade: 1,
    };
  }

  if (x > 0.72 && x < 1.42) {
    const { now, fade, power } = climb(told);
    made.rocket = {
      bend: pick([-0.17, 0.4], [-0.13, 0.36]),
      to: pick([edge + 0.1, 0.5], [edge + 0.1, 0.36]),
      now,
      broad: pick(0.92, 0.6),
      power,
      fade: fade * smooth(0.72, 0.95, x) * (1 - smooth(1.05, 1.4, x)),
    };
  }

  if (x > 1.22 && x < 2.9) {
    const [sx, sy] = pair(x, [
      [1.22, -edge - 0.12, -0.3],
      [1.45, -edge * 0.72, -0.12],
      [2, ...pick([0.1, 0.07], [0, 0.062])] as [number, number, number],
      [2.9, -edge - 0.35, 0.55],
    ]);
    const [mx, my] = pair(x, [
      [1.45, 2.7, 1.2],
      [1.985, 0, 0],
      [2.015, 0, 0],
      [2.6, -2.7, -1.1],
    ]);
    made.eclipse = {
      sun: [sx, sy],
      round: grown(x, [
        [1.22, 0.026],
        [1.5, 0.05],
        [2, pick(0.15, 0.098)],
        [2.9, 0.06],
      ]),
      moon: [mx, my],
      fade: smooth(1.22, 1.34, x) * (1 - smooth(2.7, 2.9, x)),
      ash: 0.03,
    };
  }

  if (x > 2.18 && x < 3.95) {
    const spin = 0.55 + clock * 0.075;
    const [rx, ry] = pair(x, [
      [2.18, edge + 0.5, -0.45],
      [3, ...pick([0.0, -0.05], [0.02, 0.105])] as [number, number, number],
      [3.42, -0.22, -0.15],
      [3.95, -edge - 1.9, -1.35],
    ]);
    const main: Rock = {
      at: [rx, ry],
      round: grown(x, [
        [2.18, 0.1],
        [3, pick(0.255, 0.12)],
        [3.42, 0.52],
        [3.95, 2.1],
      ]),
      lean: 0.62 + 0.25 * (x - 3),
      spin,
      seed: 3,
      fade: 1,
    };
    const near = (away: number, up: number, round: number, seed: number, reach: number): Rock => ({
      at: [
        away * (1 + 1.2 * (x - 3) * reach) -
          (x - 3) * reach * 0.8 +
          0.012 * Math.sin(clock * 0.2 + seed),
        up * (1 + 1.2 * (x - 3) * reach) - (x - 3) * reach * 0.5,
      ],
      round:
        round *
        grown(x, [
          [2.18, 0.5],
          [3, 1],
          [3.95, 3.4],
        ]),
      lean: seed,
      spin: seed + clock * (0.12 + 0.05 * (seed % 3)),
      seed,
      fade: smooth(2.3, 2.7, x) * (1 - smooth(3.6, 3.9, x)),
    });
    made.rocks = [
      near(-0.47 * edge, 0.4, 0.018, 9, 0.5),
      near(0.62 * edge, -0.42, 0.04, 5, 1.1),
      near(-0.18 * edge, -0.41, 0.013, 7, 0.7),
      near(0.3 * edge, 0.41, 0.011, 12, 0.6),
      main,
    ];
  }

  if (x > 3.12 && x < 4.98) {
    made.webb = {
      at: pair(x, [
        [3.12, 0.28, 0.24],
        [4, ...pick([0.115, -0.05], [0.0, 0.035])] as [number, number, number],
        [4.98, -edge - 1.5, -1.15],
      ]),
      wide: grown(x, [
        [3.12, 0.006],
        [4, pick(1.1, 0.66)],
        [4.98, 3.8],
      ]),
      tilt:
        one(x, [
          [3.12, -0.9],
          [4, -0.02],
          [4.98, 0.5],
        ]) +
        0.012 * Math.sin(clock * 0.21),
      gaze: [
        0.42 + 0.1 * (x - 4) + 0.05 * Math.sin(clock * 0.1),
        0.4 + 0.02 * Math.sin(clock * 0.13),
      ],
      light: 0.62,
      fade: smooth(3.12, 3.22, x),
    };
  }

  if (x > 4.08 && x < 5.98) {
    const settle = smooth(4.6, 5.0, x);
    const open = (Math.PI / 180) * (opened(1987) * (1 - settle) + opened(year) * settle);
    made.saturn = {
      at: pair(x, [
        [4.08, 0.42, 0.34],
        [5, ...pick([0.085, -0.045], [0, 0.06])] as [number, number, number],
        [5.98, -edge - 1.6, 1.0],
      ]),
      round: grown(x, [
        [4.08, 0.0016],
        [5, pick(0.17, 0.088)],
        [5.98, 1.25],
      ]),
      open,
      lean: one(x, [
        [4.08, 0.9],
        [5, 0.34],
        [5.98, 0.1],
      ]),
      spin: clock * 0.05,
      sun: sunlit(open),
      fade: smooth(4.08, 4.16, x),
    };
  }

  if (x > 5.34 && x < 6.95) {
    const t = clock * 0.055;
    const still = smooth(5.7, 6, x);
    made.cliffs = {
      eye: [
        one(x, [
          [5.34, 0.1],
          [6, 0],
          [6.95, 0.1],
        ]) +
          0.055 * still * Math.sin(t),
        one(x, [
          [5.34, 0.12],
          [6, pick(0.0, -0.06)],
          [6.35, 0.06],
          [6.95, 0.62],
        ]) +
          0.022 * still * Math.sin(t * 1.4),
        1 -
          grown(x, [
            [5.34, 9],
            [6, 0.9],
            [6.95, 0.62],
          ]) +
          0.045 * still * (1 - Math.cos(t * 0.8)),
      ],
      deep: one(x, [
        [5.34, 0.1],
        [6, 1],
      ]),
      soft: 1 - smooth(5.86, 5.97, x),
      light: 0.86,
      fade: smooth(5.34, 5.54, x) * (1 - smooth(6.56, 6.9, x)),
    };
  }

  if (x > 6.42) {
    made.field = {
      fly: (x - 6.4) * 7 + clock * 0.22,
      drift: [0.02 * Math.sin(clock * 0.09), 0.015 * Math.sin(clock * 0.07)],
      focal: 0.736,
      fade: smooth(6.46, 6.84, x),
    };
  }

  if (x > 7.02) {
    const cover = Math.max(1, (ratio * 9) / 16) * 1.002;
    made.room = {
      at: pair(x, [[7.02, 0, 0], [8, ...pick([0.2, 0.075], [0, 0.1])] as [number, number, number]]),
      tall: grown(x, [
        [7.02, cover],
        [8, pick(0.5, (ratio * 0.93 * 9) / 16)],
      ]),
      light: 1.15,
      night: 1.1,
      fade: 1,
    };
  }

  if (made.earth && x > 2.4 && x < 3.75) {
    made.rings = {
      at: [0, 0],
      round: 1,
      bright: smooth(2.45, 2.95, x) * (1 - smooth(3.15, 3.6, x)),
    };
    made.moon = {
      at: [0, 0],
      round: 0.012,
      sun,
      light: 1.6,
      fade: smooth(2.45, 2.9, x) * (1 - smooth(3.2, 3.7, x)),
    };
  }
  made.light = held(made.light);
  return made;
}
