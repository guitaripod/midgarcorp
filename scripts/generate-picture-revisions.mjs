#!/usr/bin/env node
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/// The folders of `public/` whose files are replaced under the same names.
const FOLDERS = ['screenshots', 'duo', 'solid'];

/// Every picture and clip in those folders by its address, with the start of its SHA-256 as its
/// revision. Downscaled copies (`<name>@<width>.webp`) are left out: they carry their original's.
export function pictureRevisions(publicDir) {
  const addresses = FOLDERS.flatMap((folder) =>
    fs
      .readdirSync(path.join(publicDir, folder), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) =>
        path.relative(publicDir, path.join(entry.parentPath ?? entry.path, entry.name))
      )
  )
    .filter((file) => !/@\d+\.\w+$/.test(file))
    .sort();
  return Object.fromEntries(
    addresses.map((file) => [
      `/${file}`,
      createHash('sha256')
        .update(fs.readFileSync(path.join(publicDir, file)))
        .digest('hex')
        .slice(0, 8),
    ])
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const revisions = pictureRevisions(path.join(process.cwd(), 'public'));
  fs.writeFileSync(
    path.join(process.cwd(), 'src', 'data', 'picture-revisions.json'),
    JSON.stringify(revisions, null, 2) + '\n'
  );
  console.log(`✓ picture revisions: ${Object.keys(revisions).length} files`);
}
