import world from '@data/tailscode-stage.json';

/// The lake behind Tailscode's page, drawn live: one strip of land rendered at nine hours of a day
/// (`scripts/tailscode-stage/pack.py`), and everything that moves worked out here. The water mirrors
/// the shore on waves that lie flatter with distance, the stars turn, rain falls, mist drifts, and a
/// light crosses the lake when a sentence is sent.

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

export interface Stage {
  /** Shows the way from one view to the next, `part` of it gone. */
  show(from: View, to: View, part: number): void;
  /** What the phone shows, for its light on the water. */
  hold(pane: Pane | undefined, screen?: CanvasImageSource): void;
  /** Sends a light over the water, to the cabin or back from it. */
  send(back?: boolean): void;
  /** Throws a ring of waves from under the phone. */
  touch(strength?: number): void;
  /** Loads what a view needs before it is shown. */
  ready(view: View): Promise<void>;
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
const KEPT = 4;

const vertex = `#version 300 es
in vec2 at;
void main() { gl_Position = vec4(at, 0.0, 1.0); }`;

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

const picture = `#version 300 es
precision highp float;
precision highp int;
out vec4 shown;
uniform vec2 uSize;
uniform vec4 uEye;
uniform vec4 uStrip;
uniform float uTexels;
uniform float uTime;
uniform float uPart;
uniform sampler2D uLandA, uLandB, uSkyA, uSkyB, uShape, uShore, uWaves, uLampsA, uLampsB, uScreen;
uniform vec3 uDeep, uMist, uWarm;
uniform vec3 uSun;
uniform float uFog, uChop, uStars, uSpin, uAurora, uRain, uLamp;
uniform vec4 uHigh, uFalls;
uniform float uLit[5];
uniform vec4 uPane;
uniform float uShine;
uniform vec3 uShade;
uniform vec4 uRings[3];
uniform vec3 uBeam;
uniform float uWay;
uniform int uTaps;

const float RAD = 0.01745329252;
const float EYE = ${EYE.toFixed(2)};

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
  f = f * f * (3.0 - 2.0 * f);
  float a = dice(vec3(i, 1.0)).x, b = dice(vec3(i + vec2(1.0, 0.0), 1.0)).x;
  float c = dice(vec3(i + vec2(0.0, 1.0), 1.0)).x, d = dice(vec3(i + vec2(1.0, 1.0), 1.0)).x;
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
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

vec3 starsAt(float az, float el, float grain, bool deep) {
  float a = az * RAD, e = el * RAD;
  vec3 d = vec3(sin(a) * cos(e), sin(e), cos(a) * cos(e));
  vec3 pole = normalize(vec3(-0.34, 0.84, 0.42));
  float c = cos(uSpin), s = sin(uSpin);
  d = d * c + cross(pole, d) * s + pole * dot(pole, d) * (1.0 - c);
  vec3 sum = deep ? galaxyAt(d, el) + fallAt(az, el, grain) : vec3(0.0);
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

vec3 above(float az, float el, float lod, float grain, bool deep) {
  vec2 s = vec2((az - uStrip.x) / (uStrip.y - uStrip.x), (uStrip.z - el) / (uStrip.z - uStrip.w));
  vec2 k = vec2((az - (${LEFT.toFixed(1)})) / ${(RIGHT - LEFT).toFixed(1)}, (${SKY[1].toFixed(1)} - el) / ${(SKY[1] - SKY[0]).toFixed(1)});
  float cover = el > uStrip.z ? 0.0 : textureLod(uShape, s, lod).r;
  vec3 c = vec3(0.0);
  if (cover < 0.996) {
    vec2 left = mix(uHigh.xz, uHigh.yw, smoothstep(2.0, 24.0, el));
    vec3 sky = textureLod(uSkyA, k, 0.0).rgb * left.x;
    if (uPart > 0.0) sky = mixed(sky, textureLod(uSkyB, k, 0.0).rgb * left.y, uPart);
    if (uStars > 0.003) sky += starsAt(az, el, grain, deep) * uStars;
    if (uAurora > 0.003) sky += auroraAt(az, el) * uAurora;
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
  float lod = log2(max(uTexels * grain, 0.001)) + log2(1.0 + smear * 1.6);
  vec3 c = vec3(0.0);
  float grit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < uTaps; i++) {
    float t = (float(i) + grit) / float(uTaps) * 2.0 - 1.0;
    float at = shore + abs(e + t * smear * 1.5 - shore);
    c += above(x, at, max(lod, 0.0), grain * (1.0 + smear * 2.0), false) + lightAt(x, -at - 0.55, grain) * 0.8;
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
      glass = textureLod(uScreen, vec2(q.x * 0.5 + 0.5, 1.0 - clamp(q.y, 0.0, 1.0)), 2.0).rgb * edge * gone * 0.75;
    }
    float pool = exp(-q.x * q.x * 0.32) * exp(-abs(q.y - 0.02) * 2.6);
    c += (glass + uShade * pool * (0.20 + 1.6 * max(up, 0.0) / max(uChop, 0.01) * 0.12)) * uShine;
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
  if (edge < 1.0) {
    c = above(az, el, lod, grain, true);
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

/// Lets the page do its own work between two long pieces of this one.
const breath = () => new Promise<void>((go) => setTimeout(go, 6));

/// Compiles a program and hands back what sets its inputs. A browser that can say when a program is ready is
/// asked, instead of being held up until it is.
async function program(gl: WebGL2RenderingContext, fragment: string) {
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
  const places = new Map<string, WebGLUniformLocation | null>();
  const place = (name: string) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(made, name));
    return places.get(name) as WebGLUniformLocation | null;
  };
  return { made, place };
}

/// Fetches a picture and unpacks it away from the page's own thread.
async function fetched(url: string): Promise<ImageBitmap> {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${answer.status} for ${url}`);
  return createImageBitmap(await answer.blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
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

/// Starts the lake in `canvas`. `file` turns a name into the address of its picture and `tall`
/// says how high a page is, which on a phone is less than the canvas behind it. It throws where the browser
/// cannot draw it, and the page keeps its still pictures then.
export async function startStage(
  canvas: HTMLCanvasElement,
  file: (name: string) => string,
  first: View,
  tall: () => number = () => canvas.clientHeight
): Promise<Stage> {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: !canvas.dataset.anyway,
  });
  if (!gl) throw new Error('no WebGL 2');

  const narrow = upright(innerWidth, innerHeight);
  const sharp = Math.min(devicePixelRatio || 1, narrow ? 2 : 1.6);
  const strip = stripFor(scaleFor(innerWidth, innerHeight, 1.1) * sharp, narrow);
  const { left, right, wide } = world.strips[strip];
  let scale = sharp;

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const stretch = gl.getExtension('EXT_texture_filter_anisotropic');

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

  const [ripples, { made, place }] = await Promise.all([program(gl, swell), program(gl, picture)]);
  const waves = texture(true, true);
  {
    const side = 512;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, side, side, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, waves, 0);
    gl.useProgram(ripples.made);
    gl.uniform1f(ripples.place('uSide'), side);
    gl.viewport(0, 0, side, side);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(frame);
    gl.deleteProgram(ripples.made);
    gl.bindTexture(gl.TEXTURE_2D, waves);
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

  const screen = texture(true);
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
  gl.generateMipmap(gl.TEXTURE_2D);
  const small = document.createElement('canvas');
  small.width = 64;
  small.height = 128;
  const sketch = small.getContext('2d', { willReadFrequently: true });

  const shapeLoad = fetched(file(`shape-${strip}.webp`)).then((bitmap) => {
    const cut = texture(true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, bitmap);
    gl.generateMipmap(gl.TEXTURE_2D);
    bitmap.close();
    return cut;
  });

  /// The hours that are unpacked, the one used longest ago first.
  const hours = new Map<HourName, { land: WebGLTexture; sky: WebGLTexture }>();
  const coming = new Map<HourName, Promise<void>>();
  /// The neighbours' cabins with their lamps on, at the hours that have them.
  const lamps = new Map<HourName, WebGLTexture>();
  const lampsComing = new Map<HourName, Promise<void>>();

  const bring = (hour: HourName) => {
    const known = hours.get(hour);
    if (known) {
      hours.delete(hour);
      hours.set(hour, known);
      return Promise.resolve();
    }
    let load = coming.get(hour);
    if (!load) {
      load = Promise.all([
        fetched(file(`${hour}-${strip}.avif`)),
        fetched(file(`${hour}-sky.avif`)),
      ])
        .then(([land, sky]) => {
          hours.set(hour, { land: paint(land, true), sky: paint(sky, false) });
          for (const [name, { land: a, sky: b }] of hours) {
            if (hours.size <= KEPT || name === now.from.hour || name === now.to.hour) continue;
            gl.deleteTexture(a);
            gl.deleteTexture(b);
            hours.delete(name);
          }
        })
        .finally(() => coming.delete(hour));
      coming.set(hour, load);
    }
    return load;
  };

  const light = (hour: HourName) => {
    const load =
      lampsComing.get(hour) ??
      fetched(file(`${hour}-lit.avif`)).then((bitmap) => void lamps.set(hour, paint(bitmap, true)));
    lampsComing.set(hour, load);
    return load;
  };

  const ready = async (view: View) => {
    await Promise.all([bring(view.hour), view.lit === undefined ? undefined : light(view.hour)]);
  };

  const now = { from: first, to: first, part: 0 };
  let pane: Pane | undefined;
  let source: CanvasImageSource | undefined;
  let shade = [0, 0, 0];
  let beam: { began: number; back: boolean } | undefined;
  const rings: { x: number; y: number; began: number; strength: number }[] = [];

  const [shape] = await Promise.all([shapeLoad, ready(first)]);

  gl.useProgram(made);
  [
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
  ].forEach((name, unit) => gl.uniform1i(place(name), unit));
  gl.uniform4f(place('uStrip'), left, right, CEILING, FLOOR);
  gl.uniform1f(place('uTexels'), wide / (right - left));
  const bind = (unit: number, image: WebGLTexture) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, image);
  };
  bind(4, shape);
  bind(5, shoreline);
  bind(6, waves);
  bind(8, screen);

  let stopped = false;
  let still = false;
  let frame = 0;
  let clock = Number(canvas.dataset.clock ?? 0) || 40;
  let last = 0;
  let drew = 0;
  let slow = 0;
  let quick = 0;
  let moved = 0;

  /// Reads the phone's screen in small, for its colours on the water.
  const look = () => {
    if (!sketch || !source || !pane) return;
    try {
      sketch.drawImage(source, 0, 0, small.width, small.height);
      const { data } = sketch.getImageData(0, 0, small.width, small.height);
      const sum = [0, 0, 0];
      for (let i = 0; i < data.length; i += 64)
        for (let c = 0; c < 3; c++) sum[c] += linear(data[i + c] / 255);
      shade = sum.map((c) => c / (data.length / 64));
      bind(8, screen);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, small);
      gl.generateMipmap(gl.TEXTURE_2D);
    } catch {
      source = undefined;
    }
  };

  const fall = { az: 0, el: 0, way: 0, began: -9, next: clock + 3.5 };

  const draw = () => {
    const width = Math.round(canvas.clientWidth * scale);
    const height = Math.round(canvas.clientHeight * scale);
    if (!width || !height) return;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const { from, to } = now;
    const a = hours.get(from.hour) ?? hours.get(to.hour);
    if (!a) return;
    const b = hours.get(to.hour);
    const k = eased(now.part);
    const part = b && b !== a ? k : 0;
    const A = world.hours[from.hour] as Hour;
    const B = world.hours[to.hour] as Hour;
    const at = (
      name: 'az' | 'zoom' | 'rise' | 'stars' | 'aurora' | 'rain' | 'lamp' | 'spin',
      otherwise = 0
    ) => between(from[name] ?? otherwise, to[name] ?? otherwise, k);
    const tint = (x: number[] = [0, 0, 0], y: number[] = [0, 0, 0]) =>
      x.map((c, i) => linear(between(c, y[i], k)));

    gl.viewport(0, 0, width, height);
    const per = scaleFor(canvas.clientWidth, tall(), at('zoom', 1)) * scale;
    const half = width / 2 / per;
    const az = Math.min(Math.max(at('az'), left + half), right - half);
    gl.uniform2f(place('uSize'), width, height);
    gl.uniform4f(place('uEye'), az, 1 / per, at('rise', 0.62) * tall() * scale, 0);
    gl.uniform1f(place('uTime'), clock);
    gl.uniform1f(place('uPart'), part);
    gl.uniform3fv(place('uDeep'), tint(A.deep, B.deep));
    gl.uniform3fv(place('uMist'), tint(A.mist, B.mist));
    gl.uniform3fv(place('uWarm'), tint(A.warm ?? B.warm, B.warm ?? A.warm));
    const sunA = A.sun ?? (B.sun ? [B.sun[0], B.sun[1] - 5, 0] : [0, 0, 0]);
    const sunB = B.sun ?? (A.sun ? [A.sun[0], A.sun[1] - 5, 0] : [0, 0, 0]);
    gl.uniform3f(
      place('uSun'),
      between(sunA[0], sunB[0], k),
      between(sunA[1], sunB[1], k),
      between(sunA[2], sunB[2], k)
    );
    gl.uniform1f(place('uFog'), between(from.fog ?? A.fog, to.fog ?? B.fog, k));
    gl.uniform1f(place('uChop'), between(A.chop, B.chop, k));
    const [lowA, highA] = A.high ?? [1, 1];
    const [lowB, highB] = B.high ?? [1, 1];
    gl.uniform4f(place('uHigh'), lowA, highA, lowB, highB);
    gl.uniform4f(place('uFalls'), fall.az, fall.el, fall.way, (clock - fall.began) / FALL);
    gl.uniform1f(place('uStars'), at('stars'));
    gl.uniform1f(place('uSpin'), at('spin') + clock * 0.0006);
    gl.uniform1f(place('uAurora'), at('aurora'));
    gl.uniform1f(place('uRain'), at('rain'));

    const since = beam ? (clock - beam.began) / BEAM : 2;
    const gone = Math.min(Math.max(since, 0), 1.2);
    const answered = beam && !beam.back ? Math.exp(-((since - 1.12) ** 2) / 0.05) : 0;
    const flicker = 1 + 0.05 * Math.sin(clock * 5.3) * Math.sin(clock * 3.1);
    gl.uniform1f(place('uLamp'), (at('lamp') * 0.4 + answered * 0.9) * flicker);
    const count = between(from.lit ?? 0, to.lit ?? 0, k);
    const order = [2, 3, 1, 4, 0];
    const lit = new Float32Array(5);
    const lampsA = lamps.get(from.hour) ?? lamps.get(to.hour);
    const lampsB = lamps.get(to.hour) ?? lampsA;
    order.forEach(
      (house, i) => (lit[house] = lampsA ? eased(Math.min(Math.max(count - i, 0), 1)) : 0)
    );
    gl.uniform1fv(place('uLit'), lit);

    let under = 0;
    if (pane) {
      const x = (pane.x + pane.width / 2) * scale;
      const y = (pane.y + pane.height) * scale;
      under = az + (x - width / 2) / per;
      gl.uniform4f(place('uPane'), x, y, (pane.width / 2) * scale, pane.height * scale);
      gl.uniform3fv(place('uShade'), shade);
    }
    gl.uniform1f(place('uShine'), pane?.shine ?? 0);
    const way = beam?.back ? 1 - gone : gone;
    gl.uniform1f(place('uWay'), beam?.back ? -1 : 1);
    gl.uniform3f(
      place('uBeam'),
      way,
      under,
      beam && gone < 1.2 ? Math.min(1, gone * 8) * Math.min(1, (1.2 - gone) * 5) : 0
    );
    const flat = new Float32Array(12);
    rings.slice(-3).forEach(({ x, y, began, strength }, i) => {
      const age = clock - began;
      flat.set([x, y, age, strength * Math.exp(-age * 0.55)], i * 4);
    });
    gl.uniform4fv(place('uRings'), flat);
    gl.uniform1i(place('uTaps'), narrow || slow > 30 ? 2 : 3);

    bind(0, a.land);
    bind(1, (part ? b : a)?.land as WebGLTexture);
    bind(2, a.sky);
    bind(3, (part ? b : a)?.sky as WebGLTexture);
    bind(7, lampsA ?? a.sky);
    bind(9, lampsB ?? a.sky);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  /// Draws at the screen's own rate while the page turns and at half of it while only the water moves, and
  /// softens the picture where the graphics chip cannot keep up.
  const tick = (time: number) => {
    if (stopped || still) return;
    frame = requestAnimationFrame(tick);
    const step = time - last;
    const calm = time - moved > 400 && !beam && !rings.some(({ began }) => clock - began < 4);
    if (calm && time - drew < 30) return;
    last = time;
    drew = time;
    clock += Math.min(step, 80) / 1000;
    wish();
    if (beam && (clock - beam.began) / BEAM > 1.3) beam = undefined;
    if (!calm && step > 0 && step < 200) {
      if (step > 26) slow++;
      else quick++;
      if (slow > 24 && slow > quick * 0.6 && scale > 0.7) {
        scale *= 0.8;
        slow = quick = 0;
      }
    }
    if (source && time - looked > 90) {
      looked = time;
      look();
    }
    draw();
  };
  let looked = 0;

  /// Lets a star fall somewhere over the mountains every so often, never two alike.
  const wish = () => {
    if (clock < fall.next) return;
    const right = Math.random() < 0.5;
    fall.az = now.from.az + (Math.random() - 0.5) * 38;
    fall.el = 13 + Math.random() * 8;
    fall.way =
      ((right ? -1 : -179) + (right ? -1 : 1) * (12 + Math.random() * 24)) * (Math.PI / 180);
    fall.began = clock;
    fall.next = clock + 8 + Math.random() * 11;
  };

  const wake = () => {
    cancelAnimationFrame(frame);
    if (stopped) return;
    last = performance.now();
    if (still || document.hidden) draw();
    else frame = requestAnimationFrame(tick);
  };
  const shut = () => (document.hidden ? cancelAnimationFrame(frame) : wake());
  const resized = () => {
    moved = performance.now();
    if (still) draw();
  };
  document.addEventListener('visibilitychange', shut);
  addEventListener('resize', resized);
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    stopped = true;
    canvas.dispatchEvent(new CustomEvent('stage-lost'));
  });

  draw();
  wake();

  return {
    show(from, to, part) {
      now.from = from;
      now.to = to;
      now.part = part;
      moved = performance.now();
      if (still) draw();
    },
    hold(next, shown) {
      pane = next;
      source = shown;
      moved = performance.now();
    },
    send(back = false) {
      beam = { began: clock, back };
    },
    touch(strength = 1) {
      if (!pane) return;
      const per = scaleFor(
        canvas.clientWidth,
        tall(),
        between(now.from.zoom, now.to.zoom, now.part)
      );
      const az =
        between(now.from.az, now.to.az, now.part) +
        (pane.x + pane.width / 2 - canvas.clientWidth / 2) / per;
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
    rest(now) {
      still = now;
      wake();
    },
    end() {
      stopped = true;
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', shut);
      removeEventListener('resize', resized);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
