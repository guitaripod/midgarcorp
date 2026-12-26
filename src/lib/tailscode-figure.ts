import { screenshotUrl } from '../data/landing';
import screenshotVariants from '../data/screenshot-variants.json';

const variants = screenshotVariants as Record<string, number[]>;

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
