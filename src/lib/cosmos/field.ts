import { bind, FULL, program, SHARED } from './gl';

/// Deep space: galaxies that Webb photographed, one by one cut out of its first deep field, standing in space as far
/// as one can see. The eye flies on between them and never comes to an end.
const MANY = 3400;
const LONG = 26;

const strewn = `#version 300 es
${SHARED}
uniform vec2 uSize, uDrift;
uniform float uFly, uGrain, uFocal, uTall;
out vec2 uv;
out vec3 tint;
out float soft;
out vec2 corner;
void main() {
  float id = float(gl_InstanceID);
  vec3 h = dice(vec3(id, 1.0, 3.0)), g = dice(vec3(id, 2.0, 9.0)), m = dice(vec3(id, 5.0, 4.0));
  float z = mod(h.z * ${LONG}.0 - uFly, ${LONG}.0) + 0.02;
  float reach = 1.0 + z * 0.92;
  vec2 at = (h.xy - 0.5) * vec2(3.4, 2.3) * reach * 1.35 - uDrift * (1.0 + z * 0.1);
  float hole = 0.52;
  float r0 = length(at);
  at *= max(1.0, hole / max(r0, 1e-3) * smoothstep(3.0, 0.0, z));
  vec2 p = at / z * uFocal;
  float size = (0.040 + 0.170 * g.x * g.x * g.x * g.x) / z * uFocal * 1.7;
  float px = size * uSize.y;
  float least = 1.5 * uGrain;
  float grown = max(px, least);
  corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) - 0.5;
  float a = g.y * 2.0 * PI + uFly * 0.02 * (g.z - 0.5), c = cos(a), s = sin(a);
  vec2 q = vec2(c * corner.x - s * corner.y, s * corner.x + c * corner.y) * grown / uSize.y;
  float cell = floor(m.x * 61.0);
  if (cell == 38.0 || cell == 36.0 || cell == 45.0 || cell == 49.0) cell = 9.0 + floor(m.y * 20.0);
  uv = (vec2(mod(cell, 8.0), floor(cell / 8.0)) + 0.5 + corner * vec2(1.0, -1.0) * 0.96) / 8.0;
  soft = smoothstep(7.0, 2.5, px / uGrain);
  float red = clamp(z / ${LONG}.0, 0.0, 1.0);
  vec3 dot3 = mix(vec3(1.0, 0.90, 0.78), vec3(1.0, 0.56, 0.32), red * red + 0.3 * (m.z - 0.5));
  if (m.z > 0.80) dot3 = vec3(0.62, 0.76, 1.0);
  float dim = pow(min(px / least, 1.0), 1.2);
  float fog = smoothstep(${LONG}.0, ${LONG}.0 * 0.66, z) * smoothstep(0.10, 0.50, z);
  tint = mix(vec3(1.0), dot3, soft) * dim * fog * (0.55 + 0.9 * m.y);
  gl_Position = vec4((p + q) * 2.0 * vec2(uSize.y / uSize.x, 1.0), 0.0, 1.0);
}`;

const beyond = `#version 300 es
${SHARED}
out vec4 shown;
uniform vec2 uSize, uDrift;
uniform float uFly, uFade;
uniform sampler2D uDeep;
void main() {
  vec2 p = (gl_FragCoord.xy - uSize * 0.5) / uSize.y;
  float cover = max(1.0, uSize.x / uSize.y);
  vec2 at = p / cover * 0.80 + uDrift * 0.4 + vec2(0.03 * sin(uFly * 0.031), 0.03 * cos(uFly * 0.027));
  vec3 c = textureLod(uDeep, vec2(at.x, -at.y) + 0.5, 0.0).rgb;
  c = max(c - 0.0085, 0.0);
  shown = vec4((c * 0.85 + c * c * 1.6) * uFade, 1.0);
}`;

const galaxy = `#version 300 es
precision highp float;
in vec2 uv;
in vec3 tint;
in float soft;
in vec2 corner;
uniform sampler2D uSheet;
uniform float uFade, uBlur;
out vec4 shown;
void main() {
  vec3 c = texture(uSheet, uv).rgb;
  c = c * 1.5 + c * c * 2.2;
  float r = dot(corner, corner) * 4.0;
  vec3 dot3 = vec3(exp(-r * 2.6) * 0.95);
  shown = vec4(mix(c, dot3, soft) * tint * uFade, 1.0);
}`;

export interface Field {
  /** How far the eye has flown, and how far it has moved aside. */
  fly: number;
  drift: [number, number];
  focal: number;
  fade: number;
}

export async function field(gl: WebGL2RenderingContext, full: WebGLVertexArrayObject) {
  const [made, far] = await Promise.all([program(gl, strewn, galaxy), program(gl, FULL, beyond)]);
  const empty = gl.createVertexArray();
  return (
    how: Field,
    { sheet, deep }: { sheet: WebGLTexture; deep: WebGLTexture },
    size: [number, number],
    grain: number
  ) => {
    if (how.fade < 0.003) return;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    far.use();
    gl.uniform2f(far.at('uSize'), ...size);
    gl.uniform2f(far.at('uDrift'), ...how.drift);
    gl.uniform1f(far.at('uFly'), how.fly);
    gl.uniform1f(far.at('uFade'), how.fade);
    bind(gl, 0, deep);
    gl.uniform1i(far.at('uDeep'), 0);
    gl.bindVertexArray(full);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    made.use();
    gl.uniform2f(made.at('uSize'), ...size);
    gl.uniform2f(made.at('uDrift'), ...how.drift);
    gl.uniform1f(made.at('uFly'), how.fly);
    gl.uniform1f(made.at('uFocal'), how.focal);
    gl.uniform1f(made.at('uGrain'), grain);
    gl.uniform1f(made.at('uFade'), how.fade);
    bind(gl, 0, sheet);
    gl.uniform1i(made.at('uSheet'), 0);
    gl.bindVertexArray(empty);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, MANY);
    gl.bindVertexArray(null);
  };
}
