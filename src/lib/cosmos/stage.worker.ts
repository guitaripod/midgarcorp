import {
  reads,
  startStage,
  type Files,
  type Name,
  type Stage,
  type Start,
  type Tonight,
} from './stage';

/// The cosmos on a thread of its own: does what `solarbeam-stage.ts` asks for, in the order it was asked.

/// What the stage is started with, as far as it can be handed from one thread to another.
export type Opening = Pick<Start, 'window' | 'glass' | 'still'>;

/// What it is asked to do and gives no answer to.
export type Does = 'show' | 'glide' | 'hold' | 'turn' | 'fling' | 'bare' | 'year' | 'fit' | 'rest';

/// One thing to do. What has a `turn` is answered once it is done.
export type Order =
  | { does: 'open'; canvas: OffscreenCanvas; files: Files; opening: Opening; turn: number }
  | { does: 'ready'; given: Parameters<Stage['ready']>; turn: number }
  | { [Do in Does]: { does: Do; given: Parameters<Stage[Do]> } }[Does];

/// What it says back: that something is done or went wrong, which names stand where, or that the graphics chip is gone.
export type Answer =
  | { turn: number; tonight?: Tonight; failed?: string }
  | { names: Name[]; facing: number }
  | { lost: true };

const page = self as unknown as { postMessage(answer: Answer): void };
let stage: Stage | undefined;

async function answered(turn: number, work: () => Promise<Tonight | void>) {
  try {
    page.postMessage({ turn, tonight: (await work()) ?? undefined });
  } catch (error) {
    page.postMessage({ turn, failed: String(error) });
  }
}

self.addEventListener('message', ({ data: order }: MessageEvent<Order>) => {
  if (order.does === 'open')
    return void answered(order.turn, async () => {
      stage = await startStage(order.canvas, reads(order.files), {
        ...order.opening,
        names: (names, facing) => page.postMessage({ names, facing }),
        lost: () => page.postMessage({ lost: true }),
      });
      return stage.tonight;
    });
  if (order.does === 'ready')
    return void answered(order.turn, async () => stage?.ready(...order.given));
  (stage?.[order.does] as ((...given: unknown[]) => void) | undefined)?.(...order.given);
});
