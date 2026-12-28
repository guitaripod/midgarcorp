import { turned } from './tailscode-hours';

/// What a landing page that is turned one window at a time needs, whatever stands behind its pages: Tailscode's lake and
/// Solar Beam's sky both hang on this.

/// The page the window is on while it is on none of them: under them all, and before it was looked for.
export const UNDER = -1;
export const NOWHERE = -2;

/// How long a turn waits at most for a page that was not looked for, in milliseconds.
export const PATIENCE = 160;

/// How many moments of a turn are worked out beforehand. The browser goes evenly from each to the next.
const MOMENTS = 72;

/// The same for each page a finger can turn to.
const STEPS = 36;

/// In how many steps a still picture comes up where the processor puts the page together, which has to do the whole
/// window over for each.
const FADES = 4;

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

/// Whether the visitor asked for little to be loaded, or has a line on which what is loaded ahead would hold up what they
/// are looking at. Only some browsers say; the others count as neither.
export function thrifty(): boolean {
  const { connection } = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  return !!connection?.saveData || /2g|3g/.test(connection?.effectiveType ?? '');
}

/// Writes a style of a part of the page, now or into the plan of a turn.
export type Pen = (part: HTMLElement, name: string, value: string) => void;

/// What was last written into each style. A browser works a part of the page out anew for whatever is written, changed
/// or not, and a page that is being turned has no time for that.
const worn = new WeakMap<HTMLElement, Map<string, string>>();

export const wear: Pen = (part, name, value) => {
  let has = worn.get(part);
  if (!has) worn.set(part, (has = new Map()));
  if (has.get(name) === value) return;
  has.set(name, value);
  part.style.setProperty(name, value);
};

/// How much of a still picture shows while it comes: evenly, or in a few steps where the processor puts the page
/// together (`flat`).
export const comes = (part: number, flat: boolean) =>
  (flat ? Math.round(part * FADES) / FADES : part).toFixed(3);

/// What every part of the page wears at so many moments on end.
type Plan = Map<HTMLElement, Map<string, string[]>>;

function planned(moments: number, set: (moment: number, pen: Pen) => void): Plan {
  const plan: Plan = new Map();
  for (let i = 0; i <= moments; i++)
    set(i, (part, name, value) => {
      const styles = plan.get(part) ?? plan.set(part, new Map()).get(part)!;
      const values = styles.get(name) ?? styles.set(name, []).get(name)!;
      values[i] = value;
    });
  return plan;
}

/// Has the browser take every part through its plan. It does so on the thread that puts the page on the screen, at the
/// screen's own rate, whatever else the page has to do meanwhile. What goes `whole` goes from moment to moment without
/// anything in between.
const run = (plan: Plan, how: KeyframeAnimationOptions, whole = false): Animation[] =>
  [...plan].flatMap(([part, styles]) => {
    const moving = [...styles].filter(([, values]) => values.some((value) => value !== values[0]));
    const easing = whole ? 'step-end' : 'linear';
    return moving.length ? part.animate({ ...Object.fromEntries(moving), easing }, how) : [];
  });

/// Works out all that a turn moves before it begins, and plays it. `set` says what everything wears when so much of the
/// turn is gone.
export function played(
  lasts: number,
  whole: boolean,
  set: (part: number, pen: Pen) => void
): Animation[] {
  const plan = planned(MOMENTS, (i, pen) => set(turned(i / MOMENTS), pen));
  for (const [part, styles] of plan)
    for (const [name, values] of styles) wear(part, name, values[MOMENTS]);
  return run(plan, { duration: lasts }, whole);
}

/// Whether the browser can tie what moves to how far the window is scrolled. A finger then turns a page at the screen's
/// own rate, which is twice what an iPhone's browser draws at. Safari has done so by itself since 26.4, which is also
/// when it learned `WebTransport`; one before that only takes the page's time for it.
declare const ScrollTimeline: new (of: { source: Element; axis: 'block' }) => AnimationTimeline;
export const ties = () =>
  'ScrollTimeline' in window &&
  'WebTransport' in window &&
  matchMedia('(any-pointer: coarse)').matches;

/// Works out all that moves between the page `first` and the page `end`, which begin at `tops`, and hangs it on how far
/// the window is scrolled. `set` says what everything wears when the window is so many pages down.
export function tiedUp(
  tops: number[],
  first: number,
  end: number,
  set: (at: number, pen: Pen) => void
): Animation[] {
  const plan = planned((end - first) * STEPS, (i, pen) => set(first + i / STEPS, pen));
  const timeline = new ScrollTimeline({ source: document.documentElement, axis: 'block' });
  return run(plan, {
    timeline,
    rangeStart: `${tops[first]}px`,
    rangeEnd: `${tops[end]}px`,
    fill: 'both',
  } as KeyframeAnimationOptions);
}

/// The pen for a page `by` pages away from the window while it is tied up with its neighbours: a page that is a whole
/// one away stands in the window all the same, and must not be seen there.
export const beyond = (by: number, pen: Pen): Pen =>
  by < 0.999 ? pen : (part, name, value) => pen(part, name, name === 'opacity' ? '0' : value);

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
