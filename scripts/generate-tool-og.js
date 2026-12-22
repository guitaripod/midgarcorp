#!/usr/bin/env node

import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');

const mono = "ui-monospace, 'DejaVu Sans Mono', Menlo, Monaco, 'Courier New', monospace";
const W = 1200;
const H = 630;

/// The tools that have a page and a picture of their own window. `picture.crop` cuts a window out of a picture that
/// carries a shadow around it.
const TOOLS = [
  {
    slug: 'recview',
    cwd: '~/Clips',
    prompt: 'rec --toggle',
    tagline: 'review it the second it ends',
    accent: '#619eeb',
    lines: [
      'trim · crop · loop the selection',
      'cut · 9:16 · webp · ≤10 MB',
      'H.264 + AAC-LC, upload-ready',
    ],
    stats: 'GTK4 · libmpv · NVENC · GPL-3.0 · cargo install recview',
    picture: { file: 'recview-window.png', x: 690, y: 176, w: 440, h: 326 },
  },
  {
    slug: 'imago',
    cwd: '~/downloads',
    prompt: 'imago get instagram.com/<user>/',
    tagline: 'archive whole Instagram profiles',
    accent: '#e1306c',
    lines: [
      'photos · reels · full carousels',
      'weekly sync, no duplicates',
      'log in with one command',
    ],
    stats: 'Rust · MIT · Linux and macOS · paru -S imago',
    picture: {
      file: 'imago-terminal.webp',
      crop: { left: 80, top: 80, width: 980, height: 620 },
      x: 640,
      y: 196,
      w: 490,
      h: 310,
    },
  },
];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/// The terminal card without its picture: window chrome, a prompt, the tool's name and line, what it does, and what
/// it is made of.
function card({ cwd, prompt, slug, tagline, accent, lines, stats, picture }) {
  const rows = lines
    .map(
      (line, i) =>
        `<text x="80" y="${330 + i * 46}" xml:space="preserve"><tspan class="accent">&gt; </tspan><tspan class="row">${esc(line)}</tspan></text>`
    )
    .join('\n  ');
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <style>
    text { font-family: ${mono}; }
    .chrome { fill: #9198a1; font-size: 20px; }
    .prompt { fill: #9198a1; font-size: 24px; }
    .green { fill: #33ff66; }
    .accent { fill: ${accent}; }
    .title { fill: #33ff66; font-size: 62px; font-weight: bold; }
    .tagline { fill: #e6edf3; font-size: 27px; }
    .row { fill: #c9d1d9; font-size: 26px; }
    .stats { fill: #ffb000; font-size: 24px; }
  </style>
  <rect width="${W}" height="${H}" fill="#0d1117"/>
  <rect x="40" y="40" width="${W - 80}" height="${H - 80}" rx="10" fill="#0d1117" stroke="#2d333b" stroke-width="2"/>
  <rect x="40" y="40" width="${W - 80}" height="48" rx="10" fill="#161b22"/>
  <rect x="40" y="72" width="${W - 80}" height="16" fill="#161b22"/>
  <circle cx="70" cy="64" r="7" fill="#ff7b72"/>
  <circle cx="94" cy="64" r="7" fill="#ffb000"/>
  <circle cx="118" cy="64" r="7" fill="#33ff66"/>
  <text x="150" y="71" class="chrome">guitaripod@midgar: ${esc(cwd)}</text>

  <text x="80" y="152" class="prompt" xml:space="preserve"><tspan class="green">$ </tspan>${esc(prompt)}</text>
  <text x="78" y="228" class="title">${esc(slug)}</text>
  <text x="80" y="272" class="tagline">${esc(tagline)}</text>

  ${rows}

  <rect x="${picture.x - 2}" y="${picture.y - 2}" width="${picture.w + 4}" height="${picture.h + 4}" rx="8" fill="#161b22" stroke="#2d333b" stroke-width="2"/>

  <text x="80" y="556" class="stats">${esc(stats)}</text>
</svg>`;
}

try {
  const sharp = (await import('sharp')).default;
  const outDir = path.join(ROOT, 'public', 'og');
  await fs.mkdir(outDir, { recursive: true });
  for (const tool of TOOLS) {
    const { file, crop, x, y, w, h } = tool.picture;
    const source = sharp(path.join(ROOT, 'public', file));
    const picture = await (crop ? source.extract(crop) : source)
      .resize(w, h, { fit: 'cover', position: 'top' })
      .png()
      .toBuffer();
    const png = await sharp(Buffer.from(card(tool)))
      .composite([{ input: picture, top: y, left: x }])
      .png()
      .toBuffer();
    await fs.writeFile(path.join(outDir, `${tool.slug}.png`), png);
    console.log(`✓ ${tool.slug} OG image generated at: public/og/${tool.slug}.png (${W}x${H})`);
  }
} catch (error) {
  console.error('Error generating tool OG images:', error);
  process.exit(1);
}
