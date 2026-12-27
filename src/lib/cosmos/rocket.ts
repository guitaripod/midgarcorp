import { FULL, program, SHARED } from './gl';

/// A rocket climbing out of the night into sunlight. Low down its trail is a thin rope of smoke; high up, where there
/// is no air left to hold it, the exhaust opens into a glowing bell with a bright edge, which is what people for
/// hundreds of kilometres around see an hour after sunset.
const plume = `#version 300 es
${SHARED}
out vec4 shown;
uniform vec2 uSize;
uniform vec2 uFrom, uBend, uTo;
uniform float uNow, uClock, uPower, uFade, uGrain, uBroad;

vec2 on(float t) { return mix(mix(uFrom, uBend, t), mix(uBend, uTo, t), t); }

float nearest(vec2 p) {
  vec2 a = uBend - uFrom, b = uFrom - 2.0 * uBend + uTo, c = a * 2.0, d = uFrom - p;
  float kk = 1.0 / max(dot(b, b), 1e-7);
  float kx = kk * dot(a, b), ky = kk * (2.0 * dot(a, a) + dot(d, b)) / 3.0, kz = kk * dot(d, a);
  float q = ky - kx * kx, q3 = q * q * q, r = kx * (2.0 * kx * kx - 3.0 * ky) + kz, h = r * r + 4.0 * q3;
  if (h >= 0.0) {
    h = sqrt(h);
    vec2 x = (vec2(h, -h) - r) / 2.0, uv = sign(x) * pow(abs(x), vec2(1.0 / 3.0));
    return uv.x + uv.y - kx;
  }
  float z = sqrt(-q), v = acos(clamp(r / (q * z * 2.0), -1.0, 1.0)) / 3.0, m = cos(v), n = sin(v) * 1.732050808;
  vec2 t = vec2(m + m, -n - m) * z - kx;
  vec2 one = on(clamp(t.x, 0.0, uNow)) - p, two = on(clamp(t.y, 0.0, uNow)) - p;
  return dot(one, one) < dot(two, two) ? t.x : t.y;
}

void main() {
  vec2 p = (gl_FragCoord.xy - uSize * 0.5) / uSize.y;
  vec3 sum = vec3(0.0);
  float raw = nearest(p), t = clamp(raw, 0.0, uNow), age = uNow - t;
  vec2 at = on(t), way = normalize(mix(uBend - uFrom, uTo - uBend, t)), off = p - at;
  float cold = smoothstep(0.10, 0.62, t), side = way.x * off.y - way.y * off.x;
  float sway = (drift(vec3(t * 13.0, 3.0, uClock * 0.05)) - 0.5) * (0.010 + 0.022 * cold) * smoothstep(0.02, 0.30, age);
  float wide = 0.0011 * uGrain + 0.0055 * smoothstep(0.0, 0.5, age) + cold * uBroad * (pow(age, 0.56) * 0.36);
  float k = length(vec2(side - sway, raw < 0.0 || raw > uNow ? length(off) : 0.0)) / wide;
  float round = side / wide;

  if (k < 3.4) {
    float flow = t * 21.0 + uClock * 0.35;
    float curl = billow(vec3(round * 1.3 + 4.0, flow * 0.7, 2.0 + uClock * 0.06), 6);
    float thread = billow(vec3(round * 7.0 + curl, (age * 5.0 - uClock * 0.25), 9.0), 5);
    float rope = exp(-k * k * 1.7) * (0.35 + 1.4 * curl);
    float shell = exp(-pow((k - 0.86 + 0.42 * (curl - 0.5)) / (0.17 + 0.14 * curl), 2.0));
    float inside = smoothstep(1.05, 0.2, k) * (0.10 + 0.55 * thread * thread);
    float bell = shell * (0.35 + 1.1 * thread) + inside;
    float dim = mix(exp(-age * 1.5), exp(-age * 3.3), cold);
    vec3 low = mix(vec3(1.0, 0.42, 0.16) * 0.42, vec3(1.0, 0.66, 0.50) * 0.75, smoothstep(0.06, 0.22, t));
    vec3 high = mix(vec3(0.50, 0.73, 1.0), vec3(0.86, 0.93, 1.0), smoothstep(0.9, 0.1, k));
    vec3 lit = mix(low, high, smoothstep(0.16, 0.50, t));
    sum += lit * mix(rope, bell * 0.92, cold) * dim * smoothstep(0.0, 0.010, age);
  }

  vec2 head = on(uNow), to = normalize(mix(uBend - uFrom, uTo - uBend, uNow)), q = p - head;
  float back = -dot(q, to), across = to.x * q.y - to.y * q.x, r = length(q);
  float pulse = 0.92 + 0.08 * sin(uClock * 41.0) * sin(uClock * 17.3);
  float jet = exp(-abs(across) / (0.0010 * uGrain + max(back, 0.0) * 0.045)) * smoothstep(-0.001, 0.003, back) * exp(-back * 15.0 / uBroad) * smoothstep(0.30, 0.10, back / uBroad);
  sum += vec3(1.0, 0.82, 0.56) * jet * 3.2 * uPower * pulse;
  sum += vec3(1.0, 0.93, 0.80) * (0.000016 / (r * r + 0.0000030)) * uPower * pulse;
  sum += vec3(0.62, 0.78, 1.0) * 0.0040 / (r + 0.014) * uPower * exp(-r * 7.0) * (0.3 + 0.7 * smoothstep(0.1, 0.5, uNow));
  shown = vec4(sum * uFade, 0.0);
}`;

export type Spot = [number, number];

export interface Rocket {
  /** Where it starts, bends over and leaves, in window heights from the middle. */
  from: Spot;
  bend: Spot;
  to: Spot;
  /** How much of the way it has flown. */
  now: number;
  /** How far its plume opens. */
  broad: number;
  power: number;
  fade: number;
  clock: number;
}

export async function rocket(gl: WebGL2RenderingContext, full: WebGLVertexArrayObject) {
  const made = await program(gl, FULL, plume);
  return (how: Rocket, size: [number, number], grain: number) => {
    if (how.fade < 0.003 || how.now <= 0.004) return;
    made.use();
    gl.uniform2f(made.at('uSize'), ...size);
    gl.uniform2f(made.at('uFrom'), ...how.from);
    gl.uniform2f(made.at('uBend'), ...how.bend);
    gl.uniform2f(made.at('uTo'), ...how.to);
    gl.uniform1f(made.at('uNow'), how.now);
    gl.uniform1f(made.at('uBroad'), how.broad);
    gl.uniform1f(made.at('uClock'), how.clock);
    gl.uniform1f(made.at('uPower'), how.power);
    gl.uniform1f(made.at('uFade'), how.fade);
    gl.uniform1f(made.at('uGrain'), grain);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(full);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  };
}
