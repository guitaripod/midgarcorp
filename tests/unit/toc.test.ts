import { describe, it, expect } from 'vitest';
import { contentsOf } from '../../src/utils/toc';

const heading = (depth: number, text: string) => ({ depth, text, slug: text.toLowerCase() });

describe('the contents list of a post', () => {
  it('names sections and subsections, in the order they are read', () => {
    const headings = [
      heading(1, 'Title'),
      heading(2, 'A'),
      heading(3, 'B'),
      heading(4, 'Detail'),
      heading(2, 'C'),
    ];
    expect(contentsOf(headings).map(({ text }) => text)).toEqual(['A', 'B', 'C']);
  });

  it('is empty for a post without headings', () => {
    expect(contentsOf([])).toEqual([]);
  });
});
