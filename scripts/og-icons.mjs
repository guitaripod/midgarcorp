import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const SOLID = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'solid');

/// The models of `tools/icons` in rows of `across`, as layers for a share card: `side` wide each, `gap` apart, the
/// first at (`x`, `y`). Each casts a soft shadow on the card.
export async function iconLayers(names, { x, y, side, gap, across }) {
  const air = Math.round(side * 0.3);
  const icons = await Promise.all(names.map((name) => standing(name, side, air)));
  return icons.map((input, i) => ({
    input,
    left: x + (i % across) * (side + gap) - air,
    top: y + Math.floor(i / across) * (side + gap) - air,
  }));
}

/// One model over its shadow, with `air` around it for the shadow to fade in.
async function standing(name, side, air) {
  const wide = side + air * 2;
  const icon = await sharp(path.join(SOLID, `${name}.webp`))
    .resize(side, side)
    .png()
    .toBuffer();
  const shadow = Buffer.from(
    `<svg width="${wide}" height="${wide}" xmlns="http://www.w3.org/2000/svg"><defs><filter id="soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${side * 0.07}"/></filter></defs><rect x="${air + side * 0.06}" y="${air + side * 0.12}" width="${side * 0.88}" height="${side * 0.9}" rx="${side * 0.24}" fill="#000" opacity="0.6" filter="url(#soft)"/></svg>`
  );
  return sharp(shadow)
    .composite([{ input: icon, left: air, top: air }])
    .png()
    .toBuffer();
}

/// Every app as `/apps` shows it, those with the most work first.
export const EVERY_APP = [
  'tailscode',
  'flaccy',
  'crucible',
  'pixiepocket',
  'dreameater',
  'appofthedead',
  'embr',
  'solarbeam',
  'masterofflags',
  'psywave',
  'psybeam',
  'payday',
  'masterofinventory',
  'helia',
  'doublekick',
  'livingdex',
];
