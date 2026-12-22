import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const folder = resolve(process.cwd(), '.github/workflows');

/// Every line of the site's own workflows that pushes commits, with the file it stands in.
const pushes = readdirSync(folder).flatMap((file) =>
  [...readFileSync(resolve(folder, file), 'utf8').matchAll(/^\s*(git push\b.*)$/gm)].map(
    (match) => `${file}: ${match[1]}`
  )
);

describe('workflows', () => {
  it('push to a branch for a pull request, never to master, whose own commits stop the publish from the monorepo', () => {
    expect(pushes.length).toBeGreaterThan(0);
    expect(pushes.filter((push) => !push.endsWith('git push -u origin "$branch"'))).toEqual([]);
  });
});
