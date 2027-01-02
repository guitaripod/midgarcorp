import factsData from './landing-facts.json';
import liveData from './landing-live.json';
import pictureRevisions from './picture-revisions.json';
import ratingsData from './ratings.json';
import { versionAtLeast } from '../lib/app-release';
import { withWorldRating, type WorldRating } from '../lib/world-ratings.mjs';
import { withoutTrialOffers } from '../utils/app-description';

export interface Screenshot {
  src: string;
  w: number;
  h: number;
  label: string;
  framed?: boolean;
}

export interface LandingFacts {
  slug: string;
  trackId: number;
  shortName: string;
  status: 'live' | 'review';
  primaryColor: string;
  name: string;
  appStoreUrl: string;
  description: string;
  releaseNotes?: string;
  category?: string;
  genres?: string[];
  price: string;
  rating: number;
  ratingCount: number;
  version?: string;
  releaseDate?: string;
  currentVersionReleaseDate?: string;
  minimumOsVersion?: string;
  contentRating?: string;
  languages?: string[];
  bundleId?: string;
  sellerName?: string;
  icon?: string | null;
  iconLocal?: string;
  /// The app's icon modelled in 3D by `tools/icons`, on a clear ground: what the pages show. The flat
  /// `iconLocal` stays what the App Store shows, for structured data.
  iconSolid?: string;
  marketingUrl?: string | null;
  supportUrl?: string | null;
  keywords?: string;
  platforms: string[];
  screenshots: Record<string, Screenshot[]>;
  ogShot?: Screenshot;
  openSource?: boolean;
  githubUrl?: string;
  latestReleaseUrl?: string;
  license?: string;
}

export interface Feature {
  title: string;
  body: string;
  glyph: string;
}

export interface Step {
  step: string;
  body: string;
}

export interface Faq {
  q: string;
  a: string;
}

export interface PricingPlan {
  title: string;
  price: string;
  items: string[];
}

export interface PricingTier {
  name: string;
  price: string;
  amount?: number;
  period?: string;
  note?: string;
}

/// Opt-in block for apps that are free to download with paid unlocks — the store
/// price chip only ever knows the download price, so the real cost has to be
/// stated in copy or the page silently promotes an undisclosed purchase.
export interface Pricing {
  heading: string;
  free: PricingPlan;
  premium: PricingPlan;
  tiers: PricingTier[];
  footnote: string;
}

export interface InstallStep {
  title: string;
  body: string;
  code?: string[];
  note?: string;
}

export interface Install {
  title: string;
  time: string;
  intro: string;
  steps: InstallStep[];
  guideUrl?: string;
}

/// A pre-composed hero picture (several devices in one transparent image) that
/// replaces the single-device hero shot; its downscales come from the screenshot
/// variant manifest like every other committed screenshot.
export interface HeroImage {
  src: string;
  w: number;
  h: number;
  alt: string;
}

export interface LandingContent {
  seoTitle: string;
  metaDescription: string;
  keywords: string[];
  heroHeadline: string;
  heroSubhead: string;
  accentColor: string;
  highlights: string[];
  features: Feature[];
  howItWorks?: Step[];
  faq: Faq[];
  screenshotCaptions: Record<string, string[]>;
  ctaLine: string;
  pricingNote: string;
  lifestyle?: { src: string; caption: string }[];
  video?: { src: string; poster: string; caption: string };
  pricing?: Pricing;
  trustNote?: string;
  bannerDevice?: string;
  hideAbout?: boolean;
  install?: Install;
  installLast?: boolean;
  macAppStoreUrl?: string;
  heroImage?: HeroImage;
  /// What the app does in one line that needs no context, for a list of apps.
  line?: string;
  installCta?: string;
  requires?: string;
}

/// `rating` and `ratingCount` are worldwide when `worldRating` says where they came from, and the
/// American storefront's own without it.
export type LandingApp = LandingFacts & {
  content: LandingContent;
  worldRating?: WorldRating;
  /// Whether the store has the version `landing-next/<slug>.json` was written for, so that the page
  /// may tell of what it brings.
  hasNext: boolean;
  /// Whether that version is with App Review, which reads the privacy policy before anybody has it.
  nextSubmitted: boolean;
};

/// What an app's page says once the store has a version that is not out yet. What it leaves out
/// stays as it is in `landing/<slug>.json`. The page turns to it by itself: every build asks the
/// store for the version. `LANDING_NEXT=<slug>` in the environment shows it before.
interface NextLanding {
  from: string;
  submitted: boolean;
  content: Partial<LandingContent>;
}

const contentModules = import.meta.glob<{ default: LandingContent }>('./landing/*.json', {
  eager: true,
});

const contentBySlug: Record<string, LandingContent> = {};
for (const [path, mod] of Object.entries(contentModules)) {
  const slug = path.split('/').pop()!.replace('.json', '');
  contentBySlug[slug] = ((mod as { default?: LandingContent }).default ??
    (mod as unknown as LandingContent)) as LandingContent;
}

const nextBySlug: Record<string, NextLanding> = Object.fromEntries(
  Object.entries(
    import.meta.glob<NextLanding>('./landing-next/*.json', { eager: true, import: 'default' })
  ).map(([path, next]) => [path.split('/').pop()!.replace('.json', ''), next])
);

const facts = (factsData as unknown as { apps: LandingFacts[] }).apps;

/// What the store alone decides (name, description, category, version, price, rating, dates),
/// regenerated every build by `ct fetch-appstore` into landing-live.json and keyed by track id. It
/// overrides the committed values in landing-facts.json, so a new release or listing never
/// requires a manual edit.
const liveByTrack = liveData as unknown as Record<string, Partial<LandingFacts>>;

function landingAppFrom(committed: LandingFacts): LandingApp {
  const current: LandingFacts & { worldRating?: WorldRating } = withWorldRating(
    { ...committed, ...liveByTrack[String(committed.trackId)] },
    ratingsData
  );
  const next = nextBySlug[committed.slug];
  const hasNext =
    next !== undefined &&
    (versionAtLeast(current.version, next.from) || process.env.LANDING_NEXT === committed.slug);
  return {
    ...current,
    iconLocal: current.iconLocal && screenshotUrl(current.iconLocal),
    iconSolid: solidUrl(current.slug) ?? (current.iconLocal && screenshotUrl(current.iconLocal)),
    description: withoutTrialOffers(current.description),
    content: { ...contentBySlug[committed.slug], ...(hasNext ? next.content : {}) },
    hasNext,
    nextSubmitted: hasNext || next?.submitted === true,
  };
}

export const landingApps: LandingApp[] = facts
  .filter((f) => contentBySlug[f.slug])
  .map(landingAppFrom);

export const landingSlugs = landingApps.map((a) => a.slug);

export function getLandingApp(slug: string): LandingApp | undefined {
  return landingApps.find((a) => a.slug === slug);
}

/// The address of a picture or clip in `public/screenshots`, `public/duo` or `public/solid`, with a
/// revision taken from its bytes.
///
/// Those names are stable (`<device>-<n>.webp`, `icon.webp`) and caches keep them, `/screenshots`
/// for a week (`_headers`), so a file replaced in place would go on showing the old one.
/// `scripts/generate-picture-revisions.mjs` writes the revisions in every build. A downscaled copy
/// carries its original's.
export function screenshotUrl(src: string): string {
  const revision = (pictureRevisions as Record<string, string>)[src.replace(/@\d+(?=\.\w+$)/, '')];
  if (!revision) throw new Error(`${src} is not in picture-revisions.json`);
  return `${src}?v=${revision}`;
}

/// The modelled icon of an app or of a site the links page leads to, if it has one.
export function solidUrl(name: string): string | undefined {
  const src = `/solid/${name}.webp`;
  return src in pictureRevisions ? screenshotUrl(src) : undefined;
}

/// The sheet an app's modelled icon turns around with, if it has one.
export function solidTurn(slug: string): string | undefined {
  return solidUrl(`turn/${slug}`);
}

/// The same sheet for an icon up to 84 pixels wide, a quarter of the download.
export function solidSmallTurn(slug: string): string | undefined {
  return solidUrl(`turn/small/${slug}`);
}

export const DEVICE_LABELS: Record<string, string> = {
  iphone: 'iPhone',
  ipad: 'iPad',
  mac: 'Mac',
  linux: 'Linux',
  vision: 'Vision Pro',
  tv: 'Apple TV',
};

const DEVICE_ORDER = ['iphone', 'ipad', 'mac', 'linux', 'vision', 'tv'];

/// Returns the device bucket whose screenshots best represent the app in the hero.
export function primaryDevice(app: LandingApp): string {
  const keys = Object.keys(app.screenshots);
  return DEVICE_ORDER.find((d) => app.screenshots[d]?.length) ?? keys[0];
}

/// Device buckets present for an app, ordered for display.
export function deviceKeys(app: LandingApp): string[] {
  const keys = Object.keys(app.screenshots);
  return DEVICE_ORDER.filter((d) => keys.includes(d)).concat(
    keys.filter((k) => !DEVICE_ORDER.includes(k))
  );
}
