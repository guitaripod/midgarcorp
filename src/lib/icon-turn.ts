/// The sheet `tools/icons/build.py` renders: half a turn in 36 steps, six in a row. Both sides of an
/// icon carry its drawing, so after half a turn it stands as it did at the start.
const STEPS = 36;
const ACROSS = 6;
const HALF_TURN_MS = 1200;
const SETTLE_MS = 700;

const slowAtBothEnds = (at: number) => (at < 0.5 ? 4 * at ** 3 : 1 - (2 - 2 * at) ** 3 / 2);
const slowAtTheEnd = (at: number) => 1 - (1 - at) ** 3;

export const isStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const isSavingData = () =>
  Boolean((navigator as { connection?: { saveData?: boolean } }).connection?.saveData);

/// Runs once the page itself has loaded, so no sheet competes with it.
export function onceLoaded(start: () => void) {
  const soon = () => setTimeout(start, 600);
  if (document.readyState === 'complete') soon();
  else window.addEventListener('load', soon, { once: true });
}

/// An icon that turns around once when it is first seen or pointed at, and, unless it is a link, with
/// the finger that drags it.
export class IconTurn {
  private angle = 0;
  private frame = 0;
  private ready?: Promise<boolean>;
  private readonly sheet = document.createElement('span');

  constructor(
    private readonly home: HTMLElement,
    isDragged = true
  ) {
    this.sheet.className = 'icon-turn__sheet';
    home.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse') this.turnOnce();
    });
    if (!isDragged) return;
    home.addEventListener('dragstart', (event) => event.preventDefault());
    home.addEventListener('pointerdown', (event) => this.hold(event));
  }

  async turnOnce() {
    if ((await this.load()) && !this.frame && !this.home.classList.contains('is-held')) {
      this.glide(this.nearest(this.angle) + STEPS, HALF_TURN_MS, slowAtBothEnds);
    }
  }

  private load(): Promise<boolean> {
    this.ready ??= (async () => {
      const picture = new Image();
      picture.src = this.home.dataset.sheet ?? '';
      try {
        await picture.decode();
      } catch {
        return false;
      }
      this.sheet.style.backgroundImage = `url("${picture.src}")`;
      this.home.append(this.sheet);
      this.home.classList.add('is-ready');
      return true;
    })();
    return this.ready;
  }

  private async hold(event: PointerEvent) {
    if (event.button !== 0 || !(await this.load())) return;
    this.stop();
    const { home } = this;
    const perPixel = STEPS / home.offsetWidth;
    const start = { across: event.clientX, angle: this.angle };
    let last = { across: event.clientX, at: event.timeStamp };
    let speed = 0;
    const drag = (move: PointerEvent) => {
      if (move.pointerId !== event.pointerId) return;
      const passed = Math.max(move.timeStamp - last.at, 1);
      speed = 0.6 * speed + 0.4 * ((move.clientX - last.across) / passed);
      last = { across: move.clientX, at: move.timeStamp };
      this.show(start.angle + (move.clientX - start.across) * perPixel);
    };
    const letGo = (end: PointerEvent) => {
      if (end.pointerId !== event.pointerId) return;
      home.classList.remove('is-held');
      window.removeEventListener('pointermove', drag);
      window.removeEventListener('pointerup', letGo);
      window.removeEventListener('pointercancel', letGo);
      const isTap = Math.abs(end.clientX - start.across) < 4;
      const far = isTap ? STEPS : speed * 220 * perPixel;
      this.glide(this.nearest(this.angle + far), isTap ? HALF_TURN_MS : SETTLE_MS, slowAtTheEnd);
    };
    home.classList.add('is-held');
    window.addEventListener('pointermove', drag);
    window.addEventListener('pointerup', letGo);
    window.addEventListener('pointercancel', letGo);
  }

  private nearest(angle: number): number {
    return Math.round(angle / STEPS) * STEPS;
  }

  private glide(to: number, within: number, ease: (at: number) => number) {
    this.stop();
    const from = this.angle;
    const began = performance.now();
    const step = (now: number) => {
      const at = Math.min(Math.max((now - began) / within, 0), 1);
      this.show(from + (to - from) * ease(at));
      this.frame = at < 1 ? requestAnimationFrame(step) : 0;
    };
    this.frame = requestAnimationFrame(step);
  }

  private stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private show(angle: number) {
    this.angle = angle;
    const step = ((Math.round(angle) % STEPS) + STEPS) % STEPS;
    const share = 100 / (ACROSS - 1);
    this.sheet.style.backgroundPosition = `${(step % ACROSS) * share}% ${Math.floor(step / ACROSS) * share}%`;
    this.home.classList.toggle('is-turned', step !== 0);
  }
}
