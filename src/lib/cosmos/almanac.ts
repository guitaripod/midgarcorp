/// Where the sky stands over a place at a moment: the turn of the stars, the Sun, the Moon and the planets the eye
/// can see. The orbits are Paul Schlyter's, right to a few minutes of arc, which is less than a pixel here.

export type Turn = [number, number, number, number, number, number, number, number, number];

const DEG = Math.PI / 180;
const sin = (d: number) => Math.sin(d * DEG);
const cos = (d: number) => Math.cos(d * DEG);
const atan2 = (y: number, x: number) => Math.atan2(y, x) / DEG;
const round = (d: number) => ((d % 360) + 360) % 360;

/// Days since the last day of 1999, as the orbits below count them.
const days = (when: Date) => when.getTime() / 86400000 - 10956;

/// The angle the sky has turned over Greenwich, in degrees.
export function sidereal(when: Date): number {
  return round(280.46061837 + 360.98564736629 * (when.getTime() / 86400000 - 10957.5));
}

interface Orbit {
  node: number[];
  lean: number[];
  reach: number[];
  size: number[];
  squeeze: number[];
  gone: number[];
}

const ORBITS: Record<string, Orbit> = {
  Mercury: {
    node: [48.3313, 3.24587e-5],
    lean: [7.0047, 5e-8],
    reach: [29.1241, 1.01444e-5],
    size: [0.387098, 0],
    squeeze: [0.205635, 5.59e-10],
    gone: [168.6562, 4.0923344368],
  },
  Venus: {
    node: [76.6799, 2.4659e-5],
    lean: [3.3946, 2.75e-8],
    reach: [54.891, 1.38374e-5],
    size: [0.72333, 0],
    squeeze: [0.006773, -1.302e-9],
    gone: [48.0052, 1.6021302244],
  },
  Mars: {
    node: [49.5574, 2.11081e-5],
    lean: [1.8497, -1.78e-8],
    reach: [286.5016, 2.92961e-5],
    size: [1.523688, 0],
    squeeze: [0.093405, 2.516e-9],
    gone: [18.6021, 0.5240207766],
  },
  Jupiter: {
    node: [100.4542, 2.76854e-5],
    lean: [1.303, -1.557e-7],
    reach: [273.8777, 1.64505e-5],
    size: [5.20256, 0],
    squeeze: [0.048498, 4.469e-9],
    gone: [19.895, 0.0830853001],
  },
  Saturn: {
    node: [113.6634, 2.3898e-5],
    lean: [2.4886, -1.081e-7],
    reach: [339.3939, 2.97661e-5],
    size: [9.55475, 0],
    squeeze: [0.055546, -9.499e-9],
    gone: [316.967, 0.0334442282],
  },
};

const at = ([a, b]: number[], d: number) => a + b * d;

/// The angle from the middle of an orbit and the distance, from how far along it a body is.
function along(gone: number, squeeze: number, size: number): [number, number] {
  let turned = gone + (squeeze / DEG) * sin(gone) * (1 + squeeze * cos(gone));
  for (let i = 0; i < 6; i++)
    turned -= (turned - (squeeze / DEG) * sin(turned) - gone) / (1 - squeeze * cos(turned));
  const x = size * (cos(turned) - squeeze);
  const y = size * Math.sqrt(1 - squeeze * squeeze) * sin(turned);
  return [atan2(y, x), Math.hypot(x, y)];
}

/// A place in the sky as a direction: x to the spring point, z to the north pole.
const placed = (x: number, y: number, z: number, d: number): [number, number, number] => {
  const lean = 23.4393 - 3.563e-7 * d;
  const long = Math.hypot(x, y, z);
  return [x / long, (y * cos(lean) - z * sin(lean)) / long, (y * sin(lean) + z * cos(lean)) / long];
};

function sunAt(d: number) {
  const squeeze = 0.016709 - 1.151e-9 * d;
  const reach = 282.9404 + 4.70935e-5 * d;
  const [angle, far] = along(round(356.047 + 0.9856002585 * d), squeeze, 1);
  return { long: angle + reach, far, x: far * cos(angle + reach), y: far * sin(angle + reach) };
}

export interface Wanderer {
  name: string;
  /// Its direction among the stars.
  to: [number, number, number];
  /// How bright it is, as astronomers count: less is brighter.
  shine: number;
  /// Its colour, as a star's.
  tint: number;
  /// How far it is, in kilometres.
  far?: number;
}

const SUN = 149597870.7;

/// The Sun, the Moon and the five planets the eye can see, where they are at a moment.
export function wanderers(when: Date): {
  sun: Wanderer;
  moon: Wanderer & { lit: number };
  planets: Wanderer[];
} {
  const d = days(when);
  const sun = sunAt(d);
  const planets = Object.entries(ORBITS).map(([name, orbit]): Wanderer => {
    const [angle, far] = along(round(at(orbit.gone, d)), at(orbit.squeeze, d), at(orbit.size, d));
    const [node, lean, u] = [at(orbit.node, d), at(orbit.lean, d), angle + at(orbit.reach, d)];
    const x = far * (cos(node) * cos(u) - sin(node) * sin(u) * cos(lean)) + sun.x;
    const y = far * (sin(node) * cos(u) + cos(node) * sin(u) * cos(lean)) + sun.y;
    const z = far * sin(u) * sin(lean);
    const away = Math.hypot(x, y, z);
    const turned =
      Math.acos((far * far + away * away - sun.far * sun.far) / (2 * far * away)) / DEG;
    const own: Record<string, number> = {
      Mercury: -0.36 + 0.027 * turned + 2.2e-13 * turned ** 6,
      Venus: -4.34 + 0.013 * turned + 4.2e-7 * turned ** 3,
      Mars: -1.51 + 0.016 * turned,
      Jupiter: -9.25 + 0.014 * turned,
      Saturn: -9.0 + 0.044 * turned,
    };
    const tint = { Mercury: 0.9, Venus: 0.7, Mars: 1.6, Jupiter: 0.75, Saturn: 0.95 }[name] ?? 0.8;
    return {
      name,
      to: placed(x, y, z, d),
      shine: own[name] + 5 * Math.log10(far * away),
      tint,
      far: away * SUN,
    };
  });

  const node = 125.1228 - 0.0529538083 * d;
  const reach = 318.0634 + 0.1643573223 * d;
  const gone = round(115.3654 + 13.0649929509 * d);
  const [angle, far] = along(gone, 0.0549, 60.2666);
  const u = angle + reach;
  const mx = far * (cos(node) * cos(u) - sin(node) * sin(u) * cos(5.1454));
  const my = far * (sin(node) * cos(u) + cos(node) * sin(u) * cos(5.1454));
  const mz = far * sin(u) * sin(5.1454);
  const ms = round(356.047 + 0.9856002585 * d);
  const apart = gone + reach + node - sun.long;
  const from = gone + reach;
  const long =
    atan2(my, mx) -
    1.274 * sin(gone - 2 * apart) +
    0.658 * sin(2 * apart) -
    0.186 * sin(ms) -
    0.059 * sin(2 * gone - 2 * apart) -
    0.057 * sin(gone - 2 * apart + ms) +
    0.053 * sin(gone + 2 * apart) +
    0.046 * sin(2 * apart - ms) +
    0.041 * sin(gone - ms) -
    0.035 * sin(apart);
  const up = atan2(mz, Math.hypot(mx, my)) - 0.173 * sin(from - 2 * apart);
  const moon = placed(cos(long) * cos(up), sin(long) * cos(up), sin(up), d);
  const day = placed(sun.x, sun.y, 0, d);
  const off = Math.acos(moon[0] * day[0] + moon[1] * day[1] + moon[2] * day[2]);
  return {
    sun: { name: 'Sun', to: day, shine: -26.7, tint: 0.65 },
    moon: { name: 'Moon', to: moon, shine: -12, tint: 0.7, lit: (1 - Math.cos(off)) / 2 },
    planets,
  };
}

/// The turn from directions among the stars to a window that looks `az` degrees east of north and `alt` up, over a
/// place: x right, y up, z ahead. The rows of the turn, as a shader's matrix takes its columns the other way.
export function look(when: Date, lat: number, lon: number, az: number, alt: number): Turn {
  const turned = sidereal(when) + lon;
  const east = [-sin(turned), cos(turned), 0];
  const north = [-sin(lat) * cos(turned), -sin(lat) * sin(turned), cos(lat)];
  const up = [cos(lat) * cos(turned), cos(lat) * sin(turned), sin(lat)];
  const mixed = (e: number, n: number, u: number) =>
    [0, 1, 2].map((i) => e * east[i] + n * north[i] + u * up[i]);
  return [
    ...mixed(cos(az), -sin(az), 0),
    ...mixed(-sin(alt) * sin(az), -sin(alt) * cos(az), cos(alt)),
    ...mixed(cos(alt) * sin(az), cos(alt) * cos(az), sin(alt)),
  ] as Turn;
}

/// How high over the horizon a direction among the stars stands, and which way.
export function stands(when: Date, lat: number, lon: number, to: readonly number[]) {
  const [e, u, n] = [0, 3, 6].map((row) => {
    const turn = look(when, lat, lon, 0, 0);
    return turn[row] * to[0] + turn[row + 1] * to[1] + turn[row + 2] * to[2];
  });
  return { alt: Math.asin(Math.max(-1, Math.min(1, u))) / DEG, az: round(atan2(e, n)) };
}

export const direction = (ra: number, dec: number): [number, number, number] => [
  cos(dec) * cos(ra),
  cos(dec) * sin(ra),
  sin(dec),
];
