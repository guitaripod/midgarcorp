import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import tailwind from '../../tailwind.config.mjs';
import { landingApps } from '../../src/data/landing';

const READABLE = 4.5;
const INKS = ['text', 'muted', 'faint', 'green', 'greendim', 'amber', 'red'] as const;

type Palette = Record<(typeof INKS)[number] | 'bg' | 'panel', string>;

const { term, paper } = tailwind.theme?.extend?.colors as unknown as Record<
  'term' | 'paper',
  Palette
>;

const source = (path: string): string => readFileSync(resolve(process.cwd(), path), 'utf8');

const channels = (hex: string): number[] =>
  [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

/// The relative luminance WCAG gives a colour.
const luminance = (hex: string): number => {
  const [red, green, blue] = channels(hex).map((value) => {
    const share = value / 255;
    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

const contrast = (ink: string, ground: string): number => {
  const [dark, light] = [luminance(ink), luminance(ground)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
};

/// What `color-mix(in srgb, <ink>, <other> <share>%)` paints.
const mixed = (ink: string, other: string, share: number): string => {
  const [from, to] = [channels(ink), channels(other)];
  const parts = from.map((value, index) =>
    Math.round(value * (1 - share / 100) + to[index] * (share / 100))
  );
  return `#${parts.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
};

const faint = (pairs: { name: string; ink: string; ground: string }[]): string[] =>
  pairs
    .map(({ name, ink, ground }) => ({ name, ground, ratio: contrast(ink, ground) }))
    .filter(({ ratio }) => ratio < READABLE)
    .map(({ name, ground, ratio }) => `${name} on ${ground}: ${ratio.toFixed(2)}`);

/// How far a rule of global.css mixes the app's accent towards black or white.
const accentShare = (selector: string, towards: '#000' | '#fff'): number => {
  const css = source('src/styles/global.css');
  const rule = css.slice(css.indexOf(`  ${selector} {`));
  const match = rule.match(
    new RegExp(`color: color-mix\\(in srgb, var\\(--accent\\), ${towards} (\\d+)%`)
  );
  return Number(match?.[1]);
};

/// The hex variables of one rule of a page's stylesheet.
const variables = (path: string, selector: string): Record<string, string> => {
  const css = source(path);
  const start = css.indexOf(`  ${selector} {`);
  const rule = css.slice(start, css.indexOf('\n  }', start));
  return Object.fromEntries(
    [...rule.matchAll(/--([a-z-]+): (#[0-9a-f]{6});/g)].map(([, name, hex]) => [name, hex])
  );
};

describe('contrast', () => {
  it('keeps every text colour of both palettes readable on the page and on a panel', () => {
    const pairs = [term, paper].flatMap((palette) =>
      INKS.flatMap((name) =>
        [palette.bg, palette.panel].map((ground) => ({ name, ink: palette[name], ground }))
      )
    );
    expect(faint(pairs)).toEqual([]);
  });

  it('keeps every app accent readable as text and on a button, in both themes', () => {
    const pairs = landingApps.flatMap((app) =>
      ['.accent-text', '.accent-btn'].flatMap((rule) => {
        const day = mixed(app.content.accentColor, '#000000', accentShare(rule, '#000'));
        const night = mixed(
          app.content.accentColor,
          '#ffffff',
          accentShare(`.dark ${rule}`, '#fff')
        );
        return [
          ...[paper.bg, paper.panel].map((ground) => ({ ink: day, ground })),
          ...[term.bg, term.panel].map((ground) => ({ ink: night, ground })),
        ].map((pair) => ({ ...pair, name: `${app.slug} ${rule}` }));
      })
    );
    expect(pairs.length).toBeGreaterThan(100);
    expect(faint(pairs)).toEqual([]);
  });

  it("keeps the Tailscode page's own inks readable on the darkest ground of each scene", () => {
    const page = 'src/pages/tailscode/index.astro';
    const scenes = [
      { rule: '.ts', inks: ['text', 'dim', 'blue', 'gold', 'red', 'green', 'violet'] },
      { rule: '.ts .nine', inks: ['text', 'dim', 'pink', 'butter', 'mint', 'cherry', 'lilac'] },
      { rule: 'html.dark .ts', inks: ['text', 'dim', 'blue', 'gold', 'red', 'green', 'violet'] },
      {
        rule: 'html.dark .ts .nine',
        inks: ['text', 'dim', 'pink', 'butter', 'mint', 'cherry', 'lilac'],
      },
    ];
    const pairs = scenes.flatMap(({ rule, inks }) => {
      const colours = variables(page, rule);
      return inks.flatMap((name) =>
        [colours.canvas, colours.raised].map((ground) => ({
          name: `${rule} --${name}`,
          ink: colours[name],
          ground,
        }))
      );
    });
    expect(faint(pairs)).toEqual([]);
  });
});
