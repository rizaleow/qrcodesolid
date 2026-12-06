import { Region, type Level, type QRMatrix } from './encode.ts';
import type { ImageOptions } from './options.ts';
import type { SceneImage } from './scene.ts';

/** Excavated matrix cells; `x1` and `y1` are exclusive. */
export interface LogoCells {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * The largest share of all modules (size squared) that the excavated box may cover, per level,
 * as `[versions 1-6, versions 7+]`. The box is the image plus padding, rounded outward.
 * About 75% of the smallest box share that jsQR and ZXing both decoded on versions 2-15,
 * with two values and the square and dots shapes. L is not recommended with a logo: its budget
 * fits a tiny logo at best, so most L logos are reduced or dropped.
 */
export const maxLogoArea: Record<Level, readonly [number, number]> = {
  L: [0.022, 0.022],
  M: [0.03, 0.07],
  Q: [0.072, 0.088],
  H: [0.116, 0.07],
};

/** A logo narrower than this many modules is dropped, not drawn over modules. */
const minLogoWidth = 2;

function place(n: number, image: ImageOptions, size: number) {
  const aspect = image.aspect ?? 1;
  const padding = image.excavate === false ? 0 : (image.padding ?? 1);
  const width = size * n;
  const height = width / aspect;
  const [x, y] = [(n - width) / 2, (n - height) / 2];
  const cells: LogoCells = {
    x0: Math.floor(x - padding),
    y0: Math.floor(y - padding),
    x1: Math.ceil(x + width + padding),
    y1: Math.ceil(y + height + padding),
  };
  return { x, y, width, height, cells };
}

/**
 * True when the box stays in budget and covers only data cells. From version 7 an alignment
 * pattern sits at the centre, so there the box may also cover alignment cells.
 */
function fits(m: QRMatrix, c: LogoCells, budget: number): boolean {
  if (c.x0 < 0 || c.y0 < 0 || c.x1 > m.size || c.y1 > m.size) return false;
  if ((c.x1 - c.x0) * (c.y1 - c.y0) > budget * m.size * m.size) return false;
  const allowed = (r: number) => r === Region.Data || (m.version >= 7 && r === Region.Alignment);
  for (let y = c.y0; y < c.y1; y++)
    for (let x = c.x0; x < c.x1; x++) if (!allowed(m.region[y * m.size + x]!)) return false;
  return true;
}

/**
 * The largest logo width fraction, up to `image.size`, whose box fits the level budget and
 * covers only data cells. Returns 0 when no logo fits.
 */
export function clampImageSize(matrix: QRMatrix, image: ImageOptions): number {
  const budget = maxLogoArea[matrix.level][matrix.version >= 7 ? 1 : 0];
  const ok = (size: number) => fits(matrix, place(matrix.size, image, size).cells, budget);
  const size = image.size ?? 0.2;
  if (ok(size)) return size;
  // The box only grows with size, so bisection finds the edge.
  let [lo, hi] = [0, size];
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (ok(mid)) lo = mid;
    else hi = mid;
  }
  return lo * matrix.size < minLogoWidth ? 0 : lo;
}

/**
 * Centres the logo on the code, in scene units with the code box at the origin, or returns
 * undefined when it cannot fit. `cells` is empty when `excavate` is false.
 */
export function logoBox(
  matrix: QRMatrix,
  margin: number,
  image: ImageOptions,
): (SceneImage & { cells: LogoCells }) | undefined {
  const size = clampImageSize(matrix, image);
  if (!size) return undefined;
  const { x, y, width, height, cells } = place(matrix.size, image, size);
  const box: SceneImage & { cells: LogoCells } = {
    href: image.src,
    x: x + margin,
    y: y + margin,
    width,
    height,
    radius: Math.min(0.5, image.radius ?? 0) * Math.min(width, height),
    opacity: image.opacity ?? 1,
    cells: image.excavate === false ? { x0: 0, y0: 0, x1: 0, y1: 0 } : cells,
  };
  if (image.crossOrigin !== undefined) box.crossOrigin = image.crossOrigin;
  return box;
}
