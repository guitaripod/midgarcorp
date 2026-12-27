import type { Turn } from './almanac';
import type { Ball } from './ball';
import type { Dome } from './dome';
import { held, smooth } from './gl';

/// What else hangs in the reader's sky and moves over it: the Moon as it is tonight, a shooting star now and then, and
/// the names, kept off one another.

const into = (turn: Turn, v: readonly number[]) =>
  [0, 3, 6].map((row) => turn[row] * v[0] + turn[row + 1] * v[1] + turn[row + 2] * v[2]);
const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v: number[]) => v.map((x) => x / Math.hypot(...v));

const aimed = (x: number, y: number, focal: number) => {
  const [a, b] = [x / (2 * focal), y / (2 * focal)];
  const k = 2 / (1 + a * a + b * b);
  return [a * k, b * k, k - 1];
};

/// The Moon in the window: where it stands, which side of it the Sun lights and how its north is turned. `glow` is what
/// its light does to the air around it.
export function moonlit(
  turn: Turn,
  focal: number,
  up: ArrayLike<number>,
  moon: readonly number[],
  sun: readonly number[]
): { ball: Omit<Ball, 'round' | 'fade'>; glow: [number, number, number, number] } | undefined {
  const m = into(turn, moon);
  const high = dot(m, [up[0], up[1], up[2]]);
  if (m[2] < -0.3 || high < -0.03) return undefined;
  const k = (2 * focal) / (1 + m[2]);
  const at: [number, number] = [m[0] * k, m[1] * k];
  const [right, above] = [
    [1e-3, 0],
    [0, 1e-3],
  ].map(([dx, dy]) => {
    const to = aimed(at[0] + dx, at[1] + dy, focal);
    return unit([to[0] - m[0], to[1] - m[1], to[2] - m[2]]);
  });
  const [day, north] = [into(turn, sun), into(turn, [0, 0, 1])];
  const clear = smooth(-0.02, 0.22, high);
  return {
    ball: {
      at,
      sun: [dot(day, right), dot(day, above), -dot(day, m)],
      turned: Math.atan2(-dot(north, right), dot(north, above)),
      light: 0.9 + 2.1 * clear,
    },
    glow: [m[0], m[1], m[2], ((1 - dot(moon, sun)) / 2) ** 2 * clear],
  };
}

const [EVERY, AFTER, LASTS] = [12, 4, 0.8];

/// A shooting star every dozen seconds, now here and now there.
export function shooting(clock: number, ratio: number): Dome['falling'] {
  const n = Math.floor(clock / EVERY);
  const t = (clock - n * EVERY - AFTER) / LASTS;
  if (t <= 0 || t >= 1.3) return undefined;
  const roll = (k: number) => {
    const x = Math.sin(n * 127.1 + k * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const [x, y] = [(roll(1) - 0.5) * ratio * 0.9, 0.1 + roll(2) * 0.36];
  const lean = 0.35 + 0.55 * roll(4);
  const far = 0.24 + 0.22 * roll(5);
  const [dx, dy] = [Math.cos(lean) * far * (x > 0 ? -1 : 1), -Math.sin(lean) * far];
  const [head, tail] = [Math.min(t, 1) ** 0.85, held((t - 0.3) / 1.0)];
  return {
    from: [x + dx * tail, y + dy * tail],
    to: [x + dx * head, y + dy * head],
    bright: 1.5 * Math.sin(Math.PI * held(t / 1.3)) ** 0.7,
  };
}

export interface Name {
  id: string;
  text: string;
  kind: 'figure' | 'planet' | 'star';
  /** Where its middle stands, in CSS pixels from the top left of the picture, and how clearly it is seen. */
  x: number;
  y: number;
  clear: number;
}

const [LETTER, LINE, OFF] = [7.2, 15, 16];

/// Sets each name by what it names, given in `list` as the place of the thing itself, and lets the names give way to
/// one another, the first in the list to none: a name fades as it comes near one that stands before it. A name goes
/// under its star, or over it where something else shines just below.
export function apart(list: Name[]): Name[] {
  const kept: (Name & { wide: number; line: number })[] = [];
  for (const name of list) {
    const wide = (name.text.length * LETTER) / 2 + 5;
    const crowded = kept.some(
      ({ x, y, kind }) =>
        kind !== 'figure' && Math.abs(x - name.x) < 46 && y > name.y && y - name.y < 52
    );
    const line = name.y + (name.kind === 'figure' ? 0 : crowded ? -OFF : OFF);
    let clear = name.clear;
    for (const other of kept) {
      const near = Math.max(
        Math.abs(name.x - other.x) / (wide + other.wide),
        Math.abs(line - other.line) / LINE
      );
      clear *= 1 - other.clear * (1 - smooth(0.98, 1.3, near));
      if (name.kind !== 'figure' || other.kind === 'figure') continue;
      const over = Math.max(
        Math.abs(name.x - other.x) / (wide + 6),
        Math.abs(line - other.y) / LINE
      );
      clear *= 1 - other.clear * (1 - smooth(0.9, 1.2, over));
    }
    if (clear > 0.02) kept.push({ ...name, clear, wide, line });
  }
  return kept.map(({ id, text, kind, x, line, clear }) => ({ id, text, kind, x, y: line, clear }));
}
