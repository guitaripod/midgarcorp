import {
  reads,
  startStage,
  type Files,
  type Stage as Cosmos,
  type Start,
  type Tonight,
} from './cosmos/stage';
import type { Answer, Does, Opening, Order } from './cosmos/stage.worker';

/// Puts the cosmos (`cosmos/stage.ts`) behind the page. It is drawn on a thread of its own, so that neither of them ever
/// waits for the other: unpacking the picture of a planet takes an iPhone a tenth of a second, and a page that is being
/// turned would stand still for it. A browser that cannot draw there gets it on the page's own thread.

export interface Stage extends Omit<Cosmos, 'end' | 'fit' | 'rest'> {
  /** Stops all that moves, or lets it go on. */
  rest(still: boolean): void;
  /** Hears of a window of another size. */
  fit(): void;
}

/// What the page hears of it.
type Hears = Required<Pick<Start, 'names' | 'lost'>>;

/// The cosmos behind a canvas that was handed over to a thread of its own.
async function away(
  canvas: HTMLCanvasElement,
  files: Files,
  opening: Opening,
  { names, lost }: Hears
): Promise<Cosmos> {
  const worker = new Worker(new URL('./cosmos/stage.worker.ts', import.meta.url), {
    type: 'module',
  });
  const asked = new Map<
    number,
    { done: (tonight?: Tonight) => void; failed: (error: Error) => void }
  >();
  let turns = 0;
  const ask = (order: (turn: number) => Order, handed: Transferable[] = []) =>
    new Promise<Tonight | undefined>((done, failed) => {
      const turn = ++turns;
      asked.set(turn, { done, failed });
      worker.postMessage(order(turn), handed);
    });
  worker.addEventListener('message', ({ data: answer }: MessageEvent<Answer>) => {
    if ('names' in answer) return names(answer.names, answer.facing);
    if ('lost' in answer) return lost();
    const one = asked.get(answer.turn);
    asked.delete(answer.turn);
    if (answer.failed) one?.failed(new Error(answer.failed));
    else one?.done(answer.tonight);
  });
  const broke = new Promise<never>((_, failed) =>
    worker.addEventListener('error', () => failed(new Error('no thread')), { once: true })
  );
  const surface = canvas.transferControlToOffscreen();
  const give =
    <Do extends Does>(does: Do) =>
    (...given: Parameters<Cosmos[Do]>) =>
      worker.postMessage({ does, given });
  try {
    const opened = ask(
      (turn) => ({ does: 'open', canvas: surface, files, opening, turn }),
      [surface]
    );
    return {
      tonight: (await Promise.race([opened, broke])) as Tonight,
      show: give('show'),
      glide: give('glide'),
      hold: give('hold'),
      turn: give('turn'),
      fling: give('fling'),
      bare: give('bare'),
      year: give('year'),
      fit: give('fit'),
      rest: give('rest'),
      ready: async (page) => void (await ask((turn) => ({ does: 'ready', given: [page], turn }))),
      end: () => worker.terminate(),
    };
  } catch (error) {
    worker.terminate();
    throw error;
  }
}

const goesAway = () =>
  typeof Worker === 'function' &&
  typeof OffscreenCanvas === 'function' &&
  'transferControlToOffscreen' in HTMLCanvasElement.prototype;

/// Passes on only what differs from the last time, for the page says where everything stands with every frame.
function changes<Value>(give: (value: Value) => void): (value: Value) => void {
  let last: Value | undefined;
  let gave = false;
  return (value) => {
    if (gave && value === last) return;
    [gave, last] = [true, value];
    give(value);
  };
}

/// Starts the cosmos in `canvas`. It throws where the browser cannot draw it, and the page keeps its still pictures then.
export async function raiseStage(
  canvas: HTMLCanvasElement,
  files: Files,
  first: Pick<Opening, 'glass' | 'still'>,
  hears: Hears
): Promise<Stage> {
  let shown = canvas;
  const seen = () => ({
    width: shown.clientWidth,
    height: shown.clientHeight,
    ratio: devicePixelRatio,
  });
  const opening: Opening = { ...first, window: seen() };
  const here = () => {
    shown = canvas.cloneNode() as HTMLCanvasElement;
    canvas.replaceWith(shown);
    return startStage(shown, reads(files), { ...opening, ...hears });
  };
  const cosmos = goesAway() ? await away(canvas, files, opening, hears).catch(here) : await here();

  let still = first.still ?? false;
  let place: number | undefined;
  const rest = () => cosmos.rest(still, document.hidden);
  document.addEventListener('visibilitychange', rest);
  return {
    ...cosmos,
    hold: changes(cosmos.hold),
    bare: changes(cosmos.bare),
    show(at, told) {
      if (at === place && told === undefined) return;
      place = at;
      cosmos.show(at, told);
    },
    glide(way) {
      place = way.to;
      cosmos.glide(way);
    },
    rest(now) {
      still = now;
      rest();
    },
    fit: () => cosmos.fit(seen()),
  };
}
