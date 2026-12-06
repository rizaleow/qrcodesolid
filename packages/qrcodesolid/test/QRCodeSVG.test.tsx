import { captureArtifact, expectNoDiagnostics, expectRerunBudget } from '@solidjs/diagnostics';
import { render } from '@solidjs/testing-library';
import { Errored, createSignal, flush } from 'solid-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QRCodeSVG } from '../src/components/QRCodeSVG';
import { encode } from '../src/core/encode';
import type { Paint } from '../src/core/paint';
import { banner } from '../src/shapes/frames';

vi.mock('../src/core/encode', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/core/encode')>();
  return { ...actual, encode: vi.fn(actual.encode) };
});

const gradient: Paint = { type: 'linear', stops: ['#f00', '#00f'] };
const encodeSpy = vi.mocked(encode);
afterEach(() => encodeSpy.mockClear());

describe('QRCodeSVG', () => {
  it('renders an accessible image of the given size', () => {
    const { getByRole } = render(() => <QRCodeSVG value="hi" title="Hello" />);
    const svg = getByRole('img');
    expect(svg).toHaveAccessibleName('Hello');
    expect(svg).toHaveAttribute('aria-labelledby');
    expect(svg).toHaveAttribute('width', '128');
  });

  it('types width, height and viewBox as computed, not props', () => {
    // @ts-expect-error size sets the width.
    void (() => <QRCodeSVG value="hi" width={10} />);
    // @ts-expect-error the scene sets the viewBox.
    void (() => <QRCodeSVG value="hi" viewBox="0 0 1 1" />);
  });

  it('defaults its accessible name to QR code', () => {
    const { getByRole } = render(() => <QRCodeSVG value="hi" />);
    expect(getByRole('img', { name: 'QR code' })).not.toHaveAttribute('aria-labelledby');
  });

  it('takes its name from title, else from a user aria-label', () => {
    const { getByRole } = render(() => (
      <>
        <QRCodeSVG value="hi" title="Hello" />
        <QRCodeSVG value="hi" aria-label="Mine" />
      </>
    ));
    expect(getByRole('img', { name: 'Hello' })).not.toHaveAttribute('aria-label');
    expect(getByRole('img', { name: 'Mine' })).toBeInTheDocument();
  });

  it('treats an empty title as no title', () => {
    const { getAllByRole } = render(() => (
      <>
        <QRCodeSVG value="hi" title="" />
        <QRCodeSVG value="hi" title="" aria-label="Mine" />
      </>
    ));
    const [plain, labelled] = getAllByRole('img');
    expect(plain).toHaveAttribute('aria-label', 'QR code');
    expect(plain!.querySelector('title')).toBeNull();
    expect(labelled).toHaveAttribute('aria-label', 'Mine');
  });

  it('renders one path per layer', () => {
    const { container } = render(() => <QRCodeSVG value="hi" />);
    expect(container.querySelectorAll('path')).toHaveLength(4);
  });

  it('passes other attributes through to the svg', () => {
    const { container } = render(() => <QRCodeSVG value="hi" class="x" data-foo="bar" />);
    const svg = container.querySelector('svg')!;
    expect(svg).toHaveClass('x');
    expect(svg).toHaveAttribute('data-foo', 'bar');
  });

  it('puts gradients in defs and points the fill at them', () => {
    const { container } = render(() => <QRCodeSVG value="hi" fg={gradient} />);
    const defs = container.querySelectorAll('linearGradient[gradientUnits=userSpaceOnUse]');
    expect(defs.length).toBeGreaterThan(0);
    const id = defs[0]!.id.replace(/-modules$/, '');
    expect(container.querySelector('path:nth-of-type(2)')).toHaveAttribute(
      'fill',
      `url(#${id}-modules)`,
    );
  });

  it('gives two instances distinct gradient ids', () => {
    const { container } = render(() => (
      <>
        <QRCodeSVG value="a" fg={gradient} />
        <QRCodeSVG value="b" fg={gradient} />
      </>
    ));
    const ids = [...container.querySelectorAll('linearGradient')].map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('uses the id prop as the id prefix and the svg id', () => {
    const { container } = render(() => <QRCodeSVG value="a" id="qr" fg={gradient} />);
    expect(container.querySelector('#qr-modules')).not.toBeNull();
    expect(document.getElementById('qr')?.tagName).toBe('svg');
  });

  it('generates ids that start with a letter', () => {
    const { container } = render(() => <QRCodeSVG value="a" fg={gradient} />);
    expect(container.querySelector('linearGradient')!.id).toMatch(/^qr-/);
  });

  it('repaints finder colours without encoding or rebuilding geometry', async () => {
    const [color, setColor] = createSignal('#f00');
    const { artifact } = await captureArtifact(
      () => {
        const { container } = render(() => (
          <QRCodeSVG value="first" finder={{ outer: 'rounded', color: color() }} />
        ));
        const outer = () => container.querySelectorAll('path')[2]!;
        const d = outer().getAttribute('d');
        const calls = encodeSpy.mock.calls.length;
        setColor('#0f0');
        flush();
        expect(encodeSpy.mock.calls.length).toBe(calls);
        expect(outer()).toHaveAttribute('fill', '#0f0');
        expect(outer().getAttribute('d')).toBe(d);
      },
      { scenario: 'qrcode-svg-finder-color' },
    );
    expectNoDiagnostics(artifact);
    expectRerunBudget(artifact, 0, { scope: /^qr\.(matrix|geometry)$/ });
  });

  it('repaints the caption colour without rebuilding geometry', async () => {
    const [color, setColor] = createSignal('#f00');
    const { artifact } = await captureArtifact(
      () => {
        const { container } = render(() => (
          <QRCodeSVG value="first" caption={{ text: 'Scan me', color: color() }} />
        ));
        const text = () => container.querySelector('text')!;
        setColor('#0f0');
        flush();
        expect(text()).toHaveAttribute('fill', '#0f0');
        expect(text()).toHaveTextContent('Scan me');
      },
      { scenario: 'qrcode-svg-caption-color' },
    );
    expectNoDiagnostics(artifact);
    expectRerunBudget(artifact, 0, { scope: /^qr\.(matrix|geometry)$/ });
  });

  it('repaints without encoding or rebuilding geometry', async () => {
    const [fg, setFg] = createSignal('#000');
    const { artifact } = await captureArtifact(
      () => {
        const { container } = render(() => <QRCodeSVG value="first" fg={fg()} />);
        const modules = () => container.querySelectorAll('path')[1]!;
        const d = modules().getAttribute('d');
        const calls = encodeSpy.mock.calls.length;
        setFg('#123');
        flush();
        expect(encodeSpy.mock.calls.length).toBe(calls);
        expect(modules()).toHaveAttribute('fill', '#123');
        expect(modules().getAttribute('d')).toBe(d);
      },
      { scenario: 'qrcode-svg-fg' },
    );
    expectNoDiagnostics(artifact);
    expectRerunBudget(artifact, 0, { scope: /^qr\.(matrix|geometry)$/ });
  });

  it('encodes once per value change', async () => {
    const [value, setValue] = createSignal('first');
    const { artifact } = await captureArtifact(
      () => {
        const { container } = render(() => <QRCodeSVG value={value()} />);
        const d = container.querySelectorAll('path')[1]!.getAttribute('d');
        const calls = encodeSpy.mock.calls.length;
        setValue('second');
        flush();
        expect(encodeSpy.mock.calls.length).toBe(calls + 1);
        expect(container.querySelectorAll('path')[1]!.getAttribute('d')).not.toBe(d);
      },
      { scenario: 'qrcode-svg-value' },
    );
    expectNoDiagnostics(artifact);
  });

  it('logs scan risks once in dev', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const [size, setSize] = createSignal(200);
    render(() => <QRCodeSVG value="hi" margin={1} size={size()} />);
    flush();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain('quiet zone');
    setSize(300);
    flush();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('logs a banner that overflows in dev', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(() => <QRCodeSVG value="hi" frame={banner({ text: 'x'.repeat(100) })} />);
    flush();
    expect(warn.mock.calls[0]![0]).toContain('[qrcodesolid] The banner text was shrunk');
    warn.mockRestore();
  });

  it('warns in dev when the image fails to load', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(() => (
      <QRCodeSVG value="https://solidjs.com" image={{ src: '/missing.png' }} />
    ));
    container.querySelector('image')!.dispatchEvent(new Event('error'));
    expect(warn).toHaveBeenCalledWith('[qrcodesolid] Failed to load image: /missing.png');
    warn.mockRestore();
  });

  it('surfaces capacity errors to Errored', () => {
    const { getByText } = render(() => (
      <Errored fallback={(e) => <p>{(e() as Error).name}</p>}>
        <QRCodeSVG value={'x'.repeat(200)} encoding={{ maxVersion: 1 }} />
      </Errored>
    ));
    expect(getByText('QRCapacityError')).toBeInTheDocument();
  });
});
