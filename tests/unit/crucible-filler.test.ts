import { describe, expect, it } from 'vitest';
import { left, runs, shows, toSkip, type Show } from '../../src/lib/crucible-filler';

const show = (slug: string) => shows.find((each) => each.slug === slug) as Show;

describe('the filler lists', () => {
  it('writes episodes down as a reader would', () => {
    expect(runs([33, 30, 31, 32, 79, 81, 82])).toBe('30-33, 79, 81-82');
    expect(runs([])).toBe('');
  });

  it('leaves an anime-only episode inside a retold film to the whole stretch', () => {
    const retold = show('dragon-ball-super').retold[0];
    expect(retold).toMatchObject({ from: 1, to: 27 });
    expect(toSkip(show('dragon-ball-super')).some((n) => n <= retold.to)).toBe(false);
  });

  it('counts what is left the way Crucible does', () => {
    expect(left(show('dragon-ball-super'))).toEqual({ episodes: 110, filmsSeen: 83 });
    expect(left(show('dragon-ball'))).toEqual({ episodes: 133 });
  });

  it('numbers every episode of a show once and in order', () => {
    for (const each of shows)
      expect(each.episodes.map(({ n }) => n)).toEqual(each.episodes.map((_, index) => index + 1));
  });
});
