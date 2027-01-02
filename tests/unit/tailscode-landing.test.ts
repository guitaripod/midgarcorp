import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import factsData from '../../src/data/landing-facts.json';
import copy from '../../src/data/landing/tailscode.json';
import manifest from '../../src/data/screenshot-variants.json';
import figureFacts from '../../src/data/tailscode-figures.json';
import world from '../../src/data/tailscode-stage.json';
import { after, asked, day, neighbours, shelf, told } from '../../src/data/tailscode-day';
import { tour } from '../../src/data/tailscode-tour';
import { cut, type Shape } from '../../src/lib/tailscode-still';

const ROOT = process.cwd();
const read = (...file: string[]) => fs.readFileSync(path.join(ROOT, ...file), 'utf8');
const onDisk = (rel: string) => fs.existsSync(path.join(ROOT, 'public', rel.replace(/^\//, '')));

const landing = read('src/pages/tailscode/index.astro');
const tourPage = read('src/pages/tailscode/features.astro');
const dayPage = read('src/components/tailscode/DayPage.astro');
const shell = read('src/components/tailscode/Shell.astro');
const said =
  [copy, tour, day, asked, told, shelf].map((words) => JSON.stringify(words)).join('') +
  landing +
  tourPage;

const facts = (
  factsData as unknown as {
    apps: {
      slug: string;
      name: string;
      description: string;
      keywords: string;
      screenshots: Record<string, { src: string }[]>;
    }[];
  }
).apps.find((app) => app.slug === 'tailscode')!;
const figures = figureFacts as Record<string, { day?: boolean; full?: boolean }>;
const variants = manifest as Record<string, number[]>;

const idsOf = (source: string) => [...source.matchAll(/<section\s+id="([^"]+)"/g)].map((m) => m[1]);

describe('Tailscode pages', () => {
  it('name the app the way the store does', () => {
    expect(facts.name).toBe('Tailscode: AI Coding Agents');
    expect(
      facts.description.startsWith(
        'Send a sentence from your phone and your coding agent does the work on your own computer'
      )
    ).toBe(true);
    expect(facts.keywords).toContain('tailscale');
  });

  it("lead with the store's header line and keep the trust claims", () => {
    expect(copy.heroHeadline).toBe('Your coding agents, from your phone.');
    expect(landing).toMatch(/No relay,\s+no\s+sign-in,\s+no\s+tracking/);
    expect(landing).toContain('GPL-3.0');
  });

  it('keep the head tags inside what a result page shows', () => {
    expect(copy.seoTitle.length).toBeLessThanOrEqual(65);
    expect(copy.metaDescription.length).toBeLessThanOrEqual(165);
  });

  it('give a visitor a way to the app at the top, in the header and at the end', () => {
    expect(landing).toMatch(/class="get large" href="#get" data-get/);
    expect(landing).toMatch(/<section id="get"[\s\S]*<GetTailscode/);
    expect(tourPage).toContain('<DayPage');
    expect(dayPage).toMatch(/<section id="get"[\s\S]*<GetTailscode/);
    expect(shell).toMatch(/class="get" href="#get" data-get/);
    expect(shell).toMatch(/<dialog[\s\S]*<GetTailscode/);
    expect(landing).toMatch(/The built-in demo\s+needs\s+none/);
  });

  it('still answer every link to a part the page once had', () => {
    const once = [
      ...['finished', 'transcript', 'models', 'money', 'agents', 'cast', 'setup', 'trust'],
      ...['schedules', 'lockscreen', 'switcher', 'discover', 'peers', 'any-agent', 'studio'],
      ...['masters', 'terminal', 'desks', 'iphone-duo', 'far-reach', 'cloud-nine', 'features'],
      ...['pricing', 'faq', 'ratings'],
    ];
    const pages = day.map(({ id }) => id);
    const now = [...idsOf(landing), ...pages, ...idsOf(tourPage), ...tour.map(({ id }) => id)];
    expect(once.filter((id) => !now.includes(id))).toEqual([]);
    expect(landing).toContain('data-topics={topics}');
  });

  it('give every topic of the tour a name of its own', () => {
    const ids = [...tour.map(({ id }) => id), ...idsOf(tourPage)];
    expect(new Set(ids).size).toBe(ids.length);
    expect(tour.filter(({ short, title, lead }) => !short || !title || !lead)).toEqual([]);
  });

  it('have a file behind every picture of the tour, and show every figure there is', () => {
    const shown = tour.flatMap(({ shots = [] }) => shots.map(({ name }) => name));
    expect(shown.filter((name) => !figures[name]?.day)).toEqual([]);
    expect(
      ['family.webp', 'family@1200.webp'].filter(
        (file) => !onDisk(`screenshots/tailscode/cast/${file}`)
      )
    ).toEqual([]);
    const files = shown.flatMap((name) => [
      `screenshots/tailscode/far-d-${name}.webp`,
      ...(figures[name].full ? [`screenshots/tailscode/full/far-d-${name}.webp`] : []),
    ]);
    const places = ['far-n', 'far-d', 'cn-n', 'cn-d'].map(
      (place) => `/screenshots/tailscode/${place}-desk-terminal.webp`
    );
    const opened = ['far-n', 'far-d'].map(
      (place) => `screenshots/tailscode/full/${place}-desk-terminal.webp`
    );
    expect(places.filter((place) => !variants[place]?.length)).toEqual([]);
    expect([...files, ...places, ...opened].filter((file) => !onDisk(file))).toEqual([]);
    const elsewhere = ['desk-terminal'];
    expect(Object.keys(figures).filter((name) => ![...shown, ...elsewhere].includes(name))).toEqual(
      []
    );
  });

  it('have responsive variants for every shot that is listed in the facts', () => {
    const listed = Object.values(facts.screenshots).flat();
    expect(listed.filter(({ src }) => !variants[src]?.length)).toEqual([]);
  });

  it("caption the store's ten iPhone panels", () => {
    expect(copy.screenshotCaptions.iphone).toHaveLength(10);
    for (const caption of copy.screenshotCaptions.iphone) expect(caption).toContain(' — ');
  });

  it('turn the pages of the day in order, each with an hour for every view it goes through', () => {
    const turned = [...landing.matchAll(/<Chapter hour=\{at\.(\w+)\}/g)].map(([, id]) => id);
    expect(turned).toEqual(day.map(({ id }) => id));
    const hours = day.flatMap(({ at }) => at);
    expect(hours).toEqual([...hours].sort((a, b) => a - b));
    for (const { at, views, tall } of day) {
      expect(at).toHaveLength(views.length);
      expect(tall).toHaveLength(views.length);
    }
  });

  it('have both codecs, the first picture and the last behind every film', () => {
    const films = [
      ...day.flatMap(({ film }) => film ?? []),
      ...asked.map(({ film }) => film),
      ...told,
    ];
    expect(films).toHaveLength(12);
    const files = films.flatMap(({ name }) =>
      ['.av1.mp4', '.mp4', '.webp', '-told.webp'].map((kind) => `films/${name}${kind}`)
    );
    expect(files.filter((file) => !onDisk(`screenshots/tailscode/${file}`))).toEqual([]);
    expect(films.filter(({ says }) => says.length < 60)).toEqual([]);
  });

  it('have a key frame every few frames where a visitor turns something back and forth', () => {
    /// How many frames of a film can be shown without another: what its `stss` box counts.
    const keys = (file: string) => {
      const film = fs.readFileSync(path.join(ROOT, 'public/screenshots/tailscode/films', file));
      return film.readUInt32BE(film.indexOf('stss') + 8);
    };
    const turned = day.flatMap(({ film }) => (film?.turns ? [{ ...film, ...film.turns }] : []));
    expect(turned.map(({ name }) => name)).toEqual(['robot']);
    for (const { name, from, until } of turned)
      for (const kind of ['.av1.mp4', '.mp4'])
        expect(keys(name + kind)).toBeGreaterThan(((until - from) * 60) / 7);
  });

  it('have the land and the sky of every hour the lake is seen at', () => {
    const strips = Object.keys(world.strips);
    const files = [
      ...Object.keys(world.hours).flatMap((hour) =>
        [...strips, 'sky'].map((kind) => `${hour}-${kind}.avif`)
      ),
      ...strips.map((kind) => `shape-${kind}.webp`),
      ...['night-lit.avif', 'dusk-lit.avif', 'bezel.webp'],
    ];
    expect(files.filter((file) => !onDisk(`screenshots/tailscode/stage/${file}`))).toEqual([]);
  });

  it('have a still of every page as large as the page places it', async () => {
    for (const { id, views, tall } of [...day, after]) {
      const last = views.length - 1;
      const seen = { wide: views[last], tall: { ...views[last], ...tall[last] } };
      for (const [shape, view] of Object.entries(seen)) {
        const file = `public/screenshots/tailscode/stage/still/${id}-${shape}.avif`;
        const { width, height } = await sharp(path.join(ROOT, file)).metadata();
        const { width: across, height: high } = cut(view, shape as Shape);
        expect([file, width, height]).toEqual([file, across, high]);
      }
    }
  });

  it('light a cabin for as many machines as the page counts', () => {
    const { views } = day.find(({ id }) => id === 'machines')!;
    expect(views.at(-1)?.lit).toBe(neighbours.length);
  });

  it('send every device on the shelf to its part of the tour', () => {
    const topics = tour.map(({ id }) => id);
    expect(shelf.filter(({ topic }) => !topics.includes(topic))).toEqual([]);
    const pictures = shelf.map(({ picture }) => picture).filter((picture) => picture !== 'duo');
    expect(pictures.filter((picture) => !onDisk(`screenshots/tailscode/${picture}.webp`))).toEqual(
      []
    );
  });

  it('make no privacy claim the App Privacy label contradicts', () => {
    const policy = read('src/pages/tailscode/privacy.astro');
    expect(said + policy).not.toMatch(/collects nothing\.|zero collected|no analytics|no account/i);
    for (const row of ['User ID', 'Device ID', 'Purchase History', 'Product Interaction']) {
      expect(policy).toContain(row);
    }
  });

  it('answer the questions a buyer asks, and the JSON-LD mirrors them', () => {
    const questions = copy.faq.map(({ q }) => q);
    expect(questions).toEqual(
      expect.arrayContaining([
        'Is it free?',
        'What do I need?',
        'Is my code sent anywhere?',
        'Does it work without Tailscale?',
      ])
    );
    expect(landing).toContain('appPageJsonLd(app, { ratingShown: showsRating })');
  });

  it('keep the delegate board the last perk of Pro', () => {
    expect(copy.pricing.premium.items.at(-1)).toMatch(/delegate/i);
  });
});

const built = path.join(ROOT, 'dist/tailscode/index.html');

describe.skipIf(!fs.existsSync(built))('the built Tailscode landing page', () => {
  /// What a visitor can read without opening an answer, a sheet or the footer.
  const words = () =>
    /<main[\s\S]*<\/main>/
      .exec(fs.readFileSync(built, 'utf8'))![0]
      .replace(/<(script|style|template|svg)\b[\s\S]*?<\/\1>/g, ' ')
      .replace(/<\/summary>[\s\S]*?<\/details>/g, ' ')
      .replace(/<[^>]+>/g, ' ')
      .split(/\s+/)
      .filter(Boolean).length;

  it('says it in few words: what is new in the app goes on the tour', () => {
    expect(words()).toBeLessThan(1200);
  });

  it('asks at once for the first page only, and for no film before it has that', () => {
    const page = fs.readFileSync(built, 'utf8');
    const main = /<main[\s\S]*<\/main>/.exec(page)![0];
    const eager = [...main.matchAll(/<img\b[^>]*>/g)]
      .map(([tag]) => tag)
      .filter((tag) => !tag.includes('loading="lazy"'));
    expect(eager.map((tag) => /src="[^"]*\/([\w-]+)\.\w+[?"]/.exec(tag)?.[1])).toEqual([
      'start-wide',
      'race',
      'bezel',
    ]);
    for (const tag of eager) expect(tag).toContain('fetchpriority="high"');
    for (const [tag] of main.matchAll(/<video\b[^>]*>/g)) expect(tag).toContain('preload="none"');
  });
});
