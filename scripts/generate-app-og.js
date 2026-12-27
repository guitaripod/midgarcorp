#!/usr/bin/env node
import { createCanvas, loadImage } from 'canvas';
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { MIN_RATINGS, clauses, standing, tagline } from '../src/lib/share-card.mjs';
import { withWorldRating } from '../src/lib/world-ratings.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

const ratings = JSON.parse(fs.readFileSync(path.join(root, 'src/data/ratings.json'), 'utf8'));
const facts = JSON.parse(
  fs.readFileSync(path.join(root, 'src/data/landing-facts.json'), 'utf8')
).apps.map((app) => withWorldRating(app, ratings));

const W = 1200;
const H = 630;
const BG = '#0d1117';
const PANEL = '#161b22';
const TITLEBAR = '#1c2128';
const BORDER = '#2d333b';
const TEXT = '#e6edf3';
const MUTED = '#9198a1';
const FAINT = '#7d8590';
const GREEN = '#33ff66';
const AMBER = '#ffb000';
const RED = '#ff7b72';
const MONO = 'Menlo, Monaco, "DejaVu Sans Mono", monospace';
const SANS = '"Helvetica Neue", Helvetica, Arial, "DejaVu Sans", sans-serif';

const outDir = path.join(root, 'public', 'og');
fs.mkdirSync(outDir, { recursive: true });

function readContent(slug) {
  const p = path.join(root, 'src/data/landing', `${slug}.json`);
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/// The red, green and blue of a `#rgb` or `#rrggbb` color.
function rgb(hex) {
  const m = hex.replace('#', '');
  const n = m.length === 3 ? [...m].map((c) => c + c).join('') : m;
  return [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16));
}

/// A repeatable stream of numbers from 0 to 1, so a card drawn twice is the same file.
function randomStream(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/// Paints the panel's ground: its own color with soft lights in the app's accent, each fading out from (`x`, `y`)
/// over `rx` by `ry`. Every pixel is worked out in full precision and rounded with a grain of noise, because a canvas
/// gradient this faint shows its eight-bit steps as rings.
function paintGround(ctx, x, y, w, h, accent, lights) {
  const image = ctx.getImageData(x, y, w, h);
  const base = rgb(PANEL);
  const tint = rgb(accent);
  const random = randomStream(20260101);
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      let strength = 0;
      for (const light of lights) {
        const reach = Math.hypot((x + px - light.x) / light.rx, (y + py - light.y) / light.ry);
        if (reach < 1) strength += light.strength * (1 - reach * reach) ** 2;
      }
      const grain = random() - 0.5;
      const i = (py * w + px) * 4;
      for (let c = 0; c < 3; c++) {
        image.data[i + c] = Math.round(base[c] + (tint[c] - base[c]) * strength + grain);
      }
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, x, y);
}

function wrapText(ctx, text, maxWidth, maxLines) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  let dropped = false;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = words[i];
      if (lines.length === maxLines) {
        line = '';
        dropped = true;
        break;
      }
    } else {
      line = test;
    }
  }
  if (line) {
    if (lines.length < maxLines) lines.push(line);
    else dropped = true;
  }
  if (lines.length) {
    let last = lines[lines.length - 1];
    const overflow = ctx.measureText(last).width > maxWidth;
    if (overflow || dropped) {
      while (last.length && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
      lines[lines.length - 1] = `${last}…`;
    }
  }
  return lines;
}

/// Wraps like `wrapText` with lines of an even length: the narrowest measure that takes no more lines than the
/// widest one, so a headline never leaves a single word on its last line.
function wrapEvenly(ctx, text, maxWidth, maxLines) {
  const lines = wrapText(ctx, text, maxWidth, maxLines);
  if (lines.length < 2) return lines;
  let best = lines;
  for (let width = maxWidth - 12; width > maxWidth * 0.4; width -= 12) {
    const tighter = wrapText(ctx, text, width, maxLines + 1);
    if (tighter.length > lines.length || tighter.at(-1).endsWith('…')) break;
    best = tighter;
  }
  return best;
}

/// The most of a sentence that fits on one line and still ends where a clause does. Only a sentence without such a
/// place is cut mid-way, with an ellipsis.
function fitClause(ctx, text, maxWidth) {
  const fitting = clauses(text).find((part) => ctx.measureText(part).width <= maxWidth);
  return fitting ?? wrapText(ctx, text, maxWidth, 1)[0] ?? '';
}

async function loadShotPng(absWebp) {
  const buf = await sharp(absWebp).png().toBuffer();
  return loadImage(buf);
}

/// Draws a screenshot in its box: a framed device as it is, a store panel as the poster it is.
async function drawShot(ctx, shot, { x, y, w, h }, radius) {
  const image = await loadShotPng(path.join(root, 'public', shot.src.replace(/^\//, '')));
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 18;
  if (shot.framed) {
    ctx.drawImage(image, x, y, w, h);
    ctx.restore();
    return;
  }
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.restore();
  ctx.save();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.clip();
  ctx.drawImage(image, x, y, w, h);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  roundRectPath(ctx, x + 0.5, y + 0.5, w - 1, h - 1, radius);
  ctx.stroke();
}

async function generate(app) {
  const content = readContent(app.slug);
  if (!content) return;
  const accent = content.accentColor || app.primaryColor || GREEN;

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 4) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(0, y, W, 1);
  }

  // terminal window
  const tx = 52;
  const ty = 52;
  const tw = W - 104;
  const th = H - 104;
  ctx.fillStyle = PANEL;
  roundRectPath(ctx, tx, ty, tw, th, 14);
  ctx.fill();
  ctx.strokeStyle = BORDER;
  ctx.lineWidth = 2;
  roundRectPath(ctx, tx, ty, tw, th, 14);
  ctx.stroke();
  ctx.fillStyle = TITLEBAR;
  roundRectPath(ctx, tx, ty, tw, 44, 14);
  ctx.fill();
  ctx.fillStyle = TITLEBAR;
  ctx.fillRect(tx, ty + 22, tw, 22);
  [RED, AMBER, GREEN].forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(tx + 26 + i * 24, ty + 22, 6.5, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = FAINT;
  ctx.font = `15px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText(`guitaripod@midgar: ~/apps/${app.slug}`, W / 2, ty + 27);
  ctx.textAlign = 'left';

  const contentTop = ty + 44;
  const padX = tx + 52;

  const shotKey = ['iphone', 'tv', 'mac', 'ipad'].find((k) => app.screenshots[k]?.length);
  const shot = shotKey && (app.ogShot ?? app.screenshots[shotKey][0]);
  const portrait = !shot || shot.h >= shot.w;
  const boxH = portrait ? th - 100 : 272;
  const boxW = shot ? (shot.w * boxH) / shot.h : 0;
  const box = {
    x: tx + tw - 48 - boxW,
    y: contentTop + (th - 44 - boxH) / 2,
    w: boxW,
    h: boxH,
  };
  const rightEdge = shot ? box.x - 40 : tx + tw - 52;

  const ground = createCanvas(W, H);
  paintGround(ground.getContext('2d'), tx, ty + 44, tw, th - 44, accent, [
    { x: tx + tw * 0.14, y: ty + th * 0.34, rx: tw * 0.55, ry: th * 0.95, strength: 0.12 },
    {
      x: box.x + box.w / 2,
      y: box.y + box.h / 2,
      rx: box.w * 1.7,
      ry: box.h * 0.95,
      strength: 0.38,
    },
  ]);
  ctx.save();
  roundRectPath(ctx, tx + 1, ty + 44, tw - 2, th - 45, 13);
  ctx.clip();
  ctx.drawImage(ground, 0, 0);
  ctx.restore();
  if (shot) await drawShot(ctx, shot, box, portrait ? 18 : 12);

  const leftMax = rightEdge - padX;

  // icon
  let cursorY = contentTop + 46;
  const iconAbs = app.iconLocal && path.join(root, 'public', app.iconLocal.replace(/^\//, ''));
  let textX = padX;
  if (iconAbs && fs.existsSync(iconAbs)) {
    const icon = await loadShotPng(iconAbs);
    const isz = 88;
    ctx.save();
    ctx.shadowColor = accent;
    ctx.shadowBlur = 30;
    roundRectPath(ctx, padX, cursorY, isz, isz, 20);
    ctx.clip();
    ctx.drawImage(icon, padX, cursorY, isz, isz);
    ctx.restore();
    ctx.strokeStyle = BORDER;
    ctx.lineWidth = 1;
    roundRectPath(ctx, padX, cursorY, isz, isz, 20);
    ctx.stroke();
    textX = padX + isz + 22;
  }

  ctx.fillStyle = TEXT;
  ctx.font = `bold 40px ${SANS}`;
  ctx.fillText(app.shortName, textX, cursorY + 38);
  ctx.fillStyle = MUTED;
  ctx.font = `19px ${MONO}`;
  ctx.fillText(
    wrapText(ctx, tagline(app), leftMax - (textX - padX), 1)[0] || '',
    textX,
    cursorY + 70
  );

  // headline
  cursorY += 150;
  ctx.fillStyle = TEXT;
  ctx.font = `bold 33px ${SANS}`;
  const headlineLines = wrapEvenly(ctx, content.heroHeadline, leftMax, 3);
  for (const line of headlineLines) {
    ctx.fillText(line, padX, cursorY);
    cursorY += 42;
  }

  // accent divider
  cursorY += 6;
  ctx.fillStyle = accent;
  ctx.fillRect(padX, cursorY, 64, 4);
  cursorY += 34;

  // chips
  ctx.font = `19px ${MONO}`;
  ctx.fillStyle = AMBER;
  ctx.fillText(app.price, padX, cursorY);
  let chipX = padX + ctx.measureText(app.price).width + 22;
  const released = app.releaseDate ? Date.parse(app.releaseDate) : NaN;
  const isNew = !Number.isNaN(released) && Date.now() - released < 120 * 86400000;
  const meta = standing(app, isNew);
  if (meta) {
    ctx.fillStyle =
      app.openSource || app.status === 'review' || app.ratingCount >= MIN_RATINGS ? AMBER : MUTED;
    ctx.fillText(meta, chipX, cursorY);
    chipX += ctx.measureText(meta).width + 22;
  }
  ctx.fillStyle = FAINT;
  ctx.fillText(app.platforms.join(' · '), chipX, cursorY);

  // prompt CTA
  const promptY = contentTop + th - 44 - 34;

  // feature highlights — fill the gap above the prompt with what fits
  if (Array.isArray(content.highlights) && content.highlights.length) {
    let hy = cursorY + 50;
    const lineH = 30;
    for (const h of content.highlights) {
      if (hy > promptY - 44) break;
      ctx.fillStyle = accent;
      ctx.font = `bold 18px ${SANS}`;
      ctx.fillText('▸', padX, hy);
      ctx.fillStyle = MUTED;
      ctx.font = `17px ${SANS}`;
      ctx.fillText(fitClause(ctx, h, leftMax - 28), padX + 28, hy);
      hy += lineH;
    }
  }
  ctx.font = `bold 21px ${MONO}`;
  ctx.fillStyle = GREEN;
  const onStore = app.trackId > 0 && app.status !== 'review';
  const verb =
    app.openSource && !onStore
      ? 'build it from source on GitHub'
      : app.status === 'review'
        ? 'coming soon to the App Store'
        : 'download on the App Store';
  ctx.fillText('$ ', padX, promptY);
  ctx.fillStyle = TEXT;
  ctx.fillText(verb, padX + ctx.measureText('$ ').width, promptY);

  await sharp(canvas.toBuffer('image/png'))
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toFile(path.join(outDir, `${app.slug}.png`));
  console.log(`✓ og/${app.slug}.png`);
}

/// The apps whose card is a photograph of their own page: `tailscode-stage/card.py` and `solarbeam-stage/card.py` take
/// them.
const PHOTOGRAPHED = ['tailscode', 'solarbeam'];

const only = process.argv.slice(2);
for (const app of facts) {
  if (PHOTOGRAPHED.includes(app.slug)) continue;
  if (only.length && !only.includes(app.slug)) continue;
  try {
    await generate(app);
  } catch (e) {
    console.warn(`✗ ${app.slug}: ${e.message}`);
  }
}
console.log('done.');
