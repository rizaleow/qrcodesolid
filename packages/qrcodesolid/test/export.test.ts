import { createRoot } from 'solid-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { QRCodeOptions } from '../src/core/options';
import { toDataURL, toScene, toSVGString } from '../src/export';
import { createQRCode } from '../src/primitives/createQRCode';
import { banner } from '../src/shapes/frames';
import { dots } from '../src/shapes/modules';
import { decodeSVG } from './scan';

describe('toSVGString', () => {
  // resvg has no var(); export.browser.test.ts decodes the default output in a browser.
  it('decodes with resolved colours', () => {
    expect(decodeSVG(toSVGString({ value: 'a', resolveColors: true }))).toBe('a');
  });

  it('keeps var() colours unless asked to resolve them', () => {
    const o: QRCodeOptions = { value: 'a', caption: { text: 'hi', color: 'currentColor' } };
    expect(toSVGString(o)).toContain('fill="var(--qr-fg, #000)"');
    const resolved = toSVGString({ ...o, resolveColors: true });
    expect(resolved).not.toMatch(/var\(|currentColor/);
    expect(resolved).toContain('fill="#fff"');
  });

  it('prefixes ids with qr unless id is set', () => {
    const o: QRCodeOptions = { value: 'a', fg: { type: 'linear', stops: ['#000', '#333'] } };
    expect(toSVGString(o)).toContain('id="qr-modules"');
    expect(toSVGString(o)).toBe(toSVGString(o));
    expect(toSVGString({ ...o, id: 'mine' })).toContain('id="mine-modules"');
  });
});

describe('toScene', () => {
  it('equals the scene of createQRCode', () => {
    const o: QRCodeOptions = {
      value: 'https://solidjs.com',
      modules: dots,
      finder: { outer: 'rounded', color: '#123' },
      image: { src: 'logo.png' },
      caption: { text: 'Scan me' },
      frame: banner({ text: 'Hello' }),
    };
    const fromPrimitive = createRoot(() => createQRCode(o).scene());
    expect(toScene(o)).toEqual(fromPrimitive);
  });
});

describe('toDataURL SVG logo', () => {
  afterEach(() => vi.unstubAllGlobals());
  const options: QRCodeOptions = {
    value: 'https://solidjs.com',
    image: { src: 'blob:logo', crossOrigin: 'use-credentials' },
    encoding: { minVersion: 5 },
  };
  const svgOf = async (o: Parameters<typeof toDataURL>[0]) =>
    decodeURIComponent((await toDataURL(o, 'image/svg+xml')).split(',')[1]!);

  it('fetches the logo with its CORS mode and embeds it as base64', async () => {
    const fetch = vi.fn(async () => new Response(new Blob(['<svg/>'], { type: 'image/svg+xml' })));
    vi.stubGlobal('fetch', fetch);
    expect(await svgOf(options)).toContain('href="data:image/svg+xml;base64,PHN2Zy8+"');
    expect(fetch).toHaveBeenCalledWith(
      'blob:logo',
      expect.objectContaining({ mode: 'cors', credentials: 'include' }),
    );
  });

  it('skips the fetch when the guard drops the logo', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    expect(await svgOf({ ...options, value: 'a', encoding: { maxVersion: 1 } })).not.toContain(
      '<image',
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it('keeps the URL and warns when the response is not an image', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('fetch', async () => new Response(new Blob(['<html>'], { type: 'text/html' })));
    expect(await svgOf(options)).toContain('href="blob:logo"');
    expect(warn.mock.calls[0]![0]).toContain('keeps the external URL');
    expect(String(warn.mock.calls[0]![1])).toContain('Not an image: text/html');
    warn.mockRestore();
  });

  /** A fetch that never answers, and rejects with the abort reason like the real one. */
  const hangingFetch = vi.fn(
    (_url: string, init: RequestInit) =>
      new Promise<Response>((_resolve, reject) =>
        init.signal!.addEventListener('abort', () => reject(init.signal!.reason)),
      ),
  );

  it('aborts the fetch after 10 s, keeps the URL and warns why', async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('fetch', hangingFetch);
    const svg = svgOf(options);
    await vi.advanceTimersByTimeAsync(9_999);
    expect(warn).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(await svg).toContain('href="blob:logo"');
    expect(warn.mock.calls[0]![0]).toContain('keeps the external URL');
    expect(String(warn.mock.calls[0]![1])).toContain('Timed out after 10000 ms');
    warn.mockRestore();
    vi.useRealTimers();
  });

  it('takes the timeout from imageTimeout', async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('fetch', hangingFetch);
    const svg = svgOf({ ...options, imageTimeout: 50 });
    await vi.advanceTimersByTimeAsync(50);
    expect(await svg).toContain('href="blob:logo"');
    expect(String(warn.mock.calls[0]![1])).toContain('Timed out after 50 ms');
    warn.mockRestore();
    vi.useRealTimers();
  });

  it('rejects a logo over 2 MB by Content-Length before reading it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const blob = vi.fn();
    const headers = new Headers({ 'content-length': String(3 * 1024 * 1024) });
    vi.stubGlobal('fetch', async () => ({ ok: true, headers, blob }) as unknown as Response);
    expect(await svgOf(options)).toContain('href="blob:logo"');
    expect(String(warn.mock.calls[0]![1])).toContain(
      'Image is 3145728 bytes, over the 2097152 byte limit',
    );
    expect(blob).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('rejects a logo over imageMaxBytes by its size when Content-Length is missing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const body = new Blob(['x'.repeat(11)], { type: 'image/png' });
    vi.stubGlobal('fetch', async () => new Response(body.stream(), { headers: {} }));
    const svg = await svgOf({ ...options, imageMaxBytes: 10 });
    expect(svg).toContain('href="blob:logo"');
    expect(String(warn.mock.calls[0]![1])).toContain('Image is 11 bytes, over the 10 byte limit');
    warn.mockRestore();
  });

  it('stops reading a streamed body once it passes imageMaxBytes', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    let pulls = 0;
    const cancel = vi.fn();
    const body = new ReadableStream<Uint8Array>(
      {
        pull: (controller) => {
          pulls++;
          controller.enqueue(new Uint8Array(4));
        },
        cancel,
      },
      { highWaterMark: 0 },
    );
    vi.stubGlobal('fetch', async () => new Response(body, { headers: {} }));
    expect(await svgOf({ ...options, imageMaxBytes: 10 })).toContain('href="blob:logo"');
    expect(String(warn.mock.calls[0]![1])).toContain('Image is 12 bytes, over the 10 byte limit');
    expect(pulls).toBe(3);
    expect(cancel).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('clears the timer once the logo arrives', async () => {
    vi.useFakeTimers();
    const body = new Blob(['<svg/>'], { type: 'image/svg+xml' });
    vi.stubGlobal('fetch', async () => new Response(body));
    expect(await svgOf(options)).toContain('href="data:image/svg+xml;base64,');
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
  });

  it('leaves a data URL logo alone', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const src = 'data:image/png;base64,AAAA';
    expect(await svgOf({ ...options, image: { src } })).toContain(`href="${src}"`);
    expect(fetch).not.toHaveBeenCalled();
  });
});
