/// A picture of the app by its name in `tailscode-figures.json`, whose first word is the device it is on.
export interface Shot {
  name: string;
  alt: string;
  says: string;
}

export interface Topic {
  id: string;
  /// What the list beside the tour calls it.
  short: string;
  title: string;
  lead: string;
  points?: (string | { head: string; body: string })[];
  shots?: Shot[];
  /// What it needs, or how finished it is.
  fine?: string;
}

/// Everything Tailscode does, a topic for each thing, in the order the tour goes. What is new in the
/// app gets its topic here; the landing page stays as short as it is.
export const tour: Topic[] = [
  {
    id: 'finished',
    short: 'Home',
    title: 'Home is one board.',
    lead: 'One sentence says who needs you and what is working. Under it are the chats waiting on you, working, pinned and recent, in that order.',
    points: [
      'Notifications say what happened: how long it took, what it changed and the first of what it said. Reply from the Lock Screen to start the next turn.',
      'While Tailscode on your Mac or Linux desk sees you at the computer, the phone stays quiet, and a notice goes away once its chat is read anywhere.',
    ],
    shots: [
      {
        name: 'phone-home',
        alt: 'Home on an iPhone: one sentence that says who needs you and what is working, with the chats under it.',
        says: 'Who needs you, what is working, then your chats.',
      },
    ],
  },
  {
    id: 'transcript',
    short: 'Reading a turn',
    title: 'Read the whole turn. Steer the next one.',
    lead: 'Queue a message while a turn runs, edit it before it goes, or stop the turn on the server. A turn is not a scrollback: it is one head that opens to its numbered steps.',
    points: [
      'Ironwit folds a turn’s thinking and tool runs into one head you open to read, search and replay every step.',
      'The agent’s own account sits beside the steps: what it said, its plan, the work between, and the result it can honestly claim.',
      'Diffs, commands and their real output are inline, and code copies byte for byte.',
      'Send screenshots and photos. The pictures the agent shows you gather in one strip under its turn and open from where they sit.',
    ],
    shots: [
      {
        name: 'phone-steer',
        alt: 'A turn at work on an iPhone, with the next message queued under it.',
        says: 'The next message waits its turn.',
      },
      {
        name: 'mac-ironwit',
        alt: 'A working turn on the Mac under its Ironwit head, the steps counted by kind, with code the agent wrote below.',
        says: 'Ironwit on the Mac: the thinking and the tool runs, folded into one head.',
      },
    ],
  },
  {
    id: 'lockscreen',
    short: 'Approvals',
    title: 'When you want a say, it asks.',
    lead: 'Run an agent in a mode that asks first, and risky commands wait for you and your Face ID, wherever you are.',
    points: [
      'An approval shows the exact command or the exact edit, and asks for Face ID or your passcode. A question shows its options as buttons.',
      'One Live Activity on your Lock Screen follows every chat on a machine, what needs you first. A single turn can have its own, with its plan, latest steps and model.',
      'When the app is closed, iOS holds the wait and the notification still fires, straight over your tailnet.',
      'In the car, an iPhone on the dashboard says who needs you and takes your answer by voice. What cannot be undone waits until you park, and steering while the car moves is free.',
    ],
    shots: [
      {
        name: 'phone-approval',
        alt: 'A chat on an iPhone stopped at an approval, the edit shown as a diff, with Allow once, Always and Deny.',
        says: 'The exact edit, before you allow it.',
      },
    ],
  },
  {
    id: 'agents',
    short: 'The Colosseum',
    title: 'Every agent. One board.',
    lead: 'Claude Code, Codex, Hermes, OpenCode and any ACP agent, on your own computers. One screen answers who needs you, what is working and what finished.',
    points: [
      'The Colosseum puts every running agent on one live stage: what it is doing, how much context it has left, and an approval or a question you answer right there.',
      'Leave it on a screen of its own, or look in on one agent without opening its chat: its step, its last moves, its helpers.',
      'Its second room is the raid: everybody at work fights one boss together, thirteen in turn, to a score of its own.',
    ],
    shots: [
      {
        name: 'phone-agents',
        alt: 'The Colosseum on an iPhone: agents on pedestals, each with its task and its latest step.',
        says: 'Every one of them, on your own computers.',
      },
      {
        name: 'phone-wall',
        alt: 'The Colosseum full screen on an iPhone, every agent and its helpers live.',
        says: 'Leave it on. Hold to approve.',
      },
      {
        name: 'phone-peek',
        alt: 'One agent looked in on from the board: what it is doing now, its last steps and its helpers.',
        says: 'Look in on any of them.',
      },
      {
        name: 'pad-wall',
        alt: 'The Colosseum on an iPad: six running agents as sculpted fighters on their own ground, each over a plate with its task, its context and its latest step.',
        says: 'On the iPad, each on its own ground.',
      },
    ],
  },
  {
    id: 'journal',
    short: 'The Journal',
    title: 'A page for every day.',
    lead: 'Open the Journal and read what your agents did today, yesterday or in a whole week: every change, chat and project, on all your computers.',
    points: [
      'The day is a lake. The land is as tall as each hour was busy, every light on it is a change, and you drag the sun to any hour to see what happened then.',
      'Apple Intelligence writes it on your device: a headline, a few lines, and one sentence for each chat. The words dry onto the page as they come.',
      'The app does the counting. A sentence with a number or a name that is not in the count never reaches the page, and without Apple Intelligence the page is whole all the same.',
      'Questions still waiting for you stand at the top, and what is not pushed yet is marked. Open a chat’s line to see its changes, or go straight to the chat.',
    ],
    shots: [
      {
        name: 'phone-journal',
        alt: 'The Journal on an iPhone: a mountain lake drawn from the hours of a Saturday, a headline and three lines about the day under it, then the day in numbers.',
        says: 'Saturday, in a headline.',
      },
      {
        name: 'phone-journal-writing',
        alt: 'The Journal while Apple Intelligence writes it: an aurora over the lake, the headline already there and the lines under it still to come.',
        says: 'An aurora while it is being written.',
      },
    ],
    fine: 'On iPhone, iPad and Mac.',
  },
  {
    id: 'cast',
    short: 'Faces',
    title: 'Every agent has a face.',
    lead: 'Sixty-four characters stand for the agents, the model makers and the services, and each acts out what its agent is doing. One look down the list says who is thinking, who is done and who is asking for you.',
    points: [
      'They fight in the Colosseum too, and everything there is true: health is the context left, a blow is a tool call, and an approval is answered right there.',
      'Give any agent, model or service another face, with a small one at its shoulder if you like, in Settings › Icons. Your other devices wear it too.',
      'Pro adds three sets: Chess Masters, Starmetal Chess and Origami Lanterns, the ones on the lake.',
    ],
    fine: 'Keeping your choices the same on every device needs tailscode-server 1.89 or later.',
  },
  {
    id: 'models',
    short: 'Models',
    title: 'Any agent. Any model.',
    lead: 'Hermes or Opus, even on your own GPU, picked for each chat.',
    points: [
      'Whatever your agent can run, from cloud models to a local model served by Ollama or llama.cpp on your own machine, with its reasoning effort.',
      'Carry a conversation to another model: the next one gets a short brief of the chat and picks up the thread.',
      'A party of six favourite models and their effort levels, one tap or one swipe of the model pill away.',
    ],
    shots: [
      {
        name: 'phone-models',
        alt: 'The model sheet on an iPhone: the party on top, the model that runs now with its effort, then every model by maker.',
        says: 'A cloud model or a local one, per chat.',
      },
      {
        name: 'phone-carry',
        alt: 'A chat on an iPhone carried on by another model, which starts from a short brief.',
        says: 'Switch models, keep the thread.',
      },
      {
        name: 'phone-party',
        alt: 'The party of six on an iPhone: a model and its effort in each slot.',
        says: 'Six models, one swipe away.',
      },
      {
        name: 'phone-gpu',
        alt: 'A chat on an iPhone that asked what is eating the GPU, with the answer.',
        says: 'Ask your machine anything.',
      },
    ],
  },
  {
    id: 'switcher',
    short: 'Model switcher',
    title: 'On the desk, type to switch.',
    lead: 'Open the model pill on the Mac or on Linux and start typing. The model you want is one Return away, on the server you mean, without leaving the conversation.',
    points: [
      'Every model your machines run is listed once. Return takes it, Shift-Return files it in the party of six.',
      'A model several of your servers offer runs on the one you picked it on, or the one you use it on most. Tab turns to the next, and a card’s menu settles it.',
      'What runs now sits on top with its effort ladder, so a level is one click. All models reads a model before you take it: its context, its levels, every server that runs it and what a pick does to the chat.',
    ],
    shots: [
      {
        name: 'mac-switcher',
        alt: 'The model switcher on the Mac, open over a conversation: a search field, the model that runs now with its effort ladder, six party cards that each name their server, and the recent models.',
        says: 'Search, what runs now, six favourites and where each one runs.',
      },
    ],
    fine: 'The switcher is in the Mac and Linux apps. On iPhone and iPad a held party card says which server runs it.',
  },
  {
    id: 'discover',
    short: 'Worth a look',
    title: 'Find your next model.',
    lead: 'New models land every week, and the one worth switching to is rarely the loudest. The chooser reads OpenRouter’s week beside your own list and sets the one worth a look on top: a model your machines already run, and why it is moving.',
    points: [
      'Worth a look leads the list: one model your own servers already offer that is rising this week, why, and its figures against the one you use now. One press takes it; “Don’t suggest it” puts it away until you want it back.',
      'This week’s board, every entry wearing its maker’s mark: what is rising, what is new and what is most used on OpenRouter, and which of them your machines can run today.',
      'Held wide, the chooser opens over the whole screen on iPad, in the window’s own sheet on the Mac and in the Studio’s sheet on Linux, with the week in a column of its own beside the list.',
    ],
    shots: [
      {
        name: 'desk-models',
        alt: 'The model chooser on Linux: the machine’s models on the left, the model being read in the middle, and a column for this week on the right with a card worth a look above OpenRouter’s board.',
        says: 'The week beside your own list, here on Linux.',
      },
    ],
    fine: 'The week is read from OpenRouter’s public rankings; nothing about your chats, models or machines leaves the device to get it.',
  },
  {
    id: 'peers',
    short: 'Model peers',
    title: 'Bring another model in.',
    lead: 'One model leads the chat and the others sit beside it as peers: a second opinion, a check on the work, or a cheaper model for the legwork, each answering where the lead asked.',
    points: [
      'Type @ in the box and pick any model on your tailnet, or one from your party. The chat’s model leads and calls each peer where it wants a second hand.',
      'Each peer answers in a card of its own at the point the lead called it, and its chat nests under the lead’s in the list and goes into the archive with it.',
      'A provider that refuses a model, from an empty balance to a rate limit, is named in one sentence that says when it takes requests again, and the @ list ranks it below the models that are ready.',
    ],
    fine: 'Model peers are in beta on iPhone, iPad, Mac and Linux, and need tailscode-server 1.72 or later.',
  },
  {
    id: 'any-agent',
    short: 'Hermes and others',
    title: 'Hermes, and any agent. Nothing new to install.',
    lead: 'Hermes and every other agent that speaks the Agent Client Protocol run on the machine you already connected. The server finds them, proves each with a real session, and puts them in the model pill.',
    points: [
      'Hermes, Gemini CLI, Codex, goose, Kimi, Qwen Code, Copilot and the rest of the ACP registry, through the tailscode-server already on your machine. Nothing new to install, pair or open.',
      'Ready means it answered: the machine opens a real session in each agent before calling it ready, and says in its own words what is missing when it is not.',
      'No model of its own? Give it one tap of the GPU you already run: llama-swap, ollama, LM Studio and vLLM are found and offered first. Keys stay on the machine.',
    ],
    shots: [
      {
        name: 'phone-hermes',
        alt: 'Hermes’s card on an iPhone: it is on the machine, it has a model and it answered.',
        says: 'Hermes thinks with the GPU you already have.',
      },
    ],
    fine: 'Hermes, ACP agents and schedules need tailscode-server 1.17 or later.',
  },
  {
    id: 'studio',
    short: 'Studio',
    title: 'Say a picture. Your GPU paints it.',
    lead: 'Describe it on the phone and put the phone away. The graphics card at home does the work, and you watch the sketch take shape or come back to the finished picture.',
    points: [
      'Send one picture and write the next. They wait in line on the machine, each with its own words, and any of them can be stopped.',
      'Lock the phone and it goes on painting. The Lock Screen shows the sketch and a clock, and a notice comes when the picture should be ready.',
      'Start from a photo of your own: circle what should change with a finger or Apple Pencil, then say how.',
      'Paint again, edit the result, or animate it into a clip. Everything the machine has made is on one shelf.',
    ],
    shots: [
      {
        name: 'phone-studio',
        alt: 'The Studio on an iPhone: a fjord at sunrise coming up out of an opening of coloured light, step 15 of 25, and the next picture waiting behind it.',
        says: 'One painting, the next in line.',
      },
      {
        name: 'phone-studio-lock',
        alt: 'The iPhone’s Lock Screen: a card with the sketch of the picture being painted, a clock and a Stop button.',
        says: 'With the phone away: the sketch, a clock and Stop.',
      },
      {
        name: 'desk-studio',
        alt: 'The Studio on Linux: a finished picture of northern lights over a log cabin, buttons to save it, paint it again, use it as a reference or animate it, the box for the words below, and a shelf where the next picture is being painted.',
        says: 'The same Studio on the desk. One picture is done, the next is painting on the shelf.',
      },
    ],
    fine: 'The Studio is in alpha on iPhone, iPad, Mac and Linux. It needs ComfyUI on a machine in your tailnet: Qwen-Image or FLUX 3 Klein for pictures, LTX for clips. The files stay in that machine’s own output folder.',
  },
  {
    id: 'blender',
    short: 'Blender',
    title: 'Ask for a model. Turn it in the chat.',
    lead: 'When your agent makes something in Blender, it stands under the reply on Blender’s own picture of it. Put a finger on it and it turns, drawn by a Metal renderer of the app’s own and lit as the scene is lit.',
    points: [
      'Touch a part and its Blender name goes into your message. “Make Handle_L thicker” is one touch and two words.',
      'Open it beside the chat on an iPad, a Mac or Linux and keep it there while the agent works. The new version takes the old one’s place at the same angle.',
      'On an iPhone or iPad, stand it in your room at its real size.',
      'An older answer keeps the model as it was then, also after the agent has saved over it.',
    ],
    shots: [
      {
        name: 'phone-blender',
        alt: 'A chat on an iPhone: a red teapot on a wooden table under the agent’s reply, its brass handle lit up and the handle’s name in the message box.',
        says: 'One touch on the handle, and its name is in the message.',
      },
      {
        name: 'pad-blender',
        alt: 'A chat on an iPad with the teapot open beside it, turned to one side, with buttons to play it, see it in your room and turn it back.',
        says: 'Beside the chat on the iPad, for as long as the work goes on.',
      },
    ],
    fine: 'On iPhone, iPad, Mac and Linux, where OpenGL does the drawing. The agent’s computer needs Blender. USDZ, GLB, FBX, OBJ, STL and PLY files work too.',
  },
  {
    id: 'schedules',
    short: 'Schedules',
    title: 'Ask every morning. Your machine does.',
    lead: 'Say when: weekdays 7:30. Schedules live on the machine, not the phone, so it asks with your phone off.',
    points: [
      'Hold Send and pick a time, or say it: weekdays 7:30, every 2 hours, fri 17:00. The date it means is shown before anything is saved.',
      'The machine asks, whether or not your phone or computer is on, with any agent and model.',
      'Repeats keep one conversation that remembers, and stay quiet when nothing changed. A failure always speaks.',
    ],
    shots: [
      {
        name: 'phone-later',
        alt: 'Ask later on an iPhone: a time said in words, and the date it means before it is saved.',
        says: 'Say when, and see the date it means.',
      },
      {
        name: 'phone-scheduled',
        alt: 'Scheduled on an iPhone: every machine’s schedules, the soonest first.',
        says: 'Every machine’s schedules, soonest first.',
      },
    ],
  },
  {
    id: 'masters',
    short: 'Masters',
    title: 'Give a machine a standing role.',
    lead: 'A master is a specialist that lives on your machine. It keeps a charter and a notebook, starts every task briefed with both, and hands back a debrief you approve before anything is remembered.',
    points: [
      {
        head: 'A role that stays',
        body: 'A charter, the skills it adopts and a notebook it keeps. iPadOS, Server, Releases: whatever you would hand to a specialist.',
      },
      {
        head: 'Every task starts briefed',
        body: 'A task is a fresh session that begins with the charter, the notebook and the last journal entries, so it never works from a conversation that has gone stale.',
      },
      {
        head: 'It ends in a debrief',
        body: 'What it learned comes back as notebook changes you accept or skip. Nothing is remembered that you did not approve.',
      },
      {
        head: 'Guards and a bench it proves',
        body: 'Checks run on the machine’s own clock and stay quiet while they pass; a guard that starts failing is news. The bench says which devices are really there.',
      },
    ],
    shots: [
      {
        name: 'phone-master',
        alt: 'A master’s page on an iPhone: its charter, its bench of devices and its guards with their last results.',
        says: 'The role, the bench it proves and its guards.',
      },
      {
        name: 'phone-debrief',
        alt: 'A task’s debrief on an iPhone: the notebook changes it proposes, with Add, Retire and Skip on each.',
        says: 'Each change to the notebook is yours to accept or skip.',
      },
    ],
    fine: 'Masters is in beta and needs tailscode-server 1.38 or later.',
  },
  {
    id: 'money',
    short: 'Spend and quotas',
    title: 'See what it costs.',
    lead: 'Every turn priced, every month totalled across machines. The numbers come from the machines that hold the transcripts, so nothing about your spend is sent anywhere to be added up.',
    points: [
      'Every conversation priced, every month totalled across your machines, by model, project and tool.',
      'Plan limits and quotas per provider and account, with the pace and turns left, on Home and in widgets: walls first.',
      'Count it in anything: percent, money, gold, coffees or a unit you make up. Say how many a full week holds, and your limits and what each chat costs are told in it on every device.',
      'Always marked an estimate: a subscription bills a flat fee, so the figure is what the same work costs through the API, never a bill.',
    ],
    shots: [
      {
        name: 'phone-costs',
        alt: 'The month on an iPhone: what it cost across machines, by model and by project.',
        says: 'The month, across every machine.',
      },
      {
        name: 'phone-unit',
        alt: 'Choosing what limits and costs are counted in on an iPhone: this week reads 3,400 of 10,000 gold.',
        says: 'A week, counted in gold.',
      },
    ],
  },
  {
    id: 'terminal',
    short: 'Terminal',
    title: 'A real terminal. On every screen.',
    lead: 'When you want the shell itself, it is there: your machine’s own login shell, kept by the server and drawn natively on the phone, the iPad, the Mac and Linux.',
    points: [
      {
        head: 'The shell is the machine’s',
        body: 'The server holds your login shell, so it outlasts the app: close the window, come back, and the shell is where you left it with its recent output.',
      },
      {
        head: 'One engine, drawn natively',
        body: 'The same terminal engine, libghostty-vt, on every client, drawn by Metal on Apple devices and by GTK on Linux. No web view.',
      },
      {
        head: 'The keys glass leaves out',
        body: 'Escape, tab, control and the arrows ride above the iPhone keyboard, so vim and a pager work from the couch.',
      },
      {
        head: 'cd aims the next split',
        body: 'On the desktops a new split opens its chat in the folder the shell is standing in.',
      },
    ],
    shots: [
      {
        name: 'phone-terminal',
        alt: 'The terminal on an iPhone, with escape, tab, control and the arrows above the keyboard.',
        says: 'On the phone, with the keys it needs.',
      },
      {
        name: 'display-terminal',
        alt: 'The terminal on a Linux desktop, a pane under the transcript, after git status, swift test and git log.',
        says: 'On Linux, under the transcript.',
      },
      {
        name: 'pad-terminal',
        alt: 'The terminal on an iPad, a screen of its own beside the chat list.',
        says: 'On the iPad, beside the chats.',
      },
      {
        name: 'mac-terminal',
        alt: 'The terminal on a MacBook Pro, a pane under the transcript.',
        says: 'On the Mac, under the transcript.',
      },
    ],
    fine: 'The terminal needs tailscode-server 1.38 or later.',
  },
  {
    id: 'desks',
    short: 'iPad, Mac and Linux',
    title: 'Three desks. One vocabulary.',
    lead: 'The phone is the remote. On iPad, the Mac and Linux it is a desk: panes tile with the keys you already know, and every one of them shows the same conversations.',
    points: [
      {
        head: 'iPhone and iPad',
        body: 'Send, steer, approve, and watch the turn finish on your Lock Screen. On iPad it becomes a workspace: sidebar, chat list and conversation side by side.',
      },
      {
        head: 'Mac',
        body: 'The same desk with Apple’s materials: the Agents window and wall, split panes, the terminal and a global quick-ask key. On the Mac App Store under the same purchase as the iPhone app.',
      },
      {
        head: 'Linux',
        body: 'A full desk in GTK4: split panes, the terminal, web and video panes, a global quick-ask key. In the AUR and on GitHub.',
      },
    ],
    shots: [
      {
        name: 'desk-split',
        alt: 'Four panes tiled in one window on Linux: a live turn in one, a debrief waiting in another and two more conversations beside them.',
        says: 'Linux: four panes, four sessions, the live count in the title bar.',
      },
      {
        name: 'mac-split',
        alt: 'Three conversations on the Mac in tiled panes in one window.',
        says: 'Mac: the same splits under Apple’s glass.',
      },
      {
        name: 'pad-live',
        alt: 'The workspace on an iPad: places and servers in the sidebar, every chat beside it, and a live turn filling the rest.',
        says: 'iPad: a workspace, not a stretched phone.',
      },
    ],
  },
  {
    id: 'iphone-duo',
    short: 'iPhone Duo',
    title: 'Two displays, one conversation.',
    lead: 'Shut, it is the pocket remote. Open it and your chats stand beside the conversation, right where you were.',
  },
  {
    id: 'far-reach',
    short: 'Far Reach',
    title: 'Far Reach. A theme that is a place.',
    lead: 'Signal lights over deep space by night, one sun over the dunes by day. Most pictures on this page wear its day. It is one of ten themes, each with two faces.',
  },
  {
    id: 'cloud-nine',
    short: 'Cloud Nine',
    title: 'Cloud Nine. A place in the clouds.',
    lead: 'Sparkles and pink hearts over moonlit clouds by night, a rainbow over candy-floss clouds by day, and the work an agent hands off wrapped in polka dots. Every signal is a glowing gel pen.',
  },
  {
    id: 'setup',
    short: 'Setting up',
    title: 'Set up in one line. No SSH, no tmux.',
    lead: 'One line on the computer your agents live on installs one server for all of them and ends with a QR code. Scan it, confirm, and the app has your machine.',
    shots: [
      {
        name: 'phone-setup',
        alt: 'Setting up on an iPhone: the server’s one-line installer and the QR code to scan, with the tailnet already checked.',
        says: 'The app checks each step as you go.',
      },
    ],
  },
  {
    id: 'trust',
    short: 'What travels where',
    title: 'Three facts you can check.',
    lead: 'Your iPhone talks to your computer over your own Tailscale. Nothing of mine sits in between, and your chats and code go nowhere else.',
  },
  {
    id: 'features',
    short: 'And the rest',
    title: 'And the rest.',
    lead: 'What has no picture above, and is in the app all the same.',
  },
];
