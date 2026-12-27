import desk from '@data/tailscode-desk.json';
import { smooth } from './tailscode-hours';
import { empty, fill, reel, type Reel } from './tailscode-reel';

/// The end of the day: a film that flies from the lake through the cabin's window to the desk, the picture it
/// lands in, and the desktop app at work on the display in that picture.

/// The film's shape, how many degrees of the lake it shows across, and where the horizon stands in it.
const WIDE = 1.6;
const TALL = 0.75;
const ACROSS = 41.8;
const HORIZON = 0.56;

/// Where the display's case begins and where the last thing on the desk ends, as parts of the picture's height.
const CASE = { wide: 0.328, tall: 0.408 };
const FOOT = { wide: 0.95, tall: 0.86 };

/// How wide the display is in the film, as a part of how wide it is in the upright picture, when that takes over.
const TAKES_OVER = 0.88;

const within = (low: number, value: number, high: number) => Math.min(Math.max(value, low), high);

/// Writes a style of a part of the page, now or into the plan of a turn.
export type Pen = (part: HTMLElement, name: string, value: string) => void;

/// How the desk lies in a window, in CSS pixels.
export interface Lie {
  /// How far the picture's top stands from the window's.
  drop: number;
  width: number;
  height: number;
  /// Where its words begin.
  words: number;
  /// How the lake has to be looked at for the film's first picture to lie on it: pixels to a degree, and the
  /// horizon as a part of the window's height.
  degree: number;
  rise: number;
}

/// Lays the desk in a window under a bar and above it the words, both given by their height.
export function lie(width: number, height: number, tall: boolean, bar: number, words: number): Lie {
  const shape = tall ? TALL : WIDE;
  const kind = tall ? 'tall' : 'wide';
  const high = Math.max(height, width / shape);
  const drop = within(
    height - high,
    Math.max(height * 0.965 - high * FOOT[kind], bar + words * 1.3 - high * CASE[kind]),
    0
  );
  const free = high * CASE[kind] + drop - bar - words;
  const film = tall ? height : high;
  return {
    drop,
    width: high * shape,
    height: high,
    words: bar + Math.max(free, 0) * (tall ? 0.3 : 0.5),
    degree: (film * WIDE) / ACROSS,
    rise: ((tall ? 0 : drop) + film * HORIZON) / height,
  };
}

/// Where the display is in the film at a moment, as parts of the film's picture.
export function seen(time: number): number[] {
  const at = within(0, time / desk.every, desk.way.length - 1);
  const from = Math.min(Math.floor(at), desk.way.length - 2);
  return desk.way[from].map((side, i) => side + (desk.way[from + 1][i] - side) * (at - from));
}

/// How the upright picture has to be moved and shrunk for its display to lie on the film's.
export function laid(
  time: number,
  width: number,
  height: number,
  { drop, width: wide, height: high }: Lie
) {
  const [left, top, right] = seen(time);
  const [own, head, end] = desk.tall;
  const film = height * WIDE;
  const scale = ((right - left) * film) / ((end - own) * wide);
  const x = width / 2 + (left - 0.5) * film - (width - wide) / 2 - own * wide * scale;
  const y = top * height - drop - head * high * scale;
  return { x, y, scale };
}

export class Desk {
  private readonly room: HTMLElement;
  private readonly flight: Reel;
  private readonly shot: HTMLElement;
  private readonly glass: Reel;
  private lies: Lie | undefined;
  private tall = false;
  private state: 'lake' | 'air' | 'desk' = 'lake';
  private turn = 0;
  private still = false;
  private covered = false;

  constructor(
    private section: HTMLElement,
    /// Hears whether the room hides the lake, which can rest then.
    private hides: (hidden: boolean) => void
  ) {
    this.room = section.querySelector('[data-room]') as HTMLElement;
    this.flight = reel(section.querySelector('[data-flight]') as HTMLVideoElement);
    this.shot = section.querySelector('[data-shot]') as HTMLElement;
    this.glass = reel(section.querySelector('[data-glass]') as HTMLVideoElement);
    const { film } = this.glass;
    film.addEventListener('playing', () => film.classList.add('on'));
    this.flight.film.addEventListener('ended', () => this.state === 'air' && this.land());
  }

  get landed(): boolean {
    return this.state === 'desk';
  }

  measure(lies: Lie, tall: boolean) {
    this.lies = lies;
    this.room.style.setProperty('--drop', `${lies.drop.toFixed(1)}px`);
    this.section.style.setProperty('--words-top', `${lies.words.toFixed(1)}px`);
    if (tall === this.tall) return;
    this.tall = tall;
    this.flight.film.load();
  }

  /// Loads the way there and the desk before anybody asks for them.
  near() {
    this.shot.querySelectorAll('img').forEach((image) => (image.loading = 'eager'));
    if (!this.still) fill(this.flight, 'auto');
    fill(this.glass, 'metadata');
  }

  /// Lets go of both films while the desk is far away.
  far() {
    empty(this.flight);
    empty(this.glass);
  }

  /// Flies there. Whoever wants no motion, or has waited a second for the film, finds the desk at once.
  async come() {
    this.covered = false;
    if (this.state !== 'lake') return this.work();
    this.near();
    if (this.still) return this.land();
    const turn = ++this.turn;
    const late = setTimeout(() => turn === this.turn && this.state === 'lake' && this.land(), 1200);
    try {
      this.flight.film.currentTime = 0;
      await this.flight.film.play();
    } catch {
      if (turn === this.turn && this.state === 'lake') this.land();
      return;
    } finally {
      clearTimeout(late);
    }
    if (turn !== this.turn || this.state !== 'lake') return this.flight.film.pause();
    this.enter('air');
    if (this.tall) this.follow(turn);
  }

  /// Is there without the way: for whoever comes back up to it, and under the part of the page that covers it.
  stay(covered = false) {
    this.covered = covered;
    if (this.state !== 'desk') {
      this.near();
      this.enter('desk');
    }
    this.work();
  }

  leave() {
    if (this.state === 'lake') return;
    this.turn++;
    this.state = 'lake';
    this.room.dataset.room = '';
    delete this.section.dataset.landed;
    this.flight.film.pause();
    this.glass.film.pause();
    this.glass.film.classList.remove('on');
    this.hides(false);
  }

  /// Goes past the desk for a page `off` pages away from its own.
  dress(off: number, pen: Pen) {
    const gone = Math.abs(off);
    pen(this.room, 'opacity', (1 - smooth(0.04, 0.55, gone)).toFixed(3));
    pen(this.room, 'transform', `scale(${(1 + 0.08 * smooth(0, 0.7, gone)).toFixed(4)})`);
  }

  /// Has the lake come alive again under a desk that is about to go.
  opens(off: number) {
    if (this.state === 'desk') this.hides(Math.abs(off) < 0.01);
  }

  rest(still: boolean) {
    this.still = still;
    if (still && this.state === 'air') this.land();
    this.work();
  }

  private enter(state: 'air' | 'desk') {
    this.state = state;
    this.room.dataset.room = state;
    if (state !== 'desk') return;
    this.section.dataset.landed = '';
    this.hides(true);
  }

  /// Waits for the moment the upright picture takes over from the film.
  private follow(turn: number) {
    if (turn !== this.turn || this.state !== 'air' || !this.lies) return;
    const [left, , right] = seen(this.flight.film.currentTime);
    const [own, , end] = desk.tall;
    if ((right - left) * innerHeight * WIDE >= (end - own) * this.lies.width * TAKES_OVER)
      return this.land();
    requestAnimationFrame(() => this.follow(turn));
  }

  private land() {
    const flown = this.state === 'air';
    if (flown && this.tall && this.lies) {
      const { x, y, scale } = laid(
        this.flight.film.currentTime,
        innerWidth,
        this.room.offsetHeight,
        this.lies
      );
      this.shot.animate(
        [{ transform: `translate(${x}px, ${y}px) scale(${scale})` }, { transform: 'none' }],
        { duration: 1000, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' }
      );
    }
    this.enter('desk');
    this.work();
  }

  /// Runs the desktop app on the display for as long as somebody can see it.
  private work() {
    if (this.state !== 'desk') return;
    if (this.still || this.covered) return this.glass.film.pause();
    this.glass.film.play().catch(() => this.glass.film.classList.remove('on'));
  }
}
