import { bind, FULL, program, SHARED } from './gl';

/// The James Webb telescope, from NASA's own model (`scripts/solarbeam-stage/webb.py`): one picture of it, and a map of
/// where on its great mirror each point lies. The mirror is left empty in the picture and filled here with what it
/// looks at, bent a little differently by each of its segments, so the nebula slides across it as the page moves.
const telescope = `#version 300 es
${SHARED}
out vec4 shown;
uniform vec2 uSize, uAt, uGaze;
uniform float uWide, uTilt, uFade, uLight, uClock, uShape;
uniform sampler2D uBody, uMirror, uSeen;
void main() {
  vec2 p = (gl_FragCoord.xy - uSize * 0.5) / uSize.y - uAt;
  float c = cos(uTilt), s = sin(uTilt);
  p = vec2(c * p.x + s * p.y, c * p.y - s * p.x) / uWide;
  vec2 uv = vec2(p.x + 0.5, 0.5 - p.y / uShape);
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) discard;
  vec4 body = texture(uBody, uv);
  vec3 map = texture(uMirror, uv).rgb;
  vec3 c0 = body.rgb * uLight;
  float mine = smoothstep(0.35, 0.75, map.b);
  if (mine > 0.0) {
    vec2 at = (map.rg / max(map.b, 0.02) - 0.5) * 7.2;
    float size = 0.765;
    vec2 hex = vec2(2.0 / 3.0 * at.x, -at.x / 3.0 + 0.57735027 * at.y) / size;
    vec3 cube = vec3(hex.x, hex.y, -hex.x - hex.y), r = round(cube), d = abs(r - cube);
    if (d.x > d.y && d.x > d.z) r.x = -r.y - r.z; else if (d.y > d.z) r.y = -r.x - r.z;
    vec2 cell = vec2(1.5 * r.x, 0.8660254 * r.x + 1.7320508 * r.y) * size;
    vec3 h = dice(vec3(r.xy + 20.0, 5.0));
    vec2 own = at - cell;
    vec2 look = uGaze + at * vec2(0.052, -0.082) + (h.xy - 0.5) * 0.060 + own * vec2(0.040, -0.060);
    vec3 seen3 = textureLod(uSeen, clamp(look, 0.01, 0.99), 1.0).rgb;
    float gap = max(abs(own.x), max(abs(own.x * 0.5 + own.y * 0.8660254), abs(own.x * 0.5 - own.y * 0.8660254)));
    float rim = smoothstep(0.655, 0.60, gap);
    vec3 gold = vec3(1.0, 0.71, 0.30);
    vec3 lit = seen3 * gold * 3.6 + pow(seen3, vec3(2.0)) * vec3(1.0, 0.86, 0.62) * 5.6;
    float sheen = pow(max(1.0 - length(own - vec2(-0.12, 0.26)) * 0.92, 0.0), 2.0) * (0.05 + 0.20 * h.z);
    lit = lit * (0.45 + 0.55 * rim) + body.rgb * 0.75 + gold * sheen * 0.55 * rim;
    c0 = mix(c0, lit * uLight, mine);
  }
  shown = vec4(c0 * body.a, body.a) * uFade;
}`;

export interface Webb {
  at: [number, number];
  /** How wide it stands in the window, in window heights, and how it leans. */
  wide: number;
  tilt: number;
  /** Which part of the nebula its mirror looks at. */
  gaze: [number, number];
  light: number;
  fade: number;
  clock: number;
}

export async function webb(gl: WebGL2RenderingContext, full: WebGLVertexArrayObject) {
  const made = await program(gl, FULL, telescope);
  return (
    how: Webb,
    {
      body,
      mirror,
      nebula,
      shape,
    }: { body: WebGLTexture; mirror: WebGLTexture; nebula: WebGLTexture; shape: number },
    size: [number, number]
  ) => {
    if (how.fade < 0.003) return;
    made.use();
    gl.uniform2f(made.at('uSize'), ...size);
    gl.uniform2f(made.at('uAt'), ...how.at);
    gl.uniform2f(made.at('uGaze'), ...how.gaze);
    gl.uniform1f(made.at('uWide'), how.wide);
    gl.uniform1f(made.at('uTilt'), how.tilt);
    gl.uniform1f(made.at('uFade'), how.fade);
    gl.uniform1f(made.at('uLight'), how.light);
    gl.uniform1f(made.at('uClock'), how.clock);
    gl.uniform1f(made.at('uShape'), shape);
    [body, mirror, nebula].forEach((image, unit) => bind(gl, unit, image));
    ['uBody', 'uMirror', 'uSeen'].forEach((name, unit) => gl.uniform1i(made.at(name), unit));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(full);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  };
}
