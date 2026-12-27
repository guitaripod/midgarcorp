/// A row that is pushed sideways. The browser scrolls it for a finger and a trackpad; here a mouse gets hold of it, and
/// the buttons beside it lead on and back, from its last thing round to its first as well.

/// How far a mouse goes before it means to pull the row and not to press what is under it, in pixels.
const PULLS = 5;

/// How much of its speed a row that was let go of keeps after a millisecond.
const GLIDES = 0.9955;

/// Where a button leads from a place in the row: to the first thing on that side that does not show whole, and at either
/// end round to the other. `stands` are the places the things begin at, `most` how far the row goes.
export function leadsTo(
  way: -1 | 1,
  from: number,
  stands: number[],
  shows: number,
  most: number
): number {
  if (way > 0 && from > most - 8) return 0;
  if (way < 0 && from < 8) return most;
  const far = shows * 0.85;
  const next =
    way > 0
      ? stands.filter((stand) => stand > from + 8 && stand <= from + far).at(-1)
      : stands.find((stand) => stand < from - 8 && stand >= from - far);
  return Math.min(Math.max(next ?? from + way * far, 0), most);
}

/// Lets a mouse pull a row and throw it, as a finger does.
export function pulled(row: HTMLElement) {
  let held: { x: number; from: number; far: boolean } | undefined;
  let speed = 0;
  let last = { x: 0, at: 0 };
  let frame = 0;

  const glide = (before: number) => {
    frame = requestAnimationFrame((now) => {
      const gone = Math.min(now - before, 50);
      const stood = row.scrollLeft;
      row.scrollLeft = stood - speed * gone;
      speed *= GLIDES ** gone;
      if (Math.abs(speed) > 0.03 && row.scrollLeft !== stood) glide(now);
      else row.style.scrollSnapType = '';
    });
  };

  row.addEventListener('pointerdown', (event) => {
    cancelAnimationFrame(frame);
    if (event.pointerType !== 'mouse' || event.button) return;
    held = { x: event.clientX, from: row.scrollLeft, far: false };
    last = { x: event.clientX, at: event.timeStamp };
    speed = 0;
  });
  row.addEventListener('pointermove', (event) => {
    if (!held) return;
    const gone = event.clientX - held.x;
    if (!held.far && Math.abs(gone) < PULLS) return;
    if (!held.far) {
      held.far = true;
      row.setPointerCapture(event.pointerId);
      row.dataset.held = '';
      row.style.scrollSnapType = 'none';
    }
    row.scrollLeft = held.from - gone;
    const since = Math.max(event.timeStamp - last.at, 1);
    speed = speed * 0.6 + ((event.clientX - last.x) / since) * 0.4;
    last = { x: event.clientX, at: event.timeStamp };
  });
  const letGo = (event: PointerEvent) => {
    if (held?.far) {
      if (event.timeStamp - last.at > 80) speed = 0;
      glide(performance.now());
      setTimeout(() => delete row.dataset.held);
    }
    held = undefined;
  };
  row.addEventListener('pointerup', letGo);
  row.addEventListener('pointercancel', letGo);
  row.addEventListener(
    'click',
    (event) => {
      if ('held' in row.dataset) event.preventDefault();
    },
    { capture: true }
  );
  row.addEventListener('dragstart', (event) => event.preventDefault());
}

/// Has two buttons lead along a row.
export function led(row: HTMLElement, buttons: Iterable<HTMLButtonElement>) {
  for (const button of buttons)
    button.addEventListener('click', () => {
      const edge = parseFloat(getComputedStyle(row).scrollPaddingLeft) || 0;
      const begins = row.getBoundingClientRect().left + edge - row.scrollLeft;
      const stands = [...row.children].map((one) => one.getBoundingClientRect().left - begins);
      const way = Number(button.dataset.push) as -1 | 1;
      const most = row.scrollWidth - row.clientWidth;
      const left = leadsTo(way, row.scrollLeft, stands, row.clientWidth - 2 * edge, most);
      row.scrollTo({ left, behavior: 'smooth' });
    });
}
