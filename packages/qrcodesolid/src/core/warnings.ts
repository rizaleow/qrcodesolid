import type { QRMatrix } from './encode.ts';
import { clampImageSize } from './logo.ts';
import type { ImageOptions } from './options.ts';
import { parseColor } from '#color-parse';
import type { Paint } from './paint.ts';

/** WCAG 2 relative luminance. */
function luminance(rgb: number[]): number {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** WCAG non-text contrast; a rough scan-safety floor. */
const minContrast = 3;

/** Lists scan risks in the options. The caller logs them in dev builds. */
export function devWarnings(o: {
  fg: Paint;
  bg: Paint;
  margin: number;
  image?: ImageOptions;
  matrix: QRMatrix;
}): string[] {
  const warnings: string[] = [];
  const [fg, bg] = [parseColor(o.fg), parseColor(o.bg)];
  if (fg && bg) {
    const [fgLight, bgLight] = [luminance(fg), luminance(bg)];
    const [hi, lo] = [Math.max(fgLight, bgLight), Math.min(fgLight, bgLight)];
    const ratio = (hi + 0.05) / (lo + 0.05);
    if (ratio < minContrast)
      warnings.push(
        `Low contrast ${ratio.toFixed(2)}:1 between fg and bg; aim for ${minContrast}:1.`,
      );
    else if (fgLight > bgLight)
      warnings.push('fg is lighter than bg: light-on-dark codes are not read by every scanner.');
  }
  if (o.margin < 2)
    warnings.push(`A margin of ${o.margin} leaves too small a quiet zone; use at least 2.`);
  if (o.image) {
    const size = o.image.size ?? 0.2;
    const clamped = clampImageSize(o.matrix, o.image);
    const at = `at level ${o.matrix.level}, version ${o.matrix.version}`;
    if (!clamped)
      warnings.push(`The logo does not fit ${at}; it was dropped to keep the code scannable.`);
    else if (clamped < size)
      warnings.push(
        `The logo was reduced to ${clamped.toFixed(3)} to keep the code scannable ${at}.`,
      );
  }
  return warnings;
}
