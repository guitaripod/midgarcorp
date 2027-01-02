/// A picture of the app by its name in `screenshots/crucible/web-<name>.webp`, whose first word is the device it is on.
export interface Shot {
  name: string;
  alt: string;
  says: string;
}

/// What plays or stands on the television of the living room: a film or a still of `screenshots/crucible/films`, in the
/// light of the chapter it is from.
export interface Screen {
  film: string;
  light: string;
  says: string;
}

export interface Topic {
  id: string;
  /// What the list beside the tour calls it.
  short: string;
  title: string;
  lead: string;
  points?: { head: string; body: string }[];
  shots?: Shot[];
  screen?: Screen;
  /// What it needs, or what of it is free.
  fine?: string;
}

/// Everything Crucible 2 does, a topic for each thing, in the order of an evening: getting to a film, playing it, and all
/// that is around it. What is new in the app gets its topic here; the landing page stays as short as it is.
const two: Topic[] = [
  {
    id: 'house',
    short: 'Every screen',
    title: 'One app for the whole house.',
    lead: 'iPhone, iPad and Apple TV share one App Store listing, one engine and one Crucible Pro purchase. Each opens on what you were watching.',
    shots: [
      {
        name: 'phone-home',
        alt: 'Crucible on iPhone: Home with The Salt Road and Continue Watching',
        says: 'iPhone',
      },
      {
        name: 'ipad-home',
        alt: 'Crucible on iPad: Home beside the library sidebar',
        says: 'iPad',
      },
    ],
    points: [
      {
        head: 'Keeps your place',
        body: 'Back at the exact moment after sleep, a dropped stream or on another device, with a short rewind after a break.',
      },
      {
        head: 'Something for tonight',
        body: 'Say how long you have and Home keeps what finishes in time, or flick through Clips: short scenes from your own library that never spoil.',
      },
      {
        head: 'Arranged your way',
        body: 'Hold a library’s buttons or Home’s rows and drag them into order, sort by what matters to you, and pick the size of the tiles.',
      },
      {
        head: 'On a Mac and on Linux',
        body: 'The iPad app runs on a Mac with Apple silicon, and Linux has an app of its own.',
      },
    ],
  },
  {
    id: 'words',
    short: 'Your own words',
    title: 'Search for what you remember.',
    lead: 'A scene, a plot, half a title, spelt any way you like. Crucible finds the film or the episode, says why it fits, and plays it from that scene.',
    shots: [
      {
        name: 'phone-own-words',
        alt: 'Search on iPhone for map hidden in a lighthouse: the top result is The Salt Road, season 1, episode 3, with the reason it fits and a button that plays the scene',
        says: 'The scene you remember, found and played.',
      },
    ],
    points: [
      {
        head: 'It reads the subtitles',
        body: 'Your words are held against your titles, their stories and what is said in them, so a line is enough.',
      },
      {
        head: 'Not on your server?',
        body: 'It names the title all the same, and your Seerr can fetch it.',
      },
    ],
    fine: 'Free, on every device, with Crucible Server and a model on your own network. Your words and your library stay there.',
  },
  {
    id: 'player',
    short: 'The player',
    title: 'Ready before you press Play.',
    lead: 'Instant Start has the picture there as you press Play, and scrubbing shows a preview the moment you point at it.',
    screen: {
      film: 'play',
      light: 'filler',
      says: 'Singularity is chosen on Home and plays at once, full screen, from where it was left.',
    },
    points: [
      {
        head: 'Skips what you’ve seen',
        body: 'Intro, recap, preview and credits, from Plex markers and your files’ own chapters: as a button, on their own, or not at all, for each show.',
      },
      {
        head: 'Rate it while the credits play',
        body: 'Rate & Comments comes up beside Skip Credits: your stars and what people say about it, with the picture playing on in its corner.',
      },
      {
        head: 'Still watching?',
        body: 'It asks before a season plays on to an empty room, and a Sleep Timer stops it for you.',
      },
      {
        head: 'Picture First',
        body: 'In beta: nothing at all over the picture until you ask for it.',
      },
    ],
  },
  {
    id: 'essentials',
    short: 'No filler',
    title: 'Skip the filler.',
    lead: 'Essentials hides the anime-only episodes of long shows, the ones that adapt no chapter of the manga: Dragon Ball Super goes from 131 episodes to 110, and Up Next follows.',
    shots: [
      {
        name: 'phone-essentials-offer',
        alt: 'Paper Lanterns in Crucible on iPhone, offering to skip its 11 anime-only episodes',
        says: 'It offers, and you decide.',
      },
    ],
    points: [
      {
        head: 'From an open list',
        body: 'Crucible Guides records, episode by episode, which chapters an anime adapts. Anyone can add a show to it.',
      },
      {
        head: 'Any episode comes back',
        body: 'A long press brings back the one you do want to see.',
      },
    ],
  },
  {
    id: 'covered',
    short: 'Unspoiled',
    title: 'Keep it unspoiled.',
    lead: 'Spoilers & Scores blurs ratings, comments, synopses, and an episode’s title, story and picture until you’ve watched.',
    shots: [
      {
        name: 'phone-covered',
        alt: 'Ironwood on iPhone with its scores, its synopsis and the pictures and stories of season 3 blurred',
        says: 'A tap shows what’s under the blur.',
      },
    ],
    points: [
      {
        head: 'Start from a mix',
        body: 'No Spoilers, or My Own Opinion First. Or choose each thing yourself.',
      },
      {
        head: 'Its own answer for any title',
        body: 'The show you have seen five times can show everything, and the new one nothing.',
      },
    ],
    fine: 'Free. Crucible Server keeps your choices the same on all of your devices.',
  },
  {
    id: 'watch',
    short: 'What to Watch',
    title: 'Say what you feel like.',
    lead: 'What to Watch picks from your own library, with a reason for each, and only titles you have can come back.',
    shots: [
      {
        name: 'phone-what-to-watch',
        alt: 'What to Watch on iPhone: five picks from the library for Something light for tonight, each with a reason',
        says: '“Something light for tonight.”',
      },
    ],
    points: [
      {
        head: 'Previously On',
        body: 'Catches you up on a show before you press play, and never past the episodes you’ve seen.',
      },
      {
        head: 'Discover what’s next',
        body: 'What’s trending, popular and picked for you on Trakt, with charts, search and filters. Every title opens on Crucible’s own page.',
      },
    ],
    fine: 'What to Watch and Previously On are Crucible Pro, after one real answer each to try them, and run only when you ask.',
  },
  {
    id: 'light',
    short: 'Eye Comfort',
    title: 'Easy on your eyes at night.',
    lead: 'Eye Comfort lays a warm, dimmer light over the whole app and the film in it. Evening is mild. Bedtime is very dark, for falling asleep to.',
    screen: {
      film: 'comfort',
      light: 'comfort',
      says: 'Singularity on the television, under Eye Comfort’s warm Evening light.',
    },
    points: [
      {
        head: 'Hold Play/Pause',
        body: 'On Apple TV that goes from one light to the other, from anywhere in the app.',
      },
      {
        head: 'Your own warmth',
        body: 'Each light keeps its own warmth and brightness, and Bedtime can come on with the Sleep Timer.',
      },
    ],
    fine: 'Free, on iPhone, iPad, Apple TV and Linux. It changes only Crucible’s own picture, never your television’s settings.',
  },
  {
    id: 'livetv',
    short: 'Live TV',
    title: 'Live TV, with a real guide.',
    lead: 'Plex’s free channels, the tuner on your Plex server with its recordings, and the channel playlists of a TV provider you subscribe to, in one guide you can search.',
    screen: {
      film: 'live',
      light: 'live',
      says: 'The guide of Live TV on the television: channels down the side and what is on them across the evening. One is chosen, and plays.',
    },
    points: [
      {
        head: 'No tuner?',
        body: 'Your own library fills the guide: films by decade and genre, and the shows you pick, always on and the same on every device.',
      },
      {
        head: 'Zap as you used to',
        body: 'Keep favourites, and change channel from the remote or the Lock Screen.',
      },
    ],
    fine: 'In beta. Crucible brings no channels of its own: it plays what you already have.',
  },
  {
    id: 'couch',
    short: 'Apple TV',
    title: 'Made for the couch.',
    lead: 'Built for the Siri Remote: a Home that follows focus, a tab for every library, and the same search in your own words, typed or dictated.',
    screen: {
      film: 'words',
      light: 'words',
      says: 'A search on the television for an old soldier breaks into a battery factory. The answer is Charge, with the reason it fits and a button that plays the scene.',
    },
    points: [
      {
        head: 'The player you know',
        body: 'Apple TV’s own, with Skip Intro and Up Next in it, so the remote does what it does everywhere else.',
      },
      {
        head: 'Top Shelf',
        body: 'What you were watching, before you even open the app. Crucible Pro.',
      },
    ],
  },
  {
    id: 'ipad',
    short: 'iPad',
    title: 'Made for iPad.',
    lead: 'A sidebar with every library, grids that grow with the window, several windows at once, and a menu bar.',
    shots: [
      {
        name: 'ipad-library',
        alt: 'The Movies library on iPad with the sidebar, a Continue banner and Recently Watched',
        says: 'Every library, one tap away.',
      },
    ],
    points: [
      { head: 'With a keyboard', body: 'Space plays, S skips the intro, Command-F searches.' },
      {
        head: 'Offline downloads',
        body: 'Movies, whole seasons or single episodes on iPhone and iPad, in the background, at the quality you pick. Crucible Pro takes as many as you like.',
      },
    ],
  },
  {
    id: 'community',
    short: 'Trakt',
    title: 'See what people say.',
    lead: 'Every movie, show and episode has its community: the score and how the votes spread, and the reviews and comments people wrote. Write your own, reply and react.',
    shots: [
      {
        name: 'ipad-community',
        alt: 'Cold Meridian’s Trakt community on iPad: a 79% score with its vote histogram, what people loved and didn’t, and review cards',
        says: 'What people loved, and what they didn’t.',
      },
    ],
    points: [
      {
        head: 'Recorded as you watch',
        body: 'What you play goes to Trakt by itself, downloads included, and what Trakt knows from elsewhere comes back.',
      },
      {
        head: 'Everyone in the cast',
        body: 'Anyone in the cast or crew opens on their portrait, their story and their whole filmography, with the titles on your server marked.',
      },
    ],
    fine: 'The score, scrobbling and the top comments are free. Crucible Pro opens every comment, What People Say, who is watching right now and the members behind it all.',
  },
  {
    id: 'viewing',
    short: 'Statistics',
    title: 'Know your viewing.',
    lead: 'Statistics turns your Plex history into watch time, streaks, an activity heatmap, binges and taste. The year ends in a poster to share as a Story or a Square.',
    shots: [
      {
        name: 'phone-stats',
        alt: 'Statistics on iPhone: 588 hours watched in 2026, days active, a streak and the longest binge',
        says: 'The demo’s year: 588 hours.',
      },
      {
        name: 'phone-share-preview',
        alt: 'The Year in Review poster on iPhone, ready to share',
        says: 'And its poster.',
      },
    ],
    fine: 'The last week is free; every range and the poster are Crucible Pro. With Trakt connected it counts everything you watched elsewhere too.',
  },
  {
    id: 'requests',
    short: 'Requests and sharing',
    title: 'Ask for it, and pass it on.',
    lead: 'Ask for what your server lacks through your own Seerr, Overseerr or Jellyseerr, watch it arrive, then play it.',
    points: [
      {
        head: 'Send it to someone',
        body: 'Any title, collection, playlist or watchlist is a link that opens in any browser. In Crucible it opens the copy on your own server.',
      },
      {
        head: 'Yours to run',
        body: 'For the server’s owner: Fix Match, artwork, Edit Details, a dashboard of who is watching, and Stop Stream, on every device.',
      },
      {
        head: 'Everyone’s requests',
        body: 'Approving, declining and retrying what others asked for is Crucible Pro.',
      },
    ],
  },
  {
    id: 'server',
    short: 'Crucible Server',
    title: 'Crucible Server, if you want it.',
    lead: 'A free companion for the computer that runs Plex, Linux or macOS. Start it, scan one code with Crucible, and it works with a model on your own network, so nothing leaves your home.',
    points: [
      { head: 'Search in your own words', body: 'The scene you remember, found and played.' },
      {
        head: 'Previously On',
        body: 'Written from the subtitles of the episodes you’ve seen, and never past them.',
      },
      {
        head: 'Subtitles in your language',
        body: 'Made in about a minute, from the file’s own or from its speech.',
      },
      {
        head: 'Fight night, the whole card',
        body: 'Every bout with both fighters’ photo, record, rank and flag, and a tale of the tape behind each one.',
      },
      {
        head: 'Library Research',
        body: 'A real title, date, people and poster for the videos Plex can’t name. Crucible Pro.',
      },
    ],
    fine: 'Everything else in Crucible works without it.',
  },
];

/// What Crucible 3 says differently, by topic.
const changed: Record<string, Partial<Topic>> = {
  house: {
    lead: 'iPhone, iPad, Mac and Apple TV share one App Store listing, one engine and one Crucible Pro purchase. Each opens on what you were watching.',
    points: [
      {
        head: 'Keeps your place',
        body: 'Back at the exact moment after sleep, a dropped stream or on another device, with a short rewind after a break.',
      },
      {
        head: 'Ask for it',
        body: '“Resume on Crucible” works with Siri, Shortcuts, the Action button and Control Center, and a title plays by its name.',
      },
      {
        head: 'On your Home Screen',
        body: 'What you are watching as a widget, there and on the Lock Screen. One tap and it plays. Crucible Pro.',
      },
      {
        head: 'Something for tonight',
        body: 'Say how long you have and Home keeps what finishes in time, or flick through Clips: short scenes from your own library that never spoil.',
      },
      {
        head: 'Arranged your way',
        body: 'Hold a library’s buttons or Home’s rows and drag them into order, sort by what matters to you, and pick the size of the tiles.',
      },
      {
        head: 'On a Mac and on Linux',
        body: 'The iPad app runs on a Mac with Apple silicon, and Linux has an app of its own.',
      },
    ],
  },
  words: {
    fine: 'With Crucible Server beside your Plex it is free, and your words and your library stay at home. Without it, Find the Scene asks Crucible’s AI, only when you press it: the first answer is free, and then it is Crucible Pro.',
  },
  player: {
    points: [
      {
        head: 'Skips what you’ve seen',
        body: 'Intro, recap, preview and credits, from your server’s markers and your files’ own chapters: as a button, on their own, or not at all, for each show.',
      },
      {
        head: 'Make a clip',
        body: 'The scissors lay the minute around the picture on a timeline. Set its ends, pick a shape, and share it. On iPhone and iPad.',
      },
      {
        head: 'Rate it while the credits play',
        body: 'Rate & Comments comes up beside Skip Credits: your stars and what people say about it, with the picture playing on in its corner.',
      },
      {
        head: 'Still watching?',
        body: 'It asks before a season plays on to an empty room, and a Sleep Timer stops it for you.',
      },
    ],
  },
  livetv: {
    lead: 'The tuner on your server with its recordings, Plex’s free channels, and the channel playlists of a TV provider you subscribe to, in one guide you can search.',
    points: [
      {
        head: 'No tuner?',
        body: 'Your own library fills the guide: films by decade and genre, and the shows you pick, always on and the same on every device. Crucible Pro.',
      },
      {
        head: 'Zap as you used to',
        body: 'Keep favourites, and change channel from the remote or the Lock Screen.',
      },
    ],
  },
  ipad: {
    points: [
      { head: 'With a keyboard', body: 'Space plays, S skips the intro, Command-F searches.' },
      {
        head: 'Offline downloads',
        body: 'The original file, with every language and subtitle in it, or a smaller copy, on iPhone and iPad. One that was interrupted goes on where it stopped. Crucible Pro takes as many as you like.',
      },
    ],
  },
  viewing: {
    lead: 'Statistics turns what you watched into watch time, streaks, an activity heatmap, binges and taste. The year ends in a poster to share as a Story or a Square.',
  },
  requests: {
    points: [
      {
        head: 'Invite someone',
        body: 'One link opens Crucible at the sign-in of your server, for everyone who watches with you. Nobody gets in with it alone.',
      },
      {
        head: 'Send it to someone',
        body: 'Any title, collection, playlist or watchlist is a link that opens in any browser. In Crucible it opens the copy on your own server.',
      },
      {
        head: 'Yours to run',
        body: 'For the server’s owner: Fix Match, artwork, Edit Details, a dashboard of who is watching, and Stop Stream, on every device.',
      },
      {
        head: 'Everyone’s requests',
        body: 'Approving, declining and retrying what others asked for is Crucible Pro.',
      },
    ],
  },
  server: { fine: 'Everything else in Crucible works without it, and with Jellyfin and Emby.' },
};

/// What only Crucible 3 does, each after the topic it follows.
const added: { after: string; topic: Topic }[] = [
  {
    after: 'house',
    topic: {
      id: 'servers',
      short: 'Every server',
      title: 'All your servers, one Home.',
      lead: 'Plex, Jellyfin and Emby side by side, as many as you have: one Home, one Continue Watching, one search. A title that two of them have plays from the better copy.',
      shots: [
        {
          name: 'phone-servers',
          alt: 'Crucible’s sidebar on iPhone with the libraries of two servers, Nimbus and Harbor, beside Home',
          says: 'A Plex server and a Jellyfin server, one app.',
        },
      ],
      points: [
        {
          head: 'Keep in Step',
          body: 'Tells each server what you watched on the other, so both know where you are.',
        },
        {
          head: 'Move House',
          body: 'Takes what you watched, where you stopped, your stars and your lists from one server to another. The old one is only read.',
        },
      ],
      fine: 'One server of any kind is free. Several in one Home is Crucible Pro.',
    },
  },
  {
    after: 'player',
    topic: {
      id: 'original',
      short: 'Your files',
      title: 'Your files as they are.',
      lead: 'Original Files opens MKV, DTS, TrueHD and Blu-ray subtitles right on your device, with the picture untouched. Your server sends the file and converts nothing.',
      shots: [
        {
          name: 'phone-original',
          alt: 'Low Tide playing on iPhone with its stream’s details: original file, opened here, 4K HDR10, MKV, TrueHD 7.1, Blu-ray subtitles',
          says: 'A disc’s own file, opened by the phone.',
        },
      ],
      points: [
        {
          head: 'A small server is enough',
          body: 'It only hands the file out, so a box that could never convert 4K can serve the whole house.',
        },
        {
          head: 'Downloads too',
          body: 'The same file, every language and every subtitle, and faster, because nothing is converted first.',
        },
      ],
      fine: 'Crucible Pro. Without it those files play as your server converts them.',
    },
  },
  {
    after: 'original',
    topic: {
      id: 'together',
      short: 'Together',
      title: 'Watch it together.',
      lead: 'Start a film for everyone, each at home on their own device. A pause is a pause for all, and a jump takes everybody along.',
      shots: [
        {
          name: 'phone-together',
          alt: 'Home on iPhone with an invitation: Watch Together, Deep Field, with Noor, and a button to join',
          says: 'Noor is watching. Join, and you are at the same second.',
        },
      ],
      points: [
        {
          head: 'In a FaceTime call',
          body: 'With a title of any server. Everyone plays their own copy from a server they can reach.',
        },
        {
          head: 'In a group on Jellyfin',
          body: 'No call needed, and people in Jellyfin’s own apps and on Linux can join.',
        },
      ],
      fine: 'Joining is free. Starting a group is Crucible Pro.',
    },
  },
];

/// The tour of the version the store has.
export const tour = (three: boolean): Topic[] =>
  three
    ? added.reduce(
        (topics, { after, topic }) =>
          topics.toSpliced(topics.findIndex(({ id }) => id === after) + 1, 0, topic),
        two.map((topic) => ({ ...topic, ...changed[topic.id] }))
      )
    : two;

export interface Stand {
  topic: string;
  title: string;
  says: string;
  kind: 'phone' | 'pad' | 'tv';
  picture: string;
  width: number;
  height: number;
  alt: string;
}

/// What the landing page shows of all that in one row, each thing leading to its topic.
const shelfOfTwo: Stand[] = [
  {
    topic: 'watch',
    title: 'Say what you feel like',
    says: 'Picks from your own library, with a reason for each.',
    kind: 'phone',
    picture: 'phone-what-to-watch',
    width: 724,
    height: 1500,
    alt: 'What to Watch on iPhone: five picks for Something light for tonight, each with a reason',
  },
  {
    topic: 'community',
    title: 'See what people say',
    says: 'Every title’s Trakt community: its score, reviews and comments.',
    kind: 'pad',
    picture: 'ipad-community',
    width: 1500,
    height: 1149,
    alt: 'Cold Meridian’s Trakt community on iPad: a 79% score, what people loved and didn’t, and reviews',
  },
  {
    topic: 'viewing',
    title: 'Know your viewing',
    says: 'Hours, streaks, binges and taste, week by week or all of it.',
    kind: 'phone',
    picture: 'phone-stats',
    width: 724,
    height: 1500,
    alt: 'Statistics on iPhone: 588 hours watched in 2026',
  },
  {
    topic: 'viewing',
    title: 'Your year, as a poster',
    says: 'Ready to share as a Story or a Square.',
    kind: 'phone',
    picture: 'phone-share-preview',
    width: 724,
    height: 1500,
    alt: 'The Year in Review poster on iPhone',
  },
  {
    topic: 'ipad',
    title: 'Made for iPad',
    says: 'Several windows, a menu bar, and the keys you’d expect.',
    kind: 'pad',
    picture: 'ipad-library',
    width: 1500,
    height: 1149,
    alt: 'The Movies library on iPad with the sidebar open',
  },
  {
    topic: 'essentials',
    title: 'It offers, you decide',
    says: 'Skip what an anime made up on the way, or watch everything.',
    kind: 'phone',
    picture: 'phone-essentials-offer',
    width: 724,
    height: 1500,
    alt: 'Paper Lanterns on iPhone, offering to skip its 11 anime-only episodes',
  },
];

/// What Crucible 3 puts in front of it.
const newOnTheShelf: Stand[] = [
  {
    topic: 'servers',
    title: 'All your servers',
    says: 'Plex, Jellyfin and Emby in one Home, and kept in step.',
    kind: 'phone',
    picture: 'phone-servers',
    width: 724,
    height: 1500,
    alt: 'The sidebar on iPhone with the libraries of a Plex server and a Jellyfin server',
  },
  {
    topic: 'original',
    title: 'Your files as they are',
    says: 'MKV, DTS and TrueHD, opened by your own device.',
    kind: 'phone',
    picture: 'phone-original',
    width: 724,
    height: 1500,
    alt: 'Low Tide on iPhone over its stream’s details: original file, opened here',
  },
  {
    topic: 'together',
    title: 'Watch it together',
    says: 'Each on their own device, and a pause is for everyone.',
    kind: 'phone',
    picture: 'phone-together',
    width: 724,
    height: 1500,
    alt: 'An invitation on Home: Watch Together, Deep Field, with Noor',
  },
];

/// The shelf of the version the store has.
export const shelf = (three: boolean): Stand[] =>
  three ? [...newOnTheShelf, ...shelfOfTwo] : shelfOfTwo;
