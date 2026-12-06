import { Resvg } from '@resvg/resvg-js';
import { describe, expect, it } from 'vitest';
import { encode, type Level } from '../src/core/encode';
import { logoBox } from '../src/core/logo';
import type { ImageOptions } from '../src/core/options';
import { buildGeometry, paintScene, type Design } from '../src/core/scene';
import { sceneToSVGString } from '../src/render/svg-string';
import { square } from '../src/shapes/modules';
import type { ModuleContext } from '../src/shapes/types';
import { decodeSVG, decodeSVGZxing } from './scan';

function pngDataUrl(color: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="${color}"/></svg>`;
  const png = new Resvg(svg).render().asPng();
  return `data:image/png;base64,${btoa(String.fromCharCode(...png))}`;
}

describe('logoBox', () => {
  it('centres the image and excavates whole cells around it plus padding', () => {
    const box = logoBox(25, 4, { src: 'a.png', size: 0.2 }, 'Q');
    expect(box).toMatchObject({ href: 'a.png', x: 14, y: 14, width: 5, height: 5, opacity: 1 });
    expect(box.cells).toEqual({ x0: 9, y0: 9, x1: 16, y1: 16 });
  });

  it('rounds the excavated cells outward', () => {
    const box = logoBox(21, 4, { src: 'a.png', size: 0.2 }, 'Q');
    expect(box.x).toBeCloseTo(12.4);
    expect(box.width).toBeCloseTo(4.2);
    expect(box.cells).toEqual({ x0: 7, y0: 7, x1: 14, y1: 14 });
  });

  it('applies aspect and radius', () => {
    const box = logoBox(25, 4, { src: 'a.png', size: 0.2, aspect: 2, radius: 0.5 }, 'Q');
    expect(box.width).toBe(5);
    expect(box.height).toBe(2.5);
    expect(box.radius).toBe(1.25);
  });

  it('clamps the size to the level budget', () => {
    const box = logoBox(25, 4, { src: 'a.png', size: 0.5 }, 'M');
    expect(box.width).toBeLessThanOrEqual(25 * Math.sqrt(0.06) + 1e-9);
  });
});

describe('excavation', () => {
  const m = encode('https://solidjs.com', { level: 'Q' });
  const image: ImageOptions = { src: 'a.png' };
  const cellsOf = (d: Design) => {
    const seen: [number, number][] = [];
    const modules = (c: ModuleContext) => (seen.push([c.x - 4, c.y - 4]), '');
    buildGeometry(m, { ...d, modules });
    return seen;
  };
  const design: Design = { margin: 4, modules: square, finder: {} };
  const { cells } = logoBox(m.size, 4, image, m.level);
  const inside = ([x, y]: [number, number]) =>
    x >= cells.x0 && x < cells.x1 && y >= cells.y0 && y < cells.y1;

  it('removes the excavated cells from the modules layer', () => {
    expect(cellsOf(design).some(inside)).toBe(true);
    expect(cellsOf({ ...design, image }).some(inside)).toBe(false);
  });

  it('never excavates the finder layers', () => {
    const big = { src: 'a.png', size: 1 };
    const paths = (d: Design) => buildGeometry(m, d).paths.filter((p) => p.id.startsWith('finder'));
    expect(paths({ ...design, image: big })).toEqual(paths(design));
  });

  it('keeps every module with excavate: false', () => {
    expect(cellsOf({ ...design, image: { ...image, excavate: false } })).toEqual(cellsOf(design));
  });

  it('puts the logo box in the geometry and the scene', () => {
    const g = buildGeometry(m, { ...design, image });
    expect(g.image).toMatchObject({ href: 'a.png', width: m.size * 0.2 });
    expect(g.image).not.toHaveProperty('cells');
    expect(paintScene(g, { fg: '#000', bg: '#fff' }).image).toEqual(g.image);
  });
});

describe('logo round trip', () => {
  const value = 'https://solidjs.com';
  const svgOf = (level: Level, image: ImageOptions) => {
    const g = buildGeometry(encode(value, { level }), {
      margin: 4,
      modules: square,
      finder: {},
      image,
    });
    return sceneToSVGString(paintScene(g, { fg: '#000', bg: '#fff' }), {
      size: 200,
      idPrefix: 'q',
    });
  };
  const cases = [
    ['defaults at Q', 'Q', {}],
    ['size 0.3 at H', 'H', { size: 0.3 }],
  ] as const;

  for (const [name, level, extra] of cases) {
    const svg = () => svgOf(level, { src: pngDataUrl('#f00'), ...extra });
    it(`decodes ${name} with jsQR`, () => {
      expect(decodeSVG(svg())).toBe(value);
    });
    it(`decodes ${name} with ZXing`, async () => {
      expect(await decodeSVGZxing(svg())).toBe(value);
    });
  }
});
