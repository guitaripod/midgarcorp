import { startStage } from '../../src/lib/cosmos/stage';

/**
 * Times Solar Beam's sky (`src/lib/cosmos/stage.ts`) picture by picture along the whole way, each waited for until the
 * graphics chip has drawn it, and says what a picture costs without each of its parts.
 */
const PLACES = [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.3, 3.6, 4, 4.4, 4.7, 5, 5.5, 6, 6.5, 7, 7.5, 8];
const PARTS = [
  'land',
  'earth',
  'eclipse',
  'rings',
  'rocks',
  'rocket',
  'webb',
  'saturn',
  'cliffs',
  'field',
  'room',
];

const canvas = document.querySelector('canvas');
const rest = () => new Promise((go) => setTimeout(go, 60));
let without;

function hasSky({ sky }) {
  return sky.way > 0.002 || sky.stars > 0.002;
}

function noSky({ sky }) {
  sky.way = 0;
  sky.stars = 0;
}

async function run() {
  const stage = await startStage(canvas, (file) => `/screenshots/solarbeam/stage/${file}`, {
    anyway: true,
    clock: 20,
    now: new Date('2026-12-28T20:00:00Z'),
    still: true,
    zone: 'Europe/Helsinki',
    pose: (made) => without?.(made),
  });
  await Promise.all([1, 2, 3, 4, 5, 6, 7, 8].map((page) => stage.ready(page)));
  const gl = canvas.getContext('webgl2');
  const pixel = new Uint8Array(4);
  const drawn = (place, told) => {
    stage.show(place, told);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  };
  const time = (place) => {
    drawn(place, 6);
    drawn(place, 6);
    const from = performance.now();
    for (let i = 0; i < 8; i++) drawn(place, 6 + i * 0.02);
    return (performance.now() - from) / 8;
  };
  const less = (place, whole, there, off) => {
    let shown = false;
    without = (made) => {
      shown ||= there(made);
      off(made);
    };
    drawn(place, 6);
    const saved = shown ? whole - time(place) : undefined;
    without = undefined;
    return saved;
  };
  const said = [];
  for (const place of PLACES) {
    const whole = time(place);
    const parts = { sky: less(place, whole, hasSky, noSky) };
    for (const name of PARTS) {
      parts[name] = less(
        place,
        whole,
        (made) => !!made[name],
        (made) => (made[name] = undefined)
      );
      await rest();
    }
    said.push([place, whole, parts]);
  }
  window.__done = JSON.stringify({ size: [canvas.width, canvas.height], said });
}

run().catch((error) => {
  window.__done = JSON.stringify({ error: String(error.stack ?? error) });
});
