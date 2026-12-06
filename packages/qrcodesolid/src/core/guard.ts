import { fitFontSize, estimateTextWidth, type CaptionShape } from './caption.ts';
import type { EncodeOptions, Level, QRMatrix } from './encode.ts';
import { clampImageSize } from './logo.ts';
import type { ImageOptions } from './options.ts';
import type { Paint } from './paint.ts';

/** An image covers modules, so it defaults to the stronger 'Q' level. */
export function applyLevelDefault(level: Level | undefined, hasImage: boolean): Level {
  return level ?? (hasImage ? 'Q' : 'M');
}

/**
 * The encode options for a code, with scan-safety defaults applied.
 * With an image, `level` defaults to Q and `minVersion` to 2, capped by `maxVersion`.
 */
export function applyEncodingDefaults(
  options: { level?: Level; encoding?: Omit<EncodeOptions, 'level'> },
  hasImage: boolean,
): EncodeOptions {
  // A user maxVersion of 1 wins: the logo is dropped rather than the encode failing.
  const lift = Math.min(2, options.encoding?.maxVersion ?? 40);
  const minVersion = options.encoding?.minVersion ?? (hasImage ? lift : undefined);
  return { ...options.encoding, minVersion, level: applyLevelDefault(options.level, hasImage) };
}

/** Parses #rgb, #rrggbb and rgb() to 0-255 channels, or returns null. */
function parseColor(paint: Paint): number[] | null {
  if (typeof paint !== 'string') return null;
  const s = paint.trim().toLowerCase();
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/.exec(s)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  }
  const rgb = /^rgb\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*\)$/.exec(s);
  return rgb ? rgb.slice(1).map(Number) : null;
}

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
  caption?: CaptionShape;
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
  if (o.caption) {
    const width = o.matrix.size + 2 * o.margin;
    const { text, fontSize = 2 } = o.caption;
    const fitted = fitFontSize(text, fontSize, width);
    if (fitted.overflows)
      warnings.push(
        `The caption was shrunk to fontSize ${fitted.fontSize}, the minimum, and is still about ${Math.round(estimateTextWidth(text, fitted.fontSize))} modules wide, wider than the code with its margin (${width} modules); shorten it.`,
      );
  }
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
