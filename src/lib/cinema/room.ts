import { lacksChip } from '../graphics-chip';
import type { Shine } from './shine';
import { TALL, WIDE, type Extent } from './view';

/// The living room behind Crucible's page, drawn with WebGL 2. It was rendered once for every light in it: each third of
/// the television, the lamp, the sky in the window and the last of the sun. Here each of them gets what it shines right
/// now, so the film that plays is the light in the room.

/// What the pictures were divided by (`scripts/crucible-stage/pack.py`).
const LIMITS = { parts: 0.7, lamp: 2.5, dusk: 0.03, sun: 1 };

/// The pictures, by what each is in the shader.
const PICTURES = ['parts', 'hue', 'lamp', 'dusk', 'sun'] as const;

export type Files = Record<(typeof PICTURES)[number], string>;

/// Everything that shines in the room: the television's thirds, and how much of the lamp, the dusk and the sun.
export interface Glow {
  shine: Shine;
  beside: number[];
}

export interface Room {
  /** Draws the room. `seen` is the part of it that stands in the window, in parts of its width and height. */
  draw(glow: Glow, seen?: [number, number, number, number]): void;
  /** Hears how large the room is on the page. */
  fit(width: number, height: number): void;
  end(): void;
}

const corner = `#version 300 es
in vec2 at;
out vec2 uv;
void main() {
  uv = vec2(at.x * 0.5 + 0.5, 0.5 - at.y * 0.5);
  gl_Position = vec4(at, 0.0, 1.0);
}`;

const shader = (above: number) => `#version 300 es
precision highp float;
in vec2 uv;
out vec4 shown;
uniform sampler2D parts, hue, lamp, dusk, sun;
uniform vec3 left, middle, right;
uniform vec3 beside;
vec3 light(sampler2D from, vec2 at, float most) { return pow(texture(from, at).rgb, vec3(2.4)) * most; }
float grain(vec2 at) { return fract(52.9829189 * fract(dot(at, vec2(0.06711056, 0.00583715)))); }
void main() {
  vec2 at = vec2(uv.x, (uv.y - ${above.toFixed(5)}) / ${(1 - above).toFixed(5)});
  float over = smoothstep(0.0, -0.34, at.y);
  at.y = max(at.y, 0.001);
  vec3 share = light(parts, at, ${LIMITS.parts.toFixed(3)});
  vec3 c = (share.r * left + share.g * middle + share.b * right) * texture(hue, at).rgb;
  c += light(lamp, at, ${LIMITS.lamp.toFixed(3)}) * beside.x;
  c += light(dusk, at, ${LIMITS.dusk.toFixed(3)}) * beside.y;
  c += light(sun, at, ${LIMITS.sun.toFixed(3)}) * beside.z;
  c *= 1.0 - over * 0.94;
  c = 1.0 - exp(-c);
  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-6)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
  float n = grain(gl_FragCoord.xy);
  shown = vec4(c + (n - 0.5) / 255.0, 1.0);
}`;

/// How strongly the television lights the room. Its light is evened out the way an eye in a dark room does: a dark scene
/// still shows the shelves, and a white one does not blind.
const GAIN = 2.6;
const EVENS = 0.45;

export function shining(shine: Shine): Shine {
  const mean = shine.reduce((sum, one) => sum + one, 0) / shine.length;
  const gain = GAIN * Math.max(mean, 0.004) ** -EVENS;
  return shine.map((one) => one * gain);
}

function built(gl: WebGL2RenderingContext, kind: number, text: string): WebGLShader {
  const one = gl.createShader(kind) as WebGLShader;
  gl.shaderSource(one, text);
  gl.compileShader(one);
  return one;
}

async function loaded(gl: WebGL2RenderingContext, address: string): Promise<WebGLTexture> {
  const answer = await fetch(address);
  if (!answer.ok) throw new Error(`${address} answers ${answer.status}`);
  const image = await createImageBitmap(await answer.blob(), { colorSpaceConversion: 'none' });
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, image);
  for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  image.close();
  return texture;
}

/// How much of a room's picture lies above what was rendered of it.
const beyond = (room: Extent) => (room.up - WIDE.up) / (room.up + room.down);

/// Opens the room on a canvas, or says why it cannot be drawn there: a page whose processor has to draw it is better off
/// with stills, unless it is asked for `anyway`, which only scripts do.
export async function openRoom(
  canvas: HTMLCanvasElement,
  files: Files,
  { tall, anyway = false }: { tall: boolean; anyway?: boolean },
  lost: () => void
): Promise<Room> {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    failIfMajorPerformanceCaveat: !anyway,
    preserveDrawingBuffer: true,
    powerPreference: 'low-power',
  });
  if (!gl) throw new Error('no WebGL 2');
  if (!anyway && lacksChip(gl)) throw new Error('no graphics chip');
  const made = gl.createProgram();
  gl.attachShader(made, built(gl, gl.VERTEX_SHADER, corner));
  gl.attachShader(made, built(gl, gl.FRAGMENT_SHADER, shader(tall ? beyond(TALL) : 0)));
  gl.linkProgram(made);
  const pictures = await Promise.all(PICTURES.map((name) => loaded(gl, files[name])));
  if (!gl.getProgramParameter(made, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(made) ?? 'the room has no shader');
  canvas.addEventListener('webglcontextlost', lost, { once: true });
  const spot = Object.fromEntries(
    [...PICTURES, 'left', 'middle', 'right', 'beside'].map((name) => [
      name,
      gl.getUniformLocation(made, name),
    ])
  );
  gl.useProgram(made);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(gl.getAttribLocation(made, 'at'), 2, gl.FLOAT, false, 0, 0);
  PICTURES.forEach((name, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, pictures[unit]);
    gl.uniform1i(spot[name], unit);
  });
  gl.enable(gl.SCISSOR_TEST);

  return {
    draw({ shine, beside }, [x, y, across, down] = [0, 0, 1, 1]) {
      const { width, height } = canvas;
      gl.viewport(0, 0, width, height);
      gl.scissor(
        Math.floor(x * width),
        Math.floor((1 - y - down) * height),
        Math.ceil(across * width) + 1,
        Math.ceil(down * height) + 1
      );
      const given = shining(shine);
      gl.uniform3f(spot.left, given[0], given[1], given[2]);
      gl.uniform3f(spot.middle, given[3], given[4], given[5]);
      gl.uniform3f(spot.right, given[6], given[7], given[8]);
      gl.uniform3f(spot.beside, beside[0], beside[1], beside[2]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    fit(width, height) {
      if (canvas.width === width && canvas.height === height) return;
      canvas.width = width;
      canvas.height = height;
    },
    end: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}
