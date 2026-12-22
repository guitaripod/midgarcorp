import { describe, it, expect } from 'vitest';
import {
  foldShared,
  leadingSentences,
  linkedText,
  newIn,
  releaseHeadline,
  shippedWithin,
  storeTextBlocks,
  versionAtLeast,
} from '../../src/lib/app-release';

describe('releaseHeadline', () => {
  it('takes the first sentence of the notes', () => {
    expect(
      releaseHeadline('Send music over Wi-Fi. Choose On my computer when Flaccy welcomes you.')
    ).toBe('Send music over Wi-Fi.');
  });

  it('skips headings and bullet marks', () => {
    expect(releaseHeadline('New:\n• Notifications say what happened and answer back. More.')).toBe(
      'Notifications say what happened and answer back.'
    );
    expect(releaseHeadline("WHAT'S NEW\n- Faster search")).toBe('Faster search');
  });

  it('keeps abbreviations and dotted names inside the sentence', () => {
    expect(releaseHeadline('Wake at 3 a.m. and speak. Then sleep.')).toBe(
      'Wake at 3 a.m. and speak.'
    );
    expect(releaseHeadline('Every play goes to Last.fm, even offline. Also fixes.')).toBe(
      'Every play goes to Last.fm, even offline.'
    );
  });

  it('skips list numbers and keeps titles and initials inside the sentence', () => {
    expect(releaseHeadline('1. New feature here\n2. Other thing')).toBe('New feature here');
    expect(releaseHeadline('Added support for Mr. Smith today. More.')).toBe(
      'Added support for Mr. Smith today.'
    );
    expect(releaseHeadline('Sync for U.S. users and J. Doe. Also fixes.')).toBe(
      'Sync for U.S. users and J. Doe.'
    );
    expect(releaseHeadline('Version 3.0 is here. Enjoy.')).toBe('Version 3.0 is here.');
  });

  it('never cuts a word when a long token follows a short start', () => {
    const headline =
      releaseHeadline(
        'Fixed a bug in https://example.com/some/very/long/path/that/goes/on/and/on/and/on/and/on/forever-and-ever-amen-amen.'
      ) ?? '';
    expect(headline).toBe('Fixed a bug in…');
  });

  it('clips a long sentence at a word boundary', () => {
    const long = `${'word '.repeat(40)}end.`;
    const headline = releaseHeadline(long) ?? '';
    expect(headline.length).toBeLessThanOrEqual(110);
    expect(headline.endsWith('word…')).toBe(true);
  });

  it('returns null when there is nothing to show', () => {
    expect(releaseHeadline(undefined)).toBeNull();
    expect(releaseHeadline('')).toBeNull();
    expect(releaseHeadline('NEW\n\n')).toBeNull();
  });
});

describe('shippedWithin', () => {
  const now = new Date('2026-11-04T12:00:00Z');

  it('counts a release inside the window', () => {
    expect(shippedWithin('2026-11-02T18:38:44Z', 7, now)).toBe(true);
    expect(shippedWithin('2026-10-17T19:04:10Z', 7, now)).toBe(false);
  });

  it('ignores missing and future dates', () => {
    expect(shippedWithin(null, 7, now)).toBe(false);
    expect(shippedWithin('2026-11-05T00:00:00Z', 7, now)).toBe(false);
  });
});

describe('foldShared', () => {
  const rows = [
    { name: 'a', note: 'New thing.' },
    { name: 'b', note: 'A maintenance update.' },
    { name: 'c', note: 'A maintenance update.' },
    { name: 'd', note: null },
    { name: 'e', note: 'A maintenance update.' },
  ];

  it('folds a note shared often enough into the first position', () => {
    const groups = foldShared(rows, (row) => row.note);
    expect(groups.map((group) => group.map((row) => row.name))).toEqual([
      ['a'],
      ['b', 'c', 'e'],
      ['d'],
    ]);
  });

  it('leaves notes below the threshold alone', () => {
    const groups = foldShared(rows, (row) => row.note, 4);
    expect(groups).toHaveLength(5);
  });
});

describe('storeTextBlocks', () => {
  it('turns headings, bullets and prose into blocks', () => {
    expect(
      storeTextBlocks(
        'New:\n• Faster sync\n• Smaller app\n\nThanks for using it.\n1. One more\n2. Two more'
      )
    ).toEqual([
      { kind: 'heading', text: 'New' },
      { kind: 'list', items: ['Faster sync', 'Smaller app'] },
      { kind: 'paragraph', text: 'Thanks for using it.' },
      { kind: 'list', items: ['One more', 'Two more'] },
    ]);
  });

  it('gathers the dashes of a store description into lists under their headings', () => {
    expect(
      storeTextBlocks(
        'SHOW THE STAFF\n- A card in their language\n- Both read aloud\n\nThat is it.'
      )
    ).toEqual([
      { kind: 'heading', text: 'SHOW THE STAFF' },
      { kind: 'list', items: ['A card in their language', 'Both read aloud'] },
      { kind: 'paragraph', text: 'That is it.' },
    ]);
  });

  it('returns nothing for missing notes', () => {
    expect(storeTextBlocks(undefined)).toEqual([]);
    expect(storeTextBlocks('\n\n')).toEqual([]);
  });
});

describe('linkedText', () => {
  it('names an address by the words that introduce it', () => {
    expect(linkedText('Terms of Use (EULA): https://www.apple.com/legal/stdeula/')).toEqual([
      { text: 'Terms of Use (EULA)', href: 'https://www.apple.com/legal/stdeula/' },
    ]);
    expect(
      linkedText('Privacy Policy: https://a.example/privacy · Terms: https://a.example/terms.')
    ).toEqual([
      { text: 'Privacy Policy', href: 'https://a.example/privacy' },
      { text: ' · ' },
      { text: 'Terms', href: 'https://a.example/terms' },
      { text: '.' },
    ]);
  });

  it('links pages of this site by their path, with the slash they end in', () => {
    expect(linkedText('Privacy: https://midgarcorp.cc/legal/embr/privacy')).toEqual([
      { text: 'Privacy', href: '/legal/embr/privacy/' },
    ]);
    expect(linkedText('Feed: https://midgarcorp.cc/rss.xml')).toEqual([
      { text: 'Feed', href: '/rss.xml' },
    ]);
  });

  it('leaves text without an address whole', () => {
    expect(linkedText('Free: no ads.')).toEqual([{ text: 'Free: no ads.' }]);
    expect(linkedText('see https://example.com/a')).toEqual([
      { text: 'see ' },
      { text: 'example.com/a', href: 'https://example.com/a' },
    ]);
  });
});

describe('leadingSentences', () => {
  it('keeps as many whole sentences as fit and never cuts one', () => {
    const text = 'Point it at a menu. It reads every dish! Then it asks the staff for you.';
    expect(leadingSentences(text, 19)).toBe('Point it at a menu.');
    expect(leadingSentences(text, 40)).toBe('Point it at a menu. It reads every dish!');
    expect(leadingSentences(text, 500)).toBe(text);
  });

  it('says nothing when even the first sentence is too long', () => {
    expect(leadingSentences('Point it at a menu. It reads every dish!', 18)).toBe('');
  });

  it('does not take a dotted name or an abbreviation for the end', () => {
    expect(leadingSentences('Every play goes to Last.fm at 3 a.m. too. More.', 42)).toBe(
      'Every play goes to Last.fm at 3 a.m. too.'
    );
  });
});

describe('versionAtLeast', () => {
  it('compares dotted versions number by number', () => {
    expect(versionAtLeast('5.0.1', '5.0.1')).toBe(true);
    expect(versionAtLeast('5.1', '5.0.1')).toBe(true);
    expect(versionAtLeast('5.0.10', '5.0.9')).toBe(true);
    expect(versionAtLeast('5.0.0', '5.0.1')).toBe(false);
    expect(versionAtLeast('2.15.1', '2.15.2')).toBe(false);
    expect(versionAtLeast(undefined, '1.0')).toBe(false);
  });
});

describe('newIn', () => {
  it('calls a feature new in its own release and the fixes to it', () => {
    expect(newIn('7.0', '7.0')).toBe('New in 7.0');
    expect(newIn('7.0', '7.0.2')).toBe('New in 7.0');
  });

  it('says nothing once the app has moved on, or before the release is out', () => {
    expect(newIn('7.0', '7.1')).toBeNull();
    expect(newIn('5.0', '15.0')).toBeNull();
    expect(newIn('2.4', '2.3.1')).toBeNull();
    expect(newIn('2.4', undefined)).toBeNull();
  });
});
