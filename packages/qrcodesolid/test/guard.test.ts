import { describe, expect, it } from 'vitest';
import { clampImageSize, devWarnings, maxLogoArea, resolveLevel } from '../src/core/guard';

describe('resolveLevel', () => {
  it('raises an unset level to Q with an image', () => {
    expect(resolveLevel(undefined, true)).toBe('Q');
    expect(resolveLevel('L', true)).toBe('L');
    expect(resolveLevel(undefined, false)).toBe('M');
  });
});

describe('clampImageSize', () => {
  it('keeps the logo area within the level budget', () => {
    expect(clampImageSize(0.5, 1, 'M')).toBeLessThanOrEqual(Math.sqrt(0.06));
    expect(clampImageSize(0.2, 1, 'Q')).toBe(0.2);
    expect(maxLogoArea).toEqual({ L: 0.03, M: 0.06, Q: 0.1, H: 0.14 });
  });
});

describe('devWarnings', () => {
  const base = { fg: '#000', bg: '#fff', margin: 4, level: 'M' as const };

  it('is quiet for safe options', () => {
    expect(devWarnings(base)).toEqual([]);
  });

  it('warns on low contrast', () => {
    expect(devWarnings({ ...base, fg: '#777', bg: '#888' }).join()).toContain('contrast');
    expect(devWarnings({ ...base, fg: 'rgb(119, 119, 119)', bg: '#888888' }).join()).toContain(
      'contrast',
    );
  });

  it('warns on a small quiet zone', () => {
    expect(devWarnings({ ...base, margin: 1 }).join()).toContain('quiet zone');
  });

  it('skips contrast for gradients and unparsed colours', () => {
    const fg = { type: 'linear' as const, stops: ['#777', '#888'] };
    expect(devWarnings({ ...base, fg, bg: '#888' }).join()).not.toContain('contrast');
    expect(devWarnings({ ...base, fg: 'var(--qr-fg, #777)', bg: '#888' })).toEqual([]);
  });

  it('warns when the logo is clamped', () => {
    expect(devWarnings({ ...base, image: { src: 'a', size: 0.5 } }).join()).toContain('logo');
    expect(devWarnings({ ...base, image: { src: 'a' } })).toEqual([]);
  });
});
