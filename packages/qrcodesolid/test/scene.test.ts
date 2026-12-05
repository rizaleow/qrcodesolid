import { describe, expect, it } from 'vitest';
import { Region, encode, isDark, type QRMatrix } from '../src/core/encode';
import { buildGeometry, paintScene, type Design } from '../src/core/scene';
import { square } from '../src/shapes/modules';
import { defineModuleShape } from '../src/shapes/types';

const design: Design = { margin: 4, modules: square, finder: {} };
const paints = { fg: '#000', bg: '#fff' };

/** Fills cells covered by `M x y h w v h h -w z` rects, toggling for evenodd. */
function rasterise(d: string, width: number): Uint8Array {
  const cells = new Uint8Array(width * width);
  const rect = /M(-?[\d.]+) (-?[\d.]+)h([\d.]+)v([\d.]+)h-[\d.]+z/g;
  const rest = d.replace(rect, '').trim();
  expect(rest).toBe('');
  for (const [, x, y, w, h] of d.matchAll(rect))
    for (let j = 0; j < +h; j++) for (let i = 0; i < +w; i++) cells[(+y + j) * width + +x + i] ^= 1;
  return cells;
}

function pathOf(m: QRMatrix, id: string, d: Design = design): string {
  return buildGeometry(m, d).paths.find((p) => p.id === id)!.d;
}

describe('buildGeometry', () => {
  const m = encode('A');
  const w = m.size + 8;

  it('adds the margin to the width', () => {
    const g = buildGeometry(m, design);
    expect(g.width).toBe(29);
    expect(g.height).toBe(29);
    expect(g.qr).toEqual({ x: 0, y: 0, size: 29 });
  });

  it('draws exactly the dark non-finder cells in the modules layer', () => {
    const cells = rasterise(pathOf(m, 'modules'), w);
    for (let y = 0; y < w; y++)
      for (let x = 0; x < w; x++) {
        const [mx, my] = [x - 4, y - 4];
        const inside = mx >= 0 && my >= 0 && mx < m.size && my < m.size;
        const finder = inside && m.region[my * m.size + mx] === Region.Finder;
        expect(cells[y * w + x], `${mx},${my}`).toBe(!finder && isDark(m, mx, my) ? 1 : 0);
      }
  });

  it('covers exactly the dark finder cells with the finder layers', () => {
    const outer = rasterise(pathOf(m, 'finder-outer'), w);
    const inner = rasterise(pathOf(m, 'finder-inner'), w);
    for (let y = 0; y < m.size; y++)
      for (let x = 0; x < m.size; x++) {
        const i = (y + 4) * w + x + 4;
        const finder = m.region[y * m.size + x] === Region.Finder;
        expect(outer[i] + inner[i], `${x},${y}`).toBe(finder && isDark(m, x, y) ? 1 : 0);
      }
  });

  it('calls a module shape once per dark cell in scene coords', () => {
    const calls: string[] = [];
    const dot = defineModuleShape(({ x, y, neighbors }) => {
      calls.push(`${x},${y}`);
      const [ex, ey] = [x - 3, y - 4];
      expect(neighbors.e).toBe(isDark(m, ex, ey) && m.region[ey * m.size + ex] !== Region.Finder);
      return `M${x} ${y}h1v1h-1z`;
    });
    expect(rasterise(pathOf(m, 'modules', { ...design, modules: dot }), w)).toEqual(
      rasterise(pathOf(m, 'modules'), w),
    );
    const dark = [...m.dark].filter((v, i) => v && m.region[i] !== Region.Finder).length;
    expect(calls).toHaveLength(dark);
  });

  it('accepts a bare function as a module shape', () => {
    const d = pathOf(m, 'modules', { ...design, modules: ({ x, y }) => `M${x} ${y}h1v1h-1z` });
    expect(rasterise(d, w)).toEqual(rasterise(pathOf(m, 'modules'), w));
  });
});

describe('paintScene', () => {
  const g = buildGeometry(encode('A'), design);

  it('drops the bg layer when bg is transparent', () => {
    const ids = paintScene(g, { fg: '#000', bg: 'transparent' }).layers.map((l) => l.id);
    expect(ids).toEqual(['modules', 'finder-outer', 'finder-inner']);
  });

  it('reuses path strings by identity', () => {
    const scene = paintScene(g, paints);
    scene.layers.forEach((l, i) => expect(l.d).toBe(g.paths[i]!.d));
  });

  it('falls back from finder paints to fg', () => {
    const fills = paintScene(g, { fg: '#111', bg: '#fff', finder: '#222' }).layers.map(
      (l) => l.fill,
    );
    expect(fills).toEqual(['#fff', '#111', '#222', '#222']);
  });

  it('resolves gradients over the qr box', () => {
    const scene = paintScene(g, { fg: { type: 'radial', stops: ['#000', '#333'] }, bg: '#fff' });
    expect(scene.layers[1]!.fill).toMatchObject({ cx: 14.5, cy: 14.5, r: 14.5 });
  });
});
