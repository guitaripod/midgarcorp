import { openLake, type Lake, type Opening } from './tailscode-lake';
import { unpacker } from './tailscode-unpack';

/// The lake on a thread of its own: does what `tailscode-stage.ts` asks for, in the order it was asked.

/// One thing to do. What has a `turn` is answered once it is done.
export type Order =
  | { does: 'open'; canvas: OffscreenCanvas; opening: Opening; turn: number }
  | { does: 'ready'; given: Parameters<Lake['ready']>; turn: number }
  | {
      [Does in 'look' | 'glide' | 'glow' | 'send' | 'touch' | 'fit' | 'rest' | 'end']: {
        does: Does;
        given: Parameters<Lake[Does]>;
      };
    }['look' | 'glide' | 'glow' | 'send' | 'touch' | 'fit' | 'rest' | 'end'];

/// What it says back: that something is done or went wrong, or that the graphics chip is gone.
export type Answer = { turn: number; failed?: string } | { lost: true };

const page = self as unknown as { postMessage(answer: Answer): void };
let lake: Lake | undefined;

async function answered(turn: number, work: () => Promise<unknown>) {
  try {
    await work();
    page.postMessage({ turn });
  } catch (error) {
    page.postMessage({ turn, failed: String(error) });
  }
}

self.addEventListener('message', ({ data: order }: MessageEvent<Order>) => {
  if (order.does === 'open')
    return void answered(order.turn, async () => {
      const lost = () => page.postMessage({ lost: true });
      lake = await openLake(order.canvas, order.opening, lost, unpacker());
    });
  if (order.does === 'ready')
    return void answered(order.turn, async () => lake?.ready(...order.given));
  (lake?.[order.does] as ((...given: unknown[]) => void) | undefined)?.(...order.given);
});
