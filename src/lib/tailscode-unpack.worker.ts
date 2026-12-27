import { unpack, type Unpacked } from './tailscode-unpack';

/// Unpacks the lake's pictures for the thread that draws it.

const lake = self as unknown as { postMessage(said: Unpacked, handed: Transferable[]): void };

self.addEventListener('message', async ({ data: url }: MessageEvent<string>) => {
  const bitmap = await unpack(url).catch(() => undefined);
  lake.postMessage({ url, bitmap }, bitmap ? [bitmap] : []);
});
