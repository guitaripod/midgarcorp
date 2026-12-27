/// The way Solar Beam's landing page goes: from where the reader stands to the first galaxies, and home again. Each
/// stop is one page as tall as the window, further away than the one before it.

export interface Film {
  /// Its files in `screenshots/solarbeam/films`.
  name: string;
  /// What it shows, for whoever does not see it.
  says: string;
  /// Whether what counts on its screen is at the bottom, which a phone held upright shows then instead of the top.
  low?: boolean;
}

export interface Stop {
  id: string;
  /// What the list of pages calls it.
  short: string;
  /// How far away it is, in kilometres.
  far: number;
  /// What stands there, written under the count.
  there: string;
  /// The colour at the top of its picture, which the browser's own bar takes where it can.
  top: string;
  /// Whether its picture is bright behind the words, which then stand on a darker veil.
  bright?: boolean;
  film?: Film;
}

const LIGHT_YEAR = 9.4607304725808e12;

/// The distances that are not the same on another day are worked out when the page is opened: Saturn's by the sky's own
/// almanac, the asteroid's out of `solarbeam-passes.json`. The ones here stand until then.
export const way: Stop[] = [
  { id: 'sky', short: 'Your sky', far: 0, there: 'You are here', top: '#0d1424' },
  {
    id: 'launches',
    short: 'Launches',
    far: 408,
    there: 'The Space Station’s orbit',
    top: '#04060d',
    film: {
      name: 'launch',
      says: 'The Timeline: a year’s lap around the Sun comes down to a road of days, a launch opens with its countdown running, and then a rocket, the full Moon and Jupiter fill the screen in turn.',
    },
  },
  {
    id: 'eclipses',
    short: 'Eclipses',
    far: 384400,
    there: 'The Moon',
    top: '#020307',
    film: {
      name: 'eclipse',
      says: 'A flight down the road of days to August 2, 2027: the page of the total solar eclipse with its countdown, and then the black Sun in its corona alone.',
    },
  },
  {
    id: 'asteroids-live',
    short: 'Asteroids',
    far: 1.03e6,
    there: 'Where asteroids pass',
    top: '#03050b',
    film: {
      name: 'flyby',
      says: 'A Flyby: the camera rides just behind an asteroid as it passes the Earth, the distance counting down to the closest point.',
    },
  },
  {
    id: 'webb',
    short: 'Webb',
    far: 1.5e6,
    there: 'The Webb telescope',
    top: '#04060c',
    film: {
      name: 'webb',
      says: 'One pinch in the Sky: from the whole Milky Way down into the Eagle Nebula, on into Webb’s Pillars of Creation, and all the way out again.',
    },
  },
  {
    id: 'time',
    short: 'Any night',
    far: 1.4e9,
    there: 'Saturn, tonight',
    top: '#04060c',
    film: {
      name: 'time',
      says: 'The Sky turned back to the evening of July 20, 1969, and then on to the last evening of 2199: the light of the days goes by, and the Moon and the planets move to where they stand.',
    },
  },
  {
    id: 'guided-tour',
    short: 'Guided tours',
    far: 7600 * LIGHT_YEAR,
    there: 'The Cosmic Cliffs',
    top: '#17263d',
    bright: true,
    film: {
      name: 'tour',
      says: 'A guided tour of a picture: the camera glides from one place to the next, and a few lines say what each is.',
    },
  },
  {
    id: 'archive',
    short: 'Every day',
    far: 13e9 * LIGHT_YEAR,
    there: 'The first galaxies',
    top: '#04050a',
    bright: true,
    film: {
      name: 'archive',
      says: 'The archive of the Picture of the Day, scrolling from today back through one picture after another.',
    },
  },
  { id: 'screens', short: 'At home', far: 0.003, there: 'Your television', top: '#07080c' },
];

/// How far away the sky's things may be for the asteroid's page: past the Moon, and nearer than Webb.
export const PASSES = { from: 392000, to: 1.46e6 };

/// What the way had no stop for, on the shelf under it. Each leads to its part of the tour.
export interface Kept {
  picture: string;
  kind: 'phone' | 'pad' | 'mac' | 'tv' | 'vision' | 'duo';
  width: number;
  height: number;
  title: string;
  says: string;
  topic: string;
  alt: string;
}

export const shelf: Kept[] = [
  {
    picture: 'web-phone-planetarium',
    kind: 'phone',
    width: 735,
    height: 1523,
    title: 'The Planetarium',
    says: 'Ten spheres of pictures around a sun. Fly into one and they hang all around you.',
    topic: 'planetarium',
    alt: 'The Planetarium on iPhone: spheres on their orbits around a sun',
  },
  {
    picture: 'web-ipad-gallery',
    kind: 'pad',
    width: 1800,
    height: 1379,
    title: 'Everything Webb has shown',
    says: 'Every great picture with its story, its distance and who made it. Save it as a 4K wallpaper.',
    topic: 'gallery',
    alt: 'Webb’s nebulae on iPad, each picture with its title, instrument and distance',
  },
  {
    picture: 'web-phone-status',
    kind: 'phone',
    width: 735,
    height: 1523,
    title: 'Where Webb is',
    says: 'Its days in space, its orbit, and how hot and how cold its two sides are.',
    topic: 'where-is-webb',
    alt: 'Webb Status on iPhone: days in space, the two sides of the sunshield and every instrument’s temperature',
  },
  {
    picture: 'web-mac-planetarium',
    kind: 'mac',
    width: 1800,
    height: 1086,
    title: 'At home on the Mac',
    says: 'A native app, with the day’s picture and the next launch in the menu bar.',
    topic: 'mac',
    alt: 'The Planetarium on a MacBook Pro',
  },
  {
    picture: 'web-vision-surround',
    kind: 'vision',
    width: 2000,
    height: 1125,
    title: 'All around you',
    says: 'On Vision Pro the pictures leave the screen, and a flat one gains real depth.',
    topic: 'vision',
    alt: 'Inside the Galaxies sphere on Apple Vision Pro, pictures floating around the viewer',
  },
];
