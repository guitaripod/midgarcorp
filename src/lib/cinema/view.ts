/// Where the living room stands in the window. Everything is measured in widths of the television, from its middle: the
/// room's picture begins so far to the left of it and ends so far to the right, above and below.

export interface Extent {
  left: number;
  right: number;
  up: number;
  down: number;
}

/// What was rendered (`scripts/crucible-stage`), and what an upright window sees of it. That sees further up than the
/// picture goes, where the wall goes on into the dark. `Room.astro` has the same numbers.
export const WIDE: Extent = { left: 2, right: 1.8, up: 0.74, down: 1.66 };
export const TALL: Extent = { left: 0.75, right: 0.75, up: 1.5, down: 1.66 };

/// Where a television stands in the window.
export interface Place {
  /** How wide it is, in pixels. */
  size: number;
  /** Where its middle is. */
  x: number;
  y: number;
}

/// Between two places, as a camera goes that moves and closes in at once.
export const between = (from: Place, to: Place, part: number): Place => ({
  size: from.size * (to.size / from.size) ** part,
  x: from.x + (to.x - from.x) * part,
  y: from.y + (to.y - from.y) * part,
});

/// What a picture of the room that was laid out for one place has to wear to stand at another.
export function moved(laid: Place, to: Place, room: Extent): string {
  const scale = to.size / laid.size;
  const x = to.x - room.left * to.size - (laid.x - room.left * laid.size);
  const y = to.y - room.up * to.size - (laid.y - room.up * laid.size);
  return `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(5)})`;
}

/// Which part of the room's picture stands in a window so large, in parts of its width and height: where it begins from
/// the left and from above, and how far it goes.
export function seen(
  { size, x, y }: Place,
  room: Extent,
  width: number,
  height: number
): [number, number, number, number] {
  const across = (room.left + room.right) * size;
  const down = (room.up + room.down) * size;
  const left = Math.max((room.left * size - x) / across, 0);
  const top = Math.max((room.up * size - y) / down, 0);
  return [
    left,
    top,
    Math.min((room.left * size - x + width) / across, 1) - left,
    Math.min((room.up * size - y + height) / down, 1) - top,
  ];
}
