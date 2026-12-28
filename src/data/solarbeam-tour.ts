import { atLeast } from '../lib/solarbeam-launches';
import type { PlateName } from '../lib/solarbeam-still';
import launches from './solarbeam-launches.json';

/// A picture of the app by its name in `solarbeam-figures.json`, whose first word is the device it is on.
export interface Shot {
  name: string;
  alt: string;
  says: string;
  /// The film in `screenshots/solarbeam/films` that plays on its screen while it is in view. The picture is its first frame.
  film?: string;
}

export interface Topic {
  id: string;
  /// What the list beside the tour calls it.
  short: string;
  title: string;
  lead: string;
  points?: { head: string; body: string }[];
  /// Its pictures, and the plate they stand on.
  shots?: Shot[];
  plate?: PlateName;
  /// What it needs, where its numbers come from, or what of it is free.
  fine?: string;
}

/// Everything Solar Beam does, a topic for each thing, outward from the reader's own sky and home again. What is new in
/// the app gets its topic here; the landing page stays as short as it is.
export const tour: Topic[] = [
  {
    id: 'sky',
    short: 'The Sky',
    title: 'The whole sky, in your hand.',
    lead: 'It opens on the sky over you, right now: 1.65 million stars, the Moon, the planets and every constellation. Drag it, pinch it, or type a name. It asks for no camera, no compass and no permission.',
    plate: 'night',
    shots: [
      {
        name: 'phone-sky',
        alt: 'The Sky on iPhone, facing south on a January evening: Orion in the middle, the Moon and Uranus above it, and telescope pictures glowing between the stars.',
        says: 'How it opens: over you, now.',
      },
      {
        name: 'phone-orion',
        alt: 'The Orion Nebula filling an iPhone, with a card: Hubble, 1,350 light-years away, sets at 3:18 in the morning.',
        says: 'One card says what it is, how far away and when it sets.',
      },
      {
        name: 'ipad-hours',
        alt: 'The Sky on iPad: the whole sky as a disc with the Milky Way across it, the Moon and the planets named, and a ribbon of the day set to eight in the evening.',
        says: 'The whole dome over Helsinki, at the hour you choose.',
      },
    ],
    points: [
      {
        head: 'Type a name, and it flies there',
        body: 'Search knows stars, planets, constellations, nebulae, galaxies and asteroids, by name, number or kind, in 16 languages.',
      },
      {
        head: 'When to look, and where',
        body: 'Every card says where a thing stands, when it rises and sets, and when it is highest. Press a time and the sky turns to it.',
      },
      {
        head: 'Hold it up, if you like',
        body: 'One button lines the map up with the sky behind your phone. Red light keeps your eyes used to the dark.',
      },
      {
        head: 'It works with no signal',
        body: 'Every star, planet and name comes with the app. Take it to where the sky is dark.',
      },
    ],
    fine: 'Stars from the Yale Bright Star Catalogue, the Smithsonian Astrophysical Observatory and 2MASS. The whole sky, every name and search are free.',
  },
  {
    id: 'pictures-in-the-sky',
    short: 'Into the pictures',
    title: 'One pinch, from the Milky Way to a single star.',
    lead: 'Under the stars hang 667 pictures from Webb, Hubble, ESO and NOIRLab, each at the place, size and angle it has in the sky. 148 of them hang inside another, so you can fall from one into the next.',
    fine: 'Zooming never stops to load: a picture is soft for a moment, then sharp. In the film: ESO; NASA, ESA, CSA, STScI, J. DePasquale, A. Koekemoer, A. Pagan (STScI), CC BY 4.0.',
  },
  {
    id: 'deep-space',
    short: 'Deep space',
    title: 'Fly to a nebula, then turn it around.',
    lead: 'Every nebula, galaxy, cluster, star and constellation you fly to comes out of the sky as a body of its own. Turn it by hand while you read about it.',
    plate: 'cliffs',
    shots: [
      {
        name: 'phone-deep',
        film: 'deep',
        alt: 'The Orion Nebula on iPhone, turning by hand: a cloud of gas with a bright hollow in it, seen from the front and then from both sides, while the words below tell how it is built.',
        says: 'The Orion Nebula, out of the sky and in your hand.',
      },
      {
        name: 'phone-galaxy',
        alt: 'The Whirlpool Galaxy on iPhone, tilted so that its spiral lies like a plate in space, over a page about how it is built.',
        says: 'A galaxy is thinner than it looks. Tilt it.',
      },
      {
        name: 'phone-figure',
        alt: 'The constellation Orion on iPhone, turned to the side, so that its stars stand at their different distances and the figure comes apart.',
        says: 'Orion, from beside: its stars are nowhere near each other.',
      },
    ],
    points: [
      {
        head: 'It turns to what you read',
        body: 'Each page has a few short parts: what it is, how it is built, how large it is, where it stands now. The object turns to show what each one tells.',
      },
      {
        head: 'It says what is real',
        body: 'The front is the photograph. Nobody has seen a nebula from behind, so every page ends with what is photographed and what is worked out.',
      },
      {
        head: 'On every screen',
        body: 'With a finger, a trackpad, a mouse, the Siri Remote, or a pinch in the air on Vision Pro.',
      },
    ],
    fine: 'Any three are free on each device and stay yours; the rest are part of Premium. In the pictures: NASA, ESA, M. Robberto (STScI/ESA) and the Hubble Space Telescope Orion Treasury Project Team; NASA, ESA, S. Beckwith (STScI) and the Hubble Heritage Team (STScI/AURA).',
  },
  {
    id: 'any-night',
    short: 'Any night',
    title: 'Turn the sky to any night.',
    lead: 'Slide along the day and the sky turns under your finger. Or pick a date: the night you were born, the night of the first Moon landing, or one in 2200.',
    plate: 'saturn',
    shots: [
      {
        name: 'phone-night',
        alt: 'The Sky on iPhone turned back to four minutes to eleven on the evening of July 20, 1969, over New York, with the hours of that night in a ribbon under the stars.',
        says: 'New York, the night of the first Moon landing.',
      },
    ],
    points: [
      {
        head: 'Everything where it stood',
        body: 'The Sun, the Moon and the planets are worked out on your device, within half an arcminute of JPL’s own positions.',
      },
      {
        head: 'What is up tonight',
        body: 'Open search and leave it empty: it lists what stands over you now, or by day what will tonight, best first.',
      },
      {
        head: 'Small worlds, turning',
        body: 'The Moon in its true phase, Jupiter with its four moons and the Red Spot, Saturn with its rings as open as they are that year.',
      },
    ],
    fine: 'A day either way of now is free, and any other night from 1900 to 2200 is part of Premium.',
  },
  {
    id: 'timeline',
    short: 'The Timeline',
    title: 'Everything on its way, on one road.',
    lead: 'The Timeline is the Earth’s own path around the Sun. One lap is a year, and each launch, eclipse and full Moon stands where the Earth will be when it happens. Drag, and you travel there.',
    plate: 'ascent',
    shots: [
      {
        name: 'phone-timeline',
        alt: 'The Timeline on iPhone: a road of days with the Earth at its start, and rockets, the Moon’s phases, planets and a meteor shower standing along it.',
        says: 'The next days, with the rest running to the horizon.',
      },
      {
        name: 'phone-launch',
        alt: 'The page of the launch IRIDE 1 on iPhone: its rocket standing beside the road of days, seven hours, three minutes and eleven seconds to go, what it carries, and buttons to follow it, watch it live and be woken for it.',
        says: 'A launch: its rocket, its cargo, its countdown.',
      },
      {
        name: 'ipad-year',
        alt: 'The Timeline on iPad from above: a year’s lap around the Sun with rockets, full Moons and an eclipse standing along it, and the list of what is next in a column beside it.',
        says: 'A whole year on an iPad, from above.',
      },
    ],
    points: [
      {
        head: `More than ${atLeast(launches.ahead)} launches ahead`,
        body: `Rockets and missions of ${launches.makers} agencies and companies in ${launches.countries} countries, brought up to date every ten minutes.`,
      },
      {
        head: 'Each one told',
        body: 'What flies, why it matters, how the flight goes minute by minute, and where to watch it live, in 16 languages.',
      },
      {
        head: 'Days, months, a year',
        body: 'Pinch out from tomorrow to the whole orbit, with the inner planets where they really are.',
      },
      {
        head: 'No made-up dates',
        body: 'A launch that has no day yet says so, and never carries a countdown.',
      },
    ],
    fine: 'Launch data from The Space Devs’ Launch Library. Every title and date is free, and so are the pages of the coming week.',
  },
  {
    id: 'countdowns',
    short: 'Countdowns',
    title: 'It counts down, and wakes you in time.',
    lead: 'Follow a launch, an eclipse or a full Moon, and its countdown stands on your Lock Screen and in the Dynamic Island until it begins.',
    plate: 'orbit',
    shots: [
      {
        name: 'phone-lock',
        alt: 'The Lock Screen of an iPhone with a countdown on it: IRIDE 1, 59 minutes and 39 seconds to go, its rocket beside it and the steps of the flight under it.',
        says: 'On the Lock Screen, to the second.',
      },
      {
        name: 'phone-widgets',
        alt: 'Solar Beam’s widgets on the Home Screen of an iPhone: the rocket of the next launch with its countdown and three more events after it, tonight’s Moon at 80 percent, and the week ahead with what stands on each day.',
        says: 'What is next, on the Home Screen.',
      },
    ],
    points: [
      {
        head: 'An alarm for the good ones',
        body: 'Some things are worth getting up for. Let one ring you awake like an alarm clock, on iOS 26 or later.',
      },
      {
        head: 'Widgets and StandBy',
        body: 'What is next in space and tonight’s Moon, on the Home Screen, the Lock Screen and in StandBy, and the whole week where there is room.',
      },
      {
        head: 'Ask Siri',
        body: '“When is the next launch?” works, and so do Shortcuts and Spotlight.',
      },
    ],
    fine: 'Following one thing at a time is free, and Premium follows as many as you like.',
  },
  {
    id: 'eclipses',
    short: 'Eclipses and showers',
    title: 'Eclipses and meteor showers, for where you stand.',
    lead: 'What the sky does over the next year is worked out on your device, for your own town: when an eclipse begins there, how much of the Sun it takes, and how high it stands.',
    plate: 'eclipse',
    shots: [
      {
        name: 'phone-eclipse',
        alt: 'The page of the total solar eclipse of August 2, 2027 on iPhone: the black Sun in its corona beside the Earth, a countdown of 218 days, and that the Moon covers all of the Sun at Gibraltar.',
        says: 'August 2, 2027, from Gibraltar.',
      },
    ],
    points: [
      {
        head: '106 of them in 2027',
        body: 'Full Moons and supermoons, solstices and equinoxes, meteor showers, planets at their brightest and planets side by side.',
      },
      {
        head: 'Right to the minute',
        body: 'Its eclipses agree with NASA’s times and its Moon with the US Naval Observatory’s.',
      },
      {
        head: 'It needs nobody',
        body: 'No server and no signal: the sky’s own calendar is full on a plane, and will be in twenty years.',
      },
    ],
  },
  {
    id: 'asteroids-live',
    short: 'Asteroids',
    title: 'Everything passing the Earth, live.',
    lead: 'Rocks the size of houses and stadiums go by every week, some closer than the Moon. See each on its real path from NASA/JPL, around an Earth with its real day and night.',
    plate: 'passing',
    shots: [
      {
        name: 'phone-asteroids',
        alt: 'The live view on iPhone: the Earth in the middle of its rings of distance, the asteroid 2026 XE4 chosen on its path, and a card that says it comes closer than the Moon in twelve minutes.',
        says: 'This week, out to twenty times as far as the Moon.',
      },
      {
        name: 'phone-flyby',
        alt: 'A Flyby on iPhone: Apophis just in front on its path, the Earth behind it 24,975 miles away, closest in 32 minutes.',
        says: 'Beside Apophis, half an hour before its closest.',
      },
    ],
    points: [
      {
        head: 'If it did not miss',
        body: 'Tap a rock for its size, its speed, how far it will miss by, and the energy it would let go if it hit.',
      },
      {
        head: 'Ride along',
        body: 'A Flyby puts you just behind one as it passes the Earth at true scale, the distance counting down to the closest point.',
      },
      {
        head: 'Told in time',
        body: 'Follow one, or hear of anything that comes inside the Moon’s orbit, on iPhone and iPad.',
      },
    ],
    fine: 'The live view is free, with one Flyby to try. Paths and passes: NASA/JPL-Caltech, CNEOS and Horizons.',
  },
  {
    id: 'record',
    short: 'The Record',
    title: 'The close calls, before and ahead.',
    lead: '2008 TC3, the first asteroid seen before it fell. Chelyabinsk, 441 kilotons in the air over a city. Apophis, 340 meters across, which passes inside the ring of geostationary satellites on April 13, 2029.',
    plate: 'beside',
    shots: [
      {
        name: 'phone-record',
        alt: 'The end of 2008 TC3’s Flyby on iPhone: its path stops over northern Sudan in a ring of light, and a card says that it burst 23 miles above the ground.',
        says: '2008 TC3, the moment it burst over Sudan.',
      },
      {
        name: 'phone-fireballs',
        alt: 'The fireballs of 2013 on the globe on iPhone, Chelyabinsk ringed: February 15, 441 kilotons, 14.5 miles up, at 12 miles a second.',
        says: 'Every fireball NASA has placed since 1988.',
      },
    ],
    points: [
      {
        head: 'Any week from 1900 to 2200',
        body: 'Run the board forward or back, or jump to a date, and watch what went by.',
      },
      {
        head: 'Your day',
        body: 'Ask what passed the Earth on the day you were born, or on any day that matters to you.',
      },
    ],
  },
  {
    id: 'gallery',
    short: 'Webb’s pictures',
    title: 'Every great picture, with its story.',
    lead: 'The best of the James Webb Space Telescope, from the Cosmic Cliffs to the first deep field, each with what makes it remarkable, what to look for in it and the words of the people who made it.',
    plate: 'farther',
    shots: [
      {
        name: 'ipad-gallery',
        alt: 'Webb’s nebulae on iPad: the Pillars of Creation, the Lion Nebula, the Carina Nebula and twenty more, each with its title, instrument and distance.',
        says: 'Nebulae, galaxies, star birth and the planets.',
      },
    ],
    points: [
      {
        head: 'Look as close as you like',
        body: 'Pinch in to single pixels. Stars shine brighter than white on a screen that can show it.',
      },
      {
        head: 'Where it hangs',
        body: 'One press on a picture’s page flies you to its place in the Sky.',
      },
      {
        head: 'Keep it',
        body: 'Save one as a 4K wallpaper or in full resolution, or send its page, which opens in any browser.',
      },
    ],
    fine: 'The three newest are free; Premium opens the rest, with search. ESA/Webb pictures under CC BY 4.0, each with its credit.',
  },
  {
    id: 'where-is-webb',
    short: 'Where Webb is',
    title: 'Where Webb is, right now.',
    lead: 'A page for the telescope itself: its days in space, its path around a point 1.5 million km away, and how hot and how cold its two sides are.',
    plate: 'telescope',
    shots: [
      {
        name: 'phone-status',
        alt: 'Webb Status on iPhone: 1,828 days in space, 50 °C on the side that faces the Sun and −236 °C behind the shield, and the temperature of every instrument.',
        says: 'Webb’s own page, free.',
      },
    ],
  },
  {
    id: 'picture-of-the-day',
    short: 'Picture of the Day',
    title: 'A new picture every morning.',
    lead: 'NASA’s Astronomy Picture of the Day, with the story an astronomer wrote for it. There has been one every day since June 16, 1995.',
    plate: 'field',
    shots: [
      {
        name: 'phone-apod',
        alt: 'The Picture of the Day on iPhone: Webb’s Rho Ophiuchi, with the pictures of the days before it under it.',
        says: 'Today’s, and the ones from this date in other years.',
      },
    ],
    points: [
      {
        head: 'More than 11,000 of them',
        body: 'Step back a day at a time, jump to a date, or search the archive for what you want to see.',
      },
      {
        head: 'On this day',
        body: 'The picture from today’s date one, two, five, ten and up to thirty years ago.',
      },
      {
        head: 'On your Home Screen',
        body: 'A widget shows the new one each morning, on the Home Screen and the Lock Screen.',
      },
    ],
    fine: 'Today’s picture and its widget are free. Premium opens the archive and Webb Daily, a new Webb picture on your Home Screen every day.',
  },
  {
    id: 'guided-tour',
    short: 'Guided tours',
    title: 'A guide to every picture.',
    lead: 'Press play on a Picture of the Day. The camera glides to each thing worth a closer look, gold brackets lock on, and a few lines say what it is and why it matters.',
    plate: 'cliffs',
    shots: [
      {
        name: 'phone-tour',
        film: 'tour',
        alt: 'A guided tour of Webb’s Cosmic Cliffs playing on iPhone: the camera glides from the spiked starlight at the top to the carved-out cavity and on to a lone spire of dust, and a few lines say what each of them is.',
        says: 'The Cosmic Cliffs, in five stops.',
      },
    ],
    points: [
      {
        head: 'About a minute each',
        body: 'Three to five stops. Rest on one for as long as you like, or swipe on to the next.',
      },
      {
        head: 'In 16 languages',
        body: 'A tour is written once for its picture and kept for everyone, in the language you read.',
      },
      {
        head: 'On every screen',
        body: 'iPhone, iPad, Mac, Apple TV and Vision Pro, with the object’s other years at the end.',
      },
    ],
    fine: 'Tours are written by a language model from the picture’s own caption. Every device can take one free.',
  },
  {
    id: 'planetarium',
    short: 'The Planetarium',
    title: 'Ten spheres around a sun.',
    lead: 'Each sphere holds a world of pictures from Webb and NASA. Tap one to fly to it and watch it catch light, star by star, then fly inside: the pictures hang all around you.',
    fine: 'Part of Premium. The Planetarium needs iOS, iPadOS, macOS, tvOS or visionOS 26.4 or later. A sphere bought on its own before Premium held them all stays yours.',
  },
  {
    id: 'ambient',
    short: 'Ambient Mode',
    title: 'Leave it on.',
    lead: 'Ambient Mode turns any screen you own into a window. One picture gives way to the next, with nothing over it but a caption, if you want one.',
    shots: [
      {
        name: 'tv-ambient',
        alt: 'Ambient Mode on Apple TV: Webb’s Cosmic Cliffs from edge to edge, the time in a corner, and one line on how old their light is.',
        says: 'On the television, from edge to edge.',
      },
    ],
    points: [
      {
        head: 'At your pace',
        body: 'Unhurried, steady or lively; a dissolve, a drift or a flow from one to the next.',
      },
      {
        head: 'For the evening',
        body: 'Dim it, put a clock in the corner, or let it fade out by itself when you fall asleep.',
      },
      {
        head: 'What you like to see',
        body: 'Pictures of the Day, Webb’s, or everything, in order or shuffled.',
      },
    ],
    fine: 'Five minutes to try on every device, then part of Premium.',
  },
  {
    id: 'your-sky',
    short: 'Your Sky',
    title: 'What you have seen stays with you.',
    lead: 'With Premium, your device keeps every picture you open and slowly fills in the rest of the archive, so there is always something to look at, signal or not.',
    points: [
      {
        head: 'On your device',
        body: 'The pictures are yours to look at with no connection, and you decide how much room they may take.',
      },
      {
        head: 'Easy on the source',
        body: 'It asks NASA and ESA for one picture at a time, with a rest in between, so they barely notice.',
      },
    ],
  },
  {
    id: 'mac',
    short: 'Mac',
    title: 'At home on the Mac.',
    lead: 'A native Mac app, with menus, keys, a trackpad that pinches and pans, and the next launch counting down behind its icon in the menu bar.',
    plate: 'field',
    shots: [
      {
        name: 'mac-timeline',
        alt: 'The Timeline on a MacBook Pro: the road of days running to the horizon, and the list of what is next in a column beside it.',
        says: 'The Timeline, with its list beside the road.',
      },
      {
        name: 'mac-planetarium',
        alt: 'The Planetarium on a MacBook Pro: ten spheres of pictures on golden orbits around a sun.',
        says: 'The Planetarium, a sphere to fly into for every kind of picture.',
      },
    ],
    points: [
      {
        head: 'In the menu bar',
        body: 'The day’s picture, the closest asteroid and what is next in space, one click away.',
      },
      {
        head: 'On the desktop',
        body: 'The day’s picture as your wallpaper, changed for you every morning.',
      },
    ],
  },
  {
    id: 'apple-tv',
    short: 'Apple TV',
    title: 'The largest window in the house.',
    lead: 'The Sky, the Timeline, the asteroids and every picture, made for the sofa: the remote walks from star to star and from launch to launch.',
    plate: 'orbit',
    shots: [
      {
        name: 'tv-sky',
        alt: 'The Sky on Apple TV: Orion and the winter Milky Way across the screen, the star Cursa chosen with the remote, and a button that says Fly there.',
        says: 'The remote walks from star to star.',
      },
      {
        name: 'tv-timeline',
        alt: 'The Timeline on Apple TV: the list of what is next on the left, and the road of days with a launch chosen on it, counting down.',
        says: 'What is next in space, from the sofa.',
      },
    ],
  },
  {
    id: 'vision',
    short: 'Vision Pro',
    title: 'All around you.',
    lead: 'On Vision Pro the pictures leave the screen. Stand inside a sphere of galaxies, or give a flat picture real depth and lean in to look around it.',
    plate: 'night',
    shots: [
      {
        name: 'vision-surround',
        alt: 'Inside the Galaxies sphere on Apple Vision Pro: pictures float around the viewer against the Milky Way.',
        says: 'Inside the Galaxies sphere.',
      },
      {
        name: 'vision-sky',
        alt: 'The Sky in a window on Apple Vision Pro, as tall as the wall of a bedroom, with the hours of the night in a ribbon under it.',
        says: 'The Sky, as large as the wall.',
      },
    ],
  },
  {
    id: 'iphone-duo',
    short: 'iPhone Duo',
    title: 'Made for iPhone Duo.',
    lead: 'Open it, and the Sky takes the room of both pages. Half folded on a table, the picture stands on one page and its words lie on the other.',
  },
];
