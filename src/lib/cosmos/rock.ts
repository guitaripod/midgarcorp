import { program, SHARED } from './gl';

/// An asteroid: a lump of rock with craters, worked out from a ball and turning as it goes by. Smaller stones drift
/// around it.
const CRATERS = 30;

const formed = `#version 300 es
${SHARED}
layout(location = 0) in vec3 ball;
uniform vec2 uSize, uAt;
uniform float uRound, uSeed;
uniform mat3 uTurn;
uniform vec4 uCrater[${CRATERS}];
uniform float uReach[${CRATERS}];
out vec3 seat;
out vec3 facing;
out float hollow;

float high(vec3 n) {
  float h = (billow(n * 1.25 + uSeed, 3) - 0.44) * 0.62;
  h += (billow(n * 4.2 + uSeed * 2.0, 4) - 0.47) * 0.15;
  for (int i = 0; i < ${CRATERS}; i++) {
    float by = dot(n, uCrater[i].xyz);
    if (by < uReach[i]) continue;
    float d = acos(min(by, 1.0)) / uCrater[i].w;
    float bowl = d < 1.0 ? (d * d - 1.0) * 0.34 : 0.0;
    float rim = exp(-pow((d - 1.0) / 0.20, 2.0)) * 0.105;
    h += (bowl + rim) * uCrater[i].w;
  }
  return h;
}
vec3 out3(vec3 n) { return n * vec3(1.0, 0.70, 0.62) * (1.0 + high(n)); }

void main() {
  vec3 n = normalize(ball);
  vec3 a = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0, 1, 0)) : cross(n, vec3(1, 0, 0))), b = cross(n, a);
  float e = 0.011;
  vec3 p = out3(n), pa = out3(normalize(n + a * e)), pb = out3(normalize(n + b * e));
  vec3 normal = normalize(cross(pa - p, pb - p));
  if (dot(normal, n) < 0.0) normal = -normal;
  seat = p;
  facing = normal;
  hollow = high(n);
  vec3 q = uTurn * p;
  float near = 3.4 / (3.4 - q.z);
  gl_Position = vec4((uAt + q.xy * uRound * near) * 2.0 * vec2(uSize.y / uSize.x, 1.0), -q.z * 0.35, 1.0);
}`;

const stone = `#version 300 es
${SHARED}
in vec3 seat;
in vec3 facing;
in float hollow;
uniform mat3 uTurn;
uniform vec3 uSun, uBlue;
uniform float uFine, uFade, uSeed;
out vec4 shown;
float grit(vec3 p) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < 6; i++) {
    if (float(i) > uFine) break;
    float n = drift(p);
    sum += (1.0 - abs(n * 2.0 - 1.0)) * size;
    p = p * 2.13 + 7.7; size *= 0.56;
  }
  return sum;
}
void main() {
  vec3 n = normalize(facing), p = seat * 9.0 + uSeed;
  float e = 0.035, g = grit(p);
  vec3 slope = vec3(grit(p + vec3(e, 0, 0)), grit(p + vec3(0, e, 0)), grit(p + vec3(0, 0, e))) - g;
  slope -= n * dot(slope, n);
  n = normalize(n - slope * 1.55 * min(uFine / 3.0, 1.0));
  vec3 w = normalize(uTurn * n), flat3 = normalize(uTurn * normalize(facing));
  float day = max(dot(w, uSun), 0.0) * smoothstep(-0.10, 0.22, dot(flat3, uSun));
  float tone = 0.62 + 0.62 * billow(seat * 3.4 + uSeed * 3.0, 4) + 0.20 * (g - 0.5);
  float pit = smoothstep(-0.26, 0.10, hollow);
  vec3 skin = mix(vec3(0.086, 0.073, 0.064), vec3(0.210, 0.172, 0.138), pit) * tone;
  float edge = pow(1.0 - max(w.z, 0.0), 3.0);
  vec3 c = skin * day * vec3(1.0, 0.94, 0.86) * 4.1 * (0.50 + 0.50 * pit);
  c += skin * (0.5 + 0.5 * dot(w, uBlue)) * vec3(0.10, 0.17, 0.30) * 0.30;
  c += vec3(0.12, 0.17, 0.28) * edge * smoothstep(0.0, 0.9, dot(w, uBlue)) * 0.16;
  shown = vec4(c * uFade, uFade);
}`;

export interface Rock {
  at: [number, number];
  round: number;
  /** How it is turned: around the line of sight, and around itself. */
  lean: number;
  spin: number;
  seed: number;
  fade: number;
}

/// A ball of triangles, each edge halved `times` over.
function ball(times: number): { places: Float32Array; order: Uint32Array } {
  const t = (1 + Math.sqrt(5)) / 2;
  const places: number[] = [
    [-1, t, 0],
    [1, t, 0],
    [-1, -t, 0],
    [1, -t, 0],
    [0, -1, t],
    [0, 1, t],
    [0, -1, -t],
    [0, 1, -t],
    [t, 0, -1],
    [t, 0, 1],
    [-t, 0, -1],
    [-t, 0, 1],
  ].flatMap((v) => v.map((c) => c / Math.hypot(...v)));
  let order = [
    0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1,
    8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1,
  ];
  for (let i = 0; i < times; i++) {
    const seen = new Map<number, number>();
    const half = (a: number, b: number) => {
      const key = Math.min(a, b) * 1048576 + Math.max(a, b);
      const known = seen.get(key);
      if (known !== undefined) return known;
      const v = [0, 1, 2].map((c) => places[a * 3 + c] + places[b * 3 + c]);
      const long = Math.hypot(...v);
      places.push(...v.map((c) => c / long));
      seen.set(key, places.length / 3 - 1);
      return places.length / 3 - 1;
    };
    const next: number[] = [];
    for (let j = 0; j < order.length; j += 3) {
      const [a, b, c] = [order[j], order[j + 1], order[j + 2]];
      const [ab, bc, ca] = [half(a, b), half(b, c), half(c, a)];
      next.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
    }
    order = next;
  }
  return { places: new Float32Array(places), order: new Uint32Array(order) };
}

export async function rock(gl: WebGL2RenderingContext, fine: number) {
  const made = await program(gl, formed, stone);
  const shapes = [fine, 3].map((times) => {
    const { places, order } = ball(times);
    const shape = gl.createVertexArray() as WebGLVertexArrayObject;
    gl.bindVertexArray(shape);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, places, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, order, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { shape, many: order.length };
  });
  let seed = 11;
  const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const craters = new Float32Array(
    Array.from({ length: CRATERS }, (_, i) => {
      const z = roll() * 2 - 1;
      const a = roll() * 2 * Math.PI;
      const flat = Math.sqrt(1 - z * z);
      return [
        flat * Math.cos(a),
        flat * Math.sin(a),
        z,
        i < 3 ? 0.62 - i * 0.12 : 0.07 + 0.26 * roll() ** 2.2,
      ];
    }).flat()
  );
  /// How near to the middle of a crater its rim ends, as the cosine of the way there.
  const reaches = craters.filter((_, i) => i % 4 === 3).map((wide) => Math.cos(1.9 * wide));

  return (
    list: Rock[],
    sun: [number, number, number],
    blue: [number, number, number],
    size: [number, number]
  ) => {
    if (!list.some(({ fade }) => fade > 0.003)) return;
    made.use();
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform2f(made.at('uSize'), ...size);
    gl.uniform4fv(made.at('uCrater'), craters);
    gl.uniform1fv(made.at('uReach'), reaches);
    gl.uniform3f(made.at('uSun'), ...sun);
    gl.uniform3f(made.at('uBlue'), ...blue);
    for (const how of list) {
      if (how.fade <= 0.003) continue;
      gl.clear(gl.DEPTH_BUFFER_BIT);
      const [a, b] = [how.lean, how.spin];
      const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
      gl.uniformMatrix3fv(made.at('uTurn'), true, [
        ca,
        -sa * cb,
        sa * sb,
        sa,
        ca * cb,
        -ca * sb,
        0,
        sb,
        cb,
      ]);
      gl.uniform2f(made.at('uAt'), ...how.at);
      gl.uniform1f(made.at('uRound'), how.round);
      gl.uniform1f(made.at('uSeed'), how.seed);
      gl.uniform1f(made.at('uFade'), how.fade);
      gl.uniform1f(
        made.at('uFine'),
        Math.min(Math.max(Math.log2(how.round * size[1]) - 3.5, 1), 6)
      );
      const { shape, many } = shapes[how.round * size[1] > 60 ? 0 : 1];
      gl.bindVertexArray(shape);
      gl.drawElements(gl.TRIANGLES, many, gl.UNSIGNED_INT, 0);
    }
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
  };
}
