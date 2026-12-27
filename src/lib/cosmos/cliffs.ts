import { bind, program, SHARED } from './gl';

/// The Cosmic Cliffs as Webb saw them, given depth: the ridge of dust stands in front of the bright gas behind it, so
/// the eye can come up to it, move along it and rise over it. The gas is a sheet of its own that goes on behind the
/// ridge and past the edges of the picture, as its own mirror image. What stands where comes from `cliffs-depth.avif`:
/// red is how near the dust is, green how high it reaches in each column, blue where it is.
const [ACROSS, DOWN] = [180, 116];

const PLACED = `
uniform vec2 uSize;
uniform vec3 uEye;
uniform vec2 uPicture;
uniform float uDeep;
vec4 placed(vec2 uv, float far, float order) {
  vec2 q = ((uv - 0.5) * vec2(1.0, -1.0) * uPicture * far - uEye.xy) / max(far - uEye.z, 0.02);
  return vec4(q * 2.0 * vec2(uSize.y / uSize.x, 1.0), order, 1.0);
}
`;

const COLOURED = `
uniform sampler2D uPictureOf, uDepth;
uniform vec2 uPart;
uniform float uFade, uLight, uSoft;
float border(vec2 uv) {
  if (uSoft < 0.002) return 1.0;
  float cloud = billow(vec3(uv * vec2(5.2, 3.6), 3.0), 5) - 0.48;
  float d = 1.0 - length((uv - 0.5) * vec2(2.20, 2.05));
  return mix(1.0, smoothstep(0.0, 0.52, d + cloud * 0.95 * smoothstep(-0.12, 0.12, d)), uSoft);
}
vec3 lit(vec3 c) {
  float peak = max(max(c.r, c.g), c.b);
  return c * uLight + c * smoothstep(0.55, 1.0, peak) * 2.6;
}
`;

const behind = `#version 300 es
${SHARED}${PLACED}
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.4 - 0.7;
  gl_Position = placed(uv, 1.0 + 1.5 * uDeep, 0.9);
}`;

const gas = `#version 300 es
${SHARED}${COLOURED}
in vec2 uv;
out vec4 shown;
void main() {
  vec2 at = 1.0 - abs(1.0 - abs(uv));
  float ridge = textureLod(uDepth, vec2(uPart.x + at.x * uPart.y, 0.5), 0.0).g - 0.014;
  float under = smoothstep(ridge, ridge + 0.16, at.y);
  if (at.y > ridge) at.y = abs(ridge - (at.y - ridge) * 0.62);
  vec3 c = textureGrad(uPictureOf, at, dFdx(uv), dFdy(uv)).rgb;
  float a = uFade * border(uv) * (1.0 - uSoft * under);
  shown = vec4(lit(c) * a, a);
}`;

const raised = `#version 300 es
${SHARED}${PLACED}
uniform sampler2D uDepth;
uniform vec2 uPart;
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID % ${ACROSS + 1}, gl_VertexID / ${ACROSS + 1}) / vec2(${ACROSS}.0, ${DOWN}.0);
  float near = textureLod(uDepth, vec2(uPart.x + uv.x * uPart.y, uv.y), 0.0).r;
  gl_Position = placed(uv, 1.0 + 0.75 * uDeep * (1.0 - near), 0.8 - 0.6 * near);
}`;

const dust = `#version 300 es
${SHARED}${COLOURED}
in vec2 uv;
out vec4 shown;
void main() {
  float there = smoothstep(0.30, 0.72, textureLod(uDepth, vec2(uPart.x + uv.x * uPart.y, uv.y), 0.0).b);
  float a = uFade * there * border(uv);
  if (a < 0.004) discard;
  shown = vec4(lit(texture(uPictureOf, uv).rgb) * a, a);
}`;

export interface Cliffs {
  /** Where the eye stands: across, up, and how far it has come in (0 at the picture's own distance, 1 at the ridge). */
  eye: [number, number, number];
  /** How far apart the ridge and the gas behind it stand. */
  deep: number;
  /** How far the picture's edges are lost in the dark, as those of a cloud seen from outside it. */
  soft: number;
  light: number;
  fade: number;
  clock: number;
}

export interface CliffsPictures {
  picture: WebGLTexture;
  depth: WebGLTexture;
  /** The picture's width in its heights, and which part of the depth's width it covers. */
  wide: number;
  part: [number, number];
}

/// The corners of the two triangles in each square of the ridge.
const woven = () =>
  Uint16Array.from({ length: ACROSS * DOWN * 6 }, (_, i) => {
    const [square, k] = [Math.floor(i / 6), i % 6];
    const row = Math.floor(square / ACROSS) + (k === 2 || k > 3 ? 1 : 0);
    return row * (ACROSS + 1) + (square % ACROSS) + (k === 1 || k === 2 || k === 4 ? 1 : 0);
  });

export async function cliffs(gl: WebGL2RenderingContext) {
  const [far, near] = await Promise.all([program(gl, behind, gas), program(gl, raised, dust)]);
  const empty = gl.createVertexArray();
  gl.bindVertexArray(empty);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, woven(), gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return (how: Cliffs, { picture, depth, wide, part }: CliffsPictures, size: [number, number]) => {
    if (how.fade < 0.003) return;
    const ratio = size[0] / size[1];
    const cover = Math.max(1.08, (ratio * 1.08) / wide);
    bind(gl, 1, depth);
    bind(gl, 0, picture);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(empty);
    for (const made of [far, near]) {
      made.use();
      gl.uniform2f(made.at('uSize'), ...size);
      gl.uniform3f(made.at('uEye'), ...how.eye);
      gl.uniform2f(made.at('uPicture'), cover * wide, cover);
      gl.uniform2f(made.at('uPart'), ...part);
      gl.uniform1f(made.at('uDeep'), how.deep);
      gl.uniform1f(made.at('uSoft'), how.soft);
      gl.uniform1f(made.at('uFade'), how.fade);
      gl.uniform1f(made.at('uLight'), how.light);
      gl.uniform1i(made.at('uPictureOf'), 0);
      gl.uniform1i(made.at('uDepth'), 1);
      if (made === far) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      else gl.drawElements(gl.TRIANGLES, ACROSS * DOWN * 6, gl.UNSIGNED_SHORT, 0);
    }
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
  };
}
