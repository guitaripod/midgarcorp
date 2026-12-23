/**
 * Every app's App Store stars, worldwide. The App Store itself only ever shows one country's ratings
 * at a time; storebot reads all 175 storefronts for Libra, and the ops service publishes the sum.
 *
 * `src/data/ratings.json` is the body of `RATINGS_URL`, written by `scripts/fetch-ratings.mjs` at
 * build time and served again at `/ratings.json`, so a build that cannot reach the service falls
 * back to what the last deploy showed rather than to whatever was last committed.
 *
 * @typedef {{ country: string, count: number }} CountryCount
 * @typedef {{ platform: string, count: number }} PlatformCount
 * @typedef {{ count: number, average: number, countries: CountryCount[], platforms: PlatformCount[] }} WorldRating
 * @typedef {{ generated_at: string, apps: Record<string, WorldRating> }} WorldRatings
 */

export const RATINGS_URL = 'https://api.midgarcorp.cc/v1/ops/public/ratings';
export const DEPLOYED_URL = 'https://midgarcorp.cc/ratings.json';

const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isCount = (value) => Number.isInteger(value) && value > 0;

const countsAreValid = (rows, key, pattern) =>
  Array.isArray(rows) &&
  rows.every((row) => isRecord(row) && pattern.test(row[key]) && isCount(row.count));

const sum = (rows) => rows.reduce((total, row) => total + row.count, 0);

/** True for an app's rating whose figures can all be true at once. */
export function ratingIsValid(rating) {
  return (
    isRecord(rating) &&
    isCount(rating.count) &&
    Number.isFinite(rating.average) &&
    rating.average >= 1 &&
    rating.average <= 5 &&
    countsAreValid(rating.countries, 'country', /^[A-Z]{2}$/) &&
    rating.countries.length > 0 &&
    sum(rating.countries) <= rating.count &&
    countsAreValid(rating.platforms, 'platform', /^[a-z]+$/)
  );
}

/** True when a body has the shape the pages read; anything else must never replace a good copy. */
export function isUsable(ratings) {
  return (
    isRecord(ratings) &&
    typeof ratings.generated_at === 'string' &&
    !Number.isNaN(Date.parse(ratings.generated_at)) &&
    isRecord(ratings.apps) &&
    Object.keys(ratings.apps).length > 0 &&
    Object.values(ratings.apps).every(ratingIsValid)
  );
}

/** The usable copy that was read from the App Store last, or null when none is usable. */
export function newestOf(copies) {
  return copies
    .filter(isUsable)
    .reduce(
      (best, copy) =>
        best === null || Date.parse(copy.generated_at) > Date.parse(best.generated_at)
          ? copy
          : best,
      null
    );
}

/**
 * The app with its worldwide stars in place of the American storefront's. The app keeps the
 * storefront's own figures while they count more ratings than the worldwide copy does, which only
 * an outdated copy can do.
 */
export function withWorldRating(app, ratings) {
  const world = ratings.apps[String(app.trackId)];
  if (!world || world.count < (app.ratingCount ?? 0)) return app;
  return { ...app, rating: world.average, ratingCount: world.count, worldRating: world };
}

/** Several apps' stars as one: the average weighs every rating the same. */
export function combined(ratings) {
  const count = ratings.reduce((total, rating) => total + rating.count, 0);
  const stars = ratings.reduce((total, rating) => total + rating.count * rating.average, 0);
  const countries = new Set(
    ratings.flatMap((rating) => rating.countries.map((row) => row.country))
  );
  return count === 0 ? null : { count, average: stars / count, countries: countries.size };
}
