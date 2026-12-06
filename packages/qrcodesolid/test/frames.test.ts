import { describe, expect, it } from 'vitest';
import { fitFontSize } from '../src/core/caption';
import { encode } from '../src/core/encode';
import { toGeometryDesign, toPaints, type QRCodeOptions } from '../src/core/options';
import { buildGeometry, paintScene, type Design } from '../src/core/scene';
import { sceneToSVGString } from '../src/render/svg-string';
import { banner, border, card } from '../src/shapes/frames';
import { square } from '../src/shapes/modules';
import { decodeSVG, decodeSVGZxing } from './scan';

const design: Design = { margin: 4, modules: square, finder: {} };
const m = encode('A');
const firstMove = (d: string) => /^M(-?[\d.]+) (-?[\d.]+)/.exec(d)!.slice(1).map(Number);
const pathOf = (d: Design, id: string) => buildGeometry(m, d).paths.find((p) => p.id === id);

describe('caption', () => {
  it('adds a band of fontSize * 1.75 below the code', () => {
    const g = buildGeometry(m, { ...design, caption: { text: 'Hi', fontSize: 2 } });
    expect(g.width).toBe(29);
    expect(g.height).toBe(29 + 3.5);
    expect(g.qr).toEqual({ x: 0, y: 0, size: 29 });
    const [text] = g.texts;
    expect(text!.x).toBe(29 / 2);
    expect(text!.y).toBeGreaterThan(29);
    expect(text!.y).toBeLessThan(29 + 3.5);
    expect(text!.paint).toBe('caption');
  });

  it('shrinks a long caption to the code width, and its band with it', () => {
    // 20 chars at fontSize 2 are about 24 modules wide; the code is 29.
    const fits = buildGeometry(m, { ...design, caption: { text: 'x'.repeat(20) } });
    expect(fits.texts[0]!.fontSize).toBe(2);
    const g = buildGeometry(m, { ...design, caption: { text: 'x'.repeat(29) } });
    const fontSize = 29 / (29 * 0.6);
    expect(g.texts[0]!.fontSize).toBeCloseTo(fontSize);
    expect(g.height).toBeCloseTo(29 + fontSize * 1.75);
  });

  it('stops shrinking a caption at 1 module', () => {
    const g = buildGeometry(m, { ...design, caption: { text: 'x'.repeat(100) } });
    expect(g.texts[0]!.fontSize).toBe(1);
    expect(g.height).toBe(29 + 1.75);
    expect(fitFontSize('x'.repeat(100), 2, 29)).toEqual({ fontSize: 1, overflows: true });
    expect(fitFontSize('x'.repeat(100), 0.5, 29)).toEqual({ fontSize: 0.5, overflows: true });
    expect(fitFontSize('x', 0.5, 29)).toEqual({ fontSize: 0.5, overflows: false });
  });

  it('warns only when the caption overflows at the minimum fontSize', () => {
    const warnings = (n: number) =>
      buildGeometry(m, { ...design, caption: { text: 'x'.repeat(n) } }).warnings;
    // Version 1 is 21 modules; with margin 4 the code is 29 wide. At fontSize 1, 48 chars fit.
    expect(warnings(20)).toBeUndefined();
    expect(warnings(48)).toBeUndefined();
    expect(warnings(80)?.join()).toContain(
      'caption was shrunk to fontSize 1, the minimum, and is still about 48 modules wide, wider than the code with its margin (29 modules)',
    );
  });

  it('counts CJK and emoji as wide glyphs', () => {
    const ascii = fitFontSize('x'.repeat(30), 2, 29).fontSize;
    expect(fitFontSize('二'.repeat(30), 2, 29).fontSize).toBeLessThan(ascii);
    expect(fitFontSize('😀'.repeat(20), 2, 29).fontSize).toBeCloseTo(29 / 20);
  });

  it('moves the code down for a top caption', () => {
    const g = buildGeometry(m, { ...design, caption: { text: 'Hi', position: 'top' } });
    expect(g.qr.y).toBe(3.5);
    expect(g.texts[0]!.y).toBeLessThan(3.5);
    expect(firstMove(pathOf({ ...design }, 'modules')!.d)[1]! + 3.5).toBe(
      firstMove(g.paths.find((p) => p.id === 'modules')!.d)[1],
    );
  });

  it('paints the caption with its colour, or fg by default', () => {
    const g = buildGeometry(m, { ...design, caption: { text: 'Hi' } });
    expect(paintScene(g, { fg: '#123', bg: '#fff' }).texts[0]!.fill).toBe('#123');
    expect(paintScene(g, { fg: '#123', bg: '#fff', caption: '#f00' }).texts[0]!.fill).toBe('#f00');
  });

  it('keeps the colour out of the geometry design', () => {
    const options: QRCodeOptions = { value: 'a', caption: { text: 'x', color: '#f00' } };
    const [d, paints] = [toGeometryDesign(options), toPaints(options)];
    expect(d.caption).toEqual({ text: 'x' });
    expect(paints.caption).toBe('#f00');
  });
});

describe('frames', () => {
  it('border grows the width by 2 and moves the code by 1', () => {
    const d = { ...design, frame: border({ width: 1 }) };
    const g = buildGeometry(m, d);
    expect(g.width).toBe(31);
    expect(g.height).toBe(31);
    expect(g.qr.x).toBe(1);
    const [x, y] = firstMove(pathOf(design, 'modules')!.d);
    expect(firstMove(pathOf(d, 'modules')!.d)).toEqual([x! + 1, y! + 1]);
    expect(g.paths.map((p) => p.id)).toEqual([
      'frame-border',
      'bg',
      'modules',
      'finder-outer',
      'finder-inner',
    ]);
  });

  it('card pads the code on every side', () => {
    const g = buildGeometry(m, { ...design, frame: card() });
    expect(g.width).toBe(33);
    expect(g.qr).toEqual({ x: 2, y: 2, size: 29 });
    expect(g.paths[0]!.id).toBe('frame-card');
  });

  it('clamps a huge corner radius to a valid path', () => {
    for (const frame of [border({ radius: 1000 }), card({ radius: 1000 }), card({ radius: -3 })]) {
      const d = buildGeometry(m, { ...design, frame }).paths[0]!.d;
      expect(d).not.toMatch(/--|NaN/);
      expect(d).toMatch(/^M[\d. ]+h/);
    }
  });

  it('banner adds a frame-banner layer and a text', () => {
    const g = buildGeometry(m, { ...design, frame: banner({ text: 'Scan me' }) });
    expect(g.paths.some((p) => p.id === 'frame-banner')).toBe(true);
    expect(g.texts.map((t) => t.text)).toEqual(['Scan me']);
    expect(g.height).toBeGreaterThan(29);
  });

  it('banner shrinks long text to the width it wraps, and its band with it', () => {
    const g = buildGeometry(m, { ...design, frame: banner({ text: 'x'.repeat(29) }) });
    const fontSize = 29 / (29 * 0.6);
    expect(g.texts[0]!.fontSize).toBeCloseTo(fontSize);
    expect(g.height).toBeCloseTo(29 + fontSize * 2);
    const tiny = buildGeometry(m, { ...design, frame: banner({ text: 'x'.repeat(100) }) });
    expect(tiny.texts[0]!.fontSize).toBe(1);
    expect(tiny.height).toBe(29 + 2);
  });

  it('banner warns only when its text overflows at the minimum fontSize', () => {
    const fits = buildGeometry(m, { ...design, frame: banner({ text: 'x'.repeat(48) }) });
    expect(fits.warnings).toBeUndefined();
    const long = buildGeometry(m, { ...design, frame: banner({ text: 'x'.repeat(100) }) });
    expect(long.warnings).toEqual([
      'The banner text was shrunk to fontSize 1, the minimum, and is still about 60 modules wide, wider than the banner (29 modules); shorten it.',
    ]);
  });

  it('stacks frames from the inside out: the banner wraps the border', () => {
    const g = buildGeometry(m, {
      ...design,
      frame: [border({ width: 1 }), banner({ text: 'Hi' })],
    });
    // border: 29 -> 31 square; banner: 4 modules below it.
    expect(g.width).toBe(31);
    expect(g.height).toBe(31 + 4);
    expect(g.qr).toEqual({ x: 1, y: 1, size: 29 });
    expect(g.paths.map((p) => p.id).slice(0, 2)).toEqual(['frame-banner', 'frame-border']);
    expect(firstMove(g.paths[0]!.d)).toEqual([0, 31]);
    expect(firstMove(g.paths[1]!.d)).toEqual([0, 0]);
    expect(g.texts[0]!.x).toBe(31 / 2);
  });

  it('moves inner frames and their texts when an outer frame moves the code', () => {
    const g = buildGeometry(m, {
      ...design,
      frame: [banner({ text: 'Hi', position: 'top' }), border({ width: 2 })],
    });
    expect(g.width).toBe(33);
    expect(g.height).toBe(29 + 4 + 4);
    expect(g.qr).toEqual({ x: 2, y: 2 + 4, size: 29 });
    expect(firstMove(g.paths.find((p) => p.id === 'frame-banner')!.d)).toEqual([2, 2]);
    expect(g.texts[0]!).toMatchObject({ x: 2 + 29 / 2, y: 2 + 2 });
  });

  it('gives a frame used twice its own ids', () => {
    const g = buildGeometry(m, { ...design, frame: [border(), border()] });
    expect(g.paths.map((p) => p.id).slice(0, 2)).toEqual(['frame-border', 'frame-border-2']);
    expect(g.width).toBe(33);
  });

  it('treats an empty stack as no frame', () => {
    expect(buildGeometry(m, { ...design, frame: [] })).toEqual(buildGeometry(m, design));
  });

  it('frames wrap the caption and move it with the code', () => {
    const g = buildGeometry(m, {
      ...design,
      caption: { text: 'Hi' },
      frame: banner({ text: 'Scan me' }),
    });
    expect(g.texts.map((t) => t.text)).toEqual(['Hi', 'Scan me']);
    expect(g.texts[1]!.y).toBeGreaterThan(29 + 3.5);
    const framed = buildGeometry(m, { ...design, caption: { text: 'Hi' }, frame: card() });
    expect(framed.texts[0]!.x).toBe(33 / 2);
    expect(framed.texts[0]!.y).toBe(2 + 29 + 3.5 / 2);
  });
});

describe('scan with caption and frames', () => {
  const caption = { text: 'Scan me' };
  for (const [name, frame] of [
    ['no frame', undefined],
    ['border', border()],
    ['card', card()],
    ['banner', banner({ text: 'Scan me' })],
    ['border and banner', [border(), banner({ text: 'Scan me' })]],
  ] as const)
    it(`decodes with a caption and ${name}`, async () => {
      const options: QRCodeOptions = { value: 'https://solidjs.com', caption, frame };
      const [d, paints] = [toGeometryDesign(options), toPaints(options)];
      const scene = paintScene(buildGeometry(encode(options.value), d), {
        ...paints,
        fg: '#000',
        bg: '#fff',
      });
      const svg = sceneToSVGString(scene, { size: 300, idPrefix: 'f' });
      expect(decodeSVG(svg)).toBe('https://solidjs.com');
      expect(await decodeSVGZxing(svg)).toBe('https://solidjs.com');
    });
});

describe('scan with a logo, a top caption and a frame', () => {
  const logo =
    '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#f00"/></svg>';
  const src = `data:image/svg+xml;base64,${btoa(logo)}`;
  for (const [name, frame] of [
    ['card', card()],
    ['banner', banner({ text: 'Scan me' })],
  ] as const)
    it(`decodes and centres the logo with ${name}`, async () => {
      const options: QRCodeOptions = {
        value: 'https://solidjs.com',
        level: 'Q',
        image: { src },
        caption: { text: 'Scan me', position: 'top' },
        frame,
      };
      const [d, paints] = [toGeometryDesign(options), toPaints(options)];
      const geometry = buildGeometry(encode(options.value, { level: 'Q', minVersion: 2 }), d);
      const { qr, image } = geometry;
      expect(image!.x + image!.width / 2).toBeCloseTo(qr.x + qr.size / 2);
      expect(image!.y + image!.height / 2).toBeCloseTo(qr.y + qr.size / 2);
      const scene = paintScene(geometry, { ...paints, fg: '#000', bg: '#fff' });
      const svg = sceneToSVGString(scene, { size: 300, idPrefix: 'l' });
      expect(svg).toContain('<image');
      expect(decodeSVG(svg)).toBe('https://solidjs.com');
      expect(await decodeSVGZxing(svg)).toBe('https://solidjs.com');
    });
});
