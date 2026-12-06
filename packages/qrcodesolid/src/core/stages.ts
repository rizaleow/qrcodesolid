import type { EncodeOptions, Level } from './encode.ts';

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
