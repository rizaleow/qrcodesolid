import { Resvg } from '@resvg/resvg-js';
import { describe, expect, it } from 'vitest';
import { Region, encode, type Level, type QRMatrix } from '../src/core/encode';
import { clampImageSize, logoBox, maxLogoArea, type LogoCells } from '../src/core/logo';
import { applyEncodingDefaults } from '../src/core/stages';
import { toGeometryDesign, type ImageOptions, type QRCodeOptions } from '../src/core/options';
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

/** Encodes 'hello' at exactly `version`. */
const at = (level: Level, version: number) =>
  encode('hello', { level, minVersion: version, maxVersion: version, boostLevel: false });

/** Region ids of the matrix cells inside `cells`. */
function regionsIn(m: QRMatrix, cells: LogoCells): number[] {
  const out: number[] = [];
  for (let y = cells.y0; y < cells.y1; y++)
    for (let x = cells.x0; x < cells.x1; x++) out.push(m.region[y * m.size + x]!);
  return out;
}

describe('logoBox', () => {
  const m = at('H', 5);

  it('centres the image and excavates whole cells around it plus padding, rounded outward', () => {
    const box = logoBox(m, 4, { src: 'a.png', size: 0.2 })!;
    expect(box).toMatchObject({ href: 'a.png', opacity: 1 });
    expect(box.x).toBeCloseTo(18.8);
    expect(box.width).toBeCloseTo(7.4);
    expect(box.cells).toEqual({ x0: 13, y0: 13, x1: 24, y1: 24 });
  });

  it('applies aspect and radius', () => {
    const box = logoBox(m, 4, { src: 'a.png', size: 0.2, aspect: 2, radius: 0.5 })!;
    expect(box.height).toBeCloseTo(box.width / 2);
    expect(box.radius).toBeCloseTo(box.width / 4);
  });

  it('budgets the excavated box, padding included', () => {
    const { cells } = logoBox(m, 4, { src: 'a.png', size: 1, padding: 2 })!;
    const area = (cells.x1 - cells.x0) * (cells.y1 - cells.y0);
    expect(area).toBeLessThanOrEqual(maxLogoArea.H[0] * m.size ** 2);
    expect(clampImageSize(m, { src: 'a.png', size: 1 })).toBeLessThan(1);
  });

  it('drops a logo when no data-only box fits', () => {
    expect(logoBox(at('H', 1), 4, { src: 'a.png' })).toBeUndefined();
    expect(clampImageSize(at('H', 1), { src: 'a.png' })).toBe(0);
  });

  it('excavates the centre alignment pattern from version 7', () => {
    const big = at('H', 7);
    const { cells } = logoBox(big, 4, { src: 'a.png' })!;
    expect(regionsIn(big, cells)).toContain(Region.Alignment);
  });
});

describe('excavation', () => {
  const m = at('H', 5);
  const image: ImageOptions = { src: 'a.png' };
  const cellsOf = (d: Design) => {
    const seen: [number, number][] = [];
    const modules = (c: ModuleContext) => (seen.push([c.x - 4, c.y - 4]), '');
    buildGeometry(m, { ...d, modules });
    return seen;
  };
  const design: Design = { margin: 4, modules: square, finder: {} };
  const { cells } = logoBox(m, 4, image)!;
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
    expect(g.image).toMatchObject({ href: 'a.png' });
    expect(g.image!.width).toBeCloseTo(m.size * 0.2);
    expect(g.image).not.toHaveProperty('cells');
    expect(paintScene(g, { fg: '#000', bg: '#fff' }).image).toEqual(g.image);
  });
});

describe('logo round trip', () => {
  const src = pngDataUrl('#f00');
  const svgOf = (m: QRMatrix, image: ImageOptions) => {
    const g = buildGeometry(m, { margin: 4, modules: square, finder: {}, image });
    return sceneToSVGString(paintScene(g, { fg: '#000', bg: '#fff' }), {
      size: 200,
      idPrefix: 'q',
    });
  };
  const check = async (m: QRMatrix, value: string, image: ImageOptions) => {
    const svg = svgOf(m, image);
    expect(decodeSVG(svg)).toBe(value);
    expect(await decodeSVGZxing(svg)).toBe(value);
  };

  it('decodes the brief cases: defaults at Q, size 0.3 at H', async () => {
    const value = 'https://solidjs.com';
    await check(encode(value, { level: 'Q' }), value, { src });
    await check(encode(value, { level: 'H' }), value, { src, size: 0.3 });
  });

  it("lifts 'a' to version 2 so its default logo is drawn", async () => {
    const options: QRCodeOptions = { value: 'a', image: { src } };
    const m = encode('a', applyEncodingDefaults(options, true));
    expect(m.version).toBeGreaterThanOrEqual(2);
    expect(buildGeometry(m, toGeometryDesign(options)).image).toBeDefined();
    await check(m, 'a', { src });
  });

  const options: [string, Partial<ImageOptions>][] = [
    ['defaults', {}],
    ['size 1', { size: 1 }],
    ['padding 2', { padding: 2 }],
  ];
  const disallowed = [Region.Finder, Region.Timing, Region.Format];
  for (const level of ['L', 'M', 'Q', 'H'] as const)
    for (const version of [2, 4, 7, 10, 15])
      it(`decodes every logo option at ${level} v${version}`, async () => {
        const m = at(level, version);
        for (const [name, extra] of options) {
          const box = logoBox(m, 4, { src, ...extra });
          // L is not recommended with a logo; M v2 has room for a 1-module logo at most.
          const tooSmall = level === 'L' || (level === 'M' && version === 2);
          if (!tooSmall && name === 'defaults') expect(box).toBeDefined();
          if (box) {
            const regions = regionsIn(m, box.cells);
            expect(regions.some((r) => disallowed.includes(r as 1))).toBe(false);
            if (version < 7) expect(regions).not.toContain(Region.Alignment);
          }
          await check(m, 'hello', { src, ...extra });
        }
      });
});
