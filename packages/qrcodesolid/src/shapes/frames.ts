import { fitFontSize, overflowWarning } from '../core/caption.ts';
import type { Paint } from '../core/paint.ts';
import type { FramePlugin, Geometry, Layout } from '../core/scene.ts';
import { rect } from './finders.ts';

const fontFamily = 'system-ui, sans-serif';

/** Moves the code by `pad` and grows the layout by `pad` on every side. */
const grow = ({ width, height, qr }: Layout, pad: number): Layout => ({
  width: width + 2 * pad,
  height: height + 2 * pad,
  qr: { ...qr, x: qr.x + pad, y: qr.y + pad },
});

/** A ring of `width` modules around the code. Default colour is fg. */
export function border(o: { width?: number; radius?: number; color?: Paint } = {}): FramePlugin {
  const { width: w = 1, radius = 0, color = 'fg' } = o;
  return (inner) => {
    const layout = grow(inner, w);
    const d =
      rect(0, 0, layout.width, layout.height, radius) +
      rect(w, w, inner.width, inner.height, Math.max(radius - w, 0));
    return {
      layout,
      paths: [{ id: 'frame-border', d, fillRule: 'evenodd', paint: color }],
      texts: [],
    };
  };
}

/** A rounded panel `padding` modules wider than the code on every side. */
export function card(o: { padding?: number; radius?: number; color?: Paint } = {}): FramePlugin {
  const { padding = 2, radius = 2, color = '#fff' } = o;
  return (inner) => {
    const layout = grow(inner, padding);
    const d = rect(0, 0, layout.width, layout.height, radius);
    return { layout, paths: [{ id: 'frame-card', d, paint: color }], texts: [] };
  };
}

/**
 * A band with a label above or below the code, outside its quiet zone.
 * Long text shrinks to fit the width, down to 1 module, and the band shrinks with it.
 */
export function banner(o: {
  text: string;
  position?: 'top' | 'bottom';
  color?: Paint;
  textColor?: Paint;
  fontSize?: number;
}): FramePlugin {
  const { text, position = 'bottom', color = '#000', textColor = '#fff' } = o;
  return ({ width, height, qr }) => {
    const fitted = fitFontSize(text, o.fontSize ?? 2, width);
    const { fontSize } = fitted;
    const warning = overflowWarning('banner text', text, fitted, width, 'the banner');
    const band = fontSize * 2;
    const top = position === 'top';
    const y = top ? 0 : height;
    const label: Geometry['texts'][number] = {
      text,
      x: width / 2,
      y: y + band / 2,
      fontSize,
      fontFamily,
      fontWeight: 'bold',
      paint: textColor,
    };
    return {
      layout: { width, height: height + band, qr: top ? { ...qr, y: qr.y + band } : qr },
      paths: [{ id: 'frame-banner', d: rect(0, y, width, band, 0), paint: color }],
      texts: [label],
      warnings: warning ? [warning] : [],
    };
  };
}
