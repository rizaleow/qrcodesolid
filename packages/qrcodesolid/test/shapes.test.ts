import { describe, expect, it } from 'vitest';
import { encode, isDark, Region, type Level } from '../src/core/encode';
import { buildGeometry, paintScene } from '../src/core/scene';
import { sceneToSVGString } from '../src/render/svg-string';
import { horizontalBars, verticalBars } from '../src/shapes/bars';
import { finderInner, finderOuter } from '../src/shapes/finders';
import { diamond, dots, rounded, square } from '../src/shapes/modules';
import {
  defineModuleShape,
  type FinderInnerName,
  type FinderOuterName,
  type ShapeInput,
} from '../src/shapes/types';
import { decodeSVG, decodeSVGZxing } from './scan';

const modules = { square, dots, rounded, diamond, verticalBars, horizontalBars };
const levels: Level[] = ['L', 'M', 'Q', 'H'];
const values = ['https://solidjs.com/docs', '😀 漢字'];

function svgOf(
  value: string,
  level: Level,
  shape: ShapeInput,
  outer: FinderOuterName = 'square',
  inner: FinderInnerName = 'square',
) {
  const g = buildGeometry(encode(value, { level }), {
    margin: 4,
    modules: shape,
    finder: { outer, inner },
  });
  return sceneToSVGString(paintScene(g, { fg: '#000', bg: '#fff' }), { size: 240, idPrefix: 'q' });
}

const outers = Object.keys(finderOuter) as FinderOuterName[];
const inners = Object.keys(finderInner) as FinderInnerName[];

describe('shape matrix', () => {
  for (const [name, shape] of Object.entries(modules)) {
    it(`${name} decodes with zxing for every finder pair`, { timeout: 60_000 }, async () => {
      for (const outer of outers)
        for (const inner of inners)
          for (const level of levels)
            for (const value of values)
              expect(
                await decodeSVGZxing(svgOf(value, level, shape, outer, inner), 240),
                `${outer}/${inner}/${level}`,
              ).toBe(value);
    });

    it(`${name} decodes with jsQR in the default finder style`, () => {
      for (const level of levels)
        for (const value of values) expect(decodeSVG(svgOf(value, level, shape))).toBe(value);
    });
  }

  it('draws every preset as finite path data', () => {
    for (const part of [...Object.values(finderOuter), ...Object.values(finderInner)])
      expect(part(10, 20)).toMatch(/^M[\d.\sMLAHVhvalz-]+z$/);
  });
});

describe('alignment cells', () => {
  it('draws dots as solid squares inside the version 7 alignment pattern', () => {
    const matrix = encode('x'.repeat(150), { level: 'L' });
    expect(matrix.size).toBeGreaterThanOrEqual(45);
    const at = matrix.region.findIndex(
      (r, i) =>
        r === Region.Alignment && isDark(matrix, i % matrix.size, Math.floor(i / matrix.size)),
    );
    const [x, y] = [at % matrix.size, Math.floor(at / matrix.size)];
    if (dots.kind !== 'module') throw new Error('module shape');
    expect(
      dots.draw({ x, y, neighbors: { n: false, e: false, s: false, w: false }, alignment: true }),
    ).toBe(`M${x} ${y}h1v1h-1z`);
    const g = buildGeometry(matrix, { margin: 4, modules: dots, finder: {} });
    expect(g.paths.find((p) => p.id === 'modules')?.d).toContain(`M${x + 4} ${y + 4}h1v1h-1z`);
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
  it('builds geometry with dots under 20 ms', { retry: 2 }, () => {
    const matrix = encode('x'.repeat(2900), { level: 'L' });
    const design = { margin: 4, modules: dots, finder: {} };
    buildGeometry(matrix, design);
    const t = performance.now();
    buildGeometry(matrix, design);
    expect(performance.now() - t).toBeLessThan(20);
  });
});
