export const THEMES = ['light', 'dark', 'system'] as const;

export type Theme = (typeof THEMES)[number];

/// Where a picked theme is kept. The script in BaseHead reads the same key before first paint.
export const THEME_KEY = 'theme';

/// The page background of each theme, which the browser's own bars take on.
export const THEME_COLORS = { light: '#fdf6e3', dark: '#0d1117' } as const;

/// The theme a stored or clicked value names. Anything else follows the system.
export function themeFrom(value: string | null | undefined): Theme {
  return THEMES.find((theme) => theme === value) ?? 'system';
}
