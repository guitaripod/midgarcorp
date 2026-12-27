/// How the still pictures of Solar Beam's pages are taken: `scripts/solarbeam-stage/stills.py` takes them with the live
/// stage. `Backdrop.astro` lets a still cover the window of the landing page, and `Topic.astro` stands the devices of the
/// tour before a plate.
export const STILLS = {
  wide: { width: 2400, height: 1350 },
  tall: { width: 1080, height: 2340 },
} as const;

export const PLATE = { width: 2400, height: 1200 } as const;

export interface Plate {
  /** Where on the way it is, in pages, and how many seconds after that page is come to. */
  at: number;
  told: number;
  /** The reader's sky with the town's light gone. */
  bare?: boolean;
  /** Which part of it stands in the middle where not all of it fits, across it in percent. */
  middle: number;
}

export const PLATES = {
  night: { at: 0, told: 3, bare: true, middle: 60 },
  ascent: { at: 1, told: 7, middle: 60 },
  orbit: { at: 1.32, told: 3, middle: 50 },
  eclipse: { at: 2, told: 3, middle: 62 },
  passing: { at: 3, told: 3, middle: 50 },
  beside: { at: 3.32, told: 3, middle: 46 },
  telescope: { at: 4, told: 3, middle: 58 },
  farther: { at: 3.8, told: 3, middle: 60 },
  saturn: { at: 5, told: 13, middle: 58 },
  cliffs: { at: 6, told: 3, middle: 50 },
  field: { at: 7, told: 3, middle: 50 },
  room: { at: 8, told: 3, middle: 50 },
} as const satisfies Record<string, Plate>;

export type PlateName = keyof typeof PLATES;
