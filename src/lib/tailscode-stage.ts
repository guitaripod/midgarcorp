import { openLake, type Lake, type Opening, type View, type Window } from './tailscode-lake';
import type { Answer, Order } from './tailscode-lake.worker';
import { unpacker } from './tailscode-unpack';

/// Puts the lake (`tailscode-lake.ts`) behind the page. It is drawn on a thread of its own, so that neither of them
/// ever waits for the other: unpacking the picture of an hour takes an iPhone a tenth of a second, and a page that is
/// being turned would stand still for it. A browser that cannot draw there gets it on the page's own thread.

export interface Stage extends Omit<Lake, 'end' | 'fit' | 'rest'> {
  /** Stops all that moves, or lets it go on. */
  rest(still: boolean): void;
  /** Hears of a window of another size. */
  fit(): void;
}

type Files = Opening['files'];

/// The lake behind a canvas that was handed over to a thread of its own.
function away(canvas: HTMLCanvasElement, opening: Opening, lost: () => void): Promise<Lake> {
  const worker = new Worker(new URL('./tailscode-lake.worker.ts', import.meta.url), {
    type: 'module',
  });
  const asked = new Map<number, { done: () => void; failed: (error: Error) => void }>();
  let turns = 0;
  const give = (order: Order, handed: Transferable[] = []) => worker.postMessage(order, handed);
  const ask = (order: (turn: number) => Order, handed?: Transferable[]) =>
    new Promise<void>((done, failed) => {
      const turn = ++turns;
      asked.set(turn, { done, failed });
      give(order(turn), handed);
    });
  worker.addEventListener('message', ({ data: answer }: MessageEvent<Answer>) => {
    if ('lost' in answer) return lost();
    const one = asked.get(answer.turn);
    asked.delete(answer.turn);
    if (answer.failed) one?.failed(new Error(answer.failed));
    else one?.done();
  });
  const broke = new Promise<never>((_, failed) =>
    worker.addEventListener('error', () => failed(new Error('no thread')), { once: true })
  );
  const surface = canvas.transferControlToOffscreen();
  const lake: Lake = {
    look: (sight) => give({ does: 'look', given: [sight] }),
    glide: (way) => give({ does: 'glide', given: [way] }),
    glow: (glow) => give({ does: 'glow', given: [glow] }),
    send: (back) => give({ does: 'send', given: [back] }),
    touch: (strength) => give({ does: 'touch', given: [strength] }),
    ready: (view) => ask((turn) => ({ does: 'ready', given: [view], turn })),
    fit: (window) => give({ does: 'fit', given: [window] }),
    rest: (still) => give({ does: 'rest', given: [still] }),
    end: () => worker.terminate(),
  };
  return Promise.race([
    ask((turn) => ({ does: 'open', canvas: surface, opening, turn }), [surface]).then(() => lake),
    broke,
  ]).catch((error) => {
    worker.terminate();
    throw error;
  });
}

const goesAway = () =>
  typeof Worker === 'function' &&
  typeof OffscreenCanvas === 'function' &&
  'transferControlToOffscreen' in HTMLCanvasElement.prototype;

/// Starts the lake in `canvas`. `tall` says how high a page is, and `lost` hears when the browser took the graphics
/// chip away. It throws where the browser cannot draw it, and the page keeps its still pictures then.
export async function startStage(
  canvas: HTMLCanvasElement,
  files: Files,
  first: View,
  tall: () => number,
  lost: () => void
): Promise<Stage> {
  let shown = canvas;
  const seen = (): Window => ({
    width: shown.clientWidth,
    height: shown.clientHeight,
    tall: tall(),
    ratio: devicePixelRatio,
  });
  const opening: Opening = { window: seen(), first, files };
  const here = () => {
    shown = canvas.cloneNode() as HTMLCanvasElement;
    canvas.replaceWith(shown);
    return openLake(shown, opening, lost, unpacker());
  };
  const lake = goesAway() ? await away(canvas, opening, lost).catch(here) : await here();

  let still = false;
  const rest = () => lake.rest(still || document.hidden);
  document.addEventListener('visibilitychange', rest);
  return {
    ...lake,
    rest(now) {
      still = now;
      rest();
    },
    fit: () => lake.fit(seen()),
  };
}
