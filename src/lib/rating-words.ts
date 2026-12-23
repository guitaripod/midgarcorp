import type { WorldRating } from './world-ratings.mjs';
import countryTable from '../data/countries.json';
import { MIN_RATINGS } from './share-card.mjs';
import { plural } from '../utils/count';

interface Country {
  name: string;
  lat?: number;
  lon?: number;
}

export interface RatedCountry {
  code: string;
  name: string;
  flag: string;
  count: number;
}

export interface MapDot {
  code: string;
  x: number;
  y: number;
  r: number;
}

/// The size and place of the dot map `scripts/generate-world-map.mjs` draws: 2.5 degrees a dot, its
/// top edge at 84 degrees north.
export const MAP = { width: 144, height: 57, degrees: 2.5, north: 84 };

const table = countryTable as Record<string, Country>;
const DOT_BASE = 0.6;
const DOT_GROWTH = 0.45;

const STORE_NAMES: Record<string, string> = {
  ios: 'iPhone and iPad',
  mac: 'Mac',
  tv: 'Apple TV',
  vision: 'Apple Vision Pro',
};

/// The two regional indicator letters a phone draws as the country's flag.
const flagOf = (code: string): string =>
  String.fromCodePoint(...[...code].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));

/// Whether an app has enough ratings for a page to show where they came from.
export const showsWorld = (world: WorldRating | undefined): world is WorldRating =>
  world !== undefined && world.count >= MIN_RATINGS && world.countries.length > 1;

/// "37 ratings from 20 countries", or the count alone when the countries are not known.
export const ratingSource = (count: number, world?: WorldRating): string =>
  world
    ? `${plural(count, 'rating')} from ${world.countries.length} ${world.countries.length === 1 ? 'country' : 'countries'}`
    : plural(count, 'rating');

/// The countries that rated an app, the most ratings first, then by name.
export const ratedCountries = (world: WorldRating): RatedCountry[] =>
  world.countries
    .map(({ country, count }) => ({
      code: country,
      name: table[country]?.name ?? country,
      flag: flagOf(country),
      count,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

/// A dot for each country on the map, its area growing with the ratings, the largest drawn first so
/// a small neighbour stays in sight.
export const mapDots = (world: WorldRating): MapDot[] =>
  world.countries
    .flatMap(({ country, count }) => {
      const place = table[country];
      if (place?.lat === undefined || place.lon === undefined) return [];
      return [
        {
          code: country,
          x: Number(((place.lon + 180) / MAP.degrees).toFixed(2)),
          y: Number(((MAP.north - place.lat) / MAP.degrees).toFixed(2)),
          r: Number((DOT_BASE + DOT_GROWTH * Math.sqrt(count)).toFixed(2)),
        },
      ];
    })
    .sort((a, b) => b.r - a.r);

/// "36 on iPhone and iPad, 1 on Mac", or null for an app rated on one App Store only.
export const storeSplit = (world: WorldRating): string | null =>
  world.platforms.length > 1
    ? world.platforms
        .map(({ platform, count }) => `${count} on ${STORE_NAMES[platform] ?? platform}`)
        .join(', ')
    : null;
