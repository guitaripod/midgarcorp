/// The films of Tailscode's page, which come and go with the pages they are on. A browser keeps the last pictures of
/// every film it has opened, and a dozen of them leave an older iPhone no memory to turn pages with.

export interface Reel {
  film: HTMLVideoElement;
  /** Where the film comes from. It is without them while nobody is near it. */
  sources: Element[];
}

export const reel = (film: HTMLVideoElement): Reel => ({ film, sources: [...film.children] });

/// Loads a film, as far as its first picture or all of it.
export function fill({ film, sources }: Reel, preload: 'metadata' | 'auto') {
  if (preload === 'auto' || film.preload === 'none') film.preload = preload;
  if (film.firstElementChild) return;
  film.append(...sources);
  film.load();
}

/// Lets a film go, and the memory it holds.
export function empty({ film }: Reel) {
  if (!film.firstElementChild || film.preload === 'none') return;
  film.replaceChildren();
  film.preload = 'none';
  film.load();
}
