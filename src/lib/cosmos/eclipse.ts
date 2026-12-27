import { bind, FULL, program, SHARED } from './gl';

/// The Sun with the Moon on its way in front of it. While any of the Sun is left the eye sees nothing but its light;
/// when the last bead goes out, the corona stands around a black Moon.
const covered = `#version 300 es
${SHARED}
out vec4 shown;
uniform vec2 uSize;
uniform vec2 uSunAt, uMoonAt;
uniform float uSunR, uMoonR, uLeft, uClock, uFade, uGrain, uAsh;
uniform sampler2D uMoon;

float rough(float turn) {
  vec2 at = vec2(cos(turn), sin(turn));
  return (drift(vec3(at * 19.0, 3.0)) - 0.5) * 0.0050 + (drift(vec3(at * 47.0, 8.0)) - 0.5) * 0.0030;
}

float ray(float turn, float at, float wide, float r) {
  float d = abs(mod(turn - at + PI, 2.0 * PI) - PI);
  return exp(-pow(d / (wide * pow(r, -0.62)), 1.6));
}

void main() {
  vec2 p = (gl_FragCoord.xy - uSize * 0.5) / uSize.y;
  vec2 s = (p - uSunAt) / uSunR, m = (p - uMoonAt) / uMoonR;
  float r = length(s), k = length(m), px = 1.0 / uSize.y;
  float turn = atan(s.y, s.x), face = atan(m.y, m.x);
  float edge = 1.0 + rough(face);
  float moon = smoothstep(px, -px, (k - edge) * uMoonR);
  vec3 c = vec3(0.0);
  float dark = pow(1.0 - uLeft, 5.0);

  if (r > 0.93 && r < 9.0) {
    float bend = turn + 0.16 * sin(turn * 3.0 + 1.2) * (r - 1.0) * 0.42;
    float fine = 0.0, size = 0.55, many = 7.0;
    for (int i = 0; i < 5; i++) {
      vec2 at = vec2(cos(bend), sin(bend)) * many;
      fine += drift(vec3(at + 30.0, log(r) * (1.4 + float(i) * 0.7) + 2.0 - uClock * 0.004)) * size;
      many *= 2.15; size *= 0.62;
    }
    fine = smoothstep(0.34, 1.02, fine);
    float streams = ray(bend, 0.30, 0.52, r) + 0.86 * ray(bend, 2.86, 0.46, r) + 0.62 * ray(bend, -0.52, 0.30, r) + 0.70 * ray(bend, 3.62, 0.34, r) + 0.36 * ray(bend, 1.55, 0.24, r) + 0.44 * ray(bend, 4.40, 0.26, r);
    float inner = pow(r, -8.5) * 1.55;
    float outer = pow(r, -2.9) * (0.06 + 0.95 * streams);
    float light = inner * (0.78 + 0.44 * fine) + outer * (0.34 + 0.92 * fine);
    vec3 pearl = mix(vec3(1.0, 0.97, 0.94), vec3(0.72, 0.84, 1.0), smoothstep(1.0, 3.4, r));
    c += pearl * light * 0.90 * dark * smoothstep(9.0, 4.5, r);
    float loops = drift(vec3(cos(turn) * 7.0 + 5.0, sin(turn) * 7.0, 4.0)) * smoothstep(0.60, 0.86, drift(vec3(cos(turn) * 3.2 + 8.0, sin(turn) * 3.2, 6.0)));
    float high = 0.052 + 0.115 * loops;
    float flame = smoothstep(high, high * 0.45, r - 1.0) * smoothstep(-0.03, 0.0, r - 1.0);
    float curls = 0.5 + 0.9 * billow(vec3(s * 46.0, uClock * 0.05), 4);
    c = mix(c, vec3(1.0, 0.17, 0.24) * curls * 2.1, flame * dark * 0.86);
  }
  c += vec3(0.020, 0.034, 0.068) * exp(-r * 0.50) * dark;

  if (r < 1.0) c += vec3(1.0, 0.93, 0.80) * (30.0 + 20.0 * sqrt(max(1.0 - r * r, 0.0))) * smoothstep(0.0, px * 2.0, (1.0 - r) * uSunR);
  float left = uLeft > 0.0 ? 1.0 : 0.0;
  c *= 1.0 - moon;
  vec2 away = uSunAt - uMoonAt;
  vec2 bead = uSunAt + (length(away) > 1e-5 ? normalize(away) : vec2(0.7, 0.7)) * uSunR * 0.995;
  float glare = max(pow(uLeft, 0.42), 0.34 * smoothstep(0.0, 0.0008, uLeft));
  vec2 g = p - bead;
  float d = length(g);
  float spikes = pow(abs(cos(atan(g.y, g.x) * 3.0 + 0.5)), 60.0) * 0.5 + pow(abs(cos(atan(g.y, g.x) * 2.0 + 1.1)), 90.0) * 0.4;
  c += left * vec3(1.0, 0.95, 0.86) * glare * (0.00042 / (d * d + 0.00004) + 0.020 / (d + 0.03) * exp(-d * 2.4) + spikes * 0.013 / (d + 0.02) * exp(-d * 5.0));

  float solid = moon;
  if (k < 1.0) {
    vec3 grey = textureLod(uMoon, vec2(m.x, -m.y) * 0.5 + 0.5, 0.0).rgb;
    c += grey * vec3(0.55, 0.72, 1.0) * uAsh * moon * (1.0 - 0.55 * smoothstep(0.55, 1.0, k));
  }
  float behind = max(solid, r < 1.0 ? 1.0 : 0.0);
  shown = vec4(c * uFade, behind * uFade);
}`;

export interface Eclipse {
  sun: [number, number];
  /** Half the width of the Sun, in window heights. */
  round: number;
  /** Where the Moon stands from the Sun's middle, in halves of the Sun's width. */
  moon: [number, number];
  fade: number;
  clock: number;
  /** How much of the Earth's own light falls on the Moon's dark face. */
  ash?: number;
}

const RATIO = 1.045;

/// How much of the Sun the Moon leaves uncovered.
export function uncovered([x, y]: [number, number]): number {
  const d = Math.hypot(x, y);
  if (d >= 1 + RATIO) return 1;
  if (d <= RATIO - 1) return 0;
  const a = Math.acos((d * d + 1 - RATIO * RATIO) / (2 * d));
  const b = Math.acos((d * d + RATIO * RATIO - 1) / (2 * d * RATIO));
  const both = a - (Math.sin(2 * a) / 2) + RATIO * RATIO * (b - Math.sin(2 * b) / 2);
  return 1 - both / Math.PI;
}

export async function eclipse(gl: WebGL2RenderingContext, full: WebGLVertexArrayObject) {
  const made = await program(gl, FULL, covered);
  return (how: Eclipse, moon: WebGLTexture, size: [number, number], grain: number) => {
    if (how.fade < 0.003) return;
    made.use();
    gl.uniform2f(made.at('uSize'), ...size);
    gl.uniform2f(made.at('uSunAt'), ...how.sun);
    gl.uniform2f(
      made.at('uMoonAt'),
      how.sun[0] + how.moon[0] * how.round,
      how.sun[1] + how.moon[1] * how.round
    );
    gl.uniform1f(made.at('uSunR'), how.round);
    gl.uniform1f(made.at('uMoonR'), how.round * RATIO);
    gl.uniform1f(made.at('uLeft'), uncovered(how.moon));
    gl.uniform1f(made.at('uClock'), how.clock);
    gl.uniform1f(made.at('uFade'), how.fade);
    gl.uniform1f(made.at('uGrain'), grain);
    gl.uniform1f(made.at('uAsh'), how.ash ?? 0.03);
    bind(gl, 0, moon);
    gl.uniform1i(made.at('uMoon'), 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(full);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  };
}
