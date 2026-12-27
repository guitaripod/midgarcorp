import { after, day, type Cue, type Film, type Hour } from '@data/tailscode-day';
import { Desk, lie } from './tailscode-desk';
import { along, clock, depth, smooth, stops } from './tailscode-hours';
import { Pager } from './tailscode-pager';
import { scaleFor, startStage, upright, type Pane, type Stage, type View } from './tailscode-stage';

/// Runs the landing page's day: which page the window is on, what the lake looks like on the way from one
/// to the next, where the phone stands and which film it plays.

const STILL = 'tailscode-still';

/// The colour of the plain part of the page.
const PLAIN = '#f2eef8';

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

/// A film on the phone: the box that slides, the still in it and the film over the still.
interface Take {
  box: HTMLElement;
  still: HTMLImageElement;
  film: HTMLVideoElement;
  plan: Pick<Film, 'cues' | 'waits' | 'low'>;
}

interface Page {
  hour: Hour;
  section: HTMLElement;
  set: HTMLElement;
  back?: HTMLElement;
  fades: HTMLElement[];
  device?: HTMLElement;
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
      film,
      still: box.querySelector('img') as HTMLImageElement,
      plan: JSON.parse(film.dataset.film as string),
    };
  });

/// Plays a film, or shows how it ends where the browser plays nothing unasked, as an iPhone that saves its
/// battery does. A tap on the phone plays it then.
export async function roll({ box, film, still }: Pick<Take, 'box' | 'film' | 'still'>) {
  film.preload = 'auto';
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

  private watch = () => {
    cancelAnimationFrame(this.watching);
    const { take, page } = this;
    if (!take || !page || this.still) return;
    const at = take.film.currentTime;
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
    this.watching = requestAnimationFrame(this.watch);
  };

  close() {
    clearTimeout(this.timer);
    cancelAnimationFrame(this.watching);
    this.take?.film.pause();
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

  const pages: Page[] = sections.map((section, i) => ({
    hour: day[i],
    section,
    set: section.querySelector('.set') as HTMLElement,
    back: section.querySelector<HTMLElement>('.back') ?? undefined,
    fades: [...section.querySelectorAll<HTMLElement>('.words, [data-fades]')],
    device: section.querySelector<HTMLElement>('.device') ?? undefined,
    takes: takesIn(section),
    shown: 0,
    low: false,
    lift: 0,
  }));
  for (const page of pages) page.lift = Number((page.low = !!page.takes[0]?.plan.low));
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
  let held = false;
  let covered = false;
  let indoors = false;
  let stage: Stage | undefined;
  let raised = 0;
  let still = stoppedBefore();
  let current = NOWHERE;
  /// Whether the page's own pictures are in, before which no film and no lake asks for the line.
  let begun = false;
  /// Whether the page is still on its way to the part its address names.
  let arriving = location.hash.length > 1;
  let frame = 0;
  let since = performance.now();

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
    page.shown = film;
    page.section
      .querySelectorAll('[data-ask]')
      .forEach((button, i) => button.setAttribute('aria-pressed', String(i === film)));
    if (pages[current] === page) projector.start();
    ask();
  };

  const measure = () => {
    const now = upright(innerWidth, innerHeight);
    if (now !== held || !views.length) {
      held = now;
      const seen = ({ views: wide, tall }: Hour) =>
        wide.map((view, i): View => (held ? { ...view, ...tall[i] } : view));
      views = pages.flatMap(({ hour }) => seen(hour));
      [ending] = seen(after);
      if (stage) void raise();
    }
    height = sections[0].offsetHeight;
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
      page.device.style.transform = '';
      const at = screen.getBoundingClientRect();
      const from = page.set.getBoundingClientRect();
      page.stand = {
        x: at.left - from.left,
        y: at.top - from.top,
        width: at.width,
        height: at.height,
      };
    }
    const words = pages[lit]?.section.querySelector<HTMLElement>('.words');
    written = words ? words.offsetTop + words.offsetHeight : 0;
    reach();
    arrive();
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

  /// How much of the way from one phone's place to the next is gone.
  const moved = (part: number) => smooth(0.08, 0.92, part);

  /// How far a phone held upright has gone up for the bottom of its screen to show, as `Chapter.astro` places
  /// one that always shows it.
  const raisedBy = ({ lift, device }: Page) =>
    held && lift && device ? smooth(0, 1, lift) * (height * 0.49 - device.offsetHeight) : 0;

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

  /// Moves a page's phone and the film on it for a window `off` pages below the page. Two pages with a phone
  /// share one: it walks from the one's place to the other's while the later film rises over the earlier.
  const place = (page: Page, off: number, other: Page | undefined) => {
    const { device, stand } = page;
    const take = page.takes[page.shown];
    if (!device || !stand || !take) return;
    const gone = Math.abs(off);
    const bare = bareness(page);
    const own = raisedBy(page);
    if (!other?.stand) {
      take.box.style.transform = take.box.style.filter = '';
      device.style.transform = `translate3d(0, ${(own + smooth(0, 0.9, gone) * 0.7 * height).toFixed(2)}px, 0)`;
      device.style.opacity = String(1 - smooth(0.4, 0.85, gone));
      device.style.setProperty('--bare', bare.toFixed(3));
      return;
    }
    const k = moved(gone);
    const x = (other.stand.x - stand.x) * k;
    const y = own + (other.stand.y + raisedBy(other) - stand.y - own) * k;
    device.style.transform = x || y ? `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)` : '';
    device.style.opacity = '';
    device.style.setProperty('--bare', (bare + (bareness(other) - bare) * k).toFixed(3));
    const rises = smooth(0.1, 0.9, off < 0 ? 1 - gone : gone);
    if (off < 0) {
      take.box.style.transform = `translate3d(0, ${((1 - rises) * 101).toFixed(3)}%, 0)`;
      take.box.style.filter = '';
    } else {
      take.box.style.transform = rises
        ? `translate3d(0, ${(rises * -7).toFixed(3)}%, 0) scale(${(1 - rises * 0.06).toFixed(4)})`
        : '';
      take.box.style.filter = rises ? `brightness(${(1 - rises * 0.55).toFixed(3)})` : '';
    }
  };

  /// Sets one page for a window that stands `off` pages below it.
  const dress = (page: Page, off: number, other: Page | undefined) => {
    const gone = Math.abs(off);
    const near = gone < 0.999;
    page.set.classList.toggle('near', near);
    page.set.classList.toggle('here', gone < 0.5);
    if (page.back)
      page.back.style.opacity = near ? String(off > 0 ? 1 : 1 - smooth(0.2, 0.8, gone)) : '0';
    if (!near) return;
    page.set.style.setProperty('--off', off.toFixed(4));
    const seen = String(1 - smooth(0.05, 0.42, gone));
    for (const part of page.fades) part.style.opacity = seen;
    place(page, off, other);
  };

  /// What of the phone falls on the water, and where it stands between two pages.
  const glass = (at: number): [Pane | undefined, CanvasImageSource | undefined] => {
    const a = pages[Math.floor(at)];
    const b = pages[Math.min(Math.floor(at) + 1, pages.length - 1)];
    const part = at - Math.floor(at);
    const one = part < 0.5 ? a : b;
    if (!one.stand) return [undefined, undefined];
    const from = a.stand ?? one.stand;
    const to = b.stand ?? one.stand;
    const x = from.x + (to.x - from.x) * moved(part);
    const { film, still: first } = one.takes[one.shown];
    const seen =
      film.readyState > 1 ? film : first.complete && first.naturalWidth ? first : undefined;
    return [{ ...one.stand, x, shine: Math.abs(part - 0.5) * 2 * (one.hour.day ? 0.3 : 1) }, seen];
  };

  /// Loads the pictures of a page before it is turned to.
  const near = (page: Page | undefined) => {
    page?.section.classList.add('close');
    page?.takes.forEach(({ still: image }) => (image.loading = 'eager'));
  };

  /// Loads the films a visitor may see next once the one that shows has all it needs, so that they never take
  /// the line from it.
  const queue = (page: number) => {
    const take = pages[page]?.takes[pages[page].shown];
    const rest = () => {
      if (current !== page) return;
      const next = pages[page + 1];
      if (next?.takes.length) next.takes[next.shown].film.preload = 'auto';
      for (const { film } of pages[page]?.takes ?? [])
        if (film.preload === 'none') film.preload = 'metadata';
    };
    if (take) take.film.preload = 'auto';
    if (!take || take.film.readyState > 3) rest();
    else take.film.addEventListener('canplaythrough', rest, { once: true });
  };

  const settle = (page: number) => {
    if (page === current) return;
    const from = current;
    current = page;
    projector.open(pages[page], !!pages[page]?.hour.once && from > page);
    marks.forEach((mark, i) =>
      i === page ? mark.setAttribute('aria-current', 'true') : mark.removeAttribute('aria-current')
    );
    const beside = page === UNDER ? [last] : [page, page + 1, page - 1];
    for (const by of beside) near(pages[by]);
    if (page !== UNDER) queue(page);
    if (page === last) void (from >= 0 && from < page ? desk?.come() : desk?.stay());
    else if (page === UNDER) desk?.stay(true);
    else desk?.leave();
    if (page === last - 1) desk?.near();
    for (const by of beside)
      pages[by]?.hour.views.forEach(
        (_, i) => void stage?.ready(views[starts[by] + i]).catch(() => {})
      );
    if (page === UNDER) void stage?.ready(ending).catch(() => {});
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
  const name = (at: number, view: View) => {
    const seen = 1 - smooth(0.05, 0.35, Math.abs(at - lit));
    const per = scaleFor(innerWidth, height, view.zoom);
    const { stand } = pages[lit];
    labels.forEach((label, i) => {
      const x = innerWidth / 2 + (Number(label.dataset.house) - view.az) * per;
      const y = view.rise * height - Number(label.dataset.up ?? 2) * per;
      const half = label.offsetWidth / 2 + 12;
      const behind =
        !!stand && y > stand.y && x > stand.x - half && x < stand.x + stand.width + half;
      const beyond = x < half || x > innerWidth - half || y - label.offsetHeight < written;
      label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
      label.style.opacity = String(behind || beyond ? 0 : seen * smooth(0, 1, told[lit] * 5 - i));
    });
  };

  const draw = (time: number) => {
    frame = 0;
    const step = Math.min(time - since, 80) / 1000;
    since = time;
    const down = depth(scrollY, tops);
    const at = Math.min(down, pages.length - 1);
    const page = Math.round(at);
    const telling = tell(at, step);
    const lifting = lift(step);
    const over = down > pages.length - 0.08;
    const dawned = scrollY > shore + 1;
    if (covered !== (over && !dawned) || morning !== dawned) {
      covered = over && !dawned;
      morning = dawned;
      easy();
    }

    pages.forEach((each, i) =>
      dress(each, morning ? pages.length : at - i, pages[at > i ? i + 1 : i - 1])
    );
    desk?.dress(at - last);
    if ((begun || page) && Math.abs(at - page) < 0.04)
      settle(down > pages.length - 0.1 ? UNDER : page);

    const line = along(at, starts, told);
    const from = Math.min(Math.floor(line), views.length - 1);
    const to = Math.min(from + 1, views.length - 1);
    const view = views[Math.round(line)];
    if (morning) {
      stage?.show(ending, ending, 0);
      stage?.hold(undefined);
    } else {
      stage?.show(views[from], views[to], line - from);
      stage?.hold(...glass(at));
    }
    if (labels.length && lit >= 0) name(at, view);
    if (clockFace)
      clockFace.textContent = clock(minutes[from] + (minutes[to] - minutes[from]) * (line - from));

    const bright = view.hour !== 'night';
    root.classList.toggle('bright', bright);
    root.toggleAttribute('data-past', down > pages.length - 0.5);
    root.toggleAttribute('data-indoors', at > last - 0.5);
    if (bar) {
      const under = scrollY - shore - innerHeight;
      if (over && (under < -40 || Math.min(under, climb) > 24)) bar.dataset.over = 'day';
      else if (bright || over) bar.dataset.over = 'dawn';
      else delete bar.dataset.over;
    }
    const top = morning ? after.top : down > pages.length - 0.5 ? PLAIN : pages[page].hour.top;
    colour(top);
    if (telling || lifting) ask();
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

  /// Starts the live lake, anew when the window is turned on its side, since the two hold different pictures.
  const raise = async () => {
    const mine = ++raised;
    const { base, revisions } = JSON.parse(canvas.dataset.files as string) as {
      base: string;
      revisions: Record<string, string>;
    };
    const line = along(Math.min(depth(scrollY, tops), pages.length - 1), starts, told);
    const first =
      scrollY > shore + 1 ? ending : views[Math.min(Math.round(line), views.length - 1)];
    stage?.end();
    stage = undefined;
    try {
      const started = await startStage(
        canvas,
        (file) => `${base}/${file}?v=${revisions[file]}`,
        first,
        () => height
      );
      if (mine !== raised) return started.end();
      stage = started;
      root.dataset.live = '';
      current = NOWHERE;
      calm();
    } catch {
      root.dataset.plain = '';
    }
  };

  const pager = new Pager(() => tops);
  for (const moves of ['touchstart', 'wheel', 'keydown', 'pointerdown'])
    addEventListener(moves, () => (arriving = false), { capture: true, once: true, passive: true });
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', measure);
  const grown = new ResizeObserver(reach);
  for (const part of [rest, end, foot]) if (part) grown.observe(part);
  canvas.addEventListener('stage-lost', () => {
    stage = undefined;
    delete root.dataset.live;
    root.dataset.plain = '';
    ask();
  });
  document.addEventListener('focusin', ({ target }) => {
    const on = pages.findIndex(({ section }) => section.contains(target as Node));
    if (on >= 0 && on !== pager.page) pager.turnTo(on);
  });
  document.addEventListener('click', (event) => {
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>(
      'a[href^="#"]:not([data-get])'
    );
    const on = link ? pages.findIndex(({ section }) => `#${section.id}` === link.hash) : -1;
    if (!link || on < 0 || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    history.replaceState(null, '', on ? link.hash : location.pathname);
    pager.turnTo(on);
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
