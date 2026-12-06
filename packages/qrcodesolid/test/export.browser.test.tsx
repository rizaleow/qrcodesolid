import jsQR from 'jsqr';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyToClipboard, download, toDataURL, toPNGBlob, toSVGString } from '../src/export';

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

  it('resolves currentColor against the element', async () => {
    const element = Object.assign(document.createElement('div'), {});
    element.style.color = 'rgb(255, 0, 0)';
    document.body.append(element);
    const o = { value: 'a', fg: 'currentColor', resolveColors: true };
    expect(toSVGString({ ...o, element })).toContain('fill="rgb(255, 0, 0)"');
    expect(toSVGString(o)).not.toContain('rgb(255, 0, 0)');
    const blob = await toPNGBlob({ value: 'a', fg: 'currentColor', margin: 0, size: 64, element });
    const bitmap = await createImageBitmap(blob);
    const ctx = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0);
    expect(Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3))).toEqual([255, 0, 0]);
    element.remove();
  });

  it('resolves currentColor against the element in SVG data URLs', async () => {
    const element = document.createElement('div');
    element.style.color = 'rgb(0, 0, 255)';
    document.body.append(element);
    const url = await toDataURL({ value: 'a', fg: 'currentColor', element }, 'image/svg+xml');
    element.remove();
    expect(decodeURIComponent(url)).toContain('fill="rgb(0, 0, 255)"');
  });

  it('toPNGBlob returns a PNG that decodes', async () => {
    const blob = await toPNGBlob({ value: 'https://solidjs.com', scale: 2 });
    expect(blob).toBeInstanceOf(Blob);
    expect(blob.type).toBe('image/png');
    expect(await decodeBlob(blob)).toBe('https://solidjs.com');
  });

  it('draws without an image that fails to load, and warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const blob = await toPNGBlob({ value: 'a', image: { src: '/missing.png' }, scale: 2 });
    expect(await decodeBlob(blob)).toBe('a');
    expect(warn.mock.calls[0]![0]).toContain('/missing.png');
  });

  const svgOf = (url: string) =>
    decodeURIComponent(url.slice('data:image/svg+xml;charset=utf-8,'.length));
  const logoed = (src: string) => ({
    value: 'https://solidjs.com',
    image: { src },
    encoding: { minVersion: 5 },
  });

  it('embeds the logo in an SVG data URL', async () => {
    const svg = svgOf(await toDataURL(logoed('/test/fixtures/logo.svg'), 'image/svg+xml'));
    expect(svg).toContain('href="data:image/svg+xml;base64,');
  });

  it('keeps the logo URL in an SVG data URL when the fetch fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const svg = svgOf(await toDataURL(logoed('/missing.png'), 'image/svg+xml'));
    expect(svg).toContain('href="/missing.png"');
    expect(warn.mock.calls[0]![0]).toContain('/missing.png');
  });

  it('gives up on a logo that never decodes after imageTimeout, and warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(HTMLImageElement.prototype, 'decode').mockReturnValue(new Promise(() => {}));
    const blob = await toPNGBlob({ ...logoed('/test/fixtures/logo.svg'), imageTimeout: 50 });
    vi.mocked(HTMLImageElement.prototype.decode).mockRestore();
    expect(await decodeBlob(blob)).toBe('https://solidjs.com');
    expect(String(warn.mock.calls[0]![1])).toContain('Timed out after 50 ms');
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
