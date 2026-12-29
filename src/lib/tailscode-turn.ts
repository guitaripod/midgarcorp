/// A thing in a film that a visitor turns by hand. In one stretch of the film it goes round once, starts and ends
/// where it began and moves as slowly at both ends as something heavy does, so every way it can be seen from is a
/// moment of that stretch, and a hand that goes on goes round again.

/// The stretch, in seconds of the film.
export interface Round {
  from: number;
  until: number;
}

/// How much of a round a finger turns that goes once across the screen, in the app and here.
const SWEEP = 0.5;

/// How fast a round that was let go slows down, as in the app.
const FRICTION = 5;

/// Below this many rounds a second it stands.
const STILL = 0.01;

const whole = (share: number) => share - Math.floor(share);

/// How much of the round is gone at a second of the film, from 0 to 1.
export function shareAt(at: number, { from, until }: Round): number {
  const gone = Math.min(Math.max((at - from) / (until - from), 0), 1);
  return (1 - Math.cos(Math.PI * gone)) / 2;
}

/// The second of the film that shows it turned so far. Further than once round it begins again.
export function momentOf(share: number, { from, until }: Round): number {
  return from + (until - from) * (Math.acos(1 - 2 * whole(share)) / Math.PI);
}

/// Goes to one moment of a film after another as fast as the browser can show them: only ever one at a time, and
/// from there straight to the last one that was asked for.
export class Finder {
  private wanted: number | undefined;

  constructor(private film: HTMLVideoElement) {
    film.addEventListener('seeked', () => this.next());
  }

  go(to: number) {
    this.wanted = to;
    if (!this.film.seeking) this.next();
  }

  stop() {
    this.wanted = undefined;
  }

  private next() {
    const to = this.wanted;
    this.wanted = undefined;
    if (to !== undefined && Math.abs(this.film.currentTime - to) > 0.004)
      this.film.currentTime = to;
  }
}

/// A hand on the thing: it follows a finger across, goes on a little when it is let go, and takes a key as a push.
export class Turning {
  /// How far it is turned, in rounds from where it began, and how many a second it goes by itself.
  share = 0;
  private speed = 0;
  private at = 0;
  private time = 0;
  private frame = 0;
  private finder: Finder;

  constructor(
    film: HTMLVideoElement,
    private round: Round,
    private moved: (share: number) => void
  ) {
    this.finder = new Finder(film);
  }

  /// Takes hold of it where the film is.
  hold(x: number, time: number, at: number) {
    this.stop();
    this.share = shareAt(at, this.round);
    [this.at, this.time] = [x, time];
  }

  /// The finger went on to `x`, on a screen so wide.
  drag(x: number, time: number, width: number) {
    const step = ((x - this.at) / width) * SWEEP;
    const passed = Math.max(time - this.time, 4) / 1000;
    this.speed = this.speed * 0.4 + (step / passed) * 0.6;
    [this.at, this.time] = [x, time];
    this.show(this.share + step);
  }

  /// Lets it go. A finger that rested before it left meant it to stay.
  release(time: number) {
    if (time - this.time > 60) this.speed = 0;
    this.glide();
  }

  /// Gives it a push of so many rounds.
  push(rounds: number, at: number) {
    if (!this.frame) this.share = shareAt(at, this.round);
    this.speed = rounds * FRICTION;
    this.glide();
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.speed = 0;
    this.finder.stop();
  }

  private glide() {
    cancelAnimationFrame(this.frame);
    let before = performance.now();
    const go = (now: number) => {
      const passed = Math.min(Math.max(now - before, 0) / 1000, 0.1);
      before = now;
      const left = Math.exp(-passed * FRICTION);
      this.show(this.share + (this.speed * (1 - left)) / FRICTION);
      this.speed *= left;
      this.frame = Math.abs(this.speed) > STILL ? requestAnimationFrame(go) : 0;
    };
    this.frame = requestAnimationFrame(go);
  }

  private show(share: number) {
    this.share = whole(share);
    this.finder.go(momentOf(this.share, this.round));
    this.moved(this.share);
  }
}
