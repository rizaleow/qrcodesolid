import { render } from '@solidjs/testing-library';
import { toCanvas } from 'qrcodesolid';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ScanBadge } from './ScanBadge';

vi.mock('qrcodesolid', () => ({ toCanvas: vi.fn() }));
vi.mock('jsqr', () => ({ default: () => ({ data: 'decoded' }) }));

const toCanvasMock = vi.mocked(toCanvas);
const fakeCanvas = {
  width: 1,
  height: 1,
  getContext: () => ({
    getImageData: () => ({ data: new Uint8ClampedArray(4), width: 1, height: 1 }),
  }),
} as unknown as HTMLCanvasElement;

afterEach(() => toCanvasMock.mockReset());

describe('<ScanBadge />', () => {
  it('reports a rejected scan as an error, not a failed read', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    toCanvasMock.mockRejectedValue(new Error('boom'));
    const { findByText } = render(() => <ScanBadge options={{ value: 'x' }} />);
    expect(await findByText('scan check failed')).toBeInTheDocument();
    expect(error).toHaveBeenCalledWith('[playground] scan check failed', expect.any(Error));
    error.mockRestore();
  });

  it('compares the decoded text only for string values', async () => {
    toCanvasMock.mockResolvedValue(fakeCanvas);
    const { findByText } = render(() => (
      <>
        <ScanBadge options={{ value: ['decoded'] }} />
        <ScanBadge options={{ value: 'other' }} />
      </>
    ));
    expect(await findByText('scans ✓ (jsQR)')).toBeInTheDocument();
    expect(await findByText(/jsQR could not read/)).toBeInTheDocument();
  });
});
