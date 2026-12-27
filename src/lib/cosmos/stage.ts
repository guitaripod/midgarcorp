import { direction, look, wanderers, type Turn } from './almanac';
import { ball } from './ball';
import { cliffs } from './cliffs';
import { dome, type Dome, type Figure } from './dome';
import { earth, placedOver, spot } from './earth';
import { eclipse } from './eclipse';
import { field } from './field';
import { finish } from './finish';
import { dress, fetched, held, noise, paint, smooth, type Paint } from './gl';
import { ground } from './ground';
import { crossing, lightOn, moment, type Moment, type Shape, type Way } from './journey';
import { apart, moonlit, shooting, type Name } from './night';
import { BOTH, INSIDE, OUTSIDE, type Pane } from './pane';
import { rock } from './rock';
import { rocket } from './rocket';
import { room } from './room';
import { saturn } from './saturn';
import { threads } from './threads';
import {
  best,
  brightest,
  darkness,
  KNOWN,
  placed,
  shownAt,
  type Tonight,
  type Zones,
} from './tonight';
import { halfway } from './turns';
import { webb } from './webb';
import { turned } from '../tailscode-hours';

export { crossing, yearAt, type Way } from './journey';
export type { Name } from './night';
export type { Tonight } from './tonight';

/// The live picture behind Solar Beam's page: the reader's own sky, and the way from there to the edge of what can be
/// seen and home again (`journey.ts` says what stands where). Everything is drawn as light, brighter than white where
/// it has to be, and brought into what a display can show at the end (`finish.ts`).

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
  round: number;
  /** How much of it other things cover, from the top and from the foot, so that no name is written under them. */
  under?: [number, number];
}

/// Where the stage's files are, and the revision of each.
export interface Files {
  base: string;
  revisions: Record<string, string>;
}

export const reads =
  ({ base, revisions }: Files) =>
  (file: string) =>
    `${base}/${file}?v=${revisions[file]}`;

/// The window in CSS pixels, and how many of the display's own go into one of them.
export interface Window {
  width: number;
  height: number;
  ratio: number;
}

export interface Stage {
  /** Where the reader's sky is, and when. */
  tonight: Tonight;
  /** Shows a place on the way. What happens there runs on, or from `told` seconds after it began. */
  show(at: number, told?: number): void;
  /** Goes a whole turn by itself, even while everything rests. Whatever is shown after that takes its place. */
  glide(way: Way): void;
  /** Where the phone's glass is on the page: the sky behind it is the one the town hides. */
  hold(glass: Rect | undefined): void;
  /** Turns the sky by a drag of so many CSS pixels. */
  turn(dx: number, dy: number): void;
  /** Lets it go on turning as the finger left it, in CSS pixels a second. */
  fling(dx: number, dy: number): void;
  /** How much of the town's light is gone from the whole window, so that all of the night stands in it. */
  bare(part: number): void;
  /** The year Saturn stands in. It runs on by itself while none is named. */
  year(year: number | undefined): void;
  /** Loads what a page needs before it is shown. */
  ready(page: number): Promise<void>;
  /** Hears of a window of another size. */
  fit(window: Window): void;
  /** Stops all that moves, with every star out, or lets it go on. While nobody sees it (`away`) nothing is drawn. */
  rest(still: boolean, away?: boolean): void;
  end(): void;
}

export interface Start {
  zone?: string;
  now?: Date;
  /** Seconds the stage's own clock starts from, so a picture of it can be taken again. */
  clock?: number;
  still?: boolean;
  /** Leaves out the streaks of speed between two pages, for a picture taken there. */
  calm?: boolean;
  /** Another sky than the reader's own: where it is looked at from, when and which way. */
  sight?: Pick<Tonight, 'lat' | 'lon' | 'when' | 'az' | 'alt'>;
  /** Puts what stands in the window where a picture needs it, after the journey has had its say. */
  pose?(made: Moment, shape: Shape): void;
  /** Draws every pixel it is asked for, for a picture that is drawn once and kept. */
  fine?: boolean;
  /** Draws how much of each point something solid covers, to cut it out of its picture by. */
  bare?: boolean;
  /** The phone's glass, so the brightest of the sky can stand behind it from the beginning. */
  glass?: Rect;
  /** The window it fills. One that is told none takes the canvas as it stands on the page. */
  window?: Window;
  /** Draws even where the browser has no graphics chip. */
  anyway?: boolean;
  /** Hears that the graphics chip is gone, or cannot keep up at all. */
  lost?(): void;
  /** Hears which names stand where, and which way the reader looks, in degrees east of north. */
  names?(list: Name[], facing: number): void;
}

const DEG = Math.PI / 180;
const STARS: [string, number, number][] = [
  ['Sirius', 101.29, -16.72],
  ['Canopus', 95.99, -52.7],
  ['Arcturus', 213.92, 19.18],
  ['Vega', 279.23, 38.78],
  ['Capella', 79.17, 46.0],
  ['Rigel', 78.63, -8.2],
  ['Procyon', 114.83, 5.22],
  ['Betelgeuse', 88.79, 7.41],
  ['Altair', 297.7, 8.87],
  ['Aldebaran', 68.98, 16.51],
  ['Antares', 247.35, -26.43],
  ['Spica', 201.3, -11.16],
  ['Pollux', 116.33, 28.03],
  ['Fomalhaut', 344.41, -29.62],
  ['Deneb', 310.36, 45.28],
  ['Regulus', 152.09, 11.97],
  ['Castor', 113.65, 31.89],
  ['Polaris', 37.95, 89.26],
  ['Achernar', 24.43, -57.24],
  ['Bellatrix', 81.28, 6.35],
];

/// How wide the Moon is drawn, a few times its true size, as in the app.
const MOON = 0.0125;

/// The stars come out in the phone when the stage begins: how long it waits, and how long that takes, in seconds.
const OUT = { after: 0.5, lasts: 2.2 };

/// The moment of a page that is rehearsed, in seconds, and that whoever stopped the motion sees: everything that comes to
/// it is on it by then.
export const TOLD = 7;

/// How long a part that came late takes to come up, in milliseconds.
const COMES = 600;

/// How high the hills reach over the horizon, as the sine of it: what stands lower is behind them and goes unnamed.
const HILLS = 0.105;

/// How many lines the picture on the television has when it is seen from across the room.
const AFAR = 540;

/// The sky behind the journey: fixed, so the Milky Way always rises where the pages leave room for it.
const ROUTE = { when: new Date('2026-12-28T00:00:00Z'), lat: 26, lon: -70, az: 285, alt: 10 };

/// Whether the browser has no graphics chip and draws on the processor, which would leave the page nothing to run on.
function lacksChip(gl: WebGL2RenderingContext): boolean {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const chip = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(chip);
}

/// A canvas as it stands on its page.
const standing = (canvas: HTMLCanvasElement): Window => ({
  width: canvas.clientWidth,
  height: canvas.clientHeight,
  ratio: devicePixelRatio,
});

export async function startStage(
  canvas: HTMLCanvasElement | OffscreenCanvas,
  file: (name: string) => string,
  start: Start = {}
): Promise<Stage> {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: !start.anyway,
  }) as WebGL2RenderingContext | null;
  if (!gl) throw new Error('no WebGL 2');
  if (!start.anyway && lacksChip(gl)) throw new Error('no graphics chip');
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))
    throw new Error('no deep colours');

  noise(gl);
  const full = gl.createVertexArray() as WebGLVertexArrayObject;
  gl.bindVertexArray(full);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  let seen = start.window ?? standing(canvas as HTMLCanvasElement);
  const measure = () => {
    const [width, height] = [seen.width || 1, seen.height || 1];
    return { width, height, ratio: width / height, tall: width <= height * 0.9 };
  };
  const narrow = measure().width < 700;
  /// How many of the display's pixels are drawn for one of the page's: never more than the graphics chip has time for.
  const sharp = () =>
    start.fine
      ? seen.ratio
      : Math.min(
          seen.ratio || 1,
          narrow ? 2 : 1.75,
          Math.sqrt((narrow ? 2.6e6 : 5.2e6) / (measure().width * measure().height))
        );
  let scale = sharp();

  const pictures = new Map<string, Promise<WebGLTexture>>();
  const picture = (name: string, how: Paint = {}) => {
    const known = pictures.get(name);
    if (known) return known;
    const made = fetched(file(name)).then((image) => {
      const texture = paint(gl, image, how);
      image.close();
      return texture;
    });
    pictures.set(name, made);
    return made;
  };
  /// Made when it is first asked for. One that comes late, as on a slow line, shows little by little (`shows`) and does
  /// not stand there at once.
  const once = <T>(make: () => Promise<T>) => {
    let made: T | undefined;
    let coming: Promise<T> | undefined;
    let came = 0;
    return {
      get: () => made,
      come: () =>
        (coming ??= make().then((done) => {
          came = performance.now();
          return (made = done);
        })),
      shows: () => smooth(0, COMES, performance.now() - came),
    };
  };

  const [sky, land, end, bytes, figures, zones] = await Promise.all([
    dome(gl),
    ground(gl, full),
    finish(gl, start.bare),
    fetch(file('stars.bin')).then((answer) => answer.arrayBuffer()),
    fetch(file('figures.json')).then((answer) => answer.json() as Promise<Figure[]>),
    fetch(file('zones.json')).then((answer) => answer.json() as Promise<Zones>),
    picture('galaxy.avif', { mips: false, round: true }).then((image) => image),
  ]);
  sky.figures(figures);
  sky.galaxy(await picture('galaxy.avif'));

  const parts = {
    earth: once(async () => {
      const [made, day, night, cloud, near] = await Promise.all([
        earth(gl, full),
        picture('earth-day.avif', { round: true }),
        picture('earth-night.avif', { round: true }),
        picture('clouds.avif', { round: true, shown: false }),
        picture('earth-near.avif'),
      ]);
      made.maps(day, night, cloud);
      made.near(near, [-106, 46, -62, 16]);
      return made;
    }),
    rocket: once(() => rocket(gl, full)),
    eclipse: once(async () => {
      const [draw, moon] = await Promise.all([eclipse(gl, full), picture('moon.avif')]);
      return { draw, moon };
    }),
    moon: once(async () => {
      const [draw, skin] = await Promise.all([ball(gl, full), picture('moon.avif')]);
      return { draw, skin };
    }),
    moonlight: once(async () => {
      const [draw, skin] = await Promise.all([ball(gl, full), picture('moon-small.avif')]);
      return { draw, skin };
    }),
    rocks: once(() => rock(gl, narrow ? 5 : 6)),
    threads: once(() => threads(gl)),
    webb: once(async () => {
      const [draw, body, mirror, nebula] = await Promise.all([
        webb(gl, full),
        picture('webb.avif'),
        picture('webb-mirror.avif', { mips: false, shown: false }),
        picture('nebula.avif'),
      ]);
      return { draw, parts: { body, mirror, nebula, shape: 0.82 } };
    }),
    saturn: once(async () => {
      const [draw, skin] = await Promise.all([
        saturn(gl, full),
        picture('saturn.avif', { round: true }),
      ]);
      return { draw, skin };
    }),
    cliffs: once(async () => {
      const upright = measure().tall;
      const [draw, image, depth] = await Promise.all([
        cliffs(gl),
        picture(upright ? 'cliffs-tall.avif' : 'cliffs.avif'),
        picture('cliffs-depth.avif', { mips: false, shown: false }),
      ]);
      const cut = upright
        ? { wide: 1000 / 1334, part: [520 / 2304, 1000 / 2304] as [number, number] }
        : { wide: 2304 / 1334, part: [0, 1] as [number, number] };
      return { draw, parts: { picture: image, depth, ...cut } };
    }),
    field: once(async () => {
      const [draw, sheet, deep] = await Promise.all([
        field(gl, full),
        picture('galaxies.avif'),
        picture('deep.avif', { mips: false }),
      ]);
      return { draw, pictures: { sheet, deep } };
    }),
    room: once(async () => {
      const [draw, lights, dark] = await Promise.all([
        room(gl, full),
        picture('room.avif'),
        picture('room-night.avif', { mips: false }),
      ]);
      return { draw, lights, dark, near: television(gl), far: television(gl) };
    }),
  };
  const needs: (keyof typeof parts)[][] = [
    [],
    ['earth', 'rocket'],
    ['earth', 'eclipse'],
    ['earth', 'rocks', 'threads', 'moon'],
    ['webb'],
    ['saturn'],
    ['cliffs'],
    ['field'],
    ['room', 'field', 'cliffs'],
  ];
  let rehearse: ((page: number) => void) | undefined;
  const ready = async (page: number) => {
    const names = needs[page] ?? [];
    const all = names.every((name) => parts[name].get());
    await Promise.all(names.map((name) => parts[name].come()));
    if (!all) rehearse?.(page);
  };

  const zone = start.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const now = start.now ?? new Date();
  const where = placed(zones, zone, now.getTimezoneOffset());
  const night = start.sight
    ? { when: start.sight.when, now: false }
    : darkness(now, where.lat, where.lon);
  const lights = brightest(bytes);
  const famous = figures.filter(({ id }) => KNOWN[id]).sort((a, b) => KNOWN[b.id] - KNOWN[a.id]);
  const { planets, moon, sun } = wanderers(night.when);
  sky.stars(together(planets.map(point), bytes));
  const box = measure();
  const high = box.tall ? 38 : 27;
  const focal = box.tall ? 0.55 : 0.736;
  const tonight: Tonight = {
    ...where,
    ...night,
    alt: high,
    az: best({ ...where, ...night }, lights, figures, high, focal, aim(start.glass, box)),
    ...start.sight,
  };

  let at = 0;
  let told = 0;
  let gliding: Way | undefined;
  /// How much of its light the picture has, which it loses for a moment on the way to a page further off.
  let light = 1;
  let glass = start.glass;
  let clock = start.clock ?? 20;
  let still = start.still ?? false;
  let away = false;
  let stopped = false;
  let frame = 0;
  let last = 0;
  let drew = 0;
  let moved = 0;
  let slow = 0;
  let quick = 0;
  let stuck = 0;
  const hand = { az: 0, alt: 0, faz: 0, falt: 0 };
  /// How far the night has come out in the phone since the stage began, from nothing to all of it.
  let out = still ? OUT.after + OUT.lasts : 0;
  let dark = 0;
  let year: number | undefined;
  /// Whether any name stood on the picture when it was last drawn.
  let named = false;

  /// Where the window looks among the stars at a moment of the way.
  const looks = (made: Moment): { turn: Turn; tilt: number; az: number } => {
    const sweep = start.sight ? 0 : 1;
    const az = tonight.az + 7 * sweep * Math.sin(clock * 0.09) + hand.az;
    const alt = held(tonight.alt + hand.alt + 1.4 * sweep * Math.sin(clock * 0.07), 2, 86);
    const mine = look(
      tonight.when,
      tonight.lat,
      tonight.lon,
      az,
      alt + made.sky.rise * (at < 1 ? 1 : 0)
    );
    const route = look(
      ROUTE.when,
      ROUTE.lat,
      ROUTE.lon,
      ROUTE.az + made.sky.turned,
      ROUTE.alt + made.sky.rise * 0.6
    );
    const k = held((at - 0.35) / 0.65);
    return {
      turn: halfway(mine, route, k * k * (3 - 2 * k)),
      tilt: (alt + made.sky.rise * (at < 1 ? 1 : 0)) * DEG,
      az: az * DEG,
    };
  };

  const names = (
    turn: Turn,
    how: Dome,
    pane: Pane | undefined,
    clear: number,
    height: number,
    width: number,
    facing: number
  ) => {
    if (!start.names) return;
    const list: Name[] = [];
    const [roof, floor] = (glass?.under ?? [0, 0]).map((part) => (dark ? 0 : part / height));
    const up = [0, 1, 2].map(
      (i) => turn[i] * how.up[0] + turn[3 + i] * how.up[1] + turn[6 + i] * how.up[2]
    );
    const add = (
      id: string,
      text: string,
      kind: Name['kind'],
      to: readonly number[],
      strength: number
    ) => {
      const p = shownAt(turn, how.focal, to);
      if (!p || !pane) return;
      const room = Math.min(
        pane.width - Math.abs(p[0] - pane.x) - (text.length * 3.6) / height,
        pane.y + pane.height - roof - p[1],
        p[1] - (pane.y - pane.height + floor)
      );
      const high = to[0] * up[0] + to[1] * up[1] + to[2] * up[2];
      const seen = held((room - 0.004) / 0.03) * held((high - HILLS) / 0.05) * clear * strength;
      if (seen > 0.02)
        list.push({
          id,
          text,
          kind,
          x: width / 2 + p[0] * height,
          y: height / 2 - p[1] * height,
          clear: seen,
        });
    };
    if (clear > 0.02) {
      for (const { name, to } of [moon, ...planets]) add(name, name, 'planet', to, 1);
      for (const { id, name, at } of famous) add(id, name, 'figure', direction(...at), 1);
      for (const [name, ra, dec] of STARS) add(name, name, 'star', direction(ra, dec), 0.86);
      for (const { id, name, at } of figures)
        if (!KNOWN[id]) add(id, name, 'figure', direction(...at), 1);
    }
    if (list.length || named) start.names(apart(list), ((facing % 360) + 360) % 360);
    named = list.length > 0;
  };

  /// Has what has only just come show no more of itself than it may yet.
  const comeUp = (made: Moment) => {
    for (const name of [
      'earth',
      'rocket',
      'eclipse',
      'webb',
      'saturn',
      'cliffs',
      'field',
      'room',
    ] as const) {
      const part = made[name];
      if (part) part.fade *= parts[name].shows();
    }
    for (const rock of made.rocks ?? []) rock.fade *= parts.rocks.shows();
  };

  /// Draws the moment. In a rehearsal it is drawn where nobody sees it.
  const draw = (rehearsal = false) => {
    const box = measure();
    const size: [number, number] = [Math.round(box.width * scale), Math.round(box.height * scale)];
    if (size[0] < 2 || size[1] < 2) return;
    if (canvas.width !== size[0] || canvas.height !== size[1]) [canvas.width, canvas.height] = size;
    const grain = held(size[1] / 900, 0.85, 3);
    const made = moment(at, told, clock, box, year);
    start.pose?.(made, box);
    if (!still && !rehearsal) comeUp(made);
    const { turn, tilt, az } = looks(made);
    const lens = made.lens * smooth(OUT.after, OUT.after + OUT.lasts, out);

    end.begin(...size);
    const cleared = (how: Dome, part: number): Dome => ({
      ...how,
      veil: how.veil * (1 - part),
      air: how.air * (1 - 0.55 * part),
      stars: how.stars * (1 + 1.3 * part),
      way: how.way * (1 + 0.12 * part),
      lines: 0.7 * part,
    });
    const town: Dome = {
      look: turn,
      focal: made.sky.focal,
      way: made.sky.way,
      stars: made.sky.stars,
      lines: 0,
      up: [0, Math.cos(tilt), Math.sin(tilt)],
      air: made.sky.air,
      veil: made.sky.veil,
      clock,
      rush: start.calm ? 0 : made.sky.rush,
      falling: made.sky.air > 0.5 ? shooting(clock, box.ratio) : undefined,
    };
    const lune =
      made.sky.air > 0.02 ? moonlit(turn, town.focal, town.up, moon.to, sun.to) : undefined;
    if (lune) town.moon = lune.glow;
    const how = dark ? cleared(town, dark) : town;
    const pane: Pane | undefined =
      glass && made.lens > 0.01
        ? {
            x: (glass.x + glass.width / 2 - box.width / 2) / box.height,
            y: (box.height / 2 - glass.y - glass.height / 2) / box.height,
            width: glass.width / 2 / box.height,
            height: glass.height / 2 / box.height,
            round: glass.round / box.height,
          }
        : undefined;
    const covered = made.room && !made.sky.stars;
    if (!covered && (made.sky.way > 0.002 || made.sky.stars > 0.002)) {
      sky.draw(how, size, grain, full, pane, pane ? OUTSIDE : BOTH);
      if (pane) sky.draw(cleared(town, lens), size, grain * (1 + 0.18 * lens), full, pane, INSIDE);
    }
    if (lune) {
      parts.moonlight.come();
      const part = parts.moonlight.get();
      part?.draw({ ...lune.ball, round: MOON, fade: made.sky.air }, part.skin, size);
    }
    const window: Pane = { x: 0, y: 0, width: box.ratio / 2, height: 0.5, round: 0 };
    if (!rehearsal)
      names(
        turn,
        how,
        pane ?? (dark ? window : undefined),
        pane ? lens : dark,
        box.height,
        box.width,
        az / DEG
      );

    if (made.land)
      land(
        {
          focal: made.sky.focal,
          tilt,
          turn: az + ((box.tall ? 40 : 108) - tonight.az) * DEG,
          fall: made.land.fall,
          veil: how.veil,
          clock,
        },
        size,
        grain,
        pane,
        lens
      );

    const world = made.earth && { ...made.earth, focal: made.sky.focal, clock };
    if (made.eclipse && made.eclipse.round) {
      const part = parts.eclipse.get();
      const before = at < 1.75;
      if (part && before) part.draw({ ...made.eclipse, clock }, part.moon, size, grain);
      if (world) parts.earth.get()?.draw(world, size);
      if (part && !before) part.draw({ ...made.eclipse, clock }, part.moon, size, grain);
    } else if (world) parts.earth.get()?.draw(world, size);

    if (world && made.rings && made.rings.bright > 0.01) {
      const centre = middle(world);
      const lines = parts.threads.get();
      const moonlet = parts.moon.get();
      if (centre && lines) lines(rings(centre, made.rings.bright, clock, box.tall), size, grain);
      if (centre && moonlet && made.moon) {
        const [mx, my] = onRing(centre, 1, 0.9 + clock * 0.004, box.tall);
        moonlet.draw({ ...made.moon, at: [mx, my] }, moonlet.skin, size);
      }
    }
    if (world && made.rocket) {
      const from = placedOver(world, spot(28.6, -80.6));
      if (from)
        parts.rocket.get()?.(
          {
            ...made.rocket,
            from: [from[0], from[1]],
            bend: [from[0] + made.rocket.bend[0] * 0.2, made.rocket.bend[1]],
            clock,
          },
          size,
          grain
        );
    }
    if (made.rocks) parts.rocks.get()?.(made.rocks, [-0.8, 0.36, 0.48], [-0.6, -0.4, 0.5], size);
    if (made.webb) {
      const part = parts.webb.get();
      part?.draw({ ...made.webb, clock }, part.parts, size);
    }
    const ridge = parts.cliffs.get();
    if (made.cliffs) ridge?.draw({ ...made.cliffs, clock }, ridge.parts, size);
    if (made.saturn) {
      const part = parts.saturn.get();
      part?.draw({ ...made.saturn, clock }, part.skin, size);
    }
    const deep = parts.field.get();
    const home = parts.room.get();
    if (made.room && home) {
      const close = made.room.tall * size[1] > AFAR;
      const tv = close ? home.near : home.far;
      const [w, h] = tv.begin(close ? Math.min(size[1], 1080) : AFAR);
      const shown = programme(at, told);
      if (deep && made.field && shown.field > 0)
        deep.draw(
          { ...made.field, fade: shown.field },
          deep.pictures,
          [w, h],
          held(h / 900, 0.85, 3)
        );
      if (ridge && shown.cliffs > 0)
        ridge.draw(
          {
            eye: [0.05 * Math.sin(clock * 0.1), 0.0, 0.12 + 0.05 * Math.sin(clock * 0.07)],
            deep: 1,
            soft: 0,
            light: 0.9,
            fade: shown.cliffs,
            clock,
          },
          ridge.parts,
          [w, h]
        );
      tv.end();
      end.again();
      home.draw(
        made.room,
        { parts: home.lights, dark: home.dark, show: tv.image, deep: tv.levels - 3 },
        size
      );
    } else if (made.field) deep?.draw(made.field, deep.pictures, size, grain);
    if (!rehearsal) end.end(clock, made.light * light, full, pane, 0.9 * lens);
  };

  /// Draws a page, and the way to it, once through a single pixel while another one stands. A graphics chip takes a
  /// picture in and makes its programs ready only when they are first drawn, an iPhone a tenth of a second for the Webb
  /// telescope, and the page would halt for it in the middle of its turn.
  rehearse = (page) => {
    if (stopped) return;
    const [stood, since] = [at, told];
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, 1, 1);
    for (const place of [page - 0.4, page]) {
      [at, told] = [place, TOLD];
      draw(true);
    }
    gl.disable(gl.SCISSOR_TEST);
    [at, told] = [stood, since];
    if (still) draw();
  };

  const giveUp = () => {
    stopped = true;
    cancelAnimationFrame(frame);
    start.lost?.();
  };

  /// Keeps the picture in step with the display: it gets softer where the graphics chip cannot keep up, and where even
  /// that does not help the page goes on with its still pictures.
  const keepUp = (step: number) => {
    if (step > 26) slow++;
    else quick++;
    if (step > 55) stuck++;
    if (slow > 20 && slow > quick * 0.5 && scale > 0.6) {
      scale *= 0.8;
      slow = quick = stuck = 0;
    } else if (stuck > 45 && stuck > quick) giveUp();
  };

  /// Goes on along the turn it was given.
  const glides = () => {
    if (!gliding) return;
    moved = performance.now();
    const past = (performance.timeOrigin + moved - gliding.began) / gliding.lasts;
    const gone = turned(past);
    at = crossing(gliding, gone);
    light = lightOn(gliding, gone);
    while (gone >= gliding.tells[0]) {
      told = gliding.told;
      gliding.tells.shift();
    }
    if (past >= 1) gliding = undefined;
  };

  /// Draws at the display's own rate while something is on the move and at half of it while the picture only lives on.
  const tick = (time: number) => {
    if (stopped || (still && !gliding)) return;
    frame = requestAnimationFrame(tick);
    glides();
    const step = time - last;
    const calm = time - moved > 500;
    if (calm && time - drew < 30) return;
    last = time;
    drew = time;
    const gone = still ? 0 : Math.min(step, 80) / 1000;
    clock += gone;
    told += gone;
    out += gone;
    hand.az += hand.faz * gone;
    hand.alt = held(hand.alt + hand.falt * gone, -24, 48);
    hand.faz *= Math.exp(-gone * 3.2);
    hand.falt *= Math.exp(-gone * 3.2);
    if (!calm && step > 0 && step < 200) keepUp(step);
    if (!stopped) draw();
  };

  const wake = () => {
    cancelAnimationFrame(frame);
    if (stopped || away) return;
    last = performance.now();
    if (still && !gliding) draw();
    else frame = requestAnimationFrame(tick);
  };
  canvas.addEventListener('webglcontextlost', (event: Event) => {
    event.preventDefault();
    giveUp();
  });

  draw();
  wake();

  return {
    tonight,
    show(next, since) {
      if (next !== at) moved = performance.now();
      at = next;
      gliding = undefined;
      light = 1;
      if (since !== undefined) told = since;
      if (still) draw();
    },
    glide(way) {
      gliding = { ...way, tells: [...way.tells] };
      if (still) wake();
    },
    hold(next) {
      glass = next;
      if (still) draw();
    },
    turn(dx, dy) {
      const box = measure();
      const per = 1 / (box.height * focal * DEG);
      hand.az -= dx * per;
      hand.alt = held(hand.alt + dy * per, -24, 48);
      hand.faz = hand.falt = 0;
      moved = performance.now();
      if (still) draw();
    },
    fling(dx, dy) {
      const per = 1 / (measure().height * focal * DEG);
      hand.faz = held(-dx * per, -160, 160);
      hand.falt = held(dy * per, -80, 80);
    },
    bare(part) {
      if (part !== dark) moved = performance.now();
      dark = part;
      if (still) draw();
    },
    year(next) {
      if (next !== year) moved = performance.now();
      year = next;
      if (still) draw();
    },
    ready,
    fit(window) {
      seen = window;
      scale = Math.min(scale, sharp());
      moved = performance.now();
      if (still) draw();
    },
    rest(quiet, gone = false) {
      still = quiet;
      away = gone;
      if (still) out = OUT.after + OUT.lasts;
      wake();
    },
    end() {
      stopped = true;
      cancelAnimationFrame(frame);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

/// A planet written down as `stars.bin` writes a star.
function point({
  to,
  shine,
  tint,
}: {
  to: readonly number[];
  shine: number;
  tint: number;
}): ArrayBuffer {
  const bytes = new DataView(new ArrayBuffer(6));
  const ra = (Math.atan2(to[1], to[0]) / (2 * Math.PI) + 1) % 1;
  bytes.setUint16(0, Math.round(ra * 65535), true);
  bytes.setUint16(2, Math.round((Math.asin(to[2]) / Math.PI + 0.5) * 65535), true);
  bytes.setUint8(4, Math.round(held((shine + 1.5) * 28, 0, 255)));
  bytes.setUint8(5, Math.round(held((tint + 0.4) * 100, 0, 255)));
  return bytes.buffer as ArrayBuffer;
}

function together(points: ArrayBuffer[], rest: ArrayBuffer): ArrayBuffer {
  const all = new Uint8Array(points.length * 6 + rest.byteLength);
  points.forEach((one, i) => all.set(new Uint8Array(one), i * 6));
  all.set(new Uint8Array(rest), points.length * 6);
  return all.buffer;
}

/// The middle of what is seen of the phone's glass, in window heights from the middle of the window.
function aim(
  glass: Rect | undefined,
  box: { width: number; height: number; tall: boolean }
): [number, number] {
  if (!glass) return box.tall ? [0, -0.12] : [0.34, 0.02];
  const [top, foot] = [Math.max(glass.y, 0), Math.min(glass.y + glass.height, box.height)];
  return [
    (glass.x + glass.width / 2 - box.width / 2) / box.height,
    0.5 - (top + foot) / 2 / box.height,
  ];
}

/// What the television shows while the page is told: the deep field the reader came from, then the cliffs, and round.
export function programme(at: number, told: number): { field: number; cliffs: number } {
  if (at < 7.98) return { field: 1, cliffs: 0 };
  const t = told % 22;
  const cliffs = held((t - 2.4) / 2.2) * held((21 - t) / 2.2);
  const k = cliffs * cliffs * (3 - 2 * cliffs);
  return { field: 1 - k * 0.999, cliffs: k };
}

/// A picture the television shows, with its smaller copies, out of which the room takes its light.
function television(gl: WebGL2RenderingContext) {
  let made:
    | { frame: WebGLFramebuffer; image: WebGLTexture; w: number; h: number; levels: number }
    | undefined;
  return {
    get image() {
      return made?.image as WebGLTexture;
    },
    get levels() {
      return made?.levels ?? 1;
    },
    begin(height: number): [number, number] {
      const h = Math.round(height);
      const w = Math.round((h * 16) / 9);
      if (made?.h !== h) {
        if (made) {
          gl.deleteTexture(made.image);
          gl.deleteFramebuffer(made.frame);
        }
        const levels = Math.floor(Math.log2(Math.max(w, h))) + 1;
        const image = gl.createTexture() as WebGLTexture;
        gl.bindTexture(gl.TEXTURE_2D, image);
        gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA16F, w, h);
        dress(gl, true);
        const frame = gl.createFramebuffer() as WebGLFramebuffer;
        gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, image, 0);
        const depth = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
        made = { frame, image, w, h, levels };
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, made.frame);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      return [w, h];
    },
    end() {
      if (!made) return;
      gl.bindTexture(gl.TEXTURE_2D, made.image);
      gl.generateMipmap(gl.TEXTURE_2D);
    },
  };
}

type Placed = { x: number; y: number; round: number };

/// Where the Earth stands in the window and how wide.
function middle(world: Parameters<typeof placedOver>[0]): Placed | undefined {
  const n = world.nadir * DEG;
  const r = world.roll * DEG;
  const to = [-Math.sin(n) * Math.sin(r) * -1, -Math.sin(n) * Math.cos(r), Math.cos(n)];
  if (to[2] < -0.4) return undefined;
  const k = (2 * world.focal) / (1 + to[2]);
  return { x: to[0] * k * -1, y: to[1] * k, round: Math.asin(1 / world.far) * world.focal };
}

/// A place on one of the rings that count distance around the Earth, `n` times as far as the Moon.
function onRing(
  { x, y }: Placed,
  n: number,
  turn: number,
  tall: boolean
): [number, number, number] {
  const far = n * (tall ? 0.2 : 0.3);
  const [flat, lean] = [0.3, 0.2];
  const [a, b] = [Math.cos(turn) * far, Math.sin(turn) * far * flat];
  const near = 1 / (1 + (b / far) * 0.35);
  return [
    x + (a * Math.cos(lean) - b * Math.sin(lean)) * near,
    y + (a * Math.sin(lean) + b * Math.cos(lean)) * near,
    near,
  ];
}

function rings(centre: Placed, bright: number, clock: number, tall: boolean) {
  return [1, 2, 3, 4, 5, 6].map((n) => ({
    points: Array.from({ length: 97 }, (_, i): [number, number, number] => {
      const [x, y, near] = onRing(centre, n, (i / 96) * 2 * Math.PI, tall);
      return [x, y, bright * (n === 1 ? 0.62 : 0.3 / Math.sqrt(n)) * near];
    }),
    tint: (n === 1 ? [0.62, 0.72, 0.95] : [0.24, 0.42, 0.72]) as [number, number, number],
    wide: n === 1 ? 1.4 : 1.1,
  }));
}
