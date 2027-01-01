#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const SOURCE =
  'https://raw.githubusercontent.com/guitaripod/crucible-guides/master/data/guides.json';
const OUT = path.join(process.cwd(), 'src', 'data', 'crucible-guides.json');

/// What the filler pages show of a published bundle: every episode's number, title, air date and kind, and the stretches that retell
/// a film. The evidence stays in the dataset, which the pages link to.
function pageData(bundle) {
  return {
    generated: bundle.generated,
    shows: bundle.shows
      .map((show) => ({
        slug: show.slug,
        title: show.title,
        retold: (show.ranges ?? []).map(({ from, to, retells }) => ({ from, to, retells })),
        episodes: show.episodes.map(({ n, title, aired, kind }) => ({ n, title, aired, kind })),
      }))
      .sort((a, b) => a.episodes[0].aired.localeCompare(b.episodes[0].aired)),
  };
}

try {
  const response = await fetch(SOURCE, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
  const data = pageData(await response.json());
  if (!data.shows.length || data.shows.some((show) => !show.episodes.length))
    throw new Error('a show without episodes');
  fs.writeFileSync(OUT, `${JSON.stringify(data)}\n`);
  console.log(`crucible guides: ${data.shows.length} shows of ${data.generated}`);
} catch (error) {
  console.warn(`crucible guides: kept the committed copy (${error.message})`);
}
