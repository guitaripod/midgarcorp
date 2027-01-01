/// What the page at `/ts/` does in the browser: it says how a terminal is opened on the computer it is read on, puts the
/// line on the clipboard, and on a phone, where the line is of no use, sends the page on to the computer instead.

export type Desk = 'mac' | 'linux' | 'windows' | 'phone';

/// An iPad asks for desktop pages by default and calls itself a Macintosh, which its touch screen gives away.
export const deskOf = (agent: string, touchPoints: number): Desk | undefined => {
  if (/iPhone|iPad|iPod|Android/.test(agent)) return 'phone';
  if (/Macintosh/.test(agent)) return touchPoints > 1 ? 'phone' : 'mac';
  if (/Windows/.test(agent)) return 'windows';
  if (/Linux|X11|BSD/.test(agent)) return 'linux';
  return undefined;
};

const one = <Found extends HTMLElement>(selector: string) =>
  document.querySelector<Found>(selector);

/// A page in a browser whose system is not told apart, or on a phone, keeps the words for both, each under its name.
const speakFor = (desk: Desk | undefined): void => {
  if (!desk || desk === 'phone') return;
  for (const words of document.querySelectorAll<HTMLElement>('[data-os]'))
    words.hidden = words.dataset.os !== desk;
  for (const name of document.querySelectorAll<HTMLElement>('[data-os-name]')) name.hidden = true;
};

const offerToCopy = (): void => {
  const button = one<HTMLButtonElement>('[data-copy]');
  const line = one('[data-line]');
  if (!button || !line || !navigator.clipboard) return;
  button.hidden = false;
  button.addEventListener('click', async () => {
    await navigator.clipboard.writeText(line.textContent ?? '');
    button.textContent = 'Copied';
    setTimeout(() => (button.textContent = 'Copy'), 2400);
  });
};

const pointToTheComputer = (): void => {
  const steps = one('[data-steps]');
  const elsewhere = one('[data-elsewhere]');
  const send = one<HTMLButtonElement>('[data-send]');
  if (!steps || !elsewhere || !send) return;
  steps.hidden = true;
  elsewhere.hidden = false;
  send.hidden = !navigator.share;
  send.addEventListener('click', () => {
    navigator.share({ url: location.href }).catch(() => undefined);
  });
  one('[data-here]')?.addEventListener('click', () => {
    elsewhere.hidden = true;
    steps.hidden = false;
  });
};

export const startSetupPage = (): void => {
  const desk = deskOf(navigator.userAgent, navigator.maxTouchPoints);
  speakFor(desk);
  offerToCopy();
  if (desk === 'phone') pointToTheComputer();
};
