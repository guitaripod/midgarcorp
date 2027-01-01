import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { deskOf } from '../../src/lib/setup-page';

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), 'utf8');

describe('the page that sets a computer up for Tailscode', () => {
  const mac =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15';

  it('knows the computer it is read on, and a phone or an iPad that is not one', () => {
    expect(deskOf(mac, 0)).toBe('mac');
    expect(deskOf(mac, 5)).toBe('phone');
    expect(deskOf('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)', 5)).toBe('phone');
    expect(deskOf('Mozilla/5.0 (Linux; Android 16; Pixel 10)', 5)).toBe('phone');
    expect(deskOf('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36', 0)).toBe('linux');
    expect(deskOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 10)).toBe('windows');
    expect(deskOf('curl/8.17.0', 0)).toBeUndefined();
  });

  it('shows the line the short address of the script answers, which is read from the server repository', () => {
    expect(read('src/pages/ts.astro')).toContain(
      "const line = 'curl -fsSL https://midgarcorp.cc/ts.sh | bash';"
    );
    expect(read('public/_redirects')).toContain(
      '/ts.sh https://raw.githubusercontent.com/guitaripod/tailscode-server/master/install.sh 302\n'
    );
  });

  const built = resolve(process.cwd(), 'dist/ts/index.html');
  it.runIf(existsSync(built))('keeps the line whole on the built page', () => {
    expect(readFileSync(built, 'utf8')).toContain(
      '>curl -fsSL https://midgarcorp.cc/ts.sh | bash</code>'
    );
  });
});
