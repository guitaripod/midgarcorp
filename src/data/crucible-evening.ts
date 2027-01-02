import light from '@data/crucible-light.json';
import chapters from '@data/crucible-evening.json';

/// The evening Crucible's landing page tells: one living room from the last of the sun to bedtime, a page as tall as the
/// window for each thing that happens in it. `crucible-evening.json` holds it, since the scripts that draw its stills read
/// it too.

/// Where the television stands in the window: how much of the window's width it takes, and where its middle is.
export interface Stand {
  size: number;
  x: number;
  y: number;
}

/// How much there is of each light that is not the television's own.
export interface Lights {
  lamp: number;
  dusk: number;
  sun: number;
}

export interface Chapter {
  id: string;
  /// What time it is, in minutes after midnight.
  clock: number;
  /// What the line of chapters calls it.
  short: string;
  wide: Stand;
  tall: Stand;
  room: Lights;
  /// How many seconds into its film the lamp goes out.
  dims?: number;
  /// What plays on the television, in `screenshots/crucible/films`.
  film: string;
  /// Whether it is about something that only Crucible 3 has.
  three?: boolean;
}

/// What the thirds of a film's picture shine like, from its first picture on: `rate` times a second nine numbers, red,
/// green and blue of the left, the middle and the right, in base 64.
export interface Track {
  rate: number;
  shines: string;
}

export const tracks = light as Record<string, Track>;

/// The evening as the app in the store can have it.
export const evening = (three: boolean): Chapter[] =>
  (chapters as Chapter[]).filter((chapter) => three || !chapter.three);
