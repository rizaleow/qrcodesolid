import type { Level } from './encode';

/** An image covers modules, so it defaults to the stronger 'Q' level. */
export function resolveLevel(level: Level | undefined, hasImage: boolean): Level {
  return level ?? (hasImage ? 'Q' : 'M');
}
