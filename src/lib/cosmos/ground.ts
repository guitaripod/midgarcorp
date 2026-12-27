import { bind, dress, FULL, program, SHARED } from './gl';
import { INSIDE, PANE, setPane, type Pane } from './pane';

/// The land one stands on: mountains behind hills, a valley with a town in it, and a slope with pines close by. It is
/// drawn by the direction it lies in, so it turns with the sky.

const WIDE = 4096;

/// The three edges of the land and how thickly the near slope is wooded, once around.
const profile = `#version 300 es
${SHARED}
out vec4 shown;
float edge(vec2 at, float seed, int most, float keep) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < most; i++) { sum += (drift(vec3(at, seed)) - 0.5) * size; at = at * 2.07 + 9.7; size *= keep; }
  return sum;
}
void main() {
  float turn = gl_FragCoord.x / ${WIDE}.0 * 2.0 * PI;
  vec2 at = vec2(cos(turn), sin(turn));
  float far = 0.050 + 0.21 * edge(at * 2.4 + 7.0, 3.7, 9, 0.50) + 0.03 * abs(edge(at * 9.0 + 3.0, 1.2, 6, 0.55));
  float mid = -0.004 + 0.13 * edge(at * 3.4 + 21.0, 7.9, 9, 0.46);
  float near = -0.105 + 0.16 * edge(at * 2.9 + 40.0, 5.3, 8, 0.42);
  shown = vec4(far, mid, near, drift(vec3(at * 7.0 + 60.0, 2.0)));
}`;

const land = `#version 300 es
${SHARED}${PANE}
out vec4 shown;
uniform vec2 uSize;
uniform float uFocal, uTilt, uTurn, uFall, uClock, uVeil, uGrain, uCleared;
uniform sampler2D uProfile;

float pine(vec2 q, float high, float seed, float soft) {
  float up = q.y / high;
  if (up < -0.3 || up > 1.0) return 0.0;
  float tier = fract(up * (6.0 + 4.0 * seed) + seed);
  float wide = (1.0 - up) * 0.21 * high * (0.42 + 0.72 * tier) + 0.006 * high;
  wide *= 0.80 + 0.4 * drift(vec3(up * 34.0, seed * 91.0, q.x > 0.0 ? 1.0 : 5.0));
  return smoothstep(soft, -soft, abs(q.x) - wide);
}

void main() {
  vec2 p = (gl_FragCoord.xy - uSize * 0.5) / uSize.y;
  vec3 d = aimed(p, uFocal);
  float s = sin(uTilt), c = cos(uTilt);
  vec3 w = vec3(d.x, d.y * c + d.z * s, d.z * c - d.y * s);
  float alt = asin(clamp(w.y, -1.0, 1.0)) + uFall;
  if (alt > 0.24) discard;
  float az = atan(w.x, w.z) + uTurn, round = az / (2.0 * PI);
  float soft = 0.62 / (uSize.y * uFocal);
  vec4 edge = textureLod(uProfile, vec2(round, 0.5), 0.0);
  float rough = (drift(vec3(az * 260.0, 3.0, 1.0)) - 0.5) * 0.0022;
  vec4 made = vec4(0.0);

  float cleared = uCleared > 0.0 ? uCleared * within(p) : 0.0, veil = uVeil * (1.0 - cleared);
  vec3 night = mix(vec3(0.0032, 0.0056, 0.0105), vec3(0.0125, 0.0115, 0.0145), veil);
  vec3 haze = mix(vec3(0.017, 0.016, 0.021), vec3(0.120, 0.074, 0.042), veil) * (1.0 - 0.4 * cleared);
  float far = smoothstep(soft, -soft, alt - edge.x);
  made = mix(made, vec4(mix(night, haze, 0.75 * exp(-max(alt + 0.012, 0.0) * 21.0)), 1.0), far);
  float mid = smoothstep(soft, -soft, alt - edge.y - rough);
  made = mix(made, vec4(mix(night * 0.42, haze, 0.42 * exp(-max(alt + 0.055, 0.0) * 26.0)), 1.0), mid);

  float deep = -0.018 - alt;
  if (mid > 0.5 && alt > edge.z - 0.01 && deep > -0.012) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 2; i++) {
      vec2 per = vec2(i == 0 ? 74.0 : 118.0, i == 0 ? 190.0 : 310.0);
      vec2 q = vec2(az, alt) * per, cell = floor(q);
      vec3 h = dice(vec3(cell, 3.0 + float(i))), g = dice(vec3(cell, 11.0 + float(i)));
      float crowd = smoothstep(0.46, 0.80, drift(vec3(az * 3.1 + 2.0, 4.0, 1.0)) + 0.34 * (drift(vec3(az * 17.0, alt * 110.0, 2.0)) - 0.4));
      float on = step(1.0 - 0.60 * crowd, h.x);
      vec2 off = (fract(q) - 0.5 - (g.xy - 0.5) * 0.5) / per * uFocal * uSize.y / uGrain;
      float wink = 0.88 + 0.12 * sin(uClock * (1.0 + 3.0 * g.z) + h.y * 40.0);
      vec3 lamp = h.z > 0.93 ? vec3(0.5, 0.8, 1.0) : h.z > 0.62 ? vec3(1.0, 0.84, 0.62) : vec3(1.0, 0.53, 0.19);
      sum += lamp * on * (exp(-dot(off, off) * 0.95) + 0.035 / (1.0 + dot(off, off) * 0.35)) * (0.16 + 2.6 * g.x * g.x * g.x * g.x) * wink;
    }
    made.rgb += sum * smoothstep(-0.012, 0.012, deep) * smoothstep(0.11, 0.045, deep) * (0.75 + 0.5 * veil) * (1.0 - 0.9 * cleared);
  }

  vec3 dark = mix(vec3(0.0011, 0.0017, 0.0032), vec3(0.0030, 0.0027, 0.0031), veil);
  made = mix(made, vec4(dark, 1.0), smoothstep(soft, -soft, alt - edge.z - rough));
  if (alt < 0.05) {
    for (int k = 0; k < 2; k++) {
      float many = k == 0 ? 62.0 : 150.0;
      for (int i = -1; i <= 1; i++) {
        float cell = floor(az * many / (2.0 * PI) * 2.0) + float(i);
        float wrapped = mod(cell, many * 2.0);
        vec3 h = dice(vec3(wrapped, 21.0 + float(k), 7.0));
        float at = (cell + 0.2 + 0.6 * h.y) / (many * 2.0) * 2.0 * PI;
        vec4 foot = textureLod(uProfile, vec2(at / (2.0 * PI), 0.5), 0.0);
        if (h.x > smoothstep(0.34, 0.66, foot.w)) continue;
        float high = (k == 0 ? 0.115 : 0.056) * (0.50 + 0.72 * h.z);
        made = mix(made, vec4(dark, 1.0), pine(vec2(az - at, alt - foot.z + 0.008), high, h.z, soft));
      }
    }
  }
  shown = made;
}`;

export interface Ground {
  focal: number;
  /** How high over the horizon the window looks, and how far it has turned from its first direction, in radians. */
  tilt: number;
  turn: number;
  /** How far the land has fallen away under a climb, in radians. */
  fall: number;
  veil: number;
  clock: number;
}

export async function ground(gl: WebGL2RenderingContext, full: WebGLVertexArrayObject) {
  const [once, made] = await Promise.all([program(gl, FULL, profile), program(gl, FULL, land)]);
  const edges = gl.createTexture() as WebGLTexture;
  gl.bindTexture(gl.TEXTURE_2D, edges);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, WIDE, 1);
  dress(gl, false, true);
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, edges, 0);
  gl.viewport(0, 0, WIDE, 1);
  once.use();
  gl.disable(gl.BLEND);
  gl.bindVertexArray(full);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(frame);

  /// Draws the land, and `cleared` says how much of the town's light is gone from it behind the pane.
  return (how: Ground, size: [number, number], grain: number, pane?: Pane, cleared = 0) => {
    made.use();
    setPane(gl, made, pane, INSIDE);
    gl.uniform1f(made.at('uCleared'), pane ? cleared : 0);
    gl.uniform2f(made.at('uSize'), ...size);
    gl.uniform1f(made.at('uFocal'), how.focal);
    gl.uniform1f(made.at('uTilt'), how.tilt);
    gl.uniform1f(made.at('uTurn'), how.turn);
    gl.uniform1f(made.at('uFall'), how.fall);
    gl.uniform1f(made.at('uVeil'), how.veil);
    gl.uniform1f(made.at('uClock'), how.clock);
    gl.uniform1f(made.at('uGrain'), grain);
    bind(gl, 0, edges);
    gl.uniform1i(made.at('uProfile'), 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(full);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  };
}
