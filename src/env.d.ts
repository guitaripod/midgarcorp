/// <reference path="../.astro/types.d.ts" />

interface Window {
  /** Defined in BaseHead: paints a theme by name, or the system's for any other value. */
  paintTheme: (theme: string | null) => void;
}
