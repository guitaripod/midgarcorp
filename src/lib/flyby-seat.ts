/// Where a shared Flyby lands: `https://midgarcorp.cc/solar-beam/flyby/<designation>`, every
/// such path answered by the one guest seat page through a 200 rewrite in `public/_redirects`.
export const FLYBY_SEAT_PATH = '/solar-beam/flyby/';

/// The longest name a guest seat shows; JPL's designations and short names fit with room left.
export const MAX_DESIGNATION_LENGTH = 24;

/// Where the seat's button and Smart App Banner lead when the link names no asteroid: the
/// Asteroids tab, a route every Solar Beam already opens.
export const FLYBY_FALLBACK_LINK = 'solarbeam://asteroids';

const ALLOWED = /^[A-Za-z0-9 -]+$/;
const NAMES_SOMETHING = /[A-Za-z0-9]/;

/// The asteroid a guest seat names, read from the page's path: the percent-encoded segment after
/// `/solar-beam/flyby/`, decoded, trimmed and with runs of spaces folded to one. Only letters,
/// digits, spaces and hyphens up to `MAX_DESIGNATION_LENGTH` pass; anything else, a second
/// segment included, gives null and the seat names nothing.
export function designationFromPath(pathname: string): string | null {
  if (!pathname.startsWith(FLYBY_SEAT_PATH)) return null;
  const segment = pathname.slice(FLYBY_SEAT_PATH.length).replace(/\/$/, '');
  if (!segment || segment.includes('/')) return null;
  let text: string;
  try {
    text = decodeURIComponent(segment);
  } catch {
    return null;
  }
  const name = text.trim().replace(/ {2,}/g, ' ');
  if (name.length > MAX_DESIGNATION_LENGTH) return null;
  if (!ALLOWED.test(name) || !NAMES_SOMETHING.test(name)) return null;
  return name;
}

/// The app link a seat opens: that asteroid's Flyby, or the Asteroids tab when it names none.
export function flybyAppLink(designation: string | null): string {
  return designation ? `solarbeam://flyby/${encodeURIComponent(designation)}` : FLYBY_FALLBACK_LINK;
}
