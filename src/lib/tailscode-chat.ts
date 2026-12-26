import { talkFor, turnTimes, type Talk } from './tailscode-talks';

/// Said on the page when a sentence leaves the phone, for whatever else answers it.
export const SENT = 'tailscode:sent';

/// How many lines of what was said before stay over a new sentence. More than fills the phone.
const KEPT = 5;

/// Makes the phone on the page answer: one of its three sentences plays the turn it had, and a
/// visitor's own gets the honest answer that nothing runs from a web page. Every line is there at
/// once and shows when its time comes, so a screen reader hears the whole turn and nothing moves.
export function startChat(phone: HTMLElement) {
  const log = phone.querySelector<HTMLElement>('[data-log]');
  const composer = phone.querySelector<HTMLFormElement>('[data-composer]');
  const field = composer?.querySelector('input');
  if (!log || !composer || !field) return;

  const piece = (name: string) => {
    const template = phone.querySelector<HTMLTemplateElement>(`template[data-piece="${name}"]`);
    return template?.content.firstElementChild?.cloneNode(true) as HTMLElement;
  };

  const said = (name: string, text: string) => {
    const line = piece(name);
    line.textContent = text;
    return line;
  };

  const steps = (talk: Talk, at: number[]) => {
    const list = piece('steps');
    const blank = list.firstElementChild as HTMLElement;
    blank.remove();
    list.style.setProperty('--at', `${at[0]}ms`);
    talk.steps.forEach((step, i) => {
      const row = blank.cloneNode(true) as HTMLElement;
      row.classList.replace('ran', step.kind);
      row.style.setProperty('--at', `${at[i]}ms`);
      row.querySelector('use')?.setAttribute('href', `#step-${step.kind}`);
      (row.querySelector('b') as HTMLElement).textContent = step.text;
      (row.querySelector('span') as HTMLElement).textContent = step.detail;
      list.append(row);
    });
    return list;
  };

  const send = (sentence: string) => {
    const talk = talkFor(sentence);
    const times = turnTimes(talk?.steps.length ?? 0);
    const reply = talk ? said('reply', talk.reply) : piece('honest');
    reply.style.setProperty('--at', `${times.reply}ms`);
    composer.style.setProperty('--turn', `${times.reply}ms`);
    composer.classList.add('still');
    void composer.offsetWidth;
    composer.classList.remove('still');
    while (log.childElementCount > KEPT) log.firstElementChild?.remove();
    log.append(said('me', sentence), ...(talk ? [steps(talk, times.steps)] : []), reply);
    document.dispatchEvent(new CustomEvent(SENT));
  };

  composer.addEventListener('submit', (event) => {
    event.preventDefault();
    const sentence = field.value.trim();
    if (!sentence) return field.focus();
    field.value = '';
    send(sentence);
  });

  phone.querySelector('[data-tries]')?.addEventListener('click', (event) => {
    const ask = (event.target as HTMLElement).closest('button')?.dataset.ask;
    if (ask) send(ask);
  });
}
