import { encode, type EncodeOptions, type Level, type QRMatrix } from './encode.ts';
import { toGeometryDesign, type QRCodeOptions } from './options.ts';
import { buildGeometry, type Geometry } from './scene.ts';
import type { CaptionShape } from './caption.ts';
import type { FinderStyle } from '../shapes/types.ts';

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

/** The matrix stage. `hasImage` is a parameter so a new image src does not re-encode. */
export const toMatrix = (options: QRCodeOptions, hasImage = !!options.image): QRMatrix =>
  encode(options.value, applyEncodingDefaults(options, hasImage));

/**
 * The geometry stage. Pass `finder` and `caption` to keep it from reading the options
 * that also hold colours.
 */
export const toGeometry = (
  matrix: QRMatrix,
  options: QRCodeOptions,
  finder?: FinderStyle,
  caption?: CaptionShape,
): Geometry => buildGeometry(matrix, toGeometryDesign(options, finder, caption));
