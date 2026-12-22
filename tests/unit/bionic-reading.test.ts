import { describe, it, expect } from 'vitest';
import { bionicParts } from '../../src/utils/bionic-reading';

/// The parts written out with the bold in brackets, which is easier to read in a test.
const shown = (text: string): string =>
  bionicParts(text)
    .map(({ bold, rest }) => (bold ? `[${bold}]${rest}` : rest))
    .join('');

describe('Bionic Reading', () => {
  it('sets the first 40% of each word in bold', () => {
    expect(shown('Hello world')).toBe('[He]llo [wo]rld');
  });

  it('sets a one-letter word in bold', () => {
    expect(shown('I a')).toBe('[I] [a]');
  });

  it('keeps every space and line break', () => {
    expect(shown('Hello   world\n\ntest')).toBe('[He]llo   [wo]rld\n\n[te]st');
  });

  it('has nothing to say about an empty text and leaves blank text blank', () => {
    expect(bionicParts('')).toEqual([]);
    expect(shown('   ')).toBe('   ');
  });

  it('rounds up for words of odd length', () => {
    expect(shown('testing')).toBe('[tes]ting');
  });

  it('gives back the same text when its parts are joined, angle brackets included', () => {
    const text = 'Use <T> where a < b, not &lt;T&gt;.';
    expect(
      bionicParts(text)
        .map(({ bold, rest }) => bold + rest)
        .join('')
    ).toBe(text);
  });
});
