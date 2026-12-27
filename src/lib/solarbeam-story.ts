import passes from '@data/solarbeam-passes.json';
import { PASSES, way, type Stop } from '@data/solarbeam-way';
import { wanderers } from './cosmos/almanac';
import { yearAt, type Files, type Rect, type Tonight } from './cosmos/stage';
import { Chores, later, rememberStopped, stoppedBefore, tinge, wear } from './page-turns';
import { between, countsInMiles, dayOf, nextPass, said } from './solarbeam-far';
import { nextUp, type Launch } from './solarbeam-launches';
import { compass, Names, overhead } from './solarbeam-night';
import { raiseStage, type Stage } from './solarbeam-stage';
import { depth, smooth } from './tailscode-hours';
import { Pager } from './tailscode-pager';
import { empty, fill, reel, type Reel } from './tailscode-reel';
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

/// How much of a turn is gone when the next page's film comes up on the phone.
const RISES = 0.1;

/// The pages on which something happens from the moment they are come to: the rocket climbs, the years run, the
/// television changes its picture. Their time runs until they are left behind.
const TELLERS = ['launches', 'time', 'screens'];

/// A film on the phone: the box that slides, the still in it, the film over the still and the dusk over both.
interface Take extends Reel {
  box: HTMLElement;
  still: HTMLImageElement;
  dusk: HTMLElement;
}

interface Page {
  stop: Stop;
  section: HTMLElement;
  set: HTMLElement;
  back?: HTMLElement;
  fades: HTMLElement[];
  /// Its words, line by line, each of which goes its own way when the page is turned.
  lines: HTMLElement[];
  device?: HTMLElement;
  take?: Take;
  /// The phone's screen where the page stands still, from the set's own corner.
  stand?: Rect;
}

function takeIn(section: HTMLElement): Take | undefined {
  const film = section.querySelector<HTMLVideoElement>('video[data-film]');
  const box = film?.parentElement;
  const still = box?.querySelector('img');
  const dusk = box?.querySelector<HTMLElement>('.dusk');
  return film && box && still && dusk ? { box, still, dusk, ...reel(film) } : undefined;
}

/// Plays a film, or shows how it ends where the browser plays nothing unasked, as an iPhone that saves its battery
/// does. A tap on the phone plays it then.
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

  private write(line: HTMLElement, says: string) {
    if (line.textContent !== says) line.textContent = says;
  }

  show(stops: Stop[], at: number) {
    const from = Math.floor(at);
    const part = smooth(0.04, 0.96, at - from);
    const runs = part > 0 && part < 1;
    const km = between(stops[from].far, stops[Math.min(from + 1, stops.length - 1)].far, part);
    const { count, unit } = said(km, { miles: this.miles, runs });
    if (`${count} ${unit}` !== this.said) {
      this.said = `${count} ${unit}`;
      this.write(this.number, count);
      this.write(this.unit, unit);
    }
    const nearest = Math.round(at);
    this.write(this.there, stops[nearest].there);
    wear(this.there, 'opacity', (1 - smooth(0.12, 0.4, Math.abs(at - nearest))).toFixed(3));
  }
}

/// The years Saturn runs through on its page, and the slider that takes them over. They stand at the first one until the
/// page does, and while it is turned away from nothing is written of them.
class Years {
  private timer = 0;
  private since = 0;
  private written = NaN;

  constructor(
    private slider: HTMLInputElement,
    private label: HTMLElement,
    private stage: () => Stage | undefined,
    private stands: () => boolean
  ) {
    slider.addEventListener('input', () => {
      clearInterval(this.timer);
      this.write(Number(slider.value));
      this.stage()?.year(Number(slider.value));
    });
  }

  private write(year: number) {
    if (year === this.written) return;
    this.written = year;
    this.slider.value = String(year);
    this.slider.style.setProperty('--gone', `${((year - 1900) / 300) * 100}%`);
    this.label.textContent = String(Math.round(year));
  }

  /// Lets them run from the beginning.
  run() {
    this.stop();
    this.stage()?.year(undefined);
    this.since = performance.now();
    this.timer = window.setInterval(() => {
      if (this.stands()) this.write(yearAt((performance.now() - this.since) / 1000));
    }, 60);
  }

  stop() {
    clearInterval(this.timer);
  }

  /// Holds one year: the first of them while the page comes, and another for whoever stopped the motion.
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
  const round = find('[data-round]') as HTMLElement;
  const far = find('[data-far]') as HTMLElement;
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
    back: find<HTMLElement>('.back', section) ?? undefined,
    fades: [...section.querySelectorAll<HTMLElement>('.words, [data-fades]')],
    lines: [...section.querySelectorAll<HTMLElement>('.words > *')],
    device: find<HTMLElement>('.device', section) ?? undefined,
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
  let width = 0;
  /// Whether the pages stand upright, as on a phone, where the count is out of the way of the first one's button.
  let upright = false;
  let covered = false;
  let night = false;
  let stage: Stage | undefined;
  let still = stoppedBefore(STILL);
  let current = NOWHERE;
  let teller = NOWHERE;
  /// Whether the page's own pictures are in, before which no film and no cosmos asks for the line.
  let begun = false;
  /// Whether the page is still on its way to the part its address names.
  let arriving = location.hash.length > 1;
  let frame = 0;
  /// Where the window stood at the last look, and since when it has.
  let stood = -1;
  let stands = 0;
  const rests = () => performance.now() - stands;
  const chores = new Chores(rests);

  const projector = new Projector();
  const years = new Years(
    find<HTMLInputElement>('input', dates as ParentNode) as HTMLInputElement,
    find('output', dates as ParentNode) as HTMLElement,
    () => stage,
    () => rests() > 80
  );
  const ask = () => {
    frame ||= requestAnimationFrame(draw);
  };

  /// The cosmos rests while nobody sees it, under the plain part of the page.
  const easy = () => stage?.rest(still || covered);

  const measure = () => {
    height = sections[0].offsetHeight;
    width = innerWidth;
    upright = matchMedia('(max-aspect-ratio: 9/10)').matches;
    tops = [...sections, rest].map((part) => part.getBoundingClientRect().top + scrollY);
    for (const page of pages) {
      const screen = page.device && find('.screen', page.device);
      if (!page.device || !screen) continue;
      wear(page.device, 'transform', 'none');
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
    stage?.fit();
    reach();
    arrive();
  };

  /// A phone's browser says that the window changed whenever its own bars come or go, which the pages do not feel.
  const resized = () => {
    if (innerWidth === width && sections[0].offsetHeight === height) reach();
    else measure();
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
      const sinks = smooth(0, 0.9, gone) * 0.7 * height;
      wear(device, 'transform', `translate3d(0, ${sinks.toFixed(2)}px, 0)`);
      wear(device, 'opacity', (1 - smooth(0.4, 0.85, gone)).toFixed(3));
      if (!take) return;
      wear(take.box, 'transform', 'none');
      wear(take.dusk, 'opacity', '0');
      return;
    }
    const rises = smooth(RISES, 0.9, off < 0 ? 1 - gone : gone);
    wear(device, 'transform', 'none');
    wear(device, 'opacity', off < 0 && !rises ? '0' : '1');
    if (!take) return;
    wear(
      take.box,
      'transform',
      off < 0
        ? `translate3d(0, ${((1 - rises) * 101).toFixed(3)}%, 0)`
        : `translate3d(0, ${(rises * -7).toFixed(3)}%, 0) scale(${(1 - rises * 0.06).toFixed(4)})`
    );
    wear(take.dusk, 'opacity', off < 0 ? '0' : (rises * 0.6).toFixed(3));
  };

  /// Sets one page for a window that stands `off` pages below it.
  const dress = (page: Page, off: number, other: Page | undefined) => {
    const gone = Math.abs(off);
    const near = gone < 0.999;
    page.set.classList.toggle('near', near);
    if (page.back && !stage)
      wear(
        page.back,
        'opacity',
        near ? (off > 0 ? 1 : 1 - smooth(0.2, 0.8, gone)).toFixed(3) : '0'
      );
    if (!near) return;
    page.lines.forEach((line, i) =>
      wear(line, 'translate', `0 ${(-off * height * (0.09 + 0.05 * Math.min(i, 2))).toFixed(2)}px`)
    );
    const seen = (1 - smooth(0.05, 0.42, gone)).toFixed(3);
    for (const part of page.fades) wear(part, 'opacity', seen);
    if (glass && page === pages[0]) wear(glass, 'opacity', Math.max(1 - 4 * off, 0).toFixed(3));
    place(page, off, other);
  };

  /// Loads and unpacks the pictures of a page, and lays it out unseen, before it is turned to.
  const near = (page: Page | undefined) => {
    if (!page) return;
    page.section.classList.add('close');
    page.set.classList.add('by');
    if (!page.take) return;
    page.take.still.loading = 'eager';
    void page.take.still.decode().catch(() => {});
  };

  /// Lets go of what is more than a page away: the films, and the layers of the pages.
  const part = (beside: number[]) =>
    pages.forEach(({ set, take }, i) => {
      if (beside.includes(i)) return;
      set.classList.remove('by');
      if (take) empty(take);
    });

  /// Loads the films a visitor may see next once the one that shows has all it needs, so that they never take the line
  /// from it.
  const queue = (page: number) => {
    const { take } = pages[page];
    const next = () => {
      if (current !== page) return;
      const [coming, before] = [pages[page + 1]?.take, pages[page - 1]?.take];
      if (coming) fill(coming, 'auto');
      if (before) fill(before, 'metadata');
    };
    if (take) fill(take, 'auto');
    if (!take || take.film.readyState > 3) next();
    else take.film.addEventListener('canplaythrough', next, { once: true });
  };

  const settle = (page: number) => {
    if (page === current) return;
    current = page;
    projector.open(pages[page]?.take);
    pages.forEach(({ set }, i) => set.classList.toggle('here', i === page));
    marks.forEach((mark, i) =>
      i === page ? mark.setAttribute('aria-current', 'true') : mark.removeAttribute('aria-current')
    );
    const beside = page === UNDER ? [pages.length - 1] : [page, page + 1, page - 1];
    const ready = (by: number) => () => pages[by] && void stage?.ready(by).catch(() => {});
    chores.take([
      () => part(beside),
      ...beside.flatMap((by) => [() => near(pages[by]), ready(by)]),
      () => page !== UNDER && queue(page),
      () => stops[page]?.id !== 'time' && !still && years.hold(yearAt(0)),
    ]);
    if (stops[page]?.id !== 'time') years.stop();
    else if (still) years.hold();
    else {
      stage?.show(page, 0);
      years.run();
    }
  };

  /// Whose time the cosmos runs by: the page the window comes from while its own story still runs, else the page it
  /// comes to.
  const telling = (at: number) => {
    const page = tells[Math.floor(at)] ? Math.floor(at) : Math.ceil(at);
    if (page === teller) return undefined;
    teller = page;
    if (stops[page].id === 'time' && !still) years.hold(yearAt(0));
    return 0;
  };

  /// Colours the header and what the browser draws above the page for what lies under them, and puts away what belongs to
  /// the pages alone. The browser works all of it out anew, so a page that is being turned gets it when it stands.
  const trim = (y: number, down: number) => {
    const past = down > pages.length - 0.5;
    round.toggleAttribute('data-home', down > pages.length - 1.5);
    round.toggleAttribute('data-past', past);
    if (bar) {
      const under = y - shore - innerHeight;
      const wears =
        down > pages.length - 0.08
          ? under < -40
            ? 'paper'
            : Math.min(under, climb) > 24
              ? 'night'
              : undefined
          : undefined;
      if (wears !== bar.dataset.over) {
        if (wears) bar.dataset.over = wears;
        else delete bar.dataset.over;
      }
    }
    const page = Math.min(Math.round(down), pages.length - 1);
    colour(night ? stops[0].top : past ? PAPER : stops[page].top);
  };

  const draw = () => {
    frame = 0;
    const y = scrollY;
    if (y !== stood) {
      stood = y;
      stands = performance.now();
    }
    const down = depth(y, tops);
    const at = Math.min(down, pages.length - 1);
    const page = Math.round(at);
    const over = down > pages.length - 0.08;
    const out = y > shore + 1;
    if (covered !== (over && !out) || night !== out) {
      covered = over && !out;
      night = out;
      easy();
    }

    pages.forEach((each, i) =>
      dress(each, night ? pages.length : at - i, pages[at > i ? i + 1 : i - 1])
    );
    const to = down > pages.length - 0.1 ? UNDER : page;
    const lands = (begun || page > 0) && to !== current && Math.abs(at - page) < 0.04;
    /// A page that is all but there gets what it needs once the last of the way takes no more care.
    const landed = Math.abs(at - page) < 0.004 || rests() > 60;
    if (lands && landed) settle(to);

    if (night) {
      teller = NOWHERE;
      stage?.hold(undefined);
      stage?.bare(smooth(0.1, 0.75, (y - shore) / innerHeight));
      stage?.show(0);
    } else {
      stage?.bare(0);
      stage?.hold(pages[0].stand);
      stage?.show(at, telling(at));
    }
    count.show(stops, at);
    wear(far, 'opacity', (upright ? smooth(0.5, 0.9, at) : 1).toFixed(3));

    if (night || down > pages.length - 0.98 || landed) trim(y, down);
    if (!landed) ask();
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
  const greet = (tonight: Tonight) => {
    const { place, now } = tonight;
    if (place) stops[0].there = `You are here, in ${place}`;
    for (const line of document.querySelectorAll('[data-over-you]'))
      line.textContent = overhead(tonight);
    const chip = glass && find('[data-when]', glass);
    if (chip) chip.textContent = now ? 'Now' : 'Tonight';
  };

  /// Starts the live cosmos.
  const raise = async () => {
    const files = JSON.parse(canvas.dataset.files as string) as Files;
    const needle = glass && find('[data-needle]', glass);
    const letters = glass && find('[data-facing]', glass);
    const clear = find('[data-clear]', end);
    const first = { glass: pages[0].stand, still };
    try {
      stage = await raiseStage(canvas, files, first, {
        names: (list, facing) => {
          names.show(list, night ? clear?.getBoundingClientRect() : undefined);
          if (letters && letters.textContent !== compass(facing))
            letters.textContent = compass(facing);
          if (needle) wear(needle, 'rotate', `${(-facing).toFixed(1)}deg`);
        },
        lost: () => {
          stage = undefined;
          delete root.dataset.live;
          root.dataset.plain = '';
          ask();
        },
      });
      stage.fit();
      root.dataset.live = '';
      current = teller = NOWHERE;
      greet(stage.tonight);
      calm();
    } catch {
      root.dataset.plain = '';
    }
  };

  const pager = new Pager(() => tops);
  for (const moves of ['touchstart', 'wheel', 'keydown', 'pointerdown'])
    addEventListener(moves, () => (arriving = false), { capture: true, once: true, passive: true });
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
    rememberStopped(STILL, still);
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
