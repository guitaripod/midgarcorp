import type { View } from './tailscode-stage';

/// How the still picture of a page's lake is cut, in degrees and pixels. `Backdrop.astro` places the picture by
/// it and `scripts/tailscode-stage/stills.py` takes it by it.

/// Degrees from side to side, over the shore and under it, pixels a degree, and how many degrees a window
/// shows from top to bottom at most, which is what `scaleFor` in `tailscode-stage.ts` gives it.
const CUTS = {
  wide: { across: 70, over: 22.5, under: 19.1, per: 40, seen: 34 },
  tall: { across: 26, over: 22.5, under: 29.5, per: 50, seen: 46 },
};

export type Shape = keyof typeof CUTS;

/// The picture of one view: how far it reaches over the shore, and its size. A page with more sky than most
/// gets a taller one, so that the sky never ends inside the window.
export function cut({ rise, zoom }: Pick<View, 'rise' | 'zoom'>, shape: Shape) {
  const { across, over, under, per, seen } = CUTS[shape];
  const sky = Math.max(over, Math.ceil((rise * seen * 2) / zoom + 1) / 2);
  return { sky, per, width: across * per, height: Math.round((sky + under) * per) };
}
