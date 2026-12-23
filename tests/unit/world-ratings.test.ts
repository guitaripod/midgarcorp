/** @vitest-environment node */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  combined,
  isUsable,
  newestOf,
  withWorldRating,
  type WorldRating,
} from '../../src/lib/world-ratings.mjs';
import {
  MAP,
  mapDots,
  ratedCountries,
  ratingSource,
  showsWorld,
  storeSplit,
} from '../../src/lib/rating-words';
import { refresh } from '../../scripts/fetch-ratings.mjs';
import committed from '../../src/data/ratings.json';
import countries from '../../src/data/countries.json';

const FLACCY: WorldRating = {
  count: 6,
  average: 4.5,
  countries: [
    { country: 'US', count: 3 },
    { country: 'FI', count: 1 },
    { country: 'EC', count: 2 },
  ],
  platforms: [
    { platform: 'ios', count: 5 },
    { platform: 'mac', count: 1 },
  ],
};

const copy = (day: string, rating: Partial<WorldRating> = {}) => ({
  generated_at: `2026-12-${day}T00:00:00.000Z`,
  apps: { '42': { ...FLACCY, ...rating } },
});

describe('worldwide ratings', () => {
  it('ships a usable copy that names only countries the map knows', () => {
    expect(isUsable(committed)).toBe(true);
    const codes = Object.values(committed.apps).flatMap((app) =>
      app.countries.map((row) => row.country)
    );
    expect(codes.filter((code) => !(code in countries))).toEqual([]);
  });

  it('refuses a body whose figures cannot be true', () => {
    expect(isUsable(copy('01'))).toBe(true);
    for (const bad of [
      { count: 0 },
      { count: 5 },
      { average: 0 },
      { average: 5.2 },
      { average: Number.NaN },
      { countries: [] },
      { countries: [{ country: 'usa', count: 1 }] },
      { platforms: [{ platform: 'ios', count: 0 }] },
    ])
      expect(isUsable(copy('01', bad)), JSON.stringify(bad)).toBe(false);
    for (const bad of [null, [], '<html>', { ...copy('01'), apps: {} }, { apps: copy('01').apps }])
      expect(isUsable(bad)).toBe(false);
  });

  it('takes the copy read last, whichever address it came from', () => {
    expect(newestOf([copy('02'), null, copy('09'), copy('05')])).toEqual(copy('09'));
    expect(newestOf([copy('02'), copy('09', { count: 0 })])).toEqual(copy('02'));
    expect(newestOf([null, {}])).toBeNull();
  });

  it('puts the world in place of the American storefront unless that counts more', () => {
    const app = { trackId: 42, rating: 3, ratingCount: 2 };
    expect(withWorldRating(app, copy('01'))).toMatchObject({ rating: 4.5, ratingCount: 6 });
    expect(withWorldRating({ ...app, ratingCount: 7 }, copy('01'))).toEqual({
      ...app,
      ratingCount: 7,
    });
    expect(withWorldRating({ ...app, trackId: 1 }, copy('01'))).toEqual({ ...app, trackId: 1 });
  });

  it('weighs every rating the same across apps and counts a country once', () => {
    const one = { ...FLACCY, count: 2, average: 1, countries: [{ country: 'FI', count: 2 }] };
    expect(combined([FLACCY, one])).toEqual({ count: 8, average: 29 / 8, countries: 3 });
    expect(combined([])).toBeNull();
  });
});

describe('what a page says about them', () => {
  it('names each country with its flag, the most ratings first', () => {
    expect(
      ratedCountries(FLACCY).map(({ flag, name, count }) => `${flag} ${name} ${count}`)
    ).toEqual(['🇺🇸 United States 3', '🇪🇨 Ecuador 2', '🇫🇮 Finland 1']);
  });

  it('puts every country on the map, the largest dot first', () => {
    const dots = mapDots(FLACCY);
    expect(dots.map((dot) => dot.code)).toEqual(['US', 'EC', 'FI']);
    for (const dot of dots) {
      expect(dot.x).toBeGreaterThan(0);
      expect(dot.x).toBeLessThan(MAP.width);
      expect(dot.y).toBeGreaterThan(0);
      expect(dot.y).toBeLessThan(MAP.height);
    }
  });

  it('counts in words', () => {
    expect(ratingSource(6, FLACCY)).toBe('6 ratings from 3 countries');
    expect(ratingSource(1, { ...FLACCY, countries: [{ country: 'FI', count: 1 }] })).toBe(
      '1 rating from 1 country'
    );
    expect(ratingSource(2)).toBe('2 ratings');
    expect(storeSplit(FLACCY)).toBe('5 on iPhone and iPad, 1 on Mac');
    expect(storeSplit({ ...FLACCY, platforms: [{ platform: 'ios', count: 6 }] })).toBeNull();
  });

  it('waits for enough ratings from more than one country', () => {
    expect(showsWorld(FLACCY)).toBe(true);
    expect(showsWorld({ ...FLACCY, count: 4 })).toBe(false);
    expect(showsWorld({ ...FLACCY, countries: [{ country: 'US', count: 6 }] })).toBe(false);
    expect(showsWorld(undefined)).toBe(false);
  });
});

describe('fetching them', () => {
  let server: Server;
  let base: string;
  let folder: string;
  let answers: Record<string, { status: number; body: string }[]>;
  const saved = () => JSON.parse(readFileSync(path.join(folder, 'ratings.json'), 'utf8'));
  const fetchInto = () =>
    refresh([`${base}/service`, `${base}/deployed`], path.join(folder, 'ratings.json'), 1);

  beforeAll(async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    folder = mkdtempSync(path.join(tmpdir(), 'ratings-'));
    server = createServer((request, response) => {
      const queue = answers[request.url ?? ''] ?? [];
      const { status, body } = (queue.length > 1 ? queue.shift() : queue[0]) ?? {
        status: 404,
        body: '',
      };
      response.writeHead(status).end(body);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => {
    server.close();
    rmSync(folder, { recursive: true });
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    writeFileSync(path.join(folder, 'ratings.json'), JSON.stringify(copy('05')));
  });

  const ok = (body: unknown) => ({ status: 200, body: JSON.stringify(body) });

  it('asks again after a failure and keeps what the service says', async () => {
    answers = { '/service': [{ status: 503, body: '' }, ok(copy('09'))] };
    await fetchInto();
    expect(saved()).toEqual(copy('09'));
  });

  it('falls back to what the last deploy shows when the service is down', async () => {
    answers = { '/service': [{ status: 500, body: '' }], '/deployed': [ok(copy('08'))] };
    await fetchInto();
    expect(saved()).toEqual(copy('08'));
  });

  it('keeps the committed copy when both are down, broken or older', async () => {
    answers = {
      '/service': [{ status: 200, body: '<!doctype html>' }],
      '/deployed': [ok(copy('02'))],
    };
    await fetchInto();
    expect(saved()).toEqual(copy('05'));
  });
});
