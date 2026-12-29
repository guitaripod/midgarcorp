import type { View } from '../lib/tailscode-lake';

/// What happens on the lake at a moment of a film: a light leaves for the cabin, one comes back from it, or
/// a ring of waves goes out from under the phone.
export interface Cue {
  at: number;
  does: 'send' | 'answer' | 'touch';
}

export interface Film {
  /// Its files in `screenshots/tailscode/films`.
  name: string;
  /// What it shows, for whoever does not see it.
  says: string;
  cues?: Cue[];
  /// Where it stops until the visitor presses what it asks for: the second, and the button on the screen in
  /// hundredths of its width and height.
  waits?: { at: number; left: number; top: number; width: number; height: number; label: string };
  /// In which seconds of it a thing on the screen goes once all the way round and ends as it began. It stops before
  /// them, and a hand that goes across the screen turns the thing (`tailscode-turn.ts`).
  turns?: { from: number; until: number; label: string };
  /// From which second and up to which the bottom of the screen is what counts, which a phone held upright shows then
  /// instead of the top: from the first one and to the last where neither is named. `by` says how much of the way there
  /// it goes, where it is the middle that counts.
  low?: { from?: number; until?: number; by?: number };
}

/// One page of the day: where the lake is looked at from, and when. A page with several views goes through
/// them by itself, `lasts` seconds long, once it is reached.
export interface Hour {
  id: string;
  /// What the list of pages calls it.
  short: string;
  /// The time on the page's clock at each view, in minutes from the first midnight.
  at: number[];
  /// Whether its sky is light, so that the words on it are dark.
  day: boolean;
  /// Where the phone stands on a wide page. The words take the other side.
  side: 'right' | 'middle' | 'none';
  /// Whether what counts on its screen is at the bottom, which a phone held upright shows then instead of the top.
  low?: boolean;
  views: View[];
  /// The same looks for a page that is taller than wide.
  tall: Partial<View>[];
  lasts?: number;
  /// Whether its film is told once and stays at its end, since the sky does too.
  once?: boolean;
  /// The colour at the top of its sky, which the browser's own bar takes where it can.
  top: string;
  film?: Film;
}

const NOON = 12 * 60;
const TODAY = 24 * 60;

/// A day with the app, from one night to the next, in the order the landing page turns.
export const day: Hour[] = [
  {
    id: 'start',
    short: 'Tailscode',
    top: '#2a3453',
    at: [22 * 60 + 47],
    day: false,
    side: 'right',
    views: [{ hour: 'night', az: 10, zoom: 1, rise: 0.62, stars: 1, aurora: 0.32, lamp: 0.5 }],
    tall: [{ az: 10.5, rise: 0.44 }],
  },
  {
    id: 'approve',
    short: 'Approvals',
    top: '#182e48',
    at: [23 * 60 + 32],
    day: false,
    side: 'right',
    low: true,
    views: [
      {
        hour: 'night',
        az: 12.5,
        zoom: 1.14,
        rise: 0.63,
        stars: 1,
        aurora: 0.1,
        lamp: 0.8,
        spin: 0.05,
      },
    ],
    tall: [{ az: 12.5, zoom: 1.1, rise: 0.44 }],
    film: {
      name: 'ask',
      says: 'The Lock Screen at night. A card says the agent is running the tests, then that it waits for approval of rm -rf build && swift build -c release. The notice opens on Approve and Deny, Approve is pressed, and the card goes on to building the project and to done: 12 tools, 2 files edited.',
      cues: [
        { at: 0.1, does: 'answer' },
        { at: 5.7, does: 'send' },
        { at: 7.4, does: 'answer' },
      ],
      waits: { at: 5.4, left: 24, top: 54.1, width: 52, height: 4.2, label: 'Approve' },
    },
  },
  {
    id: 'finished',
    short: 'Overnight',
    top: '#e4e0e1',
    at: [23 * 60 + 48, TODAY + 4 * 60 + 10, TODAY + 6 * 60 + 58],
    day: true,
    side: 'middle',
    low: true,
    views: [
      {
        hour: 'night',
        az: 7.5,
        zoom: 1,
        rise: 0.75,
        stars: 1,
        aurora: 0.16,
        lamp: 0.8,
        spin: 0.08,
      },
      { hour: 'dawn', az: 7.5, zoom: 1.01, rise: 0.75, stars: 0.35, lamp: 0.6, spin: 0.75 },
      { hour: 'sunrise', az: 7.5, zoom: 1.02, rise: 0.75, lamp: 0.2, spin: 1 },
    ],
    tall: [
      { az: -6, rise: 0.44 },
      { az: -6, rise: 0.44 },
      { az: -6, rise: 0.44 },
    ],
    lasts: 6.8,
    once: true,
    film: {
      name: 'night',
      says: 'The Lock Screen through the night. Three turns are at work at 11:48. The first is done before midnight, the second by 4:10, and at 6:58 the last one is, after more than seven hours and 98 tools.',
      cues: [
        { at: 0, does: 'answer' },
        { at: 3.2, does: 'answer' },
        { at: 6.4, does: 'answer' },
      ],
    },
  },
  {
    id: 'changes',
    short: 'Changes',
    top: '#b9c8d8',
    at: [TODAY + 8 * 60 + 20],
    day: true,
    side: 'right',
    views: [{ hour: 'morning', az: 11, zoom: 1.12, rise: 0.67 }],
    tall: [{ az: 9, zoom: 1.05, rise: 0.45 }],
    film: {
      name: 'diff',
      says: 'The repository on the phone: two files changed, one new, one commit not pushed yet. Reconnect.swift is opened and its patch read line by line, what went in red and what came in blue.',
      cues: [{ at: 0.75, does: 'touch' }],
    },
  },
  {
    id: 'voice',
    short: 'Voice',
    top: '#678baf',
    at: [TODAY + NOON + 40],
    day: true,
    side: 'right',
    views: [{ hour: 'day', az: 9, zoom: 1, rise: 0.64 }],
    tall: [{ az: 10.5, rise: 0.44 }],
  },
  {
    id: 'terminal',
    short: 'Terminal',
    top: '#afbac4',
    at: [TODAY + NOON + 190],
    day: true,
    side: 'right',
    views: [{ hour: 'rain', az: 13, zoom: 1.08, rise: 0.65, rain: 1, lamp: 0.7 }],
    tall: [{ az: 12, zoom: 1.05, rise: 0.44 }],
    film: {
      name: 'terminal',
      says: 'A shell on the computer, open on the phone. git status lists three files, swift test passes 148 tests and git log shows the last three commits, with escape, tab and control above the keyboard.',
      cues: [
        { at: 1.15, does: 'send' },
        { at: 2.95, does: 'touch' },
        { at: 6.3, does: 'send' },
      ],
    },
  },
  {
    id: 'models',
    short: 'Models',
    top: '#739eb8',
    at: [TODAY + 18 * 60 + 35],
    day: true,
    side: 'right',
    views: [{ hour: 'gold', az: 10, zoom: 1.03, rise: 0.65 }],
    tall: [{ az: 10.5, rise: 0.44 }],
    film: {
      name: 'models',
      says: 'The list of models on the phone, the ones on the computer’s own graphics card among them. Gemma 4 is picked from those and asked: Check all my processes for anything weird. It finds a headless browser forgotten since Tuesday at 187 % of a processor, and asks whether to stop it.',
      cues: [
        { at: 0.7, does: 'touch' },
        { at: 4.6, does: 'touch' },
        { at: 7.3, does: 'send' },
        { at: 9.6, does: 'answer' },
      ],
    },
  },
  {
    id: 'blender',
    short: 'Blender',
    top: '#cbcdcf',
    at: [TODAY + 20 * 60 + 10],
    day: true,
    side: 'middle',
    views: [{ hour: 'sunset', az: 7.5, zoom: 1.02, rise: 0.75, lamp: 0.3 }],
    tall: [{ az: -6, rise: 0.44 }],
    film: {
      name: 'robot',
      says: 'A chat in the app. “Make me a little robot in Blender.” is sent, and the robot stands under the answer and is turned with a finger. A touch on its head puts Head into the message, “needs cat ears” follows, and it comes back with cat ears. Full screen it waves, and can be turned all the way round.',
      cues: [
        { at: 1.3, does: 'send' },
        { at: 1.6, does: 'answer' },
        { at: 6, does: 'touch' },
        { at: 7.55, does: 'send' },
        { at: 7.7, does: 'answer' },
      ],
      turns: { from: 15.08, until: 19.48, label: 'Turn the robot' },
      low: { from: 10.3, by: 0.5 },
    },
  },
  {
    id: 'machines',
    short: 'Machines',
    top: '#ddc7cf',
    at: [TODAY + 20 * 60 + 34, TODAY + 20 * 60 + 40],
    day: true,
    side: 'right',
    views: [
      { hour: 'dusk', az: 13, zoom: 1, rise: 0.64, stars: 0.3, lamp: 0.7, lit: 0 },
      { hour: 'dusk', az: 13, zoom: 1, rise: 0.64, stars: 0.5, lamp: 0.8, lit: 5 },
    ],
    tall: [
      { az: 5, rise: 0.44 },
      { az: 5, rise: 0.44 },
    ],
    lasts: 4,
    film: {
      name: 'board',
      says: 'Home on the phone in the evening. One chat needs an answer and stands first, one is at work, one is in review, and below them every other chat from every computer.',
      cues: [{ at: 1.2, does: 'touch' }],
    },
  },
  {
    id: 'desk',
    short: 'The desk',
    top: '#220e04',
    at: [TODAY + 23 * 60 + 15],
    day: false,
    side: 'none',
    views: [
      { hour: 'night', az: 14.05, zoom: 1.3, rise: 0.56, stars: 1, lamp: 1, lit: 5, spin: 1.2 },
    ],
    tall: [{ az: 14.05, zoom: 1.2, rise: 0.5 }],
  },
];

/// The morning after, which the page ends on.
export const after: Hour = {
  id: 'after',
  short: 'Get it',
  top: '#b9b9ca',
  at: [TODAY + 24 * 60 + 6 * 60 + 58],
  day: true,
  side: 'none',
  views: [{ hour: 'sunrise', az: 9, zoom: 1.02, rise: 0.8, lamp: 0.3 }],
  tall: [{ az: -4, rise: 0.93 }],
};

/// Three sentences that were really sent to the agents here, as the first page shows them.
export const asked: { short: string; film: Film }[] = [
  {
    short: 'Fix a flaky test',
    film: {
      name: 'race',
      says: 'A chat in the app. “The reconnect test fails maybe one run in five on CI. Find the race and fix it.” is sent. The agent plans three steps, reads the scheduler, edits the test and runs it 200 times: 41 failed before, none after.',
      cues: [
        { at: 2.7, does: 'send' },
        { at: 6.7, does: 'answer' },
      ],
    },
  },
  {
    short: 'Cap StarCraft II at 144 fps',
    film: {
      name: 'game',
      says: 'A chat in the app. “Lock StarCraft II at 144 fps on the big screen.” is sent. The agent finds where the game keeps its settings, caps matches and menus, starts it and says what each setting was and is.',
      cues: [
        { at: 1.9, does: 'send' },
        { at: 6.2, does: 'answer' },
      ],
    },
  },
  {
    short: 'Send me the last recording',
    film: {
      name: 'clip',
      says: 'A chat in the app. “Frame the latest screen recording in Downloads and send it to my phone.” is sent. The recording comes back in an iPhone’s frame and is played full screen.',
      cues: [
        { at: 2.5, does: 'send' },
        { at: 4.3, does: 'answer' },
        { at: 9.3, does: 'touch' },
      ],
    },
  },
];

/// The two ways to ask without typing: saying it, and showing it.
export const told: Film[] = [
  {
    name: 'voice',
    low: { until: 4.1 },
    says: 'A chat in the app. “Why are my two displays mirrored now?” is spoken and lands in the box word by word. The agent finds that both stand at the same spot and puts the TV beside the desk again.',
    cues: [
      { at: 0.4, does: 'touch' },
      { at: 4.2, does: 'send' },
      { at: 6.6, does: 'answer' },
    ],
  },
  {
    name: 'show',
    says: 'A chat in the app. A screenshot of an error is sent with the words “Getting this error when I launch Overwatch on Steam.” The agent names the missing library, puts it back and starts the game to check.',
    cues: [
      { at: 2.8, does: 'send' },
      { at: 5.2, does: 'answer' },
    ],
  },
];

/// The other cabins round the lake, each a computer the app is connected to.
export const neighbours = [
  { name: 'laptop', az: 5.2, up: 1.9 },
  { name: 'homelab', az: 20.6, up: 1.9 },
  { name: 'office', az: -4, up: 1.9 },
  { name: 'mac mini', az: 33, up: 1.9 },
  { name: 'vps', az: -14, up: 1.9 },
];

/// What else the app does, in the order the shelf shows it. `picture` is a framed one from
/// `screenshots/tailscode` with its theme and face in front, or `duo`, and `topic` its part of the tour.
export const shelf: { title: string; says: string; topic: string; picture: string; alt: string }[] =
  [
    {
      title: 'Ask every morning.',
      says: 'Weekdays at 7:30, say. Your machine asks, whether your phone is on or not.',
      topic: 'schedules',
      picture: 'far-d-phone-later',
      alt: 'Ask later on an iPhone: a question about the news, set for weekdays at 7:30.',
    },
    {
      title: 'Know your limits.',
      says: 'Every plan you pay for, when it resets, and whether you run out first.',
      topic: 'money',
      picture: 'far-d-phone-costs',
      alt: 'The usage screen on an iPhone: 62 % of the tightest limit is gone and it will run out before it resets, with every other window under it.',
    },
    {
      title: 'A workspace on iPad.',
      says: 'Chats, panes and the terminal side by side, not a stretched phone.',
      topic: 'desks',
      picture: 'far-n-pad-live',
      alt: 'The app on an iPad: places and servers, every chat and a turn at work beside each other.',
    },
    {
      title: 'Say a picture.',
      says: 'Your own graphics card paints it while the phone is away.',
      topic: 'studio',
      picture: 'far-n-phone-studio',
      alt: 'The Studio on an iPhone: a fjord at sunrise taking shape, and more pictures waiting.',
    },
    {
      title: 'Type to switch models.',
      says: 'On the Mac and on Linux, every model you have is one Return away.',
      topic: 'switcher',
      picture: 'far-d-mac-switcher',
      alt: 'The model switcher on a Mac, open over a chat: a search field, six favourites and the recent ones.',
    },
    {
      title: 'Hand a chat on.',
      says: 'The next model gets a short brief and picks up the thread.',
      topic: 'models',
      picture: 'far-n-phone-carry',
      alt: 'A chat on an iPhone that another model carries on from a short brief.',
    },
    {
      title: 'Two displays, one chat.',
      says: 'Shut, iPhone Duo is the remote. Open, your chats stand beside the one you read.',
      topic: 'iphone-duo',
      picture: 'duo',
      alt: 'A chat that asks for approval on iPhone Duo, on the outer display and on the open inner one.',
    },
    {
      title: 'Give a machine a role.',
      says: 'It keeps a notebook of what it learns, and you approve every line.',
      topic: 'masters',
      picture: 'far-d-phone-master',
      alt: 'A master’s page on an iPhone: its role, the devices on its bench and its checks.',
    },
  ];
