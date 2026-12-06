import type { Level } from './encode';
import type { ImageOptions } from './options';
import type { Paint } from './paint';

/** An image covers modules, so it defaults to the stronger 'Q' level. */
export function resolveLevel(level: Level | undefined, hasImage: boolean): Level {
  return level ?? (hasImage ? 'Q' : 'M');
}

/** The largest logo area per level, as a fraction of the code area without margin. */
export const maxLogoArea: Record<Level, number> = { L: 0.03, M: 0.06, Q: 0.1, H: 0.14 };

/** Shrinks the logo width fraction until its area fits `maxLogoArea[level]`. */
export function clampImageSize(size: number, aspect: number, level: Level): number {
  return Math.min(size, Math.sqrt(maxLogoArea[level] * aspect));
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

/** WCAG non-text contrast. Scanners need at least this to binarise reliably. */
const minContrast = 3;

/** Lists scan risks in the options. The caller logs them in dev builds. */
export function devWarnings(o: {
  fg: Paint;
  bg: Paint;
  margin: number;
  image?: ImageOptions;
  level: Level;
}): string[] {
  const warnings: string[] = [];
  const [fg, bg] = [parseColor(o.fg), parseColor(o.bg)];
  if (fg && bg) {
    const [hi, lo] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
    const ratio = (hi! + 0.05) / (lo! + 0.05);
    if (ratio < minContrast)
      warnings.push(
        `Low contrast ${ratio.toFixed(2)}:1 between fg and bg; aim for ${minContrast}:1.`,
      );
  }
  if (o.margin < 2)
    warnings.push(`A margin of ${o.margin} leaves too small a quiet zone; use at least 2.`);
  if (o.image) {
    const size = o.image.size ?? 0.2;
    const clamped = clampImageSize(size, o.image.aspect ?? 1, o.level);
    if (clamped < size)
      warnings.push(
        `The logo size ${size} is too large for level ${o.level}; it was clamped to ${clamped.toFixed(3)}.`,
      );
  }
  return warnings;
}
