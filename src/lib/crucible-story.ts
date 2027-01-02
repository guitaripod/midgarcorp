import { evening, tracks, type Chapter } from '@data/crucible-evening';
import { openRoom, type Files, type Glow, type Room } from './cinema/room';
import { COMFORT, dimmed, mixed, Shines, type Comfort } from './cinema/shine';
import { between, moved, seen, TALL, WIDE, type Extent, type Place } from './cinema/view';
import {
  beyond,
  Chores,
  later,
  NOWHERE,
  PATIENCE,
  played,
  rememberStopped,
  stoppedBefore,
  thrifty,
  tiedUp,
  ties,
  tinge,
  UNDER,
  wear,
  type Pen,
} from './page-turns';
import { clock, depth, smooth, turned, turnTime } from './tailscode-hours';
import { Pager } from './tailscode-pager';
import { empty, fill, reel, type Reel } from './tailscode-reel';

/// Runs the evening on Crucible's landing page: which chapter the window is on, where the camera stands between two of
/// them, what the television plays, and how the room is lit by it.

const STILL = 'crucible-still';
const DARK = '#0b0a09';
const PAPER = '#f6efe4';

/// How many milliseconds lie between two looks at what the television shines. A film has no more pictures than that.
const LOOKS = 40;

/// The most pixels the room is drawn with from side to side, which is what its pictures have.
const FINE = { wide: 2565, tall: 1080 };

/// How long a film rests on its last picture before it begins again.
const RESTS = 2600;

/// How long the lamp takes to go out.
const GOES_OUT = 1.6;

/// When Eye Comfort's lights come on by themselves, in seconds, until a visitor picks one.
const DIMS: [number, Comfort][] = [
  [1.8, 'evening'],
  [5.5, 'bedtime'],
];

interface Take extends Reel {
  still: HTMLImageElement;
}

interface Page {
  chapter: Chapter;
  section: HTMLElement;
  set: HTMLElement;
  room: HTMLElement;
  /// What fades over the chapter before: the television's picture, and the still room where no live one is.
  comes: HTMLElement[];
  tv: HTMLElement;
  /// What is held before the television.
  hand?: HTMLElement;
  fades: HTMLElement[];
  lines: HTMLElement[];
  takes: Take[];
  shines: Shines;
  place: Place;
}

const find = <T extends Element = HTMLElement>(what: string, on: ParentNode = document) =>
  on.querySelector<T>(what);
const all = <T extends Element = HTMLElement>(what: string, on: ParentNode = document) => [
  ...on.querySelectorAll<T>(what),
];

const takesIn = (section: HTMLElement): Take[] =>
  all<HTMLVideoElement>('video[data-film]', section).map((film) => ({
    still: find<HTMLImageElement>('img', film.previousElementSibling as HTMLElement)!,
    ...reel(film),
  }));

/// Plays a film, or shows a telling picture of it where the browser plays nothing unasked, as an iPhone that saves its
/// battery does. A tap on the screen plays it then.
async function roll(take: Take) {
  const { film, still } = take;
  fill(take, 'auto');
  try {
    await film.play();
    delete film.dataset.refused;
  } catch (error) {
    if ((error as DOMException).name !== 'NotAllowedError') return;
    film.dataset.refused = '';
    still.src = still.dataset.told as string;
  }
}

/// Plays what the chapter the window is on shows, over and over with a rest between. Where a phone goes on with what the
/// television stopped, both begin together.
class Projector {
  private takes: Take[] = [];
  private timer = 0;
  private still = false;

  open(takes: Take[]) {
    if (takes === this.takes) return;
    this.hold();
    this.takes = takes;
    this.start();
  }

  private start() {
    const { takes } = this;
    if (!takes.length || this.still) return;
    for (const { film } of takes) {
      film.onended = null;
      if (film.readyState > 0) film.currentTime = 0;
    }
    takes[0].film.onended = () => {
      this.timer = window.setTimeout(() => this.takes === takes && this.start(), RESTS);
    };
    for (const take of takes) void roll(take);
  }

  /// Stops the films where they are, for a chapter that is about to be turned.
  hold() {
    clearTimeout(this.timer);
    for (const { film } of this.takes) film.pause();
  }

  rest(still: boolean) {
    if (still === this.still) return;
    this.still = still;
    if (still) this.hold();
    else if (this.takes[0]?.film.ended) this.start();
    else for (const take of this.takes) if (!take.film.ended) void roll(take);
  }
}

/// Eye Comfort's switch, and the light it lays over the television. It goes through its lights by itself until the
/// visitor picks one.
class Dimmer {
  light: readonly number[] = COMFORT.off;
  private timers: number[] = [];
  private own = false;

  constructor(
    private switches: HTMLInputElement[],
    private over: HTMLElement | null,
    private changed: () => void
  ) {
    for (const one of switches)
      one.addEventListener('change', () => {
        this.own = true;
        this.stop();
        this.lay(one.value as Comfort);
      });
  }

  private lay(light: Comfort) {
    this.light = COMFORT[light];
    for (const one of this.switches) one.checked = one.value === light;
    if (this.over)
      this.over.style.backgroundColor = `rgb(${this.light.map((part) => Math.round(part * 255)).join(' ')})`;
    this.changed();
  }

  /// Begins with the film as it is. Who wants nothing to move sees the mild light from the start.
  begin(still: boolean) {
    if (this.own) return;
    this.stop();
    this.lay(still ? 'evening' : 'off');
    if (still) return;
    this.timers = DIMS.map(([after, light]) =>
      window.setTimeout(() => this.lay(light), after * 1000)
    );
  }

  stop() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }
}

/// The button that shows what is covered on a page of a show, and covers it again. Says how much of it is bare.
function uncovers(button: HTMLButtonElement | null, changed: () => void): () => boolean {
  const bare = find('[data-bare]');
  button?.addEventListener('click', () => {
    const shows = button.getAttribute('aria-pressed') !== 'true';
    button.setAttribute('aria-pressed', String(shows));
    bare?.toggleAttribute('data-shown', shows);
    changed();
  });
  return () => button?.getAttribute('aria-pressed') === 'true';
}

/// Starts the evening where the page is dressed for it (`data-story` on the root, which a line in the page's head
/// decides before anything is painted). Says whether it did.
export function startStory(root = document.documentElement): boolean {
  const canvas = find<HTMLCanvasElement>('[data-room]');
  const sections = all('[data-page]');
  const rest = find('[data-sheet-of-paper]');
  const end = find('[data-end]');
  if (!('story' in root.dataset) || !canvas || !rest || !end) return false;

  const chapters = evening(true);
  const bar = find('[data-bar]');
  const player = find('[data-player]');
  const hush = find<HTMLButtonElement>('[data-hush]');
  const marks = all<HTMLAnchorElement>('[data-rail] a');
  const fillings = marks.map((mark) => find('b', mark) as HTMLElement);
  const name = find('[data-name]') as HTMLElement;
  const face = find('[data-clock]') as HTMLElement;
  const colour = tinge(find<HTMLMetaElement>('meta[name="theme-color"]'));

  const pages: Page[] = sections.map((section) => {
    const chapter = chapters.find(({ id }) => id === section.id) as Chapter;
    const tv = find('.tv', section) as HTMLElement;
    return {
      chapter,
      section,
      set: find('.set', section) as HTMLElement,
      room: find('.room', section) as HTMLElement,
      comes: [tv, find('.plate', section) as HTMLElement],
      tv,
      hand: find<HTMLElement>('.hand', section) ?? undefined,
      fades: all('.words, [data-fades]', section),
      lines: all('.words > *', section),
      takes: takesIn(section),
      shines: new Shines(tracks[chapter.film]),
      place: { size: 1, x: 0, y: 0 },
    };
  });
  const clear = new Shines(tracks.clear);

  let tops: number[] = [];
  let height = 1;
  let width = 0;
  let extent: Extent = WIDE;
  let tall = false;
  let room: Room | undefined;
  /// Where the canvas was laid out to have its television.
  let laid: Place = { size: 1, x: 0, y: 0 };
  /// Whether the processor has to put the page together, as it does where no graphics chip draws the room.
  let flat = false;
  let still = stoppedBefore(STILL);
  let current = NOWHERE;
  /// Whether the page's own pictures are in, before which no film and no room asks for the line.
  let begun = false;
  /// Whether the page is still on its way to the part its address names.
  let arriving = location.hash.length > 1;
  let frame = 0;
  let covered = false;
  /// The turn that is under way: where it leaves the window, what the browser plays for it, and when it began.
  let leaping:
    | {
        top: number;
        motions: Animation[];
        from: number;
        to: number;
        began: number;
        lasts: number;
      }
    | undefined;
  /// The pages that a finger may turn between right now, which hang on how far the window is scrolled.
  let strings: { first: number; end: number; motions: Animation[] } | undefined;
  let tying = 0;
  /// The page that stays in the window wherever that is scrolled to, while the plain part slides over it or off it.
  let pinned: number | undefined;
  /// Where the window stood at the last look, and since when it has.
  let stood = -1;
  let stands = 0;
  /// The lamp, the dusk and the sun as they were last drawn: a lamp takes a moment to go out or to come on.
  let besides: number[] | undefined;
  let looked = 0;
  const rests = () => (leaping ? 0 : performance.now() - stands);
  const chores = new Chores(rests);
  const hangs = ties();
  const projector = new Projector();

  const ask = () => {
    frame ||= requestAnimationFrame(draw);
  };
  const dimmer = new Dimmer(
    all<HTMLInputElement>('[data-comfort] input'),
    find('[data-tint]'),
    () => ask()
  );
  const bare = uncovers(find<HTMLButtonElement>('[data-uncover]'), () => ask());

  const measure = () => {
    leaping?.motions.forEach((motion) => motion.finish());
    untie();
    height = sections[0].offsetHeight;
    width = innerWidth;
    tall = matchMedia('(max-aspect-ratio: 9/10)').matches;
    extent = tall ? TALL : WIDE;
    tops = [...sections, rest].map((part) => part.getBoundingClientRect().top + scrollY);
    for (const page of pages) {
      wear(page.room, 'transform', 'none');
      const at = page.tv.getBoundingClientRect();
      const from = page.set.getBoundingClientRect();
      page.place = {
        size: at.width,
        x: at.left - from.left + at.width / 2,
        y: at.top - from.top + at.height / 2,
      };
    }
    lay();
    arrive();
    ask();
  };

  /// Gives the live room its size, large enough for the closest the camera comes.
  const lay = () => {
    const size = Math.max(...pages.map(({ place }) => place.size));
    laid = { size, x: extent.left * size, y: extent.up * size };
    const across = (extent.left + extent.right) * size;
    const down = (extent.up + extent.down) * size;
    canvas.style.width = `${across}px`;
    canvas.style.height = `${down}px`;
    const fine = Math.min(across * devicePixelRatio, tall ? FINE.tall : FINE.wide);
    room?.fit(Math.round(fine), Math.round((fine * down) / across));
  };

  /// A phone's browser says that the window changed whenever its own bars come or go, which the pages do not feel.
  const resized = () => {
    reach();
    if (innerWidth === width && sections[0].offsetHeight === height) ask();
    else if (tall !== matchMedia('(max-aspect-ratio: 9/10)').matches) void turnOver();
    else measure();
  };

  /// Says how tall the foot of the page is, which lies within the plain part, or the window could not rest on it.
  const reach = () => {
    const foot = find('.foot');
    if (foot) root.style.setProperty('--foot', `${foot.offsetHeight}px`);
  };

  /// A window that was upright and no longer is sees another picture of the room.
  const turnOver = async () => {
    room?.end();
    room = undefined;
    delete root.dataset.live;
    measure();
    await raise();
  };

  /// Goes to the part of the page its address names. Safari on an iPhone looks for it before its own bars have taken
  /// their share of the window, so this goes there again each time the pages change their height, until the visitor moves
  /// the page.
  const arrive = () => {
    const named = arriving && document.getElementById(location.hash.slice(1));
    if (named) named.scrollIntoView({ block: 'start', behavior: 'instant' });
  };

  /// What lights the room on a page right now.
  const glowOf = ({ chapter, takes, shines }: Page): Glow => {
    const film = takes[0]?.film;
    const time = film && !('refused' in film.dataset) ? film.currentTime : 0;
    let shine = shines.at(time);
    if (chapter.id === 'unspoiled' && bare()) shine = clear.at(0);
    if (chapter.id === 'comfort') shine = dimmed(shine, dimmer.light);
    const burns = chapter.dims ? 1 - smooth(chapter.dims, chapter.dims + GOES_OUT, time) : 1;
    return { shine, beside: [chapter.room.lamp * burns, chapter.room.dusk, chapter.room.sun] };
  };

  /// How much of the next page's light there is when so much of the turn to it is gone.
  const lit = (gone: number) => smooth(0.08, 0.85, gone);

  /// Lights the room for a window that stands so much of the way from one page to another.
  const light = (from: Page, to: Page, gone: number) => {
    if (!room) return;
    const now = performance.now();
    const [a, b] = [glowOf(from), from === to ? undefined : glowOf(to)];
    const part = lit(gone);
    const beside = b ? mixed(a.beside, b.beside, part) : a.beside;
    const eases = besides && from === to ? 1 - Math.exp(-(now - looked) / 260) : 1;
    besides = besides ? mixed(besides, beside, eases) : beside;
    looked = now;
    const shine = b ? mixed(a.shine, b.shine, part) : a.shine;
    const shows = from === to ? seen(from.place, extent, width, height * 1.2) : undefined;
    room.draw({ shine, beside: besides }, shows);
  };

  /// Writes what time it is and which chapter that makes it.
  const tell = (from: Page, to: Page, gone: number) => {
    const part = smooth(0.1, 0.9, gone);
    const minutes = from.chapter.clock + (to.chapter.clock - from.chapter.clock) * part;
    const says = clock(minutes);
    if (face.textContent !== says) face.textContent = says;
    const { short } = (gone < 0.5 ? from : to).chapter;
    if (name.textContent !== short) name.textContent = short;
  };

  /// Fills the pieces of the line up to the chapter that shows, and its own as far as its film has gone.
  const fillLine = (page: number) => {
    const film = pages[page]?.takes[0]?.film;
    const done = film?.duration ? film.currentTime / film.duration : 1;
    fillings.forEach((filling, i) =>
      wear(filling, '--done', i < page ? '1' : i > page ? '0' : done.toFixed(3))
    );
  };

  /// Has only these pages stand in the window.
  const near = (...these: number[]) =>
    pages.forEach(({ set }, i) => set.classList.toggle('near', these.includes(i)));

  /// Has the words of a page go their own ways, line by line.
  const spread = ({ lines }: Page, off: number, pen: Pen) =>
    lines.forEach((line, i) => {
      const way = -off * height * (0.08 + 0.045 * Math.min(i, 3));
      pen(line, 'translate', flat ? 'none' : `0 ${way.toFixed(2)}px`);
    });

  /// Sets one page, but for its words' ways, for a window that stands `off` pages below it. The televisions of two pages
  /// stand in one place all the way, so the later picture comes up over the earlier.
  const dress = (page: Page, off: number, other: Page | undefined, pen: Pen) => {
    const gone = Math.abs(off);
    const camera = other && !flat ? between(page.place, other.place, gone) : page.place;
    pen(page.room, 'transform', moved(page.place, camera, extent));
    const comes = off < 0 ? smooth(0.15, 0.75, 1 - gone) : 1;
    for (const part of page.comes)
      pen(part, 'opacity', flat ? (comes < 0.5 ? '0' : '1') : comes.toFixed(3));
    const shows = (1 - smooth(0.04, 0.4, gone)).toFixed(3);
    for (const part of page.fades) pen(part, 'opacity', shows);
    if (!page.hand) return;
    const sinks = smooth(0, 0.85, gone) * 0.8 * height;
    pen(page.hand, 'transform', `translate3d(0, ${sinks.toFixed(1)}px, 0)`);
    pen(page.hand, 'opacity', (1 - smooth(0.45, 0.85, gone)).toFixed(3));
  };

  /// Takes the camera of the live room so much of the way from one page to another.
  const film = (from: Page, to: Page, gone: number, pen: Pen) =>
    pen(canvas, 'transform', moved(laid, between(from.place, to.place, gone), extent));

  /// Loads and unpacks the pictures of a page, and lays it out unseen, before it is turned to.
  const warm = async (page: Page | undefined) => {
    if (!page) return;
    page.set.classList.add('by');
    const pictures = all<HTMLImageElement>(room ? '.tv img, .hand img' : 'img', page.set);
    await Promise.all(
      pictures.map((picture) => {
        picture.loading = 'eager';
        return picture.decode().catch(() => {});
      })
    );
  };

  /// Lets go of what is more than a page away: the films, and the layers of the pages.
  const part = (beside: number[]) =>
    pages.forEach(({ set, takes }, i) => {
      if (beside.includes(i)) return;
      set.classList.remove('by');
      takes.forEach(empty);
    });

  /// Loads the films a visitor may see next once the one that shows has all it needs, so that they never take the line
  /// from it.
  const queue = (page: number) => {
    const { takes } = pages[page];
    const next = () => {
      if (current !== page) return;
      for (const take of pages[page + 1]?.takes ?? []) fill(take, thrifty() ? 'metadata' : 'auto');
      for (const take of pages[page - 1]?.takes ?? []) fill(take, 'metadata');
    };
    for (const take of takes) fill(take, 'auto');
    const [first] = takes;
    if (!first || first.film.readyState > 3) next();
    else first.film.addEventListener('canplaythrough', next, { once: true });
  };

  /// Has the line of chapters say which one this is.
  const point = (page: number) =>
    marks.forEach((mark, i) =>
      i === page ? mark.setAttribute('aria-current', 'true') : mark.removeAttribute('aria-current')
    );

  const settle = (page: number) => {
    if (page === current) return;
    current = page;
    projector.open(pages[page]?.takes ?? []);
    pages.forEach(({ set }, i) => set.classList.toggle('here', i === page));
    point(page);
    root.toggleAttribute('data-away', page !== 0);
    const beside = page === UNDER ? [pages.length - 1] : [page, page + 1, page - 1];
    chores.take([
      ...beside.map((by) => () => void warm(pages[by])),
      () => page !== UNDER && queue(page),
      () => part(beside),
    ]);
    if (pages[page]?.chapter.id === 'comfort') dimmer.begin(still);
    else dimmer.stop();
  };

  /// Colours the header and what the browser draws above the page for what lies under them, and puts the player away with
  /// the chapters.
  const trim = (down: number) => {
    const past = down > pages.length - 0.5;
    player?.toggleAttribute('data-past', past);
    const wears =
      down > pages.length - 0.08
        ? end.getBoundingClientRect().top > 40
          ? 'paper'
          : 'dark'
        : undefined;
    if (bar && wears !== bar.dataset.over) {
      if (wears) bar.dataset.over = wears;
      else delete bar.dataset.over;
    }
    colour(wears === 'paper' ? PAPER : DARK);
  };

  /// Goes from one page straight to another, whatever lies between: the window is on the other at once, where nothing
  /// shows of it since all of a page stands fixed, and the browser plays the way there.
  const leap = async (from: number, to: number) => {
    const down = to > from;
    const [up, low] = down ? [pages[from], pages[to]] : [pages[to], pages[from]];
    const known = pages[to].set.classList.contains('by');
    untie();
    projector.hold();
    point(to);
    root.toggleAttribute('data-away', to !== 0);
    if (pages[to].chapter.id === 'comfort') dimmer.begin(still);
    const loads = warm(pages[to]);
    if (!known) await Promise.race([loads, new Promise((go) => setTimeout(go, PATIENCE))]);
    near(from, to);
    const lasts = turnTime(to - from);
    const motions = played(lasts, flat, (gone, pen) => {
      const at = down ? gone : 1 - gone;
      dress(up, at, low, pen);
      dress(low, at - 1, up, pen);
      spread(up, at, pen);
      spread(low, at - 1, pen);
      film(pages[from], pages[to], gone, pen);
    });
    leaping = { top: tops[to], motions, from, to, began: performance.now(), lasts };
    scrollTo({ top: tops[to], behavior: 'instant' });
    const [first] = motions;
    await first?.ready.catch(() => {});
    if (leaping) leaping.began = Number(first?.startTime ?? performance.now());
    const { takes } = pages[to];
    if (!still) for (const take of takes) fill(take, 'auto');
    trim(to);
    ask();
    await first?.finished.catch(() => {});
    leaping = undefined;
    ask();
  };

  /// Gets a turn over with, for whoever wants to be elsewhere already.
  const hurry = () => {
    if (!leaping) return;
    for (const motion of leaping.motions) motion.updatePlaybackRate(3);
    const now = performance.now();
    const gone = (now - leaping.began) / leaping.lasts;
    leaping.lasts /= 3;
    leaping.began = now - gone * leaping.lasts;
  };

  /// Ties the page in the window and the two beside it to how far the window is scrolled, for the next finger. That
  /// takes some milliseconds, so it is done while a page stands and nothing on it is on its way.
  const tie = () => {
    clearTimeout(tying);
    tying = 0;
    const at = depth(scrollY, tops);
    const page = Math.round(at);
    const stays = page < pages.length && Math.abs(at - page) < 0.004;
    if (flat || leaping || pinned !== undefined || !stays) return;
    const first = Math.max(page - 1, 0);
    const end = Math.min(page + 1, pages.length - 1);
    if (strings?.first === first && strings.end === end) return;
    untie();
    const these = Array.from({ length: end - first + 1 }, (_, i) => first + i);
    const motions = tiedUp(tops, first, end, (now, pen) => {
      for (const i of these) {
        const off = Math.min(Math.max(now - i, -1), 1);
        dress(pages[i], off, pages[now > i ? i + 1 : i - 1], beyond(Math.abs(off), pen));
      }
      const from = Math.min(Math.floor(now), end - 1);
      film(pages[from], pages[from + 1], now - from, pen);
    });
    strings = { first, end, motions };
    near(...these);
  };

  const tieSoon = () => {
    if (!hangs || tying || flat || !begun) return;
    const look = () => {
      if (rests() > 120) tie();
      else tying = window.setTimeout(look, 60);
    };
    tying = window.setTimeout(look, 130);
  };

  /// Lets go of them, each part where it is.
  const untie = () => {
    if (!strings) return;
    const { motions } = strings;
    strings = undefined;
    clothe(Math.min(depth(scrollY, tops), pages.length - 1));
    for (const motion of motions) motion.cancel();
  };

  /// The page whose neighbours hang on the scroll place.
  const tied = () => strings && (strings.first ? strings.first + 1 : strings.end - 1);

  /// Sets the one or two pages that show in a window `at` pages down, but for what hangs on the scroll place. The words
  /// never do: Safari draws them anew when it begins to move them by itself, and nobody sees how often they move while
  /// they fade.
  const clothe = (at: number) => {
    const [from, to] = [Math.floor(at), Math.ceil(at)];
    const shown = [...new Set([from, to])];
    for (const i of shown) spread(pages[i], at - i, wear);
    if (strings) return;
    near(...shown);
    for (const i of shown) dress(pages[i], at - i, pages[at > i ? i + 1 : i - 1], wear);
    film(pages[from], pages[to], at - from, wear);
  };

  const draw = () => {
    frame = 0;
    if (leaping && Math.abs(scrollY - leaping.top) < 2) {
      const gone = turned((performance.now() - leaping.began) / leaping.lasts);
      const [from, to] = [pages[leaping.from], pages[leaping.to]];
      light(from, to, gone);
      tell(from, to, gone);
      fillLine(gone < 0.5 ? leaping.from : leaping.to);
      return ask();
    }
    if (leaping) for (const motion of leaping.motions) motion.finish();
    leaping = undefined;
    const y = scrollY;
    if (y !== stood) {
      stood = y;
      stands = performance.now();
    }
    const down = depth(y, tops);
    const at = pinned ?? Math.min(down, pages.length - 1);
    const page = Math.round(at);
    covered = down > pages.length - 0.02;
    if (strings && (at < strings.first || at > strings.end)) untie();
    if (down < pages.length - 0.08 && page !== tied()) tieSoon();
    clothe(at);
    const to = down > pages.length - 0.1 ? UNDER : page;
    const lands = (begun || page > 0) && to !== current && Math.abs(at - page) < 0.04;
    const landed = Math.abs(at - page) < 0.004 || rests() > 60;
    if (lands && landed) settle(to);
    const from = Math.floor(at);
    const next = pages[Math.min(from + 1, pages.length - 1)];
    light(pages[from], at > from ? next : pages[from], at - from);
    tell(pages[from], next, at - from);
    fillLine(page);
    trim(down);
    if (!landed) ask();
  };

  /// Keeps the room lit by the film while one plays, and the line at the chapter's place in it.
  const watch = () => {
    if (!covered && !document.hidden && !leaping && !(still && rests() > 2000)) ask();
  };

  const calm = () => {
    if (hush) {
      hush.setAttribute('aria-pressed', String(still));
      hush.setAttribute('aria-label', still ? 'Play motion' : 'Pause motion');
    }
    projector.rest(still);
    if (pages[current]?.chapter.id === 'comfort') {
      if (still) dimmer.stop();
      else dimmer.begin(false);
    }
    stands = performance.now();
    ask();
  };

  const flatten = () => {
    untie();
    root.dataset.plain = '';
    flat = true;
    ask();
  };

  /// Brings the live room up over the still ones.
  const raise = async () => {
    const files = JSON.parse(canvas.dataset.files as string) as Record<'wide' | 'tall', Files>;
    const anyway = new URLSearchParams(location.search).has('anyway');
    try {
      room = await openRoom(canvas, files[tall ? 'tall' : 'wide'], { tall, anyway }, () => {
        room = undefined;
        delete root.dataset.live;
      });
      lay();
      besides = undefined;
      draw();
      root.dataset.live = '';
    } catch {
      flatten();
    }
  };

  const pager = new Pager({
    tops: () => tops,
    leap,
    hurry,
    pin(page) {
      untie();
      if (page !== undefined && page !== current) void warm(pages[page]);
      pinned = page;
      ask();
    },
  });
  for (const moves of ['touchstart', 'wheel', 'keydown', 'pointerdown'])
    addEventListener(moves, () => (arriving = false), { capture: true, once: true, passive: true });
  if (hangs) addEventListener('touchstart', () => tie(), { passive: true });
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', resized);
  document.addEventListener('focusin', ({ target }) => {
    const on = pages.findIndex(({ section }) => section.contains(target as Node));
    if (on >= 0 && on !== pager.page) pager.turnTo(on);
  });
  document.addEventListener('click', (event) => {
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>(
      'a[href*="#"]:not([data-get])'
    );
    if (link?.pathname !== location.pathname || event.metaKey || event.ctrlKey) return;
    const on = pages.findIndex(({ section }) => `#${section.id}` === link.hash);
    const part = on < 0 && rest.querySelector<HTMLElement>(link.hash);
    if (on < 0 && !part) return;
    event.preventDefault();
    history.replaceState(null, '', on ? link.hash : location.pathname);
    if (!part) return pager.turnTo(on);
    const down = part.getBoundingClientRect().top - rest.getBoundingClientRect().top;
    pager.turnTo(pages.length, down - parseFloat(getComputedStyle(part).scrollMarginTop));
  });
  /// A chapter that is pointed at in the line is likely to be asked for next.
  marks.forEach((mark, i) => mark.addEventListener('pointerenter', () => void warm(pages[i])));
  for (const { tv, hand, takes } of pages)
    for (const screen of [tv, hand])
      screen?.addEventListener('click', () => {
        for (const take of takes) if ('refused' in take.film.dataset) void roll(take);
      });
  hush?.addEventListener('click', () => {
    still = !still;
    rememberStopped(STILL, still);
    calm();
  });
  reach();
  measure();
  void document.fonts?.ready.then(() => {
    reach();
    measure();
  });
  calm();
  setInterval(watch, LOOKS);
  later(() => {
    begun = true;
    arrive();
    ask();
    void raise();
  });
  return true;
}

/// Colours the header and what the browser draws above a page that is read by scrolling for what lies under them.
function dressHeader(root = document.documentElement) {
  const bar = find('[data-bar]');
  const rest = find('[data-sheet-of-paper]');
  const end = find('[data-end]');
  if (!bar || !rest || !end) return;
  const colour = tinge(find<HTMLMetaElement>('meta[name="theme-color"]'));
  const under = (part: HTMLElement) => part.getBoundingClientRect().top < 40;
  const look = () => {
    const paper = under(rest) && !under(end);
    if (paper) bar.dataset.over = 'paper';
    else if (scrollY > 24) bar.dataset.over = 'dark';
    else delete bar.dataset.over;
    root.toggleAttribute('data-away', scrollY > innerHeight / 2);
    colour(paper ? PAPER : DARK);
  };
  let waits = 0;
  addEventListener('scroll', () => (waits ||= requestAnimationFrame(() => ((waits = 0), look()))), {
    passive: true,
  });
  look();
}

/// Plays each film while it is in the window, on a page that is read by scrolling, and has the switches do their work.
export function startTakes() {
  const less = matchMedia('(prefers-reduced-motion: reduce)').matches;
  dressHeader();
  uncovers(find<HTMLButtonElement>('[data-uncover]'), () => {});
  new Dimmer(all<HTMLInputElement>('[data-comfort] input'), find('[data-tint]'), () => {}).begin(
    true
  );
  if (less) return;
  const takes = all('[data-page]').flatMap(takesIn);
  const watch = new IntersectionObserver(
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
    watch.observe(film);
  }
}
