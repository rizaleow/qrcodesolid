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

// shortcut: assumes an average glyph is 0.6 em wide, measure real text if users report misses.
export const estimateTextWidth = (text: string, fontSize: number) => text.length * fontSize * 0.6;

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

/** Adds a text band above or below the layout. Long text shrinks to fit the layout width. */
export function layoutCaption(
  { width, height, qr }: Layout,
  caption: CaptionShape,
): { layout: Layout; texts: Geometry['texts'] } {
  const { fontSize } = fitFontSize(caption.text, caption.fontSize ?? 2, width);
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
  };
}
