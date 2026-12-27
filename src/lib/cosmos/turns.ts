import type { Turn } from './almanac';

type Quad = [number, number, number, number];

function quad(m: Turn): Quad {
  const [a, b, c, d, e, f, g, h, i] = m;
  const t = a + e + i;
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    return [(h - f) / s, (c - g) / s, (d - b) / s, s / 4];
  }
  if (a > e && a > i) {
    const s = Math.sqrt(1 + a - e - i) * 2;
    return [s / 4, (b + d) / s, (c + g) / s, (h - f) / s];
  }
  if (e > i) {
    const s = Math.sqrt(1 + e - a - i) * 2;
    return [(b + d) / s, s / 4, (f + h) / s, (c - g) / s];
  }
  const s = Math.sqrt(1 + i - a - e) * 2;
  return [(c + g) / s, (f + h) / s, s / 4, (d - b) / s];
}

/// The turn that lies `k` of the shortest way from one turn to another.
export function halfway(from: Turn, to: Turn, k: number): Turn {
  if (k <= 0) return from;
  if (k >= 1) return to;
  const a = quad(from);
  let b = quad(to);
  let dot = a.reduce((sum, v, i) => sum + v * b[i], 0);
  if (dot < 0) {
    b = b.map((v) => -v) as Quad;
    dot = -dot;
  }
  const angle = Math.acos(Math.min(dot, 1));
  const [p, q] =
    angle < 1e-4
      ? [1 - k, k]
      : [Math.sin((1 - k) * angle) / Math.sin(angle), Math.sin(k * angle) / Math.sin(angle)];
  const [x, y, z, w] = a.map((v, i) => v * p + b[i] * q);
  return [
    1 - 2 * (y * y + z * z),
    2 * (x * y - z * w),
    2 * (x * z + y * w),
    2 * (x * y + z * w),
    1 - 2 * (x * x + z * z),
    2 * (y * z - x * w),
    2 * (x * z - y * w),
    2 * (y * z + x * w),
    1 - 2 * (x * x + y * y),
  ];
}
