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
  const svgOf = async (o: QRCodeOptions) =>
    decodeURIComponent((await toDataURL(o, 'image/svg+xml')).split(',')[1]!);

  it('fetches the logo with its CORS mode and embeds it as base64', async () => {
    const fetch = vi.fn(async () => new Response(new Blob(['<svg/>'], { type: 'image/svg+xml' })));
    vi.stubGlobal('fetch', fetch);
    expect(await svgOf(options)).toContain('href="data:image/svg+xml;base64,PHN2Zy8+"');
    expect(fetch).toHaveBeenCalledWith('blob:logo', { mode: 'cors', credentials: 'include' });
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

  it('leaves a data URL logo alone', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const src = 'data:image/png;base64,AAAA';
    expect(await svgOf({ ...options, image: { src } })).toContain(`href="${src}"`);
    expect(fetch).not.toHaveBeenCalled();
  });
});
