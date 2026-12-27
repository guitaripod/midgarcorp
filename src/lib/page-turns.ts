/// What a landing page that is turned one window at a time needs, whatever stands behind its pages: Tailscode's lake and
/// Solar Beam's sky both hang on this.

/// Does something once the page has loaded and has a moment for it.
export function later(work: () => void) {
  const rest = () =>
    'requestIdleCallback' in window
      ? requestIdleCallback(work, { timeout: 1200 })
      : setTimeout(work, 150);
  if (document.readyState === 'complete') rest();
  else addEventListener('load', rest, { once: true });
}

/// Whether the visitor stopped the motion on an earlier visit, kept under a name of the page's own. A browser that
/// keeps nothing says no.
export function stoppedBefore(name: string): boolean {
  try {
    return localStorage.getItem(name) === 'yes';
  } catch {
    return false;
  }
}

export function rememberStopped(name: string, stopped: boolean) {
  try {
    localStorage.setItem(name, stopped ? 'yes' : 'no');
  } catch {
    return;
  }
}

/// What was last written into each style. A browser works a part of the page out anew for whatever is written, changed
/// or not, and a page that is being turned has no time for that.
const worn = new WeakMap<HTMLElement, Map<string, string>>();

export function wear(part: HTMLElement, name: string, value: string) {
  let has = worn.get(part);
  if (!has) worn.set(part, (has = new Map()));
  if (has.get(name) === value) return;
  has.set(name, value);
  part.style.setProperty(name, value);
}

/// Colours what the browser draws above the page like the top of its picture. Safari on an iPhone no longer reads
/// `theme-color`: it takes the colour of whatever stands fixed at the window's upper edge, and looks once, when that
/// comes, so a strip of the new colour takes the place of the old one there.
export function tinge(meta: HTMLMetaElement | null): (colour: string) => void {
  const looks = CSS.supports('-webkit-touch-callout', 'none');
  let strip: HTMLElement | undefined;
  let shown = '';
  return (colour) => {
    if (colour === shown) return;
    shown = colour;
    if (meta) meta.content = colour;
    if (!looks) return;
    strip?.remove();
    strip = document.createElement('div');
    strip.className = 'edge';
    strip.style.backgroundColor = colour;
    document.body.append(strip);
  };
}

/// What is still to be done for the pages beside the one that stands, a piece at a time and none of it while a page is
/// on its way. `rests` says for how many milliseconds the window has stood still.
export class Chores {
  private left: (() => void)[] = [];
  private timer = 0;

  constructor(private rests: () => number) {}

  /// Takes these on in place of what is left of the last ones.
  take(work: (() => void)[]) {
    clearTimeout(this.timer);
    this.left = work;
    this.timer = window.setTimeout(this.next, 240);
  }

  private next = () => {
    if (this.rests() > 180) this.left.shift()?.();
    if (this.left.length) this.timer = window.setTimeout(this.next, 90);
  };
}
