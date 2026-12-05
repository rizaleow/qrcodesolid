import type { FinderPart, FinderStyle } from './types';
import { coord } from './types';

/** 7x7 ring as two subpaths; fill with `evenodd`. */
const squareOuter: FinderPart = (x, y) =>
  `M${coord(x)} ${coord(y)}h7v7h-7zM${coord(x + 1)} ${coord(y + 1)}h5v5h-5z`;
const squareInner: FinderPart = (x, y) => `M${coord(x + 2)} ${coord(y + 2)}h3v3h-3z`;

// shortcut: every named style draws as square, until Task 6 adds the other names.
const pick = (part: string | FinderPart | undefined, fallback: FinderPart) =>
  typeof part === 'function' ? part : fallback;

export function resolveFinder(style: FinderStyle): { outer: FinderPart; inner: FinderPart } {
  return { outer: pick(style.outer, squareOuter), inner: pick(style.inner, squareInner) };
}
