import { program } from './gl';

/// Thin lines of light through space: the rings that count distance around the Earth, and the way a rock takes.
const drawn = `#version 300 es
precision highp float;
layout(location = 0) in vec3 from;
layout(location = 1) in vec3 to;
uniform vec2 uSize;
uniform float uWide;
out float side;
out float bright;
void main() {
  float end = float(gl_VertexID & 1), edge = float(gl_VertexID >> 1) * 2.0 - 1.0;
  vec2 way = to.xy - from.xy;
  way /= max(length(way), 1e-6);
  vec2 at = mix(from.xy, to.xy, end) + vec2(-way.y, way.x) * edge * uWide;
  side = edge;
  bright = mix(from.z, to.z, end);
  gl_Position = vec4(at * 2.0 * vec2(uSize.y / uSize.x, 1.0), 0.0, 1.0);
}`;

const light = `#version 300 es
precision highp float;
in float side;
in float bright;
uniform vec3 uTint;
out vec4 shown;
void main() { shown = vec4(uTint * bright * exp(-side * side * 2.6), 1.0); }`;

export interface Thread {
  /** Its points in the window, each with how bright it is there. */
  points: [number, number, number][];
  tint: [number, number, number];
  wide?: number;
}

export async function threads(gl: WebGL2RenderingContext) {
  const made = await program(gl, drawn, light);
  const shape = gl.createVertexArray();
  const store = gl.createBuffer();
  gl.bindVertexArray(shape);
  gl.bindBuffer(gl.ARRAY_BUFFER, store);
  for (const slot of [0, 1]) {
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, 3, gl.FLOAT, false, 12, slot * 12);
    gl.vertexAttribDivisor(slot, 1);
  }
  gl.bindVertexArray(null);
  return (list: Thread[], size: [number, number], grain: number) => {
    if (!list.length) return;
    made.use();
    gl.uniform2f(made.at('uSize'), ...size);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(shape);
    for (const { points, tint, wide = 1.3 } of list) {
      gl.bindBuffer(gl.ARRAY_BUFFER, store);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points.flat()), gl.DYNAMIC_DRAW);
      gl.uniform1f(made.at('uWide'), (wide * grain) / size[1]);
      gl.uniform3f(made.at('uTint'), ...tint);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, points.length - 1);
    }
    gl.bindVertexArray(null);
  };
}
