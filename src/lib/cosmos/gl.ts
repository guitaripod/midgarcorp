/// The small tools every part of the cosmos is drawn with.

export const FULL = `#version 300 es
layout(location = 0) in vec2 at;
void main() { gl_Position = vec4(at, 0.0, 1.0); }`;

/// How many dice the noise holds each way before it starts again, and the texture unit it stands on for every program.
const [DICE, NOISE] = [64, 7];

/// Sums that several shaders share: dice, clouds, and the way from a point of the window to a direction. The window is
/// measured in its own heights from its middle, and \`F\` is how strongly it magnifies. The projection is stereographic,
/// as in the app: a circle stays a circle, however wide the view. The clouds are read from \`noise\`: thrown anew for
/// every point, their dice cost an iPhone more than all the rest of a picture.
export const SHARED = `
precision highp float;
precision highp int;
precision highp sampler3D;
uniform sampler3D uNoise;
const float PI = 3.14159265359;
uvec3 scramble(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
vec3 dice(vec3 p) { return vec3(scramble(uvec3(ivec3(floor(p)) + 8192))) / 4294967295.0; }
float drift(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return textureLod(uNoise, (i + f + 0.5) / ${DICE}.0, 0.0).r;
}
float billow(vec3 p, int most) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < most; i++) { sum += drift(p) * size; p = p * 2.03 + 17.13; size *= 0.5; }
  return sum;
}
vec3 aimed(vec2 p, float f) {
  vec2 q = p / (2.0 * f);
  float k = 2.0 / (1.0 + dot(q, q));
  return vec3(q * k, k - 1.0);
}
vec2 seen(vec3 d, float f) { return 2.0 * f * d.xy / (1.0 + d.z); }
vec3 bulb(float bv) {
  vec3 a = vec3(0.62, 0.75, 1.0), b = vec3(0.88, 0.93, 1.0), c = vec3(1.0, 0.95, 0.88), d = vec3(1.0, 0.80, 0.58), e = vec3(1.0, 0.62, 0.36);
  return bv < 0.1 ? mix(a, b, clamp((bv + 0.3) / 0.4, 0.0, 1.0)) : bv < 0.7 ? mix(b, c, (bv - 0.1) / 0.6) : bv < 1.3 ? mix(c, d, (bv - 0.7) / 0.6) : mix(d, e, clamp((bv - 1.3) / 0.6, 0.0, 1.0));
}
`;

/// The first of the three dice `SHARED` throws for a place.
function thrown(x: number, y: number, z: number): number {
  let [a, b, c] = [x, y, z].map((n) => (Math.imul(n + 8192, 1664525) + 1013904223) | 0);
  a = (a + Math.imul(b, c)) | 0;
  b = (b + Math.imul(c, a)) | 0;
  c = (c + Math.imul(a, b)) | 0;
  [a, b, c] = [a ^ (a >>> 16), b ^ (b >>> 16), c ^ (c >>> 16)];
  return ((a + Math.imul(b, c)) >>> 0) / 4294967295;
}

/// Throws the dice of the clouds once for all, and leaves them where every program finds them.
export function noise(gl: WebGL2RenderingContext) {
  const all = new Float32Array(DICE ** 3);
  for (let i = 0; i < all.length; i++)
    all[i] = thrown(i % DICE, Math.floor(i / DICE) % DICE, Math.floor(i / DICE / DICE));
  gl.activeTexture(gl.TEXTURE0 + NOISE);
  gl.bindTexture(gl.TEXTURE_3D, gl.createTexture());
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R16F, DICE, DICE, DICE, 0, gl.RED, gl.FLOAT, all);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.activeTexture(gl.TEXTURE0);
}

/// Lets the page do its own work between two long pieces of this one.
export const breath = () => new Promise<void>((go) => setTimeout(go, 4));

export interface Program {
  use(): void;
  at(name: string): WebGLUniformLocation | null;
}

/// Compiles a program and hands back what sets its inputs. A browser that can say when a program is ready is asked,
/// instead of being held up until it is.
export async function program(
  gl: WebGL2RenderingContext,
  vertex: string,
  fragment: string
): Promise<Program> {
  const says = gl.getExtension('KHR_parallel_shader_compile');
  const made = gl.createProgram() as WebGLProgram;
  const shaders = ([gl.VERTEX_SHADER, gl.FRAGMENT_SHADER] as const).map((kind, i) => {
    const shader = gl.createShader(kind) as WebGLShader;
    gl.shaderSource(shader, i ? fragment : vertex);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
    return shader;
  });
  gl.linkProgram(made);
  await breath();
  while (says && !gl.isContextLost() && !gl.getProgramParameter(made, says.COMPLETION_STATUS_KHR))
    await breath();
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) {
    const why = shaders.map((shader) => gl.getShaderInfoLog(shader)).join('\n');
    throw new Error(`${gl.getProgramInfoLog(made) ?? 'no program'}\n${why}`);
  }
  const clouds = gl.getUniformLocation(made, 'uNoise');
  if (clouds) {
    gl.useProgram(made);
    gl.uniform1i(clouds, NOISE);
  }
  const places = new Map<string, WebGLUniformLocation | null>();
  return {
    use: () => gl.useProgram(made),
    at: (name) => {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(made, name));
      return places.get(name) as WebGLUniformLocation | null;
    },
  };
}

/// Fetches a picture and unpacks it away from the page's own thread.
export async function fetched(url: string): Promise<ImageBitmap> {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${answer.status} for ${url}`);
  return createImageBitmap(await answer.blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
}

export interface Paint {
  mips?: boolean;
  /// Whether it closes round from left to right, as a map of a globe does.
  round?: boolean;
  /// Whether its numbers are light as a display shows it, and not plain numbers.
  shown?: boolean;
}

export function paint(gl: WebGL2RenderingContext, image: TexImageSource, how: Paint = {}) {
  const { mips = true, round = false, shown = true } = how;
  const made = gl.createTexture() as WebGLTexture;
  gl.bindTexture(gl.TEXTURE_2D, made);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    shown ? gl.SRGB8_ALPHA8 : gl.RGBA8,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    image
  );
  if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  dress(gl, mips, round);
  return made;
}

export function dress(gl: WebGL2RenderingContext, mips: boolean, round = false) {
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, round ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

/// A picture drawn into instead of the window, brighter than white where it has to be.
export interface Sheet {
  frame: WebGLFramebuffer;
  image: WebGLTexture;
  width: number;
  height: number;
}

export function sheet(
  gl: WebGL2RenderingContext,
  width: number,
  height: number,
  deep = false
): Sheet {
  const image = gl.createTexture() as WebGLTexture;
  gl.bindTexture(gl.TEXTURE_2D, image);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, width, height);
  dress(gl, false);
  const frame = gl.createFramebuffer() as WebGLFramebuffer;
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
  if (deep) {
    const depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  }
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return { frame, image, width, height };
}

export function bind(gl: WebGL2RenderingContext, unit: number, image: WebGLTexture) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, image);
}

export const between = (a: number, b: number, k: number) => a + (b - a) * k;
export const held = (x: number, low = 0, high = 1) => Math.min(Math.max(x, low), high);
export const smooth = (from: number, to: number, at: number) => {
  const k = held((at - from) / (to - from));
  return k * k * (3 - 2 * k);
};
