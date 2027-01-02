import type { Track } from '@data/crucible-evening';

/// What the television's picture gives off, third by third, as light and not as colours on a screen.
export type Shine = number[];

/// What a film shines like at any moment of it, read out of base 64 once.
export class Shines {
  private readonly bytes: Uint8Array;

  constructor(private readonly track: Track) {
    this.bytes = Uint8Array.from(atob(track.shines), (one) => one.charCodeAt(0));
  }

  /// The light so many seconds into the film. Every number is the square root of what it stands for.
  at(seconds: number): Shine {
    const last = this.bytes.length / 9 - 1;
    const at = Math.min(Math.max(seconds * this.track.rate, 0), last);
    const from = Math.floor(at);
    const to = Math.min(from + 1, last);
    return Array.from({ length: 9 }, (_, i) => {
      const a = (this.bytes[from * 9 + i] / 255) ** 2;
      const b = (this.bytes[to * 9 + i] / 255) ** 2;
      return a + (b - a) * (at - from);
    });
  }
}

export const mixed = (from: number[], to: number[], part: number): number[] =>
  from.map((one, i) => one + (to[i] - one) * part);

/// Eye Comfort's two lights, as the app lays them over its picture: what is left of red, green and blue on a screen.
export const COMFORT = {
  off: [1, 1, 1],
  evening: [0.95, 0.756, 0.593],
  bedtime: [0.4, 0.16, 0.024],
} as const;

export type Comfort = keyof typeof COMFORT;

/// What is left of a shine under one of them. They are laid over colours, and this is light.
export const dimmed = (shine: Shine, left: readonly number[]): Shine =>
  shine.map((one, i) => one * left[i % 3] ** 2.2);
