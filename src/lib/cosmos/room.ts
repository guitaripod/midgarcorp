import { bind, FULL, program, SHARED } from './gl';

/// A dark living room with a television in it (`scripts/solarbeam-stage/room.py`). What lights the room is the picture
/// on the television and nothing else: the room was rendered once for each third of the screen, and each third here
/// shines in the colours it shows.
export const TELEVISION = {
  left: 0.37316,
  right: 0.62684,
  middle: 0.44853,
  high: 0.20986,
  shape: 1.470588,
};

const lit = `#version 300 es
${SHARED}
out vec4 shown;
uniform vec2 uSize, uAt;
uniform float uTall, uLight, uFade, uDeep, uNight;
uniform sampler2D uParts, uDark, uShow;
void main() {
  vec2 p = ((gl_FragCoord.xy - uSize * 0.5) / uSize.y - uAt) / uTall;
  vec2 q = vec2(p.x / 1.7777778 + 0.5, p.y + 0.5);
  vec2 px = vec2(1.0 / 1.7777778, 1.0) / (uSize.y * uTall);
  vec2 in2 = smoothstep(-px, px, q) * smoothstep(-px, px, 1.0 - q);
  float screen = in2.x * in2.y;
  vec2 uv = vec2(0.5 + p.x * ${(TELEVISION.high / TELEVISION.shape).toFixed(6)}, ${TELEVISION.middle} - p.y * ${TELEVISION.high});
  vec3 parts = texture(uParts, uv).rgb;
  float dark = texture(uDark, uv).r;
  vec3 left = textureLod(uShow, vec2(1.0 / 6.0, 0.5), uDeep).rgb;
  vec3 middle = textureLod(uShow, vec2(0.5, 0.5), uDeep).rgb;
  vec3 right = textureLod(uShow, vec2(5.0 / 6.0, 0.5), uDeep).rgb;
  vec3 c = (parts.r * left + parts.g * middle + parts.b * right) * uLight;
  c += dark * vec3(0.30, 0.42, 0.72) * uNight;
  c = mix(c, texture(uShow, q).rgb, screen);
  shown = vec4(c, 1.0) * uFade;
}`;

export interface Room {
  /** The middle of the television in the window, and how high it stands, in window heights. */
  at: [number, number];
  tall: number;
  light: number;
  /** How much of the night outside comes in. */
  night: number;
  fade: number;
}

export async function room(gl: WebGL2RenderingContext, full: WebGLVertexArrayObject) {
  const made = await program(gl, FULL, lit);
  return (
    how: Room,
    {
      parts,
      dark,
      show,
      deep,
    }: { parts: WebGLTexture; dark: WebGLTexture; show: WebGLTexture; deep: number },
    size: [number, number]
  ) => {
    if (how.fade < 0.003) return;
    made.use();
    gl.uniform2f(made.at('uSize'), ...size);
    gl.uniform2f(made.at('uAt'), ...how.at);
    gl.uniform1f(made.at('uTall'), how.tall);
    gl.uniform1f(made.at('uLight'), how.light);
    gl.uniform1f(made.at('uNight'), how.night);
    gl.uniform1f(made.at('uFade'), how.fade);
    gl.uniform1f(made.at('uDeep'), deep);
    [parts, dark, show].forEach((image, unit) => bind(gl, unit, image));
    ['uParts', 'uDark', 'uShow'].forEach((name, unit) => gl.uniform1i(made.at(name), unit));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(full);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  };
}
