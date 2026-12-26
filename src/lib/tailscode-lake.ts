/// Where the eye is over the lake and how much of it the picture holds, in the scene's own lengths:
/// the phone is 90 high and stands at nought. `scripts/tailscode-lake/` renders the pictures with the same.
export interface LakeView {
  away: number;
  high: number;
  /// Left, right, bottom and top of the picture, measured where the phone stands.
  frame: [number, number, number, number];
}

/// A paper lantern of the scene: where it stands on the water, how far up it hangs and how large it is.
export interface Lantern {
  at: [number, number];
  up?: number;
  size?: number;
}

const HALF = 11.5;
const RING_SPEED = 118;
const RING_LIFE = 5.2;

/// Where a lantern is in the picture, and how long the ring from the phone's foot takes to reach it.
export function seen(lantern: Lantern, view: LakeView) {
  const [x, y] = lantern.at;
  const far = 1 + y / view.away;
  const size = lantern.size ?? 1;
  const middle = view.high + ((lantern.up ?? 0) + HALF * size - view.high) / far;
  return {
    x: x / far,
    y: lantern.up ? middle : middle - (HALF * size) / far,
    delay: Math.hypot(x, y) / RING_SPEED,
  };
}

/// How brightly a lantern burns `since` seconds after a sentence was sent: down to an ember if it was
/// `awake`, then lit as the ring passes, with a flare that settles.
export function burning(since: number, delay: number, awake = true): number {
  const lit = since - 0.35 - delay;
  if (lit < 0) return awake ? Math.max(0, 1 - Math.max(since, 0) / 0.35) : 0;
  const rise = Math.min(1, lit / 0.28);
  return rise * (1 + 0.45 * Math.exp(-lit * 2.4));
}

const lanternVertex = `
attribute vec2 spot;
uniform vec4 frame;
uniform vec4 window;
uniform vec3 lanterns[LANTERNS];
varying vec2 at;
varying float light;
void main() {
  at = mix(window.xz, window.yw, spot);
  float sum = 0.0001;
  float lit = 0.0;
  for (int i = 0; i < LANTERNS; i++) {
    vec2 off = (at - lanterns[i].xy) * vec2(1.0, 0.55);
    float near = exp(-dot(off, off) / 260.0);
    sum += near;
    lit += near * lanterns[i].z;
  }
  light = lit / sum;
  gl_Position = vec4(spot * 2.0 - 1.0, 0.0, 1.0);
}`;

const lanternFragment = `
precision highp float;
uniform sampler2D dark;
uniform sampler2D burn;
uniform sampler2D water;
uniform vec4 frame;
uniform vec2 eye;
uniform float now;
uniform float since;
varying vec2 at;
varying float light;
vec2 place(vec2 p) {
  return vec2((p.x - frame.x) / (frame.y - frame.x), (frame.w - p.y) / (frame.w - frame.z));
}
void main() {
  vec2 p = at;
  float glint = 0.0;
  float wet = texture2D(water, place(at)).r;
  float drop = eye.y - at.y;
  if (drop > 0.5) {
    float far = eye.y / drop;
    vec2 w = vec2(at.x * far, eye.x * (far - 1.0));
    float near = 1.0 / (far * far);
    vec2 slope = vec2(
      cos(w.x * 0.19 + w.y * 0.06 + now * 1.1) + 0.7 * cos(w.x * 0.08 - w.y * 0.11 - now * 0.8),
      cos(w.y * 0.17 + w.x * 0.05 - now * 1.2) + 0.8 * cos(w.y * 0.09 - w.x * 0.06 + now * 0.7));
    slope *= 0.16;
    float r = max(length(w), 1.0);
    float ahead = (r - since * ${RING_SPEED.toFixed(1)}) / 9.0;
    float fade = max(0.0, 1.0 - since / ${RING_LIFE.toFixed(1)});
    float wave = exp(-ahead * ahead * 0.5) * cos(ahead * 2.2) * fade;
    slope += (w / r) * wave * 2.4;
    p += wet * slope * vec2(0.8, 1.9) * near;
    glint = wet * max(wave, 0.0) * 0.16;
  }
  vec3 night = texture2D(dark, place(p)).rgb;
  vec3 lit = texture2D(burn, place(p)).rgb;
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  gl_FragColor = vec4(night + (lit - night) * light + glint * vec3(0.42, 0.5, 0.95) + grain / 255.0, 1.0);
}`;

const emberVertex = `
attribute vec4 seed;
attribute float home;
uniform vec4 window;
uniform vec3 lanterns[LANTERNS];
uniform float now;
uniform float scale;
varying float glow;
void main() {
  vec3 from = lanterns[0];
  for (int i = 0; i < LANTERNS; i++) if (abs(float(i) - home) < 0.5) from = lanterns[i];
  float life = fract(seed.x + now * (0.05 + 0.05 * seed.y));
  vec2 p = from.xy + vec2((seed.z - 0.5) * 22.0 + sin(now * (0.4 + seed.y) + seed.w * 6.3) * 3.0, 4.0 + life * 24.0);
  glow = smoothstep(0.0, 0.15, life) * (1.0 - smoothstep(0.55, 1.0, life)) * min(from.z, 1.0);
  gl_Position = vec4((p - window.xz) / (window.yw - window.xz) * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = scale * (0.5 + seed.w * 0.7);
}`;

const emberFragment = `
precision mediump float;
varying float glow;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float core = smoothstep(0.34, 0.12, d);
  float halo = pow(max(0.0, 1.0 - d), 3.0) * 0.4;
  gl_FragColor = vec4(vec3(1.0, 0.77, 0.45) * (core + halo) * glow, 0.0);
}`;

function program(gl: WebGLRenderingContext, vertex: string, fragment: string) {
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
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error('the lake does not link');
  const at = new Map<string, WebGLUniformLocation | null>();
  return {
    use: () => gl.useProgram(made),
    attribute: (name: string) => gl.getAttribLocation(made, name),
    uniform: (name: string) => {
      if (!at.has(name)) at.set(name, gl.getUniformLocation(made, name));
      return at.get(name) as WebGLUniformLocation | null;
    },
  };
}

function texture(gl: WebGLRenderingContext, unit: number, picture: HTMLImageElement) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture);
  for (const [name, value] of [
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
  ])
    gl.texParameteri(gl.TEXTURE_2D, name, value);
}

/// A sheet of small squares over the picture. The lanterns' light is worked out at their corners, so a
/// pixel costs three looks at a picture however many lanterns there are.
function sheet(across: number, down: number): Float32Array {
  const corners: number[] = [];
  for (let j = 0; j < down; j += 1)
    for (let i = 0; i < across; i += 1)
      for (const [x, y] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [0, 1],
        [1, 0],
        [1, 1],
      ])
        corners.push((i + x) / across, (j + y) / down);
  return new Float32Array(corners);
}

function embers(count: number, lanterns: number): Float32Array {
  const out: number[] = [];
  let state = 0x5eed;
  const next = () => (state = (state * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i += 1)
    out.push(next(), next(), next(), next(), Math.floor(next() * lanterns));
  return new Float32Array(out);
}

export interface Lake {
  /// Has a ring leave the phone's foot, and every lantern light as it passes. They go out first where
  /// they are `lit`, which is always so after the first time.
  send: (lit?: boolean) => void;
  /// Holds the water and the lanterns as they are, or lets them go on.
  rest: (still: boolean) => void;
}

/// Brings the still pictures of one lake to life on a canvas over them: water that moves, lanterns that
/// burn and a ring that lights them. Throws where the browser cannot, and the pictures stay as they are.
export async function startLake(
  stage: HTMLElement,
  view: LakeView,
  lanterns: Lantern[],
  water: string
): Promise<Lake> {
  const pictures = [...stage.querySelectorAll<HTMLImageElement>('img')];
  const mask = new Image();
  mask.src = water;
  await Promise.all([...pictures, mask].map((picture) => picture.decode()));
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false });
  if (!gl) throw new Error('no WebGL here');

  const count = lanterns.length;
  const sized = (source: string) => source.replaceAll('LANTERNS', String(count));
  const lake = program(gl, sized(lanternVertex), lanternFragment);
  const sparks = program(gl, sized(emberVertex), emberFragment);
  [pictures[0], pictures[1], mask].forEach((picture, unit) => texture(gl, unit, picture));
  if (gl.getError()) throw new Error('the pictures are more than this WebGL holds');

  const corners = sheet(72, 36);
  const cornerBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW);
  const seeds = embers(count * 7, count);
  const seedBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, seedBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, seeds, gl.STATIC_DRAW);

  const spots = lanterns.map((lantern) => seen(lantern, view));
  const uniforms = new Float32Array(count * 3);
  let window_: [number, number, number, number] = [...view.frame];
  let scale = 1;

  /// Lays the canvas over what shows of the picture and works out which part of the scene that is.
  const fit = () => {
    const whole = stage.getBoundingClientRect();
    const around = (stage.closest('section') ?? stage).getBoundingClientRect();
    const [x, y] = [Math.max(around.left - whole.left, 0), Math.max(around.top - whole.top, 0)];
    const wide = Math.min(around.right - whole.left, whole.width) - x;
    const tall = Math.min(around.bottom - whole.top, whole.height) - y;
    if (wide <= 0 || tall <= 0) return;
    const sharp = Math.min(devicePixelRatio, 1.5, Math.sqrt(2.8e6 / (wide * tall)));
    canvas.width = Math.round(wide * sharp);
    canvas.height = Math.round(tall * sharp);
    canvas.style.cssText = `left:${x}px;top:${y}px;width:${wide}px;height:${tall}px`;
    gl.viewport(0, 0, canvas.width, canvas.height);
    const [left, right, , top] = view.frame;
    const unit = (right - left) / whole.width;
    window_ = [left + x * unit, left + (x + wide) * unit, top - (y + tall) * unit, top - y * unit];
    scale = (1.5 / unit) * sharp;
  };

  let sent = -Infinity;
  let awake = false;
  let shows = true;
  let still = false;
  let lost = false;
  let frame = 0;
  let skip = false;
  const born = performance.now();

  const draw = (time: number) => {
    const now = (time - born) / 1000;
    const since = sent > 0 ? (time - sent) / 1000 : 0;
    spots.forEach((spot, i) => {
      const flicker =
        1 + 0.05 * Math.sin(now * (2.1 + i * 0.37) + i) + 0.03 * Math.sin(now * 7.3 + i * 2.1);
      uniforms[i * 3] = spot.x;
      uniforms[i * 3 + 1] = spot.y;
      uniforms[i * 3 + 2] = burning(since, spot.delay, awake) * flicker;
    });
    gl.disable(gl.BLEND);
    lake.use();
    gl.uniform1i(lake.uniform('dark'), 0);
    gl.uniform1i(lake.uniform('burn'), 1);
    gl.uniform1i(lake.uniform('water'), 2);
    gl.uniform4fv(lake.uniform('frame'), view.frame);
    gl.uniform4fv(lake.uniform('window'), window_);
    gl.uniform3fv(lake.uniform('lanterns'), uniforms);
    gl.uniform2f(lake.uniform('eye'), view.away, view.high);
    gl.uniform1f(lake.uniform('now'), now);
    gl.uniform1f(lake.uniform('since'), Math.min(since, 60));
    const spot = lake.attribute('spot');
    gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer);
    gl.enableVertexAttribArray(spot);
    gl.vertexAttribPointer(spot, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, corners.length / 2);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    sparks.use();
    gl.uniform4fv(sparks.uniform('window'), window_);
    gl.uniform3fv(sparks.uniform('lanterns'), uniforms);
    gl.uniform1f(sparks.uniform('now'), now);
    gl.uniform1f(sparks.uniform('scale'), scale);
    const seed = sparks.attribute('seed');
    const home = sparks.attribute('home');
    gl.bindBuffer(gl.ARRAY_BUFFER, seedBuffer);
    gl.enableVertexAttribArray(seed);
    gl.enableVertexAttribArray(home);
    gl.vertexAttribPointer(seed, 4, gl.FLOAT, false, 20, 0);
    gl.vertexAttribPointer(home, 1, gl.FLOAT, false, 20, 16);
    gl.drawArrays(gl.POINTS, 0, seeds.length / 5);
  };

  /// Every frame while a ring crosses the water, and every other one while it only laps.
  const turn = (time: number) => {
    const rests = lost || (still && time - sent > RING_LIFE * 1000);
    frame = shows && !rests ? requestAnimationFrame(turn) : 0;
    if (lost) return;
    skip = !skip;
    if (skip && time - sent > RING_LIFE * 1000) return;
    draw(time);
  };
  const wake = () => {
    if (shows && !frame) frame = requestAnimationFrame(turn);
  };

  /// A browser may take the canvas's memory back. The pictures under it are lit then and stay.
  canvas.addEventListener('webglcontextlost', () => {
    lost = true;
    canvas.remove();
    stage.dataset.plain = '';
    delete stage.dataset.alive;
  });

  stage.append(canvas);
  stage.dataset.alive = '';
  fit();
  draw(performance.now());
  new ResizeObserver(() => {
    if (lost) return;
    fit();
    draw(performance.now());
  }).observe(stage);
  new IntersectionObserver(([entry]) => {
    shows = entry.isIntersecting;
    wake();
  }).observe(stage);
  return {
    send: (lit = sent > 0) => {
      awake = lit;
      sent = performance.now();
      wake();
    },
    rest: (rests) => {
      still = rests;
      wake();
    },
  };
}
