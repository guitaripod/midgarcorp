import { leadingSentences, releaseHeadline, shippedWithin } from '../lib/app-release';
import { workScore } from '../lib/work';
import appWork from './app-work.json';
import appsData from './apps.json';
import { landingApps, primaryDevice, type LandingApp, type Screenshot } from './landing';
import { combined, type WorldRating } from '../lib/world-ratings.mjs';

type StoreApp = (typeof appsData.apps)[number];

export interface AppWork {
  repo: string;
  commitCount: number;
  releaseCount: number;
  latestReleaseDate: string | null;
  pushedAt: string;
}

export interface AppCardData {
  id: string;
  name: string;
  displayName?: string;
  tagline: string;
  description: string;
  platforms: string[];
  category: string;
  price: string;
  appStoreUrl: string;
  icon: string;
  primaryColor: string;
  features: string[];
  releaseDate?: string;
}

export interface AppRelease {
  version: string;
  date: string;
  headline: string | null;
}

export interface AppTile {
  line: string;
  shot: Screenshot;
  focus: number;
}

export interface AppEntry {
  app: AppCardData;
  slug?: string;
  landingHref?: string;
  openSource: boolean;
  githubUrl?: string;
  work: AppWork | null;
  version?: string;
  device: string | null;
  shots: Screenshot[];
  tile?: AppTile;
  release: AppRelease | null;
  rating?: WorldRating;
  score: number;
}

export const APPS_NOW = new Date();
export const APP_HERO_SCORE = 17;
export const RECENT_DAYS = 7;
const SHOT_COUNT = 3;
const TILE_FOCUS = 46;
const CARD_TEXT_MAX = 270;
const CARD_HIGHLIGHT_MAX = 130;

const workBySlug = appWork as unknown as Record<string, AppWork>;
const landingByTrack = new Map(landingApps.map((a) => [String(a.trackId), a]));
const trackIdFor = (appStoreUrl: string): string | undefined => appStoreUrl.match(/id(\d+)/)?.[1];

/// Landscape device buckets show fewer, wider shots than a phone does.
const LANDSCAPE = new Set(['mac', 'tv', 'linux', 'vision']);

/// The first few screenshots of an app's primary device, or none for an app without landing assets.
function shotsFor(landing: LandingApp | undefined): { device: string | null; shots: Screenshot[] } {
  if (!landing) return { device: null, shots: [] };
  const device = primaryDevice(landing);
  const all = landing.screenshots[device] ?? [];
  return { device, shots: all.slice(0, LANDSCAPE.has(device) ? 2 : SHOT_COUNT) };
}

/// The picture and the sentence that stand for an app on the home page: its own `tile` copy, or
/// the page's headline over the first screenshot until it has one.
function tileFor(landing: LandingApp | undefined, device: string | null): AppTile | undefined {
  if (!landing || !device) return undefined;
  const { tile, heroHeadline } = landing.content;
  const shot = landing.screenshots[device]?.[tile?.shot ?? 0];
  if (!shot) return undefined;
  return { line: tile?.line ?? heroHeadline, shot, focus: tile?.focus ?? TILE_FOCUS };
}

/// The store's current version, when it shipped and the first line of its What's New.
function releaseFor(landing: LandingApp | undefined): AppRelease | null {
  if (!landing?.version || !landing.currentVersionReleaseDate) return null;
  return {
    version: landing.version,
    date: landing.currentVersionReleaseDate,
    headline: releaseHeadline(landing.releaseNotes),
  };
}

function entryFor(app: AppCardData, landing: LandingApp | undefined, now: Date): AppEntry {
  const work = landing ? (workBySlug[landing.slug] ?? null) : null;
  const { device, shots } = shotsFor(landing);
  const latest = landing?.currentVersionReleaseDate ?? app.releaseDate ?? null;
  return {
    app,
    slug: landing?.slug,
    landingHref: landing ? `/${landing.slug}/` : undefined,
    openSource: landing?.openSource === true,
    githubUrl: landing?.githubUrl,
    work,
    version: landing?.version,
    device,
    shots,
    tile: tileFor(landing, device),
    release: releaseFor(landing),
    rating: landing?.worldRating,
    score: workScore(
      { commitCount: work?.commitCount, releaseCount: work?.releaseCount, latestDate: latest },
      now
    ),
  };
}

/// What a card says about an app: the opening of its hero text in whole sentences, so no card
/// stops mid-thought, or the page's short description when the hero opens with a longer one.
const cardText = ({ heroSubhead, metaDescription }: LandingApp['content']): string =>
  leadingSentences(heroSubhead, CARD_TEXT_MAX) || metaDescription;

/// The highlights short enough to be read whole on a card.
const cardHighlights = ({ highlights }: LandingApp['content']): string[] =>
  highlights.filter((highlight) => highlight.length <= CARD_HIGHLIGHT_MAX);

/// An app with a landing page speaks with that page's copy, which is kept in step with each
/// release, rather than the store listing's opening lines or the fetcher's fallback features.
/// The curated price beats the iTunes price, which lags a price change by hours, and the
/// self-hosted icon beats the remote 512px artwork.
function storeEntry(app: StoreApp, now: Date): AppEntry {
  const id = trackIdFor(app.appStoreUrl);
  const landing = id ? landingByTrack.get(id) : undefined;
  const card = landing
    ? {
        ...app,
        displayName: landing.shortName,
        tagline: landing.content.heroHeadline,
        description: cardText(landing.content),
        features: cardHighlights(landing.content),
        platforms: landing.platforms,
        primaryColor: landing.content.accentColor || landing.primaryColor,
        price: landing.price,
        icon: landing.iconLocal ?? app.icon,
      }
    : app;
  return entryFor(card, landing, now);
}

/// Open-source landing apps that are not on the App Store yet still earn a card.
function landingEntry(landing: LandingApp, now: Date): AppEntry {
  return entryFor(
    {
      id: landing.slug,
      name: landing.shortName,
      displayName: landing.shortName,
      tagline: landing.content.heroHeadline,
      description: landing.description,
      platforms: landing.platforms,
      category: landing.category ?? 'App',
      price: landing.price,
      appStoreUrl: landing.githubUrl ?? '',
      icon: landing.iconLocal ?? landing.icon ?? '',
      primaryColor: landing.primaryColor,
      features: cardHighlights(landing.content),
      releaseDate: landing.releaseDate,
    },
    landing,
    now
  );
}

export function buildAppEntries(now: Date = APPS_NOW): AppEntry[] {
  const store = [...appsData.apps].map((app) => storeEntry(app, now));
  const storeTracks = new Set(appsData.apps.map((app) => trackIdFor(app.appStoreUrl)));
  const openSource = landingApps
    .filter((a) => a.openSource && !storeTracks.has(String(a.trackId)))
    .map((a) => landingEntry(a, now));
  return [...store, ...openSource].sort(
    (a, b) => b.score - a.score || a.app.name.localeCompare(b.app.name)
  );
}

export const appEntries: AppEntry[] = buildAppEntries();

/// Platforms by how many apps run on them, most first.
function platformCounts(entries: AppEntry[]): { platform: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const entry of entries) {
    for (const platform of entry.app.platforms) {
      counts.set(platform, (counts.get(platform) ?? 0) + 1);
    }
  }
  return [...counts]
    .map(([platform, count]) => ({ platform, count }))
    .sort((a, b) => b.count - a.count || a.platform.localeCompare(b.platform));
}

/// Every app's current release, newest first.
export function releasesOf(entries: AppEntry[]): (AppEntry & { release: AppRelease })[] {
  return entries
    .filter((entry): entry is AppEntry & { release: AppRelease } => entry.release !== null)
    .sort((a, b) => b.release.date.localeCompare(a.release.date));
}

export const appReleases = releasesOf(appEntries);

export const appStats = {
  storeCount: appsData.apps.length,
  total: appEntries.length,
  commits: appEntries.reduce((sum, entry) => sum + (entry.work?.commitCount ?? 0), 0),
  platforms: platformCounts(appEntries).map((entry) => entry.platform),
  platformCounts: platformCounts(appEntries),
  shippedRecently: appReleases.filter((entry) =>
    shippedWithin(entry.release.date, RECENT_DAYS, APPS_NOW)
  ).length,
};

/// The stars of every app together, each rating weighing the same; null before the first.
export const appsRating = combined(
  appEntries.flatMap((entry) => (entry.rating ? [entry.rating] : []))
);

export const appMax = {
  commits: Math.max(1, ...appEntries.map((entry) => entry.work?.commitCount ?? 0)),
  releases: Math.max(1, ...appEntries.map((entry) => entry.work?.releaseCount ?? 0)),
};

export const appHeroes = appEntries.filter(
  (entry) => entry.shots.length > 0 && entry.score >= APP_HERO_SCORE
);
const heroIds = new Set(appHeroes.map((entry) => entry.app.id));
export const appRest = appEntries.filter((entry) => !heroIds.has(entry.app.id));
