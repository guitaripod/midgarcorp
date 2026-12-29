import { createCanvas, loadImage } from 'canvas';
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const root = path.join(__dirname, '..');
const readJSON = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const { apps } = readJSON('src/data/apps.json');
const facts = readJSON('src/data/landing-facts.json').apps;
const work = readJSON('src/data/app-work.json');

const WIDTH = 1200;
const HEIGHT = 630;
const LEFT = 80;
const ICONS_PER_ROW = 8;
const ICON_GAP = 24;
const ICON = Math.floor((WIDTH - 2 * LEFT - (ICONS_PER_ROW - 1) * ICON_GAP) / ICONS_PER_ROW);
const ICON_ROWS = 2;
const MONO = 'Menlo, Monaco, "Courier New", monospace';

const onStore = new Set(apps.map((app) => app.appStoreUrl.match(/id(\d+)/)?.[1]));

/// src/lib/work.ts's workScore without the recency term, so the card shows the apps in the order
/// the home page does.
const workScore = ({ slug }) => {
  const { commitCount = 0, releaseCount = 0 } = work[slug] ?? {};
  return 2 * Math.log(1 + commitCount) + 2.5 * Math.log(1 + releaseCount);
};

const shown = facts
  .filter((app) => app.iconLocal && onStore.has(String(app.trackId)))
  .sort((a, b) => workScore(b) - workScore(a))
  .slice(0, ICONS_PER_ROW * ICON_ROWS);

/// An icon with the rounded corners it has on a Home Screen, as a picture the canvas can draw.
async function roundedIcon({ iconLocal }) {
  const mask = `<svg width="${ICON}" height="${ICON}"><rect width="${ICON}" height="${ICON}" rx="${Math.round(ICON * 0.22)}"/></svg>`;
  const png = await sharp(path.join(root, 'public', iconLocal))
    .resize(ICON, ICON)
    .composite([{ input: Buffer.from(mask), blend: 'dest-in' }])
    .png()
    .toBuffer();
  return loadImage(png);
}

const canvas = createCanvas(WIDTH, HEIGHT);
const ctx = canvas.getContext('2d');

ctx.fillStyle = '#0d1117';
ctx.fillRect(0, 0, WIDTH, HEIGHT);

ctx.font = `bold 66px ${MONO}`;
ctx.fillStyle = '#e6edf3';
ctx.fillText('I make apps for iPhone,', LEFT, 130);
ctx.fillText('Mac and Linux.', LEFT, 210);

ctx.fillStyle = '#33ff66';
ctx.fillRect(LEFT + ctx.measureText('Mac and Linux.').width + 14, 158, 30, 58);

const icons = await Promise.all(shown.map(roundedIcon));
icons.forEach((icon, index) => {
  const column = index % ICONS_PER_ROW;
  const row = Math.floor(index / ICONS_PER_ROW);
  ctx.drawImage(icon, LEFT + column * (ICON + ICON_GAP), 276 + row * (ICON + ICON_GAP));
});

ctx.font = `24px ${MONO}`;
ctx.fillStyle = '#9198a1';
ctx.fillText('midgarcorp.cc', LEFT, HEIGHT - 48);

fs.writeFileSync(path.join(root, 'public', 'og-image.png'), canvas.toBuffer('image/png'));
console.log('✓ Generated og-image.png');
