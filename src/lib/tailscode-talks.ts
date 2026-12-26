/// What one line of a turn did, as the app marks its steps: it read, said, changed or ran something.
export type StepKind = 'read' | 'said' | 'changed' | 'ran';

export interface Step {
  kind: StepKind;
  text: string;
  detail: string;
}

export interface Talk {
  /// What the button that sends it says.
  label: string;
  ask: string;
  steps: Step[];
  reply: string;
}

/// Three chats the hero's phone can hold. The first is the app's own demo; the other two were asked
/// and answered on my machines, as the posts for Tailscode 2.0 showed them.
export const talks: Talk[] = [
  {
    label: 'Fix a flaky test',
    ask: 'The reconnect test fails maybe one run in five on CI. Find the race and fix it.',
    steps: [
      { kind: 'read', text: 'Read ReconnectScheduler', detail: '96 lines' },
      { kind: 'said', text: 'The jitter can pass the limit', detail: '' },
      { kind: 'changed', text: 'Edited ReconnectTests', detail: '+14 -3' },
      { kind: 'ran', text: 'swift test', detail: '148 passed' },
    ],
    reply:
      'Found it. The scheduler adds up to 40% jitter to a 400 ms wait, so it can take 560 ms, past the test’s 500 ms limit. The test sets its own jitter now, and all 148 pass.',
  },
  {
    label: 'Cap a game',
    ask: 'Lock StarCraft II at 144 fps on the big screen.',
    steps: [
      { kind: 'read', text: 'Read Variables.txt', detail: '' },
      { kind: 'changed', text: 'Edited Variables.txt', detail: '+2 -2' },
    ],
    reply:
      'Capped at 144 in matches and menus, with VSync off so the cap does the pacing. Start it from Steam and the counter should sit at 144.',
  },
  {
    label: 'Send me a file',
    ask: 'Frame the latest screen recording in Downloads and send it to my phone.',
    steps: [
      { kind: 'ran', text: 'ls -t ~/Downloads', detail: '24 s clip' },
      { kind: 'ran', text: 'frames video', detail: 'framed' },
      { kind: 'ran', text: 'tailscale file cp', detail: '31 MB' },
    ],
    reply:
      'Framed in an iPhone 17 Pro, Cosmic Orange like the phone it was recorded on, and sent over Taildrop. It’s in Files on your iPhone: 24 seconds, 31 MB.',
  },
];

/// What was said in the first chat before the visitor came: the two pull requests the demo's home screen lists.
export const earlier: Pick<Talk, 'ask' | 'reply'> = {
  ask: 'What is left from today?',
  reply:
    'Two pull requests wait for you: dark mode for the settings screen, #412, and the move to our own CI runners, #87. The rest is merged.',
};

/// What the phone answers to a sentence of the visitor's own. Nothing can run from a web page, and it says so.
export const honestReply =
  'This is only a web page, so nothing ran. In the app your agent would be on it by now, on your own computer.';

/// One of the three chats when its sentence is sent as it stands, and nothing for a visitor's own words.
export function talkFor(sentence: string): Talk | undefined {
  const plain = (text: string) =>
    text
      .trim()
      .toLowerCase()
      .replace(/[.\s]+$/, '');
  return talks.find((talk) => plain(talk.ask) === plain(sentence));
}

/// When each part of a turn shows, in milliseconds after the sentence was sent: its steps one after
/// another, then the reply.
export function turnTimes(steps: number): { steps: number[]; reply: number } {
  const at = Array.from({ length: steps }, (_, step) => 700 + step * 850);
  return { steps: at, reply: (at.at(-1) ?? 500) + 1000 };
}
