import { Resvg } from '@resvg/resvg-js';
import jsQR from 'jsqr';

/**
 * Rasterises an SVG string and decodes the QR code in it, or returns null.
 * The width snaps to whole pixels per scene unit: jsQR misreads fractional module sizes.
 */
export function decodeSVG(svg: string, width = 400): string | null {
  const units = Number(/viewBox="0 0 ([\d.]+)/.exec(svg)?.[1] ?? width);
  const snapped = Math.max(1, Math.round(width / units)) * units;
  const fitTo = { mode: 'width', value: Math.round(snapped) } as const;
  const image = new Resvg(svg, { fitTo, background: '#fff' }).render();
  const { pixels } = image;
  const rgba = new Uint8ClampedArray(pixels.buffer, pixels.byteOffset, pixels.byteLength);
  return jsQR(rgba, image.width, image.height)?.data ?? null;
}
