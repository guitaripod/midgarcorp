#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.cwd();
const FACTS = path.join(ROOT, 'src', 'data', 'landing-facts.json');
const MANIFEST = path.join(ROOT, 'src', 'data', 'screenshot-variants.json');
const PUBLIC = path.join(ROOT, 'public');
const WIDTHS = [480, 960];
const ICON_WIDTHS = [72, 144, 216];
const SOLID_WIDTHS = [72, 144, 216, 336, 480];

const only = new Set(process.argv.slice(2));

const counters = { made: 0, skipped: 0 };

/// Emits `<name>@<width>.webp` beside `publicSrc` for every requested width the
/// source is actually larger than, and returns the widths that now exist — the
/// srcset may only cite files that were written, or the browser 404s.
async function writeVariants(publicSrc, sourceWidth, widths, slug) {
  const src = path.join(PUBLIC, publicSrc.replace(/^\//, ''));
  if (!fs.existsSync(src)) return [];
  const made = [];
  for (const width of widths) {
    if (sourceWidth <= width) continue;
    const out = src.replace(/\.webp$/, `@${width}.webp`);
    if (fs.existsSync(out)) {
      counters.skipped++;
    } else if (!only.size || only.has(slug)) {
      await sharp(src).resize({ width }).webp({ quality: 82 }).toFile(out);
      counters.made++;
    } else {
      continue;
    }
    made.push(width);
  }
  return made;
}

/// The other screenshots in an app's folder, such as the figures a bespoke page like
/// /tailscode places itself: every top-level webp that is not an icon, a variant or a shot
/// the manifest already covers.
async function pageFigures(slug, manifest) {
  const dir = path.join(PUBLIC, 'screenshots', slug);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.webp') && !name.includes('@') && !name.startsWith('icon'))
    .map((name) => `/screenshots/${slug}/${name}`)
    .filter((src) => !manifest[src]);
}

/// Store screenshots are archived at capture resolution (1320–3840px wide) and
/// icons at 512px, but the page frames them into a few hundred — or, for icons,
/// 24–72 — CSS pixels; these variants are what the srcsets pick from. The icons in
/// `public/solid` are modelled by `tools/icons` and shown up to 160 CSS pixels wide.
async function main() {
  const facts = JSON.parse(fs.readFileSync(FACTS, 'utf8'));
  const manifest = {};

  for (const app of facts.apps) {
    for (const shots of Object.values(app.screenshots ?? {})) {
      for (const shot of shots) {
        if (!shot.src.endsWith('.webp')) continue;
        const widths = await writeVariants(shot.src, shot.w, WIDTHS, app.slug);
        if (widths.length) manifest[shot.src] = widths;
      }
    }
  }

  const landingDir = path.join(ROOT, 'src', 'data', 'landing');
  for (const file of fs.readdirSync(landingDir).filter((name) => name.endsWith('.json'))) {
    const slug = file.replace(/\.json$/, '');
    const copy = JSON.parse(fs.readFileSync(path.join(landingDir, file), 'utf8'));
    for (const { src } of [copy.heroImage, ...(copy.lifestyle ?? [])].filter(Boolean)) {
      if (!src.endsWith('.webp')) continue;
      const { width } = await sharp(path.join(PUBLIC, src.replace(/^\//, ''))).metadata();
      const widths = await writeVariants(src, width ?? 0, WIDTHS, slug);
      if (widths.length) manifest[src] = widths;
    }
  }

  for (const app of facts.apps) {
    for (const src of await pageFigures(app.slug, manifest)) {
      const { width } = await sharp(path.join(PUBLIC, src.replace(/^\//, ''))).metadata();
      const widths = await writeVariants(src, width ?? 0, WIDTHS, app.slug);
      if (widths.length) manifest[src] = widths;
    }
  }

  for (const app of facts.apps) {
    const icon = app.iconLocal;
    if (!icon || !icon.endsWith('.webp')) continue;
    const file = path.join(PUBLIC, icon.replace(/^\//, ''));
    if (!fs.existsSync(file)) continue;
    const { width } = await sharp(file).metadata();
    const widths = await writeVariants(icon, width ?? 0, ICON_WIDTHS, app.slug);
    if (widths.length) manifest[icon] = widths;
  }

  const solidDir = path.join(PUBLIC, 'solid');
  for (const file of fs.readdirSync(solidDir).filter((name) => /^[^@]+\.webp$/.test(name))) {
    const src = `/solid/${file}`;
    const { width } = await sharp(path.join(solidDir, file)).metadata();
    const widths = await writeVariants(src, width ?? 0, SOLID_WIDTHS, file.replace('.webp', ''));
    if (widths.length) manifest[src] = widths;
  }

  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
  console.log(
    `✓ screenshot variants: ${counters.made} written, ${counters.skipped} already present, ${Object.keys(manifest).length} in manifest`
  );
}

main().catch((err) => {
  console.error(`screenshot variants: ${err.message}`);
  process.exit(1);
});
