import type { Paint } from './paint.ts';

/**
 * The production stand-in for `parseColor`. Only the dev warnings read colours, so
 * production bundles skip the parser and its named-colour table.
 */
export const parseColor = (_paint: Paint): number[] | null => null;
