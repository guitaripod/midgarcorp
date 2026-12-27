import { direction, look, stands, wanderers, type Turn } from './cosmos/almanac';
import type { Figure } from './cosmos/dome';
import { brightest, darkness, placed, type Tonight, type Zones } from './cosmos/tonight';

/// The star wheel at the head of Solar Beam's tour: the paper instrument that shows the sky over a place at any hour,
/// drawn for the reader's own. Its middle is the point straight overhead and its edge the horizon, so east is on the
/// left, as it is for whoever holds it over their head. The ring of hours turns with the sky.

const TAU = Math.PI * 2;
const DAY = 86400000;
const HOUR = 3600000;

/// How much of the wheel the sky takes, the ring of the compass and the ring of the hours, from its middle outwards.
const [SKY, POINTS, HOURS] = [0.8, 0.88, 1];

/// The figures whose names stand on the wheel where there is room, the ones most people look for first.
const NAMED =
  'Ori UMa Cas Sco Cyg Leo Tau Gem Cru Cen Sgr Lyr Aql Peg And Per Aur Boo CMa Vir Her UMi Dra Cep Car Eri Cet Psc Aqr Oph Hya Gru CrB'.split(
    ' '
  );

type Place = Pick<Tonight, 'place' | 'lat' | 'lon'>;

interface Star {
  to: number[];
  wide: number;
  tint: string;
}

const mixed = (a: number[], b: number[], part: number) =>
  a.map((from, i) => from + (b[i] - from) * Math.max(0, Math.min(1, part)));
const rgb = (c: number[], alpha = 1) =>
  `rgb(${c.map((part) => Math.round(part)).join(' ')} / ${alpha.toFixed(3)})`;

/// The sky's own colour, in the middle of the wheel and at its edge, by how high the Sun stands.
export function hue(sun: number): { middle: number[]; edge: number[]; stars: number } {
  const [night, dusk, day] = [
    [
      [15, 27, 54],
      [7, 13, 30],
    ],
    [
      [44, 66, 118],
      [120, 96, 112],
    ],
    [
      [74, 136, 205],
      [150, 192, 228],
    ],
  ];
  const [from, to, part] = sun < -3 ? [night, dusk, (sun + 16) / 13] : [dusk, day, (sun + 3) / 11];
  return {
    middle: mixed(from[0], to[0], part),
    edge: mixed(from[1], to[1], part),
    stars: Math.max(0, Math.min(1, (-2 - sun) / 11)),
  };
}

/// Where a direction among the stars stands on the wheel, from its middle in parts of the sky's width, x to the right
/// and y down, and how high it is. Nothing far under the horizon.
export function onWheel(turn: Turn, to: readonly number[]): [number, number, number] | undefined {
  const [x, y, z] = [0, 3, 6].map(
    (row) => turn[row] * to[0] + turn[row + 1] * to[1] + turn[row + 2] * to[2]
  );
  return z < -0.35 ? undefined : [-x / (1 + z), y / (1 + z), z];
}

/// How the ring of hours stands at a moment, in turns of the wheel: with the sky, which goes the other way round in
/// the southern half of the world.
const ringTurn = (minutes: number, lat: number) => ((lat < 0 ? 1 : -1) * minutes) / 1440;

export interface Wheel {
  place: string;
  /** Minutes past midnight, where the reader is. */
  readonly minutes: number;
  turnTo(minutes: number): void;
}

/// Starts the wheel on a canvas and tells `told` whenever it stands at another moment.
export async function startWheel(
  canvas: HTMLCanvasElement,
  file: (name: string) => string,
  told: (moment: Date, place: string, now: boolean) => void,
  font: string
): Promise<Wheel> {
  const [bytes, figures, zones] = await Promise.all([
    fetch(file('stars.bin')).then((answer) => answer.arrayBuffer()),
    fetch(file('figures.json')).then((answer) => answer.json() as Promise<Figure[]>),
    fetch(file('zones.json')).then((answer) => answer.json() as Promise<Zones>),
  ]);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  const place: Place = placed(zones, zone, new Date().getTimezoneOffset());
  const view = new DataView(bytes);
  const stars = brightest(bytes, 5.1).map(({ to, shine }, i): Star => {
    const warm = view.getUint8(i * 6 + 5) / 100 - 0.4;
    return {
      to,
      wide: 0.0062 * Math.pow(10, -0.13 * Math.max(shine, -1.4)) + 0.0012,
      tint: warm > 1.1 ? '255 214 170' : warm > 0.55 ? '255 240 216' : '226 236 255',
    };
  });
  const lines = figures.flatMap(({ lines }) =>
    lines.map((row) =>
      Array.from({ length: row.length / 2 }, (_, i) => direction(row[2 * i], row[2 * i + 1]))
    )
  );
  const names = NAMED.flatMap((id) => figures.filter((figure) => figure.id === id)).map(
    ({ name, at }) => ({ name, to: direction(...at) })
  );
  const pen = canvas.getContext('2d') as CanvasRenderingContext2D;
  const midnight = () => new Date(new Date().setHours(0, 0, 0, 0)).getTime();

  const night = darkness(new Date(), place.lat, place.lon);
  let moment = night.when.getTime();
  let day = midnight() + (moment >= midnight() + DAY ? DAY : 0);

  /// The sheet the sky is printed on, and everything on it at this moment.
  function sky(half: number, turn: Turn, when: Date) {
    const radius = half * SKY;
    const { sun, moon, planets } = wanderers(when);
    const { alt } = stands(when, place.lat, place.lon, sun.to);
    const { middle, edge, stars: seen } = hue(alt);
    pen.save();
    pen.beginPath();
    pen.arc(0, 0, radius, 0, TAU);
    pen.clip();
    const sheet = pen.createRadialGradient(0, 0, 0, 0, 0, radius);
    sheet.addColorStop(0, rgb(middle));
    sheet.addColorStop(0.7, rgb(mixed(middle, edge, 0.45)));
    sheet.addColorStop(1, rgb(edge));
    pen.fillStyle = sheet;
    pen.fillRect(-radius, -radius, 2 * radius, 2 * radius);

    const day = onWheel(turn, sun.to);
    if (day && alt > -14) {
      const [x, y] = [day[0] * radius, day[1] * radius];
      const glow = pen.createRadialGradient(x, y, 0, x, y, radius * 0.95);
      const warm = alt < 8 ? [255, 164, 92] : [255, 246, 222];
      const strong = alt < -4 ? (alt + 14) / 10 : 1;
      glow.addColorStop(0, rgb(warm, 0.75 * strong));
      glow.addColorStop(0.35, rgb(warm, 0.22 * strong));
      glow.addColorStop(1, rgb(warm, 0));
      pen.fillStyle = glow;
      pen.fillRect(-radius, -radius, 2 * radius, 2 * radius);
    }

    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    pen.lineWidth = Math.max(1, half * 0.0028);
    pen.strokeStyle = rgb([134, 176, 240], 0.12 + 0.5 * seen);
    for (const row of lines) {
      pen.beginPath();
      let drawing = false;
      for (const to of row) {
        const at = onWheel(turn, to);
        if (at && drawing) pen.lineTo(at[0] * radius, at[1] * radius);
        else if (at) pen.moveTo(at[0] * radius, at[1] * radius);
        drawing = !!at;
      }
      pen.stroke();
    }

    for (const { to, wide, tint } of stars) {
      const at = onWheel(turn, to);
      if (!at || at[2] < 0) continue;
      pen.fillStyle = `rgb(${tint} / ${(seen * Math.min(1, 0.35 + at[2] * 6)).toFixed(3)})`;
      pen.beginPath();
      pen.arc(at[0] * radius, at[1] * radius, Math.max(0.45, wide * half), 0, TAU);
      pen.fill();
    }

    const size = Math.max(10.5, half * 0.041);
    const taken: [number, number, number][] = [];
    const write = (text: string, x: number, y: number, colour: string, weight = 400) => {
      pen.font = `${weight} ${size}px ${font}`;
      const wide = pen.measureText(text).width / 2 + 5;
      if (Math.hypot(Math.abs(x) + wide, y) > radius * 0.985) return;
      if (taken.some(([a, b, c]) => Math.abs(x - a) < wide + c && Math.abs(y - b) < size * 1.35))
        return;
      taken.push([x, y, wide]);
      pen.fillStyle = colour;
      pen.fillText(text, x, y);
    };
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    const dot = (to: readonly number[], wide: number, colour: string) => {
      const at = onWheel(turn, to);
      if (!at || at[2] < 0) return undefined;
      pen.fillStyle = colour;
      pen.beginPath();
      pen.arc(at[0] * radius, at[1] * radius, wide * half, 0, TAU);
      pen.fill();
      return at;
    };
    if (alt > -1) {
      const at = dot(sun.to, 0.024, 'rgb(255 250 232)');
      if (at) write('Sun', at[0] * radius, at[1] * radius + half * 0.055, 'rgb(255 255 255)', 500);
    }
    const lit = onWheel(turn, moon.to);
    if (lit && lit[2] > 0) {
      moonAt(lit[0] * radius, lit[1] * radius, half * 0.021, moon.lit, turn, sun.to, moon.to);
      write('Moon', lit[0] * radius, lit[1] * radius + half * 0.05, 'rgb(255 255 255 / 0.95)', 500);
    }
    for (const { name, to, shine } of planets) {
      if (shine > 2.5 || (alt > -5 && shine > -1.5)) continue;
      const at = dot(to, 0.0105, 'rgb(255 188 96)');
      if (at) write(name, at[0] * radius, at[1] * radius + half * 0.041, 'rgb(255 206 140)', 500);
    }
    if (seen > 0.25)
      for (const { name, to } of names) {
        const at = onWheel(turn, to);
        if (at && at[2] > 0.1)
          write(name, at[0] * radius, at[1] * radius, rgb([190, 208, 240], 0.86 * seen));
      }
    pen.restore();

    const pin = onWheel(turn, [0, 0, place.lat < 0 ? -1 : 1]);
    if (pin) {
      pen.beginPath();
      pen.arc(pin[0] * radius, pin[1] * radius, half * 0.0105, 0, TAU);
      pen.lineWidth = Math.max(1.2, half * 0.004);
      pen.strokeStyle = 'rgb(255 180 84)';
      pen.stroke();
    }
  }

  /// The Moon in its phase, its lit side towards the Sun.
  function moonAt(
    x: number,
    y: number,
    wide: number,
    lit: number,
    turn: Turn,
    sun: readonly number[],
    moon: readonly number[]
  ) {
    const along = sun.map((part, i) => moon[i] * 0.98 + part * 0.02);
    const to = onWheel(turn, along) ?? [0, 0, 0];
    const from = onWheel(turn, moon) ?? [0, 0, 0];
    pen.save();
    pen.translate(x, y);
    pen.rotate(Math.atan2(to[1] - from[1], to[0] - from[0]));
    pen.fillStyle = 'rgb(86 98 122)';
    pen.beginPath();
    pen.arc(0, 0, wide, 0, TAU);
    pen.fill();
    pen.fillStyle = 'rgb(250 247 236)';
    pen.beginPath();
    pen.arc(0, 0, wide, -Math.PI / 2, Math.PI / 2);
    pen.ellipse(0, 0, Math.abs(1 - 2 * lit) * wide, wide, 0, Math.PI / 2, -Math.PI / 2, lit < 0.5);
    pen.fill();
    pen.restore();
  }

  /// The two rings of card around the sky: the compass, which stays, and the hours, which turn.
  function rings(half: number, minutes: number) {
    const ink = 'rgb(16 21 31)';
    pen.beginPath();
    pen.arc(0, 0, half * HOURS, 0, TAU);
    pen.arc(0, 0, half * SKY, 0, TAU, true);
    pen.fillStyle = 'rgb(251 252 253)';
    pen.fill();
    pen.lineWidth = Math.max(1, half * 0.0028);
    pen.strokeStyle = ink;
    for (const ring of [SKY, POINTS, HOURS]) {
      pen.beginPath();
      pen.arc(0, 0, half * ring - (ring === HOURS ? pen.lineWidth / 2 : 0), 0, TAU);
      pen.stroke();
    }
    const tick = (turn: number, from: number, to: number, wide = 1) => {
      const [s, c] = [Math.sin(turn * TAU), -Math.cos(turn * TAU)];
      pen.lineWidth = Math.max(1, half * 0.0028) * wide;
      pen.beginPath();
      pen.moveTo(s * half * from, c * half * from);
      pen.lineTo(s * half * to, c * half * to);
      pen.stroke();
    };
    const mark = (text: string, turn: number, out: number, size: number, weight: number) => {
      pen.save();
      pen.rotate(turn * TAU);
      pen.translate(0, -half * out);
      pen.font = `${weight} ${half * size}px ${font}`;
      pen.fillStyle = ink;
      pen.fillText(text, 0, half * size * 0.06);
      pen.restore();
    };
    for (let i = 0; i < 72; i++) if (i % 9) tick(i / 72, SKY, SKY + (i % 2 ? 0.012 : 0.02));
    ['N', 'NW', 'W', 'SW', 'S', 'SE', 'E', 'NE'].forEach((point, i) =>
      mark(point, i / 8, (SKY + POINTS) / 2, i % 2 ? 0.034 : 0.05, i % 2 ? 400 : 500)
    );
    const turned = ringTurn(minutes, place.lat);
    const way = place.lat < 0 ? -1 : 1;
    for (let i = 0; i < 96; i++)
      if (i % 4) tick(turned + (way * i) / 96, POINTS, POINTS + (i % 2 ? 0.012 : 0.022));
    for (let hour = 0; hour < 24; hour++) {
      tick(turned + (way * hour) / 24, POINTS, POINTS + 0.03, 1.5);
      mark(String(hour), turned + (way * hour) / 24, (POINTS + HOURS) / 2 + 0.012, 0.043, 400);
    }
  }

  function draw() {
    const wide = canvas.clientWidth;
    const scale = Math.min(devicePixelRatio || 1, 2.5);
    if (canvas.width !== Math.round(wide * scale)) {
      canvas.width = Math.round(wide * scale);
      canvas.height = canvas.width;
    }
    const half = wide / 2;
    pen.setTransform(scale, 0, 0, scale, half * scale, half * scale);
    pen.clearRect(-half, -half, wide, wide);
    const when = new Date(moment);
    sky(half, look(when, place.lat, place.lon, 0, 90), when);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    rings(half, minutes());
    told(when, place.place, Math.abs(moment - Date.now()) < 90000);
  }

  const minutes = () => (moment - day) / 60000;
  const wheel: Wheel = {
    place: place.place,
    get minutes() {
      return ((minutes() % 1440) + 1440) % 1440 | 0;
    },
    turnTo(minutes: number) {
      moment = day + minutes * 60000;
      draw();
    },
  };

  function follow() {
    const angle = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      return Math.atan2(
        event.clientY - box.top - box.height / 2,
        event.clientX - box.left - box.width / 2
      );
    };
    let last = 0;
    canvas.addEventListener('pointerdown', (event) => {
      canvas.setPointerCapture(event.pointerId);
      canvas.dataset.held = '';
      last = angle(event);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (!('held' in canvas.dataset)) return;
      const at = angle(event);
      const turned = ((at - last + 3 * Math.PI) % TAU) - Math.PI;
      last = at;
      moment += ((place.lat < 0 ? 1 : -1) * turned * DAY) / TAU;
      if (moment < day - DAY) day -= DAY;
      if (moment >= day + DAY) day += DAY;
      draw();
    });
    for (const over of ['pointerup', 'pointercancel'] as const)
      canvas.addEventListener(over, () => delete canvas.dataset.held);
  }

  /// Turns the wheel from three hours before to where it belongs, once.
  function come() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return draw();
    const [to, began] = [moment, performance.now()];
    const step = (time: number) => {
      if ('held' in canvas.dataset) return;
      const part = Math.max(0, Math.min(1, (time - began) / 2200));
      moment = to - 5 * HOUR * (1 - part) ** 3;
      draw();
      if (part < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  follow();
  new ResizeObserver(() => draw()).observe(canvas);
  await document.fonts.ready;
  come();
  return wheel;
}
