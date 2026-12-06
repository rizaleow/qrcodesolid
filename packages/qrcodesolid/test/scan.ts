import { Resvg } from '@resvg/resvg-js';
import jsQR from 'jsqr';
import { readBarcodes } from 'zxing-wasm/reader';

/**
 * Rasterises an SVG string and decodes the QR code in it, or returns null.
 * The width snaps to whole pixels per scene unit: jsQR misreads fractional module sizes.
 */
function raster(svg: string, width: number) {
  const units = Number(/viewBox="0 0 ([\d.]+)/.exec(svg)?.[1] ?? width);
  const snapped = Math.max(1, Math.round(width / units)) * units;
  const fitTo = { mode: 'width', value: Math.round(snapped) } as const;
  const image = new Resvg(svg, { fitTo, background: '#fff' }).render();
  const { pixels } = image;
  const data = new Uint8ClampedArray(pixels.buffer, pixels.byteOffset, pixels.byteLength);
  return { data, width: image.width, height: image.height };
}

export function decodeSVG(svg: string, width = 400): string | null {
  const { data, width: w, height } = raster(svg, width);
  return jsQR(data, w, height)?.data ?? null;
}

/** Same as `decodeSVG`, with ZXing-C++ (the reader behind many phone scanners). */
export async function decodeSVGZxing(svg: string, width = 400): Promise<string | null> {
  const results = await readBarcodes(raster(svg, width) as ImageData, {
    formats: ['QRCode'],
    maxNumberOfSymbols: 1,
  });
  return results[0]?.text ?? null;
}
