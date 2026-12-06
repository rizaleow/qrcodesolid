import type { QRMatrix } from '../core/encode.ts';
import type { Paint } from '../core/paint.ts';

export interface ModuleContext {
  /** Scene coords of the cell's top-left corner. */
  x: number;
  y: number;
  neighbors: { n: boolean; e: boolean; s: boolean; w: boolean };
  /** True inside an alignment pattern. Sparse shapes draw it solid so scanners can find it. */
  alignment?: boolean;
}

export interface LayerContext {
  readonly matrix: QRMatrix;
  /** False for finder cells, cells under the logo, and cells off the matrix. */
  readonly include: (x: number, y: number) => boolean;
  /** Add to matrix coords to get scene coords. */
  readonly offset: Readonly<{ x: number; y: number }>;
}

/**
 * A module shape draws one cell. A layer shape draws the whole layer: it reads matrix coords
 * and returns a path in scene coords (`x + offset.x`).
 */
export type Shape =
  | { kind: 'module'; draw: (m: ModuleContext) => string }
  | { kind: 'layer'; draw: (layer: LayerContext) => string };
export type ShapeInput = Shape | ((m: ModuleContext) => string);

export function defineModuleShape(draw: (m: ModuleContext) => string): Shape {
  return { kind: 'module', draw };
}

export function defineLayerShape(draw: (layer: LayerContext) => string): Shape {
  return { kind: 'layer', draw };
}

/** Path for one finder part. Origin is the top-left of the 7x7 pattern, in scene units. */
export type FinderPart = (x: number, y: number) => string;
export type FinderOuterName = 'square' | 'rounded' | 'circle';
export type FinderInnerName = 'square' | 'rounded' | 'dot' | 'diamond';

export interface FinderStyle {
  outer?: FinderOuterName | FinderPart;
  inner?: FinderInnerName | FinderPart;
  color?: Paint;
  innerColor?: Paint;
}

/** Formats a path coordinate without float noise: 3 decimals, trailing zeros trimmed. */
export const coord = (v: number) => String(Math.round(v * 1000) / 1000 + 0);
