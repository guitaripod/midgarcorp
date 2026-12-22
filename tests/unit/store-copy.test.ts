import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import factsData from '../../src/data/landing-facts.json';
import { billingDuration } from '../../src/utils/structured-data';

interface Faq {
  q: string;
  a: string;
}

interface Tier {
  name: string;
  note: string;
  period?: string;
}

interface Copy {
  faq: Faq[];
  pricing: { tiers: Tier[] };
  screenshotCaptions?: Record<string, string[]>;
}

const facts = (
  factsData as unknown as {
    apps: { slug: string; languages: string[]; screenshots?: Record<string, unknown[]> }[];
  }
).apps;

const dir = path.join(process.cwd(), 'src', 'data', 'landing');
const copy = Object.fromEntries(
  fs
    .readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => [
      file.replace(/\.json$/, ''),
      JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as Copy,
    ])
);

/// Every string of a landing file, each with the path it sits at.
const strings = (value: unknown, at = ''): { at: string; text: string }[] => {
  if (typeof value === 'string') return [{ at, text: value }];
  if (Array.isArray(value)) return value.flatMap((item, i) => strings(item, `${at}[${i}]`));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) => strings(item, `${at}.${key}`));
  }
  return [];
};

const everywhere = Object.entries(copy).flatMap(([slug, content]) =>
  strings(content).map(({ at, text }) => ({ where: `${slug}${at}`, text }))
);

const offenders = (pattern: RegExp, skip: (where: string) => boolean = () => false): string[] =>
  everywhere
    .filter(({ where, text }) => pattern.test(text) && !skip(where))
    .map(({ where, text }) => `${where}: ${text.slice(0, 90)}`);

/// The store's language codes in the words the pages use; it lists Chinese once for each script.
const LANGUAGE_NAMES: Record<string, RegExp> = {
  AR: /Arabic/,
  DA: /Danish/,
  DE: /German/,
  EL: /Greek/,
  EN: /English/,
  ES: /Spanish/,
  FI: /Finnish/,
  FR: /French/,
  HE: /Hebrew/,
  HI: /Hindi/,
  ID: /Indonesian/,
  IS: /Icelandic/,
  IT: /Italian/,
  JA: /Japanese/,
  KO: /Korean/,
  NB: /Norwegian/,
  NL: /Dutch/,
  PL: /Polish/,
  PT: /Portuguese/,
  RU: /Russian/,
  SV: /Swedish/,
  TH: /Thai/,
  TR: /Turkish/,
  VI: /Vietnamese/,
  ZH: /Simplified (Chinese )?(and|,) Traditional Chinese|Simplified Chinese, Traditional Chinese/,
};

/// The answer that lists the languages an app is translated into. Psybeam's lists the ones it speaks.
const languageAnswer = (slug: string): string | undefined =>
  slug === 'psybeam'
    ? undefined
    : copy[slug]?.faq.find(({ q, a }) => /languages?\b/i.test(q) && /English/.test(a))?.a;

describe('landing copy against the store', () => {
  it('names every language the store lists wherever a page lists languages', () => {
    const listed = facts.filter(({ slug }) => languageAnswer(slug));
    expect(listed.length).toBeGreaterThanOrEqual(5);
    const missing = listed.flatMap(({ slug, languages }) =>
      [...new Set(languages)]
        .filter((code) => !LANGUAGE_NAMES[code]?.test(languageAnswer(slug) ?? ''))
        .map((code) => `${slug}: ${code}`)
    );
    expect(missing).toEqual([]);
  });

  it('captions every store screenshot once on the pages that show them', () => {
    const ownPage = (slug: string) =>
      fs.existsSync(path.join(process.cwd(), 'src', 'pages', slug, 'index.astro'));
    const shown = facts.filter(({ slug }) => !ownPage(slug));
    expect(shown.length).toBeGreaterThanOrEqual(8);
    const uneven = shown.flatMap(({ slug, screenshots }) =>
      Object.entries(copy[slug]?.screenshotCaptions ?? {})
        .filter(([device]) => screenshots?.[device])
        .filter(([device, captions]) => captions.length !== screenshots?.[device]?.length)
        .map(([device]) => `${slug} ${device}`)
    );
    expect(uneven).toEqual([]);
  });
});

describe('landing prices', () => {
  const tiers = Object.entries(copy).flatMap(([slug, { pricing }]) =>
    pricing.tiers.map((tier) => ({ ...tier, slug, renews: Boolean(billingDuration(tier.period)) }))
  );
  const named = (list: typeof tiers) =>
    list.map(({ slug, name, note }) => `${slug} ${name}: ${note}`);

  it('says of every price that renews that it does, and of no other', () => {
    const says = ({ note }: Tier) => /auto-renewing|renews until|after \d+ payments/i.test(note);
    expect(named(tiers.filter((tier) => says(tier) !== tier.renews))).toEqual([]);
  });

  it('gives a price by the week, month or year the period that structured data reads', () => {
    const recurring = ({ note }: Tier) => /\b(per|a) (week|month|year)\b/.test(note);
    expect(named(tiers.filter((tier) => recurring(tier) && !tier.renews))).toEqual([]);
  });

  it('says how many minutes each Psybeam pack holds', () => {
    const packs = tiers.filter(({ slug }) => slug === 'psybeam');
    expect(packs.length).toBeGreaterThan(0);
    expect(named(packs.filter(({ note }) => !/^\d+ minutes, once$/.test(note)))).toEqual([]);
  });
});

describe('landing copy voice', () => {
  it('speaks as one person, never as a company', () => {
    expect(offenders(/\b(we|our(?! Solar System)|ours)\b/i)).toEqual([]);
  });

  it('keeps em dashes out, apart from the separator inside a Tailscode caption', () => {
    expect(offenders(/—/, (where) => where.startsWith('tailscode.screenshotCaptions'))).toEqual([]);
  });

  it('never claims an app keeps no counts at all', () => {
    expect(offenders(/\bno (analytics|telemetry)\b/i)).toEqual([]);
  });
});
