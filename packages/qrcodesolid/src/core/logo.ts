import type { Level } from './encode';
import { clampImageSize } from './guard';
import type { ImageOptions } from './options';
import type { SceneImage } from './scene';

/** Excavated matrix cells; `x1` and `y1` are exclusive. */
export interface LogoCells {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Centres the logo on the code, in scene units with the code box at the origin.
 * `cells` covers the image plus padding, rounded outward to whole modules like qrcode.react.
 */
export function logoBox(
  matrixSize: number,
  margin: number,
  image: ImageOptions,
  level: Level,
): SceneImage & { cells: LogoCells } {
  const aspect = image.aspect ?? 1;
  const width = clampImageSize(image.size ?? 0.2, aspect, level) * matrixSize;
  const height = width / aspect;
  const [x, y] = [(matrixSize - width) / 2, (matrixSize - height) / 2];
  const padding = image.padding ?? 1;
  const cells =
    image.excavate === false
      ? { x0: 0, y0: 0, x1: 0, y1: 0 }
      : {
          x0: Math.floor(x - padding),
          y0: Math.floor(y - padding),
          x1: Math.ceil(x + width + padding),
          y1: Math.ceil(y + height + padding),
        };
  const box: SceneImage & { cells: LogoCells } = {
    href: image.src,
    x: x + margin,
    y: y + margin,
    width,
    height,
    radius: Math.min(0.5, image.radius ?? 0) * Math.min(width, height),
    opacity: image.opacity ?? 1,
    cells,
  };
  if (image.crossOrigin !== undefined) box.crossOrigin = image.crossOrigin;
  return box;
}
