import passes from '@data/solarbeam-passes.json';
import { PASSES, way, type Stop } from '@data/solarbeam-way';
import { wanderers } from './cosmos/almanac';
import { startStage, yearAt, type Rect, type Stage } from './cosmos/stage';
import { between, countsInMiles, dayOf, nextPass, said } from './solarbeam-far';
import { nextUp, type Launch } from './solarbeam-launches';
import { compass, Names, overhead } from './solarbeam-night';
import { depth, smooth } from './tailscode-hours';
import { Pager } from './tailscode-pager';
import { watching } from './webb-live';

/// Runs the landing page's way out and home: which page the window is on, what the cosmos looks like between two of
/// them, how far away it is, and which film the phone plays.

const STILL = 'solarbeam-still';
const PAPER = '#eef1f4';

/// How much of the phone's glass the app's own buttons take, of its height.
const COVERED = { top: 0.128, foot: 0.172 };

/// The page the window is on while it is on none of them: under them all, and before it was looked for.
const UNDER = -1;
const NOWHERE = -2;

/// The pages on which something happens from the moment they are come to: the rocket climbs, the years run, the
/// television changes its picture. Their time runs until they are left behind.
const TELLERS = ['launches', 'time', 'screens'];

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
}

interface Page {
  stop: Stop;
  section: HTMLElement;
  set: HTMLElement;
  back?: HTMLElement;
  fades: HTMLElement[];
  device?: HTMLElement;
  take?: Take;
  /// The phone's screen where the page stands still, from the set's own corner.
  stand?: Rect;
}

function takeIn(section: HTMLElement): Take | undefined {
  const film = section.querySelector<HTMLVideoElement>('video[data-film]');
  const box = film?.parentElement;
  const still = box?.querySelector('img');
  return film && box && still ? { box, still, film } : undefined;
}

/// Plays a film, or shows how it ends where the browser plays nothing unasked, as an iPhone that saves its battery
/// does. A tap on the phone plays it then.
async function roll({ box, film, still }: Take) {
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

/// Plays the film of the page the window is on, over and over with a rest between.
class Projector {
  private take: Take | undefined;
  private timer = 0;
  private still = false;

  open(take: Take | undefined) {
    if (take === this.take) return;
    this.close();
    this.take = take;
    this.start();
  }

  private start() {
    const { take } = this;
    if (!take || this.still) return;
    if (take.film.readyState > 0) take.film.currentTime = 0;
    take.film.onended = () => {
      this.timer = window.setTimeout(() => this.take === take && this.start(), 2600);
    };
    void roll(take);
  }

  private close() {
    clearTimeout(this.timer);
    this.take?.film.pause();
  }

  rest(still: boolean) {
    if (still === this.still) return;
    this.still = still;
    if (still) this.close();
    else if (this.take?.film.ended) this.start();
    else if (this.take) void roll(this.take);
  }
}

/// Colours what the browser draws above the page like the top of the picture. Safari on an iPhone no longer reads
/// `theme-color`: it takes the colour of whatever stands fixed at the window's upper edge, and looks once, when that
/// comes, so a strip of the new colour takes the place of the old one there.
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

/// The way with the distances of today in it: Saturn's, and the next asteroid's to pass between the Moon and Webb.
function today(now = new Date()): Stop[] {
  const saturn = wanderers(now).planets.find(({ name }) => name === 'Saturn');
  const pass = nextPass(passes, now.getTime(), PASSES);
  return way.map((stop) => {
    if (stop.id === 'time' && saturn?.far) return { ...stop, far: saturn.far };
    if (stop.id !== 'asteroids-live' || !pass) return stop;
    const there = `Asteroid ${pass.name}, passing ${dayOf(Date.parse(pass.at), now.getTime())}`;
    return { ...stop, far: pass.km, there };
  });
}

/// Writes how far away the picture is and what stands there.
class Count {
  private said = '';
  private miles = countsInMiles(navigator.language);

  constructor(
    private number: HTMLElement,
    private unit: HTMLElement,
    private there: HTMLElement
  ) {}

  show(stops: Stop[], at: number) {
    const from = Math.floor(at);
    const part = smooth(0.04, 0.96, at - from);
    const runs = part > 0 && part < 1;
    const km = between(stops[from].far, stops[Math.min(from + 1, stops.length - 1)].far, part);
    const { count, unit } = said(km, { miles: this.miles, runs });
    if (`${count} ${unit}` !== this.said) {
      this.said = `${count} ${unit}`;
      this.number.textContent = count;
      this.unit.textContent = unit;
    }
    const nearest = Math.round(at);
    const { there } = stops[nearest];
    if (this.there.textContent !== there) this.there.textContent = there;
    this.there.style.opacity = String(1 - smooth(0.12, 0.4, Math.abs(at - nearest)));
  }
}

/// The years Saturn runs through on its page, and the slider that takes them over.
class Years {
  private timer = 0;
  private since = 0;

  constructor(
    private slider: HTMLInputElement,
    private label: HTMLElement,
    private stage: () => Stage | undefined
  ) {
    slider.addEventListener('input', () => {
      clearInterval(this.timer);
      this.write(Number(slider.value));
      this.stage()?.year(Number(slider.value));
    });
  }

  private write(year: number) {
    this.slider.value = String(year);
    this.slider.style.setProperty('--gone', `${((year - 1900) / 300) * 100}%`);
    this.label.textContent = String(Math.round(year));
  }

  /// Lets them run from the beginning.
  run() {
    this.stop();
    this.stage()?.year(undefined);
    this.since = performance.now();
    const step = () => this.write(yearAt((performance.now() - this.since) / 1000));
    step();
    this.timer = window.setInterval(step, 60);
  }

  stop() {
    clearInterval(this.timer);
  }

  /// Holds one year, for whoever stopped the motion.
  hold(year = 1987) {
    this.stop();
    this.write(year);
    this.stage()?.year(year);
  }
}

/// Lets a finger, a mouse or the arrow keys turn the reader's sky.
function takeHold(on: HTMLElement, knob: HTMLElement | undefined, stage: () => Stage | undefined) {
  let last: { x: number; y: number; time: number } | undefined;
  let speed = [0, 0];
  on.addEventListener('pointerdown', (event) => {
    if (event.button || (event.target as Element).closest('a, button, .words')) return;
    last = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    speed = [0, 0];
    on.setPointerCapture(event.pointerId);
    on.dataset.held = '';
  });
  on.addEventListener('pointermove', (event) => {
    if (!last) return;
    const [dx, dy] = [event.clientX - last.x, event.clientY - last.y];
    const step = Math.max(event.timeStamp - last.time, 1) / 1000;
    const k = Math.min(step / 0.05, 1);
    speed = [speed[0] + (dx / step - speed[0]) * k, speed[1] + (dy / step - speed[1]) * k];
    last = { x: event.clientX, y: event.clientY, time: event.timeStamp };
    stage()?.turn(dx, dy);
  });
  const let_go = (event: PointerEvent) => {
    if (!last) return;
    if (event.type === 'pointerup' && event.timeStamp - last.time < 60)
      stage()?.fling(speed[0], speed[1]);
    last = undefined;
    delete on.dataset.held;
  };
  on.addEventListener('pointerup', let_go);
  on.addEventListener('pointercancel', let_go);
  knob?.addEventListener('keydown', (event) => {
    const way = { ArrowLeft: 1, ArrowRight: -1 }[event.key];
    if (!way) return;
    event.preventDefault();
    stage()?.fling(way * 420, 0);
  });
}

/// Starts the way out where the page is dressed for it (`data-story` on the root, which a line in the page's head
/// decides before anything is painted). Says whether it did.
export function startStory(root = document.documentElement): boolean {
  const find = <T extends Element = HTMLElement>(what: string, on: ParentNode = document) =>
    on.querySelector<T>(what);
  const canvas = find<HTMLCanvasElement>('[data-cosmos]');
  const sections = [...document.querySelectorAll<HTMLElement>('[data-page]')];
  const rest = find('[data-atlas]');
  const end = find('[data-end]');
  const foot = find('.foot');
  if (!('story' in root.dataset) || !canvas || !rest || !end || sections.length !== way.length)
    return false;

  const bar = find('[data-bar]');
  const hush = find<HTMLButtonElement>('[data-hush]');
  const marks = [...document.querySelectorAll<HTMLAnchorElement>('[data-rail] a')];
  const colour = tinge(find<HTMLMetaElement>('meta[name="theme-color"]'));
  const stops = today();
  const names = new Names(find('[data-names]') as HTMLElement);
  const count = new Count(
    find('[data-count]') as HTMLElement,
    find('[data-unit]') as HTMLElement,
    find('[data-there]') as HTMLElement
  );

  const pages: Page[] = sections.map((section, i) => ({
    stop: stops[i],
    section,
    set: find('.set', section) as HTMLElement,
    back: find('.back', section) ?? undefined,
    fades: [...section.querySelectorAll<HTMLElement>('.words, [data-fades]')],
    device: find('.device', section) ?? undefined,
    take: takeIn(section),
  }));
  const tells = stops.map(({ id }) => TELLERS.includes(id));
  const glass = find('[data-glass]', sections[0]);
  const dates = find('[data-years]');

  let tops: number[] = [];
  /// How far the window has to be scrolled for the night to come out again under the plain part.
  let shore = Infinity;
  /// How far the ending goes up before it stands still for the foot of the page to slide over it: not at all, unless
  /// it is taller than the window.
  let climb = 0;
  let height = 1;
  let covered = false;
  let night = false;
  let stage: Stage | undefined;
  let still = stoppedBefore();
  let current = NOWHERE;
  let teller = NOWHERE;
  /// Whether the page's own pictures are in, before which no film and no cosmos asks for the line.
  let begun = false;
  /// Whether the page is still on its way to the part its address names.
  let arriving = location.hash.length > 1;
  let frame = 0;

  const projector = new Projector();
  const years = new Years(
    find<HTMLInputElement>('input', dates as ParentNode) as HTMLInputElement,
    find('output', dates as ParentNode) as HTMLElement,
    () => stage
  );
  const ask = () => {
    frame ||= requestAnimationFrame(draw);
  };

  /// The cosmos rests while nobody sees it, under the plain part of the page.
  const easy = () => stage?.rest(still || covered);

  const measure = () => {
    height = sections[0].offsetHeight;
    tops = [...sections, rest].map((part) => part.getBoundingClientRect().top + scrollY);
    for (const page of pages) {
      const screen = page.device && find('.screen', page.device);
      if (!page.device || !screen) continue;
      page.device.style.transform = '';
      const at = screen.getBoundingClientRect();
      const from = page.set.getBoundingClientRect();
      page.stand = {
        x: at.left - from.left,
        y: at.top - from.top,
        width: at.width,
        height: at.height,
        round: at.width * 0.156,
        under: [at.height * COVERED.top, at.height * COVERED.foot],
      };
    }
    reach();
    arrive();
  };

  /// Goes to the part of the page its address names. Safari on an iPhone looks for it before its own bars have taken
  /// their share of the window, and stops where the part would have been, so this goes there again each time the pages
  /// change their height, until the visitor moves the page.
  const arrive = () => {
    const named = arriving && document.getElementById(location.hash.slice(1));
    if (!named) return;
    const start = named === end ? (end.previousElementSibling as HTMLElement) : named;
    start.scrollIntoView({ block: 'start', behavior: 'instant' });
  };

  /// Finds where the plain part ends, which moves as its questions are opened, and gives the foot of the page the way
  /// it slides over the ending.
  const reach = () => {
    shore = rest.getBoundingClientRect().bottom + scrollY - innerHeight;
    climb = Math.max(end.offsetHeight - innerHeight, 0);
    end.style.setProperty('--climb', `${-climb}px`);
    if (foot) root.style.setProperty('--foot', `${foot.offsetHeight}px`);
    ask();
  };

  /// Moves the film on a page's phone for a window `off` pages below the page. The phones of two pages stand in one
  /// place, so the later film rises over the earlier; where the other page has none, the phone sinks away.
  const place = ({ device, take }: Page, off: number, other: Page | undefined) => {
    if (!device) return;
    const gone = Math.abs(off);
    if (!other?.device) {
      device.style.transform = `translate3d(0, ${(smooth(0, 0.9, gone) * 0.7 * height).toFixed(2)}px, 0)`;
      device.style.opacity = String(1 - smooth(0.4, 0.85, gone));
      if (take) take.box.style.transform = take.box.style.filter = '';
      return;
    }
    device.style.transform = device.style.opacity = '';
    if (!take) return;
    const rises = smooth(0.1, 0.9, off < 0 ? 1 - gone : gone);
    if (off < 0) {
      take.box.style.transform = `translate3d(0, ${((1 - rises) * 101).toFixed(3)}%, 0)`;
      take.box.style.filter = '';
    } else {
      take.box.style.transform = rises
        ? `translate3d(0, ${(rises * -7).toFixed(3)}%, 0) scale(${(1 - rises * 0.06).toFixed(4)})`
        : '';
      take.box.style.filter = rises ? `brightness(${(1 - rises * 0.6).toFixed(3)})` : '';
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

  /// Loads the pictures of a page before it is turned to.
  const near = (page: Page | undefined) => {
    page?.section.classList.add('close');
    if (page?.take) page.take.still.loading = 'eager';
  };

  /// Loads the film a visitor may see next once the one that shows has all it needs, so that it never takes the line
  /// from it.
  const queue = (page: number) => {
    const film = pages[page].take?.film;
    const next = () => {
      const coming = pages[page + 1]?.take;
      if (current === page && coming) coming.film.preload = 'auto';
    };
    if (film) film.preload = 'auto';
    if (!film || film.readyState > 3) next();
    else film.addEventListener('canplaythrough', next, { once: true });
  };

  const settle = (page: number) => {
    if (page === current) return;
    current = page;
    projector.open(pages[page]?.take);
    marks.forEach((mark, i) =>
      i === page ? mark.setAttribute('aria-current', 'true') : mark.removeAttribute('aria-current')
    );
    const beside = page === UNDER ? [pages.length - 1] : [page, page + 1, page - 1];
    for (const by of beside) {
      near(pages[by]);
      if (pages[by]) void stage?.ready(by).catch(() => {});
    }
    if (page === UNDER) return;
    queue(page);
    if (stops[page].id !== 'time') years.stop();
    else if (still) years.hold();
  };

  /// Whose time the cosmos runs by: the page the window comes from while its own story still runs, else the page it
  /// comes to.
  const telling = (at: number) => {
    const page = tells[Math.floor(at)] ? Math.floor(at) : Math.ceil(at);
    if (page === teller) return undefined;
    teller = page;
    if (stops[page].id === 'time' && !still) years.run();
    return 0;
  };

  const draw = () => {
    frame = 0;
    const down = depth(scrollY, tops);
    const at = Math.min(down, pages.length - 1);
    const page = Math.round(at);
    const over = down > pages.length - 0.08;
    const out = scrollY > shore + 1;
    if (covered !== (over && !out) || night !== out) {
      covered = over && !out;
      night = out;
      easy();
    }

    pages.forEach((each, i) =>
      dress(each, night ? pages.length : at - i, pages[at > i ? i + 1 : i - 1])
    );
    if ((begun || page) && Math.abs(at - page) < 0.04)
      settle(down > pages.length - 0.1 ? UNDER : page);

    if (night) {
      teller = NOWHERE;
      stage?.hold(undefined);
      stage?.bare(smooth(0.1, 0.75, (scrollY - shore) / innerHeight));
      stage?.show(0);
    } else {
      stage?.bare(0);
      stage?.hold(pages[0].stand);
      stage?.show(at, telling(at));
    }
    count.show(stops, at);

    root.toggleAttribute('data-near', at < 0.5);
    root.toggleAttribute('data-home', at > pages.length - 1.5);
    root.toggleAttribute('data-past', down > pages.length - 0.5);
    root.toggleAttribute('data-out', night);
    if (bar) {
      const under = scrollY - shore - innerHeight;
      if (over && under < -40) bar.dataset.over = 'paper';
      else if (over && Math.min(under, climb) > 24) bar.dataset.over = 'night';
      else delete bar.dataset.over;
    }
    colour(night ? stops[0].top : down > pages.length - 0.5 ? PAPER : stops[page].top);
  };

  const calm = () => {
    if (hush) {
      hush.setAttribute('aria-pressed', String(still));
      hush.setAttribute('aria-label', still ? 'Play motion' : 'Pause motion');
    }
    easy();
    projector.rest(still);
    if (stops[current]?.id === 'time') {
      if (still) years.hold();
      else years.run();
    }
    ask();
  };

  /// Names the reader's own place under the count and beside the phone, and says whether the sky is the one of this
  /// minute or of the evening to come.
  const greet = ({ tonight }: Stage) => {
    const { place, now } = tonight;
    if (place) stops[0].there = `You are here, in ${place}`;
    for (const line of document.querySelectorAll('[data-over-you]'))
      line.textContent = overhead(tonight);
    const chip = glass && find('[data-when]', glass);
    if (chip) chip.textContent = now ? 'Now' : 'Tonight';
  };

  /// Starts the live cosmos.
  const raise = async () => {
    const { base, revisions } = JSON.parse(canvas.dataset.files as string) as {
      base: string;
      revisions: Record<string, string>;
    };
    const needle = glass && find('[data-needle]', glass);
    const letters = glass && find('[data-facing]', glass);
    const clear = find('[data-clear]', end);
    try {
      stage = await startStage(canvas, (file) => `${base}/${file}?v=${revisions[file]}`, {
        glass: pages[0].stand,
        still,
        names: (list, facing) => {
          names.show(list, night ? clear?.getBoundingClientRect() : undefined);
          if (letters) letters.textContent = compass(facing);
          if (needle) needle.style.rotate = `${-facing}deg`;
        },
      });
      root.dataset.live = '';
      current = teller = NOWHERE;
      greet(stage);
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
  for (const { device, take } of pages)
    device?.addEventListener('click', () => {
      if (take && 'refused' in take.box.dataset) void roll(take);
    });
  hush?.addEventListener('click', () => {
    still = !still;
    rememberStopped(still);
    calm();
  });
  takeHold(pages[0].set, glass ?? undefined, () => stage);
  tellTime(find('[data-clock]'));
  tellNow();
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

/// Keeps the clock on the phone at the reader's own time.
function tellTime(face: HTMLElement | null) {
  if (!face) return;
  const tell = () => {
    face.textContent = new Date()
      .toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
      .replace(/\s?[AP]M$/i, '');
  };
  tell();
  setInterval(tell, 10000);
}

/// Keeps a line at what is true this minute, by a list the page was built with, and hides it when that has nothing.
function keepTelling<Thing>(
  name: string,
  tell: (list: Thing[], now: number) => string | undefined
) {
  const line = document.querySelector<HTMLElement>(`[data-${name}]`);
  if (!line) return;
  const list = JSON.parse(line.dataset[name] as string) as Thing[];
  const write = () => {
    const told = tell(list, Date.now());
    line.hidden = !told;
    if (told) line.textContent = told;
  };
  write();
  setInterval(write, 30000);
}

/// Says what lifts off next, and what Webb is looking at.
function tellNow() {
  keepTelling<Launch>('launches', nextUp);
  keepTelling('visits', watching);
}

/// Plays each film while it is in the window, on a page that is read by scrolling.
export function startTakes() {
  tellNow();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const takes = [...document.querySelectorAll<HTMLElement>('[data-page]')]
    .map(takeIn)
    .filter((take): take is Take => !!take);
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
