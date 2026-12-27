import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import factsData from '../../src/data/landing-facts.json';
import solarbeam from '../../src/data/landing/solarbeam.json';
import { withoutTrialOffers } from '../../src/utils/app-description';

const facts = (factsData as { apps: { slug: string; description: string }[] }).apps;
const solarbeamFacts = facts.find((a) => a.slug === 'solarbeam');

/// App Store guideline 3.1.2: an app that is free to download with subscriptions
/// may not be sold as a one-off purchase. The claim was scrubbed from all 40
/// store localizations; these strings are what would put it back on the web.
const FORBIDDEN = [/one purchase/i, /single purchase/i, /buy once/i, /pay once/i];

const copyStrings = (value: unknown): string[] => {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(copyStrings);
  if (value && typeof value === 'object') return Object.values(value).flatMap(copyStrings);
  return [];
};

describe('Solar Beam landing copy', () => {
  it('never sells Premium as a one-time-only purchase', () => {
    const strings = [...copyStrings(solarbeam), solarbeamFacts?.description ?? ''];
    for (const phrase of FORBIDDEN) {
      const offenders = strings.filter((s) => phrase.test(s));
      expect(offenders, `"${phrase}" is a guideline 3.1.2 exposure`).toEqual([]);
    }
  });

  it('states every Premium price and auto-renewal', () => {
    const all = copyStrings(solarbeam).join(' ');
    for (const token of ['$4.99', '$29.99', '$59.99', 'auto-renew']) {
      expect(all, `landing copy must disclose ${token}`).toContain(token);
    }
  });

  it('sells the Planetarium with Premium and no longer mentions AI facts', () => {
    const all = copyStrings(solarbeam).join(' ');
    expect(all).not.toMatch(/AI[- ](generated )?facts?/i);
    expect(all).toMatch(/Planetarium is part of Premium/);
    for (const retired of ['$6.99', '$14.99', '$19.99', '$39.99']) {
      expect(all, `${retired} is a price the store no longer has`).not.toContain(retired);
    }
  });

  it('advertises all five platforms', () => {
    const all = copyStrings(solarbeam).join(' ');
    for (const platform of ['iPhone', 'iPad', 'Mac', 'Apple TV', 'Vision Pro']) {
      expect(all).toContain(platform);
    }
  });

  it('keeps the ESA/Webb attribution the CC BY 4.0 licence requires', () => {
    const all = copyStrings(solarbeam).join(' ');
    expect(all).toContain('CC BY 4.0');
    expect(all).toContain('STScI');
  });
});

/// D22: no subscription sells with a free trial. Flaccy's seven days, App of the Dead's Premium Week
/// (D26, D27), Embr Studio's Pro week (D33), PixiePocket's Pixie Week (one free edit a day, 2026-11-28) and
/// Crucible's first week of playing (D82) are in-app runways, not store offers, and their pages say so;
/// every other landing page, store description and terms page stays silent about trials.
const TRIAL = /free[- ]trial|free week|[0-9]+[- ]days? free|free for [0-9]+ days|try it free for/i;
const RUNWAY_APPS = new Set(['flaccy', 'appofthedead', 'embr', 'pixiepocket', 'crucible']);

const read = (...parts: string[]) => fs.readFileSync(path.join(process.cwd(), ...parts), 'utf8');

describe('No landing page promises a free trial', () => {
  it('keeps trials out of every landing copy file', () => {
    const dir = path.join(process.cwd(), 'src', 'data', 'landing');
    const offenders = fs
      .readdirSync(dir)
      .filter((name) => name.endsWith('.json') && !RUNWAY_APPS.has(name.replace('.json', '')))
      .filter((name) => TRIAL.test(read('src', 'data', 'landing', name)));
    expect(offenders).toEqual([]);
  });

  it('keeps trials out of the store descriptions shown on the pages', () => {
    const offenders = facts
      .filter((a) => !RUNWAY_APPS.has(a.slug) && TRIAL.test(withoutTrialOffers(a.description)))
      .map((a) => a.slug);
    expect(offenders).toEqual([]);
  });

  it('keeps trials out of the subscription terms', () => {
    const terms = [
      ['src', 'pages', 'appofthedead', 'terms.astro'],
      ['src', 'content', 'legal', 'pay-day', 'terms.html'],
      ['src', 'content', 'legal', 'living-dex', 'terms.html'],
    ];
    const offenders = terms.filter((parts) => TRIAL.test(read(...parts))).map((p) => p.join('/'));
    expect(offenders).toEqual([]);
  });
});

/// Landing pages of apps that sell nothing in-app, so their store price chip already tells the
/// whole story. Every app today sells a subscription, an unlock, packs or tips.
const NO_IN_APP_PURCHASES = new Set<string>();

describe('Every landing page states its in-app prices', () => {
  const dir = path.join(process.cwd(), 'src', 'data', 'landing');
  const pages = fs
    .readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => ({
      slug: name.replace('.json', ''),
      copy: JSON.parse(read('src', 'data', 'landing', name)),
    }))
    .filter(({ slug }) => !NO_IN_APP_PURCHASES.has(slug));

  it.each(pages.map(({ slug, copy }) => [slug, copy]))(
    '%s has a pricing block with priced tiers',
    (_slug, copy) => {
      expect(copy.pricing?.tiers?.length).toBeGreaterThan(0);
      for (const tier of copy.pricing.tiers) expect(tier.price).toMatch(/^\$\d/);
    }
  );
});
