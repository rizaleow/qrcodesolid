import { colorNames } from './color-names.ts';
import type { Paint } from './paint.ts';

const alphaPart = String.raw`(?:\s*[,/]\s*([\d.]+)(%)?)?\s*\)$`;
const rgbPattern = new RegExp(String.raw`^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)` + alphaPart);
const hslPattern = new RegExp(
  String.raw`^hsla?\(\s*(-?[\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%` + alphaPart,
);

const isOpaque = (alpha?: string, percent?: string) =>
  alpha === undefined || Number(alpha) >= (percent ? 100 : 1);

/** HSL with hue in degrees and saturation and lightness in 0-1, to 0-255 channels. */
function hslToRgb(hue: number, saturation: number, lightness: number): number[] {
  const a = saturation * Math.min(lightness, 1 - lightness);
  return [0, 8, 4].map((n) => {
    const k = (n + hue / 30) % 12;
    return Math.round(255 * (lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  });
}

/**
 * Parses #rgb, #rrggbb, rgb(), hsl() and CSS named colours to 0-255 channels.
 * Returns null for anything else, and for a colour that is not opaque.
 * `warnings.ts` imports it as `#color-parse`: the `development` condition resolves here, and any
 * other build gets `color-parse-empty.ts`, so production bundles skip the named-colour table.
 */
export function parseColor(paint: Paint): number[] | null {
  if (typeof paint !== 'string') return null;
  const s = paint.trim().toLowerCase();
  const named = colorNames.get(s);
  if (named) return parseColor(named);
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/.exec(s)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  }
  const rgb = rgbPattern.exec(s);
  if (rgb) return isOpaque(rgb[4], rgb[5]) ? rgb.slice(1, 4).map(Number) : null;
  const hsl = hslPattern.exec(s);
  if (!hsl || !isOpaque(hsl[4], hsl[5])) return null;
  const hue = ((Number(hsl[1]) % 360) + 360) % 360;
  const clamp = (v: string) => Math.min(1, Math.max(0, Number(v) / 100));
  return hslToRgb(hue, clamp(hsl[2]!), clamp(hsl[3]!));
}
