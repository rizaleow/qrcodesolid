import { createRoot } from 'solid-js';
import { describe, expect, it } from 'vitest';
import type { QRCodeOptions } from '../src/core/options';
import { toScene, toSVGString } from '../src/export';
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
