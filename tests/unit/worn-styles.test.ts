import { describe, expect, it } from 'vitest';
import { wearing } from '../../src/lib/worn-styles.mjs';

const read = async (href: string) => `/* ${href} */ a{content:"$&"}\n`;

describe('the stylesheets a page wears', () => {
  it('stand in the place and the order of their links, word for word', async () => {
    const html =
      '<head><link rel="stylesheet" href="/_astro/one.css"><i></i><link rel="stylesheet" href="/_astro/two.css"></head>';
    expect(await wearing(html, read)).toBe(
      '<head><style>/* /_astro/one.css */ a{content:"$&"}</style><i></i><style>/* /_astro/two.css */ a{content:"$&"}</style></head>'
    );
  });

  it('leave every other link alone', async () => {
    const html =
      '<link rel="preload" href="/_astro/one.css"><link rel="stylesheet" href="https://other.example/a.css">';
    expect(await wearing(html, read)).toBe(html);
  });
});
