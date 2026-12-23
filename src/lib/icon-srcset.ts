import variantManifest from '../data/screenshot-variants.json';

/// The downscales of a self-hosted icon, as a srcset. Icons ship at 512px for slots that are never
/// wider than 80 CSS px, and only the widths generate-screenshot-variants.mjs actually wrote are
/// cited: another would 404, and the 512px original under its layout width would look like the
/// cheapest candidate to the browser. Each copy keeps the revision of the icon's address. A remote
/// App Store artwork URL has no manifest entry and stays srcset-less.
export function iconSrcset(icon: string): string | undefined {
  const [src, revision] = icon.split('?');
  const widths = (variantManifest as Record<string, number[]>)[src] ?? [];
  const copy = (width: number) =>
    [src.replace(/\.webp$/, `@${width}.webp`), revision].filter(Boolean).join('?');
  return widths.length ? widths.map((width) => `${copy(width)} ${width}w`).join(', ') : undefined;
}
