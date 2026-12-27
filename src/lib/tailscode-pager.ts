/// Turning one page at a time. A finger is the browser's own business, which stops at every page by itself;
/// a wheel, a trackpad and the keyboard are turned here, since one push of a wheel is less than a page.

/// How far a wheel or a trackpad has to be pushed for a page to turn, in pixels: less than one notch, and more than
/// fingers move that only rest there.
const MEANT = 40;

/// Feels when a wheel or a trackpad is pushed anew. A trackpad goes on sending for a second after the fingers
/// have left it, weaker and weaker, and that tail must not turn a second page.
export class Push {
  private sizes: number[] = [];
  private last = -Infinity;
  private gone = 0;

  /// Whether all that comes in is what is left of a push that has turned a page.
  get tail(): boolean {
    return Number.isNaN(this.gone);
  }

  /// Takes one event and returns the way to turn, or 0. Nothing turns while a page is still `turning`. Whoever keeps
  /// pushing as hard as before turns page after page, unless a new push is asked for, as it is `at` an edge.
  feel(delta: number, time: number, turning: boolean, at: 'edge' | 'page' = 'page'): -1 | 0 | 1 {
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
      const steady = at === 'page' && before.length > 3 && size > 12 && size >= mean * 0.92;
      if (size < mean * 1.6 + 6 && !steady) return 0;
      this.gone = 0;
    }
    this.gone += delta;
    if (Math.abs(this.gone) < MEANT) return 0;
    const way = Math.sign(this.gone) as -1 | 1;
    this.gone = NaN;
    return way;
  }
}

/// Which way a key turns, or 0 when it is nothing to do with pages or belongs to what holds the focus. Home and End go
/// as far as there is to go.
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
    case 'Home':
      return -Infinity;
    case 'End':
      return Infinity;
    case ' ':
      return on?.closest('button, a, summary') ? 0 : event.shiftKey ? -1 : 1;
    default:
      return 0;
  }
}

/// What turns the pages, and what shows them.
export interface Book {
  /** Where every page begins, the last of them where the plain part does, which is scrolled as any page is. */
  tops(): number[];
  /** Goes from one page straight to another and says when it is there. */
  leap(from: number, to: number): Promise<void>;
  /** Wants the way that is being gone over sooner. */
  hurry(): void;
  /** Keeps one page in the window, wherever that is scrolled to, until the plain part covers it or it is let go. */
  pin(page: number | undefined): void;
}

/// Moves the window from page to page.
export class Pager {
  private push = new Push();
  private aim: number | undefined;
  private next: (() => void) | undefined;
  /// Whether the tail of the push that turned to the plain part is still coming in, which must not scroll that.
  private spent = false;
  /// Where the wheel has asked the plain part to go, which it is still on its way to, and when it last did.
  private asked = { to: 0, at: -Infinity };

  constructor(private book: Book) {
    addEventListener('wheel', this.wheel, { passive: false });
    addEventListener('keydown', this.key);
  }

  /// The page the window is on or on its way to.
  get page(): number {
    if (this.aim !== undefined) return this.aim;
    const tops = this.book.tops();
    let nearest = 0;
    tops.forEach((top, i) => {
      if (Math.abs(top - scrollY) < Math.abs(tops[nearest] - scrollY)) nearest = i;
    });
    return scrollY > tops[tops.length - 1] ? tops.length - 1 : nearest;
  }

  get turning(): boolean {
    return this.aim !== undefined;
  }

  /// Turns to a page, or to a place `down` in the plain part, which is the last of them. Whoever asks for another one
  /// on the way gets that next, and this one sooner.
  turnTo(page: number, down = 0) {
    const tops = this.book.tops();
    const plain = tops.length - 1;
    const to = Math.min(Math.max(page, 0), plain);
    if (this.aim !== undefined) {
      this.next = () => this.turnTo(page, down);
      return this.book.hurry();
    }
    const from = this.page;
    if (to === from && to < plain) return void slid(tops[to]);
    this.aim = to;
    const way =
      to === plain
        ? this.cover(from, down)
        : from === plain
          ? this.bare(to)
          : this.book.leap(from, to);
    void way.then(() => {
      this.aim = undefined;
      const next = this.next;
      this.next = undefined;
      next?.();
    });
  }

  /// Slides the plain part over the page the window is on, whichever that is.
  private async cover(from: number, down: number) {
    const end = this.end;
    if (from < this.book.tops().length - 1) {
      this.book.pin(from);
      if (scrollY < end - innerHeight) scrollTo({ top: end - innerHeight, behavior: 'instant' });
      this.spent = true;
    }
    await slid(end + down);
    this.book.pin(undefined);
  }

  /// Slides the plain part off a page.
  private async bare(to: number) {
    const tops = this.book.tops();
    this.book.pin(to);
    if (scrollY > this.end + innerHeight)
      scrollTo({ top: this.end + innerHeight / 2, behavior: 'instant' });
    await slid(Math.max(this.end - innerHeight, tops[tops.length - 2]));
    scrollTo({ top: tops[to], behavior: 'instant' });
    this.book.pin(undefined);
  }

  private get end(): number {
    return this.book.tops().at(-1) ?? 0;
  }

  /// Whether the window is in the part that turns, and a step this way stays in it.
  private holds(way: number): boolean {
    return scrollY < this.end - 1 || (way < 0 && scrollY < this.end + 2);
  }

  /// Stops the plain part at its top, for whoever scrolls up in it: the page over it takes a push of its own.
  private stopsAtTop(delta: number, time: number): boolean {
    if (time - this.asked.at > 170) this.asked.to = scrollY;
    this.asked = { to: this.asked.to + delta, at: time };
    if (delta >= 0 || this.asked.to > this.end) return false;
    this.asked.to = this.end;
    scrollTo({ top: this.end, behavior: 'smooth' });
    return true;
  }

  private wheel = (event: WheelEvent) => {
    if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    if ((event.target as Element).closest?.('dialog')) return;
    const delta =
      event.deltaY * (event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? innerHeight : 1);
    if (!this.turning && !this.holds(delta)) {
      const anew = this.push.feel(delta, event.timeStamp, false);
      if (anew || !this.push.tail) this.spent = false;
      if (this.spent || this.stopsAtTop(delta, event.timeStamp)) event.preventDefault();
      return;
    }
    event.preventDefault();
    const edge = scrollY > this.end - 2 ? 'edge' : 'page';
    const way = this.push.feel(delta, event.timeStamp, this.turning, edge);
    if (way) this.turnTo(this.page + way);
  };

  private key = (event: KeyboardEvent) => {
    const way = keyWay(event, document.activeElement);
    if (!way || event.defaultPrevented) return;
    if (!this.turning && !this.holds(way) && way !== -Infinity) {
      const reach = event.key.startsWith('Arrow') ? 60 : innerHeight * 0.9;
      if (this.stopsAtTop(way * reach, event.timeStamp)) event.preventDefault();
      return;
    }
    event.preventDefault();
    if (!this.turning || !event.repeat) this.turnTo(this.page + way, Math.max(way - 1, 0));
  };
}

/// Has the browser scroll the window to a place in its own time, and says when it is there.
function slid(top: number): Promise<void> {
  const to = Math.min(Math.max(top, 0), document.documentElement.scrollHeight - innerHeight);
  if (Math.abs(scrollY - to) < 1) return Promise.resolve();
  return new Promise((done) => {
    const began = performance.now();
    let stood = 0;
    let last = scrollY;
    const look = () => {
      const gone = performance.now() - began;
      stood = scrollY === last ? stood + 1 : 0;
      last = scrollY;
      if (Math.abs(scrollY - to) < 1 || (gone > 300 && stood > 12) || gone > 2500) done();
      else requestAnimationFrame(look);
    };
    scrollTo({ top: to, behavior: 'smooth' });
    requestAnimationFrame(look);
  });
}
