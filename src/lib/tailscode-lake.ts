import glow from '../data/tailscode-glow.json';
import world from '../data/tailscode-stage.json';
import { turned, walked } from './tailscode-hours';
import { unpack as unpackHere, type Unpack } from './tailscode-unpack';

/// The lake behind Tailscode's page, drawn live: one strip of land rendered at nine hours of a day
/// (`scripts/tailscode-stage/pack.py`), and everything that moves worked out here. The water mirrors
/// the shore on waves that lie flatter with distance, the stars turn, rain falls, mist drifts, and a
/// light crosses the lake when a sentence is sent. `tailscode-stage.ts` starts it, on a thread of its own
/// where the browser has one for it, so nothing in here may ask the page for anything.

export type HourName = keyof typeof world.hours;

/// How one page of the story looks at the lake. Angles are degrees, `az` to the right of due ahead.
export interface View {
  hour: HourName;
  /** The direction the middle of the picture looks in. */
  az: number;
  /** How much closer than the whole lake. */
  zoom: number;
  /** Where the horizon stands, from the top of the picture as a part of its height. */
  rise: number;
  stars?: number;
  aurora?: number;
  rain?: number;
  fog?: number;
  /** How brightly the cabin's own window burns. */
  lamp?: number;
  /** How many of the neighbours' cabins have their lamps on, from the left. */
  lit?: number;
  /** How far the sky has turned. */
  spin?: number;
}

export interface Pane {
  /** The phone's screen on the page, in CSS pixels from the top left of the picture. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** How much of its light falls on the water. */
  shine: number;
}

/// What the phone throws on the water: the film on its screen and how many seconds of it are gone.
export interface Glow {
  film: string;
  at: number;
}

/// How the page looks at the lake now: on its way from one view to the next, `part` of it gone.
export interface Sight {
  from: View;
  to: View;
  part: number;
  pane?: Pane;
}

/// The way from one look at the lake to another that it goes by itself, in step with a page that is being turned.
export interface Way {
  /** The looks it goes through, in the order of the pages. */
  line: View[];
  /** Where in that line it begins and where it ends. */
  from: number;
  to: number;
  /** The phone where it begins and where it ends, as bright as it is while the page stands. */
  ends: [End, End];
  /** When it began, in milliseconds as every thread counts them, and how many it takes. */
  began: number;
  lasts: number;
}

interface End {
  pane?: Pane;
  glow?: Glow;
}

/// The window in CSS pixels. A page is `tall`, which on a phone is less than the picture behind it is high.
export interface Window {
  width: number;
  height: number;
  tall: number;
  /** How many real pixels one of them takes. */
  ratio: number;
}

export interface Opening {
  window: Window;
  first: View;
  /// Where the pictures are, and the revision of each.
  files: { base: string; revisions: Record<string, string> };
  /// Draws even where only the processor can, for a picture that may take its time.
  anyway?: boolean;
  /// The second of its own clock the water and the stars begin at, for a film that is made twice.
  clock?: number;
}

export interface Lake {
  look(sight: Sight): void;
  /** Goes a way by itself. Whatever it is told to look at ends that. */
  glide(way: Way): void;
  /** Says what the phone shows. */
  glow(glow: Glow | undefined): void;
  /** Sends a light over the water, to the cabin or back from it. */
  send(back?: boolean): void;
  /** Throws a ring of waves from under the phone. */
  touch(strength?: number): void;
  /** Loads what a view needs before it is shown. */
  ready(view: View): Promise<void>;
  /** Fits it to the window. One that was turned on its side needs other pictures: `ready` loads them. */
  fit(window: Window): void;
  rest(still: boolean): void;
  end(): void;
}

interface Hour {
  deep: number[];
  mist: number[];
  /** How much of the painted sky's light is left low over the mountains and high up. */
  high?: number[];
  fog: number;
  chop: number;
  sun?: number[];
  warm?: number[];
}

const { left: LEFT, right: RIGHT, ceiling: CEILING, floor: FLOOR, sky: SKY } = world;
const EYE = 1.7;
/// How many degrees of the lake a page shows from top to bottom and from side to side, at least one of them
/// whole: lying down, and held upright.
const LAKE = { high: 34, across: RIGHT - LEFT - 3 };
const UPRIGHT = { high: 46, across: 26 };
const BEAM = 1.7;
const FALL = 0.85;
/// How many hours stay unpacked: the page's own, the one before it, the two after it and one on the way. A phone has
/// memory for one less.
const KEPT = { wide: 5, tall: 4 };
/// How much of the time between two pictures the graphics chip may take for one while the page moves and while it
/// stands, since the page needs it too, and how soft a picture gets for it at most.
const SHARE = { moving: 0.6, standing: 0.22 };
const SOFTEST = 0.9;
/// How far apart two pictures may lie while the page moves and how near they need to be while it stands, in milliseconds.
/// A faster screen gets a picture for every second or third of its own then, always as many of them.
const APART = { moving: 18, standing: 12, most: 34 };
/// What a picture costs in which only the water is new, as a part of a whole one, and how often the rest of it is
/// painted again, in milliseconds.
const WATER = 0.45;
const AIR = 66;
/// How long the picture of an hour that came late takes to come up, in seconds.
const COMES = 0.45;

/// How many pixels of a picture go to the graphics chip at once, and how many milliseconds of a frame may go into that
/// while the page waits for the picture and while it does not. An iPhone takes some 8 over so many of them.
const BAND = 300_000;
const POURS = { wanted: 7, unasked: 3 };
/// How many random numbers a side the drifting things are made of.
const NOISE = 256;
/// How far the slope of a wave can throw the eye past what lies straight behind the water, in degrees.
const THROWN = 8;

const vertex = `#version 300 es
in vec2 at;
void main() { gl_Position = vec4(at, 0.0, 1.0); }`;

/// The same, and the mean colour of what the phone shows, out of the picture's own third step down.
const lit = `#version 300 es
in vec2 at;
uniform sampler2D uScreen;
uniform ivec2 uTiles;
uniform float uBetween, uShine;
flat out vec3 vShade;
vec3 mean(int tile) {
  ivec2 at = ivec2(tile % ${glow.across}, tile / ${glow.across} * 2);
  return (texelFetch(uScreen, at, 3).rgb + texelFetch(uScreen, at + ivec2(0, 1), 3).rgb) * 0.5;
}
void main() {
  gl_Position = vec4(at, 0.0, 1.0);
  vShade = uShine > 0.003 ? mix(mean(uTiles.x), mean(uTiles.y), uBetween) : vec3(0.0);
}`;

const swell = `#version 300 es
precision highp float;
out vec4 slope;
uniform float uSide;
void main() {
  vec2 p = gl_FragCoord.xy / uSide, s = vec2(0.0);
  float seed = 0.37;
  for (int i = 0; i < 34; i++) {
    float n = float(i);
    seed = fract(sin(n * 91.7 + 3.1) * 43758.5453);
    float turn = (fract(sin(n * 47.3 + 1.7) * 9631.31) - 0.5) * 2.5 + 0.5;
    float reach = 1.5 + pow(n / 33.0, 1.6) * 26.0;
    vec2 k = floor(vec2(cos(turn), sin(turn)) * reach + 0.5);
    if (dot(k, k) < 1.0) k = vec2(1.0, 0.0);
    float size = 1.0 / (0.6 + pow(length(k), 0.62));
    s += normalize(k) * size * cos(6.2831853 * (dot(k, p) + seed));
  }
  s *= 0.30;
  slope = vec4(s * 0.5 + 0.5, clamp(dot(s, s), 0.0, 1.0), 1.0);
}`;

/// What the three pictures of a frame have in common. The painted sky with its lights comes first, small, because
/// nothing in it is sharp; then everything the water mirrors, at half the size; then the picture itself, which only
/// has to look the two of them up.
const shared = `#version 300 es
precision highp float;
precision highp int;
out vec4 shown;
uniform vec2 uSize;
uniform vec4 uStrip, uDome, uPool;
uniform float uTexels, uTime, uPart;
uniform sampler2D uLandA, uLandB, uSkyA, uSkyB, uShape, uLampsA, uLampsB, uNoise, uVault;
uniform vec3 uWarm, uSun;
uniform float uStars, uSpin, uAurora, uLamp;
uniform vec4 uHigh, uFalls;
uniform float uLit[5];
uniform vec3 uBeam;
uniform float uWay;

const float RAD = 0.01745329252;
const float EYE = ${EYE.toFixed(2)};

/* A picture on its way to the next one keeps its light as the root of a quarter of it, so ten bits do for the night. */
vec4 kept(vec3 c) { return vec4(sqrt(clamp(c * 0.25, 0.0, 1.0)), 1.0); }
vec3 found(vec3 c) { return c * c * 4.0; }
vec2 within(vec4 frame, float az, float el) { return (vec2(az, el) - frame.xz) / (frame.yw - frame.xz); }

vec3 mixed(vec3 a, vec3 b, float k) { return a + (b - a) * k; }

uvec3 scramble(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
vec3 dice(vec3 p) { return vec3(scramble(uvec3(ivec3(p) + 4096))) / 4294967295.0; }

float drift(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  return textureLod(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / ${NOISE}.0, 0.0).r;
}

float billow(vec2 p) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += drift(p) * size;
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 11.3;
    size *= 0.5;
  }
  return sum;
}

/* The Milky Way: a band of light round the sky with lanes of dust along its middle. */
vec3 galaxyAt(vec3 d, float el) {
  vec3 across = normalize(vec3(0.60, -0.50, 0.62)), ahead = normalize(cross(across, vec3(0.0, 1.0, 0.0)));
  float off = dot(d, across);
  if (abs(off) > 0.42) return vec3(0.0);
  float way = atan(dot(d, cross(ahead, across)), dot(d, ahead));
  float cloud = billow(vec2(way * 5.0, off * 9.0));
  float fine = billow(vec2(way * 13.0 + 4.0, off * 24.0));
  float band = exp(-off * off / 0.022) * (0.35 + 1.1 * cloud) + 0.4 * exp(-off * off / 0.004) * cloud;
  float dust = smoothstep(0.40, 0.66, fine + 0.28 * exp(-pow(off + 0.03 * sin(way * 7.0), 2.0) / 0.0016));
  vec3 tint = mix(vec3(0.42, 0.50, 1.0), vec3(1.0, 0.74, 0.62), clamp(cloud * 1.5 - 0.35 + 0.3 * exp(-off * off / 0.003), 0.0, 1.0));
  return tint * band * (1.0 - 0.78 * dust) * smoothstep(3.0, 20.0, el) * 0.085;
}

/* A star that falls now and then: where it starts, which way it goes and how far along it is. */
vec3 fallAt(float az, float el, float grain) {
  float age = uFalls.w;
  if (age <= 0.0 || age >= 1.0) return vec3(0.0);
  vec2 way = vec2(cos(uFalls.z), sin(uFalls.z)), p = vec2(az, el) - uFalls.xy;
  float head = age * 15.0, tail = 7.5 * smoothstep(0.0, 0.35, age);
  float along = dot(p, way), off = abs(dot(p, vec2(-way.y, way.x)));
  float gone = clamp((head - along) / max(tail, 0.01), 0.0, 1.0);
  float line = step(along, head) * step(0.0, along) * pow(1.0 - gone, 2.2) * exp(-pow(off / max(0.045, grain), 2.0));
  return vec3(0.86, 0.93, 1.0) * line * sin(age * 3.14159) * 1.5;
}

/* Which way a point of the sky lies among the stars, which turn round their pole. */
vec3 towards(float az, float el) {
  float a = az * RAD, e = el * RAD;
  vec3 d = vec3(sin(a) * cos(e), sin(e), cos(a) * cos(e));
  vec3 pole = normalize(vec3(-0.34, 0.84, 0.42));
  float c = cos(uSpin), s = sin(uSpin);
  return d * c + cross(pole, d) * s + pole * dot(pole, d) * (1.0 - c);
}

vec3 starsAt(float az, float el, float grain) {
  vec3 d = towards(az, el), sum = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float scale = i == 0 ? 26.0 : i == 1 ? 52.0 : 96.0;
    vec3 p = d * scale, cell = floor(p), h = dice(cell + float(i) * 37.0);
    vec3 star = normalize(cell + 0.5 + (h - 0.5) * 0.62);
    vec3 more = dice(cell + 211.0 + float(i) * 37.0);
    float off = length(d - star) / (grain * RAD);
    float power = pow(more.x, i == 0 ? 9.0 : 6.0) * (i == 0 ? 1.9 : i == 1 ? 0.75 : 0.34);
    float wink = 1.0 + 0.28 * sin(uTime * (1.4 + 3.0 * more.y) + more.z * 40.0);
    float wide = 0.55 + 0.5 * power;
    vec3 tint = mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.86, 0.7), more.z * more.z);
    sum += tint * power * wink * exp(-off * off / (wide * wide));
  }
  return sum * smoothstep(1.5, 13.0, el);
}

vec3 auroraAt(float az, float el) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float n = float(i);
    float base = 7.0 + 3.4 * n + 2.6 * sin(az * 0.071 + n * 2.1 + uTime * 0.045) + 1.5 * sin(az * 0.19 - uTime * 0.06 + n * 1.3);
    float h = el - base;
    float ray = 0.35 + 0.65 * drift(vec2(az * 1.35 + n * 17.0 + sin(uTime * 0.05 + n) * 3.0, uTime * 0.16 + n * 5.0));
    float reach = 5.5 + 4.0 * drift(vec2(az * 0.22 + n * 9.0, uTime * 0.07));
    float body = smoothstep(-0.25, 0.9, h) * exp(-max(h, 0.0) / reach) * ray;
    float veil = 0.4 + 0.6 * drift(vec2(az * 0.09 - uTime * 0.03 + n * 4.0, n));
    vec3 tint = mix(vec3(0.10, 0.62, 0.52), vec3(0.36, 0.20, 0.78), smoothstep(0.0, 8.5, h));
    sum += tint * body * veil * (n == 0.0 ? 0.62 : 0.42);
  }
  return sum;
}

/* Everything in the sky that is not sharp. */
vec3 vaultAt(float az, float el) {
  vec2 k = vec2((az - (${LEFT.toFixed(1)})) / ${(RIGHT - LEFT).toFixed(1)}, (${SKY[1].toFixed(1)} - el) / ${(SKY[1] - SKY[0]).toFixed(1)});
  vec2 left = mix(uHigh.xz, uHigh.yw, smoothstep(2.0, 24.0, el));
  vec3 sky = textureLod(uSkyA, k, 0.0).rgb * left.x;
  if (uPart > 0.0) sky = mixed(sky, textureLod(uSkyB, k, 0.0).rgb * left.y, uPart);
  if (uStars > 0.003) sky += galaxyAt(towards(az, el), el) * uStars;
  if (uAurora > 0.003) sky += auroraAt(az, el) * uAurora;
  return sky;
}

vec3 above(float az, float el, float lod, float grain) {
  vec2 s = vec2((az - uStrip.x) / (uStrip.y - uStrip.x), (uStrip.z - el) / (uStrip.z - uStrip.w));
  float cover = el > uStrip.z ? 0.0 : textureLod(uShape, s, lod).r;
  vec3 c = vec3(0.0);
  if (cover < 0.996) {
    vec3 sky = found(textureLod(uVault, within(uDome, az, el), 0.0).rgb);
    if (uStars > 0.003) sky += (starsAt(az, el, grain) + fallAt(az, el, grain)) * uStars;
    if (uSun.z > 0.003) {
      float off = length(vec2((az - uSun.x) * cos(el * RAD), el - uSun.y));
      sky += uWarm * uSun.z * (3.2 * smoothstep(0.42, 0.24, off) + 0.34 * exp(-off / 1.5) + 0.12 * exp(-off / 5.0));
    }
    c = sky * (1.0 - cover);
  }
  if (cover > 0.004) {
    vec3 land = textureLod(uLandA, s, lod).rgb;
    if (uPart > 0.0) {
      float dawns = smoothstep(0.0, 1.0, uPart * 1.55 - 0.55 * (1.0 - clamp(el / 9.0, 0.0, 1.0)));
      land = mixed(land, textureLod(uLandB, s, lod).rgb, dawns);
    }
    for (int i = 0; i < 5; i++) {
      if (uLit[i] < 0.003) continue;
      float at = i == 0 ? -14.0 : i == 1 ? -4.0 : i == 2 ? 5.2 : i == 3 ? 20.6 : 33.0;
      vec2 q = vec2((az - at) / 1.9 + 0.5, (2.1 - el) / 2.72);
      if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) continue;
      vec2 edge = smoothstep(vec2(0.0), vec2(0.12), q) * smoothstep(vec2(0.0), vec2(0.12), 1.0 - q);
      vec2 t = vec2((float(i) + clamp(q.x, 0.01, 0.99)) / 5.0, q.y);
      vec3 lamps = textureLod(uLampsA, t, max(lod - 1.0, 0.0)).rgb;
      if (uPart > 0.0) lamps = mixed(lamps, textureLod(uLampsB, t, max(lod - 1.0, 0.0)).rgb, uPart);
      land = mixed(land, lamps, edge.x * edge.y * uLit[i]);
    }
    c += land * cover;
  }
  if (uLamp > 0.003) {
    vec2 q = vec2(az - 14.05, el - 0.68);
    c += vec3(1.0, 0.56, 0.22) * uLamp * (0.5 * exp(-dot(q, q) / 0.16) + 0.16 * exp(-length(q) / 0.9));
  }
  for (int i = 0; i < 5; i++) {
    if (uLit[i] < 0.003) continue;
    float at = i == 0 ? -14.0 : i == 1 ? -4.0 : i == 2 ? 5.2 : i == 3 ? 20.6 : 33.0;
    vec2 q = vec2(az - at, el - 0.35);
    c += vec3(1.0, 0.54, 0.2) * uLit[i] * (0.12 * exp(-dot(q, q) / 0.09) + 0.05 * exp(-length(q) / 0.5));
  }
  return c;
}

vec3 lightAt(float az, float el, float grain) {
  if (uBeam.z < 0.003) return vec3(0.0);
  float sum = 0.0, core = 0.0;
  for (int i = 0; i < 15; i++) {
    float n = float(i), gone = uBeam.x - uWay * n * 0.0085;
    if (i == 0) gone = clamp(gone, 0.0, 1.0);
    if (gone < 0.0 || gone > 1.0) continue;
    float far = exp(mix(1.75, 4.72, gone));
    float x = mix(uBeam.y, 13.7, smoothstep(0.0, 1.0, gone));
    float e = -degrees(atan((EYE - 0.42) / far)) + 0.35 * smoothstep(0.8, 1.0, gone);
    float size = max(5.5 / far, 1.3 * grain) * (1.0 - n * 0.035);
    float off = length(vec2(az - x, (el - e) * 1.15)) / size;
    float fade = exp(-n * 0.26);
    core += fade * exp(-off * off);
    if (i == 0) sum += 0.16 / (1.0 + off * off * 0.22) + 0.05 * exp(-off / 9.0);
  }
  return (vec3(1.0, 0.72, 0.40) * sum + vec3(1.0, 0.82, 0.58) * core * 1.3) * uBeam.z;
}

`;

const vault = `${shared}
void main() {
  vec2 q = gl_FragCoord.xy / uSize;
  shown = kept(vaultAt(mix(uDome.x, uDome.y, q.x), mix(uDome.z, uDome.w, q.y)));
}`;

const mirror = `${shared}
void main() {
  vec2 q = gl_FragCoord.xy / uSize;
  float az = mix(uPool.x, uPool.y, q.x), el = mix(uPool.z, uPool.w, q.y), grain = (uPool.y - uPool.x) / uSize.x;
  float lod = max(log2(max(uTexels * grain, 0.001)), 0.0);
  shown = kept(above(az, el, lod, grain) + lightAt(az, -el - 0.55, grain) * 0.8);
}`;

const picture = `${shared}
uniform vec4 uEye;
uniform sampler2D uShore, uWaves, uScreen, uMirror;
uniform vec3 uDeep, uMist;
uniform float uFog, uChop, uRain;
uniform vec4 uPane;
uniform float uShine, uBetween;
uniform ivec2 uTiles;
flat in vec3 vShade;
uniform vec4 uRings[3];
uniform float uFine;
uniform int uTaps;
uniform sampler2D uAir;
uniform int uKeeps;

vec2 rainRings(vec2 p, float grain) {
  vec2 sum = vec2(0.0);
  for (int i = 0; i < 2; i++) {
    vec2 q = p * (i == 0 ? 1.15 : 2.1) + float(i) * 7.3, cell = floor(q);
    vec3 h = dice(vec3(cell, float(i) + 3.0));
    float beat = fract(uTime * (0.75 + 0.4 * h.z) + h.x * 7.0);
    vec3 g = dice(vec3(cell, floor(uTime * (0.75 + 0.4 * h.z) + h.x * 7.0) + 9.0));
    vec2 off = fract(q) - 0.5 - (g.xy - 0.5) * 0.45;
    float r = length(off) + 1e-4;
    float wave = r - beat * 0.42;
    sum += off / r * sin(wave * 46.0) * exp(-wave * wave * 260.0) * (1.0 - beat) * smoothstep(0.5, 0.34, r);
  }
  return sum / (1.0 + grain * 5.0);
}

/* What the phone shows at a point of its screen, out of the tile of a moment of its film. */
vec3 screenAt(int tile, vec2 q) {
  vec2 size = vec2(${glow.wide}.0, ${glow.high}.0);
  vec2 from = vec2(tile % ${glow.across}, tile / ${glow.across}) * size;
  return textureLod(uScreen, (from + 0.5 + q * (size - 1.0)) / (size * vec2(${glow.across}.0, ${glow.down}.0)), 0.0).rgb;
}

/* The waterline, a touch above where the strip of land ends, so no sky shows under it. */
float shoreAt(float az) {
  return 0.045 - texture(uShore, vec2((az - (${LEFT.toFixed(1)})) / ${(RIGHT - LEFT).toFixed(1)}, 0.5)).r * 2.0;
}

vec3 lake(float az, float el, float grain) {
  float shore = shoreAt(az);
  float dip = -el * RAD;
  float far = EYE / tan(dip);
  vec2 ray = vec2(sin(az * RAD), cos(az * RAD));
  vec2 p = ray * far;
  vec2 along = ray * (far * far / EYE * grain * RAD), wide = vec2(ray.y, -ray.x) * (far * grain * RAD);
  float wind = drift(p * vec2(0.035, 0.09) + uTime * vec2(0.012, 0.03));
  float chop = uChop * mix(0.35, 1.5, smoothstep(0.25, 0.8, wind));
  mat2 turn = mat2(0.86, 0.51, -0.51, 0.86);
  vec4 a = textureGrad(uWaves, p / 11.0 + uTime * vec2(0.013, 0.021), wide / 11.0, along / 11.0);
  vec4 b = textureGrad(uWaves, turn * p / 4.3 - uTime * vec2(0.031, 0.018), turn * wide / 4.3, turn * along / 4.3);
  vec2 sa = a.xy * 2.0 - 1.0, sb = turn * (b.xy * 2.0 - 1.0);
  vec2 slope = (sa + 0.8 * sb) * chop;
  float lost = max(a.z - dot(sa, sa), 0.0) + 0.64 * max(b.z - dot(sb, sb), 0.0);
  float rough = sqrt(lost) * chop;
  if (uRain > 0.003) {
    slope += rainRings(p, far * grain * RAD) * 0.16 * uRain * smoothstep(60.0, 8.0, far);
    rough += 0.05 * uRain;
  }
  for (int i = 0; i < 3; i++) {
    if (uRings[i].w < 0.002) continue;
    vec2 q = p - uRings[i].xy;
    float r = length(q) + 1e-3, wave = r - uRings[i].z * 3.1;
    float size = 0.7 + uRings[i].z * 0.55;
    slope += q / r * cos(wave * 3.4 / size) * exp(-wave * wave / (size * size)) * uRings[i].w * 0.13 / (1.0 + uRings[i].z * 0.8);
  }
  float up = dot(slope, ray), side = dot(slope, vec2(ray.y, -ray.x));
  float turned = degrees(2.0 * up);
  float e = -el + 2.0 * shore * smoothstep(9.0, 2.0, -el) + turned;
  e = shore + abs(e - shore);
  float x = az + degrees(2.0 * side) * sin(dip) * 0.9;
  float smear = degrees(2.0 * rough);
  float lod = max(log2(uFine * (1.0 + smear * 1.6)), 0.0);
  vec3 c = vec3(0.0);
  float grit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < uTaps; i++) {
    float t = (float(i) + grit) / float(uTaps) * 2.0 - 1.0;
    float at = shore + abs(e + t * smear * 1.5 - shore);
    c += found(textureLod(uMirror, within(uPool, x, at), lod).rgb);
  }
  c /= float(uTaps);
  float face = sin(dip) + rough * 0.8 + max(-up, 0.0) * 0.5;
  float mirror = 0.03 + 0.97 * pow(1.0 - clamp(face, 0.0, 1.0), 5.0);
  c = mixed(uDeep, c, clamp(mirror * 1.08, 0.0, 1.0));
  if (uShine > 0.003) {
    vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) - uPane.xy;
    px += vec2(side, up) * vec2(2.0, 2.6) * 57.3 / grain * vec2(0.35, 1.0);
    vec2 q = vec2(px.x / uPane.z, px.y / uPane.w);
    vec3 glass = vec3(0.0);
    if (q.y > -0.05) {
      float edge = smoothstep(1.12, 0.82, abs(q.x));
      float gone = exp(-max(q.y, 0.0) * 4.5);
      vec2 at = clamp(vec2(q.x * 0.5 + 0.5, 1.0 - q.y), 0.0, 1.0);
      glass = mix(screenAt(uTiles.x, at), screenAt(uTiles.y, at), uBetween) * edge * gone * 0.75;
    }
    float pool = exp(-q.x * q.x * 0.32) * exp(-abs(q.y - 0.02) * 2.6);
    c += (glass + vShade * pool * (0.20 + 1.6 * max(up, 0.0) / max(uChop, 0.01) * 0.12)) * uShine;
  }
  float haze = uFog * exp(-pow((el - shore) / 0.55, 2.0)) * (0.55 + 0.45 * drift(vec2(az * 0.6 + uTime * 0.05, el * 2.0)));
  return mixed(c, uMist, clamp(haze, 0.0, 0.9));
}

float rainAt(vec2 p) {
  float sum = 0.0;
  for (int i = 0; i < 3; i++) {
    float n = float(i), deep = 1.0 + n * 0.75;
    vec2 q = vec2(p.x + p.y * 0.055, p.y) * deep / vec2(0.0085, 0.2);
    q.y += uTime * (7.4 - n * 1.0);
    float column = dice(vec3(floor(q.x), n, 5.0)).x;
    q.y += column * 13.0;
    vec3 h = dice(vec3(floor(q), n));
    vec2 f = fract(q);
    float line = smoothstep(0.5, 0.0, abs(f.x - 0.5) * (2.2 + n)) * smoothstep(0.0, 0.25, f.y) * smoothstep(1.0, 0.35, f.y);
    sum += line * step(0.76, h.x) * (0.26 - n * 0.05);
  }
  return sum;
}

void main() {
  vec2 px = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
  float grain = uEye.y;
  float az = uEye.x + (px.x - uSize.x * 0.5) * grain;
  float el = (uEye.z - px.y) * grain;
  float shore = shoreAt(az);
  float lod = max(log2(max(uTexels * grain, 0.001)), 0.0);
  vec3 c;
  float edge = clamp((shore - el) / grain + 0.5, 0.0, 1.0);
  if (uKeeps == 1 && edge >= 1.0) {
    shown = vec4(0.0);
    return;
  }
  if (uKeeps == 2 && edge <= 0.0) {
    shown = texelFetch(uAir, ivec2(gl_FragCoord.xy), 0);
    return;
  }
  if (edge < 1.0) {
    c = above(az, el, lod, grain);
    float haze = uFog * exp(-pow((el - shore - 0.25) / (0.7 + 0.7 * drift(vec2(az * 0.21 - uTime * 0.02, 3.0))), 2.0));
    haze *= 0.35 + 0.65 * drift(vec2(az * 0.33 + uTime * 0.035, el * 1.2 + 7.0));
    c = mixed(c, uMist, clamp(haze, 0.0, 0.85));
  }
  if (edge > 0.0) {
    vec3 w = lake(az, min(el, shore - 0.02), grain);
    c = edge < 1.0 ? mixed(c, w, edge) : w;
  }
  c += lightAt(az, el, grain);
  if (uRain > 0.003) c = mixed(c, uMist * 1.5 + 0.02, rainAt(px / uSize.y) * uRain * 0.55);
  c = c / (1.0 + max(c - 0.82, 0.0) * 0.9);
  c = mix(12.92 * c, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  float grit = fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(uTime) * 61.0, vec2(0.06711056, 0.00583715))));
  shown = vec4(c + (grit - 0.5) / 200.0, 1.0);
}`;

/// Where a way has come to once so much of it is gone.
export function passing({ line, from, to, ends }: Way, gone: number): Sight & { glow?: Glow } {
  const at = from + (to - from) * gone;
  const step = Math.min(Math.floor(at), line.length - 2);
  const { pane, glow } = ends[gone < 0.5 ? 0 : 1];
  const [a, b] = ends.map((end) => (end.pane ?? pane)?.x ?? 0);
  return {
    from: line[step],
    to: line[step + 1],
    part: at - step,
    pane: pane && {
      ...pane,
      x: a + (b - a) * walked(gone),
      shine: Math.abs(gone - 0.5) * 2 * pane.shine,
    },
    glow,
  };
}

/// How many of the screen's own pictures, `beat` milliseconds apart, one of the lake stands for: while the page moves
/// and while only the water does. `cost` is what a whole picture takes, `bare` whether the water alone can be new.
export function pace(beat: number, cost: number, moves: boolean, bare = true): number {
  const least = moves ? 0 : APART.standing;
  const share = moves ? SHARE.moving : SHARE.standing;
  const takes = moves || !bare ? cost : cost * WATER;
  const wants = Math.max(1, Math.ceil(least / beat - 0.05), Math.ceil(takes / share / beat));
  const most = Math.max(1, Math.floor((moves ? APART.moving : APART.most) / beat));
  return Math.min(wants, most);
}

/// Lets the page do its own work between two long pieces of this one.
const breath = () => new Promise<void>((go) => setTimeout(go, 6));

type Values = Record<string, number[] | Float32Array>;

/// Compiles a program and hands back what paints with it, given its inputs by name. A browser that can say when a program is ready is
/// asked, instead of being held up until it is.
async function program(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const says = gl.getExtension('KHR_parallel_shader_compile');
  const made = gl.createProgram() as WebGLProgram;
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(kind) as WebGLShader;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.bindAttribLocation(made, 0, 'at');
  gl.linkProgram(made);
  await breath();
  while (says && !gl.isContextLost() && !gl.getProgramParameter(made, says.COMPLETION_STATUS_KHR))
    await breath();
  if (!gl.getProgramParameter(made, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(made) ?? 'no program');
  const setters: Record<number, (place: WebGLUniformLocation, value: Iterable<number>) => void> = {
    [gl.FLOAT]: (place, value) => gl.uniform1fv(place, value),
    [gl.FLOAT_VEC2]: (place, value) => gl.uniform2fv(place, value),
    [gl.FLOAT_VEC3]: (place, value) => gl.uniform3fv(place, value),
    [gl.FLOAT_VEC4]: (place, value) => gl.uniform4fv(place, value),
    [gl.INT]: (place, value) => gl.uniform1iv(place, value),
    [gl.INT_VEC2]: (place, value) => gl.uniform2iv(place, value),
    [gl.SAMPLER_2D]: (place, value) => gl.uniform1iv(place, value),
  };
  const count = gl.getProgramParameter(made, gl.ACTIVE_UNIFORMS) as number;
  const inputs = Array.from({ length: count }, (_, i) => {
    const { name, type } = gl.getActiveUniform(made, i) as WebGLActiveInfo;
    const place = gl.getUniformLocation(made, name) as WebGLUniformLocation;
    return { name: name.replace('[0]', ''), give: setters[type].bind(undefined, place) };
  });
  return (values: Values) => {
    gl.useProgram(made);
    for (const { name, give } of inputs) if (values[name]) give(values[name]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

/// Random numbers in a square, for things that drift: looked up, one costs a tenth of what working it out does.
function scattered(side: number): Uint8Array {
  let seed = 20261227;
  return Uint8Array.from({ length: side * side }, () => {
    seed = (Math.imul(seed ^ (seed >>> 15), 1 | seed) + 0x6d2b79f5) | 0;
    return ((seed ^ (seed >>> 14)) >>> 0) % 256;
  });
}

/// A display colour as the light it stands for.
export const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

const between = (a: number, b: number, k: number) => a + (b - a) * k;
const eased = (k: number) => k * k * (3 - 2 * k);

/// Which of the strips is sharp enough for a picture with so many real pixels to a degree.
export function stripFor(perDegree: number, narrow: boolean): keyof typeof world.strips {
  if (narrow) return 'tall';
  return perDegree < 36 ? 'slim' : perDegree < 56 ? 'wide' : 'full';
}

/// Whether a page is laid out for a phone held upright: words on top, the phone under them. The page's own
/// styles draw the same line with `max-aspect-ratio: 9/10`.
export const upright = (width: number, height: number) => width <= height * 0.9;

/// How many CSS pixels a degree takes in a picture of this size, so that the lake always fills it.
/// `Backdrop.astro` does the same sum in its styles.
export function scaleFor(width: number, height: number, zoom: number): number {
  const { high, across } = upright(width, height) ? UPRIGHT : LAKE;
  return Math.max(height / high, width / across) * zoom;
}

/// Opens the lake on a canvas. It throws where the browser cannot draw it. `lost` hears when the browser took the
/// graphics chip away from it for good.
export async function openLake(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  { window: opened, first, files, anyway, clock = 40 }: Opening,
  lost: () => void = () => {},
  unpack: Unpack = unpackHere
): Promise<Lake> {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: !anyway,
  }) as WebGL2RenderingContext | null;
  if (!gl) throw new Error('no WebGL 2');
  const file = (name: string) => `${files.base}/${name}?v=${files.revisions[name] ?? 0}`;

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const stretch = gl.getExtension('EXT_texture_filter_anisotropic');
  /// Where a picture is held that is being painted: no program looks for one there, so those of the lake stay hung.
  const spare = gl.TEXTURE0 + 15;

  const texture = (mips: boolean, repeat = false) => {
    const made = gl.createTexture() as WebGLTexture;
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texParameteri(
      gl.TEXTURE_2D,
      gl.TEXTURE_MIN_FILTER,
      mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR
    );
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    const edge = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, edge);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, edge);
    return made;
  };
  const paint = (bitmap: ImageBitmap, mips: boolean) => {
    const made = texture(mips);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    bitmap.close();
    return made;
  };

  /// Unpacks a picture onto the graphics chip band by band, since a whole one takes as long as several frames.
  const pour = (bitmap: ImageBitmap, mips: boolean) => {
    const { width, height } = bitmap;
    const image = texture(mips);
    const bands = Math.ceil((width * height) / BAND);
    const levels = mips ? Math.floor(Math.log2(Math.max(width, height))) + 1 : 1;
    const steps = Array.from({ length: bands }, (_, i) => () => {
      const [top, foot] = [i, i + 1].map((band) => Math.floor((height * band) / bands));
      gl.activeTexture(spare);
      gl.bindTexture(gl.TEXTURE_2D, image);
      if (!i) gl.texStorage2D(gl.TEXTURE_2D, levels, gl.SRGB8_ALPHA8, width, height);
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, top);
      gl.texSubImage2D(
        gl.TEXTURE_2D,
        0,
        0,
        top,
        width,
        foot - top,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        bitmap
      );
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
      if (foot < height) return;
      if (mips) gl.generateMipmap(gl.TEXTURE_2D);
      bitmap.close();
    });
    return { image, steps };
  };

  const [ripples, paintVault, paintMirror, paintPicture] = await Promise.all([
    program(gl, vertex, swell),
    program(gl, vertex, vault),
    program(gl, vertex, mirror),
    program(gl, lit, picture),
  ]);
  const swells = texture(true, true);
  {
    const side = 512;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, side, side, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, swells, 0);
    gl.viewport(0, 0, side, side);
    ripples({ uSide: [side] });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(frame);
    gl.bindTexture(gl.TEXTURE_2D, swells);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (stretch)
      gl.texParameterf(
        gl.TEXTURE_2D,
        stretch.TEXTURE_MAX_ANISOTROPY_EXT,
        Math.min(12, gl.getParameter(stretch.MAX_TEXTURE_MAX_ANISOTROPY_EXT))
      );
  }

  const shoreline = texture(false);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.R8,
    world.shore.length,
    1,
    0,
    gl.RED,
    gl.UNSIGNED_BYTE,
    new Uint8Array(world.shore.map((down) => Math.round((-down / 2) * 255)))
  );

  const noise = texture(false, true);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.R8,
    NOISE,
    NOISE,
    0,
    gl.RED,
    gl.UNSIGNED_BYTE,
    scattered(NOISE)
  );

  /// A picture that is painted anew for every frame, for the next one to look things up in.
  const board = (mips: boolean, exact = false) => {
    const image = texture(mips);
    const frame = gl.createFramebuffer();
    let [wide, high] = [0, 0];
    const paint = (width: number, height: number, how: (size: number[]) => void) => {
      gl.activeTexture(spare);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      if (wide !== width || high !== height) {
        [wide, high] = [width, height];
        gl.bindTexture(gl.TEXTURE_2D, image);
        const [form, kind] = exact
          ? [gl.RGBA8, gl.UNSIGNED_BYTE]
          : [gl.RGB10_A2, gl.UNSIGNED_INT_2_10_10_10_REV];
        gl.texImage2D(gl.TEXTURE_2D, 0, form, wide, high, 0, gl.RGBA, kind, null);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
      }
      gl.viewport(0, 0, wide, high);
      how([wide, high]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!mips) return;
      gl.activeTexture(spare);
      gl.bindTexture(gl.TEXTURE_2D, image);
      gl.generateMipmap(gl.TEXTURE_2D);
    };
    return { image, paint };
  };
  const dome = board(false);
  const pool = board(true);
  /// The sky and the land as they were last painted, for the pictures in which only the water is new.
  const air = board(false, true);

  /// Dark until the films' colours are there.
  let screen = texture(false);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.SRGB8_ALPHA8,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    new Uint8Array([0, 0, 0, 255])
  );
  let glows = false;

  let size = opened;
  const isNarrow = () => upright(size.width, size.height);
  const sharpest = () => Math.min(size.ratio || 1, isNarrow() ? 2 : 1.6);
  const stripNow = () => stripFor(scaleFor(size.width, size.height, 1.1) * sharpest(), isNarrow());
  let strip = stripNow();
  let scale = sharpest();

  /// The strip's cut-out, the same at every hour.
  let shape: WebGLTexture | undefined;
  let shapeLoad: Promise<void> | undefined;
  /// The hours that are unpacked, the one used longest ago first.
  const hours = new Map<HourName, { land: WebGLTexture; sky: WebGLTexture }>();
  const coming = new Map<HourName, Promise<void>>();
  /// The neighbours' cabins with their lamps on, at the hours that have them.
  const lamps = new Map<HourName, WebGLTexture>();
  const lampsComing = new Map<HourName, Promise<void>>();

  let sight: Sight = { from: first, to: first, part: 0 };
  let gliding: Way | undefined;
  let glowing: Glow | undefined;
  let still = false;
  let running = false;
  /// Which hours the last picture was made of, and the one that has to give way to another that came late.
  let made: [HourName, HourName] = [first.hour, first.hour];
  let most = first.hour;
  let late: { from: HourName; began: number } | undefined;
  /// Pictures that are unpacked and on their way to the graphics chip, step by step: they go there while nothing but the
  /// water moves, or when the page is on its way to their hour.
  let waiting: { hour: HourName; steps: (() => void)[] }[] = [];
  const hang = (hour: HourName, steps: (() => void)[]) =>
    new Promise<void>((done) => {
      const one = { hour, steps: [...steps, done] };
      if (running && !still) waiting.push(one);
      else for (const step of one.steps) step();
    });
  const hangAll = () => {
    for (const { steps } of waiting.splice(0)) for (const step of steps) step();
  };
  /// Goes on with the one that is wanted most, for as long as a frame has time for it. Says whether the lake looks at
  /// its hour.
  const hangOn = (): boolean => {
    const next =
      performance.now() - moved > 160 ? waiting[0] : waiting.find(({ hour }) => looksAt(hour));
    if (!next) return false;
    const wanted = looksAt(next.hour);
    const until = performance.now() + (wanted ? POURS.wanted : POURS.unasked);
    do next.steps.shift()?.();
    while (next.steps.length && performance.now() < until);
    if (!next.steps.length) waiting = waiting.filter((one) => one !== next);
    return wanted;
  };
  const looksAt = (hour: HourName) =>
    [sight.from.hour, sight.to.hour, most, late?.from].includes(hour) ||
    !!gliding?.line.some((view) => view.hour === hour);

  const cutOut = () => {
    const mine = strip;
    shapeLoad ??= unpack(file(`shape-${mine}.webp`)).then((bitmap) => {
      if (mine !== strip) return bitmap.close();
      shape = texture(true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, bitmap);
      gl.generateMipmap(gl.TEXTURE_2D);
      bitmap.close();
    });
    return shapeLoad;
  };

  const bring = (hour: HourName) => {
    const known = hours.get(hour);
    if (known) {
      hours.delete(hour);
      hours.set(hour, known);
      return Promise.resolve();
    }
    let load = coming.get(hour);
    if (!load) {
      const mine = strip;
      load = Promise.all([unpack(file(`${hour}-${mine}.avif`)), unpack(file(`${hour}-sky.avif`))])
        .then(([landscape, heaven]) => {
          const [land, sky] = [pour(landscape, true), pour(heaven, false)];
          return hang(hour, [
            ...land.steps,
            ...sky.steps,
            () => {
              if (mine !== strip)
                return [land, sky].forEach(({ image }) => gl.deleteTexture(image));
              hours.set(hour, { land: land.image, sky: sky.image });
              for (const [name, { land: a, sky: b }] of hours) {
                if (
                  hours.size <= KEPT[isNarrow() ? 'tall' : 'wide'] ||
                  name === hour ||
                  looksAt(name)
                )
                  continue;
                gl.deleteTexture(a);
                gl.deleteTexture(b);
                hours.delete(name);
              }
            },
          ]);
        })
        .finally(() => coming.get(hour) === load && coming.delete(hour));
      coming.set(hour, load);
    }
    return load;
  };

  const light = (hour: HourName) => {
    const load =
      lampsComing.get(hour) ??
      unpack(file(`${hour}-lit.avif`)).then((bitmap) => {
        const { image, steps } = pour(bitmap, true);
        return hang(hour, [...steps, () => void lamps.set(hour, image)]);
      });
    lampsComing.set(hour, load);
    return load;
  };

  const ready = async (view: View) => {
    await Promise.all([
      cutOut(),
      bring(view.hour),
      view.lit === undefined ? undefined : light(view.hour),
    ]);
  };

  let beam: { began: number; back: boolean } | undefined;
  const rings: { x: number; y: number; began: number; strength: number }[] = [];

  /// How far apart the screen's own pictures are, what a whole one of the lake takes, and how many of them it stands
  /// for while the page moves.
  let beat = 1000 / 60;
  let cost = 0;
  let every = 1;

  /// Hears how fast the screen is from the times it asks for pictures. One that came late says nothing about it.
  const beats: number[] = [];
  const hear = (step: number) => {
    if (step < 2 || step > 60) return;
    beats.push(step);
    if (beats.length < 12) return;
    beat = beats.sort((a, b) => a - b)[4];
    beats.length = 0;
    every = Math.max(every, pace(beat, cost, true));
  };
  const listen = () =>
    new Promise<void>((done) => {
      let before = 0;
      const enough = setTimeout(done, 500);
      const look = (time: number) => {
        if (before) beats.push(time - before);
        before = time;
        if (beats.length < 9) return void requestAnimationFrame(look);
        beat = Math.min(Math.max(beats.sort((a, b) => a - b)[3], 4), 1000 / 30);
        beats.length = 0;
        clearTimeout(enough);
        done();
      };
      requestAnimationFrame(look);
    });

  await Promise.all([ready(first), anyway ? undefined : listen()]);

  const units = [
    'uLandA',
    'uLandB',
    'uSkyA',
    'uSkyB',
    'uShape',
    'uShore',
    'uWaves',
    'uLampsA',
    'uScreen',
    'uLampsB',
    'uNoise',
    'uVault',
    'uMirror',
    'uAir',
  ];
  const samplers = Object.fromEntries(units.map((name, unit) => [name, [unit]]));
  /// Puts the pictures where the programs look for them.
  const hung = (images: Record<string, WebGLTexture>) => {
    for (const [name, image] of Object.entries(images)) {
      gl.activeTexture(gl.TEXTURE0 + units.indexOf(name));
      gl.bindTexture(gl.TEXTURE_2D, image);
    }
  };

  let stopped = false;
  let frame = 0;
  let last = 0;
  let drew = 0;
  let asked = 0;
  let slow = 0;
  let quick = 0;
  let moved = 0;
  /// Which piece of the sky and the land is painted next while only the water moves. None of it is there at -1.
  let piece = -1;
  let fine = 1;

  const fall = { az: 0, el: 0, way: 0, began: -9, next: clock + 3.5 };

  /// Which two tiles of the packed films lie on either side of what the phone shows, and how far it is between them.
  const tiles = ({ film, at }: Glow): [number, number, number] => {
    const [from, count] = (glow.films as Record<string, number[]>)[film] ?? [0, 1];
    const gone = Math.min(Math.max(at / glow.every, 0), count - 1);
    const tile = Math.floor(gone);
    return [from + tile, from + Math.min(tile + 1, count - 1), gone - tile];
  };

  /// Which two hours the picture is made of and how far it is from the one to the other. An hour that is not there yet
  /// leaves the one that was seen in its place, and comes up over it once it is.
  const mix = (): [HourName, HourName, number] => {
    const [from, to] = [sight.from.hour, sight.to.hour];
    const k = eased(sight.part);
    const there = [from, to].filter((hour) => hours.has(hour));
    const now: [HourName, HourName] =
      there.length === 2 ? [from, to] : there.length ? [there[0], there[0]] : [most, most];
    const seen = now[k > 0.5 ? 1 : 0];
    const jumps = seen !== most && now.join() !== made.join();
    if (jumps && running && !still && !anyway) late = { from: most, began: clock };
    [made, most] = [now, seen];
    const gone = late ? (clock - late.began) / COMES : 1;
    if (!late || gone >= 1 || still || !hours.has(late.from)) {
      late = undefined;
      return [...now, k];
    }
    return [late.from, seen, eased(gone)];
  };

  /// Draws the lake. One that `stands` takes the sky and the land from the pictures before, but for a piece.
  const draw = (stands = false) => {
    const width = Math.round(size.width * scale);
    const height = Math.round(size.height * scale);
    if (!width || !height || !shape) return;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      piece = -1;
    }
    const { from, to, pane } = sight;
    const [one, two, m] = mix();
    const [a, b] = [hours.get(one), hours.get(two)];
    if (!a || !b) return;
    const { left, right, wide } = world.strips[strip];
    const k = eased(sight.part);
    const part = b === a ? 0 : m;
    const A = world.hours[one] as Hour;
    const B = world.hours[two] as Hour;
    const at = (
      name: 'az' | 'zoom' | 'rise' | 'stars' | 'aurora' | 'rain' | 'lamp' | 'spin',
      otherwise = 0
    ) => between(from[name] ?? otherwise, to[name] ?? otherwise, k);
    const tint = (x: number[] = [0, 0, 0], y: number[] = [0, 0, 0]) =>
      x.map((c, i) => linear(between(c, y[i], m)));

    const per = scaleFor(size.width, size.tall, at('zoom', 1)) * scale;
    const half = width / 2 / per;
    const az = Math.min(Math.max(at('az'), left + half), right - half);
    const level = at('rise', 0.62) * size.tall * scale;
    const sunA = A.sun ?? (B.sun ? [B.sun[0], B.sun[1] - 5, 0] : [0, 0, 0]);
    const sunB = B.sun ?? (A.sun ? [A.sun[0], A.sun[1] - 5, 0] : [0, 0, 0]);
    const since = beam ? (clock - beam.began) / BEAM : 2;
    const gone = Math.min(Math.max(since, 0), 1.2);
    const answered = beam && !beam.back ? Math.exp(-((since - 1.12) ** 2) / 0.05) : 0;
    const flicker = 1 + 0.05 * Math.sin(clock * 5.3) * Math.sin(clock * 3.1);
    const count = between(from.lit ?? 0, to.lit ?? 0, k);
    const lampsA = lamps.get(one) ?? lamps.get(two);
    const lampsB = lamps.get(two) ?? lampsA;
    const lit = [4, 2, 0, 1, 3].map((turn) =>
      lampsA ? eased(Math.min(Math.max(count - turn, 0), 1)) : 0
    );
    const shine = pane && glowing && glows ? pane.shine : 0;
    const [tile, other, along] = shine && glowing ? tiles(glowing) : [0, 0, 0];
    const x = pane ? (pane.x + pane.width / 2) * scale : 0;
    const waves = rings.slice(-3).flatMap(({ x, y, began, strength }) => {
      const age = clock - began;
      return [x, y, age, strength * Math.exp(-age * 0.55)];
    });
    const deepest = (height - level) / per + THROWN;
    const [west, east] = [az - half - 2, az + half + 2];

    const values: Values = {
      ...samplers,
      uStrip: [left, right, CEILING, FLOOR],
      uDome: [west, east, FLOOR, Math.max(level / per, deepest)],
      uPool: [west, east, FLOOR, deepest],
      uTexels: [wide / (right - left)],
      uEye: [az, 1 / per, level, 0],
      uTime: [clock],
      uPart: [part],
      uDeep: tint(A.deep, B.deep),
      uMist: tint(A.mist, B.mist),
      uWarm: tint(A.warm ?? B.warm, B.warm ?? A.warm),
      uSun: sunA.map((from, i) => between(from, sunB[i], m)),
      uFog: [between(from.fog ?? A.fog, to.fog ?? B.fog, m)],
      uChop: [between(A.chop, B.chop, m)],
      uHigh: [...(A.high ?? [1, 1]), ...(B.high ?? [1, 1])],
      uFalls: [fall.az, fall.el, fall.way, (clock - fall.began) / FALL],
      uStars: [at('stars')],
      uSpin: [at('spin') + clock * 0.0006],
      uAurora: [at('aurora')],
      uRain: [at('rain')],
      uLamp: [(at('lamp') * 0.4 + answered * 0.9) * flicker],
      uLit: lit,
      uPane: pane
        ? [x, (pane.y + pane.height) * scale, (pane.width / 2) * scale, pane.height * scale]
        : [0, 0, 1, 1],
      uTiles: [tile, other],
      uBetween: [along],
      uShine: [shine],
      uWay: [beam?.back ? -1 : 1],
      uBeam: [
        beam?.back ? 1 - gone : gone,
        pane ? az + (x - width / 2) / per : 0,
        beam && gone < 1.2 ? Math.min(1, gone * 8) * Math.min(1, (1.2 - gone) * 5) : 0,
      ],
      uRings: [...waves, ...Array(12 - waves.length).fill(0)],
      uTaps: [3],
      uKeeps: [0],
      uFine: [fine],
    };
    hung({
      uLandA: a.land,
      uLandB: b.land,
      uSkyA: a.sky,
      uSkyB: b.sky,
      uShape: shape,
      uShore: shoreline,
      uWaves: swells,
      uLampsA: lampsA ?? a.sky,
      uLampsB: lampsB ?? a.sky,
      uScreen: screen,
      uNoise: noise,
      uVault: dome.image,
      uMirror: pool.image,
      uAir: noise,
    });
    /// Paints what the picture looks things up in: the sky without what is sharp in it, and all that the water mirrors.
    const scenery = () => {
      dome.paint(Math.ceil(width / 4), Math.ceil(height / 4), (uSize) =>
        paintVault({ ...values, uSize })
      );
      pool.paint(Math.ceil(width / 2), Math.ceil(height / 4), (uSize) => {
        paintMirror({ ...values, uSize });
        const [across, up] = [(east - west) / uSize[0], (deepest - FLOOR) / uSize[1]];
        values.uFine = [(fine = 1 / per / Math.sqrt(across * up))];
      });
    };
    /// Paints the next piece of what lies over the water, or all of it where there is none.
    const renew = () => {
      const pieces = Math.max(2, Math.round(AIR / (beat * pace(beat, cost, false))));
      const foot = Math.max(0, Math.floor(height - level - 2.2 * per));
      const tall = Math.ceil((height - foot) / pieces);
      air.paint(width, height, (uSize) => {
        if (piece >= 0) {
          gl.enable(gl.SCISSOR_TEST);
          gl.scissor(0, foot + piece * tall, width, tall);
        }
        paintPicture({ ...values, uSize, uKeeps: [1] });
        gl.disable(gl.SCISSOR_TEST);
      });
      hung({ uAir: air.image });
      piece = piece < 0 ? 0 : (piece + 1) % pieces;
    };
    const keeps = stands && at('rain') < 0.003 && clock - fall.began > FALL;
    if (!keeps) piece = -1;
    if (piece <= 0) scenery();
    if (keeps) renew();
    gl.viewport(0, 0, width, height);
    paintPicture({ ...values, uSize: [width, height], uKeeps: [keeps ? 2 : 0] });
  };
  /// Finds how sharp a picture this graphics chip has time for, before anybody sees one: draws the sky that costs the
  /// most a few times over and waits for it. The quickest of them counts, since a chip that was idle takes a moment to
  /// come up to speed and the page has other things for it to do while it opens.
  const weigh = () => {
    const [seen, dot] = [sight, new Uint8Array(4)];
    sight = {
      ...seen,
      from: { ...first, stars: 1, aurora: 0.4, rain: 0 },
      to: { ...first, stars: 1, aurora: 0.4 },
    };
    const each = Array.from({ length: 7 }, () => {
      const from = performance.now();
      draw();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
      return performance.now() - from;
    });
    sight = seen;
    cost = Math.min(...each.slice(2));
    const budget = Math.max(1, Math.floor(APART.moving / beat)) * beat * SHARE.moving;
    if (cost > budget) {
      const softer = Math.max(scale * Math.sqrt(budget / cost), Math.min(SOFTEST, scale));
      cost *= (softer / scale) ** 2;
      scale = softer;
    }
    every = pace(beat, cost, true);
  };

  /// Draws at the screen's own rate while the page turns and some sixty times a second while only the water moves, and
  /// draws less often, then softer, where the graphics chip cannot keep up.
  const tick = (time: number) => {
    if (stopped || (still && !gliding)) return;
    frame = requestAnimationFrame(tick);
    hear(time - asked);
    asked = time;
    const step = time - last;
    const calm =
      !gliding &&
      time - moved > 400 &&
      !beam &&
      !late &&
      !rings.some(({ began }) => clock - began < 4);
    const due = calm ? pace(beat, cost, false, !sight.from.rain) : every;
    if (!anyway && time - drew < (due - 0.5) * beat) return;
    last = drew = time;
    if (!still) clock += Math.min(step, 80) / 1000;
    if (gliding) glides();
    wish();
    if (beam && (clock - beam.began) / BEAM > 1.3) beam = undefined;
    if (!calm && step > 0 && step < 200) {
      if (step > every * beat * 1.55) slow++;
      else quick++;
      if (slow > 24 && slow > quick * 0.6) {
        if ((every + 1) * beat <= APART.moving) every++;
        else if (scale > 0.7) scale *= 0.8;
        slow = quick = 0;
      }
    }
    const wanted = hangOn();
    draw(calm && !wanted);
  };

  /// Goes on along its own way.
  const glides = () => {
    if (!gliding) return;
    moved = performance.now();
    const gone = (performance.timeOrigin + moved - gliding.began) / gliding.lasts;
    const { glow: glowed, ...seen } = passing(gliding, turned(gone));
    sight = seen;
    glowing = glowed ?? glowing;
    if (gone >= 1) gliding = undefined;
  };

  /// Lets a star fall somewhere over the mountains every so often, never two alike.
  const wish = () => {
    if (clock < fall.next) return;
    const right = Math.random() < 0.5;
    fall.az = sight.from.az + (Math.random() - 0.5) * 38;
    fall.el = 13 + Math.random() * 8;
    fall.way =
      ((right ? -1 : -179) + (right ? -1 : 1) * (12 + Math.random() * 24)) * (Math.PI / 180);
    fall.began = clock;
    fall.next = clock + 8 + Math.random() * 11;
  };

  const wake = () => {
    cancelAnimationFrame(frame);
    if (stopped) return;
    last = asked = performance.now();
    if (still && !gliding) {
      hangAll();
      draw();
    } else frame = requestAnimationFrame(tick);
  };

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    if (stopped) return;
    stopped = true;
    lost();
  });

  if (!anyway) weigh();
  draw();
  running = true;
  wake();
  void unpack(file('glow.webp'))
    .then((bitmap) => {
      gl.activeTexture(gl.TEXTURE0 + 8);
      screen = paint(bitmap, true);
      glows = true;
      if (still) draw();
    })
    .catch(() => {});

  return {
    look(next) {
      moved = performance.now();
      gliding = undefined;
      sight = next;
      if (still) draw();
    },
    glide(way) {
      gliding = way;
      if (still) wake();
    },
    glow(next) {
      glowing = next;
    },
    send(back = false) {
      beam = { began: clock, back };
    },
    touch(strength = 1) {
      const { from, to, part, pane } = sight;
      if (!pane) return;
      const per = scaleFor(size.width, size.tall, between(from.zoom, to.zoom, part));
      const az = between(from.az, to.az, part) + (pane.x + pane.width / 2 - size.width / 2) / per;
      const near = 8.5;
      rings.push({
        x: Math.sin((az * Math.PI) / 180) * near,
        y: Math.cos((az * Math.PI) / 180) * near,
        began: clock,
        strength,
      });
      while (rings.length > 3) rings.shift();
    },
    ready,
    fit(next) {
      const other = upright(next.width, next.height) !== isNarrow();
      size = next;
      moved = performance.now();
      if (other) {
        strip = stripNow();
        scale = sharpest();
        hangAll();
        for (const { land, sky } of hours.values())
          for (const one of [land, sky]) gl.deleteTexture(one);
        hours.clear();
        late = undefined;
        coming.clear();
        if (shape) gl.deleteTexture(shape);
        shape = shapeLoad = undefined;
      }
      if (still) draw();
    },
    rest(now) {
      still = now;
      wake();
    },
    end() {
      stopped = true;
      cancelAnimationFrame(frame);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
