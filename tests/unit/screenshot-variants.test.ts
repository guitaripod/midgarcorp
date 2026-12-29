import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import manifest from '../../src/data/screenshot-variants.json';
import factsData from '../../src/data/landing-facts.json';
import revisions from '../../src/data/picture-revisions.json';
import { landingApps, screenshotUrl, solidTurn, solidUrl } from '../../src/data/landing';
import { iconSrcset } from '../../src/lib/icon-srcset';
import { pictureRevisions } from '../../scripts/generate-picture-revisions.mjs';

const PUBLIC = path.join(process.cwd(), 'public');
const variants = manifest as Record<string, number[]>;
type Shot = { src: string };
const apps = (
  factsData as unknown as {
    apps: { slug: string; iconLocal?: string; screenshots?: Record<string, Shot[] | undefined> }[];
  }
).apps;

const variantSrc = (src: string, width: number) => src.replace(/\.webp$/, `@${width}.webp`);
const onDisk = (src: string) => fs.existsSync(path.join(PUBLIC, src.replace(/^\//, '')));

/// DeviceFrame and AppIcon build their srcset straight from this manifest and
/// cannot stat the filesystem at render time, so an entry with no file behind it
/// ships a 404 to every visitor.
describe('screenshot variant manifest', () => {
  it('only lists widths that were actually written to public/', () => {
    const missing = Object.entries(variants).flatMap(([src, widths]) =>
      widths.map((w) => variantSrc(src, w)).filter((file) => !onDisk(file))
    );
    expect(missing).toEqual([]);
  });

  it('has an original behind every entry', () => {
    expect(Object.keys(variants).filter((src) => !onDisk(src))).toEqual([]);
  });

  it('has a file behind every screenshot a landing page renders', () => {
    const missing = apps.flatMap((a) =>
      Object.values(a.screenshots ?? {})
        .flatMap((bucket) => bucket ?? [])
        .map((shot) => shot.src)
        .filter((src) => !onDisk(src))
    );
    expect(missing).toEqual([]);
  });

  it('has a file behind every landing hero image and each of its variants', () => {
    const landingDir = path.join(process.cwd(), 'src', 'data', 'landing');
    const missing = fs
      .readdirSync(landingDir)
      .filter((name) => name.endsWith('.json'))
      .flatMap((name) => {
        const hero = JSON.parse(fs.readFileSync(path.join(landingDir, name), 'utf8')).heroImage as
          | { src: string }
          | undefined;
        if (!hero) return [];
        return [hero.src, ...(variants[hero.src] ?? []).map((w) => variantSrc(hero.src, w))].filter(
          (file) => !onDisk(file)
        );
      });
    expect(missing).toEqual([]);
  });

  it('covers every app icon, so no landing page ships a 512px icon at 72px', () => {
    const uncovered = apps
      .filter((a) => a.iconLocal && onDisk(a.iconLocal))
      .filter((a) => !(variants[a.iconLocal as string] ?? []).length)
      .map((a) => a.slug);
    expect(uncovered).toEqual([]);
  });
});

/// `_headers` lets caches keep `/screenshots` for a week under names that never change, so a picture
/// replaced in place shows only once its address does. The revisions come from the files' bytes, and
/// the icons, which had none until December 2026, kept showing the old artwork for days.
describe('picture revisions', () => {
  const revised = /^[^?]+\?v=[0-9a-f]{8}$/;
  const landingPage = fs.readFileSync(
    path.join(process.cwd(), 'src', 'pages', '[app].astro'),
    'utf8'
  );

  it('match the files in public/, so run scripts/generate-picture-revisions.mjs after a change', () => {
    expect(revisions).toEqual(pictureRevisions(PUBLIC));
  });

  it('routes every emitted screenshot path through screenshotUrl', () => {
    const raw = [...landingPage.matchAll(/(?<!screenshotUrl\()\babs\((\w+\.)?src\b/g)].map(
      (m) => m[0]
    );
    expect(raw).toEqual([]);
  });

  it('gives a downscaled copy the revision of its original', () => {
    const original = screenshotUrl('/screenshots/solarbeam/mac-1.webp');
    expect(original).toMatch(revised);
    expect(screenshotUrl('/screenshots/solarbeam/mac-1@480.webp').split('?')[1]).toBe(
      original.split('?')[1]
    );
    expect(() => screenshotUrl('/screenshots/solarbeam/nowhere.webp')).toThrow();
  });

  it('stands on every app icon and each of its copies', () => {
    const icons = landingApps.flatMap(({ iconLocal }) => (iconLocal ? [iconLocal] : []));
    expect(icons.length).toBeGreaterThan(10);
    const copies = icons.flatMap((icon) =>
      (iconSrcset(icon) ?? '').split(', ').map((entry) => entry.split(' ')[0])
    );
    expect(copies.length).toBe(icons.length * 3);
    expect([...icons, ...copies].filter((address) => !revised.test(address))).toEqual([]);
    expect(copies.filter((address) => !onDisk(address.split('?')[0]))).toEqual([]);
    expect(iconSrcset('https://is1-ssl.mzstatic.com/icon.webp')).toBeUndefined();
  });
});

/// `tools/icons/build.py site` writes an app's icon and the sheet it turns around with together, and the
/// pages take each from the revisions: an icon without its sheet stands still, without a word.
describe('modelled icons', () => {
  const solid = path.join(PUBLIC, 'solid');
  const originals = (folder: string) =>
    fs
      .readdirSync(folder)
      .filter((name) => /^[^@]+\.webp$/.test(name))
      .map((name) => name.replace('.webp', ''));
  const modelled = originals(solid);

  it('has a sheet to turn with for every app that has an icon', () => {
    const slugs = landingApps.map(({ slug }) => slug).filter((slug) => modelled.includes(slug));
    expect(slugs.length).toBeGreaterThan(10);
    expect(slugs.filter((slug) => !solidTurn(slug))).toEqual([]);
    expect(originals(path.join(solid, 'turn')).filter((slug) => !slugs.includes(slug))).toEqual([]);
  });

  it('has the small copies of every icon', () => {
    const bare = modelled.filter((name) => (variants[`/solid/${name}.webp`] ?? []).length !== 5);
    expect(bare).toEqual([]);
  });

  it('shows the store icon of an app that has none', () => {
    const shown = landingApps.map(({ slug, iconSolid, iconLocal }) =>
      modelled.includes(slug) ? iconSolid === solidUrl(slug) : iconSolid === iconLocal
    );
    expect(shown).not.toContain(false);
  });

  it('has every logo the links page shows', () => {
    const page = ['pages/links.astro', 'components/GamerProfile.astro']
      .map((file) => fs.readFileSync(path.join(process.cwd(), 'src', file), 'utf8'))
      .join('\n');
    const logos = [...page.matchAll(/solidUrl\('(\w+)'\)/g)].map((match) => match[1]);
    expect(logos.length).toBeGreaterThan(8);
    expect(logos.filter((name) => !solidUrl(name))).toEqual([]);
  });
});
