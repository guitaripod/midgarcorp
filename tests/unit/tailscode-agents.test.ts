import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import copy from '../../src/data/landing/tailscode.json';
import { agentPages, agentPath, agentsPage, agentsTrail } from '../../src/data/tailscode-agents';
import figureFacts from '../../src/data/tailscode-figures.json';
import { installLine } from '../../src/data/tailscode-steps';
import { tour } from '../../src/data/tailscode-tour';

const ROOT = process.cwd();
const read = (...file: string[]) => fs.readFileSync(path.join(ROOT, ...file), 'utf8');
const figures = figureFacts as Record<string, { day?: boolean }>;

const pages = [
  ...agentPages.map((page) => ({ ...page, path: agentPath(page.slug) })),
  { ...agentsPage, name: agentsTrail.name, path: agentsTrail.path, topics: [] },
];
const wordsOf = (page: unknown) => JSON.stringify(page);

describe('the pages about the agents Tailscode runs', () => {
  it('have an address of their own beside the other pages about the app', () => {
    const paths = pages.map(({ path: address }) => address);
    expect(new Set(paths).size).toBe(paths.length);
    const others = fs
      .readdirSync(path.join(ROOT, 'src/pages/tailscode'))
      .map((file) => file.replace(/\.astro$/, ''));
    expect(agentPages.filter(({ slug }) => others.includes(slug))).toEqual([]);
  });

  it('say in a result page whose agent it is about and that the app is Tailscode', () => {
    for (const { title, description } of pages) {
      expect(title.length).toBeLessThanOrEqual(70);
      expect(description.length).toBeLessThanOrEqual(165);
      expect(title).toContain('with Tailscode');
    }
    for (const { name, title, heading } of agentPages) {
      const [first] = name.split(' and ');
      expect(title).toContain(first);
      expect(heading).toBe(`${first}, from your phone.`);
    }
    for (const key of ['title', 'description', 'lead'] as const)
      expect(new Set(pages.map((page) => page[key])).size).toBe(pages.length);
  });

  it('have a picture by day behind every shot', () => {
    const shots = pages.flatMap(({ shot, topics }) => [
      shot.name,
      ...topics.flatMap(({ shots: more = [] }) => more.map(({ name }) => name)),
    ]);
    const missing = shots.filter(
      (name) =>
        !figures[name]?.day ||
        !fs.existsSync(path.join(ROOT, `public/screenshots/tailscode/far-d-${name}.webp`))
    );
    expect(missing).toEqual([]);
  });

  it('give every part of a page an id of its own', () => {
    for (const { topics } of pages) {
      const ids = [...topics.map(({ id }) => id), 'agents', 'setup', 'faq', 'others', 'get'];
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('say that the makers have no part in the app', () => {
    for (const { makers } of agentPages)
      expect(makers).toMatch(/Tailscode is my own app.*(have|has) no part in it\.$/);
    expect(agentsPage.makers).toMatch(/Tailscode is my own app: none of them made it/);
  });

  it('say where and when I read what they say about the makers’ own apps', () => {
    for (const page of agentPages) {
      const compares = page.faq.some(({ q }) => q.endsWith('Why this?'));
      expect([page.slug, Boolean(page.source)]).toEqual([page.slug, compares]);
      if (page.source) expect(page.source.read).toMatch(/^\d{1,2} \w+ 20\d\d$/);
    }
  });

  /// Only OpenCode hands its permission questions on; to the rest the server says yes, and Claude Code is
  /// started with every tool allowed.
  it('promise an approval before a command for OpenCode alone', () => {
    for (const { slug, faq } of agentPages.filter(({ slug }) => slug !== 'opencode')) {
      const asks = faq.find(({ q }) => q === 'Does it ask before it runs a command?');
      expect([slug, asks?.a.slice(0, 3)]).toEqual([slug, slug === 'claude-code' ? 'Not' : 'No.']);
    }
    const elsewhere = agentPages.filter(({ slug }) => slug !== 'opencode').map(wordsOf);
    expect(elsewhere.join('')).not.toMatch(/phone-approval|approve|approval/i);
  });

  /// The app has no switch between building and planning, though the server and the Kit know both.
  it('promise no plan mode of the app’s own', () => {
    expect(pages.map(wordsOf).join('')).not.toMatch(/plan mode|build mode|build and plan/i);
  });

  it('name the line to install once, the one the setup page shows', () => {
    expect(read('src/pages/ts.astro')).toContain(`const line = '${installLine}';`);
  });

  it('give the server’s settings as lines its own file can read', () => {
    const settings = [
      ...pages
        .map(wordsOf)
        .join('')
        .matchAll(/(\w+ )?BRIDGE_[A-Z_]+=/g),
    ];
    expect(settings.length).toBeGreaterThan(0);
    for (const [, before] of settings) expect(before).toBe('export ');
  });

  it('spell OpenCode as its makers do, here and wherever Tailscode names it', () => {
    const said = [
      ...pages.map(wordsOf),
      wordsOf(copy),
      wordsOf(tour),
      ...['index', 'features', 'support'].map((name) => read(`src/pages/tailscode/${name}.astro`)),
      read('src/pages/ts.astro'),
    ].join('');
    const spelt = said
      .replace(/opencode serve|agentPath\('opencode'\)|"slug":"opencode"|"path":"[^"]*"/g, '')
      .replace(/https?:\/\/[^\s"')]+/g, '');
    expect(spelt.match(/.{20}\b(opencode|Opencode|OpenCODE)\b.{20}/g)).toBeNull();
  });

  it('can be reached from the landing page, the tour, the support page and every page’s header', () => {
    const landing = read('src/pages/tailscode/index.astro');
    for (const { slug } of agentPages) expect(landing).toContain(`agentPath('${slug}')`);
    expect(landing).toContain('agentsTrail.path');
    expect(read('src/pages/tailscode/features.astro')).toMatch(/'any-agent' && <AgentLinks/);
    expect(read('src/pages/tailscode/support.astro')).toContain(`'${agentsTrail.path}'`);
    const header = /<header[\s\S]*<\/header>/.exec(read('src/components/tailscode/Shell.astro'))!;
    expect(header[0]).toContain('agentsTrail.path');
  });
});
