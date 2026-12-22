import { beforeEach, describe, it, expect, vi } from 'vitest';
import { neighbours, onSwipe } from '../../src/utils/picture-viewer';

type Point = [x: number, y: number];

const touches = (points: Point[]) => points.map(([clientX, clientY]) => ({ clientX, clientY }));

/// A touch event the way a browser sends it: `down` still on the glass, `changed` this moment.
const touch = (type: string, down: Point[], changed: Point[]): Event =>
  Object.assign(new Event(type), { touches: touches(down), changedTouches: touches(changed) });

const swipe = (target: HTMLElement, from: Point, to: Point): void => {
  target.dispatchEvent(touch('touchstart', [from], [from]));
  target.dispatchEvent(touch('touchend', [], [to]));
};

describe('onSwipe', () => {
  const step = vi.fn();
  let target: HTMLElement;

  beforeEach(() => {
    step.mockReset();
    vi.unstubAllGlobals();
    target = document.createElement('div');
    onSwipe(target, step);
  });

  it('goes on for a swipe to the left and back for one to the right', () => {
    swipe(target, [300, 400], [120, 410]);
    swipe(target, [120, 400], [300, 390]);
    expect(step.mock.calls).toEqual([[1], [-1]]);
  });

  it('ignores a tap and a mostly vertical drag', () => {
    swipe(target, [300, 400], [290, 402]);
    swipe(target, [300, 400], [240, 600]);
    expect(step).not.toHaveBeenCalled();
  });

  it('ignores a pinch, whichever finger leaves first', () => {
    target.dispatchEvent(touch('touchstart', [[180, 400]], [[180, 400]]));
    target.dispatchEvent(
      touch(
        'touchstart',
        [
          [180, 400],
          [210, 420],
        ],
        [[210, 420]]
      )
    );
    target.dispatchEvent(touch('touchend', [[60, 360]], [[340, 480]]));
    target.dispatchEvent(touch('touchend', [], [[60, 360]]));
    expect(step).not.toHaveBeenCalled();
  });

  it('ignores a drag around a zoomed-in page', () => {
    vi.stubGlobal('visualViewport', { scale: 2.4 });
    swipe(target, [300, 400], [120, 410]);
    expect(step).not.toHaveBeenCalled();
  });
});

describe('neighbours', () => {
  it('names the pictures on both sides, around the ends too', () => {
    expect(neighbours(['a', 'b', 'c', 'd'], 0)).toEqual(['b', 'd']);
    expect(neighbours(['a', 'b', 'c', 'd'], 3)).toEqual(['a', 'c']);
  });

  it('never fetches a picture twice or the one already shown', () => {
    expect(neighbours(['a', 'b'], 0)).toEqual(['b']);
    expect(neighbours(['a'], 0)).toEqual([]);
  });
});
