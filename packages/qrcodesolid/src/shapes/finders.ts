import type { FinderInnerName, FinderOuterName, FinderPart, FinderStyle } from './types';
import { coord } from './types';

const c = coord;

/** A rectangle path; `r` rounds its corners. */
export const rect = (x: number, y: number, w: number, h: number, r: number) =>
  r === 0
    ? `M${c(x)} ${c(y)}h${c(w)}v${c(h)}h-${c(w)}z`
    : `M${c(x + r)} ${c(y)}h${c(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${c(h - 2 * r)}a${r} ${r} 0 0 1 -${r} ${r}` +
      `h-${c(w - 2 * r)}a${r} ${r} 0 0 1 -${r} -${r}v-${c(h - 2 * r)}a${r} ${r} 0 0 1 ${r} -${r}z`;

const circle = (cx: number, cy: number, r: number) =>
  `M${c(cx - r)} ${c(cy)}a${r} ${r} 0 1 0 ${c(2 * r)} 0a${r} ${r} 0 1 0 -${c(2 * r)} 0z`;

/** Outer presets are two subpaths (contour + hole); the layer fills with `evenodd`. */
export const finderOuter: Record<FinderOuterName, FinderPart> = {
  square: (x, y) => rect(x, y, 7, 7, 0) + rect(x + 1, y + 1, 5, 5, 0),
  rounded: (x, y) => rect(x, y, 7, 7, 2) + rect(x + 1, y + 1, 5, 5, 1),
  circle: (x, y) => circle(x + 3.5, y + 3.5, 3.5) + circle(x + 3.5, y + 3.5, 2.5),
};

export const finderInner: Record<FinderInnerName, FinderPart> = {
  square: (x, y) => rect(x + 2, y + 2, 3, 3, 0),
  rounded: (x, y) => rect(x + 2, y + 2, 3, 3, 0.8),
  dot: (x, y) => circle(x + 3.5, y + 3.5, 1.6),
  diamond: (x, y) =>
    `M${c(x + 3.5)} ${c(y + 1.5)}L${c(x + 5.5)} ${c(y + 3.5)}L${c(x + 3.5)} ${c(y + 5.5)}L${c(x + 1.5)} ${c(y + 3.5)}z`,
};

export function resolveFinder(style: FinderStyle): { outer: FinderPart; inner: FinderPart } {
  const { outer = 'square', inner = 'square' } = style;
  return {
    outer: typeof outer === 'function' ? outer : finderOuter[outer],
    inner: typeof inner === 'function' ? inner : finderInner[inner],
  };
}
