import { describe, it, expect, vi } from 'vitest';
import { asked, day, told } from '../../src/data/tailscode-day';
import desk from '../../src/data/tailscode-desk.json';
import glow from '../../src/data/tailscode-glow.json';
import { laid, lie, seen } from '../../src/lib/tailscode-desk';
import { along, clock, depth, stops, turned, turnTime } from '../../src/lib/tailscode-hours';
import { keyWay, Push } from '../../src/lib/tailscode-pager';
import { empty, fill, reel } from '../../src/lib/tailscode-reel';
import { goesToStore, wornOver } from '../../src/lib/tailscode-shell';
import { pace, passing, scaleFor, stripFor, upright } from '../../src/lib/tailscode-lake';
import { leadsTo } from '../../src/lib/tailscode-row';
import { cut } from '../../src/lib/tailscode-still';

/// Hands a push one event after another, `every` milliseconds apart, and says which ways it turned. The page
/// it turns takes a second to arrive.
const pushed = (push: Push, sizes: number[], every: number, from = 0) => {
  let arrives = -1;
  return sizes.flatMap((size, i) => {
    const time = from + i * every;
    const way = push.feel(size, time, time < arrives);
    if (way) arrives = time + 1000;
    return way || [];
  });
};

/// What a trackpad sends for one flick: the fingers, then the tail that dies away over a second and a half.
const flick = [4, 14, 38, 62, 80, ...Array.from({ length: 90 }, (_, i) => 78 * 0.95 ** i)];

describe('turning a page', () => {
  it('turns one page for one notch of a wheel, whichever way it goes', () => {
    expect(pushed(new Push(), [120], 0)).toEqual([1]);
    expect(pushed(new Push(), [-120], 0)).toEqual([-1]);
  });

  it('turns one page for one flick on a trackpad, though it goes on sending', () => {
    expect(pushed(new Push(), flick, 16)).toEqual([1]);
  });

  it('turns the next page for the next flick, even before the last has died away', () => {
    const push = new Push();
    expect(pushed(push, flick.slice(0, 80), 16)).toEqual([1]);
    expect(pushed(push, flick, 16, 80 * 16)).toEqual([1]);
  });

  it('turns page after page for a wheel that goes on turning as fast as before', () => {
    const notches = Array.from({ length: 24 }, () => 120);
    expect(pushed(new Push(), notches, 110).length).toBeGreaterThanOrEqual(2);
  });

  it('asks for a new push at the edge of the plain part, however long the last one goes on', () => {
    const push = new Push();
    const ways = Array.from({ length: 24 }, (_, i) => push.feel(-120, i * 110, false, 'edge'));
    expect(ways.filter(Boolean)).toEqual([-1]);
    expect(push.tail).toBe(true);
    expect(push.feel(-120, 24 * 110 + 200, false, 'edge')).toBe(-1);
  });

  it('does not turn for a finger that only rests on the trackpad', () => {
    expect(pushed(new Push(), [1, 0, 2, 1, -1, 1], 16)).toEqual([]);
  });

  it('knows the keys that turn, and leaves them to whatever else holds them', () => {
    const key = (name: string, more = {}) => ({
      key: name,
      shiftKey: false,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      ...more,
    });
    expect(keyWay(key('ArrowDown'), null)).toBe(1);
    expect(keyWay(key('PageUp'), null)).toBe(-1);
    expect(keyWay(key(' '), null)).toBe(1);
    expect(keyWay(key(' ', { shiftKey: true }), null)).toBe(-1);
    expect(keyWay(key('ArrowDown', { metaKey: true }), null)).toBe(0);
    expect(keyWay(key('a'), null)).toBe(0);
    const button = { closest: (what: string) => (what.includes('button') ? {} : null) };
    expect(keyWay(key(' '), button as unknown as Element)).toBe(0);
    expect(keyWay(key('ArrowDown'), button as unknown as Element)).toBe(1);
  });

  it('leaves at once, settles slowly and never goes back on the way', () => {
    const way = Array.from({ length: 101 }, (_, i) => turned(i / 100));
    expect(way[0]).toBe(0);
    expect(way[100]).toBe(1);
    expect(way).toEqual([...way].sort((a, b) => a - b));
    expect(turned(0.06)).toBeGreaterThan(0.07);
    expect(turned(0.5)).toBeGreaterThan(0.9);
    expect(turnTime(1)).toBeLessThan(1000);
    expect(turnTime(9)).toBeLessThan(turnTime(1) * 1.25);
  });
});

describe('the hours of the day', () => {
  it('says how many pages down the window is, and stays on the last one', () => {
    const tops = [0, 900, 1800, 2700];
    expect(depth(0, tops)).toBe(0);
    expect(depth(1350, tops)).toBe(1.5);
    expect(depth(1800, tops)).toBe(2);
    expect(depth(9000, tops)).toBe(3);
  });

  it('goes from the last view of one page to the first of the next', () => {
    const starts = stops(day);
    const night = day.findIndex(({ id }) => id === 'finished');
    const views = day[night].views.length;
    const told = day.map((_, i) => (i === night ? views - 1 : 0));
    expect(starts[night + 1] - starts[night]).toBe(views);
    expect(along(night, starts, told)).toBe(starts[night] + views - 1);
    expect(along(night + 0.5, starts, told)).toBe(starts[night] + views - 0.5);
    expect(along(day.length + 3, starts, told)).toBe(starts.at(-1));
  });

  it('writes the hour as a clock does', () => {
    expect(clock(0)).toBe('12:00 AM');
    expect(clock(12 * 60 + 40)).toBe('12:40 PM');
    expect(clock(22 * 60 + 47)).toBe('10:47 PM');
    expect(clock(24 * 60 + 6 * 60 + 58)).toBe('6:58 AM');
  });
});

describe('a turn of the lake', () => {
  const view = (hour: 'night' | 'dawn' | 'rain', az: number) => ({ hour, az, zoom: 1, rise: 0.6 });
  const pane = { x: 100, y: 10, width: 200, height: 400, shine: 1 };
  const way = {
    line: [view('night', 0), view('dawn', 10), view('rain', 20)],
    from: 0.5,
    to: 2,
    ends: [{ pane }, { pane: { ...pane, x: 500, shine: 0.3 } }] as [object, object],
    began: 0,
    lasts: 900,
  };

  it('begins where the page stood and ends where the other one stands, without a jump between', () => {
    expect(passing(way, 0)).toMatchObject({ from: way.line[0], part: 0.5, pane: { x: 100 } });
    expect(passing(way, 1)).toMatchObject({ to: way.line[2], part: 1, pane: { x: 500 } });
    const seen = Array.from({ length: 101 }, (_, i) => passing(way, i / 100));
    const az = seen.map(({ from, to, part }) => from.az + (to.az - from.az) * part);
    expect(az).toEqual([...az].sort((a, b) => a - b));
    expect(Math.max(...az.slice(1).map((at, i) => at - az[i]))).toBeLessThan(0.2);
  });

  it('puts the light of the phone out while one takes the place of the other', () => {
    expect(passing(way, 0.5).pane?.shine).toBe(0);
    expect(passing(way, 1).pane?.shine).toBeCloseTo(0.3);
  });

  it('keeps pace with any screen as far as the graphics chip can', () => {
    for (const hertz of [60, 75, 120, 144, 165, 240]) {
      const beat = 1000 / hertz;
      expect(pace(beat, 0.5, true)).toBe(1);
      expect(pace(beat, 100, true) * beat).toBeLessThanOrEqual(18);
      expect(pace(beat, 0.5, false) * beat).toBeGreaterThanOrEqual(11);
      expect(pace(beat, 0.5, false) * beat).toBeLessThanOrEqual(1000 / 55);
      expect(pace(beat, 100, false) * beat).toBeLessThanOrEqual(34);
    }
  });
});

describe('a row that is pushed sideways', () => {
  const stands = [0, 300, 840, 1140, 1800];

  it('leads to what does not show yet, and round to the other end from either', () => {
    expect(leadsTo(1, 0, stands, 1000, 1500)).toBe(840);
    expect(leadsTo(1, 840, stands, 1000, 1500)).toBe(1140);
    expect(leadsTo(1, 1500, stands, 1000, 1500)).toBe(0);
    expect(leadsTo(-1, 840, stands, 1000, 1500)).toBe(0);
    expect(leadsTo(-1, 0, stands, 1000, 1500)).toBe(1500);
  });

  it('moves on even where one thing is wider than the row', () => {
    expect(leadsTo(1, 0, [0, 900], 400, 1500)).toBe(340);
    expect(leadsTo(-1, 900, [0, 900], 400, 1500)).toBe(560);
  });
});

describe('the lake', () => {
  it('fills any window with the land there is, from side to side and from top to bottom', () => {
    for (const [width, height] of [
      [1440, 900],
      [3440, 1440],
      [1024, 768],
      [390, 844],
      [820, 1180],
    ]) {
      const degree = scaleFor(width, height, 1);
      expect(width / degree).toBeLessThanOrEqual(upright(width, height) ? 26 : 67);
      expect(height / degree).toBeLessThanOrEqual(upright(width, height) ? 46 : 34);
    }
  });

  it('takes a picture of the land fine enough for the window, and the cut one on a phone', () => {
    expect(stripFor(scaleFor(390 * 3, 844 * 3, 1), true)).toBe('tall');
    expect(stripFor(scaleFor(3840, 2160, 1), false)).toBe('full');
    expect(stripFor(scaleFor(1280, 720, 1), false)).toBe('slim');
  });

  it('gives a page with much sky a taller still, so that none ends inside the window', () => {
    for (const { views, tall } of day) {
      const view = { ...views[views.length - 1], ...tall[views.length - 1] };
      expect(cut(view, 'tall').sky).toBeGreaterThanOrEqual((view.rise * 46) / view.zoom);
    }
    expect(cut({ rise: 0.8, zoom: 1 }, 'wide').height).toBeGreaterThan(
      cut({ rise: 0.6, zoom: 1 }, 'wide').height
    );
  });
});

describe('the films', () => {
  it('throw their own colours on the water, every one of them', () => {
    const films = [
      ...day.flatMap(({ film }) => film ?? []),
      ...asked.map(({ film }) => film),
      ...told,
    ];
    for (const { name } of films) expect(Object.keys(glow.films)).toContain(name);
    for (const [first, count] of Object.values(glow.films))
      expect(first + count).toBeLessThanOrEqual(glow.across * glow.down);
  });

  it('are let go when nobody is near, and come back from where they came', () => {
    const film = document.createElement('video');
    film.preload = 'none';
    film.innerHTML = '<source src="a.mp4"><source src="b.mp4">';
    film.load = vi.fn();
    const one = reel(film);
    empty(one);
    expect(film.children).toHaveLength(2);
    fill(one, 'metadata');
    expect(film.preload).toBe('metadata');
    expect(film.load).not.toHaveBeenCalled();
    empty(one);
    expect(film.children).toHaveLength(0);
    expect(film.load).toHaveBeenCalledTimes(1);
    fill(one, 'auto');
    expect([...film.children].map((source) => source.getAttribute('src'))).toEqual([
      'a.mp4',
      'b.mp4',
    ]);
    fill(one, 'metadata');
    expect(film.preload).toBe('auto');
    expect(film.load).toHaveBeenCalledTimes(2);
  });
});

describe('the desk', () => {
  const windows = [
    [1440, 900],
    [2560, 1440],
    [1194, 834],
    [390, 796],
    [820, 1180],
  ] as const;

  it('covers the window and keeps the words clear of the bar', () => {
    for (const [width, height] of windows) {
      const lies = lie(width, height, upright(width, height), 64, 130);
      expect(lies.width).toBeGreaterThanOrEqual(width - 0.01);
      expect(lies.drop).toBeLessThanOrEqual(0);
      expect(lies.drop + lies.height).toBeGreaterThanOrEqual(height - 0.01);
      expect(lies.words).toBeGreaterThanOrEqual(64);
    }
  });

  it('lays the upright picture so that its display covers the one in the film', () => {
    const [width, height] = [390, 796];
    const lies = lie(width, height, true, 64, 130);
    const film = height * 1.6;
    for (const time of [1.8, 2.2, 2.6]) {
      const { x, y, scale } = laid(time, width, height, lies);
      const [left, top, right] = seen(time);
      const [own, head, end] = desk.tall;
      const from = (width - lies.width) / 2 + x;
      expect(from + own * lies.width * scale).toBeCloseTo(width / 2 + (left - 0.5) * film, 3);
      expect(from + end * lies.width * scale).toBeCloseTo(width / 2 + (right - 0.5) * film, 3);
      expect(lies.drop + y + head * lies.height * scale).toBeCloseTo(top * height, 3);
    }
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
