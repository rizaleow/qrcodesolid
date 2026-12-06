import { encode } from '../core/encode.ts';
import { applyEncodingDefaults } from '../core/stages.ts';
import {
  defaults,
  toGeometryDesign,
  toPaints,
  type ImageOptions,
  type QRCodeOptions,
} from '../core/options.ts';
import { buildGeometry, paintScene, type Scene } from '../core/scene.ts';
import { drawScene } from '../render/canvas.ts';
import { resolveColor, resolveSceneColors } from '../render/color.ts';
import { sceneToSVGString } from '../render/svg-string.ts';

type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;
/** Limits on the logo load. */
type ExportOptions = QRCodeOptions & {
  /** Milliseconds before the logo load gives up, in the DOM and in a fetch. Default 10000. */
  imageTimeout?: number;
  /**
   * Largest logo in bytes. Default 2 MB. Applies only to a fetch (a worker raster or an
   * embedded SVG logo): in the DOM, the browser loads the image itself.
   */
  imageMaxBytes?: number;
};
type RasterOptions = ExportOptions & {
  /** Pixels per CSS pixel of `size`. Default 1. */
  scale?: number;
};

const imageTimeoutDefault = 10_000;
const imageMaxBytesDefault = 2 * 1024 * 1024;

/** The scene `createQRCode` derives, computed once without Solid. */
export function toScene(options: QRCodeOptions): Scene {
  const matrix = encode(options.value, applyEncodingDefaults(options, !!options.image));
  return paintScene(buildGeometry(matrix, toGeometryDesign(options)), toPaints(options));
}

/**
 * A standalone SVG document. Ids start with `options.id`, else `qr`.
 * `resolveColors` replaces var() and currentColor, for files that have no page CSS.
 */
export function toSVGString(options: QRCodeOptions & { resolveColors?: boolean }): string {
  const scene = toScene(options);
  return serialise(options.resolveColors ? resolveSceneColors(scene) : scene, options);
}

const serialise = (scene: Scene, options: QRCodeOptions) =>
  sceneToSVGString(scene, {
    size: options.size ?? defaults.size,
    idPrefix: options.id ?? 'qr',
    title: options.title,
  });

/**
 * Fetches the image with the CORS mode an `<img crossorigin>` would use.
 * Rejects when it takes longer than `imageTimeout` or is larger than `imageMaxBytes`.
 */
async function fetchImage(image: ImageOptions, limits: ExportOptions): Promise<Blob> {
  const { imageTimeout = imageTimeoutDefault, imageMaxBytes = imageMaxBytesDefault } = limits;
  const credentials = image.crossOrigin === 'use-credentials' ? 'include' : 'same-origin';
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new Error(`Timed out after ${imageTimeout} ms`)),
    imageTimeout,
  );
  const tooLarge = (bytes: number) =>
    new Error(`Image is ${bytes} bytes, over the ${imageMaxBytes} byte limit`);
  try {
    const response = await fetch(image.src, {
      mode: 'cors',
      credentials,
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const length = Number(response.headers.get('content-length'));
    if (length > imageMaxBytes) {
      controller.abort();
      throw tooLarge(length);
    }
    const blob = await readBody(response, imageMaxBytes, (bytes) => {
      controller.abort();
      return tooLarge(bytes);
    });
    if (!blob.type.startsWith('image/')) throw new Error(`Not an image: ${blob.type || 'no type'}`);
    return blob;
  } finally {
    clearTimeout(timer);
  }
}

/** Reads the body, and stops once it passes `maxBytes`, so a huge logo is never held whole. */
async function readBody(
  response: Response,
  maxBytes: number,
  tooLarge: (bytes: number) => Error,
): Promise<Blob> {
  if (!response.body) {
    const blob = await response.blob();
    if (blob.size > maxBytes) throw tooLarge(blob.size);
    return blob;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let bytes = 0;
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    bytes += chunk.value.byteLength;
    if (bytes > maxBytes) {
      void reader.cancel();
      throw tooLarge(bytes);
    }
    chunks.push(chunk.value);
  }
  return new Blob(chunks, { type: response.headers.get('content-type') ?? '' });
}

/** Loads the image, or returns undefined when it fails: the code draws without it. */
async function loadImage(
  image: ImageOptions,
  limits: ExportOptions,
): Promise<CanvasImageSource | undefined> {
  try {
    // A DOM image keeps the component's CORS rules: no crossOrigin taints, it does not fail.
    if (typeof Image !== 'undefined') {
      const img = new Image();
      if (image.crossOrigin !== undefined) img.crossOrigin = image.crossOrigin;
      img.src = image.src;
      const { imageTimeout = imageTimeoutDefault } = limits;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          img.src = '';
          reject(new Error(`Timed out after ${imageTimeout} ms`));
        }, imageTimeout);
      });
      try {
        await Promise.race([img.decode(), timeout]);
      } finally {
        clearTimeout(timer);
      }
      return img;
    }
    return await createImageBitmap(await fetchImage(image, limits));
  } catch (err) {
    console.warn(`[qrcodesolid] Failed to load image: ${image.src}`, err);
    return undefined;
  }
}

async function blobToDataURL(blob: Blob): Promise<string> {
  if (typeof FileReader !== 'undefined')
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  // Chunks keep String.fromCharCode under the engine's argument limit.
  for (let i = 0; i < bytes.length; i += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${blob.type || 'application/octet-stream'};base64,${btoa(binary)}`;
}

/** Inlines the logo as a data URL: a standalone SVG cannot load blob, relative or nested URLs. */
async function embedImage(scene: Scene, options: ExportOptions): Promise<Scene> {
  const { image } = options;
  if (!scene.image || !image || image.src.startsWith('data:')) return scene;
  try {
    const href = await blobToDataURL(await fetchImage(image, options));
    return { ...scene, image: { ...scene.image, href } };
  } catch (err) {
    console.warn(
      `[qrcodesolid] Failed to embed image: ${image.src}. The SVG keeps the external URL.`,
      err,
    );
    return scene;
  }
}

function makeCanvas(width: number, height: number): AnyCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  return Object.assign(document.createElement('canvas'), { width, height });
}

/** Draws the code onto `canvas`, or onto a new canvas, preferring OffscreenCanvas. */
export async function toCanvas(options: RasterOptions, canvas?: AnyCanvas): Promise<AnyCanvas> {
  const scene = toScene(options);
  const image = scene.image && options.image ? await loadImage(options.image, options) : undefined;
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

/** A standalone SVG file: colours resolved and the logo embedded. */
async function toSVGFile(options: ExportOptions): Promise<string> {
  return serialise(resolveSceneColors(await embedImage(toScene(options), options)), options);
}

/**
 * A data URL of the code as PNG or SVG. SVG colours are resolved: a data URL has no page CSS.
 * The SVG embeds the logo as a data URL, or keeps its URL when the fetch fails.
 */
export async function toDataURL(
  options: RasterOptions,
  type: 'image/png' | 'image/svg+xml' = 'image/png',
): Promise<string> {
  if (type === 'image/svg+xml')
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(await toSVGFile(options))}`;
  return blobToDataURL(await toPNGBlob(options));
}

/** Saves the code as a file. A `.svg` filename saves SVG with the logo embedded, any other saves PNG. */
export async function download(options: RasterOptions, filename = 'qrcode.png'): Promise<void> {
  const blob = filename.toLowerCase().endsWith('.svg')
    ? new Blob([await toSVGFile(options)], { type: 'image/svg+xml' })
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

export async function copyToClipboard(options: RasterOptions): Promise<void> {
  // Safari needs the promise, not the blob, to keep the user gesture.
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': toPNGBlob(options) })]);
}
