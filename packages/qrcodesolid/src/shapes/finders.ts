import type { FinderInnerName, FinderOuterName, FinderPart, FinderStyle } from './types.ts';
import { coord } from './types.ts';

export const rect = (x: number, y: number, w: number, h: number, radius: number) => {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  if (r === 0) return `M${coord(x)} ${coord(y)}h${coord(w)}v${coord(h)}h-${coord(w)}z`;
  const [rc, sw, sh] = [coord(r), coord(w - 2 * r), coord(h - 2 * r)];
  const arc = (dx: string, dy: string) => `a${rc} ${rc} 0 0 1 ${dx} ${dy}`;
  return (
    `M${coord(x + r)} ${coord(y)}h${sw}${arc(rc, rc)}v${sh}${arc(`-${rc}`, rc)}` +
    `h-${sw}${arc(`-${rc}`, `-${rc}`)}v-${sh}${arc(rc, `-${rc}`)}z`
  );
};

const circle = (cx: number, cy: number, r: number) =>
  `M${coord(cx - r)} ${coord(cy)}a${r} ${r} 0 1 0 ${coord(2 * r)} 0a${r} ${r} 0 1 0 -${coord(2 * r)} 0z`;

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
    `M${coord(x + 3.5)} ${coord(y + 1.5)}L${coord(x + 5.5)} ${coord(y + 3.5)}L${coord(x + 3.5)} ${coord(y + 5.5)}L${coord(x + 1.5)} ${coord(y + 3.5)}z`,
};

export type FinderParts = { outer: FinderPart; inner: FinderPart };

export function getFinder(style: FinderStyle): FinderParts {
  const { outer = 'square', inner = 'square' } = style;
  return {
    outer: typeof outer === 'function' ? outer : finderOuter[outer],
    inner: typeof inner === 'function' ? inner : finderInner[inner],
  };
}
