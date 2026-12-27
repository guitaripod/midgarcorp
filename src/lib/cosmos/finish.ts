import { bind, FULL, program, sheet, SHARED, type Sheet } from './gl';
import { INSIDE, PANE, setPane, type Pane } from './pane';

/// What makes a picture of numbers into one for the eye: what is brighter than white spills over into what is around
/// it, as in a lens, and the rest is brought into what a display can show.
const down = `#version 300 es
precision highp float;
out vec4 shown;
uniform sampler2D uFrom;
uniform vec2 uStep;
uniform float uFirst;
vec3 at(vec2 uv) { vec3 c = textureLod(uFrom, uv, 0.0).rgb; return uFirst > 0.5 ? c / (1.0 + max(max(c.r, c.g), c.b) * 0.12) : c; }
void main() {
  vec2 uv = gl_FragCoord.xy * uStep * 2.0;
  vec3 c = at(uv) * 0.125;
  c += (at(uv + uStep * vec2(-1, -1)) + at(uv + uStep * vec2(1, -1)) + at(uv + uStep * vec2(-1, 1)) + at(uv + uStep * vec2(1, 1))) * 0.125;
  c += (at(uv + uStep * vec2(-2, 0)) + at(uv + uStep * vec2(2, 0)) + at(uv + uStep * vec2(0, -2)) + at(uv + uStep * vec2(0, 2))) * 0.0625;
  c += (at(uv + uStep * vec2(-2, -2)) + at(uv + uStep * vec2(2, -2)) + at(uv + uStep * vec2(-2, 2)) + at(uv + uStep * vec2(2, 2))) * 0.03125;
  shown = vec4(c, 1.0);
}`;

const up = `#version 300 es
precision highp float;
out vec4 shown;
uniform sampler2D uFrom;
uniform vec2 uStep, uTo;
uniform float uPart;
void main() {
  vec2 uv = gl_FragCoord.xy * uTo;
  vec3 c = textureLod(uFrom, uv, 0.0).rgb * 4.0;
  c += (textureLod(uFrom, uv + uStep * vec2(1, 0), 0.0).rgb + textureLod(uFrom, uv - uStep * vec2(1, 0), 0.0).rgb
      + textureLod(uFrom, uv + uStep * vec2(0, 1), 0.0).rgb + textureLod(uFrom, uv - uStep * vec2(0, 1), 0.0).rgb) * 2.0;
  c += textureLod(uFrom, uv + uStep, 0.0).rgb + textureLod(uFrom, uv - uStep, 0.0).rgb
     + textureLod(uFrom, uv + uStep * vec2(1, -1), 0.0).rgb + textureLod(uFrom, uv + uStep * vec2(-1, 1), 0.0).rgb;
  shown = vec4(c / 16.0 * uPart, 1.0);
}`;

const last = `#version 300 es
${SHARED}${PANE}
out vec4 shown;
uniform sampler2D uFrom, uGlow;
uniform vec2 uSize;
uniform float uClock, uBloom, uLight, uCleared, uBare;
vec3 film(vec3 x) {
  x = max(x, 0.0) * uLight;
  float peak = max(max(x.r, x.g), max(x.b, 1e-5));
  float to = peak / (1.0 + peak) * (1.0 + peak / 16.0);
  vec3 c = x * to / peak;
  return mix(c, vec3(to), smoothstep(0.75, 4.0, peak) * 0.55);
}
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  if (uBare > 0.5) { shown = vec4(vec3(textureLod(uFrom, uv, 0.0).a), 1.0); return; }
  float own = uCleared > 0.0 ? 1.0 - uCleared * within((uv - 0.5) * vec2(uSize.x / uSize.y, 1.0)) : 1.0;
  vec3 c = textureLod(uFrom, uv, 0.0).rgb + textureLod(uGlow, uv, 0.0).rgb * uBloom * own;
  vec2 q = uv - 0.5;
  c *= 1.0 - 0.34 * smoothstep(0.18, 0.62, dot(q, q));
  c = film(c * 1.32);
  c = mix(12.92 * c, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  vec3 grit = dice(vec3(gl_FragCoord.xy, fract(uClock) * 977.0));
  shown = vec4(c + (grit.x + grit.y - 1.0) / 255.0, 1.0);
}`;

const STEPS = 6;

/// With `bare` the picture says how much of each point something solid covers, white on black, and not how it looks.
export async function finish(gl: WebGL2RenderingContext, bare = false) {
  const [less, more, end] = await Promise.all([
    program(gl, FULL, down),
    program(gl, FULL, up),
    program(gl, FULL, last),
  ]);
  let from: Sheet | undefined;
  let steps: Sheet[] = [];

  const drop = ({ frame, image }: Sheet) => {
    gl.deleteFramebuffer(frame);
    gl.deleteTexture(image);
  };

  return {
    /// The sheet everything is drawn on, made anew when the window has another size.
    begin(width: number, height: number): Sheet {
      if (from?.width !== width || from.height !== height) {
        if (from) [from, ...steps].forEach(drop);
        from = sheet(gl, width, height, true);
        steps = [];
        let [w, h] = [width, height];
        for (let i = 0; i < STEPS && Math.min(w, h) > 8; i++) {
          w = Math.max(w >> 1, 1);
          h = Math.max(h >> 1, 1);
          steps.push(sheet(gl, w, h));
        }
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, from.frame);
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, bare ? 0 : 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return from;
    },
    /// Goes back to the sheet after something else was drawn on.
    again() {
      if (!from) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, from.frame);
      gl.viewport(0, 0, from.width, from.height);
    },
    /// Shows the sheet. What spills over from around the pane is kept out of it by `cleared`: a screen does not glow
    /// with what stands behind it.
    end(clock: number, light: number, full: WebGLVertexArrayObject, pane?: Pane, cleared = 0) {
      if (!from) return;
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(full);
      less.use();
      gl.uniform1i(less.at('uFrom'), 0);
      let source = from;
      steps.forEach((step, i) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER, step.frame);
        gl.viewport(0, 0, step.width, step.height);
        bind(gl, 0, source.image);
        gl.uniform2f(less.at('uStep'), 1 / source.width, 1 / source.height);
        gl.uniform1f(less.at('uFirst'), i ? 0 : 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        source = step;
      });
      more.use();
      gl.uniform1i(more.at('uFrom'), 0);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      for (let i = steps.length - 1; i > 0; i--) {
        const [small, large] = [steps[i], steps[i - 1]];
        gl.bindFramebuffer(gl.FRAMEBUFFER, large.frame);
        gl.viewport(0, 0, large.width, large.height);
        bind(gl, 0, small.image);
        gl.uniform2f(more.at('uStep'), 1 / small.width, 1 / small.height);
        gl.uniform2f(more.at('uTo'), 1 / large.width, 1 / large.height);
        gl.uniform1f(more.at('uPart'), 0.86);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, from.width, from.height);
      end.use();
      bind(gl, 0, from.image);
      bind(gl, 1, steps[0].image);
      gl.uniform1i(end.at('uFrom'), 0);
      gl.uniform1i(end.at('uGlow'), 1);
      gl.uniform2f(end.at('uSize'), from.width, from.height);
      gl.uniform1f(end.at('uClock'), clock);
      gl.uniform1f(end.at('uBloom'), 1 / steps.length);
      gl.uniform1f(end.at('uLight'), light);
      gl.uniform1f(end.at('uBare'), bare ? 1 : 0);
      setPane(gl, end, pane, INSIDE);
      gl.uniform1f(end.at('uCleared'), pane ? cleared : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(null);
    },
  };
}
