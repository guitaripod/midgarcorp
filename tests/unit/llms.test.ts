import { describe, it, expect } from 'vitest';
import {
  MARKDOWN_TWIN,
  agentMarkdown,
  agentsMarkdown,
  appMarkdown,
  llmsFull,
  llmsIndex,
  markdownPath,
  postMarkdown,
  priceSummary,
} from '../../src/utils/llms';
import { landingApps } from '../../src/data/landing';
import { linuxApps } from '../../src/data/linux';
import { ossProjects } from '../../src/data/oss';
import { PRODUCT_PAGES } from '../../src/data/product-pages';
import { agentPages, agentsPage } from '../../src/data/tailscode-agents';
import { installLine } from '../../src/data/tailscode-steps';

const post = {
  slug: 'building-clis-in-go',
  body: '## Why Go\n\nBecause.\n',
  data: {
    title: 'Building CLIs in Go',
    description: 'A guide.',
    pubDate: new Date('2024-01-20'),
    tags: ['go', 'cli'],
  },
};

const site = {
  apps: landingApps,
  products: PRODUCT_PAGES,
  linux: linuxApps,
  oss: ossProjects,
  agents: agentPages,
  posts: [post],
};

const tailscode = landingApps.find(({ slug }) => slug === 'tailscode')!;

describe('llms', () => {
  it('puts each Markdown twin at the page URL plus index.html.md', () => {
    expect(MARKDOWN_TWIN).toBe('index.html.md');
    expect(markdownPath('')).toBe('/index.html.md');
    expect(markdownPath('flaccy')).toBe('/flaccy/index.html.md');
    expect(markdownPath('/blog/x/')).toBe('/blog/x/index.html.md');
  });

  it('follows the llms.txt shape: one H1, a summary quote, then H2 link lists', () => {
    const index = llmsIndex(site);
    const lines = index.split('\n');
    expect(lines[0]).toBe('# Midgar Corp');
    expect(lines.filter((line) => line.startsWith('# '))).toHaveLength(1);
    expect(lines[2].startsWith('> ')).toBe(true);
    expect(lines.filter((line) => line.startsWith('## ')).at(-1)).toBe('## Optional');
    for (const app of landingApps) {
      expect(index).toContain(`(https://midgarcorp.cc/${app.slug}/index.html.md)`);
    }
    expect(index).toContain('(https://midgarcorp.cc/blog/building-clis-in-go/index.html.md)');
    for (const product of PRODUCT_PAGES) {
      expect(index).toContain(`(https://midgarcorp.cc/${product.slug}/)`);
    }
    for (const slug of ['agents', ...agentPages.map((page) => page.slug)]) {
      expect(index).toContain(`(https://midgarcorp.cc/tailscode/${slug}/index.html.md)`);
    }
    expect(index).not.toContain('](https://midgarcorp.cc/):');
    expect(lines[2]).not.toContain('Linux,');
  });

  it('links every product page with its canonical trailing slash', () => {
    const urls = [...llmsIndex(site).matchAll(/\]\((https:\/\/midgarcorp\.cc[^)]*)\)/g)].map(
      (match) => match[1]
    );
    expect(urls.length).toBeGreaterThan(landingApps.length);
    for (const url of urls) expect(url).toMatch(/(\/|\.md|\.txt|\.xml)$/);
  });

  it('states what an assistant is asked about first for every app', () => {
    for (const app of landingApps) {
      const md = appMarkdown(app);
      expect(md.startsWith(`# ${app.name}\n`)).toBe(true);
      expect(md).toContain(`- Page: https://midgarcorp.cc/${app.slug}/`);
      expect(md).toContain(`- Platforms: ${app.platforms.join(', ')}`);
      expect(md).toContain(`- Price: ${priceSummary(app)}`);
      expect(md).toContain('## FAQ');
      for (const f of app.content.faq) expect(md).toContain(`### ${f.q}`);
    }
  });

  it('says of a coding agent how to get it on a phone, what it answers and whose it is', () => {
    for (const page of agentPages) {
      const md = agentMarkdown(page, tailscode);
      expect(md.startsWith(`# ${page.title}\n`)).toBe(true);
      expect(md).toContain(`- Page: https://midgarcorp.cc/tailscode/${page.slug}/\n`);
      expect(md).toContain(`- App Store: ${tailscode.appStoreUrl}\n`);
      expect(md).toContain(`\n\`\`\`sh\n${installLine}\n\`\`\`\n`);
      expect(md).toContain(page.makers);
      for (const { title } of page.topics) expect(md).toContain(`\n## ${title}\n`);
      for (const { q, a } of page.faq) expect(md).toContain(`### ${q}\n\n${a}\n`);
      if (page.source) expect(md).toContain(`](${page.source.url}) on ${page.source.read}.`);
      expect(md).not.toMatch(/undefined|\n{3}/);
    }
  });

  it('lists the coding agents on one page, with the others named', () => {
    const md = agentsMarkdown(agentPages, tailscode);
    expect(md).toContain('- Page: https://midgarcorp.cc/tailscode/agents/\n');
    for (const { name, slug } of agentPages)
      expect(md).toContain(
        `- [${name} in Tailscode](https://midgarcorp.cc/tailscode/${slug}/index.html.md): `
      );
    expect(md).toContain(agentsPage.others);
    expect(md).not.toMatch(/undefined|\n{3}/);
  });

  it('prices a free app with paid tiers by its tiers, not only the free download', () => {
    const flaccy = landingApps.find((app) => app.slug === 'flaccy')!;
    expect(priceSummary(flaccy)).toMatch(/^Free download; in-app purchases: .*\$/);
  });

  it('serves a post as its own Markdown under a dated header', () => {
    const md = postMarkdown(post);
    expect(md).toContain('# Building CLIs in Go');
    expect(md).toContain('- Page: https://midgarcorp.cc/blog/building-clis-in-go/');
    expect(md).toContain('- Published: 2024-01-20');
    expect(md).toContain('## Why Go');
  });

  it('writes links to the site in full, since a copy is read away from it', () => {
    const body = 'See [Solar Beam](/solarbeam/), [![badge](/badges/x.svg)](https://a.b/c).';
    const md = postMarkdown({ ...post, body });
    expect(md).toContain('[Solar Beam](https://midgarcorp.cc/solarbeam/)');
    expect(md).toContain('[![badge](https://midgarcorp.cc/badges/x.svg)](https://a.b/c)');
  });

  it('carries every app page in full after the index', () => {
    const full = llmsFull(site);
    expect(full.startsWith(llmsIndex(site))).toBe(true);
    for (const app of landingApps) expect(full).toContain(appMarkdown(app));
    for (const page of agentPages) expect(full).toContain(agentMarkdown(page, tailscode));
  });
});
