import { describe, it, expect } from 'vitest';
import { MIN_RATINGS, clauses, standing, tagline } from '../../src/lib/share-card.mjs';
import facts from '../../src/data/landing-facts.json';
import { landingApps } from '../../src/data/landing';

describe('share card text', () => {
  it('says what the store name adds to the brand', () => {
    expect(tagline({ name: 'Psybeam: Live Interpreter', shortName: 'Psybeam' })).toBe(
      'Live Interpreter'
    );
    expect(tagline({ name: 'Crucible for Plex', shortName: 'Crucible' })).toBe('for Plex');
    expect(tagline({ name: 'Sunscreen Reminder: Helia', shortName: 'Helia' })).toBe(
      'Sunscreen Reminder'
    );
    expect(tagline({ name: 'Gluten Free Scanner: Menus', shortName: 'Double Kick' })).toBe(
      'Gluten Free Scanner: Menus'
    );
    expect(tagline({ name: 'Allergy Card', shortName: 'Double Kick' })).toBe('Allergy Card');
    expect(tagline({ name: 'Nalka', shortName: 'Nalka', category: 'Food' })).toBe('Food');
  });

  it('shows a star average only once enough people rated the app', () => {
    const app = { rating: 5, ratingCount: MIN_RATINGS - 1 };
    expect(standing(app, true)).toBe('New');
    expect(standing(app, false)).toBe('');
    expect(standing({ ...app, ratingCount: MIN_RATINGS }, true)).toBe('★ 5.0');
  });

  it('offers the whole sentence first, then ever shorter ones', () => {
    expect(clauses('Free to use, no account, no ads')).toEqual([
      'Free to use, no account, no ads',
      'Free to use, no account',
      'Free to use',
    ]);
    expect(clauses('Nothing to cut')).toEqual(['Nothing to cut']);
  });

  it('never leaves a bracket open, whichever highlight a card has to shorten', () => {
    const open = (text: string) => text.split('(').length !== text.split(')').length;
    expect(clauses('Skips fillers (Dragon Ball Super: 110 of 131, or 83), and recaps')).toEqual([
      'Skips fillers (Dragon Ball Super: 110 of 131, or 83), and recaps',
      'Skips fillers (Dragon Ball Super: 110 of 131, or 83)',
      'Skips fillers',
    ]);
    const cut = landingApps.flatMap((app) => app.content.highlights.flatMap(clauses));
    expect(cut.length).toBeGreaterThan(facts.apps.length);
    expect(cut.filter(open)).toEqual([]);
  });
});
