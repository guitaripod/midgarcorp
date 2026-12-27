import { bind, FULL, program, SHARED } from './gl';

/// The Moon as a small ball, lit from where the Sun stands.
const lit = `#version 300 es
${SHARED}
out vec4 shown;
uniform vec2 uSize, uAt;
uniform float uRound, uFade, uLight, uTurned;
uniform vec3 uSun;
uniform sampler2D uSkin;
void main() {
  vec2 p = ((gl_FragCoord.xy - uSize * 0.5) / uSize.y - uAt) / uRound;
  float r = length(p), px = 1.0 / (uSize.y * uRound);
  if (r > 1.0 + px * 2.0) discard;
  vec3 n = vec3(p, sqrt(max(1.0 - r * r, 0.0)));
  vec2 q = vec2(cos(uTurned) * p.x + sin(uTurned) * p.y, cos(uTurned) * p.y - sin(uTurned) * p.x);
  float wide = float(textureSize(uSkin, 0).x);
  vec3 skin = textureLod(uSkin, vec2(q.x, -q.y) * 0.495 + 0.5, max(0.0, log2(wide * px * 0.5))).rgb;
  float day = smoothstep(-0.02, 0.16, dot(n, uSun)) * (0.62 + 0.38 * max(dot(n, uSun), 0.0));
  vec3 c = skin * (day * uLight + vec3(0.006, 0.009, 0.014) * uLight);
  float a = smoothstep(1.0 + px, 1.0 - px, r);
  shown = vec4(c * a, a) * uFade;
}`;

export interface Ball {
  at: [number, number];
  round: number;
  sun: [number, number, number];
  light: number;
  fade: number;
  /** How far its north is turned from straight up, to the left. */
  turned?: number;
}

export async function ball(gl: WebGL2RenderingContext, full: WebGLVertexArrayObject) {
  const made = await program(gl, FULL, lit);
  return (how: Ball, skin: WebGLTexture, size: [number, number]) => {
    if (how.fade < 0.003) return;
    made.use();
    gl.uniform2f(made.at('uSize'), ...size);
    gl.uniform2f(made.at('uAt'), ...how.at);
    gl.uniform1f(made.at('uRound'), how.round);
    gl.uniform1f(made.at('uFade'), how.fade);
    gl.uniform1f(made.at('uLight'), how.light);
    gl.uniform1f(made.at('uTurned'), how.turned ?? 0);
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
