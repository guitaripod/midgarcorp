import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import factsData from '../../src/data/landing-facts.json';
import copy from '../../src/data/landing/tailscode.json';
import manifest from '../../src/data/screenshot-variants.json';
import figureFacts from '../../src/data/tailscode-figures.json';

const ROOT = process.cwd();
const page = fs.readFileSync(path.join(ROOT, 'src', 'pages', 'tailscode', 'index.astro'), 'utf8');
const facts = (
  factsData as unknown as {
    apps: {
      slug: string;
      name: string;
      description: string;
      keywords: string;
      platforms: string[];
    }[];
  }
).apps.find((a) => a.slug === 'tailscode')!;
const variants = manifest as Record<string, number[]>;

const onDisk = (rel: string) => fs.existsSync(path.join(ROOT, 'public', rel.replace(/^\//, '')));

const figures = figureFacts as Record<
  string,
  { w: number; h: number; day?: boolean; full?: boolean }
>;

/// Every figure the page asks `fig(...)` for by name, and the ten store roles it captions.
const referencedFigures = (): string[] => {
  const names = new Set<string>();
  for (const m of page.matchAll(/\bfig\('([^']+)'\)/g)) names.add(m[1]);
  for (const m of page.matchAll(/facts\['([^']+)'\]/g)) names.add(m[1]);
  for (const m of page.matchAll(/phoneRoles = \[([^\]]+)\]/g)) {
    for (const role of m[1].matchAll(/'([^']+)'/g)) names.add(`phone-${role[1]}`);
  }
  return [...names];
};

/// The files one figure is made of: its night face, its day face and its full-size masters.
const filesOf = (name: string): string[] => {
  const fact = figures[name];
  const files = [`screenshots/tailscode/far-n-${name}.webp`];
  if (fact?.day) files.push(`screenshots/tailscode/far-d-${name}.webp`);
  if (fact?.full) files.push(`screenshots/tailscode/full/far-n-${name}.webp`);
  if (fact?.full && fact?.day) files.push(`screenshots/tailscode/full/far-d-${name}.webp`);
  return files;
};

describe('Tailscode landing page', () => {
  it('names the app the way the store does', () => {
    expect(facts.name).toBe('Tailscode: AI Terminal Remote');
    expect(
      facts.description.startsWith(
        'Send a sentence from your phone and your coding agent does the work on your own computer'
      )
    ).toBe(true);
    expect(facts.keywords).toContain('tailscale');
  });

  it('has a file behind every figure the page names, in every face it claims', () => {
    const names = referencedFigures();
    expect(names.length).toBeGreaterThan(20);
    expect(names.filter((name) => !figures[name])).toEqual([]);
    expect(names.flatMap(filesOf).filter((file) => !onDisk(file))).toEqual([]);
  });

  it('shows every figure in Far Reach by night and by day', () => {
    const nightOnly = Object.entries(figures)
      .filter(([, fact]) => !fact.day)
      .map(([name]) => name);
    expect(nightOnly).toEqual([]);
    expect(Object.keys(figures).filter((name) => !referencedFigures().includes(name))).toEqual([]);
  });

  it('has responsive variants for every shot that is listed in the facts', () => {
    const listed = Object.values(
      (
        factsData as unknown as {
          apps: { slug: string; screenshots: Record<string, { src: string }[]> }[];
        }
      ).apps.find((a) => a.slug === 'tailscode')!.screenshots
    ).flat();
    const bare = listed.filter((s) => !(variants[s.src] ?? []).length).map((s) => s.src);
    expect(bare).toEqual([]);
  });

  it('gives a visitor a way to the app at the top, on the way down and at the end', () => {
    expect(page.match(/<AppStoreBadge href=\{app\.appStoreUrl\} platform="ios" \/>/g)).toHaveLength(
      3
    );
    expect(page).toContain('class="qr"');
    expect(page).toContain('class="dock"');
    expect(page).toContain('The built-in demo needs none');
  });

  it('keeps the head tags inside what a result page shows', () => {
    expect(copy.seoTitle.length).toBeLessThanOrEqual(65);
    expect(copy.metaDescription.length).toBeLessThanOrEqual(165);
  });

  it('says nothing that went stale when iOS 1.75 shipped', () => {
    const all = JSON.stringify(copy) + page;
    expect(all).not.toMatch(/iOS 1\.73/);
    expect(all).not.toMatch(/arrive with 1\.78/);
    expect(all).not.toMatch(/now in App Review/i);
    expect(all).not.toMatch(/Linux is in the AUR and on the App Store/);
  });

  it("leads with the store's header line and keeps the trust claim beside it", () => {
    expect(copy.heroHeadline).toBe('Your coding agents, from your phone.');
    for (const fact of ['No relay', 'No sign-in', 'No tracking', 'GPL-3.0']) {
      expect(page).toContain(fact);
    }
  });

  it("tells the store's story in the store's order", () => {
    const at = (id: string) => page.indexOf(`<section id="${id}"`);
    const order = [
      'finished',
      'transcript',
      'models',
      'money',
      'agents',
      'cast',
      'setup',
      'trust',
      'schedules',
      'lockscreen',
    ];
    const found = order.map(at);
    expect(found.every((i) => i >= 0)).toBe(true);
    expect([...found].sort((a, b) => a - b)).toEqual(found);
    expect(page).not.toContain('man tailscode');
  });

  it('has a take and a still behind every act of the cast, and the group photograph', () => {
    const acts = [...page.matchAll(/who: '(\w+)', act: '(\w+)'/g)].map((m) => `${m[1]}-${m[2]}`);
    expect(acts).toHaveLength(5);
    const files = [
      ...acts.flatMap((a) => [`${a}.webp`, `${a}-still.webp`]),
      'family.webp',
      'family@1200.webp',
    ];
    expect(files.filter((file) => !onDisk(`screenshots/tailscode/cast/${file}`))).toEqual([]);
  });

  it("captions the store's ten iPhone panels, one per role", () => {
    const roles = /phoneRoles = \[([^\]]+)\]/.exec(page)![1].match(/'([^']+)'/g)!;
    expect(roles).toHaveLength(10);
    expect(copy.screenshotCaptions.iphone).toHaveLength(roles.length);
    for (const caption of copy.screenshotCaptions.iphone) expect(caption).toContain(' — ');
  });

  it('makes no privacy claim the App Privacy label contradicts', () => {
    const policy = fs.readFileSync(
      path.join(ROOT, 'src', 'pages', 'tailscode', 'privacy.astro'),
      'utf8'
    );
    const all = JSON.stringify(copy) + page + policy;
    expect(all).not.toMatch(/collects nothing\.|zero collected|no analytics|no account/i);
    for (const row of ['User ID', 'Device ID', 'Purchase History', 'Product Interaction']) {
      expect(policy).toContain(row);
    }
  });

  it('answers the questions a buyer asks, and the JSON-LD mirrors them', () => {
    const questions = copy.faq.map((f) => f.q);
    for (const q of [
      'Is it free?',
      'What do I need?',
      'Is my code sent anywhere?',
      'Does it work without Tailscale?',
    ]) {
      expect(questions).toContain(q);
    }
    expect(page).toContain('appPageJsonLd(app, { ratingShown: showsRating })');
  });

  it('keeps the delegate board the last perk of Pro', () => {
    const items = copy.pricing.premium.items;
    expect(items[items.length - 1]).toMatch(/delegate/i);
  });
});
