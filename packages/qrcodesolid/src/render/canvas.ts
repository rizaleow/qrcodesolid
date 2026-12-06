import type { PlacedPaint } from '../core/paint.ts';
import type { Scene, SceneImage } from '../core/scene.ts';

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export interface DrawOptions {
  /** Pixels per scene unit. */
  scale: number;
  image?: CanvasImageSource;
  resolveColor: (color: string) => string;
}

function fillStyle(ctx: Context, paint: PlacedPaint, resolve: (c: string) => string) {
  if (typeof paint === 'string') return resolve(paint);
  const gradient =
    paint.type === 'linear'
      ? ctx.createLinearGradient(paint.x1, paint.y1, paint.x2, paint.y2)
      : ctx.createRadialGradient(paint.cx, paint.cy, 0, paint.cx, paint.cy, paint.r);
  for (const [offset, color] of paint.stops) gradient.addColorStop(offset, resolve(color));
  return gradient;
}

function sourceSize(source: CanvasImageSource): [number, number] {
  const s = source as {
    naturalWidth?: number;
    naturalHeight?: number;
    videoWidth?: number;
    videoHeight?: number;
    displayWidth?: number;
    displayHeight?: number;
    width?: unknown;
    height?: unknown;
  };
  const width = s.naturalWidth || s.videoWidth || s.displayWidth || s.width;
  const height = s.naturalHeight || s.videoHeight || s.displayHeight || s.height;
  return typeof width === 'number' && typeof height === 'number' ? [width, height] : [0, 0];
}

/** Draws the image centred in its box at its own aspect ratio, like `xMidYMid meet`. */
function drawImage(ctx: Context, source: CanvasImageSource, box: SceneImage) {
  const [w, h] = sourceSize(source);
  const k = w && h ? Math.min(box.width / w, box.height / h) : 0;
  const [dw, dh] = k ? [w * k, h * k] : [box.width, box.height];
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(box.x, box.y, box.width, box.height, box.radius);
  ctx.clip();
  ctx.globalAlpha = box.opacity;
  ctx.drawImage(source, box.x + (box.width - dw) / 2, box.y + (box.height - dh) / 2, dw, dh);
  ctx.restore();
}

/** Paints a scene onto a 2D context. The caller sizes and clears the canvas. */
export function drawScene(ctx: Context, scene: Scene, options: DrawOptions): void {
  ctx.setTransform(options.scale, 0, 0, options.scale, 0, 0);
  for (const layer of scene.layers) {
    ctx.fillStyle = fillStyle(ctx, layer.fill, options.resolveColor);
    ctx.fill(new Path2D(layer.d), layer.fillRule ?? 'nonzero');
  }
  if (scene.image && options.image) drawImage(ctx, options.image, scene.image);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const text of scene.texts) {
    ctx.font = `${text.fontWeight} ${text.fontSize}px ${text.fontFamily}`;
    ctx.fillStyle = fillStyle(ctx, text.fill, options.resolveColor);
    ctx.fillText(text.text, text.x, text.y);
  }
}
