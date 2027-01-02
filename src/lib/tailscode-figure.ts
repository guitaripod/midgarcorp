import { screenshotUrl } from '../data/landing';
import screenshotVariants from '../data/screenshot-variants.json';
import figureFacts from '../data/tailscode-figures.json';
import type { Shot } from '../data/tailscode-tour';

const variants = screenshotVariants as Record<string, number[]>;
const facts = figureFacts as Record<string, { w: number; h: number; full?: boolean }>;
const folder = '/screenshots/tailscode';

/// A picture of the app for an `<img>` that loads when it is near, with its smaller copies for a
/// place that needs no more.
export function figure(src: string, width: number, height: number, alt: string) {
  const smaller = (variants[src] ?? []).map(
    (wide) => `${screenshotUrl(src.replace('.webp', `@${wide}.webp`))} ${wide}w`
  );
  return {
    src: screenshotUrl(src),
    srcset: [...smaller, `${screenshotUrl(src)} ${width}w`].join(', '),
    width,
    height,
    alt,
    loading: 'lazy' as const,
    decoding: 'async' as const,
  };
}

/// One of the app's own pictures in its day look, by its name in `tailscode-figures.json`: what an
/// `<img>` needs, what it says, and the largest copy where there is one to open.
export function pictureOf({ name, alt, says }: Shot) {
  const { w, h, full } = facts[name];
  return {
    phone: name.startsWith('phone-'),
    says,
    full: full ? screenshotUrl(`${folder}/full/far-d-${name}.webp`) : undefined,
    img: figure(`${folder}/far-d-${name}.webp`, w, h, alt),
  };
}
