type Answer = 'once' | 'always' | 'deny';

/// What the phone and the file say after each answer.
const outcomes: Record<Answer, { edited: boolean; phone: string; file: string }> = {
  once: { edited: true, phone: 'Allowed. Your agent carries on.', file: 'Edited' },
  always: {
    edited: true,
    phone: 'Allowed, now and the next time. Your agent carries on.',
    file: 'Edited',
  },
  deny: { edited: false, phone: 'Denied. Your agent asks what to do instead.', file: 'Unchanged' },
};

/// Has an answer on the phone happen in the file beside it, as it does between the app and a computer.
export function startApprove(stage: HTMLElement) {
  const part = (name: string) => stage.querySelector<HTMLElement>(`[data-${name}]`) as HTMLElement;
  const card = part('card');
  const done = part('done');

  const show = (outcome?: (typeof outcomes)[Answer]) => {
    card.hidden = Boolean(outcome);
    done.hidden = !outcome;
    part('state').textContent = outcome?.file ?? 'Waiting for you';
    part('said').textContent = outcome?.phone ?? '';
    if (outcome) stage.dataset.answered = outcome.edited ? 'yes' : 'no';
    else delete stage.dataset.answered;
  };

  card.addEventListener('click', (event) => {
    const answer = (event.target as HTMLElement).closest('button')?.dataset.answer as Answer;
    if (!answer) return;
    show(outcomes[answer]);
    part('again').focus({ preventScroll: true });
  });

  part('again').addEventListener('click', () => {
    show();
    card.querySelector('button')?.focus({ preventScroll: true });
  });
}
