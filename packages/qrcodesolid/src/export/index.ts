import { toGeometry, toMatrix } from '../core/stages.ts';
import { defaults, toPaints, type QRCodeOptions } from '../core/options.ts';
import { outputSize } from '../core/output.ts';
import { paintScene, type Scene } from '../core/scene.ts';
import { drawScene } from '../render/canvas.ts';
import { colorResolver, resolveSceneColors } from '../render/color.ts';
import { blobToDataURL, fetchImage, loadImage, type ImageLimits } from '../render/image.ts';
import { sceneToSVGString } from '../render/svg-string.ts';

type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;
type ExportOptions = QRCodeOptions & {
  /** Milliseconds before the logo load gives up, in the DOM and in a fetch. Default 10000. */
  imageTimeout?: number;
  /**
   * Largest logo in bytes. Default 2 MB. Applies only to a fetch (a worker raster or an
   * embedded SVG logo): in the DOM, the browser loads the image itself.
   */
  imageMaxBytes?: number;
  /**
   * Resolves `var()` and `currentColor` against this element, as `QRCodeCanvas` does.
   * A detached element is ignored.
   * Without it they take their `var()` fallback, or black.
   */
  element?: Element;
};
type RasterOptions = ExportOptions & {
  /** Pixels per CSS pixel of `size`. Default 1. */
  scale?: number;
};

const limitsOf = (o: ExportOptions): ImageLimits => ({
  timeout: o.imageTimeout,
  maxBytes: o.imageMaxBytes,
});

/** The scene `createQRCode` derives, computed once without Solid. */
export function toScene(options: QRCodeOptions): Scene {
  return paintScene(toGeometry(toMatrix(options), options), toPaints(options));
}

/**
 * A standalone SVG document. Ids start with `options.id`, else `qr`.
 * `resolveColors` replaces var() and currentColor, for files that have no page CSS.
 * `element` then resolves them against a mounted element; a detached one is ignored.
 */
export function toSVGString(
  options: QRCodeOptions & { resolveColors?: boolean; element?: Element },
): string {
  const scene = toScene(options);
  return serialise(
    options.resolveColors ? resolveSceneColors(scene, options.element) : scene,
    options,
  );
}

const serialise = (scene: Scene, options: QRCodeOptions) =>
  sceneToSVGString(scene, {
    size: options.size ?? defaults.size,
    idPrefix: options.id ?? 'qr',
    title: options.title,
  });

/** Inlines the logo as a data URL: a standalone SVG cannot load blob, relative or nested URLs. */
async function embedImage(scene: Scene, options: ExportOptions): Promise<Scene> {
  const { image } = options;
  if (!scene.image || !image || image.src.startsWith('data:')) return scene;
  try {
    const href = await blobToDataURL(await fetchImage(image, limitsOf(options)));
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
  const image =
    scene.image && options.image ? await loadImage(options.image, limitsOf(options)) : undefined;
  const width = Math.round((options.size ?? defaults.size) * (options.scale ?? 1));
  const height = Math.round(outputSize(scene, width).height);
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
    resolveColor: colorResolver(options.element),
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
  return serialise(
    resolveSceneColors(await embedImage(toScene(options), options), options.element),
    options,
  );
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
