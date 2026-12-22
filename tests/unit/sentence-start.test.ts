import { describe, expect, it } from 'vitest';
import { linuxApps } from '../../src/data/linux';
import { ossProjects } from '../../src/data/oss';
import { sentenceStart } from '../../src/utils/sentence-start';

describe('sentenceStart', () => {
  it('gives a small first word its capital', () => {
    expect(sentenceStart('native iOS client for ollama')).toBe('Native iOS client for ollama');
    expect(sentenceStart('a native gtk4 app')).toBe('A native gtk4 app');
  });

  it('leaves a name that sets its own letters', () => {
    for (const text of [
      'iOS client',
      'macOS menu bar app',
      'last.fm client',
      'yt-dlp wrapper',
      'Fast',
    ]) {
      expect(sentenceStart(text)).toBe(text);
    }
    expect(sentenceStart('')).toBe('');
  });

  it('opens every repo description on the site with a capital or a cased name', () => {
    const plain = [...ossProjects, ...linuxApps]
      .map(({ description }) => description)
      .filter((description) => /^[a-z]+(\s|$)/.test(description));
    expect(plain).toEqual([]);
  });
});
