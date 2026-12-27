import { after, day, type Cue, type Film, type Hour } from '@data/tailscode-day';
import { Desk, lie, type Pen } from './tailscode-desk';
import {
  along,
  clock,
  depth,
  smooth,
  stops,
  turned,
  turnTime,
  walked as moved,
} from './tailscode-hours';
import { Pager } from './tailscode-pager';
import { empty, fill, reel, type Reel } from './tailscode-reel';
import { scaleFor, upright, type Glow, type Pane, type View, type Way } from './tailscode-lake';
import { startStage, type Stage } from './tailscode-stage';

/// Runs the landing page's day: which page the window is on, what the lake looks like on the way from one
/// to the next, where the phone stands and which film it plays.

const STILL = 'tailscode-still';

/// The colour of the plain part of the page.
const PLAIN = '#f2eef8';

/// How much of a turn is gone when the next page's film comes up on the phone.
const RISES = 0.1;

/// How much of a night has to be gone for its sky to be bright enough for dark letters.
const DARK = 0.34;

/// How many moments of a turn are worked out beforehand. The browser goes evenly from each to the next.
const MOMENTS = 72;

/// The same for each page a finger can turn to.
const STEPS = 36;

/// In how many steps a still of the lake comes up where the processor puts the page together, which has to do the whole
/// window over for each.
const FADES = 4;

/// How long a turn waits at most for a page that was not looked for, in milliseconds.
const PATIENCE = 160;

/// The page the window is on while it is on none of them: under them all, and before it was looked for.
const UNDER = -1;
const NOWHERE = -2;

/// Whether the visitor stopped the motion on an earlier visit. A browser that keeps nothing says no.
function stoppedBefore(): boolean {
  try {
    return localStorage.getItem(STILL) === 'yes';
  } catch {
    return false;
  }
}

function rememberStopped(stopped: boolean) {
  try {
    localStorage.setItem(STILL, stopped ? 'yes' : 'no');
  } catch {
    return;
  }
}

/// Does something once the page has loaded and has a moment for it.
function later(work: () => void) {
  const rest = () =>
    'requestIdleCallback' in window
      ? requestIdleCallback(work, { timeout: 1200 })
      : setTimeout(work, 150);
  if (document.readyState === 'complete') rest();
  else addEventListener('load', rest, { once: true });
}

/// What was last written into each style. A browser works a part of the page out anew for whatever is written, changed
/// or not, and a page that is being turned has no time for that.
const worn = new WeakMap<HTMLElement, Map<string, string>>();

function wear(part: HTMLElement, name: string, value: string) {
  let has = worn.get(part);
  if (!has) worn.set(part, (has = new Map()));
  if (has.get(name) === value) return;
  has.set(name, value);
  part.style.setProperty(name, value);
}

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

/// Works out all that a turn moves before it begins, and plays it.
function played(lasts: number, whole: boolean, set: (part: number, pen: Pen) => void): Animation[] {
  const plan = planned(MOMENTS, (i, pen) => set(turned(i / MOMENTS), pen));
  for (const [part, styles] of plan)
    for (const [name, values] of styles) wear(part, name, values[MOMENTS]);
  return run(plan, { duration: lasts }, whole);
}

/// Whether the browser can tie what moves to how far the window is scrolled. A finger then turns a page at the screen's
/// own rate, which is twice what an iPhone's browser draws at. Safari has done so by itself since 26.4, which is also
/// when it learned `WebTransport`; one before that only takes the page's time for it.
declare const ScrollTimeline: new (of: { source: Element; axis: 'block' }) => AnimationTimeline;
const ties =
  'ScrollTimeline' in window &&
  'WebTransport' in window &&
  matchMedia('(any-pointer: coarse)').matches;

/// A film on the phone: the box that slides, the still in it, the film over the still and the dusk over both.
interface Take extends Reel {
  box: HTMLElement;
  dusk: HTMLElement;
  still: HTMLImageElement;
  plan: Pick<Film, 'name' | 'cues' | 'waits' | 'low'>;
}

interface Page {
  hour: Hour;
  section: HTMLElement;
  set: HTMLElement;
  back?: HTMLElement;
  fades: HTMLElement[];
  /// What lies on the phone, and is gone before the next phone comes over it.
  pins: HTMLElement[];
  /// Its words, line by line, each of which goes its own way when the page is turned.
  lines: HTMLElement[];
  device?: HTMLElement;
  /// What hides the top of an upright phone, and the phone within it, which stands still while that goes up.
  veil?: HTMLElement;
  body?: HTMLElement;
  tall: number;
  /// Its films, one of them showing. Only the first page has more than one.
  takes: Take[];
  shown: number;
  /// Where the phone's screen stands when the page does, from the set's own corner.
  stand?: { x: number; y: number; width: number; height: number };
  /// Whether the bottom of the screen counts right now, and how much of the way there the phone has gone.
  low: boolean;
  lift: number;
}

const takesIn = (section: HTMLElement): Take[] =>
  [...section.querySelectorAll<HTMLVideoElement>('video[data-film]')].map((film) => {
    const box = film.parentElement as HTMLElement;
    return {
      box,
      ...reel(film),
      dusk: box.querySelector('.dusk') as HTMLElement,
      still: box.querySelector('img') as HTMLImageElement,
      plan: JSON.parse(film.dataset.film as string),
    };
  });

/// Plays a film, or shows how it ends where the browser plays nothing unasked, as an iPhone that saves its
/// battery does. A tap on the phone plays it then.
async function roll(take: Take) {
  const { box, film, still } = take;
  fill(take, 'auto');
  try {
    await film.play();
    delete box.dataset.refused;
  } catch (error) {
    if ((error as DOMException).name !== 'NotAllowedError') return;
    box.dataset.refused = '';
    still.src = still.dataset.told as string;
  }
}

/// The films of a page: plays the one that shows, tells the lake what happens in it and stops where the
/// visitor is asked to press something.
class Projector {
  private page: Page | undefined;
  private told = new Set<Cue>();
  private timer = 0;
  private pressed = false;
  private watching = 0;
  still = false;

  constructor(
    private lake: () => Stage | undefined,
    private over: (page: Page) => void,
    private moved: () => void
  ) {}

  private get take(): Take | undefined {
    return this.page?.takes[this.page.shown];
  }

  /// Turns to a page's film. One that tells a night only once, and has told it, stays at its end.
  open(page: Page | undefined, told = false) {
    if (page === this.page) return;
    this.close();
    this.page = page;
    if (!told) return this.start();
    const film = this.take?.film;
    if (film?.duration) film.currentTime = Math.max(film.duration - 0.05, 0);
  }

  /// Begins the film that shows from its first frame.
  start() {
    clearTimeout(this.timer);
    this.told.clear();
    this.pressed = false;
    this.page?.section.removeAttribute('data-waits');
    const { take, page } = this;
    if (!take || !page || this.still) return;
    this.lower(page, !!take.plan.low);
    if (take.film.readyState > 0) take.film.currentTime = 0;
    take.film.onended = () => {
      if (!page.hour.once)
        this.timer = window.setTimeout(() => this.page === page && this.over(page), 3200);
    };
    void roll(take);
    this.watch();
  }

  /// Says which half of the screen counts, the lower or the upper one.
  private lower(page: Page, low: boolean) {
    if (page.low === low) return;
    page.low = low;
    this.moved();
  }

  /// Lets a film that waits for a press go on.
  press() {
    clearTimeout(this.timer);
    this.page?.section.removeAttribute('data-waits');
    this.lake()?.touch(1);
    if (!this.still && this.take) void roll(this.take);
  }

  /// Looks at the film some fifteen times a second, and in time for the moment it has to wait at.
  private watch = () => {
    clearTimeout(this.watching);
    const { take, page } = this;
    if (!take || !page || this.still) return;
    const at = take.film.currentTime;
    this.lake()?.glow({ film: take.plan.name, at });
    for (const cue of take.plan.cues ?? []) {
      if (this.told.has(cue) || at < cue.at || at > cue.at + 0.6) continue;
      this.told.add(cue);
      if (cue.does !== 'touch') this.lake()?.send(cue.does === 'answer');
      if (cue.does !== 'answer') this.lake()?.touch(cue.does === 'send' ? 1 : 0.8);
    }
    if (take.plan.low && at >= take.plan.low) this.lower(page, false);
    const { waits } = take.plan;
    if (waits && !this.pressed && at >= waits.at) {
      this.pressed = true;
      take.film.pause();
      page.section.dataset.waits = '';
      this.timer = window.setTimeout(() => this.press(), 6500);
    }
    const left = waits && !this.pressed ? (waits.at - at) * 1000 : Infinity;
    this.watching = window.setTimeout(this.watch, Math.min(Math.max(left, 4), 66));
  };

  /// Stops the film where it is, for a page that is about to be turned.
  hold() {
    clearTimeout(this.timer);
    clearTimeout(this.watching);
    this.take?.film.pause();
  }

  close() {
    this.hold();
    this.page?.section.removeAttribute('data-waits');
    this.page = undefined;
  }

  rest(still: boolean) {
    if (still === this.still) return;
    this.still = still;
    if (still) {
      this.take?.film.pause();
      return;
    }
    if (this.take && !this.take.film.ended) void roll(this.take);
    this.watch();
  }
}

/// Colours what the browser draws above the page like the top of the page's sky. Safari on an iPhone no longer
/// reads `theme-color`: it takes the colour of whatever stands fixed at the window's upper edge, and looks once,
/// when that comes, so a strip of the new colour takes the place of the old one there.
function tinge(meta: HTMLMetaElement | null): (colour: string) => void {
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

/// Starts the day where the page is dressed for it (`data-story` on the root, which a line in the page's head
/// decides before anything is painted). Says whether it did.
export function startStory(root = document.documentElement): boolean {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-stage]');
  const sections = [...document.querySelectorAll<HTMLElement>('[data-page]')];
  const rest = document.querySelector<HTMLElement>('[data-day]');
  const end = document.querySelector<HTMLElement>('[data-end]');
  const foot = document.querySelector<HTMLElement>('.foot');
  if (!('story' in root.dataset) || !canvas || !rest || !end || sections.length !== day.length)
    return false;

  const bar = document.querySelector<HTMLElement>('[data-bar]');
  const clockFace = document.querySelector<HTMLElement>('[data-clock]');
  const hush = document.querySelector<HTMLButtonElement>('[data-hush]');
  const marks = [...document.querySelectorAll<HTMLAnchorElement>('[data-rail] a')];
  const labels = [...document.querySelectorAll<HTMLElement>('[data-house]')];
  const tint = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  const colour = tinge(tint);

  const round = document.querySelector<HTMLElement>('.round') ?? root;
  const pages: Page[] = sections.map((section, i) => ({
    hour: day[i],
    section,
    set: section.querySelector('.set') as HTMLElement,
    back: section.querySelector<HTMLElement>('.back') ?? undefined,
    fades: [...section.querySelectorAll<HTMLElement>('.words, [data-fades]')],
    pins: [...section.querySelectorAll<HTMLElement>('.pin')],
    lines: [...section.querySelectorAll<HTMLElement>('.words > *')],
    device: section.querySelector<HTMLElement>('.device') ?? undefined,
    veil: section.querySelector<HTMLElement>('.veil') ?? undefined,
    body: section.querySelector<HTMLElement>('.body') ?? undefined,
    tall: 0,
    takes: takesIn(section),
    shown: 0,
    low: false,
    lift: 0,
  }));
  for (const page of pages) page.lift = Number((page.low = !!page.takes[0]?.plan.low));
  /// A phone that never hides its top, on its own page or on the way to the next, needs nothing over it.
  const hides = pages.map(({ hour, takes }) => hour.low || takes.some(({ plan }) => plan.low));
  pages.forEach(({ section }, i) =>
    section.classList.toggle('veiled', !!(hides[i - 1] || hides[i] || hides[i + 1]))
  );
  const minutes = pages.flatMap(({ hour }) => hour.at);
  const starts = stops(day);
  const told = pages.map(() => 0);
  const lit = pages.findIndex(({ hour }) => hour.id === 'machines');
  const last = pages.findIndex(({ section }) => section.querySelector('[data-room]'));

  let views: View[] = [];
  let ending: View = after.views[0];
  let tops: number[] = [];
  /// How far the window has to be scrolled for the lake to come out again under the plain part.
  let shore = Infinity;
  /// How far the ending goes up before it stands still for the foot of the page to slide over it: not at all,
  /// unless it is taller than the window.
  let climb = 0;
  /// Down to where the words of the page with the neighbours reach.
  let written = 0;
  let morning = false;
  let height = 1;
  let width = 0;
  /// How far each neighbour's name reaches to either side of its middle, and how high it is.
  let names: { half: number; high: number }[] = [];
  let held = false;
  let covered = false;
  let indoors = false;
  let stage: Stage | undefined;
  /// Whether the processor has to put the page together, as it does where no graphics chip draws the lake. One phone
  /// stands in the window then, never two, and all the words of a page are one piece.
  let flat = false;
  let raised = 0;
  let still = stoppedBefore();
  let current = NOWHERE;
  /// Whether the page's own pictures are in, before which no film and no lake asks for the line.
  let begun = false;
  /// Whether the page is still on its way to the part its address names.
  let arriving = location.hash.length > 1;
  let frame = 0;
  let since = performance.now();
  /// The turn that is under way: where it leaves the window, what the browser plays for it and the lake's own part.
  let leaping: { top: number; motions: Animation[]; way: Way } | undefined;
  /// The pages that a finger may turn between right now, which hang on how far the window is scrolled.
  let strings: { first: number; end: number; motions: Animation[] } | undefined;
  let tying = 0;
  /// When a phone last was on its way to the other half of its screen.
  let lifted = 0;
  /// The page that stays in the window wherever that is scrolled to, while the plain part slides over it or off it.
  let pinned: number | undefined;
  /// Where the window stood at the last look, and since when it has.
  let stood = -1;
  let stands = 0;

  const ask = () => {
    frame ||= requestAnimationFrame(draw);
  };

  const projector = new Projector(
    () => stage,
    (page) => {
      if (page.takes.length > 1) show(page, (page.shown + 1) % page.takes.length);
      else projector.start();
    },
    ask
  );

  /// The lake rests while nobody sees it: under the plain part of the page and behind the desk.
  const easy = () => stage?.rest(still || covered || (indoors && !morning));

  const desk =
    last < 0
      ? undefined
      : new Desk(pages[last].section, (hidden) => {
          if (hidden === indoors) return;
          indoors = hidden;
          easy();
        });

  /// Puts another film of the same page on the phone.
  const show = (page: Page, film: number) => {
    page.takes.forEach(({ box, film: each }, i) => {
      box.classList.toggle('on', i === film);
      if (i !== film) each.pause();
    });
    untie();
    page.shown = film;
    page.section
      .querySelectorAll('[data-ask]')
      .forEach((button, i) => button.setAttribute('aria-pressed', String(i === film)));
    if (pages[current] === page) projector.start();
    ask();
  };

  const measure = () => {
    leaping?.motions.forEach((motion) => motion.finish());
    untie();
    const now = upright(innerWidth, innerHeight);
    const turned = views.length > 0 && now !== held;
    if (now !== held || !views.length) {
      held = now;
      const seen = ({ views: wide, tall }: Hour) =>
        wide.map((view, i): View => (held ? { ...view, ...tall[i] } : view));
      views = pages.flatMap(({ hour }) => seen(hour));
      [ending] = seen(after);
    }
    height = sections[0].offsetHeight;
    width = innerWidth;
    tops = [...sections, rest].map((part) => part.getBoundingClientRect().top + scrollY);
    if (desk) {
      const words = pages[last].section.querySelector('.words') as HTMLElement;
      const lies = lie(innerWidth, height, held, bar?.offsetHeight ?? 64, words.offsetHeight);
      const zoom = lies.degree / scaleFor(innerWidth, height, 1);
      views[starts[last]] = { ...views[starts[last]], zoom, rise: lies.rise };
      desk.measure(lies, held);
    }
    for (const page of pages) {
      const screen = page.device?.querySelector('.screen');
      if (!page.device || !screen) continue;
      wear(page.device, 'transform', 'none');
      const at = screen.getBoundingClientRect();
      const from = page.set.getBoundingClientRect();
      page.stand = {
        x: at.left - from.left,
        y: at.top - from.top,
        width: at.width,
        height: at.height,
      };
      page.tall = page.device.offsetHeight;
    }
    const words = pages[lit]?.section.querySelector<HTMLElement>('.words');
    written = words ? words.offsetTop + words.offsetHeight : 0;
    names = labels.map((label) => ({ half: label.offsetWidth / 2 + 12, high: label.offsetHeight }));
    if (turned) void turnAside();
    else stage?.fit();
    reach();
    arrive();
  };

  /// A phone's browser says that the window changed whenever its own bars come or go, which the pages do not feel.
  const resized = () => {
    if (innerWidth === width && sections[0].offsetHeight === height) reach();
    else measure();
  };

  /// Goes to the part of the page its address names. Safari on an iPhone looks for it before its own bars have
  /// taken their share of the window, and stops where the part would have been, so this goes there again each
  /// time the pages change their height, until the visitor moves the page.
  const arrive = () => {
    const named = arriving && document.getElementById(location.hash.slice(1));
    if (!named) return;
    const start = named === end ? (end.previousElementSibling as HTMLElement) : named;
    start.scrollIntoView({ block: 'start', behavior: 'instant' });
  };

  /// Finds where the plain part ends, which moves as its questions are opened, and gives the foot of the page
  /// the way it slides over the ending.
  const reach = () => {
    shore = rest.getBoundingClientRect().bottom + scrollY - innerHeight;
    climb = Math.max(end.offsetHeight - innerHeight, 0);
    end.style.setProperty('--climb', `${-climb}px`);
    if (foot) root.style.setProperty('--foot', `${foot.offsetHeight}px`);
    ask();
  };

  /// How far a phone held upright has gone up for the bottom of its screen to show, as `Chapter.astro` places
  /// one that always shows it.
  const raisedBy = ({ lift, tall }: Page) =>
    held && lift && tall ? smooth(0, 1, lift) * (height * 0.49 - tall) : 0;

  /// Whether the top of a page's phone shows: 1 when it does, 0 when the bottom does.
  const bareness = ({ hour, lift }: Page) => (hour.low ? 0 : held ? 1 - smooth(0, 1, lift) : 1);

  /// Takes the phones on towards the half of their screen that counts. Says whether one is on its way.
  const lift = (step: number): boolean => {
    let lifting = false;
    for (const page of pages) {
      const to = Number(page.low);
      if (page.lift === to) continue;
      page.lift = still
        ? to
        : to
          ? Math.min(page.lift + step / 0.9, 1)
          : Math.max(page.lift - step / 0.9, 0);
      lifting ||= page.lift !== to;
    }
    return lifting;
  };

  /// How much of the top of an upright phone shows. What hides it goes up past the phone, painted once, while the
  /// phone within goes down by as much: `Chapter.astro` has the same two numbers.
  const bare = ({ veil, body }: Page, part: number, pen: Pen) => {
    if (!veil || !body) return;
    pen(veil, 'transform', held ? `translate3d(0, ${(part * -35.065).toFixed(3)}%, 0)` : 'none');
    pen(body, 'transform', held ? `translate3d(0, ${(part * 54).toFixed(3)}%, 0)` : 'none');
  };

  /// Moves a page's phone and the film on it for a window `off` pages below the page. Two pages with a phone
  /// share one: it walks from the one's place to the other's while the later film rises over the earlier.
  const place = (page: Page, off: number, other: Page | undefined, pen: Pen) => {
    const { device, stand } = page;
    const take = page.takes[page.shown];
    if (!device || !stand || !take) return;
    const gone = Math.abs(off);
    /// A processor copies what lies on whole pixels and works out anew what lies between them.
    const fine = flat ? 0 : 2;
    const shows = bareness(page);
    const own = raisedBy(page);
    if (!other?.stand) {
      pen(take.box, 'transform', 'none');
      pen(take.dusk, 'opacity', '0');
      pen(
        device,
        'transform',
        `translate3d(0, ${(own + smooth(0, 0.9, gone) * 0.7 * height).toFixed(fine)}px, 0)`
      );
      pen(device, 'opacity', (1 - smooth(0.4, 0.85, gone)).toFixed(3));
      bare(page, shows, pen);
      return;
    }
    const k = moved(gone);
    const x = (other.stand.x - stand.x) * k;
    const y = own + (other.stand.y + raisedBy(other) - stand.y - own) * k;
    pen(device, 'transform', `translate3d(${x.toFixed(fine)}px, ${y.toFixed(fine)}px, 0)`);
    bare(page, shows + (bareness(other) - shows) * k, pen);
    if (flat) {
      pen(device, 'opacity', gone < 0.5 ? '1' : '0');
      pen(take.box, 'transform', 'none');
      pen(take.dusk, 'opacity', '0');
      return;
    }
    const rises = smooth(RISES, 0.9, off < 0 ? 1 - gone : gone);
    pen(device, 'opacity', off < 0 && !rises ? '0' : '1');
    pen(
      take.box,
      'transform',
      off < 0
        ? `translate3d(0, ${((1 - rises) * 101).toFixed(3)}%, 0)`
        : `translate3d(0, ${(rises * -7).toFixed(3)}%, 0) scale(${(1 - rises * 0.06).toFixed(4)})`
    );
    pen(take.dusk, 'opacity', off < 0 ? '0' : (rises * 0.55).toFixed(3));
  };

  /// Has only these pages stand in the window.
  const near = (...these: number[]) =>
    pages.forEach(({ set, back }, i) => {
      const on = these.includes(i);
      set.classList.toggle('near', on);
      if (!on && back && !stage) wear(back, 'opacity', '0');
    });

  /// Has the words of a page go their own ways, line by line.
  const spread = ({ lines }: Page, off: number, pen: Pen) =>
    lines.forEach((line, i) => {
      const way = -off * height * (0.09 + 0.05 * Math.min(i, 2));
      pen(line, 'translate', flat ? 'none' : `0 ${way.toFixed(2)}px`);
    });

  /// Sets one page, but for its words' ways, for a window that stands `off` pages below it.
  const dress = (page: Page, off: number, other: Page | undefined, pen: Pen) => {
    const gone = Math.abs(off);
    if (page.back && !stage) {
      const comes = off > 0 ? 1 : 1 - smooth(0.2, 0.8, gone);
      pen(page.back, 'opacity', (flat ? Math.round(comes * FADES) / FADES : comes).toFixed(3));
    }
    const seen = (1 - smooth(0.05, 0.42, gone)).toFixed(3);
    for (const part of page.fades) pen(part, 'opacity', seen);
    for (const pin of page.pins) pen(pin, 'opacity', (1 - smooth(0, RISES, gone)).toFixed(3));
    place(page, off, other, pen);
  };

  /// What of the phone falls on the water, and where it stands between two pages.
  const glass = (at: number): [Pane | undefined, Glow | undefined] => {
    const a = pages[Math.floor(at)];
    const b = pages[Math.min(Math.floor(at) + 1, pages.length - 1)];
    const part = at - Math.floor(at);
    const one = part < 0.5 ? a : b;
    if (!one.stand) return [undefined, undefined];
    const from = a.stand ?? one.stand;
    const to = b.stand ?? one.stand;
    const x = from.x + (to.x - from.x) * moved(part);
    const { film, plan } = one.takes[one.shown];
    return [
      { ...one.stand, x, shine: Math.abs(part - 0.5) * 2 * (one.hour.day ? 0.3 : 1) },
      { film: plan.name, at: film.currentTime },
    ];
  };

  /// Loads and unpacks the pictures of a page, and lays it out unseen, before it is turned to.
  const warm = async (page: Page | undefined) => {
    if (!page) return;
    page.section.classList.add('close');
    page.set.classList.add('by');
    const pictures = page.takes.map(({ still: image }) => image);
    for (const image of pictures) image.loading = 'eager';
    await Promise.all(pictures.map((image) => image.decode().catch(() => {})));
  };

  /// Lets go of what is more than a page away: the films, all but the ones that show, and the layers of the pages.
  const part = (beside: number[]) =>
    pages.forEach((page, i) => {
      const close = beside.includes(i);
      if (!close) page.set.classList.remove('by');
      page.takes.forEach((take, film) => {
        const next = (page.shown + 1) % page.takes.length;
        if (!(close && film === page.shown) && !(i === current && film === next)) empty(take);
      });
    });

  /// What is still to be done for the pages beside the one that stands, a piece at a time and none of them while a page
  /// is on its way.
  let chores: (() => void)[] = [];
  let chore = 0;
  const tidy = (work: (() => void)[]) => {
    clearTimeout(chore);
    chores = work;
    const next = () => {
      if (performance.now() - stands > 180) chores.shift()?.();
      if (chores.length) chore = window.setTimeout(next, 90);
    };
    chore = window.setTimeout(next, 240);
  };

  /// Has the film of the page before ready for whoever turns back. One that tells its night only once is at its end.
  const back = ({ hour, takes, shown }: Page) => {
    const { film } = takes[shown];
    if (film.firstElementChild) return;
    const ends = () => (film.currentTime = Math.max(film.duration - 0.05, 0));
    if (hour.once) film.addEventListener('loadedmetadata', ends, { once: true });
    fill(takes[shown], 'metadata');
  };

  /// Loads the films a visitor may see next once the one that shows has all it needs, so that they never take
  /// the line from it.
  const queue = (page: number) => {
    const take = pages[page]?.takes[pages[page].shown];
    const rest = () => {
      if (current !== page) return;
      const next = pages[page + 1];
      if (next?.takes.length) fill(next.takes[next.shown], 'auto');
      const { takes, shown } = pages[page];
      if (takes.length > 1) fill(takes[(shown + 1) % takes.length], 'metadata');
      const before = pages[page - 1];
      if (before?.takes.length) back(before);
    };
    if (take) fill(take, 'auto');
    if (!take || take.film.readyState > 3) rest();
    else take.film.addEventListener('canplaythrough', rest, { once: true });
  };

  /// Has the list of pages say which one this is.
  const point = (page: number) =>
    marks.forEach((mark, i) =>
      i === page ? mark.setAttribute('aria-current', 'true') : mark.removeAttribute('aria-current')
    );

  const settle = (page: number) => {
    if (page === current) return;
    const from = current;
    current = page;
    const ended = page >= 0 && told[page] > 0 && told[page] === day[page].views.length - 1;
    projector.open(pages[page], ended && !!day[page].once);
    pages.forEach(({ set }, i) => set.classList.toggle('here', i === page));
    point(page);
    if (page === last) void (from >= 0 && from < page ? desk?.come() : desk?.stay());
    else if (page === UNDER) desk?.stay(true);
    else desk?.leave();
    const beside = page === UNDER ? [last] : [page, page + 1, page - 1];
    const hours = (by: number) => () =>
      pages[by]?.hour.views.forEach(
        (_, i) => void stage?.ready(views[starts[by] + i]).catch(() => {})
      );
    tidy([
      () => part(beside),
      ...beside.flatMap((by) => [() => void warm(pages[by]), hours(by)]),
      () => page !== UNDER && queue(page),
      () => page === last - 1 && desk?.near(),
      () => page !== UNDER && page < last - 1 && desk?.far(),
      page === UNDER ? () => void stage?.ready(ending).catch(() => {}) : hours(page + 2),
    ]);
  };

  /// Takes a page of several views through them while the window stands on it. Says whether one is on its way.
  const tell = (at: number, step: number): boolean => {
    let telling = false;
    pages.forEach(({ hour }, i) => {
      const most = hour.views.length - 1;
      if (!most) return;
      if (at > i + 0.5) told[i] = most;
      else if (at < i - 0.6) told[i] = 0;
      else if (told[i] < most && (told[i] > 0 || Math.abs(at - i) < 0.04)) {
        told[i] = still ? most : Math.min(told[i] + (step * most) / (hour.lasts ?? 4), most);
        telling = !still && told[i] < most;
      }
    });
    return telling;
  };

  /// Writes the neighbours' names over their cabins, each as its lamp comes on. One behind the phone, among the
  /// page's own words or beyond the window's edge gets none.
  const name = () => {
    if (lit < 0) return;
    const view = views[starts[lit] + Math.round(told[lit])];
    const per = scaleFor(width, height, view.zoom);
    const { stand } = pages[lit];
    labels.forEach((label, i) => {
      const { half, high } = names[i];
      const x = width / 2 + (Number(label.dataset.house) - view.az) * per;
      const y = view.rise * height - Number(label.dataset.up ?? 2) * per;
      const behind =
        !!stand && y > stand.y && x > stand.x - half && x < stand.x + stand.width + half;
      const beyond = x < half || x > width - half || y - high < written;
      wear(
        label,
        'transform',
        `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`
      );
      const shows = behind || beyond ? 0 : smooth(0, 1, told[lit] * 5 - i);
      wear(label, 'opacity', shows.toFixed(3));
    });
  };

  /// Colours the header and what the browser draws above the page for what lies under them. The browser works both
  /// out anew, so a page that is being turned gets them when it stands.
  const trim = (y: number, down: number, view: View) => {
    const past = down > pages.length - 0.5;
    round.toggleAttribute('data-past', past);
    round.toggleAttribute('data-indoors', down > last - 0.5);
    if (bar) {
      const under = y - shore - innerHeight;
      const wears =
        down > pages.length - 0.08 && (under < -40 || Math.min(under, climb) > 24)
          ? 'day'
          : view.hour !== 'night' || down > pages.length - 0.08
            ? 'dawn'
            : undefined;
      if (wears !== bar.dataset.over) {
        if (wears) bar.dataset.over = wears;
        else delete bar.dataset.over;
      }
    }
    const page = Math.min(Math.round(down), pages.length - 1);
    colour(morning ? after.top : past ? PLAIN : pages[page].hour.top);
  };

  /// The hour a page's clock shows once it has gone `views` into its own.
  const hourOf = (page: number, gone: number) => {
    const from = starts[page] + Math.floor(gone);
    const next = Math.min(from + 1, minutes.length - 1);
    return minutes[from] + (minutes[next] - minutes[from]) * (gone % 1);
  };
  const tellTime = (hour: number) => {
    const says = clock(hour);
    if (clockFace && clockFace.textContent !== says) clockFace.textContent = says;
  };

  /// What the lake does while a page is turned: from the look it has to the one the other page begins with, and what the
  /// two phones throw on it.
  const wayTo = (from: number, to: number, lasts: number): Way => {
    const gone = told[from];
    const seen = views.slice(starts[from] + Math.floor(gone), starts[from] + Math.ceil(gone) + 1);
    const other = views[starts[to] + told[to]];
    const down = to > from;
    return {
      line: down ? [...seen, other] : [other, ...seen],
      from: down ? gone % 1 : 1 + (gone % 1),
      to: down ? seen.length : 0,
      ends: [from, to].map((page) => {
        const { stand, takes, shown, hour } = pages[page];
        const take = takes[shown];
        if (!stand || !take) return {};
        return {
          pane: { ...stand, shine: hour.day ? 0.3 : 1 },
          glow: { film: take.plan.name, at: page === from ? take.film.currentTime : 0 },
        };
      }) as Way['ends'],
      began: 0,
      lasts,
    };
  };

  /// Goes from one page straight to another, whatever lies between: the window is on the other at once, where nothing
  /// shows of it since all of a page stands fixed, and the browser and the lake each play their part of the way.
  const leap = async (from: number, to: number) => {
    const down = to > from;
    const [up, low] = down ? [from, to] : [to, from];
    const known = pages[to].set.classList.contains('by');
    untie();
    projector.hold();
    point(to);
    told[to] = to === from - 1 ? pages[to].hour.views.length - 1 : 0;
    const loads = Promise.all([warm(pages[to]), stage?.ready(views[starts[to] + told[to]])]);
    if (!known)
      await Promise.race([loads.catch(() => {}), new Promise((go) => setTimeout(go, PATIENCE))]);
    if (hides[from] || hides[to])
      for (const page of [from, to]) pages[page].section.classList.add('veiled');
    if (to === lit) name();
    if (low === last) desk?.opens(1);
    near(from, to);
    const lasts = turnTime(to - from);
    const way = wayTo(from, to, lasts);
    const hours = [hourOf(from, told[from]), hourOf(to, told[to])];
    const motions = played(lasts, flat, (gone, pen) => {
      const at = down ? gone : 1 - gone;
      dress(pages[up], at, pages[low], pen);
      dress(pages[low], at - 1, pages[up], pen);
      spread(pages[up], at, pen);
      spread(pages[low], at - 1, pen);
      if (low === last) desk?.dress(at - 1, pen);
    });
    leaping = { top: tops[to], motions, way };
    scrollTo({ top: tops[to], behavior: 'instant' });
    const [first] = motions;
    await first?.ready.catch(() => {});
    way.began = performance.timeOrigin + Number(first?.startTime ?? performance.now());
    stage?.glide(way);
    const { film } = pages[to].takes[pages[to].shown] ?? {};
    if (film && !still) fill(pages[to].takes[pages[to].shown], 'auto');
    let trimmed = false;
    const count = () => {
      if (!leaping) return;
      const gone = turned((performance.timeOrigin + performance.now() - way.began) / way.lasts);
      tellTime(hours[0] + (hours[1] - hours[0]) * gone);
      if (gone > 0.4 && !trimmed) trim(tops[to], to, views[starts[to] + told[to]]);
      trimmed ||= gone > 0.4;
      setTimeout(count, 40);
    };
    count();
    await first?.finished.catch(() => {});
    leaping = undefined;
    ask();
  };

  /// Gets a turn over with, for whoever wants to be elsewhere already.
  const hurry = () => {
    if (!leaping) return;
    const { motions, way } = leaping;
    for (const motion of motions) motion.updatePlaybackRate(3);
    const now = performance.timeOrigin + performance.now();
    const left = way.lasts / 3;
    way.began = now - ((now - way.began) / way.lasts) * left;
    way.lasts = left;
    stage?.glide(way);
  };

  /// Ties the page in the window and the two beside it to how far the window is scrolled, for the next finger. That
  /// takes some milliseconds, so it is done while a page stands and nothing on it is on its way.
  const tie = () => {
    clearTimeout(tying);
    tying = 0;
    const at = depth(scrollY, tops);
    const page = Math.round(at);
    if (!stage || leaping || pinned !== undefined || page > last || Math.abs(at - page) > 0.004)
      return;
    const first = Math.max(page - 1, 0);
    const end = Math.min(page + 1, pages.length - 1);
    if (strings?.first === first && strings.end === end) return;
    untie();
    const beyond = (by: number, pen: Pen): Pen =>
      by < 0.999 ? pen : (part, name, value) => pen(part, name, name === 'opacity' ? '0' : value);
    const plan = planned((end - first) * STEPS, (i, pen) => {
      const now = first + i / STEPS;
      for (let page = first; page <= end; page++) {
        const off = now - page;
        const by = Math.min(Math.max(off, -1), 1);
        dress(pages[page], by, pages[off > 0 ? page + 1 : page - 1], beyond(Math.abs(off), pen));
        if (page === last) desk?.dress(by, pen);
      }
    });
    const timeline = new ScrollTimeline({ source: document.documentElement, axis: 'block' });
    const motions = run(plan, {
      timeline,
      rangeStart: `${tops[first]}px`,
      rangeEnd: `${tops[end]}px`,
      fill: 'both',
    } as KeyframeAnimationOptions);
    strings = { first, end, motions };
    near(...Array.from({ length: end - first + 1 }, (_, i) => first + i));
  };

  const tieSoon = () => {
    if (!ties || tying || !stage) return;
    const look = () => {
      if (performance.now() - Math.max(stands, lifted) > 120 && !leaping) tie();
      else tying = window.setTimeout(look, 60);
    };
    tying = window.setTimeout(look, 130);
  };

  /// Lets go of them, each part where it is.
  const untie = () => {
    if (!strings) return;
    const { motions } = strings;
    strings = undefined;
    const at = Math.min(depth(scrollY, tops), pages.length - 1);
    clothe(at);
    for (const motion of motions) motion.cancel();
  };

  /// The page whose neighbours hang on the scroll place.
  const tied = () => strings && (strings.first ? strings.first + 1 : strings.end - 1);

  /// Sets the one or two pages that show in a window `at` pages down, but for what hangs on the scroll place. The words
  /// never do: Safari draws them anew when it begins to move them by itself, and nobody sees how often they move while
  /// they fade.
  const clothe = (at: number) => {
    const shown = [Math.floor(at), Math.ceil(at)];
    for (const i of new Set(shown)) spread(pages[i], at - i, wear);
    if (strings) return;
    near(...shown);
    for (const i of new Set(shown)) dress(pages[i], at - i, pages[at > i ? i + 1 : i - 1], wear);
    if (at > last - 1) desk?.dress(at - last, wear);
  };

  const draw = (time: number) => {
    frame = 0;
    if (leaping) {
      if (Math.abs(scrollY - leaping.top) < 2) return;
      for (const motion of leaping.motions) motion.finish();
      leaping = undefined;
    }
    const step = Math.min(time - since, 80) / 1000;
    since = time;
    const y = scrollY;
    if (y !== stood) {
      stood = y;
      stands = performance.now();
    }
    const down = depth(y, tops);
    const at = pinned ?? Math.min(down, pages.length - 1);
    const page = Math.round(at);
    const telling = tell(at, step);
    const lifting = lift(step);
    const over = down > pages.length - 0.08;
    const dawned = y > shore + 1;
    if (covered !== (over && !dawned) || morning !== dawned) {
      covered = over && !dawned;
      morning = dawned;
      easy();
    }

    if (lifting) lifted = time;
    if (strings && (lifting || at < strings.first || at > strings.end)) untie();
    if (!over && page !== tied()) tieSoon();
    if (morning) near();
    else clothe(at);
    if (at > last - 1) desk?.opens(at - last);
    const to = down > pages.length - 0.1 ? UNDER : page;
    const lands = (begun || page > 0) && to !== current && Math.abs(at - page) < 0.04;
    /// A page that is all but there gets what it needs once the last of the way takes no more care.
    const landed = Math.abs(at - page) < 0.004 || performance.now() - stands > 60;
    if (lands && landed) settle(to);

    const line = along(at, starts, told);
    const from = Math.min(Math.floor(line), views.length - 1);
    const next = Math.min(from + 1, views.length - 1);
    if (morning) {
      stage?.look({ from: ending, to: ending, part: 0 });
    } else {
      const [pane, glow] = glass(at);
      stage?.look({ from: views[from], to: views[next], part: line - from, pane });
      stage?.glow(glow);
    }
    if (Math.abs(at - lit) < 1) name();
    tellTime(minutes[from] + (minutes[next] - minutes[from]) * (line - from));

    if (morning || down > pages.length - 0.98 || landed) {
      const part = line - from;
      const gone = views[from].hour === 'night' ? part > DARK : part > 1 - DARK;
      trim(y, down, views[gone ? next : from]);
    }
    if (telling || lifting || !landed) ask();
  };

  const calm = () => {
    if (hush) {
      hush.setAttribute('aria-pressed', String(still));
      hush.setAttribute('aria-label', still ? 'Play motion' : 'Pause motion');
    }
    easy();
    projector.rest(still);
    desk?.rest(still);
    ask();
  };

  /// The view the window is on.
  const sees = (): View => {
    if (scrollY > shore + 1) return ending;
    const line = along(Math.min(depth(scrollY, tops), pages.length - 1), starts, told);
    return views[Math.min(Math.round(line), views.length - 1)];
  };

  const flatten = () => {
    untie();
    root.dataset.plain = '';
    flat = true;
    ask();
  };

  /// Starts the live lake.
  const raise = async () => {
    try {
      stage = await startStage(
        canvas,
        JSON.parse(canvas.dataset.files as string),
        sees(),
        () => height,
        () => {
          stage = undefined;
          delete root.dataset.live;
          flatten();
        }
      );
      stage.fit();
      root.dataset.live = '';
      current = NOWHERE;
      calm();
    } catch {
      flatten();
    }
  };

  /// Has the lake change its pictures for a window that was turned on its side, with the still ones in its place until
  /// it has.
  const turnAside = async () => {
    if (!stage) return;
    const mine = ++raised;
    delete root.dataset.live;
    stage.fit();
    await stage.ready(sees()).catch(() => {});
    if (mine !== raised || !stage) return;
    root.dataset.live = '';
    current = NOWHERE;
    ask();
  };

  const pager = new Pager({
    tops: () => tops,
    leap,
    hurry,
    pin(page) {
      untie();
      if (page !== undefined && page !== current) {
        void warm(pages[page]);
        void stage?.ready(views[starts[page] + told[page]]).catch(() => {});
      }
      pinned = page;
      ask();
    },
  });
  for (const moves of ['touchstart', 'wheel', 'keydown', 'pointerdown'])
    addEventListener(moves, () => (arriving = false), { capture: true, once: true, passive: true });
  if (ties) addEventListener('touchstart', () => tie(), { passive: true });
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', resized);
  const grown = new ResizeObserver(reach);
  for (const part of [rest, end, foot]) if (part) grown.observe(part);
  document.addEventListener('focusin', ({ target }) => {
    const on = pages.findIndex(({ section }) => section.contains(target as Node));
    if (on >= 0 && on !== pager.page) pager.turnTo(on);
  });
  document.addEventListener('click', (event) => {
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>(
      'a[href*="#"]:not([data-get])'
    );
    if (link?.pathname !== location.pathname) return;
    if (!link || event.metaKey || event.ctrlKey) return;
    const on = pages.findIndex(({ section }) => `#${section.id}` === link.hash);
    const part = on < 0 && rest.querySelector<HTMLElement>(link.hash);
    if (on < 0 && !part) return;
    event.preventDefault();
    history.replaceState(null, '', on ? link.hash : location.pathname);
    if (!part) return pager.turnTo(on);
    const down = part.getBoundingClientRect().top - rest.getBoundingClientRect().top;
    pager.turnTo(pages.length, down - parseFloat(getComputedStyle(part).scrollMarginTop));
  });
  /// A page that is pointed at in the list is likely to be asked for next.
  marks.forEach((mark, i) => {
    let waits = 0;
    mark.addEventListener('pointerenter', () => {
      waits = window.setTimeout(() => {
        void warm(pages[i]);
        void stage?.ready(views[starts[i]]).catch(() => {});
      }, 60);
    });
    mark.addEventListener('pointerleave', () => clearTimeout(waits));
  });
  for (const page of pages) {
    page.section
      .querySelectorAll<HTMLButtonElement>('[data-ask]')
      .forEach((button, i) => button.addEventListener('click', () => show(page, i)));
    page.section.querySelector('[data-press]')?.addEventListener('click', () => projector.press());
    page.device?.addEventListener('click', () => {
      const take = page.takes[page.shown];
      if ('refused' in take.box.dataset) void roll(take);
    });
  }
  hush?.addEventListener('click', () => {
    still = !still;
    rememberStopped(still);
    calm();
  });
  measure();
  void document.fonts?.ready.then(measure);
  calm();
  later(() => {
    begun = true;
    arrive();
    ask();
    void raise();
  });
  return true;
}

/// Plays each film while it is in the window, on a page that is read by scrolling.
export function startTakes() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const takes = takesIn(document.body);
  const seen = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        const take = takes.find(({ film }) => film === target);
        if (take && isIntersecting) void roll(take);
        else take?.film.pause();
      }
    },
    { threshold: 0.4 }
  );
  for (const { film } of takes) {
    film.loop = true;
    seen.observe(film);
  }
}
