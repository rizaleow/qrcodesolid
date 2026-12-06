import { describe, expect, it } from 'vitest';
import { encode } from '../src/core/encode';
import type { Paint } from '../src/core/paint';
import { devWarnings, withEncodingDefaults, defaultLevel } from '../src/core/guard';

describe('defaultLevel and withEncodingDefaults', () => {
  it('raises an unset level to Q with an image', () => {
    expect(defaultLevel(undefined, true)).toBe('Q');
    expect(defaultLevel('L', true)).toBe('L');
    expect(defaultLevel(undefined, false)).toBe('M');
  });

  it('lifts the version to 2 with an image unless minVersion is set', () => {
    expect(withEncodingDefaults({}, true)).toMatchObject({ level: 'Q', minVersion: 2 });
    expect(withEncodingDefaults({}, false).minVersion).toBeUndefined();
    expect(withEncodingDefaults({ encoding: { minVersion: 1, mask: 3 } }, true)).toMatchObject({
      minVersion: 1,
      mask: 3,
    });
  });

  it('keeps an image code within maxVersion 1', () => {
    const encoding = withEncodingDefaults({ encoding: { maxVersion: 1 } }, true);
    expect(encoding.minVersion).toBe(1);
    const matrix = encode('hi', encoding);
    expect(matrix.version).toBe(1);
    const warnings = devWarnings({
      fg: '#000',
      bg: '#fff',
      margin: 4,
      image: { src: 'x' },
      matrix,
    });
    expect(warnings).toEqual([expect.stringContaining('dropped')]);
  });
});

describe('devWarnings', () => {
  const base = {
    fg: '#000',
    bg: '#fff',
    margin: 4,
    matrix: encode('hello', { level: 'H', minVersion: 5 }),
  };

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
    const fg: Paint = { type: 'linear', stops: ['#777', '#888'] };
    expect(devWarnings({ ...base, fg, bg: '#888' }).join()).not.toContain('contrast');
    expect(devWarnings({ ...base, fg: 'var(--qr-fg, #777)', bg: '#888' })).toEqual([]);
  });

  it('warns when the logo is reduced or dropped', () => {
    const reduced = devWarnings({ ...base, image: { src: 'a', size: 0.5 } }).join();
    expect(reduced).toMatch(/reduced to 0\.\d+ to keep the code scannable at level H, version 5/);
    expect(devWarnings({ ...base, image: { src: 'a' } })).toEqual([]);
    const tiny = encode('a', { level: 'H' });
    expect(devWarnings({ ...base, matrix: tiny, image: { src: 'a' } }).join()).toContain('dropped');
  });
});
