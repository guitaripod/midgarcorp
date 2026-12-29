import { describe, expect, it } from 'vitest';
import { appEntries } from '../../src/data/apps';
import { landingApps } from '../../src/data/landing';

const LINE_MAX = 75;

describe('home page tiles', () => {
  it('gives every app its own sentence, short enough for a phone and without a full stop', () => {
    const wrong = landingApps
      .filter(
        ({ content: { tile } }) => !tile || tile.line.length > LINE_MAX || /\.$/.test(tile.line)
      )
      .map((app) => app.slug);
    expect(wrong).toEqual([]);
  });

  it('points every tile at a screenshot that exists', () => {
    expect(appEntries.filter((entry) => !entry.tile).map((entry) => entry.app.name)).toEqual([]);
  });
});
