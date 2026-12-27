import { bind, FULL, program, SHARED } from './gl';

/// Saturn with its rings, which throw their shadow on it and lie in its own. How far the rings open toward us is the
/// year's doing: they close to a line and open again twice in every thirty years.
const ringed = `#version 300 es
${SHARED}
out vec4 shown;
uniform vec2 uSize, uAt;
uniform float uRound, uOpen, uLean, uSpin, uFade, uClock;
uniform vec3 uSun;
uniform sampler2D uSkin;

float grain(float r, float many, float seed) { return drift(vec3(r * many, seed, 0.5)); }
vec2 rings(float r) {
  if (r < 1.11 || r > 2.34) return vec2(0.0);
  float d = 0.0, tone = 0.8;
  if (r < 1.239) { d = 0.045 * smoothstep(1.11, 1.20, r); tone = 0.45; }
  else if (r < 1.526) { d = mix(0.10, 0.30, smoothstep(1.24, 1.52, r)) * (0.65 + 0.7 * grain(r, 90.0, 1.0)); tone = 0.50; }
  else if (r < 1.950) { d = (0.80 + 0.32 * grain(r, 140.0, 2.0)) * mix(0.80, 1.0, smoothstep(1.53, 1.66, r)); tone = 0.84 + 0.26 * grain(r, 64.0, 5.0) - 0.08; }
  else if (r < 2.025) { d = 0.045 + 0.09 * smoothstep(0.55, 0.9, grain(r, 160.0, 3.0)); tone = 0.5; }
  else if (r < 2.269) { d = 0.56 + 0.16 * grain(r, 110.0, 4.0); tone = 0.72 + 0.10 * grain(r, 40.0, 6.0); d *= 1.0 - 0.96 * smoothstep(0.0042, 0.0018, abs(r - 2.214)); }
  else { d = 0.10 * exp(-pow((r - 2.326) / 0.0035, 2.0)); tone = 0.8; }
  d *= smoothstep(1.526, 1.532, r) * step(1.526, r) + step(r, 1.526);
  d *= r > 1.94 && r < 1.96 ? smoothstep(0.0, 0.006, abs(r - 1.950)) * 0.5 + 0.5 : 1.0;
  return vec2(clamp(d, 0.0, 1.0), tone);
}

void main() {
  vec2 p = ((gl_FragCoord.xy - uSize * 0.5) / uSize.y - uAt) / uRound;
  float cl = cos(uLean), sl = sin(uLean);
  p = vec2(cl * p.x + sl * p.y, cl * p.y - sl * p.x);
  if (abs(p.x) > 2.4 || abs(p.y) > 1.6) discard;
  float so = sin(uOpen), co = cos(uOpen), px = 1.0 / (uSize.y * uRound);
  vec3 sun = normalize(uSun);
  const float FLAT = 0.902;

  vec3 o = vec3(p.x, p.y * co, p.y * so * -1.0), d = vec3(0.0, so, co) * -1.0;
  o = vec3(p.x, p.y * co, -p.y * so);
  vec3 toEye = vec3(0.0, so, co);
  d = -toEye;
  o += toEye * 6.0;

  vec3 c = vec3(0.0);
  float a = 0.0;

  vec3 sc = vec3(1.0, 1.0 / FLAT, 1.0), oo = o * sc, dd = d * sc;
  float A = dot(dd, dd), B = dot(oo, dd), C = dot(oo, oo) - 1.0, D = B * B - A * C;
  float tBall = 1e6;
  float edge = clamp((1.0 - (C - B * B / A)) , -1.0, 1.0);
  if (D > 0.0) {
    tBall = (-B - sqrt(D)) / A;
    vec3 q = o + d * tBall, n = normalize(q * sc * sc);
    float lat = asin(clamp(q.y / FLAT, -1.0, 1.0)), lon = atan(q.x, q.z) + uSpin;
    vec3 skin = textureLod(uSkin, vec2(fract(lon / (2.0 * PI)), 0.5 - lat / PI), 0.0).rgb;
    skin = mix(vec3(dot(skin, vec3(0.333))), skin, 1.12) * vec3(1.03, 0.98, 0.88);
    float day = dot(n, sun);
    float lit = smoothstep(-0.06, 0.30, day) * max(day, 0.0) * 0.86 + max(day, 0.0) * 0.20;
    float limb = pow(max(dot(n, toEye), 0.0), 0.38);
    float t = -q.y / sun.y;
    float shade = 1.0;
    if (t > 0.0) {
      vec3 h = q + sun * t;
      shade = 1.0 - 0.92 * rings(length(h.xz)).x;
    }
    float glow = max(dot(n, vec3(0.0, sign(uOpen), 0.0)), 0.0) * 0.012;
    c = skin * (lit * shade * limb * 2.1 + glow) + vec3(0.004, 0.005, 0.008);
    a = smoothstep(0.0, px * 5.0, 1.0 - sqrt(max(C - B * B / A + 1.0, 0.0)));
    c *= a;
  }

  float tr = -o.y / d.y;
  vec3 h = o + d * tr;
  float r = length(h.xz);
  if (r > 1.08 && r < 2.36 && abs(d.y) > 0.002) {
    vec2 ring = rings(r);
    float blur = clamp(px / abs(d.y) * 22.0, 0.0, 1.0);
    ring.x = mix(ring.x, (ring.x + rings(r + 0.012).x + rings(r - 0.012).x) / 3.0, blur);
    float b = dot(h, sun), dist = length(h - sun * b);
    float dark = b < 0.0 ? smoothstep(0.93, 0.965, dist) : 1.0;
    bool front = sign(sun.y) == sign(toEye.y);
    float toward = pow(max(dot(normalize(h), vec3(sun.x, 0.0, sun.z)), 0.0), 2.0);
    float bright = (front ? 1.0 : 0.26) * (1.18 + 0.12 * toward);
    vec3 dust = mix(vec3(0.62, 0.52, 0.41), vec3(0.94, 0.85, 0.71), ring.y) * ring.y;
    vec3 rc = dust * bright * dark * 1.36 + dust * 0.010;
    float ra = ring.x;
    if (tr < tBall) { c = mix(c, rc, ra); a = a + ra * (1.0 - a); }
    else { c += rc * ra * (1.0 - a); a = a + ra * (1.0 - a); }
  }
  shown = vec4(c, a) * uFade;
}`;

export interface Saturn {
  at: [number, number];
  /** Half the width of the planet itself, in window heights. */
  round: number;
  /** How far the rings open, and how the whole leans, in radians. */
  open: number;
  lean: number;
  spin: number;
  sun: [number, number, number];
  fade: number;
  clock: number;
}

/// How far Saturn's rings stood open in a year, in degrees: north side toward us when above nought.
export function opened(year: number): number {
  const long = ((year - 2025.23) / 29.457) * 2 * Math.PI;
  return -26.7 * Math.sin(long + 0.056 * 2 * Math.sin(long - 1.6) + 0.09);
}

/// Where the Sun stands for the rings: nearly behind whoever looks from the Earth, so it always lights the side of them
/// that is turned to us, and Saturn's shadow lies close behind Saturn.
export function sunlit(open: number, aside = 0.34): [number, number, number] {
  const flat = Math.cos(open);
  return [-Math.sin(aside) * flat, Math.sin(open), Math.cos(aside) * flat];
}

export async function saturn(gl: WebGL2RenderingContext, full: WebGLVertexArrayObject) {
  const made = await program(gl, FULL, ringed);
  return (how: Saturn, skin: WebGLTexture, size: [number, number]) => {
    if (how.fade < 0.003) return;
    made.use();
    gl.uniform2f(made.at('uSize'), ...size);
    gl.uniform2f(made.at('uAt'), ...how.at);
    gl.uniform1f(made.at('uRound'), how.round);
    gl.uniform1f(made.at('uOpen'), Math.abs(how.open) < 0.004 ? 0.004 : how.open);
    gl.uniform1f(made.at('uLean'), how.lean);
    gl.uniform1f(made.at('uSpin'), how.spin);
    gl.uniform1f(made.at('uFade'), how.fade);
    gl.uniform1f(made.at('uClock'), how.clock);
    gl.uniform3f(made.at('uSun'), ...how.sun);
    bind(gl, 0, skin);
    gl.uniform1i(made.at('uSkin'), 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(full);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  };
}
