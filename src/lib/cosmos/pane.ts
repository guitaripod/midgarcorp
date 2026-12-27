import type { program } from './gl';

/// A rounded pane of the window that shows what lies behind it in another way, as a phone held up to the sky does. Its
/// middle, half its size and the radius of its corners are in window heights.
export interface Pane {
  x: number;
  y: number;
  width: number;
  height: number;
  round: number;
}

/// Which side of the pane's edge is drawn.
export const INSIDE = 1;
export const OUTSIDE = -1;
export const BOTH = 0;

/// How much of a point lies on the side of the edge that is asked for. Everything does where there is no pane.
export const PANE = `
uniform vec4 uPane;
uniform vec2 uEdge;
float within(vec2 p) {
  if (uEdge.y == 0.0) return 1.0;
  vec2 q = abs(p - uPane.xy) - uPane.zw + uEdge.x;
  float away = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uEdge.x;
  return smoothstep(0.0012, -0.0012, away * uEdge.y);
}
`;

export function setPane(
  gl: WebGL2RenderingContext,
  made: Awaited<ReturnType<typeof program>>,
  pane: Pane | undefined,
  side: number
) {
  gl.uniform2f(made.at('uEdge'), pane?.round ?? 0, pane ? side : BOTH);
  if (pane) gl.uniform4f(made.at('uPane'), pane.x, pane.y, pane.width, pane.height);
}
