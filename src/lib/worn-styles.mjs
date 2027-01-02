import { readFile, writeFile } from 'node:fs/promises';

/// The pages whose visitors mostly come from elsewhere and see only that one, for whom a stylesheet of its own is one
/// more way to the server and back before anything shows.
const PAGES = ['solarbeam/index.html', 'crucible/index.html'];

const SHEET = /<link\b[^>]*\brel="stylesheet"[^>]*>/g;
const HREF = /\bhref="(\/_astro\/[^"]+\.css)"/;

/// Puts the site's own stylesheets into a page, each in the place of its link. `read` gives what a stylesheet says.
export async function wearing(html, read) {
  const sheets = new Map();
  for (const [link] of html.matchAll(SHEET)) {
    const href = HREF.exec(link)?.[1];
    if (href) sheets.set(link, `<style>${(await read(href)).trim()}</style>`);
  }
  return html.replace(SHEET, (link) => sheets.get(link) ?? link);
}

/// The step of the build that does so.
export const wornStyles = () => ({
  name: 'worn-styles',
  hooks: {
    'astro:build:done': async ({ dir }) => {
      const read = (href) => readFile(new URL(`.${href}`, dir), 'utf8');
      for (const page of PAGES) {
        const file = new URL(page, dir);
        await writeFile(file, await wearing(await readFile(file, 'utf8'), read));
      }
    },
  },
});
