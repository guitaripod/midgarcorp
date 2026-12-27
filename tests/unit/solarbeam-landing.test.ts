import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { launchesFrom } from '../../scripts/fetch-launches.mjs';
import { passesFrom } from '../../scripts/fetch-passes.mjs';
import copy from '../../src/data/landing/solarbeam.json';
import manifest from '../../src/data/screenshot-variants.json';
import figureFacts from '../../src/data/solarbeam-figures.json';
import launches from '../../src/data/solarbeam-launches.json';
import passes from '../../src/data/solarbeam-passes.json';
import { tour } from '../../src/data/solarbeam-tour';
import { PASSES, shelf, way } from '../../src/data/solarbeam-way';
import { between, countsInMiles, dayOf, nextPass, said } from '../../src/lib/solarbeam-far';
import { atLeast, nextUp, type Launch } from '../../src/lib/solarbeam-launches';
import { PLATE, PLATES, STILLS } from '../../src/lib/solarbeam-still';

const ROOT = process.cwd();
const read = (...file: string[]) => fs.readFileSync(path.join(ROOT, ...file), 'utf8');
const shown = (name: string) => path.join(ROOT, 'public/screenshots/solarbeam', name);
const onDisk = (name: string) => fs.existsSync(shown(name));

const landing = read('src/pages/solarbeam/index.astro');
const tourPage = read('src/pages/solarbeam/features.astro');
const shell = read('src/components/solarbeam/Shell.astro');
const words = [copy, tour, way, shelf].map((part) => JSON.stringify(part)).join('');
const all = `${words}${landing.split('<style>')[0]}${tourPage.split('<style>')[0]}`;
const figures = figureFacts as Record<string, { w: number; h: number }>;
const variants = manifest as Record<string, number[]>;

const idsOf = (source: string) => [...source.matchAll(/<section\s+id="([^"]+)"/g)].map((m) => m[1]);

describe('Solar Beam pages', () => {
  it('are the only ones that render their route', () => {
    expect(read('src/pages/[app].astro')).toContain("'solarbeam'");
  });

  it('keep the head tags inside what a result page shows', () => {
    expect(copy.seoTitle.length).toBeLessThanOrEqual(65);
    expect(copy.metaDescription.length).toBeLessThanOrEqual(165);
  });

  it('give a visitor a way to the app at the top, in the header and at the end', () => {
    expect(landing).toMatch(/class="get large" href="#get" data-get/);
    expect(landing).toMatch(/<section id="get"[\s\S]*<GetSolarBeam/);
    expect(tourPage).toMatch(/<section id="get"[\s\S]*<GetSolarBeam/);
    expect(shell).toMatch(/class="get" href="#get" data-get/);
    expect(shell).toMatch(/<dialog[\s\S]*<GetSolarBeam/);
  });

  it('still answer every link to a part the page once had', () => {
    const once = [
      ...['sky-map', 'planetarium', 'gallery', 'where-is-webb', 'asteroids', 'guided-tour'],
      ...['ambient', 'iphone-duo', 'pricing', 'faq', 'ratings'],
    ];
    const old = /const elsewhere[\s\S]*?\n};/.exec(tourPage)?.[0] ?? '';
    const kept = [...old.matchAll(/\['([a-z-]+)'\]/g)].map((m) => m[1]);
    const now = [
      ...[...idsOf(landing), ...idsOf(tourPage), ...kept],
      ...way.map(({ id }) => id),
      ...tour.map(({ id }) => id),
    ];
    expect(once.filter((id) => !now.includes(id))).toEqual([]);
    expect(landing).toContain('data-topics={topics}');
  });

  it('give every topic of the tour a name of its own', () => {
    const ids = [...tour.map(({ id }) => id), ...idsOf(tourPage)];
    expect(new Set(ids).size).toBe(ids.length);
    expect(tour.filter(({ short, title, lead }) => !short || !title || !lead)).toEqual([]);
  });

  it('have a file of the size it is given behind every picture of the tour', async () => {
    const names = [...new Set(tour.flatMap(({ shots = [] }) => shots.map(({ name }) => name)))];
    expect(names.filter((name) => !figures[name])).toEqual([]);
    for (const name of names) {
      const { width, height } = await sharp(shown(`web-${name}.webp`)).metadata();
      expect([name, width, height]).toEqual([name, figures[name].w, figures[name].h]);
      const file = `/screenshots/solarbeam/web-${name}.webp`;
      expect(variants[file]?.length, name).toBeGreaterThan(0);
      const cuts = variants[file].map((wide) => `web-${name}@${wide}.webp`);
      expect(cuts.filter((cut) => !onDisk(cut))).toEqual([]);
    }
  });

  it('go through the way in order, each page of it with its stop', () => {
    const turned = [...landing.matchAll(/<Chapter stop=\{at(?:\.(\w+)|\['([a-z-]+)'\])\}/g)].map(
      ([, plain, quoted]) => plain ?? quoted
    );
    expect(turned).toEqual(way.map(({ id }) => id));
    const out = way.slice(0, -1).map(({ far }) => far);
    expect(out).toEqual([...out].sort((a, b) => a - b));
  });

  it('have both codecs, the first picture and the last behind every film', () => {
    const films = way.flatMap(({ film }) => film ?? []);
    expect(films).toHaveLength(7);
    const files = films.flatMap(({ name }) =>
      ['.av1.mp4', '.mp4', '.webp', '-told.webp'].map((kind) => `films/${name}${kind}`)
    );
    expect(files.filter((file) => !onDisk(file))).toEqual([]);
    expect(films.filter(({ says }) => says.length < 60)).toEqual([]);
  });

  it('have a still of every page and a plate for every topic that stands on one', async () => {
    const stops = [...way.map(({ id }) => id), 'night'];
    const stills = stops.flatMap((id) => ['wide', 'tall'].map((shape) => ({ id, shape })));
    for (const { id, shape } of stills) {
      const file = `stage/still/${id}-${shape}.avif`;
      const { width, height } = await sharp(shown(file)).metadata();
      const { width: across, height: high } = STILLS[shape as keyof typeof STILLS];
      expect([file, width, height]).toEqual([file, across, high]);
    }
    for (const name of Object.keys(PLATES)) {
      const { width, height } = await sharp(shown(`stage/plate/${name}.avif`)).metadata();
      expect([name, width, height]).toEqual([name, PLATE.width, PLATE.height]);
    }
    const stood = tour.flatMap(({ plate }) => plate ?? []);
    expect(stood.filter((plate) => !(plate in PLATES))).toEqual([]);
  });

  it('send every device on the shelf to its part of the tour', () => {
    const topics = tour.map(({ id }) => id);
    expect(shelf.filter(({ topic }) => !topics.includes(topic))).toEqual([]);
    expect(shelf.filter(({ picture }) => !onDisk(`${picture}.webp`))).toEqual([]);
  });

  it('speak as the developer, never as a company', () => {
    const voice = all.replace(/Our Solar System|en-US|US Naval/g, '');
    expect(voice).not.toMatch(/\b(we|our|us)\b/i);
  });

  it('keep the licences, the independence line and the words about its own words', () => {
    const answers = copy.faq.map(({ a }) => a).join(' ');
    expect(answers).toContain('CC BY 4.0');
    expect(copy.trustNote).toContain('not affiliated with or endorsed by NASA, ESA, CSA or STScI');
    expect(shell).toMatch(/not affiliated with\s+or endorsed by/);
    expect(answers).toMatch(/written by a language model/);
    expect(words).toContain('Launch data from The Space Devs’ Launch Library');
  });

  it('claim nothing the app cannot keep', () => {
    expect(all).not.toMatch(/every launch since|since 1957|live tracking|telemetry|official/i);
    expect(all).not.toMatch(/sphere(s)? (from|for) \$/i);
    for (const retired of ['$6.99', '$14.99', '$19.99', '$39.99'])
      expect(all).not.toContain(retired);
    expect(read('src/components/solarbeam/WebbNow.astro')).toContain('commissioning readings');
  });

  it('texture every sphere of the orrery with a file that exists', () => {
    const orrery = read('src/components/solarbeam/Orrery.astro');
    const ids = [...orrery.matchAll(/id: '([a-z]+)'/g)].map((m) => m[1]);
    expect(ids).toHaveLength(10);
    expect(ids.filter((id) => !onDisk(`spheres/${id}.webp`))).toEqual([]);
  });

  it('mark up a rating only beside a visible one', () => {
    expect(landing).toContain('ratingShown: showsRating');
    expect(landing).toMatch(/rated = showsRating/);
  });
});

describe('how far away the picture is', () => {
  it('is said in the unit each distance has', () => {
    expect(said(0.003)).toEqual({ count: '3', unit: 'm' });
    expect(said(408)).toEqual({ count: '408', unit: 'km' });
    expect(said(384400)).toEqual({ count: '384,400', unit: 'km' });
    expect(said(1.5e6)).toEqual({ count: '1.5', unit: 'million km' });
    expect(said(1.4e9)).toEqual({ count: '1.4', unit: 'billion km' });
    expect(said(7600 * 9.4607304725808e12)).toEqual({ count: '7,600', unit: 'light-years' });
    expect(said(13e9 * 9.4607304725808e12)).toEqual({ count: '13', unit: 'billion light-years' });
  });

  it('is in miles and feet where people count in them', () => {
    expect(said(408, { miles: true })).toEqual({ count: '254', unit: 'miles' });
    expect(said(0.003, { miles: true })).toEqual({ count: '10', unit: 'feet' });
    expect(countsInMiles('en-US')).toBe(true);
    expect(countsInMiles('en')).toBe(true);
    expect(countsInMiles('fi-FI')).toBe(false);
  });

  it('runs from one place to the next in powers, and arrives', () => {
    expect(between(408, 384400, 0)).toBe(408);
    expect(between(408, 384400, 1)).toBe(384400);
    const middle = between(100, 10000, 0.5);
    expect(middle).toBeCloseTo(1000, 6);
    expect(between(0, 408, 0.0001)).toBeGreaterThan(0);
  });
});

describe('what the page says of today', () => {
  const now = Date.parse('2026-12-27T10:00:00Z');
  const launch = (title: string, at: string, vehicle = 'Falcon 9'): Launch => ({
    title,
    vehicle,
    at,
    line: '',
    who: 'SpaceX',
    place: 'Vandenberg',
  });

  it('names the next launch and never one that has flown', () => {
    const list = [
      launch('Later', '2027-01-02T17:38:00Z'),
      launch('Flown', '2026-12-26T17:38:00Z'),
      launch('Next', '2026-12-30T12:00:00Z'),
    ];
    expect(nextUp(list, now)).toMatch(/^Next up: Next on Falcon 9, Wednesday at \d/);
    expect(nextUp(list, Date.parse('2027-02-01T00:00:00Z'))).toBeUndefined();
  });

  it('leaves out the name of a rocket that would not fit beside its cargo', () => {
    const long = launch(
      'JSDF SDA',
      '2026-12-30T12:00:00Z',
      'Kii-based Advanced & Instant ROcket System'
    );
    expect(nextUp([long], now)).toMatch(/^Next up: JSDF SDA, Wednesday/);
  });

  it('counts launches down to a number that stays true', () => {
    expect(atLeast(491)).toBe('450');
    expect(atLeast(500)).toBe('500');
    expect(atLeast(1234)).toBe('1,200');
  });

  it('takes the hours that are set out of the feed, and counts what is ahead', () => {
    const item = (over: object) => ({
      kind: 'launch',
      title: 'A',
      time: '2026-12-30T01:20:00Z',
      precision: 'minute',
      who: 'SpaceX',
      country: 'US',
      ...over,
    });
    const { ahead, makers, countries, next } = launchesFrom(
      {
        items: [
          item({ title: 'Second', time: '2027-01-02T17:38:00Z' }),
          item({ title: 'First' }),
          item({ title: 'No hour', precision: 'month', who: 'ISRO', country: 'IN' }),
          item({ title: 'Docking', kind: 'docking', country: undefined }),
          item({ title: 'Flown', time: '2026-12-01T00:00:00Z', who: 'ULA' }),
          item({ title: 'Far', time: '2028-01-02T17:38:00Z' }),
        ],
      },
      now
    );
    expect(next.map(({ title }: { title: string }) => title)).toEqual(['First', 'Second']);
    expect([ahead, makers, countries]).toEqual([5, 2, 2]);
  });

  it('has a list of launches and of passes to read from', () => {
    expect(launches.next.length).toBeGreaterThan(0);
    expect(launches.countries).toBeGreaterThanOrEqual(5);
    expect(passes.length).toBeGreaterThan(0);
  });

  it('names the asteroid that passes next, past the Moon and nearer than Webb', () => {
    const pass = (name: string, at: string, km: number) => ({ name, at, km, speed: 9 });
    const list = [
      pass('too near', '2026-12-27T12:00:00Z', 200000),
      pass('later', '2027-01-03T12:00:00Z', 900000),
      pass('next', '2026-12-28T12:00:00Z', 1000000),
      pass('gone', '2026-12-26T12:00:00Z', 1000000),
    ];
    expect(nextPass(list, now, PASSES)?.name).toBe('next');
    expect(nextPass([], now, PASSES)).toBeUndefined();
  });

  it('reads the list of close approaches as JPL writes it', () => {
    const [pass] = passesFrom({
      fields: ['des', 'cd', 'dist', 'v_rel'],
      data: [['2026 XT4', '2026-Dec-29 12:20', '0.0068', '5.04']],
    });
    expect(pass).toEqual({
      name: '2026 XT4',
      at: '2026-12-29T12:20:00.000Z',
      km: 1017000,
      speed: 5,
    });
  });

  it('says a day as one would', () => {
    const noon = new Date(2026, 11, 27, 12).getTime();
    expect(dayOf(new Date(2026, 11, 27, 23).getTime(), noon)).toBe('today');
    expect(dayOf(new Date(2026, 11, 28, 1).getTime(), noon)).toBe('tomorrow');
    expect(dayOf(new Date(2026, 11, 30, 9).getTime(), noon)).toBe('on Wednesday');
    expect(dayOf(new Date(2027, 0, 19, 9).getTime(), noon)).toBe('on January 19');
  });
});

const built = path.join(ROOT, 'dist/solarbeam/index.html');

describe.skipIf(!fs.existsSync(built))('the built Solar Beam landing page', () => {
  const page = () => fs.readFileSync(built, 'utf8');
  const main = () => /<main[\s\S]*<\/main>/.exec(page())![0];

  it('says it in few words: what is new in the app goes on the tour', () => {
    const count = main()
      .replace(/<(script|style|template|svg)\b[\s\S]*?<\/\1>/g, ' ')
      .replace(/<\/summary>[\s\S]*?<\/details>/g, ' ')
      .replace(/<[^>]+>/g, ' ')
      .split(/\s+/)
      .filter(Boolean).length;
    expect(count).toBeLessThan(1200);
  });

  it('asks at once for the first page only, and for no film before it has that', () => {
    const eager = [...main().matchAll(/<img\b[^>]*>/g)]
      .map(([tag]) => tag)
      .filter((tag) => !tag.includes('loading="lazy"'));
    for (const tag of eager) expect(tag).toContain('fetchpriority="high"');
    expect(eager.length).toBeLessThanOrEqual(3);
    for (const [tag] of main().matchAll(/<video\b[^>]*>/g)) expect(tag).toContain('preload="none"');
  });
});
