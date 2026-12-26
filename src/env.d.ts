/// <reference path="../.astro/types.d.ts" />

interface Window {
  /** Defined in BaseHead: paints a theme by name, or the system's for any other value. */
  paintTheme: (theme: string | null) => void;
}

declare module 'qrcode/lib/core/qrcode.js' {
  const core: {
    /** The squares of a QR code, row by row: 1 where one is dark. */
    create: (
      text: string,
      options: { errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H' }
    ) => { modules: { size: number; data: Uint8Array } };
  };
  export default core;
}
