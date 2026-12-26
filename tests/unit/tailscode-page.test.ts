import { describe, it, expect } from 'vitest';
import { burning, seen } from '../../src/lib/tailscode-lake';
import { goesToStore, wornOver } from '../../src/lib/tailscode-shell';
import { talkFor, talks, turnTimes } from '../../src/lib/tailscode-talks';

describe('the chat in the first screen', () => {
  it('knows its own three sentences however they are typed, and no other', () => {
    for (const talk of talks) {
      expect(talkFor(talk.ask)).toBe(talk);
      expect(talkFor(`  ${talk.ask.toUpperCase().replace(/\.$/, '')} `)).toBe(talk);
    }
    expect(talkFor('Water my plants')).toBeUndefined();
    expect(talkFor('')).toBeUndefined();
  });

  it('shows the steps one after another and the reply after the last of them', () => {
    const { steps, reply } = turnTimes(4);
    expect(steps).toHaveLength(4);
    expect([...steps, reply]).toEqual([...steps, reply].sort((a, b) => a - b));
    expect(reply).toBeLessThan(5000);
    expect(turnTimes(0).steps).toEqual([]);
    expect(turnTimes(0).reply).toBeGreaterThan(500);
  });
});

describe('the lake', () => {
  const view = {
    away: 430,
    high: 54,
    frame: [-200, 140, -30, 116] as [number, number, number, number],
  };

  it('draws a lantern smaller and nearer the horizon the further off it stands', () => {
    const near = seen({ at: [-50, 0] }, view);
    const far = seen({ at: [-50, 430] }, view);
    expect(near.x).toBe(-50);
    expect(far.x).toBe(-25);
    expect(far.y).toBeGreaterThan(near.y);
    expect(far.y).toBeLessThan(view.high);
  });

  it('has the ring reach what is near the phone first', () => {
    expect(seen({ at: [10, 0] }, view).delay).toBeLessThan(seen({ at: [-120, 90] }, view).delay);
  });

  it('puts a burning lantern out, lights it as the ring passes and lets it settle', () => {
    expect(burning(0, 1)).toBe(1);
    expect(burning(0.5, 1)).toBe(0);
    expect(burning(1.7, 1)).toBeGreaterThan(1.1);
    expect(burning(12, 1)).toBeCloseTo(1, 2);
  });

  it('keeps a lantern dark until the first ring comes', () => {
    expect(burning(0, 1, false)).toBe(0);
    expect(burning(1.2, 1, false)).toBe(0);
    expect(burning(12, 1, false)).toBeCloseTo(1, 2);
  });
});

describe('Get Tailscode', () => {
  it('goes straight to the store on an iPhone and an iPad, and opens the sheet elsewhere', () => {
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.1';
    expect(goesToStore('Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X)', 5)).toBe(true);
    expect(goesToStore(mac, 5)).toBe(true);
    expect(goesToStore(mac, 0)).toBe(false);
    expect(goesToStore('Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0', 0)).toBe(false);
    expect(goesToStore('Mozilla/5.0 (Linux; Android 16; Pixel 10)', 5)).toBe(false);
  });
});

describe('the header', () => {
  it('wears a bar only once the page has moved, in the colour of what it is over', () => {
    expect(wornOver(false, false)).toBeUndefined();
    expect(wornOver(false, true)).toBe('night');
    expect(wornOver(true, false)).toBe('dawn');
    expect(wornOver(true, true)).toBe('day');
  });
});
