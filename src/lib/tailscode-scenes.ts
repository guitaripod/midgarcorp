import { SENT } from './tailscode-chat';
import { startLake, type Lake, type Lantern, type LakeView } from './tailscode-lake';

const STILL = 'tailscode-still';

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

/// Brings the lake that shows to life and has every sentence sent on the page cross it. Where that
/// cannot be done the pictures stand as they are, lit.
async function wakeLake(): Promise<Lake | undefined> {
  const stage = [...document.querySelectorAll<HTMLElement>('[data-lake]')].find(
    (scene) => scene.offsetWidth > 0
  );
  if (!stage) return;
  const { water, lanterns, ...view } = JSON.parse(stage.dataset.lake as string) as LakeView & {
    water: string;
    lanterns: Lantern[];
  };
  const lit = 'plain' in stage.dataset;
  try {
    const lake = await startLake(stage, view, lanterns, water);
    lake.send(lit);
    document.addEventListener(SENT, () => lake.send());
    return lake;
  } catch {
    stage.dataset.plain = '';
  }
}

/// Runs everything on the page that moves by itself: the lake, the boss fight and the faces. A
/// visitor who asked their system for less motion gets the stills, and so does one who presses pause.
export function startScenes() {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hush = document.querySelector<HTMLButtonElement>('[data-hush]');
  const film = document.querySelector<HTMLVideoElement>('[data-film]');
  const faces = [...document.querySelectorAll<HTMLImageElement>('img[data-still]')];
  let lake: Promise<Lake | undefined> | undefined;
  let still = calm || stoppedBefore();
  let filmShows = false;

  const settle = () => {
    if (!still) lake ??= wakeLake();
    lake?.then((started) => started?.rest(still));
    if (filmShows && !still) film?.play().catch(() => {});
    else film?.pause();
    for (const face of faces) {
      const moving = (face.dataset.moving ??= face.src);
      const wanted = still ? (face.dataset.still as string) : moving;
      if (face.getAttribute('src') !== wanted) face.src = wanted;
    }
    if (!hush) return;
    hush.setAttribute('aria-pressed', String(still));
    hush.textContent = still ? 'Play motion' : 'Pause motion';
  };

  if (film) {
    const narrow = matchMedia('(max-width: 639.98px)').matches;
    film.controls = calm;
    new IntersectionObserver(
      ([entry], near) => {
        if (!entry.isIntersecting) return;
        film.poster = (narrow ? film.dataset.tall : film.dataset.wide) ?? '';
        near.disconnect();
      },
      { rootMargin: '900px 0px' }
    ).observe(film);
    new IntersectionObserver(
      ([entry]) => {
        filmShows = entry.isIntersecting;
        settle();
      },
      { rootMargin: '0px 0px -20% 0px' }
    ).observe(film);
  }

  if (hush && !calm) {
    hush.hidden = false;
    hush.addEventListener('click', () => {
      still = !still;
      rememberStopped(still);
      settle();
    });
  }
  if (still)
    for (const stage of document.querySelectorAll<HTMLElement>('[data-lake]'))
      stage.dataset.plain = '';
  settle();
}

/// Two buttons that turn a shelf by what shows of it, for whoever has a mouse and nothing to swipe with.
export function startShelf() {
  const shelf = document.querySelector<HTMLElement>('[data-shelf]');
  const turns = document.querySelector<HTMLElement>('[data-turns]');
  if (!shelf || !turns) return;
  const [back, on] = turns.querySelectorAll('button');

  const settle = () => {
    const most = shelf.scrollWidth - shelf.clientWidth;
    turns.hidden = most < 8;
    back.disabled = shelf.scrollLeft < 8;
    on.disabled = shelf.scrollLeft > most - 8;
  };

  turns.addEventListener('click', (event) => {
    const way = Number((event.target as HTMLElement).closest('button')?.value ?? 0);
    const step = shelf.firstElementChild?.getBoundingClientRect().width ?? 0;
    const several = Math.max(1, Math.floor(shelf.clientWidth / step) - 1);
    shelf.scrollBy({ left: way * several * step, behavior: 'smooth' });
  });
  shelf.addEventListener('scroll', settle, { passive: true });
  new ResizeObserver(settle).observe(shelf);
}
