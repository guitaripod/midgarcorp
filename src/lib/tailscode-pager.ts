/// Turning one page at a time. A finger is the browser's own business, which stops at every page by itself;
/// a wheel, a trackpad and the keyboard are turned here, since one push of a wheel is less than a page.

/// Feels when a wheel or a trackpad is pushed anew. A trackpad goes on sending for a second after the fingers
/// have left it, weaker and weaker, and that tail must not turn a second page.
export class Push {
  private sizes: number[] = [];
  private last = -Infinity;
  private gone = 0;

  /// Takes one event and returns the way to turn, or 0. Nothing turns while a page is still `turning`.
  feel(delta: number, time: number, turning: boolean): -1 | 0 | 1 {
    const size = Math.abs(delta);
    if (time - this.last > 170) {
      this.sizes = [];
      this.gone = 0;
    }
    this.last = time;
    const before = this.sizes.slice(-14);
    this.sizes.push(size);
    if (this.sizes.length > 60) this.sizes.shift();
    if (turning) {
      this.gone = NaN;
      return 0;
    }
    if (Number.isNaN(this.gone)) {
      const mean = before.reduce((sum, each) => sum + each, 0) / Math.max(before.length, 1);
      if (size < mean * 1.6 + 6) return 0;
      this.gone = 0;
    }
    this.gone += delta;
    if (Math.abs(this.gone) < 18) return 0;
    const way = Math.sign(this.gone) as -1 | 1;
    this.gone = NaN;
    return way;
  }
}

/// The way a page moves: it leaves at once, and takes its time to settle.
export function turned(part: number): number {
  const k = Math.min(Math.max(part, 0), 1);
  return k < 0.5 ? 8 * k ** 4 : 1 - (-2 * k + 2) ** 4 / 2;
}

/// How long the way over so many pages takes, in milliseconds.
export const turnTime = (pages: number) =>
  Math.min(1000 + 320 * Math.max(Math.abs(pages) - 1, 0), 1900);

/// Which way a key turns, or 0 when it is nothing to do with pages or belongs to what holds the focus.
export function keyWay(
  event: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>,
  on: Element | null
): number {
  if (event.altKey || event.ctrlKey || event.metaKey) return 0;
  if (on?.closest('input, textarea, select, [contenteditable], dialog, [role="slider"]')) return 0;
  switch (event.key) {
    case 'ArrowDown':
    case 'PageDown':
      return 1;
    case 'ArrowUp':
    case 'PageUp':
      return -1;
    case ' ':
      return on?.closest('button, a, summary') ? 0 : event.shiftKey ? -1 : 1;
    default:
      return 0;
  }
}

/// Moves the window from page to page. `tops` are where they begin, the last of them where the plain part of
/// the page does, which is scrolled as any page is.
export class Pager {
  private push = new Push();
  private frame = 0;
  private aim: number | undefined;

  constructor(
    private tops: () => number[],
    private root = document.documentElement
  ) {
    addEventListener('wheel', this.wheel, { passive: false });
    addEventListener('keydown', this.key);
    addEventListener('touchstart', this.stop, { passive: true });
  }

  /// The page the window is on or on its way to.
  get page(): number {
    if (this.aim !== undefined) return this.aim;
    const tops = this.tops();
    let nearest = 0;
    tops.forEach((top, i) => {
      if (Math.abs(top - scrollY) < Math.abs(tops[nearest] - scrollY)) nearest = i;
    });
    return nearest;
  }

  turnTo(page: number) {
    const tops = this.tops();
    const to = Math.min(Math.max(page, 0), tops.length - 1);
    const from = scrollY;
    const lasts = turnTime((tops[to] - from) / Math.max(tops[1] - tops[0], 1));
    cancelAnimationFrame(this.frame);
    this.aim = to;
    this.root.style.scrollSnapType = 'none';
    const began = performance.now();
    const step = (time: number) => {
      const part = Math.min((time - began) / lasts, 1);
      scrollTo({ top: from + (this.tops()[to] - from) * turned(part), behavior: 'instant' });
      if (part < 1) this.frame = requestAnimationFrame(step);
      else this.stop();
    };
    this.frame = requestAnimationFrame(step);
  }

  /// Whether the window is in the part that turns, and a step this way stays in it.
  private holds(way: number): boolean {
    const end = this.tops().at(-1) ?? 0;
    return scrollY < end - 1 || (way < 0 && scrollY < end + 2);
  }

  private stop = () => {
    cancelAnimationFrame(this.frame);
    if (this.aim === undefined) return;
    this.aim = undefined;
    this.root.style.scrollSnapType = '';
  };

  private wheel = (event: WheelEvent) => {
    if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    if ((event.target as Element).closest?.('dialog')) return;
    const delta =
      event.deltaY * (event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? innerHeight : 1);
    const turning = this.aim !== undefined;
    if (!turning && !this.holds(delta)) return void this.push.feel(delta, event.timeStamp, false);
    event.preventDefault();
    const way = this.push.feel(delta, event.timeStamp, turning);
    if (way) this.turnTo(this.page + way);
  };

  private key = (event: KeyboardEvent) => {
    const way = keyWay(event, document.activeElement);
    if (!way || event.defaultPrevented || (this.aim === undefined && !this.holds(way))) return;
    event.preventDefault();
    if (this.aim === undefined || !event.repeat) this.turnTo(this.page + way);
  };
}
