import variantManifest from '../data/screenshot-variants.json';

/// The downscales of a self-hosted icon, as a srcset. Icons ship at 640px, or 512px from the store,
/// for slots a fraction of that, and only the widths generate-screenshot-variants.mjs actually wrote
/// are cited: another would 404, and the original under its layout width would look like the cheapest
/// candidate to the browser. Each copy keeps the revision of the icon's address. A remote
/// App Store artwork URL has no manifest entry and stays srcset-less.
export function iconSrcset(icon: string): string | undefined {
  const [src, revision] = icon.split('?');
  const widths = (variantManifest as Record<string, number[]>)[src] ?? [];
  const copy = (width: number) =>
    [src.replace(/\.webp$/, `@${width}.webp`), revision].filter(Boolean).join('?');
  return widths.length ? widths.map((width) => `${copy(width)} ${width}w`).join(', ') : undefined;
}
