import { createRoot, flush } from 'solid-js';
import { describe, expect, it } from 'vitest';
import type { QRCodeOptions } from '../src/core/options';
import { toScene } from '../src/export';
import { createQRCode } from '../src/primitives/createQRCode';
import { banner, border } from '../src/shapes/frames';

const cases: [string, QRCodeOptions][] = [
  ['plain', { value: 'a' }],
  ['caption', { value: 'a', caption: { text: 'Scan me', color: '#f00' } }],
  ['frame stack', { value: 'a', frame: [border(), banner({ text: 'Scan me' })] }],
  ['logo', { value: 'a', image: { src: 'logo.png' }, level: 'M' }],
  ['gradient', { value: 'a', fg: { type: 'linear', stops: ['#f00', '#00f'] }, margin: 2 }],
  ['finder', { value: 'a', finder: { outer: 'rounded', color: '#0a0' } }],
];

describe('toScene and createQRCode', () => {
  for (const [name, options] of cases)
    it(`give one scene for ${name}`, () => {
      createRoot((dispose) => {
        const { scene } = createQRCode(options);
        flush();
        expect(scene()).toEqual(toScene(options));
        dispose();
      });
    });
});
