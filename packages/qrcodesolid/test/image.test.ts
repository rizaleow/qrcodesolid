import { afterEach, describe, expect, it, vi } from 'vitest';
import { blobToDataURL, loadImage, type ImageIO } from '../src/render/image';

const decoded = { tag: 'decoded' } as unknown as CanvasImageSource;
const png = (bytes: number) => new Blob([new Uint8Array(bytes)], { type: 'image/png' });
const respond = (body: Blob, init: ResponseInit = {}) =>
  new Response(body, { headers: { 'content-type': body.type }, ...init });

function fakeIO(handler: (signal: AbortSignal | null | undefined) => Promise<Response>): ImageIO {
  return {
    fetch: (_input, init) => handler(init?.signal),
    makeImage: () => undefined,
    decodeBlob: async () => decoded,
  };
}

const hangs = (signal: AbortSignal | null | undefined) =>
  new Promise<Response>((_resolve, reject) =>
    signal?.addEventListener('abort', () => reject(signal.reason)),
  );

const src = { src: 'https://example.test/logo.png' };
const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
afterEach(() => warn.mockClear());

describe('loadImage with fetch', () => {
  it('decodes the fetched blob', async () => {
    const io = fakeIO(async () => respond(png(4)));
    expect(await loadImage(src, {}, io)).toBe(decoded);
    expect(warn).not.toHaveBeenCalled();
  });

  it('gives up after the timeout and warns', async () => {
    expect(await loadImage(src, { timeout: 20 }, fakeIO(hangs))).toBeUndefined();
    expect(String(warn.mock.calls[0]![1])).toContain('Timed out after 20 ms');
  });

  it('rejects an image over maxBytes by Content-Length', async () => {
    const io = fakeIO(async () => respond(png(4), { headers: { 'content-length': '99' } }));
    expect(await loadImage(src, { maxBytes: 10 }, io)).toBeUndefined();
    expect(String(warn.mock.calls[0]![1])).toContain('Image is 99 bytes, over the 10 byte limit');
  });

  it('stops reading a body that passes maxBytes', async () => {
    const io = fakeIO(async () => respond(png(12)));
    expect(await loadImage(src, { maxBytes: 10 }, io)).toBeUndefined();
    expect(String(warn.mock.calls[0]![1])).toContain('over the 10 byte limit');
  });

  it('rejects an HTTP error and a body that is not an image', async () => {
    const missing = fakeIO(async () => respond(png(1), { status: 404 }));
    expect(await loadImage(src, {}, missing)).toBeUndefined();
    expect(String(warn.mock.calls[0]![1])).toContain('HTTP 404');
    const text = fakeIO(async () => respond(new Blob(['hi'], { type: 'text/html' })));
    expect(await loadImage(src, {}, text)).toBeUndefined();
    expect(String(warn.mock.calls[1]![1])).toContain('Not an image');
  });

  it('returns undefined without a warning when the signal aborts', async () => {
    const controller = new AbortController();
    const pending = loadImage(src, { signal: controller.signal }, fakeIO(hangs));
    controller.abort();
    expect(await pending).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
  });
});

describe('loadImage with a DOM image', () => {
  const domIO = (decode: () => Promise<void>) => {
    const img = { decode, src: '', crossOrigin: undefined as string | undefined };
    const io: ImageIO = {
      fetch: () => Promise.reject(new Error('no fetch')),
      makeImage: () => img as unknown as HTMLImageElement,
      decodeBlob: () => Promise.reject(new Error('no blob')),
    };
    return { img, io };
  };

  it('sets the source and the CORS mode, then returns the image', async () => {
    const { img, io } = domIO(async () => {});
    expect(await loadImage({ ...src, crossOrigin: 'anonymous' }, {}, io)).toBe(img);
    expect(img).toMatchObject({ src: src.src, crossOrigin: 'anonymous' });
  });

  it('gives up on a decode that never ends and clears the source', async () => {
    const { img, io } = domIO(() => new Promise(() => {}));
    expect(await loadImage(src, { timeout: 20 }, io)).toBeUndefined();
    expect(img.src).toBe('');
    expect(String(warn.mock.calls[0]![1])).toContain('Timed out after 20 ms');
  });

  it('warns when the image fails to decode', async () => {
    const { io } = domIO(() => Promise.reject(new Error('broken')));
    expect(await loadImage(src, {}, io)).toBeUndefined();
    expect(String(warn.mock.calls[0]![0])).toContain(src.src);
  });
});

describe('blobToDataURL', () => {
  it('encodes a blob as a data URL', async () => {
    const url = await blobToDataURL(new Blob(['hi'], { type: 'text/plain' }));
    expect(url).toBe('data:text/plain;base64,aGk=');
  });
});
