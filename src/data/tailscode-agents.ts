import type { Faq } from './landing';
import { installLine, joinStep, type Step } from './tailscode-steps';
import type { Shot, Topic } from './tailscode-tour';

/// A page somebody else keeps that one of mine says something about, and the day I read it there.
export interface Source {
  name: string;
  url: string;
  read: string;
}

/// One coding agent's page: what it is like to run that agent from a phone, for somebody who has it.
export interface AgentPage {
  /// The last part of the page's address, after `/tailscode/`.
  slug: string;
  name: string;
  title: string;
  description: string;
  /// What the list of agents says of it.
  short: string;
  heading: string;
  lead: string;
  shot: Shot;
  topics: Omit<Topic, 'short'>[];
  /// What the app does with it once the code is scanned.
  found: string;
  faq: Faq[];
  /// Whose the agent is, and that they have no part in Tailscode.
  makers: string;
  /// Where I read what the page says about the maker's own way to do this.
  source?: Source;
}

const agentsPath = '/tailscode/agents/';
export const agentPath = (slug: string) => `/tailscode/${slug}/`;

/// Where the list of all of them stands, for the pages under it and for the trail at their foot.
export const agentsTrail = { name: 'The agents it runs', path: agentsPath };

const computerWith = (what: string) =>
  `A Mac with Apple silicon and macOS 15 or later, or Linux with glibc 2.35 or later, and ${what} on it. The app runs on iOS 18 and later, macOS 26 and later, and Linux.`;

const asksNothing = (name: string) =>
  `No. The server says yes to what ${name} asks, so that a turn never waits for a phone in a pocket. You see every command and every change, and Stop ends the turn.`;

const noPart = (maker: string) =>
  `Tailscode is my own app: ${maker} did not make it, does not endorse it and has no part in it.`;

/// How to get an agent onto the phone: the line for the computer, Tailscale, and what the app does then.
export const stepsTo = (found: string): Step[] => [
  {
    name: 'Run this on your computer',
    line: installLine,
    says: 'It installs one small server, which runs the agents the computer has, and prints a code.',
  },
  joinStep,
  { name: 'Scan the code', says: found },
];

export const agentPages: AgentPage[] = [
  {
    slug: 'claude-code',
    name: 'Claude Code',
    title: 'Claude Code from your iPhone, iPad and Mac, with Tailscode',
    description:
      'Claude Code runs on your own computer and your own plan. Read its chats, answer its questions and send the next message from your phone. No SSH, no relay.',
    short: 'The one you have, with its chats from the terminal and your own plan.',
    heading: 'Claude Code, from your phone.',
    lead: 'It runs on your own computer, signed in the way you signed it in. You read its chats, answer its questions and send the next message from wherever you are.',
    shot: {
      name: 'phone-steer',
      alt: 'A turn at work on an iPhone: Claude Code has found the race in a test, edited the file and is running the suite, with the next message waiting under it.',
      says: 'A turn at work, and the next message waiting for it.',
    },
    topics: [
      {
        id: 'chats',
        title: 'Your chats are already there.',
        lead: 'The app lists every chat Claude Code keeps on the computer, the ones from the terminal too. Open one and go on where it left off.',
        points: [
          {
            head: 'The Claude Code you have',
            body: 'The same program, with your CLAUDE.md, skills, hooks and MCP servers. You can go on using it in the terminal.',
          },
          {
            head: 'Nothing to keep open',
            body: 'No terminal window and no tmux. A small server starts Claude Code when you send something and lets it go when it has been quiet.',
          },
          {
            head: 'Free at the desk',
            body: 'On the computer itself, the Mac and Linux apps show these chats after one press, before there is any server. Watching them costs nothing.',
          },
          {
            head: 'Model and effort, per chat',
            body: 'Choose both before you send, and change them halfway through.',
          },
        ],
        shots: [
          {
            name: 'phone-home',
            alt: 'Home on an iPhone: one chat at work, two in review with the numbers of their pull requests, and the recent ones under them, each with its model.',
            says: 'One at work, two in review, then the rest.',
          },
        ],
      },
      {
        id: 'needs-you',
        title: 'It works. You hear when it matters.',
        lead: 'When Claude Code has a question, the turn waits and the question is on your phone, its options as buttons. Answer it and the work goes on.',
        points: [
          {
            head: 'One card on the Lock Screen',
            body: 'It follows every chat on a computer, the one that needs you first. When a turn ends, the notice says how long it took and what it changed.',
          },
          {
            head: 'Its helpers too',
            body: 'Subagents and workflows are in view while they run, each with what it is doing now.',
          },
          {
            head: 'One queue for every device',
            body: 'What you send during a turn waits on the computer. Edit it or take it back from the phone, the iPad or the Mac.',
          },
          {
            head: 'What it costs',
            body: 'Every chat has its cost at API prices, and the month is added up over all your computers. From one with Linux you also see how much of the session and the week your plan has left.',
          },
        ],
        shots: [
          {
            name: 'phone-peek',
            alt: 'One agent looked in on from the board: it is updating its plan, two of five steps are done, and its last steps are listed.',
            says: 'Look in on a turn without opening its chat.',
          },
        ],
      },
    ],
    found: 'The app finds Claude Code and lists its chats. Open one, or start a new one.',
    faq: [
      {
        q: 'Do I need an API key?',
        a: 'No. Claude Code stays signed in on your computer, with your Claude plan, or with a key if that is how you use it. Tailscode asks for neither, and what it sends counts as your own use of Claude Code, as in the terminal.',
      },
      {
        q: 'Does it ask before it runs a command?',
        a: 'Not with Claude Code. The server starts it with every tool allowed, because nobody is at the computer to press yes, so give it work you would let it do on its own. To keep your own permission rules, add the line “export BRIDGE_PERMISSION=default” to ~/.tailscode-server/config.env and restart the server: what your rules allow runs, and the rest is refused. A question it has always reaches you.',
      },
      {
        q: 'Claude Code has Remote Control. Why this?',
        a: 'Remote Control is Anthropic’s own, it comes with your plan, and it passes permission prompts on to you, which Tailscode does not. It needs a Claude plan and a claude process that you keep running, and the conversation goes through Anthropic’s servers and is stored there. Tailscode goes straight to your computer over your own Tailscale network, has every chat Claude Code keeps on it, works with an API key too, and puts your other agents in the same list, with native apps for the Mac and Linux.',
      },
      {
        q: 'Can I go on in the terminal?',
        a: 'Yes. It is one conversation: claude --resume in the same folder has everything you sent from the phone.',
      },
      {
        q: 'What does the computer need?',
        a: computerWith('Claude Code'),
      },
    ],
    makers: `Claude and Claude Code are Anthropic’s. ${noPart('Anthropic')}`,
    source: {
      name: 'Anthropic’s page on Remote Control',
      url: 'https://code.claude.com/docs/en/remote-control',
      read: '2 January 2027',
    },
  },
  {
    slug: 'codex',
    name: 'Codex',
    title: 'Codex from your iPhone, iPad and Mac, with Tailscode',
    description:
      'Codex works on your own computer, on your ChatGPT plan or your own key. Send it work from your phone, read what it did, and keep it beside your other agents.',
    short: 'On your ChatGPT plan or a key, with the chats you had in the terminal.',
    heading: 'Codex, from your phone.',
    lead: 'It works on your own computer, signed in the way it already is. You send a sentence, read what it changed and send the next one.',
    shot: {
      name: 'phone-agents',
      alt: 'Six agents at work on an iPhone. Codex, at the top right, is checking its own code, with Gemini CLI to its left and Claude Code below.',
      says: 'Codex at the top right, checking its own code.',
    },
    topics: [
      {
        id: 'chats',
        title: 'It finds the Codex you have.',
        lead: 'If Codex is on the computer, the app adds it. The chats you had in the terminal are in the list, and each goes on where it left off.',
        points: [
          {
            head: 'Your sign-in stays',
            body: 'Your ChatGPT plan or your OpenAI key, the way you set it up on the computer.',
          },
          {
            head: 'Every model, every level',
            body: 'The models Codex offers you, each at the reasoning levels it takes. Change either halfway through a chat.',
          },
          {
            head: 'Its own commands',
            body: '/review, /plan and /compact work when you type them, as they do in the terminal.',
          },
          {
            head: 'Show it what you mean',
            body: 'Send a screenshot with the sentence. What it changed comes back as diffs you can read line by line.',
          },
        ],
        shots: [
          {
            name: 'phone-home',
            alt: 'Home on an iPhone: the recent chats in one list, one of them with GPT-5.1 Codex at its high level.',
            says: 'A Codex chat among the recent ones, with its model and level.',
          },
        ],
      },
      {
        id: 'beside',
        title: 'Side by side with the others.',
        lead: 'All your agents are in one list, whoever makes them. When one has started the work and another should finish it, carry the chat over: the next one gets a short brief and goes on.',
        points: [
          {
            head: 'Ask every morning',
            body: 'Give it a sentence and a time, such as weekdays 7:30. The computer asks, also with your phone off.',
          },
          {
            head: 'A second opinion',
            body: 'Type @ and pick another model to check the work. It answers in the same chat, in a card of its own. This is in beta.',
          },
          {
            head: 'Two on one screen',
            body: 'The Mac and Linux apps put chats next to each other, a Codex one beside a Claude Code one.',
          },
        ],
        shots: [
          {
            name: 'phone-carry',
            alt: 'A chat on an iPhone that another model carried on: it starts from a short brief, adds a test and answers a question about the change.',
            says: 'Carried on by another model.',
          },
        ],
      },
    ],
    found: 'The app finds Codex and adds it. Pick one of its models and send the first sentence.',
    faq: [
      {
        q: 'Do I need an API key?',
        a: 'No. If you use Codex with your ChatGPT plan, it goes on doing that. If it is not signed in yet, run codex login on the computer, or give the app an OpenAI key, which is kept on the computer in a file only you can read.',
      },
      { q: 'Does it ask before it runs a command?', a: asksNothing('Codex') },
      {
        q: 'Codex is in the ChatGPT app. Why this?',
        a: 'That is OpenAI’s own, and it passes permission questions on to you, which Tailscode does not with Codex. It reaches your computer through a relay of theirs, and it is there for Codex and not for your other agents. Tailscode goes straight to the computer over your own Tailscale network, keeps Codex in one list with the rest, and has native apps for the Mac and Linux.',
      },
      {
        q: 'What does the computer need?',
        a: `${computerWith('Codex and Node.js')} The server talks to Codex through its open-source adapter for the Agent Client Protocol, which npx fetches by itself.`,
      },
    ],
    makers: `Codex and ChatGPT are OpenAI’s. ${noPart('OpenAI')}`,
    source: {
      name: 'OpenAI’s own words on it',
      url: 'https://openai.com/index/work-with-codex-from-anywhere/',
      read: '2 January 2027',
    },
  },
  {
    slug: 'opencode',
    name: 'OpenCode',
    title: 'OpenCode on iPhone, iPad, Mac and Linux, with Tailscode',
    description:
      'Every OpenCode session on your computer, on your phone: your own permission rules, undo and any provider. Beside Claude Code and Codex, over Tailscale.',
    short: 'The same sessions as in the terminal. It asks you first where your own rules say so.',
    heading: 'OpenCode, from your phone.',
    lead: 'Every session you have in OpenCode is in the app, with the same history. Send the next message from the phone and go on in the terminal later. It is one conversation.',
    shot: {
      name: 'phone-gpu',
      alt: 'An OpenCode chat on an iPhone with a model that runs on the computer’s own graphics card: asked what is using its memory, it ran one command and answers with a table.',
      says: 'With a model from the computer’s own graphics card.',
    },
    topics: [
      {
        id: 'asks',
        title: 'It asks when your rules say so.',
        lead: 'OpenCode has its own rules for what needs a yes. When one applies, the turn waits and the exact command or change is on your phone: once, always or no.',
        points: [
          {
            head: 'From the Lock Screen',
            body: 'Say yes there with Face ID, or open the chat and read the change first.',
          },
          {
            head: 'Undo, files and all',
            body: 'Go back to one of your messages and OpenCode puts the files back as they were then. Restore brings it all back, until you send the next message.',
          },
          {
            head: 'What it cost',
            body: 'The figure OpenCode keeps itself, subagents counted in, for each chat and for the month.',
          },
        ],
        shots: [
          {
            name: 'phone-approval',
            alt: 'A chat on an iPhone stopped at a request to edit a file, with Allow once, Always and Deny under it.',
            says: 'The turn waits for your answer.',
          },
        ],
      },
      {
        id: 'sessions',
        title: 'The same session, on every screen.',
        lead: 'The app asks OpenCode itself for its sessions, so there is nothing to import. Rename one and OpenCode shows the new name too.',
        points: [
          {
            head: 'Any provider you set up',
            body: 'Zen, Go, OpenRouter, a key of your own, or a model on your own graphics card through Ollama, llama.cpp or LM Studio.',
          },
          {
            head: 'Its subagents stay inside',
            body: 'Each is in the chat that started it, with what it is doing now, and not loose in your list.',
          },
        ],
        shots: [
          {
            name: 'mac-split',
            alt: 'The Mac app with two chats side by side: a turn at work on the left, and on the right an OpenCode chat that asks which surfaces an experiment should run on, with four options to tick.',
            says: 'On the Mac, with a Claude Code chat to its left. OpenCode has a question.',
          },
        ],
      },
    ],
    found: 'The app finds OpenCode and adds it, with every session you have.',
    faq: [
      {
        q: 'OpenCode has an app of its own. Why this?',
        a: 'It does, for iPhone, iPad and Android, and if OpenCode is all you run it may be all you need. Tailscode has Claude Code, Codex and the rest in the same list, runs from iOS 18 on, and has native apps for the Mac and Linux.',
      },
      {
        q: 'Do I have to run opencode serve?',
        a: 'No. One small server runs every agent on the computer, and starts OpenCode when there is something to do.',
      },
      {
        q: 'Do local models work?',
        a: 'Yes. What you have set up in OpenCode is in the app’s list of models, and the computer does the thinking.',
      },
      {
        q: 'What does the computer need?',
        a: `${computerWith('OpenCode')} I build and test with OpenCode 2, and undo needs it.`,
      },
    ],
    makers: `OpenCode is made by Anomaly. ${noPart('Anomaly')}`,
    source: {
      name: 'OpenCode’s page on the App Store',
      url: 'https://apps.apple.com/us/app/opencode/id6788226734',
      read: '2 January 2027',
    },
  },
  {
    slug: 'oh-my-pi',
    name: 'Oh My Pi',
    title: 'Oh My Pi (omp) on iPhone, iPad and Mac, with Tailscode',
    description:
      'Your omp chats on your phone, with their real times, models and costs. Every provider and thinking level omp has, and jobs that report back by themselves.',
    short: 'Every chat omp wrote and every provider it reaches, at each thinking level.',
    heading: 'Oh My Pi, from your phone.',
    lead: 'If omp is on your computer, its chats are in the app, with every model it can reach at every thinking level. Send the next sentence from wherever you are.',
    shot: {
      name: 'phone-wall',
      alt: 'Five agents at work on an iPhone. Oh My Pi, at the bottom left, is thinking, with Claude Code above it and Gemini CLI and Codex at the top.',
      says: 'Oh My Pi at the bottom left, thinking.',
    },
    topics: [
      {
        id: 'chats',
        title: 'Every chat omp has kept.',
        lead: 'The app reads the transcripts omp keeps, so each chat has its own times, models and costs. Reading one changes nothing in it.',
        points: [
          {
            head: 'All its providers',
            body: 'Anthropic, OpenRouter, xAI, DeepSeek, Ollama Cloud, OpenCode Go and whatever else omp is signed in to, in one list you can search.',
          },
          {
            head: 'Jobs that report back',
            body: 'When a build it left running ends, omp reads the result and tells you, without a word from you.',
          },
          {
            head: 'Its questions',
            body: 'What it asks in the middle of the work is a card with the options as buttons.',
          },
          {
            head: 'Its own commands',
            body: 'Your skills and its commands work when you type them with a slash.',
          },
        ],
        shots: [
          {
            name: 'mac-switcher',
            alt: 'The model switcher on the Mac, open over a conversation: a search field, the model that runs now with its levels, six favourites from Anthropic, OpenAI and llama.cpp, and the recent models.',
            says: 'On the Mac, type to switch. Cloud models and local ones are in one list.',
          },
        ],
      },
      {
        id: 'own-gpu',
        title: 'A model on your own graphics card.',
        lead: 'What llama.cpp, Ollama, LM Studio or vLLM serve on the computer is in the same list, and the phone picks from it like from any other.',
        points: [
          {
            head: 'Six favourites',
            body: 'Keep six models with their levels one swipe away, a local one beside the cloud.',
          },
          {
            head: 'How full it is',
            body: 'The ring in the chat counts against the window omp states for the model, for a local one too.',
          },
        ],
        shots: [
          {
            name: 'phone-party',
            alt: 'The model sheet on an iPhone: six favourites at the top, the model that runs now with its levels, and under it the models by server and maker.',
            says: 'Six favourites, then everything else.',
          },
        ],
      },
    ],
    found: 'The app finds omp and adds it, with every chat you have.',
    faq: [
      {
        q: 'Does it ask before it runs a command?',
        a: 'No. Over the protocol it speaks with the server, omp would ask before every single command, so the server says yes for you. You see each one, and Stop ends the turn.',
      },
      {
        q: 'Do I need an API key?',
        a: 'Only where omp does. What you signed it in to on the computer goes on working, and there is nothing to type into the phone.',
      },
      {
        q: 'What happens when I delete a chat?',
        a: 'It goes from the app on all your devices. The transcript stays on the computer, because omp has no way to delete one.',
      },
      {
        q: 'I had omp-bridge. Do I lose anything?',
        a: 'No. The names, pins and marks you gave your chats come along, and the old server is turned off once it is quiet.',
      },
      {
        q: 'What does the computer need?',
        a: computerWith('omp'),
      },
    ],
    makers:
      'Oh My Pi is an open-source project by can1357 and its contributors. Tailscode is my own app, and they have no part in it.',
  },
  {
    slug: 'hermes',
    name: 'Hermes',
    title: 'Hermes Agent on iPhone, iPad and Mac, with Tailscode',
    description:
      'A native app for Hermes Agent: talk to it from your phone while it runs on your own computer, on a model from your own graphics card or a key that stays there.',
    short: 'On a model from your own graphics card, found by itself, or on a key.',
    heading: 'Hermes, from your phone.',
    lead: 'Hermes Agent runs on your own computer, and you talk to it in a native app: its tool calls, its plan and its answers, drawn like any other chat.',
    shot: {
      name: 'phone-hermes',
      alt: 'Hermes’s card on an iPhone: it is on the computer, it has a model from llama-swap and it answered, with a button to start a chat.',
      says: 'On the computer, with a model, and it answered.',
    },
    topics: [
      {
        id: 'model',
        title: 'A model in one press.',
        lead: 'Hermes needs a model before it can think. The app finds the model server your computer already runs and offers that first.',
        points: [
          {
            head: 'From your own graphics card',
            body: 'llama-swap, Ollama, LM Studio and vLLM are found by themselves. Pick a model, and Hermes thinks with it.',
          },
          {
            head: 'Or with a key',
            body: 'From OpenRouter, Anthropic, DeepSeek or xAI. It is kept on the computer and not on the phone.',
          },
          {
            head: 'Ready means it answered',
            body: 'The computer opens a real session first. When something is missing, the app says what.',
          },
          {
            head: 'Not installed yet?',
            body: 'With uv on the computer, adding it in the app is all there is to do.',
          },
        ],
        shots: [
          {
            name: 'phone-models',
            alt: 'The model sheet on an iPhone: four Claude models, and under them the models Hermes thinks with.',
            says: 'Hermes’s models under Claude’s, in one list.',
          },
        ],
      },
      {
        id: 'morning',
        title: 'Ask it every morning.',
        lead: 'Give Hermes a sentence and a time. The computer asks, also with your phone off.',
        points: [
          {
            head: 'One chat that remembers',
            body: 'Each run sees what the last one said, and stays quiet when nothing has changed. A failure always speaks.',
          },
          {
            head: 'Its memory stays its own',
            body: 'What it remembers and the skills it learns are in ~/.hermes, as before. Tailscode sets its model and nothing else.',
          },
        ],
        shots: [
          {
            name: 'phone-later',
            alt: 'Ask later on an iPhone: a question about the day’s news, weekdays 7:30 typed as the time, and the next date it means.',
            says: 'Say when, and see the date it means.',
          },
        ],
      },
    ],
    found:
      'Open the computer in the app, add Hermes from its agents and pick the model it should think with.',
    faq: [
      {
        q: 'Do I still need Telegram?',
        a: 'No, and you can keep it. This is one more way to talk to the Hermes you have, with the same memory and skills.',
      },
      { q: 'Does it ask before it runs a command?', a: asksNothing('Hermes') },
      {
        q: 'Can it all stay at home?',
        a: 'The thinking can, with a model on your own graphics card, and what you write goes to the computer over your own Tailscale network. What Hermes looks up on the web goes out, of course.',
      },
      {
        q: 'What does the computer need?',
        a: computerWith('Hermes, or uv to run it with,'),
      },
    ],
    makers: `Hermes Agent is made by Nous Research. ${noPart('Nous Research')}`,
  },
  {
    slug: 'antigravity',
    name: 'Antigravity and Gemini CLI',
    title: 'Antigravity and Gemini CLI on iPhone and Mac, with Tailscode',
    description:
      'Google’s coding agents on your own computer, from your phone. Sign Antigravity in from the phone, pick a Gemini model and how long it thinks, and read every change.',
    short: 'Google’s two. Antigravity is fetched for you and signed in from the phone.',
    heading: 'Antigravity, from your phone.',
    lead: 'Google’s coding agent runs on your own computer, on your Google AI plan or a Gemini API key. You send it work and read what it did from the phone. Gemini CLI works too.',
    shot: {
      name: 'phone-agents',
      alt: 'Six agents at work on an iPhone. Gemini CLI, at the top left, is running a command after it wrote a file, with Codex to its right and Claude Code below.',
      says: 'Gemini CLI at the top left, running a command.',
    },
    topics: [
      {
        id: 'sign-in',
        title: 'Sign it in from the phone.',
        lead: 'Add Antigravity in the app, open Google’s page and paste the code it gives you. If the computer has no Antigravity, the server fetches Google’s newest release first and checks it.',
        points: [
          {
            head: 'The agy you have',
            body: 'If Antigravity’s command line is there already, from version 1.5 on, that copy is used, and so is its sign-in.',
          },
          {
            head: 'How long it thinks',
            body: 'Each Gemini model at the thinking levels it takes, chosen for each chat.',
          },
          {
            head: 'Its questions',
            body: 'What it asks in the middle of the work is a card with the options as buttons.',
          },
          {
            head: 'Its list of steps',
            body: 'What it means to do is a list in the chat, and it ticks off as it goes.',
          },
        ],
      },
      {
        id: 'gemini-cli',
        title: 'Gemini CLI too.',
        lead: 'It runs beside Antigravity or on its own. Sign it in on the computer with your Google account, or give the app a Gemini API key.',
        points: [
          {
            head: 'The gemini you have',
            body: 'A copy on the computer is used as it is. Without one, npx runs it, which needs Node.js.',
          },
          {
            head: 'Beside the others',
            body: 'Its chats are in one list with those of Claude Code, Codex and the rest, and a chat can be carried from one to another.',
          },
        ],
        shots: [
          {
            name: 'pad-wall',
            alt: 'Six agents at work on an iPad, each over a plate with its name, its task and its latest step: Oh My Pi, Gemini CLI, Claude Code, OpenCode twice and Codex.',
            says: 'On the iPad: Gemini CLI in the middle of the top row, between Oh My Pi and Claude Code.',
          },
        ],
      },
    ],
    found:
      'Open the computer in the app and add Antigravity from its agents. It asks you to sign in to Google there.',
    faq: [
      {
        q: 'Do I need an API key?',
        a: 'No. Antigravity signs in with your Google account and uses your Google AI plan. A Gemini API key works too, and is kept on the computer in a file only you can read.',
      },
      { q: 'Does it ask before it runs a command?', a: asksNothing('either of them') },
      {
        q: 'What does the computer need?',
        a: 'A Mac with Apple silicon and macOS 15 or later, or Linux with glibc 2.35 or later. Antigravity needs nothing else on it, and Gemini CLI needs Node.js. The app runs on iOS 18 and later, macOS 26 and later, and Linux.',
      },
    ],
    makers: `Antigravity, Gemini and Gemini CLI are Google’s. ${noPart('Google')}`,
  },
];

/// What the page that lists them all says.
export const agentsPage = {
  title: 'Coding agents you can run from your phone, with Tailscode',
  description:
    'Claude Code, Codex, OpenCode, Oh My Pi, Hermes, Antigravity, Gemini CLI, goose and the rest of the ACP registry, on your own computer and in one app.',
  heading: 'Every agent you run.',
  lead: 'One small server on your computer runs them all. What is there already is found, and the rest are one press away.',
  /// What a page of one agent says of this one.
  short: 'goose, Kimi CLI, Qwen Code, GitHub Copilot and more than thirty others.',
  shot: {
    name: 'pad-wall',
    alt: 'Six agents at work on an iPad, each over a plate with its name, its task and its latest step: Oh My Pi, Gemini CLI, Claude Code, OpenCode twice and Codex.',
    says: 'Five makers’ agents on one iPad, each with its task, its model and its latest step.',
  } satisfies Shot,
  others:
    'Anything else that speaks the Agent Client Protocol runs the same way: goose, Kimi CLI, Qwen Code, GitHub Copilot, DeepSeek Harness, Cursor, Kiro CLI, Auggie CLI and Mistral Vibe among them. The app lists the protocol’s whole registry, more than forty agents, with one press to add each.',
  found:
    'The app adds the agents it finds on the computer. The rest are in a list there, one press each.',
  faq: [
    {
      q: 'Which of them ask before they run a command?',
      a: 'OpenCode, where its own permission rules say so. The others are given leave by the server, and Claude Code is started with every tool allowed, so that a turn never waits for a phone in a pocket. You see every command and every change, and Stop ends the turn.',
    },
    {
      q: 'Do they share anything?',
      a: 'The list, the board, the queue and the schedules. Each keeps its own sign-in, settings and memory on your computer. A chat can be carried from one to another, and the next one starts from a short brief of it.',
    },
    {
      q: 'Do I need an API key?',
      a: 'Not for Tailscode. Each agent stays signed in on the computer the way you signed it in, with a plan or with a key.',
    },
    {
      q: 'Can I look first?',
      a: 'Yes. The app has a demo with sample chats, and it needs no computer at all.',
    },
  ] satisfies Faq[],
  makers:
    'These agents belong to the people and companies that make them. Tailscode is my own app: none of them made it, endorses it or has a part in it.',
};
