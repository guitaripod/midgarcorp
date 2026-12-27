#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/// The asteroids passing the Earth in the coming days, for the count on Solar Beam's page, from JPL's list of close
/// approaches. The site is built anew every day, and a pass is known days ahead, so the page asks nobody for it.

const OUT = path.join(process.cwd(), 'src', 'data', 'solarbeam-passes.json');
const AU = 149597870.7;
const REACH = 0.0135;
const LIST = `https://ssd-api.jpl.nasa.gov/cad.api?date-min=now&date-max=%2B21&dist-max=${REACH}&sort=date`;

/// JPL's rows as the page wants them. Its times are "2026-Dec-29 12:20", in the Earth's own time, which is about a
/// minute ahead of UTC and written down as that.
export function passesFrom({ fields, data }) {
  const at = Object.fromEntries(fields.map((name, i) => [name, i]));
  return (data ?? [])
    .map((row) => ({
      name: row[at.des],
      at: new Date(`${row[at.cd].replace(/-/g, ' ')} UTC`).toISOString(),
      km: Math.round((Number(row[at.dist]) * AU) / 1000) * 1000,
      speed: Math.round(Number(row[at.v_rel]) * 10) / 10,
    }))
    .filter(({ name, km, speed }) => name && km > 0 && speed > 0);
}

async function main() {
  const answer = await fetch(LIST, { signal: AbortSignal.timeout(20000) });
  if (!answer.ok) throw new Error(`${answer.status} ${answer.statusText}`);
  const passes = passesFrom(await answer.json());
  if (!passes.length) throw new Error('an empty list');
  fs.writeFileSync(OUT, JSON.stringify(passes, null, 2) + '\n');
  console.log(`✓ asteroids: ${passes.length} passes`);
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  main().catch((error) => {
    console.log(`! asteroid passes: ${error.message}, keeping the committed list`);
    process.exit(0);
  });
