import { render } from '@solidjs/testing-library';
import jsQR from 'jsqr';
import { Errored, createSignal, flush } from 'solid-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cdp } from 'vitest/browser';
import { QRCode } from '../src/components/QRCode';
import { QRCodeCanvas, type QRCodeCanvasProps } from '../src/components/QRCodeCanvas';
import { encode } from '../src/core/encode';
import { logoBox } from '../src/core/logo';
import { defaults } from '../src/core/options';
import type { Paint } from '../src/core/paint';
import { buildGeometry, paintScene, type Design, type Scene } from '../src/core/scene';
import { banner } from '../src/shapes/frames';
import { square } from '../src/shapes/modules';
import { drawScene } from '../src/render/canvas';
import { sceneToSVGString } from '../src/render/svg-string';

vi.mock('../src/render/canvas', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/render/canvas')>();
  return { ...actual, drawScene: vi.fn(actual.drawScene) };
});

const drawSpy = vi.mocked(drawScene);
const identity = (c: string) => c;

async function setPixelRatio(deviceScaleFactor: number) {
  await cdp().send('Emulation.setDeviceMetricsOverride', {
    width: 0,
    height: 0,
    deviceScaleFactor,
    mobile: false,
  });
}

function pixels(canvas: HTMLCanvasElement) {
  return canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
}

function decode(canvas: HTMLCanvasElement) {
  const { data, width, height } = pixels(canvas);
  return jsQR(data, width, height)?.data ?? null;
}

function pngDataUrl(color: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 8, 8);
  return c.toDataURL('image/png');
}

function centre(canvas: HTMLCanvasElement) {
  const [x, y] = [canvas.width / 2, canvas.height / 2];
  return Array.from(canvas.getContext('2d')!.getImageData(x, y, 1, 1).data.slice(0, 3));
}

function renderCanvas(tree: () => ReturnType<typeof QRCodeCanvas>) {
  const { container } = render(tree);
  flush();
  return container.querySelector('canvas')!;
}

afterEach(async () => {
  drawSpy.mockClear();
  vi.restoreAllMocks();
  await cdp().send('Emulation.clearDeviceMetricsOverride');
  await cdp().send('Emulation.setEmulatedMedia', { features: [] });
});

/** Draws on this canvas only: canvases of earlier tests stay mounted and may redraw too. */
const drawsOf = (canvas: HTMLCanvasElement) =>
  drawSpy.mock.calls.filter(([ctx]) => ctx.canvas === canvas).length;

/** The top-left module is always dark: it is part of a finder. */
const topLeft = (canvas: HTMLCanvasElement) => Array.from(pixels(canvas).data.slice(0, 3));

describe('QRCodeCanvas', () => {
  it('draws a code that decodes', () => {
    const canvas = renderCanvas(() => <QRCodeCanvas value="https://solidjs.com" size={200} />);
    expect(decode(canvas)).toBe('https://solidjs.com');
  });

  it('scales the backing store by the device pixel ratio', async () => {
    await setPixelRatio(1.5);
    const canvas = renderCanvas(() => <QRCodeCanvas value="hi" size={200} />);
    expect(canvas.width).toBe(300);
    expect(canvas.style.width).toBe('200px');
  });

  it('redraws once when the pixel ratio changes', async () => {
    await setPixelRatio(1);
    const matchMedia = vi.spyOn(window, 'matchMedia');
    const canvas = renderCanvas(() => <QRCodeCanvas value="hi" size={200} />);
    await vi.waitFor(() => expect(matchMedia).toHaveBeenCalledWith('(resolution: 1dppx)'));
    const call = matchMedia.mock.calls.findIndex(([q]) => q === '(resolution: 1dppx)');
    const query = matchMedia.mock.results[call]!.value as MediaQueryList;
    const before = drawsOf(canvas);
    await setPixelRatio(1.5);
    // Chromium does not fire `change` under CDP emulation, so fire it here.
    query.dispatchEvent(new Event('change'));
    flush();
    expect(drawsOf(canvas) - before).toBe(1);
    expect(canvas.width).toBe(300);
    expect(matchMedia).toHaveBeenLastCalledWith('(resolution: 1.5dppx)');
  });

  it('repaints once when the colour scheme changes', async () => {
    const style = document.createElement('style');
    style.textContent =
      '@media (prefers-color-scheme: dark) { .scheme { --qr-fg: rgb(255, 0, 0); } }';
    document.head.append(style);
    const matchMedia = vi.spyOn(window, 'matchMedia');
    const { container } = render(() => (
      <div class="scheme">
        <QRCodeCanvas value="hi" size={100} margin={0} />
      </div>
    ));
    flush();
    const canvas = container.querySelector('canvas')!;
    const call = matchMedia.mock.calls.findIndex(([q]) => q === '(prefers-color-scheme: dark)');
    const query = matchMedia.mock.results[call]!.value as MediaQueryList;
    expect(topLeft(canvas)).toEqual([0, 0, 0]);
    const before = drawsOf(canvas);
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-color-scheme', value: 'dark' }],
    });
    // Fire `change` in case emulation does not; an unchanged scheme does not redraw again.
    query.dispatchEvent(new Event('change'));
    flush();
    expect(drawsOf(canvas) - before).toBe(1);
    expect(topLeft(canvas)).toEqual([255, 0, 0]);
    style.remove();
  });

  it('repaints when the repaint prop changes', () => {
    const [theme, setTheme] = createSignal('light');
    const { container } = render(() => (
      <div style={{ '--qr-fg': theme() === 'dark' ? 'rgb(0, 0, 255)' : '#000' }}>
        <QRCodeCanvas value="hi" size={100} margin={0} repaint={theme()} />
      </div>
    ));
    flush();
    const canvas = container.querySelector('canvas')!;
    expect(topLeft(canvas)).toEqual([0, 0, 0]);
    const before = drawsOf(canvas);
    setTheme('dark');
    flush();
    expect(drawsOf(canvas) - before).toBe(1);
    expect(topLeft(canvas)).toEqual([0, 0, 255]);
    expect(canvas.hasAttribute('repaint')).toBe(false);
  });

  it('does not repaint on a style change alone', () => {
    const [fg, setFg] = createSignal('#000');
    const { container } = render(() => (
      <div style={{ '--qr-fg': fg() }}>
        <QRCodeCanvas value="hi" size={100} margin={0} />
      </div>
    ));
    flush();
    const canvas = container.querySelector('canvas')!;
    setFg('rgb(0, 0, 255)');
    flush();
    expect(topLeft(canvas)).toEqual([0, 0, 0]);
  });

  it('decodes with a gradient fg', () => {
    const fg: Paint = { type: 'linear', rotate: 45, stops: ['#000', '#228'] };
    const canvas = renderCanvas(() => <QRCodeCanvas value="gradient" size={200} fg={fg} />);
    expect(decode(canvas)).toBe('gradient');
  });

  it('honours --qr-fg from an ancestor', () => {
    const { container } = render(() => (
      <div style={{ '--qr-fg': 'rgb(255, 0, 0)' }}>
        <QRCodeCanvas value="hi" size={100} margin={0} />
      </div>
    ));
    flush();
    expect(topLeft(container.querySelector('canvas')!)).toEqual([255, 0, 0]);
  });

  it('fires onReady once after the image loads', async () => {
    const onReady = vi.fn();
    const canvas = renderCanvas(() => (
      <QRCodeCanvas
        value="logo"
        size={200}
        image={{ src: pngDataUrl('#f00') }}
        encoding={{ minVersion: 3 }}
        onReady={onReady}
      />
    ));
    expect(onReady).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(onReady).toHaveBeenCalledTimes(1));
    flush();
    expect(onReady).toHaveBeenCalledTimes(1);
    expect(centre(canvas)).toEqual([255, 0, 0]);
    expect(decode(canvas)).toBe('logo');
  });

  it('fires onReady and warns when the image fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onReady = vi.fn();
    const canvas = renderCanvas(() => (
      <QRCodeCanvas
        value="missing"
        size={200}
        image={{ src: '/missing.png' }}
        encoding={{ minVersion: 3 }}
        onReady={onReady}
      />
    ));
    await vi.waitFor(() => expect(onReady).toHaveBeenCalledTimes(1));
    flush();
    expect(onReady).toHaveBeenCalledTimes(1);
    expect(decode(canvas)).toBe('missing');
    // With no image drawn, every excavated cell shows the bg.
    const m = encode('missing', { level: 'Q', minVersion: 3 });
    const { cells } = logoBox(m, 4, { src: '/missing.png' })!;
    const unit = canvas.width / (m.size + 8);
    const ctx = canvas.getContext('2d')!;
    for (let y = cells.y0; y < cells.y1; y++)
      for (let x = cells.x0; x < cells.x1; x++) {
        const [px, py] = [(x + 4.5) * unit, (y + 4.5) * unit];
        expect(Array.from(ctx.getImageData(px, py, 1, 1).data.slice(0, 3))).toEqual([
          255, 255, 255,
        ]);
      }
    expect(warn).toHaveBeenCalled();
  });

  it('gives up on a logo after imageTimeout, and keeps the prop off the element', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(HTMLImageElement.prototype, 'decode').mockReturnValue(new Promise(() => {}));
    const onReady = vi.fn();
    const canvas = renderCanvas(() => (
      <QRCodeCanvas
        value="slow"
        size={200}
        image={{ src: '/slow.png' }}
        imageTimeout={50}
        onReady={onReady}
      />
    ));
    await vi.waitFor(() => expect(onReady).toHaveBeenCalledTimes(1));
    expect(String(warn.mock.calls[0]![1])).toContain('Timed out after 50 ms');
    expect(canvas.hasAttribute('imagetimeout')).toBe(false);
  });

  /** Share of pixels where canvas and the SVG string, both drawn at `size`, differ by more than 8. */
  async function parityError(design: Design, options: Partial<QRCodeCanvasProps> = {}) {
    // 7 px per module (29 modules). At fractional sizes canvas anti-aliases edges that SVG crispEdges snaps.
    const size = 203;
    const scene = paintScene(buildGeometry(encode('parity'), design), { fg: '#000', bg: '#fff' });
    const canvas = renderCanvas(() => <QRCodeCanvas value="parity" size={size} {...options} />);
    const svg = sceneToSVGString(scene, { size, idPrefix: 'p' });
    const img = new Image();
    img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
    await img.decode();
    const ref = document.createElement('canvas');
    ref.width = canvas.width;
    ref.height = canvas.height;
    ref.getContext('2d')!.drawImage(img, 0, 0, ref.width, ref.height);
    const [a, b] = [pixels(canvas).data, pixels(ref).data];
    let differ = 0;
    for (let i = 0; i < a.length; i += 4)
      if ([0, 1, 2, 3].some((c) => Math.abs(a[i + c]! - b[i + c]!) > 8)) differ++;
    return { canvas, error: differ / (a.length / 4) };
  }

  it('matches the SVG renderer to within 1% of pixels', async () => {
    const { error } = await parityError({ margin: 4, modules: square, finder: {} });
    expect(error).toBeLessThan(0.01);
  });

  it('decodes with a banner and matches the SVG renderer to within 1% of pixels', async () => {
    // Text the colour of the band keeps font rendering out of the pixel comparison.
    const frame = banner({ text: 'Scan me', color: '#000', textColor: '#000' });
    const { canvas, error } = await parityError(
      { margin: 4, modules: square, finder: {}, frame },
      { frame },
    );
    expect(canvas.height).toBeGreaterThan(canvas.width);
    expect(decode(canvas)).toBe('parity');
    expect(error).toBeLessThan(0.01);
  });

  it('defaults its accessible name to QR code', () => {
    const { getByRole } = render(() => <QRCodeCanvas value="hi" />);
    expect(getByRole('img', { name: 'QR code' })).toBeInTheDocument();
  });

  it('takes its name from title, else from a user aria-label', () => {
    const { getByRole } = render(() => (
      <>
        <QRCodeCanvas value="hi" title="Hello" />
        <QRCodeCanvas value="hi" aria-label="Mine" />
        <QRCodeCanvas value="hi" title="Wins" aria-label="Loses" />
      </>
    ));
    expect(getByRole('img', { name: 'Hello' })).toBeInTheDocument();
    expect(getByRole('img', { name: 'Mine' })).toBeInTheDocument();
    expect(getByRole('img', { name: 'Wins' })).toHaveAttribute('aria-label', 'Wins');
  });

  it('sets no default aria-label when aria-labelledby is set', () => {
    const { getByRole } = render(() => (
      <>
        <p id="canvas-label">Ticket</p>
        <QRCodeCanvas value="hi" aria-labelledby="canvas-label" />
      </>
    ));
    expect(getByRole('img', { name: 'Ticket' })).not.toHaveAttribute('aria-label');
  });

  it('treats an empty title as no title, like the SVG', () => {
    const { getAllByRole } = render(() => (
      <>
        <QRCodeCanvas value="hi" title="" />
        <QRCodeCanvas value="hi" title="" aria-label="Mine" />
      </>
    ));
    const [plain, labelled] = getAllByRole('img');
    expect(plain).toHaveAttribute('aria-label', 'QR code');
    expect(labelled).toHaveAttribute('aria-label', 'Mine');
  });

  it('surfaces capacity errors to Errored', async () => {
    const { findByText } = render(() => (
      <Errored fallback={(e) => <p>{(e() as Error).name}</p>}>
        <QRCodeCanvas value={'x'.repeat(200)} encoding={{ maxVersion: 1 }} />
      </Errored>
    ));
    expect(await findByText('QRCapacityError')).toBeInTheDocument();
  });

  it('resolves each colour once per draw', async () => {
    const createElement = vi.spyOn(document, 'createElement');
    let ready = false;
    render(() => <QRCodeCanvas value="hi" onReady={() => (ready = true)} />);
    await vi.waitFor(() => expect(ready).toBe(true));
    // fg paints modules and both finder layers; bg paints one layer.
    expect(createElement.mock.calls.filter(([tag]) => tag === 'span')).toHaveLength(2);
    createElement.mockRestore();
  });

  it('surfaces a missing 2D context to Errored', async () => {
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const { findByText } = render(() => (
      <Errored fallback={(e) => <p>{(e() as Error).message}</p>}>
        <QRCodeCanvas value="hi" />
      </Errored>
    ));
    expect(await findByText('[qrcodesolid] No 2D canvas context.')).toBeInTheDocument();
    getContext.mockRestore();
  });
});

describe('drawScene', () => {
  const box = { x: 0, y: 0, width: 10, height: 10 };
  const scene: Scene = {
    width: 10,
    height: 10,
    layers: [{ id: 'bg', d: 'M0 0h10v10h-10z', fill: '#fff' }],
    image: { href: '', ...box, radius: 0, opacity: 1 },
    texts: [],
  };

  it('draws the image contained in its box', () => {
    const source = document.createElement('canvas');
    source.width = 20;
    source.height = 10;
    const sctx = source.getContext('2d')!;
    sctx.fillStyle = '#00f';
    sctx.fillRect(0, 0, 20, 10);
    const target = document.createElement('canvas');
    target.width = target.height = 100;
    const ctx = target.getContext('2d')!;
    drawScene(ctx, scene, { scale: 10, image: source, resolveColor: identity });
    const at = (x: number, y: number) => Array.from(ctx.getImageData(x, y, 1, 1).data.slice(0, 3));
    expect(at(50, 50)).toEqual([0, 0, 255]);
    // A 2:1 image in a square box leaves the top quarter empty.
    expect(at(50, 10)).toEqual([255, 255, 255]);
  });

  it('applies the image opacity', () => {
    const source = document.createElement('canvas');
    source.width = source.height = 4;
    const sctx = source.getContext('2d')!;
    sctx.fillStyle = '#000';
    sctx.fillRect(0, 0, 4, 4);
    const target = document.createElement('canvas');
    target.width = target.height = 10;
    const ctx = target.getContext('2d')!;
    const faded = { ...scene, image: { ...scene.image!, opacity: 0.5 } };
    drawScene(ctx, faded, { scale: 1, image: source, resolveColor: identity });
    const [r] = ctx.getImageData(5, 5, 1, 1).data;
    expect(r).toBeGreaterThan(120);
    expect(r).toBeLessThan(135);
  });
});

it('uses the default size', () => {
  const canvas = renderCanvas(() => <QRCodeCanvas value="hi" />);
  expect(canvas.style.width).toBe(`${defaults.size}px`);
});

it('renders a canvas through QRCode with renderAs="canvas"', () => {
  const { container } = render(() => <QRCode renderAs="canvas" value="hi" />);
  flush();
  expect(container.querySelector('canvas')).not.toBeNull();
  expect(container.querySelector('svg')).toBeNull();
});
