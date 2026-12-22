import { describe, it, expect } from 'vitest';
import { breakable } from '../../src/utils/breakable';
import { formatCount, plural } from '../../src/utils/count';
import { listed } from '../../src/utils/listed';
import { THEMES, themeFrom } from '../../src/utils/theme';
import { diagrams } from '../../src/lib/code-diagrams.mjs';

describe('counts', () => {
  it('prints thousands with a comma and one of a thing in the singular', () => {
    expect(formatCount(25179)).toBe('25,179');
    expect(plural(1, 'release')).toBe('1 release');
    expect(plural(0, 'release')).toBe('0 releases');
    expect(plural(2199, 'commit')).toBe('2,199 commits');
  });
});

describe('listed', () => {
  it('says items the way a sentence does', () => {
    expect(listed([])).toBe('');
    expect(listed(['iPhone'])).toBe('iPhone');
    expect(listed(['iPhone', 'iPad'])).toBe('iPhone and iPad');
    expect(listed(['iPhone', 'iPad', 'Mac'])).toBe('iPhone, iPad and Mac');
  });
});

describe('breakable', () => {
  it('lets a command wrap after the slashes of its paths and nowhere inside a name', () => {
    expect(breakable('cargo install --git https://github.com/guitaripod/imago')).toBe(
      'cargo install --git https://<wbr>github.com/<wbr>guitaripod/<wbr>imago'
    );
  });

  it('escapes what HTML would read as markup, and copies back as the same command', () => {
    const command = 'a && b < "c" > ~/d/e';
    const html = breakable(command);
    expect(html).toBe('a &amp;&amp; b &lt; &quot;c&quot; &gt; ~/<wbr>d/<wbr>e');
    const element = document.createElement('code');
    element.innerHTML = html;
    expect(element.textContent).toBe(command);
  });
});

describe('themeFrom', () => {
  it('knows the three themes and follows the system for anything else', () => {
    expect(THEMES.map(themeFrom)).toEqual([...THEMES]);
    for (const value of [null, undefined, '', 'DARK', 'solarized'])
      expect(themeFrom(value)).toBe('system');
  });
});

describe('diagrams', () => {
  const wrapping = 'color: #fff; white-space: pre-wrap; word-wrap: break-word;';
  const drawn = (source: string) => {
    const node = { properties: { class: 'astro-code', style: wrapping } };
    diagrams.pre.call({ source }, node);
    return node.properties;
  };

  it('keeps the lines of a drawing whole and lets other code wrap', () => {
    for (const source of ['┌──┐\n│a │\n└──┘', 'app\n ↓\nserver', '├── src']) {
      expect(drawn(source).class, source).toContain('diagram');
      expect(drawn(source).style, source).not.toContain('pre-wrap');
    }
    for (const source of ['let x = 1', 'a -> b', 'map(x => x) // → y']) {
      expect(drawn(source), source).toEqual({ class: 'astro-code', style: wrapping });
    }
  });
});
