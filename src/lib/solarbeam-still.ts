/// How the still pictures of Solar Beam's page are taken: `scripts/solarbeam-stage/stills.py` takes them at this size
/// and `Backdrop.astro` lets them cover the window.
export const STILLS = {
  wide: { width: 2400, height: 1350 },
  tall: { width: 1080, height: 2340 },
} as const;
