import type { Hour } from '@data/tailscode-day';

/// The sums behind the landing page's day: how far along it is when the window stands between two pages.

export const smooth = (from: number, to: number, at: number) => {
  const k = Math.min(Math.max((at - from) / (to - from), 0), 1);
  return k * k * (3 - 2 * k);
};

/// Where each page's views begin in the line of all of them.
export function stops(pages: Pick<Hour, 'views'>[]): number[] {
  let from = 0;
  return pages.map(({ views }) => {
    const at = from;
    from += views.length;
    return at;
  });
}

/// How far along the line of views the lake is when the window stands `at` pages down, each page having gone
/// `told` views into its own.
export function along(at: number, starts: number[], told: number[]): number {
  const page = Math.min(Math.max(Math.floor(at), 0), starts.length - 1);
  const here = starts[page] + told[page];
  if (page === starts.length - 1) return here;
  return here + (starts[page + 1] - here) * (at - page);
}

/// How many pages down the window is, from where each of them begins.
export function depth(scroll: number, tops: number[]): number {
  let page = 0;
  while (page < tops.length - 1 && scroll >= tops[page + 1]) page++;
  const tall = (tops[page + 1] ?? NaN) - tops[page];
  return page + (tall > 0 ? Math.min(Math.max((scroll - tops[page]) / tall, 0), 1) : 0);
}

/// Minutes as a clock says them.
export function clock(minutes: number): string {
  const whole = Math.floor(minutes + 1e-6) % (24 * 60);
  const hour = Math.floor(whole / 60);
  return `${hour % 12 || 12}:${String(whole % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}
