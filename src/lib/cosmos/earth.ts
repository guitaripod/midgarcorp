import { bind, FULL, program, SHARED } from './gl';

/// The Earth from anywhere: from low over its night side, where towns burn under a thin line of air, out to a small
/// blue ball. One picture for all of it: the air is worked out along each line of sight, so dusk, dawn and the blue
/// of the day come out of where the Sun stands.
const globe = `#version 300 es
${SHARED}
out vec4 shown;
uniform vec2 uSize;
uniform float uFocal, uFar, uClock, uCrop, uGlow, uLamps, uFade;
uniform vec3 uEye, uRight, uUp, uAhead, uSun;
uniform vec4 uPatch;
uniform sampler2D uDay, uNight, uCloud, uNear;

const float TOP = 1.019;
const vec3 BLUE = vec3(5.8, 13.5, 33.1) * 6.371;
const float DUST = 4.4 * 6.371;
const float HIGH = 0.00170, LOW = 0.00042;

float thick(float r, float mu, float scale) {
  float h = max(r - 1.0, 0.0), k = 1.0 / scale;
  float c = sqrt(1.5707963 * r * k);
  if (mu >= 0.0) return exp(-h * k) * scale * c / ((c - 1.0) * mu + 1.0);
  float low = r * sqrt(max(1.0 - mu * mu, 0.0));
  if (low < 1.0) return 1e3;
  float c0 = sqrt(1.5707963 * low * k);
  return 2.0 * exp(-(low - 1.0) * k) * scale * c0 - exp(-h * k) * scale * c / ((1.0 - c) * mu + 1.0) * 1.0;
}

vec2 mapped(vec3 s) { return vec2(atan(s.y, s.x) / (2.0 * PI) + 0.5, 0.5 - asin(clamp(s.z, -1.0, 1.0)) / PI); }

void main() {
  vec2 p = (gl_FragCoord.xy - uSize * 0.5) / uSize.y;
  vec3 w = aimed(p, uFocal);
  vec3 d = w.x * uRight + w.y * uUp + w.z * uAhead;
  vec3 eye = uEye * uFar;
  float b = dot(eye, d), c = uFar * uFar;
  float over = sqrt(max(c - b * b, 0.0));
  float px = 1.0 / (uSize.y * uFocal);
  float reach = max(TOP, 1.0 + px * uFar * 2.0);
  if (b > 0.0 || over > reach) discard;

  float hit = b * b - c + 1.0;
  float near = -b - sqrt(max(TOP * TOP - over * over, 0.0));
  float far = hit > 0.0 ? -b - sqrt(hit) : -b + sqrt(max(TOP * TOP - over * over, 0.0));
  near = max(near, 0.0);

  vec3 light = vec3(0.0), sees = vec3(1.0);
  float alpha = 1.0;
  float mu = dot(d, uSun), around = 1.0 + mu * mu;
  float haze = 0.75 * around * 0.0796, g = 0.76;
  float spark = 1.5 * (1.0 - g * g) / (2.0 + g * g) * around / pow(1.0 + g * g - 2.0 * g * mu, 1.5) * 0.0796;
  vec2 gone = vec2(0.0);
  int STEPS = hit > 0.0 ? 12 : 22;
  float jitter = dice(vec3(gl_FragCoord.xy, 7.0)).x;
  float span = (far - near) / float(STEPS);
  vec3 sumA = vec3(0.0), sumB = vec3(0.0);
  float glow = 0.0;
  for (int i = 0; i < STEPS; i++) {
    float t = near + span * (float(i) + 0.3 + 0.4 * jitter);
    vec3 q = eye + d * t;
    float r = length(q), h = r - 1.0;
    vec2 here = vec2(exp(-h / HIGH), exp(-h / LOW)) * span;
    gone += here;
    float up = dot(q, uSun) / r;
    float high = thick(r, up, HIGH), low = thick(r, up, LOW);
    vec3 way = exp(-(BLUE * (gone.x + min(high, 9.0)) + DUST * 1.1 * (gone.y + min(low, 9.0))));
    if (high > 500.0) way = vec3(0.0);
    vec3 twice = BLUE * exp(-h / HIGH) * smoothstep(-0.32, 0.16, up) * 0.012 * exp(-BLUE * gone.x);
    sumA += here.x * way + span * twice * vec3(0.05, 0.10, 0.16);
    sumB += here.y * way;
    float band = (h - 0.0142) / 0.0011;
    glow += exp(-band * band) * span;
  }
  float over2 = hit > 0.0 ? mix(1.0, 0.30, uGlow) : 1.0;
  light = 20.0 * (sumA * BLUE * haze * mix(vec3(1.0), vec3(1.0, 0.86, 0.66), 1.0 - over2) * over2 + sumB * DUST * spark);
  sees = exp(-(BLUE * gone.x + DUST * 1.1 * gone.y));
  light += glow * vec3(0.30, 0.44, 0.20) * uGlow;

  if (hit > 0.0) {
    vec3 s = normalize(eye + d * far), n = s;
    vec2 at = mapped(s);
    vec2 dx = dFdx(at), dy = dFdy(at);
    dx.x -= floor(dx.x + 0.5); dy.x -= floor(dy.x + 0.5);
    vec3 day = textureGrad(uDay, at, dx, dy).rgb;
    float cloud = textureGrad(uCloud, at, dx, dy).r;
    vec3 lamps = textureGrad(uNight, at, dx, dy).rgb;
    if (uCrop > 0.0) {
      vec2 q = (at - uPatch.xy) / uPatch.zw;
      vec2 in2 = smoothstep(0.0, 0.05, q) * smoothstep(1.0, 0.95, q);
      vec3 fine = textureGrad(uNear, q, dx / uPatch.zw, dy / uPatch.zw).rgb;
      lamps = mix(lamps, fine, in2.x * in2.y);
      float rough = billow(vec3(q * vec2(38.0, 30.0), 2.0 + uClock * 0.004), 6);
      cloud = clamp(cloud * (0.45 + 1.3 * rough) + smoothstep(0.52, 0.80, rough) * 0.42 * cloud, 0.0, 1.0);
    }
    float up = dot(n, uSun);
    float lit = max(up, 0.0);
    vec3 sun = exp(-(BLUE * min(thick(1.0004, up, HIGH), 9.0) + DUST * min(thick(1.0004, up, LOW), 9.0))) * step(-0.02, up);
    float sea = smoothstep(0.035, 0.0, day.r - day.b * 0.55) ;
    vec3 half_ = normalize(uSun - d);
    float shine = pow(max(dot(n, half_), 0.0), 90.0) * sea * (1.0 - cloud) * 1.6;
    vec3 ground = day * 1.25 * lit + shine * vec3(1.0, 0.92, 0.80);
    vec3 cover = vec3(1.0) * (lit * 0.92 + 0.02 * smoothstep(-0.1, 0.1, up));
    vec3 c0 = mix(ground, cover, cloud * 0.92) * sun * 3.0;
    float dusk = smoothstep(0.02, -0.12, up);
    vec3 burn = max(lamps - 0.006, 0.0);
    burn = (burn * 0.55 + pow(burn, vec3(2.2)) * 2.6) * vec3(1.16, 0.84, 0.52);
    c0 += burn * uLamps * dusk * (1.0 - 0.84 * cloud);
    c0 += (day * vec3(0.035, 0.044, 0.062) + vec3(0.0010, 0.0018, 0.0036) + cloud * vec3(0.0105, 0.0135, 0.0190)) * dusk;
    light += c0 * sees;
    alpha = 1.0;
  } else {
    alpha = 1.0 - min(dot(sees, vec3(0.333)), 1.0);
  }
  float rim = smoothstep(reach, 1.0 + (reach - 1.0) * 0.4, over);
  shown = vec4(light * (hit > 0.0 ? 1.0 : rim), alpha * rim) * uFade;
}`;

export interface Earth {
  focal: number;
  /** How far the eye is from the middle of the Earth, in its radii. */
  far: number;
  /** The place under the eye, and the way the window looks, in degrees. */
  lat: number;
  lon: number;
  heading: number;
  /** The angle between the middle of the window and the middle of the Earth, and to which side of down it lies. */
  nadir: number;
  roll: number;
  /** The place where the Sun stands overhead. */
  sun: [number, number];
  clock: number;
  glow: number;
  lamps: number;
  fade: number;
}

type V3 = [number, number, number];
const DEG = Math.PI / 180;
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const mixed = (...parts: [number, V3][]): V3 =>
  [0, 1, 2].map((i) => parts.reduce((sum, [k, v]) => sum + k * v[i], 0)) as V3;

export const spot = (lat: number, lon: number): V3 => [
  Math.cos(lat * DEG) * Math.cos(lon * DEG),
  Math.cos(lat * DEG) * Math.sin(lon * DEG),
  Math.sin(lat * DEG),
];

/// Where the eye is over the Earth and how the window is turned there, in the Earth's own directions.
export function stand(how: Pick<Earth, 'lat' | 'lon' | 'heading' | 'nadir' | 'roll' | 'far'>) {
  const eye = spot(how.lat, how.lon);
  const east: V3 = [-Math.sin(how.lon * DEG), Math.cos(how.lon * DEG), 0];
  const north = cross(eye, east);
  const h = how.heading * DEG;
  const level = mixed([Math.cos(h), north], [Math.sin(h), east]);
  const side = cross(level, eye);
  const n = how.nadir * DEG;
  const ahead = mixed([Math.sin(n), level], [-Math.cos(n), eye]);
  const top = cross(side, ahead);
  const r = how.roll * DEG;
  const right = mixed([Math.cos(r), side], [Math.sin(r), top]);
  const up = mixed([-Math.sin(r), side], [Math.cos(r), top]);
  return { eye, right, up, ahead };
}

/// Where a point over the Earth, in its radii, stands in the window, or nothing when the Earth hides it.
export function placedOver(
  how: Pick<Earth, 'lat' | 'lon' | 'heading' | 'nadir' | 'roll' | 'far' | 'focal'>,
  point: V3
): [number, number, number] | undefined {
  const { eye, right, up, ahead } = stand(how);
  const way = mixed([1, point], [-how.far, eye]);
  const long = Math.hypot(...way);
  const dot = (v: V3) => (v[0] * way[0] + v[1] * way[1] + v[2] * way[2]) / long;
  const to = [dot(right), dot(up), dot(ahead)];
  const b = how.far * dot(eye);
  const over = how.far * how.far - b * b;
  if (over < 1 && -b < long) {
    if (-b - Math.sqrt(1 - over) < long - 1e-4) return undefined;
  }
  return [(2 * how.focal * to[0]) / (1 + to[2]), (2 * how.focal * to[1]) / (1 + to[2]), long];
}

export async function earth(gl: WebGL2RenderingContext, full: WebGLVertexArrayObject) {
  const made = await program(gl, FULL, globe);
  let maps: { day: WebGLTexture; night: WebGLTexture; cloud: WebGLTexture } | undefined;
  let near: { image: WebGLTexture; at: [number, number, number, number] } | undefined;
  return {
    maps(day: WebGLTexture, night: WebGLTexture, cloud: WebGLTexture) {
      maps = { day, night, cloud };
    },
    /// A finer map of the lights of one region: its west, north, east and south edge in degrees.
    near(image: WebGLTexture, [west, north, east, south]: [number, number, number, number]) {
      near = {
        image,
        at: [(west + 180) / 360, (90 - north) / 180, (east - west) / 360, (north - south) / 180],
      };
    },
    draw(how: Earth, size: [number, number]) {
      if (!maps) return;
      const { eye, right, up, ahead } = stand(how);
      made.use();
      gl.uniform2f(made.at('uSize'), ...size);
      gl.uniform1f(made.at('uFocal'), how.focal);
      gl.uniform1f(made.at('uFar'), how.far);
      gl.uniform1f(made.at('uClock'), how.clock);
      gl.uniform1f(made.at('uGlow'), how.glow);
      gl.uniform1f(made.at('uLamps'), how.lamps);
      gl.uniform1f(made.at('uFade'), how.fade);
      gl.uniform3f(made.at('uEye'), ...eye);
      gl.uniform3f(made.at('uRight'), ...right);
      gl.uniform3f(made.at('uUp'), ...up);
      gl.uniform3f(made.at('uAhead'), ...ahead);
      gl.uniform3f(made.at('uSun'), ...spot(...how.sun));
      gl.uniform1f(made.at('uCrop'), near ? 1 : 0);
      if (near) gl.uniform4f(made.at('uPatch'), ...near.at);
      [maps.day, maps.night, maps.cloud, near?.image ?? maps.night].forEach((image, unit) =>
        bind(gl, unit, image)
      );
      ['uDay', 'uNight', 'uCloud', 'uNear'].forEach((name, unit) =>
        gl.uniform1i(made.at(name), unit)
      );
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(full);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    },
  };
}
