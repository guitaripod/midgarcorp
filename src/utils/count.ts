/// A number the way every page prints one: a comma between thousands.
export const formatCount = (value: number): string => value.toLocaleString('en-US');

/// A count with its noun, "1 release" or "2,199 commits".
export const plural = (count: number, noun: string): string =>
  `${formatCount(count)} ${noun}${count === 1 ? '' : 's'}`;
