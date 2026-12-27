import { dayOf } from './solarbeam-far';

/// A launch as the app's Timeline lists it: what flies, on which rocket, whose and from where, and when.
export interface Launch {
  title: string;
  /// One sentence on what it is for, or nothing.
  line: string;
  vehicle: string;
  who: string;
  place: string;
  at: string;
}

export interface Launches {
  /// How many launches and missions are known to be ahead, of how many agencies and companies, in how many countries.
  ahead: number;
  makers: number;
  countries: number;
  next: Launch[];
}

/// A name too long to stand in a line with another.
const LONG = 24;

/// The next launches after a moment, the soonest first.
export function launchesAfter(launches: Launch[], now: number): Launch[] {
  return launches
    .filter(({ at }) => Date.parse(at) > now)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/// The next launch and when it is, in the reader's own time: "Next up: USSF-494 on Falcon 9, Wednesday at 3:20 AM."
export function nextUp(launches: Launch[], now: number): string | undefined {
  const [next] = launchesAfter(launches, now);
  if (!next) return undefined;
  const at = Date.parse(next.at);
  const rocket = next.vehicle && next.vehicle.length <= LONG ? ` on ${next.vehicle}` : '';
  const hour = new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return `Next up: ${next.title}${rocket}, ${dayOf(at, now).replace(/^on /, '')} at ${hour}.`;
}

/// A count that stays true while it grows and shrinks a little: down to the last fifty.
export function atLeast(count: number): string {
  return (Math.floor(count / 50) * 50).toLocaleString('en-US');
}
