import { render } from '@solidjs/testing-library';
import { flush } from 'solid-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QRCodeCanvas } from '../src/components/QRCodeCanvas';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('QRCodeCanvas in jsdom', () => {
  it('renders without matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined);
    // jsdom has no 2D context or Path2D; no-op stand-ins let the draw run.
    vi.stubGlobal('Path2D', class {});
    const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
    const { container } = render(() => <QRCodeCanvas value="hi" />);
    flush();
    expect(container.querySelector('canvas')).not.toBeNull();
  });
});
