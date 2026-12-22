import type { MarkdownHeading } from 'astro';

/// The headings a post's contents list names: its sections and their subsections, with the ids
/// Astro gave them.
export const contentsOf = (headings: MarkdownHeading[]): MarkdownHeading[] =>
  headings.filter(({ depth }) => depth === 2 || depth === 3);
