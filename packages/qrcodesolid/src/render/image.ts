import type { ImageOptions } from '../core/options.ts';

export interface ImageLimits {
  /** Milliseconds before the load gives up, in the DOM and in a fetch. Default 10000. */
  timeout?: number;
  /** Largest image in bytes a fetch reads. Default 2 MB. The DOM loads the image itself. */
  maxBytes?: number;
  /** Cancels the load. `loadImage` then returns undefined without a warning. */
  signal?: AbortSignal;
  /** Whether `loadImage` logs a failure. Default true. */
  warn?: boolean;
}

/** What a load touches outside the module. */
export interface ImageIO {
  fetch: typeof fetch;
  /** A DOM image, or undefined where there is none (a worker). */
  makeImage: () => HTMLImageElement | undefined;
  decodeBlob: (blob: Blob) => Promise<CanvasImageSource>;
}

export const browserIO: ImageIO = {
  fetch: (input, init) => fetch(input, init),
  makeImage: () => (typeof Image === 'undefined' ? undefined : new Image()),
  decodeBlob: (blob) => createImageBitmap(blob),
};

type Source = Pick<ImageOptions, 'src' | 'crossOrigin'>;

const timeoutDefault = 10_000;
const maxBytesDefault = 2 * 1024 * 1024;

/**
 * Fetches the image with the CORS mode an `<img crossorigin>` would use.
 * Rejects on a timeout, a cancel, an HTTP error, a body over `maxBytes`, or a non-image body.
 */
export async function fetchImage(
  image: Source,
  limits: ImageLimits = {},
  io: ImageIO = browserIO,
): Promise<Blob> {
  const { timeout = timeoutDefault, maxBytes = maxBytesDefault, signal } = limits;
  const credentials = image.crossOrigin === 'use-credentials' ? 'include' : 'same-origin';
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(new Error(`Timed out after ${timeout} ms`)),
    timeout,
  );
  const cancel = () => controller.abort(signal?.reason);
  signal?.addEventListener('abort', cancel, { once: true });
  const tooLarge = (bytes: number) =>
    new Error(`Image is ${bytes} bytes, over the ${maxBytes} byte limit`);
  try {
    signal?.throwIfAborted();
    const response = await io.fetch(image.src, {
      mode: 'cors',
      credentials,
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const length = Number(response.headers.get('content-length'));
    if (length > maxBytes) {
      controller.abort();
      throw tooLarge(length);
    }
    const blob = await readBody(response, maxBytes, (bytes) => {
      controller.abort();
      return tooLarge(bytes);
    });
    if (!blob.type.startsWith('image/')) throw new Error(`Not an image: ${blob.type || 'no type'}`);
    return blob;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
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
      reader.cancel().catch(() => {});
      throw tooLarge(bytes);
    }
    chunks.push(chunk.value);
  }
  return new Blob(chunks, { type: response.headers.get('content-type') ?? '' });
}

/** Loads the image, or returns undefined when it fails: the code draws without it. */
export async function loadImage(
  image: Source,
  limits: ImageLimits = {},
  io: ImageIO = browserIO,
): Promise<CanvasImageSource | undefined> {
  const { timeout = timeoutDefault, signal, warn = true } = limits;
  try {
    signal?.throwIfAborted();
    // A DOM image keeps the component's CORS rules: no crossOrigin taints, it does not fail.
    const img = io.makeImage();
    if (!img) return await io.decodeBlob(await fetchImage(image, limits, io));
    if (image.crossOrigin !== undefined) img.crossOrigin = image.crossOrigin;
    img.src = image.src;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stop = () => {};
    const cancelled = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error(`Timed out after ${timeout} ms`)), timeout);
      const onAbort = () => reject(signal?.reason);
      signal?.addEventListener('abort', onAbort, { once: true });
      stop = () => signal?.removeEventListener('abort', onAbort);
    });
    // `decode()` may throw before the race attaches a handler to `cancelled`.
    cancelled.catch(() => {});
    try {
      await Promise.race([img.decode(), cancelled]);
    } catch (err) {
      img.src = '';
      throw err;
    } finally {
      clearTimeout(timer);
      stop();
    }
    return img;
  } catch (err) {
    if (warn && !signal?.aborted)
      console.warn(`[qrcodesolid] Failed to load image: ${image.src}`, err);
    return undefined;
  }
}

export async function blobToDataURL(blob: Blob): Promise<string> {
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
