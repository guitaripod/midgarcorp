/// The pictures of the lake as its graphics chip takes them.

export type Unpack = (url: string) => Promise<ImageBitmap>;

/// Loads a picture and unpacks it right here.
export const unpack: Unpack = async (url) => {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${answer.status} for ${url}`);
  return createImageBitmap(await answer.blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
};

/// Unpacks on a thread of its own, since Safari does nothing else on the one it unpacks on, and the lake would stand
/// still for as long as several frames. Where there is no such thread it happens here.
export function unpacker(): Unpack {
  const waiting = new Map<string, ((bitmap: ImageBitmap | undefined) => void)[]>();
  let helper: Worker | undefined;
  const without = () => {
    helper = undefined;
    for (const [url, all] of waiting) {
      waiting.delete(url);
      for (const one of all) one(undefined);
    }
  };
  try {
    helper = new Worker(new URL('./tailscode-unpack.worker.ts', import.meta.url), {
      type: 'module',
    });
    helper.addEventListener('error', without);
    helper.addEventListener('message', ({ data }: MessageEvent<Unpacked>) => {
      waiting.get(data.url)?.shift()?.(data.bitmap);
    });
  } catch {
    helper = undefined;
  }
  return async (url) => {
    if (!helper) return unpack(url);
    const own = helper;
    const bitmap = await new Promise<ImageBitmap | undefined>((done) => {
      waiting.set(url, [...(waiting.get(url) ?? []), done]);
      own.postMessage(url);
    });
    return bitmap ?? unpack(url);
  };
}

/// What the helper says: the picture, or nothing where it could not get it.
export interface Unpacked {
  url: string;
  bitmap?: ImageBitmap;
}
