#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const libra = process.argv[2] ?? path.join(root, '..', '..', 'ops', 'libra', 'src');

const MASK_WIDTH = 720;
const MASK_HEIGHT = 284;
const CELL = 5;
const LAND_SHARE = 0.45;

const mask = fs.readFileSync(path.join(libra, 'data', 'world.bin'));
const isLand = (x, y) => {
  const index = y * MASK_WIDTH + (x % MASK_WIDTH);
  return y < MASK_HEIGHT && (mask[index >> 3] & (0x80 >> index % 8)) !== 0;
};

/** How much of the cell whose left edge is at pixel `left` and top edge at `top` is land, 0 to 1. */
function landShare(left, top) {
  let land = 0;
  for (let y = top; y < top + CELL; y++)
    for (let x = left; x < left + CELL; x++) if (isLand(x, y)) land++;
  return land / (CELL * CELL);
}

/** The land as rows of dots, every other row shifted by half a dot, as one SVG path. */
function landPath() {
  const dots = [];
  for (let row = 0; row * CELL < MASK_HEIGHT; row++) {
    const shift = row % 2 === 0 ? 0 : 0.5;
    for (let column = 0; column < MASK_WIDTH / CELL; column++) {
      if (landShare(Math.floor((column + shift) * CELL), row * CELL) >= LAND_SHARE)
        dots.push(`M${column + shift + 0.5} ${row + 0.5}h.01`);
    }
  }
  return dots.join('');
}

/** Every country of Libra's table that has a place: its code, then its name, latitude and longitude. */
function countries() {
  const source = fs.readFileSync(path.join(libra, 'countries.rs'), 'utf8');
  const entry =
    /alpha2: "([A-Z]{2})",\s*alpha3: "[A-Z]{3}",\s*name: "([^"]+)",\s*place: (?:Some\(\((-?[\d.]+), (-?[\d.]+)\)\)|None)/g;
  return Object.fromEntries(
    [...source.matchAll(entry)].map(([, code, name, lat, lon]) => [
      code,
      lat === undefined ? { name } : { name, lat: Number(lat), lon: Number(lon) },
    ])
  );
}

const width = MASK_WIDTH / CELL;
const height = Math.ceil(MASK_HEIGHT / CELL);
fs.writeFileSync(
  path.join(root, 'public', 'world-dots.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"><path d="${landPath()}" fill="none" stroke="#000" stroke-width=".62" stroke-linecap="round"/></svg>\n`
);
fs.writeFileSync(
  path.join(root, 'src', 'data', 'countries.json'),
  `${JSON.stringify(countries(), null, 2)}\n`
);
console.log(
  `✓ World map: ${width} by ${height} dots, ${Object.keys(countries()).length} countries`
);
