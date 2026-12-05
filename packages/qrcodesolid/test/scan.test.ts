import { describe, expect, it } from 'vitest';
import { encode, type Level } from '../src/core/encode';
import { buildGeometry, paintScene } from '../src/core/scene';
import type { Paint } from '../src/core/paint';
import { sceneToSVGString } from '../src/render/svg-string';
import { square } from '../src/shapes/modules';
import { decodeSVG } from './scan';

function svgOf(value: string, level: Level, fg: Paint = '#000'): string {
  const g = buildGeometry(encode(value, { level }), { margin: 4, modules: square, finder: {} });
  return sceneToSVGString(paintScene(g, { fg, bg: '#fff' }), { size: 200, idPrefix: 'q' });
}

describe('scan round trip', () => {
  const values = ['', 'https://solidjs.com', '😀 漢字 ü', 'x'.repeat(500)];
  for (const level of ['L', 'M', 'Q', 'H'] as const)
    for (const value of values)
      it(`decodes ${JSON.stringify(value.slice(0, 20))} at ${level}`, () => {
        expect(decodeSVG(svgOf(value, level))).toBe(value);
      });

  it('decodes a gradient fg', () => {
    const fg: Paint = { type: 'linear', stops: ['#000', '#333'] };
    expect(decodeSVG(svgOf('https://solidjs.com', 'M', fg))).toBe('https://solidjs.com');
  });
});
