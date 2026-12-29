import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { day } from '../../src/data/tailscode-day';
import { momentOf, shareAt, Turning, type Round } from '../../src/lib/tailscode-turn';

const round: Round = { from: 12, until: 16.4 };

/// A film that takes a while to find a moment, as a browser's does.
class Film extends EventTarget {
  seeking = false;
  asked: number[] = [];
  private at = round.from;

  get currentTime() {
    return this.at;
  }

  set currentTime(to: number) {
    this.asked.push(to);
    this.at = to;
    this.seeking = true;
  }

  found() {
    this.seeking = false;
    this.dispatchEvent(new Event('seeked'));
  }
}

describe('What a visitor turns by hand', () => {
  let frames: ((now: number) => void)[] = [];
  let film: Film;
  let told: number[];
  let hand: Turning;

  /// Lets every frame that was asked for come, a sixtieth of a second after another, for so long.
  const pass = (seconds: number) => {
    for (let i = 1; i <= seconds * 60; i++) {
      const due = frames;
      frames = [];
      due.forEach((frame) => frame(performance.now() + (i * 1000) / 60));
      film.found();
    }
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['performance'] });
    vi.stubGlobal('requestAnimationFrame', (frame: (now: number) => void) => frames.push(frame));
    vi.stubGlobal('cancelAnimationFrame', () => (frames = []));
    [film, told, frames] = [new Film(), [], []];
    hand = new Turning(film as unknown as HTMLVideoElement, round, (share) => told.push(share));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('finds the moment of every angle and the angle of every moment', () => {
    for (let share = 0; share < 1; share += 0.001) {
      const at = momentOf(share, round);
      expect(at).toBeGreaterThanOrEqual(round.from);
      expect(at).toBeLessThanOrEqual(round.until);
      expect(shareAt(at, round)).toBeCloseTo(share, 9);
    }
    expect(shareAt(0, round)).toBe(0);
    expect(shareAt(99, round)).toBe(1);
  });

  it('goes on round when a hand goes on, either way', () => {
    for (const turns of [-3.25, -0.25, 0.75, 2.75])
      expect(momentOf(turns, round)).toBeCloseTo(momentOf(0.75, round), 9);
  });

  it('follows the finger exactly: once across the screen is half a round, in however many steps', () => {
    for (const steps of [1, 7, 240]) {
      hand.hold(0, 0, round.from);
      for (let i = 1; i <= steps; i++) hand.drag((300 * i) / steps, i * 8, 300);
      expect(hand.share).toBeCloseTo(0.5, 9);
    }
  });

  it('asks the film for one moment at a time, and last of all for the last one', () => {
    hand.hold(0, 0, round.from);
    for (let i = 1; i <= 50; i++) hand.drag(i, i * 8, 300);
    expect(film.asked).toHaveLength(1);
    film.found();
    film.found();
    expect(film.asked).toHaveLength(2);
    expect(film.asked[1]).toBeCloseTo(momentOf(hand.share, round), 9);
  });

  it('stays where a finger rested before it left, and goes on a little after one that did not', () => {
    hand.hold(0, 0, round.from);
    for (let i = 1; i <= 20; i++) hand.drag(i * 3, i * 8, 300);
    const rested = hand.share;
    hand.release(20 * 8 + 200);
    pass(1);
    expect(hand.share).toBeCloseTo(rested, 9);
    hand.hold(0, 1000, film.currentTime);
    for (let i = 1; i <= 20; i++) hand.drag(i * 3, 1000 + i * 8, 300);
    const thrown = hand.share;
    hand.release(1000 + 20 * 8 + 8);
    pass(3);
    expect(hand.share).toBeGreaterThan(thrown + 0.05);
    expect(frames).toHaveLength(0);
  });

  it('takes an arrow key as a twelfth of a round', () => {
    hand.push(1 / 12, round.from);
    pass(3);
    expect(hand.share).toBeCloseTo(1 / 12, 2);
    expect(told.at(-1)).toBe(hand.share);
  });

  it('has a round in the film of every page that is turned', () => {
    const rounds = day.flatMap(({ film }) => film?.turns ?? []);
    expect(rounds.length).toBeGreaterThan(0);
    for (const { from, until, label } of rounds) {
      expect(until - from).toBeGreaterThan(2);
      expect(label).toBeTruthy();
    }
  });
});
