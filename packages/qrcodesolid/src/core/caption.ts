import type { CaptionOptions } from './options';
import type { Geometry, Layout } from './scene';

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

/** Adds a text band of `fontSize * 1.75` modules above or below the layout. */
export function layoutCaption(
  { width, height, qr }: Layout,
  caption: CaptionShape,
): { layout: Layout; texts: Geometry['texts'] } {
  const fontSize = caption.fontSize ?? 2;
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
