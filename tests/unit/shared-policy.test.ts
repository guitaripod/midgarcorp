import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { legalPages } from '../../src/utils/legal';
import { sharedParagraphs, sharedSection, withSharedSections } from '../../src/utils/shared-policy';

const siteRoot = resolve(process.cwd());
const policyOf = (slug: string) =>
  readFileSync(`${siteRoot}/src/content/legal/${slug}/privacy.html`, 'utf8');

/** What a policy that was never given the board says instead: nothing, since its app is retired. */
const WITHOUT_A_BOARD = ['sforesight'];

const privacyPages = legalPages().filter(
  (page) => page.doc === 'privacy' && !WITHOUT_A_BOARD.includes(page.slug)
);

describe('withSharedSections', () => {
  it('puts the named section in with the app and the title its marker gives', () => {
    const html = withSharedSections(
      '<p>Before</p>\n<!-- shared: bug-board, Report a Problem -->\n<p>After</p>',
      'Living Dex'
    );
    expect(html).toContain('<h2>Report a Problem</h2>');
    expect(html).toContain('Newer versions of Living Dex, the first of them released after');
    expect(html).not.toMatch(/\{app\}|\{title\}|<!--/);
    expect(html.startsWith('<p>Before</p>\n<h2>')).toBe(true);
    expect(html.endsWith('</p>\n<p>After</p>')).toBe(true);
  });

  it('refuses a section nobody wrote', () => {
    expect(() => withSharedSections('<!-- shared: no-such-section, Title -->', 'App')).toThrow(
      'no-such-section'
    );
    expect(() => sharedSection('constructor', { app: 'App', title: 'Title' })).toThrow();
  });

  it('gives a page that lays out its own sections every paragraph as plain text', () => {
    const words = { app: 'Tailscode', title: 'Report a Bug' };
    const paragraphs = sharedParagraphs('bug-board', words);
    expect(paragraphs.length).toBe(sharedSection('bug-board', words).split('<p>').length - 1);
    expect(paragraphs.join('')).not.toMatch(/[<>&']/);
  });
});

describe('the bug board in the privacy policies', () => {
  it('has its section once in every app’s policy', () => {
    expect(privacyPages.length).toBeGreaterThanOrEqual(13);
    for (const page of privacyPages) {
      expect(page.html.split('have a page called Report a').length - 1, page.slug).toBe(1);
      expect(page.html, page.slug).toContain(`Newer versions of ${page.name}, the first`);
    }
  });

  it('tells grown-ups of the Kids app that no picture, no AI model and no list at GitHub is involved', () => {
    const flags = privacyPages.find((page) => page.slug === 'master-of-flags');
    expect(flags?.html).toContain('Pictures cannot be attached.');
    expect(flags?.html).toContain('No AI model reads them');
    expect(flags?.html).not.toMatch(/Anthropic|GitHub/);
    for (const page of privacyPages.filter(({ slug }) => slug !== 'master-of-flags')) {
      expect(page.html, page.slug).toContain('only after you said yes to it');
      expect(page.html, page.slug).toContain('GitHub, in the United States');
    }
  });

  it('is mentioned where a policy says how long data is kept', () => {
    for (const { slug } of privacyPages) {
      expect(policyOf(slug), slug).toMatch(/after the last thing that happened in/);
    }
  });

  it('is the same text in Solar Beam’s own policy, as a page and as the text Apple TV shows', () => {
    const folder = resolve(siteRoot, '../../apps/solar-beam/web/privacy-policy');
    const words = { app: 'Solar Beam', title: 'Report a Bug' };
    const section = sharedSection('bug-board', words);
    expect(readFileSync(`${folder}/policy.html`, 'utf8')).toContain(section);
    const text = readFileSync(`${folder}/policy.txt`, 'utf8');
    for (const [, paragraph] of section.matchAll(/<p>(.*?)<\/p>/gs)) {
      expect(text).toContain(paragraph);
    }
  });

  it('survives the build on the policies that have pages of their own', () => {
    for (const slug of ['tailscode', 'crucible']) {
      const file = `${siteRoot}/dist/${slug}/privacy/index.html`;
      expect(existsSync(file), file).toBe(true);
      const page = readFileSync(file, 'utf8');
      expect(page, slug).toContain('have a page called Report a Bug');
      expect(page, slug).not.toContain('{app}');
    }
  });
});
