const SWIPE_PX = 40;

const isPageZoomed = (): boolean => (window.visualViewport?.scale ?? 1) > 1.01;

/// Calls `step` with 1 for a swipe to the left and −1 for one to the right. Only one finger on an
/// unzoomed page counts, so a pinch, or a drag around a zoomed-in picture, never turns the page.
export function onSwipe(target: HTMLElement, step: (delta: 1 | -1) => void): void {
  let start: Touch | null = null;
  target.addEventListener(
    'touchstart',
    (event) => {
      start = event.touches.length === 1 ? event.touches[0] : null;
    },
    { passive: true }
  );
  target.addEventListener(
    'touchend',
    (event) => {
      const from = start;
      start = null;
      if (!from || isPageZoomed()) return;
      const across = event.changedTouches[0].clientX - from.clientX;
      const down = event.changedTouches[0].clientY - from.clientY;
      if (Math.abs(across) > SWIPE_PX && Math.abs(across) > Math.abs(down)) {
        step(across < 0 ? 1 : -1);
      }
    },
    { passive: true }
  );
}

/// The pictures on either side of the one being shown, the row closing into a ring.
export const neighbours = (sources: string[], index: number): string[] =>
  [...new Set([1, -1].map((offset) => (index + offset + sources.length) % sources.length))]
    .filter((at) => at !== index)
    .map((at) => sources[at]);

/// Fetches the pictures beside the one being shown, so the next one is there when it is asked for.
export function preloadAround(sources: string[], index: number): void {
  for (const source of neighbours(sources, index)) new Image().src = source;
}
