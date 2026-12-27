#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/// The launches just ahead and how many are known, for Solar Beam's pages, out of the file the app's own Timeline
/// reads. The app has it anew every ten minutes; the site is built anew every day, so its list is a day old at most.

const OUT = path.join(process.cwd(), 'src', 'data', 'solarbeam-launches.json');
const LIST = 'https://solar-beam-timeline.midgarcorp.cc/v1/en.bin';
const DAYS = 45;
const MOST = 12;

/// What the pages say of the feed: the next launches whose hour is set, and what stands behind them.
export function launchesFrom({ items }, now) {
  const ahead = items.filter(({ time }) => Date.parse(time) > now);
  const kinds = (key) => new Set(ahead.map((item) => item[key]).filter(Boolean)).size;
  const near = ahead
    .filter(
      ({ kind, precision, time }) =>
        kind === 'launch' &&
        ['minute', 'hour'].includes(precision) &&
        Date.parse(time) < now + DAYS * 864e5
    )
    .sort((a, b) => Date.parse(a.time) - Date.parse(b.time))
    .slice(0, MOST);
  return {
    ahead: ahead.length,
    makers: kinds('who'),
    countries: kinds('country'),
    next: near.map(({ title, line = '', vehicle = '', who = '', place = '', time }) => ({
      title,
      line,
      vehicle,
      who,
      place,
      at: new Date(time).toISOString(),
    })),
  };
}

async function main() {
  const answer = await fetch(LIST, { signal: AbortSignal.timeout(20000) });
  if (!answer.ok) throw new Error(`${answer.status} ${answer.statusText}`);
  const launches = launchesFrom(await answer.json(), Date.now());
  if (!launches.next.length || launches.countries < 5) throw new Error('hardly anything in it');
  fs.writeFileSync(OUT, JSON.stringify(launches, null, 2) + '\n');
  console.log(`✓ launches: ${launches.ahead} ahead, ${launches.next.length} with their hour`);
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  main().catch((error) => {
    console.log(`! launches: ${error.message}, keeping the committed list`);
    process.exit(0);
  });
