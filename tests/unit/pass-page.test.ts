import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import passApps from '../../src/data/pass-apps.json';
import steps from '../../src/data/pass-steps.json';
import spoken from '../../src/generated/pass-words.json';
import { landingApps } from '../../src/data/landing';
import {
  appAddress,
  cleanName,
  daysIn,
  fill,
  headline,
  isMac,
  isPhoneOrPad,
  languageFor,
  pageOf,
  readAnswer,
  readPassLink,
  whatTheGiverGets,
  type LetterKind,
  type PassWords,
} from '../../src/lib/pass-page';

const TOKEN = 'AbCd_-0123456789AbCdEf';
const file = (path: string) => resolve(process.cwd(), path);
const kinds: LetterKind[] = ['pass', 'gift'];
const words = (language: string, kind: LetterKind = 'pass') =>
  ({
    ...spoken[language as keyof typeof spoken][kind],
    ...steps[language as keyof typeof steps],
  }) as PassWords;
const languages = Object.keys(spoken);

describe('a pass or a gift in an address', () => {
  const read = (address: string) => readPassLink(new URL(address, 'https://midgarcorp.cc'));

  it('gives the app, the token and the giver, whose name no server sees', () => {
    expect(read(`/pass/flaccy/${TOKEN}#Anna%20M%C3%B6ller`)).toEqual({
      kind: 'pass',
      app: 'flaccy',
      token: TOKEN,
      giver: 'Anna Möller',
    });
    expect(read(`/gift/flaccy/${TOKEN}#Anna`)?.kind).toBe('gift');
    expect(read(`/pass/flaccy/${TOKEN}`)?.giver).toBeNull();
    expect(read(`/pass/flaccy/${TOKEN}/#Anna`)?.giver).toBe('Anna');
  });

  it('is refused when it is neither', () => {
    for (const address of [
      '/pass/flaccy/',
      '/pass/flaccy/short',
      `/pass/flaccy/${TOKEN}/more`,
      `/other/flaccy/${TOKEN}`,
      `/pass/flaccy/${TOKEN}%3Cb%3E`,
    ]) {
      expect(read(address)).toBeNull();
    }
  });

  it('survives a name that is broken, endless or empty', () => {
    expect(read(`/pass/flaccy/${TOKEN}#%E0%A4%A`)?.giver).toBeNull();
    expect(cleanName(' \n\t ')).toBeNull();
    expect(cleanName('Anna\n\u0007  Maria')).toBe('Anna Maria');
    expect(cleanName('👩‍👩‍👧'.repeat(40))?.length).toBeLessThanOrEqual(80);
  });

  it('opens the app and the right page with the same giver', () => {
    const link = { kind: 'pass' as LetterKind, app: 'flaccy', token: TOKEN, giver: 'Anna & Ben' };
    expect(appAddress('flaccy', link)).toBe(`flaccy://pass/${TOKEN}#Anna%20%26%20Ben`);
    expect(pageOf('helia', link)).toBe(`/pass/helia/${TOKEN}#Anna%20%26%20Ben`);
    expect(appAddress('flaccy', { ...link, giver: null })).toBe(`flaccy://pass/${TOKEN}`);
    const gift = { ...link, kind: 'gift' as LetterKind };
    expect(appAddress('flaccy', gift)).toBe(`flaccy://gift/${TOKEN}#Anna%20%26%20Ben`);
    expect(pageOf('helia', gift)).toBe(`/gift/helia/${TOKEN}#Anna%20%26%20Ben`);
  });
});

describe('what the page says', () => {
  it('finds the words a browser asks for under another name', () => {
    const known = languages;
    expect(languageFor(['zh-TW', 'en'], known)).toBe('zh-Hant');
    expect(languageFor(['zh-CN'], known)).toBe('zh-Hans');
    expect(languageFor(['zh-Hant-HK'], known)).toBe('zh-Hant');
    expect(languageFor(['pt'], known)).toBe('pt-BR');
    expect(languageFor(['pt-AO'], known)).toBe('pt-PT');
    expect(languageFor(['nn-NO'], known)).toBe('nb');
    expect(languageFor(['de-AT'], known)).toBe('de');
    expect(languageFor(['eo', 'fi-FI'], known)).toBe('fi');
    expect(languageFor(['eo'], known)).toBe('en');
    expect(languageFor([], known)).toBe('en');
  });

  it('puts values where the catalogue wants them, whatever they contain', () => {
    expect(fill('%2$@ von %1$@', 'Anna', 'Flaccy')).toBe('Flaccy von Anna');
    expect(fill('%@ is lending you %@', '%@', '$&')).toBe('%@ is lending you $&');
  });

  it('says the whole thing in every language', () => {
    expect(Object.keys(steps).sort()).toEqual([...languages].sort());
    for (const language of languages) {
      const said = words(language);
      const lines = [
        headline(said, 'Flaccy', 'Anna'),
        headline(said, 'Flaccy', null),
        whatTheGiverGets(said, 'Anna'),
        whatTheGiverGets(said, null),
        fill(said.open, daysIn(language, 30)),
        fill(said.first, 'Flaccy', said.start),
      ];
      expect(lines.every(Boolean), language).toBe(true);
      expect(lines.join(' '), language).not.toMatch(/%|undefined/);
      expect(lines[0], language).toContain('Anna');
      expect(lines[0], language).toContain('Flaccy');
      expect(lines[4], language).toMatch(/30|٣٠/);
    }
  });

  it('says a gift in every language, and promises the giver nothing for it', () => {
    for (const language of languages) {
      const said = words(language, 'gift');
      const lines = [headline(said, 'Flaccy', 'Anna'), headline(said, 'Flaccy', null), said.open];
      expect(lines.join(' '), language).not.toMatch(/%|undefined/);
      expect(lines[0], language).toContain('Anna');
      expect(lines[0], language).toContain('Flaccy');
      expect(whatTheGiverGets(said, 'Anna') + whatTheGiverGets(said, null), language).toBe('');
    }
  });

  it('names the app to get and the button to press after it', () => {
    for (const language of languages) {
      for (const kind of kinds) {
        const said = words(language, kind);
        const step = fill(said.first, 'Flaccy', said.start);
        expect(step.indexOf('Flaccy'), language).toBeGreaterThan(-1);
        expect(step.indexOf(said.start), language).toBeGreaterThan(step.indexOf('Flaccy'));
      }
    }
  });
});

describe('what the service answers', () => {
  const open = { app: 'flaccy', name: 'Flaccy', days: 30, state: 'open' };

  it('is taken only when it is whole', () => {
    expect(readAnswer(200, open)).toEqual(open);
    const gift = { app: 'flaccy', name: 'Flaccy', entitlement: 'pro', state: 'open' };
    expect(readAnswer(200, gift)).toEqual(gift);
    expect(readAnswer(200, { ...open, days: 'many' })).toBeNull();
    expect(readAnswer(200, { ...open, state: 'odd' })).toBeNull();
    expect(readAnswer(200, null)).toBeNull();
    expect(readAnswer(500, open)).toBeNull();
    expect(readAnswer(404, { error: { code: 'no_pass' } })?.state).toBe('gone');
  });
});

describe('where the page is read', () => {
  it('tells a phone and a pad from a desk', () => {
    const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15';
    expect(isPhoneOrPad('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)', 5)).toBe(true);
    expect(isPhoneOrPad(mac, 5)).toBe(true);
    expect(isPhoneOrPad(mac, 0)).toBe(false);
    expect(isMac(mac)).toBe(true);
    expect(isMac('Mozilla/5.0 (Windows NT 10.0; Win64; x64)')).toBe(false);
    expect(isPhoneOrPad('Mozilla/5.0 (Linux; Android 16; Pixel 10)', 5)).toBe(false);
  });
});

describe('an app that lends', () => {
  const rules = readFileSync(file('public/_redirects'), 'utf8').split('\n');
  const association = JSON.parse(
    readFileSync(file('public/.well-known/apple-app-site-association'), 'utf8')
  );

  it.each(passApps)('has a page behind every pass and gift: $slug', ({ slug, landing }) => {
    expect(landingApps.find((app) => app.slug === landing)?.trackId).toBeGreaterThan(0);
    const paths = association.applinks.details.flatMap((app: { paths: string[] }) => app.paths);
    for (const kind of kinds) {
      const rule = rules.indexOf(`/${kind}/${slug}/* /${kind}/${slug}/ 200`);
      expect(rule).toBeGreaterThan(-1);
      expect(rule).toBeLessThan(rules.indexOf('/* /index.html 200'));
      expect(paths).toContain(`/${kind}/${slug}/*`);
    }
    expect(paths).not.toContain(`/${slug}/*`);
  });

  it.each(passApps)('has its ring, small enough for a phone: $slug', ({ slug }) => {
    for (const name of ['.mp4', '-h264.mp4', '.jpg', '-card.mp4', '-card.jpg']) {
      const path = file(`public/rings/${slug}${name}`);
      expect(existsSync(path), name).toBe(true);
      expect(statSync(path).size, name).toBeLessThan(5_000_000);
    }
  });
});
