import { encode } from '../core/encode';
import { resolveEncoding } from '../core/guard';
import {
  defaults,
  toGeometryDesign,
  toPaints,
  type ImageOptions,
  type QRCodeOptions,
} from '../core/options';
import { buildGeometry, paintScene, type Scene } from '../core/scene';
import { drawScene } from '../render/canvas';
import { resolveColor, resolveSceneColors } from '../render/color';
import { sceneToSVGString } from '../render/svg-string';

type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;
type RasterOptions = QRCodeOptions & {
  /** Pixels per CSS pixel of `size`. Default 1. */
  scale?: number;
};

/** The scene `createQRCode` derives, computed once without Solid. */
export function toScene(options: QRCodeOptions): Scene {
  const matrix = encode(options.value, resolveEncoding(options, !!options.image));
  return paintScene(buildGeometry(matrix, toGeometryDesign(options)), toPaints(options));
}

/**
 * A standalone SVG document. Ids start with `options.id`, else `qr`.
 * `resolveColors` replaces var() and currentColor, for files that have no page CSS.
 */
export function toSVGString(options: QRCodeOptions & { resolveColors?: boolean }): string {
  const scene = toScene(options);
  return sceneToSVGString(options.resolveColors ? resolveSceneColors(scene) : scene, {
    size: options.size ?? defaults.size,
    idPrefix: options.id ?? 'qr',
    title: options.title,
  });
}

/** Loads the image, or returns undefined when it fails: the code draws without it. */
async function loadImage(image: ImageOptions): Promise<CanvasImageSource | undefined> {
  try {
    // A DOM image keeps the component's CORS rules: no crossOrigin taints, it does not fail.
    if (typeof Image !== 'undefined') {
      const img = new Image();
      if (image.crossOrigin !== undefined) img.crossOrigin = image.crossOrigin;
      img.src = image.src;
      await img.decode();
      return img;
    }
    const credentials = image.crossOrigin === 'use-credentials' ? 'include' : 'same-origin';
    const response = await fetch(image.src, { mode: 'cors', credentials });
    if (!response.ok) return undefined;
    return await createImageBitmap(await response.blob());
  } catch {
    return undefined;
  }
}

function makeCanvas(width: number, height: number): AnyCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  return Object.assign(document.createElement('canvas'), { width, height });
}

/** Draws the code onto `canvas`, or onto a new canvas, preferring OffscreenCanvas. */
export async function toCanvas(options: RasterOptions, canvas?: AnyCanvas): Promise<AnyCanvas> {
  const scene = toScene(options);
  const image = scene.image && options.image ? await loadImage(options.image) : undefined;
  const size = options.size ?? defaults.size;
  const width = Math.round(size * (options.scale ?? 1));
  const height = Math.round((width * scene.height) / scene.width);
  const target = canvas ?? makeCanvas(width, height);
  Object.assign(target, { width, height });
  const ctx = target.getContext('2d') as
    | CanvasRenderingContext2D
    | OffscreenCanvasRenderingContext2D
    | null;
  if (!ctx) throw new Error('[qrcodesolid] No 2D canvas context.');
  drawScene(ctx, scene, {
    scale: width / scene.width,
    image,
    resolveColor: (c) => resolveColor(c),
  });
  return target;
}

/** A PNG of the code. Rejects with a SecurityError when a cross-origin image taints it. */
export async function toPNGBlob(options: RasterOptions): Promise<Blob> {
  const canvas = await toCanvas(options);
  if (!('toBlob' in canvas)) return canvas.convertToBlob({ type: 'image/png' });
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('[qrcodesolid] PNG encoding failed.'))),
      'image/png',
    ),
  );
}

function toSVGBlob(options: QRCodeOptions): Blob {
  return new Blob([toSVGString({ ...options, resolveColors: true })], { type: 'image/svg+xml' });
}

/** A data URL of the code as PNG or SVG. SVG colours are resolved: a data URL has no page CSS. */
export async function toDataURL(
  options: QRCodeOptions,
  type: 'image/png' | 'image/svg+xml' = 'image/png',
): Promise<string> {
  if (type === 'image/svg+xml')
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(toSVGString({ ...options, resolveColors: true }))}`;
  const blob = await toPNGBlob(options);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

/** Saves the code as a file. A `.svg` filename saves SVG, any other saves PNG. */
export async function download(options: QRCodeOptions, filename = 'qrcode.png'): Promise<void> {
  const blob = filename.toLowerCase().endsWith('.svg')
    ? toSVGBlob(options)
    : await toPNGBlob(options);
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.style.display = 'none';
  document.body.append(a);
  a.click();
  a.remove();
  // Revoke after the click task: some browsers start the download asynchronously.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Copies the code to the clipboard as PNG. */
export async function copyToClipboard(options: QRCodeOptions): Promise<void> {
  // Safari needs the promise, not the blob, to keep the user gesture.
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': toPNGBlob(options) })]);
}
