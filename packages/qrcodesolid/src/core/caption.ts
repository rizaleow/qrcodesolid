import type { CaptionOptions } from './options.ts';
import type { Geometry, Layout } from './scene.ts';

/** The caption fields that shape the layout. The colour is a paint, not geometry. */
export type CaptionShape = Omit<CaptionOptions, 'color'>;

export function toCaptionShape(caption?: CaptionOptions): CaptionShape | undefined {
  if (!caption) return undefined;
  const { color: _color, ...shape } = caption;
  return shape;
}

export const sameCaptionShape = (a?: CaptionShape, b?: CaptionShape): boolean =>
  a === b ||
  (!!a &&
    !!b &&
    a.text === b.text &&
    a.position === b.position &&
    a.fontSize === b.fontSize &&
    a.fontFamily === b.fontFamily &&
    a.fontWeight === b.fontWeight);

const minFontSize = 1;

/** East Asian wide ranges and the main emoji blocks, by code point. */
const isWide = (c: number) =>
  (c >= 0x1100 && c <= 0x115f) ||
  (c >= 0x2e80 && c <= 0xa4cf) ||
  (c >= 0xac00 && c <= 0xd7a3) ||
  (c >= 0xf900 && c <= 0xfaff) ||
  (c >= 0xfe30 && c <= 0xfe4f) ||
  (c >= 0xff00 && c <= 0xff60) ||
  (c >= 0xffe0 && c <= 0xffe6) ||
  (c >= 0x1f300 && c <= 0x1faff) ||
  (c >= 0x20000 && c <= 0x3fffd);

// shortcut: assumes a wide glyph is 1 em and others 0.6 em, measure real text if users report misses.
export function estimateTextWidth(text: string, fontSize: number): number {
  let [chars, wide] = [0, 0];
  for (const char of text) {
    chars++;
    if (isWide(char.codePointAt(0)!)) wide++;
  }
  // One multiply keeps a 0.6 em sum exact; repeated adds drift past the fit.
  return ((chars - wide) * 0.6 + wide) * fontSize;
}

/**
 * Lowers `fontSize` until the text fits `width`, but not below 1 module.
 * `overflows` is true when the text is still too wide at that size.
 */
export function fitFontSize(
  text: string,
  fontSize: number,
  width: number,
): { fontSize: number; overflows: boolean } {
  const fit = width / estimateTextWidth(text, 1);
  if (fontSize <= fit) return { fontSize, overflows: false };
  const fitted = Math.max(fit, Math.min(fontSize, minFontSize));
  return { fontSize: fitted, overflows: fitted > fit };
}

/** The dev warning for `subject` when its fitted text still overflows `width`, else undefined. */
export function overflowWarning(
  subject: string,
  text: string,
  fitted: { fontSize: number; overflows: boolean },
  width: number,
  space: string,
): string | undefined {
  if (!fitted.overflows) return undefined;
  const wide = Math.round(estimateTextWidth(text, fitted.fontSize));
  return `The ${subject} was shrunk to fontSize ${fitted.fontSize}, the minimum, and is still about ${wide} modules wide, wider than ${space} (${width} modules); shorten it.`;
}

/** Adds a text band above or below the layout. Long text shrinks to fit the layout width. */
export function layoutCaption(
  { width, height, qr }: Layout,
  caption: CaptionShape,
): { layout: Layout; texts: Geometry['texts']; warnings: string[] } {
  const fitted = fitFontSize(caption.text, caption.fontSize ?? 2, width);
  const { fontSize } = fitted;
  const warning = overflowWarning(
    'caption',
    caption.text,
    fitted,
    width,
    'the code with its margin',
  );
  const band = fontSize * 1.75;
  const top = caption.position === 'top';
  return {
    layout: { width, height: height + band, qr: top ? { ...qr, y: qr.y + band } : qr },
    texts: [
      {
        text: caption.text,
        x: width / 2,
        y: (top ? 0 : height) + band / 2,
        fontSize,
        fontFamily: caption.fontFamily ?? 'system-ui, sans-serif',
        fontWeight: caption.fontWeight ?? 'normal',
        paint: 'caption',
      },
    ],
    warnings: warning ? [warning] : [],
  };
}
