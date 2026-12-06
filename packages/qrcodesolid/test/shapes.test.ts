import { describe, expect, it } from 'vitest';
import { encode, type Level } from '../src/core/encode';
import { buildGeometry, paintScene } from '../src/core/scene';
import { sceneToSVGString } from '../src/render/svg-string';
import { horizontalBars, verticalBars } from '../src/shapes/bars';
import { finderInner, finderOuter } from '../src/shapes/finders';
import { diamond, dots, rounded, square } from '../src/shapes/modules';
import { defineModuleShape, type ShapeInput } from '../src/shapes/types';
import { decodeSVG } from './scan';

const modules = { square, dots, rounded, diamond, verticalBars, horizontalBars };
const levels: Level[] = ['L', 'M', 'Q', 'H'];
const values = ['https://solidjs.com/docs', '😀 漢字'];

function svgOf(value: string, level: Level, shape: ShapeInput, outer = 'square', inner = 'square') {
  const g = buildGeometry(encode(value, { level }), {
    margin: 4,
    modules: shape,
    finder: { outer: outer as 'square', inner: inner as 'square' },
  });
  return sceneToSVGString(paintScene(g, { fg: '#000', bg: '#fff' }), { size: 240, idPrefix: 'q' });
}

/*
 * jsQR is picky about non-square finders and sparse modules, so the matrix pairs finder styles:
 * every outer and every inner except `diamond` meets every module shape. `diamond` inner decodes
 * only beside solid modules (jsQR rejects it next to dots, bars and diamonds).
 */
const pairs: [string, string][] = [
  ['square', 'square'],
  ['rounded', 'rounded'],
  ['circle', 'dot'],
];
const solid = ['square', 'rounded'];

describe('shape matrix', () => {
  for (const [name, shape] of Object.entries(modules)) {
    const list = solid.includes(name) ? [...pairs, ['circle', 'diamond']] : pairs;
    for (const [outer, inner] of list)
      it(`${name} / ${outer} / ${inner} decodes`, () => {
        for (const level of levels)
          for (const value of values)
            expect(decodeSVG(svgOf(value, level, shape, outer, inner))).toBe(value);
      });
  }

  it('draws every preset as finite path data', () => {
    for (const part of [...Object.values(finderOuter), ...Object.values(finderInner)])
      expect(part(10, 20)).toMatch(/^M[\d.\sMLAHVhvalz-]+z$/);
  });
});

describe('custom shapes', () => {
  const draw = ({ x, y }: { x: number; y: number }) => `M${x} ${y}h1v1h-1z`;
  it('decodes defineModuleShape and raw function', () => {
    for (const s of [defineModuleShape(draw), draw])
      expect(decodeSVG(svgOf('https://solidjs.com', 'M', s))).toBe('https://solidjs.com');
  });
});

describe('rounded', () => {
  const ctx = (n: boolean, e: boolean, s: boolean, w: boolean) => ({
    x: 0,
    y: 0,
    neighbors: { n, e, s, w },
  });
  const count = (d: string) => (d.match(/A/g) ?? []).length;
  it('arcs four corners when isolated', () => {
    expect(
      count(rounded.kind === 'module' ? rounded.draw(ctx(false, false, false, false)) : ''),
    ).toBe(4);
  });
  it('keeps shared corners sharp in a 2x2 block', () => {
    if (rounded.kind !== 'module') throw new Error('module shape');
    expect(count(rounded.draw(ctx(false, true, true, false)))).toBe(1);
    expect(count(rounded.draw(ctx(true, true, true, true)))).toBe(0);
  });
});

describe('version 40 timing', () => {
  it('builds geometry with dots under 20 ms', () => {
    const matrix = encode('x'.repeat(2900), { level: 'L' });
    const design = { margin: 4, modules: dots, finder: {} };
    buildGeometry(matrix, design);
    const t = performance.now();
    buildGeometry(matrix, design);
    expect(performance.now() - t).toBeLessThan(20);
  });
});
