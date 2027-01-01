import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { landingApps } from '../../src/data/landing';

const dist = resolve(process.cwd(), 'dist');
const built = existsSync(join(dist, 'index.html'));

/// Every file under dist, as the absolute paths the site serves them at.
function servedFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? servedFiles(path) : [`/${relative(dist, path)}`];
  });
}

const files = built ? servedFiles(dist) : [];
const fileSet = new Set(files);
const pages = files
  .filter((file) => file.endsWith('/index.html'))
  .map((file) => ({
    route: file.slice(0, -'index.html'.length),
    html: readFileSync(join(dist, file), 'utf8'),
  }));
const routes = new Set(pages.map((page) => page.route));

/// The pathname of every same-site link on a page, without its fragment or query.
const internalLinks = (html: string): string[] =>
  [...html.matchAll(/href="(\/[^"#?]*)/g)]
    .map((match) => match[1])
    .filter((href) => !href.startsWith('//') && !href.startsWith('/api/'));

const decode = (text: string): string =>
  text
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&quot;/g, '"');

/// The markup of a page without its scripts, whose strings can look like tags.
const withoutScripts = (html: string): string => html.replace(/<script[\s\S]*?<\/script>/g, '');

describe.skipIf(!built)('built site', () => {
  it('links every page with the trailing slash its canonical URL has', () => {
    const offenders = pages.flatMap(({ route, html }) =>
      internalLinks(html)
        .filter((href) => !href.endsWith('/') && routes.has(`${href}/`))
        .map((href) => `${route} -> ${href}`)
    );
    expect([...new Set(offenders)].slice(0, 20)).toEqual([]);
  });

  it('has no internal link to a page or file that does not exist', () => {
    const offenders = pages.flatMap(({ route, html }) =>
      internalLinks(html)
        .filter((href) => !routes.has(href) && !fileSet.has(href) && !routes.has(`${href}/`))
        .map((href) => `${route} -> ${href}`)
    );
    expect([...new Set(offenders)].slice(0, 20)).toEqual([]);
  });

  it('keeps every title and description inside what a result page shows', () => {
    const long = pages.flatMap(({ route, html }) => {
      const title = decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '');
      const description = decode(
        html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? ''
      );
      return [
        ...(title.length > 70 ? [`${route} title ${title.length}`] : []),
        ...(description.length > 165 ? [`${route} description ${description.length}`] : []),
      ];
    });
    expect(long).toEqual([]);
  });

  /// The site's own URLs inside a page's JSON-LD, which must be the canonical form.
  const jsonLdSiteUrls = (html: string): string[] =>
    [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap(
      (match) =>
        [
          ...JSON.stringify(JSON.parse(match[1])).matchAll(/"(https:\/\/midgarcorp\.cc[^"]*)"/g),
        ].map((url) => url[1])
    );

  const isNoindex = (html: string): boolean => /<meta name="robots" content="noindex/.test(html);

  const sitePath = (url: string): string => new URL(url).pathname.replace(/index\.html$/, '');

  const served = (path: string): boolean =>
    routes.has(path) || fileSet.has(path) || fileSet.has(`${path}index.html`);

  it('cites only canonical, existing pages in its structured data', () => {
    const offenders = pages.flatMap(({ route, html }) =>
      jsonLdSiteUrls(html)
        .map((url) => url.replace(/[?#].*$/, ''))
        .filter((url) => !served(sitePath(url)))
        .map((url) => `${route} -> ${url}`)
    );
    expect([...new Set(offenders)].slice(0, 20)).toEqual([]);
  });

  it('gives every indexable page a canonical URL and keeps it off noindex pages', () => {
    const offenders = pages.flatMap(({ route, html }) => {
      const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
      if (isNoindex(html)) return canonical ? [`${route} noindex with canonical`] : [];
      return canonical === `https://midgarcorp.cc${route}`
        ? []
        : [`${route} canonical ${canonical}`];
    });
    expect(offenders).toEqual([]);
  });

  it('lists every indexable page in the sitemap and no noindex page', () => {
    const sitemap = readFileSync(join(dist, 'sitemap-0.xml'), 'utf8');
    const listed = new Set(
      [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => sitePath(m[1]))
    );
    const missing = pages
      .filter(({ html }) => !isNoindex(html))
      .map(({ route }) => route)
      .filter((route) => !listed.has(route));
    const noindexed = pages
      .filter(({ route, html }) => isNoindex(html) && listed.has(route))
      .map(({ route }) => route);
    expect({ missing, noindexed }).toEqual({ missing: [], noindexed: [] });
  });

  it('links each page to a Markdown twin that exists', () => {
    const offenders = pages.flatMap(({ route, html }) => {
      const twin = html.match(/<link rel="alternate" type="text\/markdown" href="([^"]*)"/)?.[1];
      return twin && !fileSet.has(twin) ? [`${route} -> ${twin}`] : [];
    });
    expect(offenders).toEqual([]);
    const appPage = pages.find(({ route }) => route === '/flaccy/');
    expect(appPage?.html).toContain('href="/flaccy/index.html.md"');
  });

  it('serves an llms.txt whose site links all resolve', () => {
    const index = readFileSync(join(dist, 'llms.txt'), 'utf8');
    const links = [...index.matchAll(/\]\((https:\/\/midgarcorp\.cc[^)]*)\)/g)].map((m) => m[1]);
    expect(links.length).toBeGreaterThan(20);
    const broken = links.filter((url) => !served(sitePath(url)));
    expect(broken).toEqual([]);
  });

  /// Addresses that moved to a sibling Midgar site: Solar Beam's shared Flybys went to its own
  /// web app, solarbeam.midgarcorp.cc, which serves them from the nasa service. The installers of
  /// Flaccy for Linux, of Flaccy Server for Windows and of tailscode-server are read from their
  /// repositories, beside what they install.
  const siblings = [
    'https://solarbeam.midgarcorp.cc/',
    'https://raw.githubusercontent.com/guitaripod/flaccy/master/linux/get-flaccy.sh',
    'https://raw.githubusercontent.com/guitaripod/flaccy/master/linux/server/packaging/',
    'https://raw.githubusercontent.com/guitaripod/tailscode-server/master/install.sh',
  ];

  it('redirects only to canonical pages and files the site serves, or to a sibling site', () => {
    const offenders = readFileSync(resolve(process.cwd(), 'public/_redirects'), 'utf8')
      .split('\n')
      .map((line) => line.trim().split(/\s+/))
      .filter(([from, , status]) => from && from !== '/*' && status?.startsWith('3'))
      .filter(([, to]) =>
        to.startsWith('https://')
          ? !siblings.some((site) => to.startsWith(site))
          : !served(to.replace(/[?#].*$/, ''))
      )
      .map(([from, to]) => `${from} -> ${to}`);
    expect(offenders).toEqual([]);
  });

  it('keeps Cloudflare from rewriting mailto links into email-protection links that 404', () => {
    const offenders = pages
      .filter(
        ({ html }) =>
          !/<body[^>]*>\s*<!--email_off-->[\s\S]*<!--\/email_off-->\s*<\/body>/.test(html)
      )
      .map(({ route }) => route);
    expect(offenders).toEqual([]);
  });

  it('shows the Smart App Banner only on pages of apps live on the App Store', () => {
    const banners = pages
      .filter(({ html }) => html.includes('name="apple-itunes-app"'))
      .map(({ route }) => route);
    expect(banners).toContain('/flaccy/');
    expect(banners).not.toContain('/');
    expect(banners).not.toContain('/apps/');
  });

  it('names the app in the one h1 of every app landing page', () => {
    const offenders = landingApps.flatMap((app) => {
      const page = pages.find(({ route }) => route === `/${app.slug}/`);
      const headings = [...(page?.html ?? '').matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) =>
        decode(m[1].replace(/<[^>]+>/g, '')).trim()
      );
      return headings.length === 1 && headings[0] === app.shortName
        ? []
        : [`/${app.slug}/ ${JSON.stringify(headings)}`];
    });
    expect(offenders).toEqual([]);
  });

  it('marks up breadcrumbs and ratings only where readers can see them', () => {
    const offenders = pages.flatMap(({ route, html }) => {
      const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
        .map((m) => m[1])
        .join('');
      return [
        ...(ld.includes('"BreadcrumbList"') && !html.includes('aria-label="Breadcrumb"')
          ? [`${route} breadcrumb`]
          : []),
        ...(ld.includes('"AggregateRating"') && !/aria-label="Rated [0-9.]+ out of 5/.test(html)
          ? [`${route} rating`]
          : []),
      ];
    });
    expect(offenders).toEqual([]);
  });

  it('gives every id to one element of a page and points every in-page link at one that exists', () => {
    const offenders = pages.flatMap(({ route, html }) => {
      const markup = withoutScripts(html);
      const ids = [...markup.matchAll(/<[a-z][^>]*?\sid="([^"]+)"/g)].map((m) => m[1]);
      const known = new Set(ids);
      const twice = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))].map(
        (id) => `${route} has two #${id}`
      );
      const dead = [...markup.matchAll(/href="#([^"]+)"/g)]
        .map((m) => decode(m[1]))
        .filter((id) => !known.has(id) && !known.has(decodeURIComponent(id)))
        .map((id) => `${route} -> #${id}`);
      return [...twice, ...new Set(dead)];
    });
    expect(offenders.slice(0, 20)).toEqual([]);
  });

  it('sets no space between a link and the punctuation after it', () => {
    const offenders = pages.flatMap(({ route, html }) => {
      const markup = withoutScripts(html);
      return [...markup.matchAll(/<\/a>\s+[.,;:!?)](?=[\s<])/g)].map(
        (m) => `${route}: ${markup.slice(Math.max(0, m.index - 40), m.index + 8)}`
      );
    });
    expect(offenders.slice(0, 20)).toEqual([]);
  });

  it('ships no scoped-style escape that reached the browser as text', () => {
    const offenders = files
      .filter((file) => file.endsWith('.css'))
      .filter((file) => readFileSync(join(dist, file), 'utf8').includes(':global('))
      .concat(pages.filter(({ html }) => html.includes(':global(')).map(({ route }) => route));
    expect(offenders).toEqual([]);
  });

  it('starts no video by itself: each waits until it is on screen', () => {
    const offenders = pages
      .filter(({ html }) => /<video[^>]*\sautoplay/.test(html))
      .map(({ route }) => route);
    expect(offenders).toEqual([]);
  });

  it('serves the icon browsers ask for without being told', () => {
    expect(fileSet.has('/favicon.ico')).toBe(true);
  });

  it('shows no picture or clip that lives on another site', () => {
    const offenders = pages.flatMap(({ route, html }) =>
      [...withoutScripts(html).matchAll(/<(?:img|source|video|audio|iframe)\b[^>]*>/g)]
        .flatMap(([tag]) => [...tag.matchAll(/\s(?:src|srcset|poster)="([^"]*)"/g)])
        .filter(([, address]) => /(?:^|,\s*)(?:https?:)?\/\//.test(address))
        .map(([, address]) => `${route} ${address}`)
    );
    expect([...new Set(offenders)].slice(0, 20)).toEqual([]);
  });

  /// The width and height a PNG's own header gives.
  const pngSize = (file: string): string => {
    const header = readFileSync(join(dist, file)).subarray(16, 24);
    return `${header.readUInt32BE(0)}x${header.readUInt32BE(4)}`;
  };

  it('gives every page a share card of the size it declares', () => {
    const meta = (html: string, property: string): string =>
      html.match(new RegExp(`<meta property="${property}" content="([^"]*)"`))?.[1] ?? '';
    const offenders = pages.flatMap(({ route, html }) => {
      const card = sitePath(meta(html, 'og:image'));
      const declared = `${meta(html, 'og:image:width')}x${meta(html, 'og:image:height')}`;
      if (!fileSet.has(card)) return [`${route} has no card at ${card}`];
      return card.endsWith('.png') && pngSize(card) !== declared
        ? [`${route} says ${declared}, ${card} is ${pngSize(card)}`]
        : [];
    });
    expect(offenders).toEqual([]);
  });

  const styles = files
    .filter((file) => file.endsWith('.css'))
    .map((file) => readFileSync(join(dist, file), 'utf8'))
    .concat(pages.map(({ html }) => html))
    .join('');

  it('serves only faces a page is drawn in, and preloads only faces it serves', () => {
    const faces = files.filter((file) => file.startsWith('/fonts/'));
    expect(faces.length).toBeGreaterThan(0);
    expect(faces.filter((face) => !styles.includes(`url(${face})`))).toEqual([]);
    const preloaded = pages.flatMap(({ html }) =>
      [...html.matchAll(/<link rel="preload"[^>]*href="([^"]*\.woff2)"/g)].map((m) => m[1])
    );
    expect([...new Set(preloaded)].filter((face) => !fileSet.has(face))).toEqual([]);
  });

  it('holds the place of every web face with a system face scaled to its width', () => {
    const name = (family: string) => family.trim().replace(/["']/g, '');
    const webFaces = new Set(
      [...styles.matchAll(/@font-face\s*\{([^}]*)\}/g)]
        .filter(([, rule]) => rule.includes('url('))
        .map(([, rule]) => name(/font-family:([^;]*)/.exec(rule)?.[1] ?? ''))
    );
    const stacks = [...styles.matchAll(/(?:font-family|--display):([^;}]*)/g)]
      .map(([, stack]) => stack.split(',').map(name))
      .filter(([first, next]) => webFaces.has(first) && next !== undefined);
    expect(webFaces.size).toBeGreaterThan(5);
    expect(stacks.length).toBeGreaterThan(5);
    expect(stacks.filter(([first, next]) => !next.endsWith(` as ${first}`))).toEqual([]);
  });

  it('opens each page with a display face of its own by asking for that face first', () => {
    const own = ['crucible', 'flaccy', 'masterofflags', 'solarbeam', 'tailscode'];
    const offenders = own.filter((slug) => {
      const html = pages.find(({ route }) => route === `/${slug}/`)?.html ?? '';
      const faces = [...html.matchAll(/<link rel="preload"[^>]*href="(\/fonts\/[^"]*)"/g)];
      return faces.every(([, face]) => face.includes('jetbrains-mono'));
    });
    expect(offenders).toEqual([]);
  });

  it('shows the Seerr commands whole, wrapping where a slash allows it', () => {
    const html = pages.find(({ route }) => route === '/crucible/seerr/')?.html ?? '';
    const boxes = [...html.matchAll(/data-copy="[^"]*"[^>]*>\s*<code class="([^"]*)"/g)];
    expect(boxes.length).toBeGreaterThan(3);
    expect(boxes.filter(([, classes]) => !classes.includes('whitespace-pre-wrap'))).toEqual([]);
    expect(html).toContain('~/<wbr>seerr/<wbr>config');
  });

  it('leaves the numbers of the flag quiz to readers without scripts', () => {
    const html = pages.find(({ route }) => route === '/masterofflags/')?.html ?? '';
    const numbers = [...html.matchAll(/<span class="quiz-index"[^>]*>/g)].map(([tag]) => tag);
    expect(numbers.length).toBeGreaterThan(0);
    expect(numbers.filter((tag) => !tag.includes('data-quiz-static'))).toEqual([]);
  });

  it('keeps the name of the Blackwall axis clear of the numbers above it', () => {
    const html = pages.find(({ route }) => route === '/blackwall/')?.html ?? '';
    const heights = (name: string) =>
      [...html.matchAll(/<text x="[^"]*" y="([^"]*)" text-anchor="middle" class="([^"]*)"/g)]
        .filter(([, , classes]) => classes.includes(name))
        .map(([, y]) => Number(y));
    const ticks = heights('bw-tick');
    expect(ticks.length).toBeGreaterThan(1);
    expect(Math.min(...heights('bw-axis')) - Math.max(...ticks)).toBeGreaterThanOrEqual(16);
  });
});
