import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crossing, lightOn, STOPS } from '../../src/lib/cosmos/journey';
import { beyond, Chores, comes, rememberStopped, stoppedBefore } from '../../src/lib/page-turns';

const moments = Array.from({ length: 401 }, (_, i) => i / 400);
const pairs = STOPS.flatMap((_, from) =>
  STOPS.map((_, to) => ({ from, to })).filter(({ to }) => to !== from)
);

describe('a turn of the sky', () => {
  it('sets out where one page stands and arrives where the other does, whichever two they are', () => {
    for (const way of pairs) {
      expect(crossing(way, 0)).toBe(way.from);
      expect(crossing(way, 1)).toBe(way.to);
    }
  });

  it('goes the whole way to a page beside it, without a jump', () => {
    for (const way of pairs.filter(({ from, to }) => Math.abs(to - from) === 1)) {
      const went = moments.map((gone) => crossing(way, gone));
      const steps = went.slice(1).map((at, i) => (at - went[i]) * (way.to - way.from));
      expect(Math.min(...steps)).toBeGreaterThan(0);
      expect(Math.max(...steps)).toBeLessThan(0.003);
      expect(moments.every((gone) => lightOn(way, gone) === 1)).toBe(true);
    }
  });

  it('passes none of the pages between on its way to one further off', () => {
    for (const way of pairs.filter(({ from, to }) => Math.abs(to - from) > 1))
      for (const gone of moments) {
        const at = crossing(way, gone);
        expect(Math.min(Math.abs(at - way.from), Math.abs(at - way.to))).toBeLessThanOrEqual(0.5);
      }
  });

  it('is dark for the moment in which one place takes the other’s, and only then', () => {
    const far = { from: 1, to: 6 };
    expect(lightOn(far, 0)).toBe(1);
    expect(lightOn(far, 0.5)).toBe(0);
    expect(lightOn(far, 1)).toBe(1);
    const steps = moments.slice(1).map((gone, i) => lightOn(far, gone) - lightOn(far, moments[i]));
    expect(Math.max(...steps.map(Math.abs))).toBeLessThan(0.03);
  });
});

describe('what the two pages share', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('does what is left a piece at a time, and nothing while a page is on its way', () => {
    let rested = 0;
    const done: string[] = [];
    const chores = new Chores(() => rested);
    chores.take([() => done.push('films'), () => done.push('pictures')]);
    vi.advanceTimersByTime(2000);
    expect(done).toEqual([]);
    rested = 500;
    vi.advanceTimersByTime(90);
    expect(done).toEqual(['films']);
    vi.advanceTimersByTime(90);
    expect(done).toEqual(['films', 'pictures']);
  });

  it('drops what was left for the last page once there is a new one', () => {
    const done: string[] = [];
    const chores = new Chores(() => 1000);
    chores.take([() => done.push('old'), () => done.push('older')]);
    vi.advanceTimersByTime(240);
    chores.take([() => done.push('new')]);
    vi.advanceTimersByTime(2000);
    expect(done).toEqual(['old', 'new']);
  });

  it('brings a still picture up evenly, or in a few steps where the processor draws', () => {
    expect(new Set(moments.map((part) => comes(part, true))).size).toBe(5);
    expect(new Set(moments.map((part) => comes(part, false))).size).toBeGreaterThan(300);
    for (const flat of [true, false]) {
      expect(comes(0, flat)).toBe('0.000');
      expect(comes(1, flat)).toBe('1.000');
    }
  });

  it('hides a page that is a whole one away while it is tied to the window', () => {
    const part = document.createElement('div');
    const wrote: string[] = [];
    const pen = (_: HTMLElement, name: string, value: string) =>
      void wrote.push(`${name} ${value}`);
    for (const by of [0.4, 1]) {
      beyond(by, pen)(part, 'opacity', '0.7');
      beyond(by, pen)(part, 'transform', 'none');
    }
    expect(wrote).toEqual(['opacity 0.7', 'transform none', 'opacity 0', 'transform none']);
  });

  it('remembers who stopped the motion, for each page by itself, where a browser keeps anything', () => {
    vi.stubGlobal('localStorage', undefined);
    rememberStopped('one-page', true);
    expect(stoppedBefore('one-page')).toBe(false);
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (name: string) => kept.get(name) ?? null,
      setItem: (name: string, value: string) => void kept.set(name, value),
    });
    expect(stoppedBefore('one-page')).toBe(false);
    rememberStopped('one-page', true);
    expect(stoppedBefore('one-page')).toBe(true);
    expect(stoppedBefore('another-page')).toBe(false);
    rememberStopped('one-page', false);
    expect(stoppedBefore('one-page')).toBe(false);
  });
});
