import { describe, it, expect } from 'vitest';
import {
  bestSection,
  isSearchKind,
  moveSelection,
  namedIn,
  safeExcerpt,
  searchKind,
  searchTitle,
  searchWeight,
  showsMatch,
} from '../../src/utils/search';

const apps = ['solarbeam', 'crucible'];

describe('searchKind', () => {
  it('buckets blog posts, tools, apps and everything else', () => {
    expect(searchKind('/blog/building-clis-in-go/', apps)).toBe('post');
    expect(searchKind('/imago', apps)).toBe('tool');
    expect(searchKind('/linux/', apps)).toBe('tool');
    expect(searchKind('/blackwall', apps)).toBe('tool');
    expect(searchKind('/solarbeam/', apps)).toBe('app');
    expect(searchKind('/crucible', apps)).toBe('app');
    expect(searchKind('/links', apps)).toBe('page');
    expect(searchKind('/', apps)).toBe('page');
  });

  it('does not match a slug that merely shares a prefix', () => {
    expect(searchKind('/solarbeams', apps)).toBe('page');
  });

  it('counts the policies and guides under an app as pages, not as apps', () => {
    expect(searchKind('/crucible/privacy/', apps)).toBe('page');
    expect(searchKind('/crucible/seerr/', apps)).toBe('page');
  });
});

describe('searchWeight', () => {
  it('puts products first and the small print last', () => {
    const page = searchWeight('/links/', 'page');
    expect(searchWeight('/crucible/', 'app')).toBeGreaterThan(page);
    expect(searchWeight('/imago/', 'tool')).toBeGreaterThan(page);
    for (const path of [
      '/crucible/privacy/',
      '/appofthedead/terms/',
      '/helia/support/',
      '/legal/',
      '/legal/pay-day/privacy/',
    ])
      expect(searchWeight(path, 'page'), path).toBeLessThan(page);
  });

  it('leaves a post about privacy alone', () => {
    expect(searchWeight('/blog/privacy-first-apps/', 'post')).toBe(1);
  });
});

describe('bestSection', () => {
  const section = (excerpt: string) => ({ excerpt });

  it('takes the passage that shows the most matches, and the earlier of two equals', () => {
    const plain = section('an opening');
    const one = section('about <mark>Webb</mark>');
    const two = section('<mark>Webb</mark> Space <mark>Telescope</mark>');
    expect(bestSection([plain, one, two])).toBe(two);
    expect(bestSection([one, section('also <mark>Webb</mark>')])).toBe(one);
    expect(bestSection([])).toBeUndefined();
  });
});

describe('showsMatch', () => {
  it('refuses the lone letters Pagefind falls back to for a word it does not know', () => {
    expect(showsMatch('kubernetes', 'press <mark>K</mark> to play')).toBe(false);
    expect(showsMatch('kubernetes', 'filter(|(<mark>*k</mark>, _)|')).toBe(false);
    expect(showsMatch('zzzzqqq', 'Dragon Ball <mark>Z</mark>')).toBe(false);
  });

  it('keeps stems, prefixes, short words and words inside a path', () => {
    expect(showsMatch('running', 'a <mark>run</mark>')).toBe(true);
    expect(showsMatch('policies', 'a <mark>policy</mark>')).toBe(true);
    expect(showsMatch('tele', 'the <mark>Telescope’s</mark> images')).toBe(true);
    expect(showsMatch('ai', '<mark>AI</mark> agents')).toBe(true);
    expect(showsMatch('c', 'written in <mark>C</mark>')).toBe(true);
    expect(showsMatch('ollama', '<mark>~/blog/commits-and-ollama.mdx.</mark>')).toBe(true);
    expect(showsMatch('webb kubernetes', '<mark>Webb</mark> and <mark>K</mark>')).toBe(true);
  });

  it('keeps a result that shows no highlight at all, which cannot be judged', () => {
    expect(showsMatch('flags', 'a quiz for iPhone')).toBe(true);
  });
});

describe('namedIn', () => {
  it('knows a page by its name', () => {
    expect(namedIn('flags', 'Master of Flags')).toBe(true);
    expect(namedIn('plex', 'Crucible for Plex')).toBe(true);
    expect(namedIn('solar bea', 'Solar Beam')).toBe(true);
    expect(namedIn('linux', 'Making Neovim Follow Your System Theme')).toBe(false);
    expect(namedIn('solar plex', 'Solar Beam')).toBe(false);
    expect(namedIn('  ', 'Solar Beam')).toBe(false);
  });
});

describe('searchTitle', () => {
  it('strips the site suffix and the SEO tagline', () => {
    expect(searchTitle('Linux Apps & Tools | guitaripod')).toBe('Linux Apps & Tools');
    expect(searchTitle('Solar Beam: James Webb Images', 'app')).toBe('Solar Beam');
    expect(searchTitle('imago: archive Instagram profiles completely', 'tool')).toBe('imago');
  });

  it('keeps hyphenated names and plain titles intact', () => {
    expect(searchTitle('Building CLIs in Go')).toBe('Building CLIs in Go');
    expect(searchTitle('Sign-in with Apple')).toBe('Sign-in with Apple');
    expect(searchTitle('Dream Eater: ML-Powered Dream Journaling', 'post')).toBe(
      'Dream Eater: ML-Powered Dream Journaling'
    );
  });
});

describe('safeExcerpt', () => {
  it('keeps mark tags and escapes everything else', () => {
    expect(safeExcerpt('a <mark>b</mark> <script>x</script> &')).toBe(
      'a <mark>b</mark> &lt;script&gt;x&lt;/script&gt; &amp;'
    );
  });

  it('shows a bracket Pagefind already escaped as a bracket, not as its code', () => {
    expect(safeExcerpt('./<mark>downloads</mark>/&lt;user&gt;/')).toBe(
      './<mark>downloads</mark>/&lt;user&gt;/'
    );
    expect(safeExcerpt('a &lt;mark&gt; in the text')).toBe('a &lt;mark&gt; in the text');
  });
});

describe('moveSelection', () => {
  it('wraps in both directions and handles the empty list', () => {
    expect(moveSelection(-1, 1, 3)).toBe(0);
    expect(moveSelection(-1, -1, 3)).toBe(2);
    expect(moveSelection(2, 1, 3)).toBe(0);
    expect(moveSelection(0, -1, 3)).toBe(2);
    expect(moveSelection(0, 1, 0)).toBe(-1);
  });
});

describe('isSearchKind', () => {
  it('accepts only known kinds', () => {
    expect(isSearchKind('app')).toBe(true);
    expect(isSearchKind('nope')).toBe(false);
    expect(isSearchKind(undefined)).toBe(false);
  });
});
