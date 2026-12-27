import { bind, FULL, program, SHARED } from './gl';
import { direction } from './almanac';

/// How the sky is looked at, and through how much air.
export interface Dome {
  /** The turn from the stars' own directions to the window's. */
  look: ArrayLike<number>;
  /** How strongly the window magnifies. */
  focal: number;
  /** How brightly the Milky Way and the stars shine. */
  way: number;
  stars: number;
  /** How bright the lines of the constellations are. */
  lines: number;
  /** Straight up over the ground, in the window's directions, and how much air there is to look through. */
  up: ArrayLike<number>;
  air: number;
  /** How much of a town's light hangs in the sky. */
  veil: number;
  clock: number;
  /** How far the speed of the flight draws the stars out. */
  rush: number;
  /** Where the Moon stands in the window's directions, and how much its light spreads in the air. */
  moon?: [number, number, number, number];
  /** A shooting star: where it comes from and where it has got to in the window, and how bright it is. */
  falling?: { from: [number, number]; to: [number, number]; bright: number };
}

/// A rounded pane of the window that shows the sky in another way, as a phone held up to it does. Its middle, half its
/// size and the radius of its corners are in window heights, and `side` says which side of its edge is drawn: 1 inside,
/// -1 outside, 0 both.
export interface Pane {
  x: number;
  y: number;
  width: number;
  height: number;
  round: number;
}

const PANE = `
uniform vec4 uPane;
uniform vec2 uEdge;
float within(vec2 p) {
  if (uEdge.y == 0.0) return 1.0;
  vec2 q = abs(p - uPane.xy) - uPane.zw + uEdge.x;
  float away = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uEdge.x;
  return smoothstep(0.0012, -0.0012, away * uEdge.y);
}
`;

const AIR = `
uniform float uAir, uVeil;
uniform vec3 uUp;
float air(float alt) { return 1.0 / (max(sin(alt), 0.0) + 0.15 * pow(max(degrees(alt), 0.0) + 3.885, -1.253)); }
const vec3 LOST = vec3(0.05, 0.085, 0.16);
`;

const sky = `#version 300 es
${SHARED}${PANE}${AIR}
out vec4 shown;
uniform vec2 uSize;
uniform float uFocal, uWay, uBurning;
uniform vec4 uMoon, uFalling;
uniform mat3 uLook;
uniform sampler2D uGalaxy;
float fallen(vec2 p) {
  vec2 way = uFalling.zw - uFalling.xy;
  float along = dot(p - uFalling.xy, way) / max(dot(way, way), 1e-6), t = clamp(along, 0.0, 1.0);
  float off = length(p - uFalling.xy - way * t) * uSize.y, wide = mix(0.5, 1.5, t * t) * max(uSize.y / 900.0, 1.0);
  return exp(-off * off / (wide * wide)) * t * t * t + 0.9 * exp(-pow(length(p - uFalling.zw) * uSize.y / (wide * 2.4), 2.0));
}
void main() {
  vec2 p = (gl_FragCoord.xy - uSize * 0.5) / uSize.y;
  float mine = within(p);
  if (mine <= 0.0) discard;
  vec3 d = aimed(p, uFocal), s = d * uLook;
  vec2 at = vec2(0.5 - atan(s.y, s.x) / (2.0 * PI), 0.5 - asin(clamp(s.z, -1.0, 1.0)) / PI);
  vec3 way = textureLod(uGalaxy, at, 0.0).rgb;
  float light = dot(way, vec3(0.3, 0.5, 0.2));
  way = max(mix(vec3(light), way, 1.25), 0.0);
  vec3 c = (way * 0.62 + pow(way, vec3(1.7)) * 0.9) * uWay;
  if (uAir > 0.001) {
    float alt = asin(clamp(dot(d, uUp), -1.0, 1.0)), high = max(alt, 0.0);
    vec3 gone = exp(-LOST * air(high) * uAir);
    float low = exp(-high * 7.0), lower = exp(-high * 17.0);
    vec3 glow = vec3(0.0030, 0.0058, 0.0125) + vec3(0.0085, 0.0165, 0.0290) * low + vec3(0.050, 0.034, 0.022) * lower;
    vec3 town = vec3(0.0095, 0.0115, 0.0200) + vec3(0.050, 0.034, 0.036) * exp(-high * 2.3) + vec3(0.30, 0.150, 0.062) * exp(-high * 7.0);
    c = c * mix(vec3(1.0), gone, uAir) * (1.0 - uVeil * 0.96) + glow * uAir * (1.0 - uVeil) + town * uVeil * uAir;
    float off = acos(clamp(dot(d, uMoon.xyz), -1.0, 1.0));
    c += vec3(0.80, 0.90, 1.0) * uMoon.w * uAir * (0.00042 / (off * off + 0.0011) + 0.016 * exp(-off * 3.2));
  }
  if (uBurning > 0.0) c += vec3(0.75, 0.92, 1.0) * uBurning * fallen(p);
  shown = vec4(c, mine);
}`;

const starAt = `#version 300 es
${SHARED}${AIR}
layout(location = 0) in vec2 place;
layout(location = 1) in vec2 kind;
uniform vec2 uSize;
uniform float uFocal, uStars, uClock, uGrain;
uniform mat3 uLook;
out vec3 tint;
out vec3 spread;
out vec2 middle;
void main() {
  float ra = place.x * 2.0 * PI, dec = (place.y - 0.5) * PI;
  vec3 d = uLook * vec3(cos(dec) * cos(ra), cos(dec) * sin(ra), sin(dec));
  float shine = kind.x / 28.0 - 1.5, limit = mix(7.0, 2.4, uVeil);
  float flux = pow(10.0, -0.4 * (shine - 4.2)), wink = 1.0;
  vec3 gone = vec3(1.0);
  if (uAir > 0.001) {
    float alt = asin(clamp(dot(d, uUp), -1.0, 1.0));
    gone = mix(vec3(1.0), exp(-LOST * air(alt)) * smoothstep(-0.01, 0.05, alt), uAir);
    float beat = uClock * (2.1 + 4.0 * place.x) + place.y * 900.0;
    wink = 1.0 + uAir * (0.10 + 0.34 * exp(-max(alt, 0.0) * 4.0)) * sin(beat) * sin(beat * 0.37 + 2.0);
  }
  float strength = pow(flux, 0.56) * 0.27 * uStars * smoothstep(limit + 0.2, limit - 1.2, shine) * wink;
  float wide = (0.60 + 0.25 * log2(1.0 + flux * 1.5)) * uGrain;
  tint = bulb(kind.y / 100.0 - 0.4) * gone * strength;
  spread = vec3(wide, smoothstep(2.0, 60.0, flux), 1.0);
  middle = seen(d, uFocal);
  gl_Position = d.z < -0.75 || strength < 0.002 ? vec4(2.0, 2.0, 0.0, 1.0) : vec4(middle * 2.0 * vec2(uSize.y / uSize.x, 1.0), 0.0, 1.0);
  gl_PointSize = min(wide * (6.0 + 9.0 * spread.y) + 2.0, 60.0);
}`;

const star = `#version 300 es
precision highp float;
${PANE}
in vec3 tint;
in vec3 spread;
in vec2 middle;
uniform vec2 uSize;
out vec4 shown;
void main() {
  float mine = within((gl_FragCoord.xy - uSize * 0.5) / uSize.y);
  vec2 q = (gl_PointCoord - 0.5) * (spread.x * (6.0 + 9.0 * spread.y) + 2.0);
  float r = dot(q, q) / (spread.x * spread.x);
  float core = exp(-r * 0.72) * 1.35;
  float halo = spread.y * 0.06 / (1.0 + r * 0.55) * smoothstep(0.5, 0.2, length(gl_PointCoord - 0.5));
  shown = vec4(tint * (core + halo) * mine, 1.0);
}`;

const streakAt = `#version 300 es
${SHARED}
layout(location = 0) in vec2 place;
layout(location = 1) in vec2 kind;
uniform vec2 uSize;
uniform float uFocal, uStars, uGrain, uRush;
uniform mat3 uLook;
out vec3 tint;
out vec2 at;
void main() {
  float ra = place.x * 2.0 * PI, dec = (place.y - 0.5) * PI;
  vec3 d = uLook * vec3(cos(dec) * cos(ra), cos(dec) * sin(ra), sin(dec));
  float end = float(gl_VertexID & 1), side = float(gl_VertexID >> 1) * 2.0 - 1.0;
  float near = 0.25 + 1.5 * dice(vec3(place * 65535.0, 2.0)).x;
  vec2 p = seen(d, uFocal), way = normalize(p + 1e-5);
  float far = length(p) * uRush * near * 0.85;
  vec2 q = p + way * far * (end - 0.35) + vec2(-way.y, way.x) * side * 1.15 * uGrain / uSize.y;
  float flux = pow(10.0, -0.4 * (kind.x / 28.0 - 1.5 - 4.2));
  tint = mix(bulb(kind.y / 100.0 - 0.4), vec3(0.72, 0.84, 1.0), 0.55) * pow(flux, 0.45) * 0.30 * uStars * min(uRush * 2.2, 1.0);
  at = vec2(end, side);
  gl_Position = d.z < 0.0 ? vec4(2.0, 2.0, 0.0, 1.0) : vec4(q * 2.0 * vec2(uSize.y / uSize.x, 1.0), 0.0, 1.0);
}`;

const streak = `#version 300 es
precision highp float;
in vec3 tint;
in vec2 at;
out vec4 shown;
void main() { shown = vec4(tint * at.x * at.x * (1.0 - at.x * at.x * 0.3) * exp(-at.y * at.y * 2.2), 1.0); }`;

const STREAKS = 2600;

const lineAt = `#version 300 es
${SHARED}${AIR}
layout(location = 0) in vec3 from;
layout(location = 1) in vec3 to;
uniform vec2 uSize;
uniform float uFocal, uWide;
uniform mat3 uLook;
out float side;
out float low;
void main() {
  vec3 a = uLook * from, b = uLook * to;
  float end = float(gl_VertexID & 1), edge = float(gl_VertexID >> 1) * 2.0 - 1.0;
  vec2 p = seen(a, uFocal), q = seen(b, uFocal), way = q - p;
  float far = length(way);
  way /= max(far, 1e-5);
  float gap = min(0.011, far * 0.24);
  vec2 at = mix(p + way * gap, q - way * gap, end) + vec2(-way.y, way.x) * edge * uWide;
  side = edge;
  low = mix(1.0, smoothstep(0.02, 0.2, dot(mix(a, b, end), uUp)), uAir);
  gl_Position = min(a.z, b.z) < -0.4 ? vec4(2.0, 2.0, 0.0, 1.0) : vec4(at * 2.0 * vec2(uSize.y / uSize.x, 1.0), 0.0, 1.0);
}`;

const line = `#version 300 es
precision highp float;
${PANE}
in float side;
in float low;
uniform vec3 uTint;
uniform vec2 uSize;
out vec4 shown;
void main() {
  float mine = within((gl_FragCoord.xy - uSize * 0.5) / uSize.y);
  shown = vec4(uTint * low * exp(-side * side * 2.4) * mine, 1.0);
}`;

export interface Figure {
  id: string;
  name: string;
  at: [number, number];
  lines: number[][];
}

export async function dome(gl: WebGL2RenderingContext) {
  const [far, points, strokes, streaks] = await Promise.all([
    program(gl, FULL, sky),
    program(gl, starAt, star),
    program(gl, lineAt, line),
    program(gl, streakAt, streak),
  ]);
  const starry = gl.createVertexArray();
  const flying = gl.createVertexArray();
  const lined = gl.createVertexArray();
  let count = 0;
  let segments = 0;
  let galaxy: WebGLTexture | undefined;

  return {
    /// Takes the stars of `stars.bin`: six bytes each, a place in two numbers, a brightness and a colour.
    stars(bytes: ArrayBuffer) {
      const store = gl.createBuffer();
      for (const shape of [starry, flying]) {
        gl.bindVertexArray(shape);
        gl.bindBuffer(gl.ARRAY_BUFFER, store);
        if (shape === starry) gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.UNSIGNED_SHORT, true, 6, 0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 2, gl.UNSIGNED_BYTE, false, 6, 4);
        if (shape === flying) for (const slot of [0, 1]) gl.vertexAttribDivisor(slot, 1);
      }
      gl.bindVertexArray(null);
      count = bytes.byteLength / 6;
    },
    figures(list: Figure[]) {
      const ends: number[] = [];
      for (const { lines } of list)
        for (const row of lines)
          for (let i = 0; i + 3 < row.length; i += 2)
            ends.push(...direction(row[i], row[i + 1]), ...direction(row[i + 2], row[i + 3]));
      gl.bindVertexArray(lined);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ends), gl.STATIC_DRAW);
      for (const slot of [0, 1]) {
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, 3, gl.FLOAT, false, 24, slot * 12);
        gl.vertexAttribDivisor(slot, 1);
      }
      gl.bindVertexArray(null);
      segments = ends.length / 6;
    },
    galaxy(image: WebGLTexture) {
      galaxy = image;
    },
    draw(
      how: Dome,
      size: [number, number],
      grain: number,
      full: WebGLVertexArrayObject,
      pane?: Pane,
      side = 0
    ) {
      const common = (made: typeof far) => {
        made.use();
        gl.uniform2f(made.at('uSize'), ...size);
        gl.uniform1f(made.at('uFocal'), how.focal);
        gl.uniformMatrix3fv(made.at('uLook'), true, how.look as Float32List);
        gl.uniform3fv(made.at('uUp'), how.up as Float32List);
        gl.uniform1f(made.at('uAir'), how.air);
        gl.uniform1f(made.at('uVeil'), how.veil);
        gl.uniform2f(made.at('uEdge'), pane?.round ?? 0, pane ? side : 0);
        if (pane) gl.uniform4f(made.at('uPane'), pane.x, pane.y, pane.width, pane.height);
      };
      gl.enable(gl.BLEND);
      if (galaxy) {
        common(far);
        gl.uniform1f(far.at('uWay'), how.way);
        gl.uniform4f(far.at('uMoon'), ...(how.moon ?? [0, 0, -1, 0]));
        gl.uniform1f(far.at('uBurning'), how.falling?.bright ?? 0);
        if (how.falling) gl.uniform4f(far.at('uFalling'), ...how.falling.from, ...how.falling.to);
        bind(gl, 0, galaxy);
        gl.uniform1i(far.at('uGalaxy'), 0);
        gl.bindVertexArray(full);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.blendFunc(gl.ONE, gl.ONE);
      if (segments && how.lines > 0.002) {
        common(strokes);
        gl.uniform1f(strokes.at('uWide'), (1.25 * grain) / size[1]);
        const k = how.lines;
        gl.uniform3f(strokes.at('uTint'), 0.3 * k, 0.5 * k, 0.86 * k);
        gl.bindVertexArray(lined);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, segments);
      }
      if (count && how.stars > 0.002) {
        common(points);
        gl.uniform1f(points.at('uStars'), how.stars);
        gl.uniform1f(points.at('uClock'), how.clock);
        gl.uniform1f(points.at('uGrain'), grain);
        gl.bindVertexArray(starry);
        gl.drawArrays(gl.POINTS, 0, count);
      }
      if (count && how.rush > 0.01 && how.stars > 0.002) {
        common(streaks);
        gl.uniform1f(streaks.at('uStars'), how.stars);
        gl.uniform1f(streaks.at('uGrain'), grain);
        gl.uniform1f(streaks.at('uRush'), how.rush);
        gl.bindVertexArray(flying);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(count, STREAKS));
      }
      gl.bindVertexArray(null);
    },
  };
}
