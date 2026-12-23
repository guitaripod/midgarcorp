#!/usr/bin/env node

import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { DEPLOYED_URL, RATINGS_URL, isUsable, newestOf } from '../src/lib/world-ratings.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, '..', 'src', 'data', 'ratings.json');
const ATTEMPTS = 3;

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A usable copy of the ratings from `url`, asked for up to three times, or null. */
export async function read(url, wait = 2000) {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error(`answered ${response.status}`);
      const ratings = await response.json();
      if (!isUsable(ratings)) throw new Error('does not have the expected shape');
      return ratings;
    } catch (error) {
      console.warn(`Ratings, attempt ${attempt} of ${ATTEMPTS}: ${url}: ${error.message}`);
      if (/answered 4/.test(error.message)) return null;
      if (attempt < ATTEMPTS) await pause(wait * attempt);
    }
  }
  return null;
}

/**
 * Writes the newest of the service's ratings, the ones the last deploy shows and the committed ones
 * to `out`, and returns them. `out` is left alone when neither address has anything newer.
 */
export async function refresh(urls = [RATINGS_URL, DEPLOYED_URL], out = OUT, wait = 2000) {
  const committed = JSON.parse(await fs.readFile(out, 'utf8').catch(() => 'null'));
  const fetched = await Promise.all(urls.map((url) => read(url, wait)));
  const newest = newestOf([committed, ...fetched]);
  if (newest === null) throw new Error('no usable copy of the ratings anywhere');
  if (newest !== committed) await fs.writeFile(out, `${JSON.stringify(newest, null, 2)}\n`);
  return newest;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ratings = await refresh();
  console.log(`✓ Ratings: ${Object.keys(ratings.apps).length} apps, read ${ratings.generated_at}`);
}
