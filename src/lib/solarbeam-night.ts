import type { Name, Tonight } from './cosmos/stage';

/// The words over the reader's own sky: the names of what stands in it, which way they look and where they are.

const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

/// A direction as the app's compass says it, from degrees east of north.
export const compass = (degrees: number): string =>
  POINTS[Math.round((((degrees % 360) + 360) % 360) / 45) % 8];

/// Whose sky the phone is held up to, and when.
export function overhead({ place, now }: Pick<Tonight, 'place' | 'now'>): string {
  const over = place ? ` over ${place}` : ' over you';
  return now
    ? `This is the sky${over}, right now.`
    : `This is the sky${over} tonight, once it is dark.`;
}

const inside = ({ x, y }: Name, box: DOMRect) =>
  x > box.left - 40 && x < box.right + 40 && y > box.top - 16 && y < box.bottom + 16;

/// The names of stars, planets and figures as elements over the picture, one each, kept while they are seen.
export class Names {
  private shown = new Map<string, HTMLElement>();

  constructor(private over: HTMLElement) {}

  /// Sets every name where it stands. None is written over `clear`, where the page has words of its own.
  show(list: Name[], clear?: DOMRect) {
    const left = new Set(this.shown.keys());
    for (const name of list) {
      if (clear && inside(name, clear)) continue;
      left.delete(name.id);
      const element = this.shown.get(name.id) ?? this.write(name);
      element.style.transform = `translate(${name.x.toFixed(1)}px, ${name.y.toFixed(1)}px) translate(-50%, -50%)`;
      element.style.opacity = name.clear.toFixed(2);
    }
    for (const id of left) {
      this.shown.get(id)?.remove();
      this.shown.delete(id);
    }
  }

  private write({ id, text, kind }: Name): HTMLElement {
    const element = document.createElement('span');
    element.className = kind;
    element.textContent = text;
    this.over.append(element);
    this.shown.set(id, element);
    return element;
  }
}
