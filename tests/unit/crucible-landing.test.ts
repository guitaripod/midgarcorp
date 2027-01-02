import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import copy from '../../src/data/landing/crucible.json';
import { evening, tracks } from '../../src/data/crucible-evening';
import next from '../../src/data/landing-next/crucible.json';
import { shelf as shelfOf, tour as tourOf } from '../../src/data/crucible-tour';
import manifest from '../../src/data/screenshot-variants.json';

const ROOT = process.cwd();
const read = (...file: string[]) => fs.readFileSync(path.join(ROOT, ...file), 'utf8');
const shown = (name: string) => path.join(ROOT, 'public/screenshots/crucible', name);
const onDisk = (name: string) => fs.existsSync(shown(name));
const markup = (source: string) => source.split('<style')[0];

const landing = read('src/pages/crucible/index.astro');
const tourPage = read('src/pages/crucible/features.astro');
const shell = read('src/components/crucible/Shell.astro');
const chapters = evening(false);
const tour = tourOf(true);
const shelf = shelfOf(true);
const words = JSON.stringify([copy, next, tour, shelf, chapters]);
const pages = [landing, tourPage, shell].map(markup).join('');
const variants = manifest as Record<string, number[]>;

const idsOf = (source: string) => [...source.matchAll(/<section\s+id="([^"]+)"/g)].map((m) => m[1]);

describe('Crucible pages', () => {
  it('are the only ones that render their route', () => {
    expect(read('src/pages/[app].astro')).toContain("'crucible'");
  });

  it('keep the head tags inside what a result page shows', () => {
    for (const { seoTitle, metaDescription } of [copy, next.content]) {
      expect(seoTitle.length).toBeLessThanOrEqual(65);
      expect(metaDescription.length).toBeLessThanOrEqual(165);
    }
  });

  it('give a visitor a way to the app at the top, in the header and at the end', () => {
    expect(landing).toMatch(/class="get large" href="#get" data-get/);
    expect(landing).toMatch(/<section id="get"[\s\S]*<GetCrucible/);
    expect(tourPage).toMatch(/<section id="get"[\s\S]*<GetCrucible/);
    expect(shell).toMatch(/class="get" href="#get" data-get/);
    expect(shell).toMatch(/<dialog[\s\S]*<GetCrucible/);
  });

  it('still answer every link to a part the page once had', () => {
    const once = ['server', 'ratings', 'pricing', 'faq', 'source'];
    const now = [...idsOf(landing), ...idsOf(tourPage), ...tour.map(({ id }) => id)];
    expect(once.filter((id) => !now.includes(id))).toEqual([]);
    expect(landing).toContain('followOldLink()');
  });

  it('go through the evening in order, each page of it with its hour', () => {
    const turned = [...landing.matchAll(/chapter=\{at\.(\w+)\}/g)].map(([, id]) => id);
    expect(turned).toEqual(chapters.map(({ id }) => id));
    const hours = chapters.map(({ clock }) => clock);
    expect(hours).toEqual([...hours].sort((a, b) => a - b));
  });

  it('have both codecs, the first picture, a later one and its light behind every film', () => {
    const stands = ['covered'];
    const films = [...chapters.map(({ film }) => film), 'phone'];
    const kinds = ['.av1.mp4', '.mp4', '.webp', '-told.webp'];
    const files = films.flatMap((film) =>
      (stands.includes(film) ? ['.webp'] : kinds).map((kind) => `films/${film}${kind}`)
    );
    expect([...files, 'films/clear.webp'].filter((file) => !onDisk(file))).toEqual([]);
    const lit = [...chapters.map(({ film }) => film), 'clear'];
    expect(lit.filter((film) => !tracks[film]?.shines)).toEqual([]);
  });

  it('have a still of the room for every page, in both shapes', async () => {
    for (const id of [...chapters.map(({ id }) => id), 'end'])
      for (const [shape, size] of [
        ['wide', [2565, 1620]],
        ['tall', [1080, 2275]],
      ]) {
        const file = `stage/still/${id}-${shape}.avif`;
        const { width, height } = await sharp(shown(file)).metadata();
        expect([file, width, height]).toEqual([file, ...size]);
      }
  });

  it('give every topic of the tour a name of its own, and pictures that exist', () => {
    const ids = [...tour.map(({ id }) => id), ...idsOf(tourPage)];
    expect(new Set(ids).size).toBe(ids.length);
    expect(tour.filter(({ short, title, lead }) => !short || !title || !lead)).toEqual([]);
    for (const { name } of tour.flatMap(({ shots = [] }) => shots)) {
      const file = `/screenshots/crucible/web-${name}.webp`;
      expect(onDisk(`web-${name}.webp`), name).toBe(true);
      const cuts = (variants[file] ?? []).map((wide) => `web-${name}@${wide}.webp`);
      expect(cuts.length, name).toBeGreaterThan(0);
      expect(cuts.filter((cut) => !onDisk(cut))).toEqual([]);
    }
  });

  it('tell of Crucible 3 only once the store has it', () => {
    const today = JSON.stringify([copy, tourOf(false), shelfOf(false)]);
    expect(today).not.toMatch(/Jellyfin(?! or Jellyseerr)|Emby|Original Files|Watch Together/);
    expect(words).toMatch(/Watch Together/);
    expect(tour.length).toBe(tourOf(false).length + 3);
    expect(landing).toContain('const three = app.hasNext;');
  });

  it('send everything on the shelf to its part of the tour', () => {
    const topics = tour.map(({ id }) => id);
    expect(shelf.filter(({ topic }) => !topics.includes(topic))).toEqual([]);
  });

  it('keep the trademark, Trakt and Plex Pass lines and the films’ licence', () => {
    const lines = shell.replace(/\s+/g, ' ');
    expect(lines).toContain('not made by, endorsed by or affiliated with Plex, Inc.');
    expect(lines).toContain('Plex is a trademark of Plex, Inc.');
    expect(lines).toContain('uses Trakt but is not endorsed or certified by Trakt');
    expect(lines).toContain('Remote Watch Pass');
    expect(lines).toMatch(/Blender Studio, CC BY 4\.0/);
  });

  it('state what Crucible Pro costs and that its subscriptions renew', () => {
    expect(landing).toContain('c.pricing.footnote');
    for (const { pricing } of [copy, next.content]) {
      const tiers = pricing.tiers.map(({ price }) => price);
      expect(tiers).toEqual(expect.arrayContaining(['$39.99', '$14.99', '$2.99']));
      expect(pricing.footnote).toMatch(/renews automatically/);
    }
  });

  it('speak as the developer, never as a company', () => {
    expect((words + pages).replace(/US dollars/g, '')).not.toMatch(/\b(we|our|us)\b/i);
  });

  it('serve the display face they declare', () => {
    expect(shell).toContain("url('/fonts/archivo-400-800-latin.woff2')");
    expect(fs.existsSync(path.join(ROOT, 'public/fonts/archivo-400-800-latin.woff2'))).toBe(true);
  });

  it('turn the pages only for those who want motion, and have a picture of each without', () => {
    expect(landing).toContain("matchMedia('(prefers-reduced-motion: reduce)')");
    expect(read('src/components/crucible/Take.astro')).toContain(
      '(prefers-reduced-motion: reduce), (scripting: none)'
    );
  });

  it('mark up a rating only beside a visible one', () => {
    expect(landing).toContain('ratingShown: showsRating');
    expect(landing).toMatch(/rated = showsRating/);
  });
});
