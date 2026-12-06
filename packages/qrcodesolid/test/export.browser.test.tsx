import jsQR from 'jsqr';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyToClipboard, download, toPNGBlob, toSVGString } from '../src/export';

afterEach(() => vi.restoreAllMocks());

async function decodeBlob(blob: Blob) {
  // createImageBitmap cannot decode SVG blobs; an image element can.
  const img = new Image();
  img.src = URL.createObjectURL(blob);
  await img.decode();
  URL.revokeObjectURL(img.src);
  const canvas = new OffscreenCanvas(img.naturalWidth, img.naturalHeight);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(data, width, height)?.data ?? null;
}

/** The fixture on another loopback host, which is another origin. The server may bind only one. */
async function crossOriginLogo() {
  for (const host of ['[::1]', '127.0.0.1', 'localhost']) {
    if (host === location.hostname) continue;
    const src = `${location.protocol}//${host}:${location.port}/test/fixtures/logo.svg`;
    const img = new Image();
    img.src = src;
    if (
      await img.decode().then(
        () => true,
        () => false,
      )
    )
      return src;
  }
  throw new Error('No other loopback host serves the fixture.');
}

describe('headless export in a browser', () => {
  it('toSVGString output decodes with its var() fallbacks', async () => {
    const blob = new Blob([toSVGString({ value: 'a', size: 256 })], { type: 'image/svg+xml' });
    expect(await decodeBlob(blob)).toBe('a');
  });

  it('toPNGBlob returns a PNG that decodes', async () => {
    const blob = await toPNGBlob({ value: 'https://solidjs.com', scale: 2 });
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('image/png');
    expect(await decodeBlob(blob)).toBe('https://solidjs.com');
  });

  it('draws without an image that fails to load', async () => {
    const blob = await toPNGBlob({ value: 'a', image: { src: '/missing.png' }, scale: 2 });
    expect(await decodeBlob(blob)).toBe('a');
  });

  it('rejects with a SecurityError when a cross-origin image taints the canvas', async () => {
    const error = await toPNGBlob({ value: 'a', image: { src: await crossOriginLogo() } }).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(DOMException);
    expect((error as DOMException).name).toBe('SecurityError');
  });

  it('download saves SVG through a temporary blob link', async () => {
    const created = vi.spyOn(URL, 'createObjectURL');
    const revoked = vi.spyOn(URL, 'revokeObjectURL');
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await download({ value: 'a' }, 'x.svg');
    const link = click.mock.contexts[0] as HTMLAnchorElement | undefined;
    expect(link?.download).toBe('x.svg');
    expect(link?.href).toMatch(/^blob:/);
    expect(link?.isConnected).toBe(false);
    expect((created.mock.calls[0]![0] as Blob).type).toBe('image/svg+xml');
    await vi.waitFor(() => expect(revoked).toHaveBeenCalledWith(link!.href));
  });

  // Headless Chromium denies clipboard writes without a granted permission, so the API is stubbed.
  it('copyToClipboard writes a PNG ClipboardItem', async () => {
    const write = vi.fn<(items: ClipboardItem[]) => Promise<void>>(async () => {});
    vi.spyOn(navigator.clipboard, 'write').mockImplementation(write);
    await copyToClipboard({ value: 'a' });
    const [item] = write.mock.calls[0]![0];
    expect(item!.types).toEqual(['image/png']);
    expect((await item!.getType('image/png')).type).toBe('image/png');
  });
});
